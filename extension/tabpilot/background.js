/**
 * Tab Radar Background Service Worker
 * Uses Chrome Side Panel API for persistent sidebar across all tabs.
 * Auto-opens side panel everywhere so users rely on Tab Radar instead of the tab bar.
 */

// Enable side panel to auto-open when toolbar icon is clicked
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

// Auto-open side panel in all existing windows
async function openSidePanelEverywhere() {
  try {
    const windows = await chrome.windows.getAll({ windowTypes: ['normal'] });
    for (const win of windows) {
      try {
        await chrome.sidePanel.open({ windowId: win.id });
        panelOpenWindows.add(win.id);
      } catch { /* window may not support side panel */ }
    }
  } catch {}
}

// On install or update — auto-open in all windows
chrome.runtime.onInstalled.addListener(() => {
  setTimeout(openSidePanelEverywhere, 500);
});

// On browser startup — auto-open in all windows
chrome.runtime.onStartup.addListener(() => {
  setTimeout(openSidePanelEverywhere, 500);
});

// Update badge with open tab count
async function updateBadge() {
  try {
    const tabs = await chrome.tabs.query({});
    const count = tabs.length;
    chrome.action.setBadgeText({ text: count > 0 ? String(count) : '' });
    chrome.action.setBadgeBackgroundColor({ color: '#1f6feb' });
  } catch (e) {
    console.error('Badge update error:', e);
  }
}

// Debounced notification — prevents cascade of rapid-fire events from overwhelming
// the side panel with refreshes (which causes lag and can make Chrome kill the panel)
// In-memory on purpose: a 100 ms debounce timer is fine to lose. If the worker
// stops before it fires, the side panel simply refreshes on the next tab event.
let notifyTimer = null;
function notifySidepanel() {
  if (notifyTimer) clearTimeout(notifyTimer);
  notifyTimer = setTimeout(() => {
    chrome.runtime.sendMessage({ action: 'tabs-updated' }).catch(() => {});
    updateBadge();
  }, 100);
}

// The in-page command center (content script) is gone — both keyboard commands
// now land on the side panel, which hosts the Cmd+K palette.
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'open-command-center') return;
  try {
    const win = await chrome.windows.getLastFocused();
    if (win?.id) await chrome.sidePanel.open({ windowId: win.id });
  } catch (e) {
    console.warn('open-command-center: could not open side panel:', e);
  }
});

// ── Focus Mode: strict tab/window restriction ─────────────────────
// When focus mode is active:
// - Block switching to non-focus tabs (force back to a focus tab)
// - Close newly created BLANK tabs; pull focus back for anything else
// - Pull focus back from windows without focus tabs
//
// State lives in storage, never in a global. The side panel writes
// chrome.storage.local['tabpilot_focus'] = { active, focusTabIds, hiddenTabIds, startTime }.
// Every handler below reads it on demand, so Focus Mode keeps working after
// Chrome stops and restarts this service worker. (The old code cached it in a
// global filled by an async storage read at startup, so the event that woke the
// worker was handled before the cache loaded and slipped through unblocked.)
const FOCUS_KEY = 'tabpilot_focus';
const FOCUS_NOTIFY_KEY = 'tabpilot_focus_notify_at'; // session: last "blocked" toast time
const FOCUS_GUARD_ALARM = 'tabpilot-focus-guard';

// Returns the Set of focus tab IDs, or null when Focus Mode is off.
async function getFocusTabIds() {
  try {
    const { [FOCUS_KEY]: saved } = await chrome.storage.local.get(FOCUS_KEY);
    if (!saved?.active || !saved.focusTabIds?.length) return null;
    return new Set(saved.focusTabIds);
  } catch (e) {
    console.error('focus: could not read state:', e);
    return null;
  }
}

// Save a changed focus-tab list back to storage; exit Focus Mode when empty.
async function saveFocusTabIds(focusTabIds) {
  const { [FOCUS_KEY]: saved } = await chrome.storage.local.get(FOCUS_KEY);
  if (!saved?.active) return;
  if (focusTabIds.size === 0) {
    await chrome.storage.local.set({ [FOCUS_KEY]: null });
  } else {
    await chrome.storage.local.set({ [FOCUS_KEY]: { ...saved, focusTabIds: [...focusTabIds] } });
  }
}

// Helper: find the best focus tab to switch to (prefer same window, then any)
async function findFocusTab(focusTabIds, preferWindowId) {
  const allTabs = await chrome.tabs.query({});
  if (preferWindowId) {
    const sameWindow = allTabs.find(t => t.windowId === preferWindowId && focusTabIds.has(t.id));
    if (sameWindow) return sameWindow;
  }
  return allTabs.find(t => focusTabIds.has(t.id)) || null;
}

// Helper: force-switch to a focus tab
async function enforceActiveFocusTab(focusTabIds, preferWindowId) {
  try {
    const tab = await findFocusTab(focusTabIds, preferWindowId);
    if (tab) {
      await chrome.windows.update(tab.windowId, { focused: true });
      await chrome.tabs.update(tab.id, { active: true });
    }
  } catch (e) {
    console.warn('focus: could not switch back to a focus tab:', e);
  }
}

// Notify about a blocked focus-mode action. The side panel shows the toast.
// Throttled to once per 2 s. The last-sent time is kept in storage.session so
// the throttle still holds if the worker restarts between two blocked actions.
async function notifyFocusBlocked(reason) {
  try {
    const now = Date.now();
    const { [FOCUS_NOTIFY_KEY]: last = 0 } = await chrome.storage.session.get(FOCUS_NOTIFY_KEY);
    if (now - last < 2000) return;
    await chrome.storage.session.set({ [FOCUS_NOTIFY_KEY]: now });
    await chrome.runtime.sendMessage({ action: 'focus-blocked', reason });
  } catch {
    // sendMessage rejects when no side panel is open to receive it — expected.
  }
}

// Re-collapse hidden groups (user may have expanded them)
async function recollapseHiddenGroups() {
  try {
    const groups = await chrome.tabGroups.query({});
    for (const g of groups) {
      if (g.title === 'Hidden' && !g.collapsed) {
        await chrome.tabGroups.update(g.id, { collapsed: true });
      }
    }
  } catch (e) {
    console.warn('focus: could not re-collapse hidden groups:', e);
  }
}

// Safety net — catches cases the event listeners miss (e.g. Chrome-internal
// navigation). Uses chrome.alarms, not setInterval: an interval dies with the
// worker, an alarm wakes it back up. 0.5 min is the shortest alarm period
// Chrome allows; the event listeners do the real, instant enforcement.
async function syncFocusGuard(active) {
  try {
    if (active) {
      const existing = await chrome.alarms.get(FOCUS_GUARD_ALARM);
      if (!existing) await chrome.alarms.create(FOCUS_GUARD_ALARM, { periodInMinutes: 0.5 });
    } else {
      await chrome.alarms.clear(FOCUS_GUARD_ALARM);
    }
  } catch (e) {
    console.error('focus: could not update guard alarm:', e);
  }
}

async function runFocusGuard() {
  const focusTabIds = await getFocusTabIds();
  if (!focusTabIds) { await syncFocusGuard(false); return; }
  try {
    // Drop focus tab IDs that no longer exist (tab IDs change after a browser
    // restart). If none are left, Focus Mode can't work, so exit it cleanly
    // instead of blocking every new tab with nothing to send the user back to.
    const allTabs = await chrome.tabs.query({});
    const liveIds = new Set(allTabs.map(t => t.id));
    const stillOpen = new Set([...focusTabIds].filter(id => liveIds.has(id)));
    if (stillOpen.size !== focusTabIds.size) {
      await saveFocusTabIds(stillOpen);
      if (stillOpen.size === 0) return;
    }
    await recollapseHiddenGroups();
    const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (activeTab && !stillOpen.has(activeTab.id)) {
      await enforceActiveFocusTab(stillOpen);
    }
  } catch (e) {
    console.warn('focus guard error:', e);
  }
}

// Keep the guard alarm in step with Focus Mode, both on worker start and when
// the side panel turns Focus Mode on or off.
(async () => { await syncFocusGuard(!!(await getFocusTabIds())); })();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[FOCUS_KEY]) {
    const v = changes[FOCUS_KEY].newValue;
    syncFocusGuard(!!(v?.active && v.focusTabIds?.length));
  }
});
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === FOCUS_GUARD_ALARM) runFocusGuard();
});

// Tab events
chrome.tabs.onCreated.addListener(async (tab) => {
  notifySidepanel();
  const focusTabIds = await getFocusTabIds();
  // Focus mode: keep the user on their focus tabs WITHOUT destroying content.
  if (focusTabIds && !focusTabIds.has(tab.id)) {
    // Only auto-close a brand-new BLANK tab (Ctrl+T / new-tab page) — there is
    // nothing to lose. Tabs opened with a real URL (links, restored sessions)
    // are never closed; we just pull focus back to a focus tab and notify.
    const url = tab.pendingUrl || tab.url || '';
    const isBlank = url === '' || url === 'about:blank' || url.startsWith('chrome://newtab');
    if (isBlank) {
      try { await chrome.tabs.remove(tab.id); } catch { /* already gone */ }
    }
    await enforceActiveFocusTab(focusTabIds, tab.windowId);
    await notifyFocusBlocked('new-tab');
  }
});
chrome.tabs.onRemoved.addListener(async (tabId) => {
  notifySidepanel();
  // If a focus tab was closed, update stored state (auto-exits when none left)
  const focusTabIds = await getFocusTabIds();
  if (focusTabIds?.has(tabId)) {
    focusTabIds.delete(tabId);
    try { await saveFocusTabIds(focusTabIds); }
    catch (e) { console.error('focus: could not save state after tab close:', e); }
  }
});
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status || changeInfo.title || changeInfo.url || changeInfo.audible !== undefined || changeInfo.mutedInfo) {
    notifySidepanel();
  }
});
chrome.tabs.onMoved.addListener(notifySidepanel);
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  notifySidepanel();
  // Focus mode: if user activated a non-focus tab, force back + re-collapse hidden groups
  const focusTabIds = await getFocusTabIds();
  if (focusTabIds && !focusTabIds.has(activeInfo.tabId)) {
    await enforceActiveFocusTab(focusTabIds, activeInfo.windowId);
    await recollapseHiddenGroups();
    await notifyFocusBlocked('switch-tab');
  }
});
chrome.tabs.onAttached.addListener(notifySidepanel);
chrome.tabs.onDetached.addListener(notifySidepanel);

// Retry sidePanel.open with multiple attempts — Chrome often rejects the first
// call when a window is newly created or focused (no user gesture context yet).
// Returns true once it opens. The short setTimeout delays (max ~6 s total) run
// while the triggering window event keeps the worker alive.
async function retrySidePanelOpen(windowId, delays) {
  for (const delay of delays) {
    await new Promise(r => setTimeout(r, delay));
    try {
      await chrome.sidePanel.open({ windowId });
      return true;
    } catch { /* expected on early attempts */ }
  }
  return false;
}

// Windows where the side panel is confirmed open. In-memory on purpose: if the
// worker restarts and forgets, the only effect is one extra (harmless) open
// attempt the next time that window gains focus.
const panelOpenWindows = new Set();

async function openPanelAndRemember(windowId, delays) {
  try {
    if (await retrySidePanelOpen(windowId, delays)) panelOpenWindows.add(windowId);
  } catch (e) {
    console.warn('side panel open failed:', e);
  }
}

// Window events — also auto-open side panel in new/focused windows
chrome.windows.onCreated.addListener(async (window) => {
  notifySidepanel();
  if (window.type !== 'normal') return;
  // Focus mode: NEVER close a window (it may hold real tabs the user wants).
  // Just pull focus back to a focus window and notify — onFocusChanged also
  // keeps the user on a focus window after this.
  const focusTabIds = await getFocusTabIds();
  if (focusTabIds) {
    await enforceActiveFocusTab(focusTabIds);
    await notifyFocusBlocked('new-window');
  }
  await openPanelAndRemember(window.id, [100, 300, 700, 1500, 3000]);
});
chrome.windows.onRemoved.addListener((windowId) => {
  notifySidepanel();
  panelOpenWindows.delete(windowId);
});
chrome.windows.onFocusChanged.addListener(async (windowId) => {
  notifySidepanel();

  // WINDOW_ID_NONE means Chrome lost focus (user switched to another app) — allow this
  if (windowId === chrome.windows.WINDOW_ID_NONE) return;

  if (!panelOpenWindows.has(windowId)) {
    openPanelAndRemember(windowId, [50, 200, 500, 1200]); // runs alongside the focus check
  }

  // Focus mode: only allow the window(s) that contain focus tabs
  const focusTabIds = await getFocusTabIds();
  if (!focusTabIds) return;
  try {
    const winTabs = await chrome.tabs.query({ windowId });
    const hasFocusTab = winTabs.some(t => focusTabIds.has(t.id));
    if (!hasFocusTab) {
      // Non-focus Chrome window — force back to a focus window
      await enforceActiveFocusTab(focusTabIds);
      await notifyFocusBlocked('switch-tab');
    } else {
      // Correct window, but ensure active tab is a focus tab
      const activeTab = winTabs.find(t => t.active);
      if (activeTab && !focusTabIds.has(activeTab.id)) {
        const focusTab = winTabs.find(t => focusTabIds.has(t.id));
        if (focusTab) await chrome.tabs.update(focusTab.id, { active: true });
      }
    }
  } catch (e) {
    console.warn('focus: window check failed:', e);
  }
});

// Tab group events
try {
  chrome.tabGroups.onCreated.addListener(notifySidepanel);
  chrome.tabGroups.onUpdated.addListener(notifySidepanel);
  chrome.tabGroups.onRemoved.addListener(notifySidepanel);
} catch {}

// Initial badge
updateBadge();

// ── Active time tracking ──────────────────────────────────────────────────────
// REAL, measured "time spent per site". Chrome's history API has no dwell time,
// so we measure it ourselves: while a tab is the active tab in the focused window
// AND the user is not idle, we accrue elapsed seconds to that tab's domain.
// Forward-only (no historical data) and capped per segment to avoid counting a
// tab left open while the user is away.
const TIME_KEY = 'tabpilot_time';            // local: { 'YYYY-MM-DD': { domain: seconds } }
const TIME_SEG_KEY = 'tabpilot_time_segment'; // session: { domain, startedAt }
const SEGMENT_CAP_S = 1800;                   // never bank >30min from one segment
const IDLE_THRESHOLD_S = 60;

function timeDomain(url) {
  try {
    const u = new URL(url);
    // Only track real web pages. Checking the protocol (not the hostname)
    // keeps chrome:// internals out — chrome://extensions has hostname
    // "extensions", which used to slip through and show up as a "site".
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const h = u.hostname.replace(/^www\./, '');
    return h || null;
  } catch { return null; }
}

function timeDayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function bankTimeSegment() {
  try {
    const { [TIME_SEG_KEY]: seg } = await chrome.storage.session.get(TIME_SEG_KEY);
    if (!seg?.domain || !seg.startedAt) return;
    const secs = Math.min(SEGMENT_CAP_S, Math.round((Date.now() - seg.startedAt) / 1000));
    if (secs <= 0) return;
    const key = timeDayKey(seg.startedAt);
    const store = await chrome.storage.local.get(TIME_KEY);
    const data = store[TIME_KEY] || {};
    const day = data[key] || {};
    day[seg.domain] = (day[seg.domain] || 0) + secs;
    data[key] = day;
    // Keep ~35 days of history; prune older.
    const days = Object.keys(data).sort();
    while (days.length > 35) delete data[days.shift()];
    await chrome.storage.local.set({ [TIME_KEY]: data });
  } catch (e) {
    console.error('time tracking: could not save time:', e);
  }
}

async function startTimeSegment(domain) {
  if (!domain) { await chrome.storage.session.remove(TIME_SEG_KEY); return; }
  await chrome.storage.session.set({ [TIME_SEG_KEY]: { domain, startedAt: Date.now() } });
}

// Bank whatever was accruing, then start a fresh segment for the currently
// focused tab — or pause (no segment) if idle / no focused window.
async function retrackOnce() {
  await bankTimeSegment();
  let domain = null;
  try {
    const idle = await chrome.idle.queryState(IDLE_THRESHOLD_S);
    if (idle === 'active') {
      const win = await chrome.windows.getLastFocused({ populate: false });
      if (win?.focused && win.id !== chrome.windows.WINDOW_ID_NONE) {
        const [tab] = await chrome.tabs.query({ active: true, windowId: win.id });
        domain = tab ? timeDomain(tab.url) : null;
      }
    }
  } catch (e) {
    console.warn('time tracking: could not read focused tab:', e);
  }
  await startTimeSegment(domain);
}

// Run retrackOnce one at a time, WITHOUT dropping events.
// The old code used a boolean lock and simply returned when an event arrived
// while a run was in progress. Switching tab and window together fires
// onFocusChanged and onActivated back to back, so the second event was thrown
// away and time kept going to the previous site until the next event or the
// 1-minute alarm. Now an event that arrives mid-run marks "run again", and one
// more run picks up the latest focused tab.
// In-memory on purpose: this only orders work inside one worker lifetime. The
// segment being timed lives in storage.session, so a worker restart loses no
// tracked time.
let _retrackRun = null;   // Promise of the run in progress, or null
let _retrackAgain = false;
function retrackTime() {
  if (_retrackRun) { _retrackAgain = true; return _retrackRun; }
  _retrackRun = (async () => {
    try {
      do {
        _retrackAgain = false;
        try { await retrackOnce(); }
        catch (e) { console.error('time tracking error:', e); }
      } while (_retrackAgain);
    } finally {
      _retrackRun = null;
    }
  })();
  return _retrackRun;
}

try {
  chrome.idle.setDetectionInterval(IDLE_THRESHOLD_S);
  chrome.idle.onStateChanged.addListener(retrackTime);
  chrome.tabs.onActivated.addListener(retrackTime);
  chrome.windows.onFocusChanged.addListener(retrackTime);
  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.url && tab.active) retrackTime();
  });
  // Periodic flush so long uninterrupted focus still accrues (and survives the
  // service worker suspending — the alarm wakes it back up).
  chrome.alarms.create('tabpilot-time-flush', { periodInMinutes: 1 });
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'tabpilot-time-flush') retrackTime(); });
  retrackTime(); // start on SW load
} catch (e) { console.error('time tracking init error:', e); }

// ── Background auto-close ────────────────────────────────────────────────
// Closes idle tabs even when the side panel is shut. Previously the closing
// logic lived ONLY in the Auto-Close panel's React effect, so tabs were closed
// just when that panel happened to be open (that's the "tabs vanished the
// moment I opened the panel" bug). Now an alarm evaluates every minute, plus a
// settings-change listener so toggling it on closes overdue tabs immediately.
const AC_SETTINGS_KEY = 'tabpilot_settings';

function acHostMatches(host, whitelist) {
  if (!host) return false;
  return whitelist.some(w => host === w || host.endsWith('.' + w));
}

async function runAutoClose() {
  try {
    const store = await chrome.storage.local.get(AC_SETTINGS_KEY);
    const s = store[AC_SETTINGS_KEY];
    if (!s || !s.autoCloseEnabled) return;

    const minutes = s.autoClosePreset === 'custom'
      ? parseInt(s.autoCloseCustomMinutes, 10) || 0
      : parseInt(s.autoClosePreset, 10) || 0;
    if (!minutes || minutes <= 0) return;

    const whitelist = (s.autoCloseWhitelist || []).map(d => String(d).toLowerCase());
    const thresholdMs = minutes * 60000;
    const now = Date.now();

    // Tabs hidden by Focus mode live in a "Hidden" group — never auto-close those.
    let hiddenGroupIds = new Set();
    try {
      const groups = await chrome.tabGroups.query({});
      hiddenGroupIds = new Set(groups.filter(g => g.title === 'Hidden').map(g => g.id));
    } catch {}

    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.active || tab.pinned || tab.audible) continue;       // safe tabs
      if (tab.groupId != null && hiddenGroupIds.has(tab.groupId)) continue;
      if (!/^https?:\/\//.test(tab.url || '')) continue;           // leave chrome:// / new-tab alone
      let host = '';
      try { host = new URL(tab.url).hostname.replace(/^www\./, '').toLowerCase(); } catch { continue; }
      if (acHostMatches(host, whitelist)) continue;                // whitelisted
      const last = tab.lastAccessed || 0;                          // Chrome-native last-active time
      if (!last) continue;                                         // unknown → don't touch
      if (now - last >= thresholdMs) {
        try { await chrome.tabs.remove(tab.id); } catch {}
      }
    }
  } catch (e) { console.error('auto-close error:', e); }
}

try {
  chrome.alarms.create('tabpilot-autoclose', { periodInMinutes: 1 });
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'tabpilot-autoclose') runAutoClose(); });
  // React promptly when the user enables/changes the rule (don't wait a minute).
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[AC_SETTINGS_KEY]) runAutoClose();
  });
} catch (e) { console.error('auto-close init error:', e); }
