import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { ArrowLeft, Timer, Star, Flame, Focus, Pause, Play, VolumeX, Volume2, CopyMinus, PanelLeftClose, CirclePause, Trash2, ListFilter, X } from 'lucide-react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ScrollArea } from '@/components/ui/scroll-area';
import { SearchBar } from './SearchBar';
import { QuickActions } from './QuickActions';
import { WindowGroup } from './WindowGroup';
import { DomainView } from './DomainView';
import { DuplicatePanel } from './DuplicatePanel';
import { findDuplicates } from '@/utils/grouping';
import { TabItem, RowHints } from './TabItem';
import { SettingsPanel } from './SettingsPanel';
import { HeatmapPanel } from './HeatmapPanel';
import { FocusMode, getPersistedFocus } from './FocusMode';
import { HelpPanel } from './HelpPanel';
import { CommandPalette } from './CommandPalette';
import { AutoClosePanel } from './AutoClosePanel';
import { ProfilePanel } from './ProfilePanel';
import { ProfileSwitcher, FooterStats } from './ProfileSwitcher';
import { TourGuide, shouldShowTour } from './TourGuide';
import { isExtensionContext } from '@/utils/chromeAdapter';
import { useMockTabs } from '@/hooks/useMockTabs';
import { useChromeTabs } from '@/hooks/useChromeTabs';
import { useSearch } from '@/hooks/useSearch';
import { useSettings } from '@/hooks/useSettings';
import { useFavorites } from '@/hooks/useFavorites';
import { toast } from 'sonner';
import { withListTransition } from '@/utils/listTransition';

// Adaptive hook: both always called (React rules of hooks), Chrome one used in extension context
function useTabsAdapter() {
  const mockTabs = useMockTabs();
  const chromeTabs = useChromeTabs();
  return isExtensionContext() ? chromeTabs : mockTabs;
}

export function Sidebar({ onCollapse }) {
  const tabs = useTabsAdapter();
  const search = useSearch(tabs.allTabs);
  const { settings, updateSetting } = useSettings();
  const { favorites, toggleFavorite, isFavorite } = useFavorites();
  const searchInputRef = useRef(null);
  // The tab list (both views): scope of the close / undo view transitions and of
  // keyboard row navigation.
  const listRef = useRef(null);
  const animateList = useCallback((update) => withListTransition(listRef.current, update), []);

  const [activePanel, setActivePanel] = useState(null);
  const [viewMode, setViewMode] = useState('window');
  const [visitCounts, setVisitCounts] = useState({});
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false);
  const [showTour, setShowTour] = useState(() => shouldShowTour());
  const [confirmPending, setConfirmPending] = useState(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedTabIds, setSelectedTabIds] = useState(new Set());
  const [persistedFocus, setPersistedFocus] = useState(null); // restored from chrome.storage

  // On mount: check if focus mode was active (survives panel reload / window switch)
  useEffect(() => {
    getPersistedFocus().then(saved => {
      if (saved) {
        setPersistedFocus(saved);
        setActivePanel('focus');
      }
    });
  }, []);

  // Cross-window sync: listen for focus state changes from other windows
  useEffect(() => {
    if (!isExtensionContext() || !chrome?.storage?.onChanged) return;
    const handler = (changes) => {
      if (!changes.tabpilot_focus) return;
      const newVal = changes.tabpilot_focus.newValue;
      if (!newVal || !newVal.active) {
        // Focus was exited in another window — exit here too
        setPersistedFocus(null);
        if (activePanel === 'focus') setActivePanel(null);
      } else if (newVal.active && activePanel !== 'focus') {
        // Focus was started in another window — enter here too
        setPersistedFocus(newVal);
        setActivePanel('focus');
      }
    };
    chrome.storage.onChanged.addListener(handler);
    return () => chrome.storage.onChanged.removeListener(handler);
  }, [activePanel]);


  const withConfirm = useCallback((message, action) => {
    if (!settings.confirmActions) { action(); return; }
    setConfirmPending({ message, action });
  }, [settings.confirmActions]);

  // Hidden group IDs — filter these from display (focus mode)
  const hiddenGroupIds = useMemo(() => {
    const ids = new Set();
    tabs.tabGroups.forEach(g => { if (g.title === 'Hidden') ids.add(g.id); });
    return ids;
  }, [tabs.tabGroups]);

  const isTabVisible = useCallback((t) => {
    return !t.groupId || t.groupId === -1 || !hiddenGroupIds.has(t.groupId);
  }, [hiddenGroupIds]);

  // Display-layer filtering: remove hidden group tabs
  const filteredAllTabs = useMemo(() => {
    return tabs.allTabs.filter(isTabVisible);
  }, [tabs.allTabs, isTabVisible]);

  const filteredWindows = useMemo(() => {
    return tabs.windows
      .map(w => ({ ...w, tabs: (w.tabs || []).filter(isTabVisible) }))
      .filter(w => w.tabs.length > 0);
  }, [tabs.windows, isTabVisible]);

  // Single source of duplicate info for the whole sidebar — computed once and
  // shared with the banner, the footer, and the inline row markers (previously
  // each scanned all tabs independently).
  const duplicateInfo = useMemo(() => {
    const groups = findDuplicates(filteredAllTabs);
    const ids = new Set();
    let count = 0;
    for (const g of groups) {
      count += g.tabs.length - 1;
      for (const t of g.tabs) ids.add(t.id);
    }
    return { groups, ids, count };
  }, [filteredAllTabs]);
  const duplicateTabIds = duplicateInfo.ids;

  const toggleSelectMode = useCallback(() => {
    setSelectMode(prev => !prev);
    setSelectedTabIds(new Set());
  }, []);

  const toggleTabSelection = useCallback((tabId) => {
    setSelectedTabIds(prev => {
      const next = new Set(prev);
      if (next.has(tabId)) next.delete(tabId);
      else next.add(tabId);
      return next;
    });
  }, []);

  const selectAllTabs = useCallback(() => {
    setSelectedTabIds(new Set(filteredAllTabs.map(t => t.id)));
  }, [filteredAllTabs]);

  const deselectAllTabs = useCallback(() => {
    setSelectedTabIds(new Set());
  }, []);

  // Select (on) or unselect (off) a set of tabs at once: a site's checkbox.
  const selectTabs = useCallback((ids, on) => {
    setSelectedTabIds(prev => {
      const next = new Set(prev);
      ids.forEach(id => (on ? next.add(id) : next.delete(id)));
      return next;
    });
  }, []);

  const selectAllInWindow = useCallback((windowId) => {
    const win = tabs.windows.find(w => w.id === windowId);
    if (!win) return;
    setSelectedTabIds(prev => {
      const next = new Set(prev);
      const winTabIds = win.tabs.map(t => t.id);
      const allSelected = winTabIds.every(id => next.has(id));
      if (allSelected) winTabIds.forEach(id => next.delete(id));
      else winTabIds.forEach(id => next.add(id));
      return next;
    });
  }, [tabs.windows]);

  // How many windows vanish entirely if these ids go — the user deserves to know
  // that before confirming, not after.
  const countWindowsLost = useCallback((ids) => {
    const closing = new Set(ids);
    return filteredWindows.filter(w => w.tabs.length > 0 && w.tabs.every(t => closing.has(t.id))).length;
  }, [filteredWindows]);

  // One toast with Undo for any close of `count` tabs; Undo reopens them all.
  const undoToast = useCallback((summary, count) => {
    toast.success(summary, {
      duration: 6000,
      action: {
        label: 'Undo',
        onClick: () => animateList(async () => {
          const restored = await tabs.undoCloseTabs(count);
          toast.info(
            restored > 0 ? `Restored ${restored} tab${restored > 1 ? 's' : ''}` : 'Nothing left to restore',
            { duration: 2000 }
          );
        }),
      },
    });
  }, [tabs, animateList]);

  // Every bulk close goes through here: one batched remove, animated, one toast, one undo.
  const closeTabsWithUndo = useCallback((ids, summary) => {
    animateList(() => tabs.closeTabs(ids));
    undoToast(summary, ids.length);
  }, [tabs, animateList, undoToast]);

  const handleBulkClose = useCallback(() => {
    const ids = [...selectedTabIds];
    if (ids.length === 0) return;
    setSelectedTabIds(new Set());
    setSelectMode(false);
    closeTabsWithUndo(ids, `Closed ${ids.length} tab${ids.length > 1 ? 's' : ''}`);
  }, [selectedTabIds, closeTabsWithUndo]);

  // Inverse of bulk close: keep what's selected, close everything else. Scoped to
  // filteredAllTabs so focus-mode hidden tabs are never touched, and pinned tabs
  // are skipped to match Chrome's own "Close other tabs".
  const othersToClose = useMemo(() => {
    if (selectedTabIds.size === 0) return [];
    return filteredAllTabs.filter(t => !selectedTabIds.has(t.id) && !t.pinned);
  }, [filteredAllTabs, selectedTabIds]);

  const handleCloseOthers = useCallback(() => {
    const keptCount = selectedTabIds.size;
    if (keptCount === 0) return;
    const ids = othersToClose.map(t => t.id);
    if (ids.length === 0) { toast.info('No other tabs to close'); return; }
    const pinnedSkipped = filteredAllTabs.filter(t => !selectedTabIds.has(t.id) && t.pinned).length;
    const windowsLost = countWindowsLost(ids);
    // Always confirm, even when the "confirm actions" setting is off: this is the
    // one action that can wipe out the whole window in a single click.
    setConfirmPending({
      message: `Close ${ids.length} other tab${ids.length > 1 ? 's' : ''} and keep the ${keptCount} selected?` +
        (windowsLost > 0 ? ` This closes ${windowsLost} window${windowsLost > 1 ? 's' : ''} entirely.` : ''),
      action: () => {
        setSelectedTabIds(new Set());
        setSelectMode(false);
        closeTabsWithUndo(
          ids,
          `Closed ${ids.length} tab${ids.length > 1 ? 's' : ''}, kept ${keptCount}` +
          (pinnedSkipped > 0 ? ` and ${pinnedSkipped} pinned` : '')
        );
      },
    });
  }, [othersToClose, filteredAllTabs, selectedTabIds, countWindowsLost, closeTabsWithUndo]);

  // Right-click "Close other tabs". Same rules as the bulk "Close rest" above —
  // pinned tabs survive, focus-mode hidden tabs are untouched, always confirms —
  // but scoped to the clicked tab's own window.
  const handleCloseOthersInWindow = useCallback((tabId, windowId) => {
    const win = filteredWindows.find(w => w.id === windowId);
    if (!win) return;
    const ids = win.tabs.filter(t => t.id !== tabId && !t.pinned).map(t => t.id);
    if (ids.length === 0) { toast.info('No other tabs to close in this window'); return; }
    const pinnedSkipped = win.tabs.filter(t => t.id !== tabId && t.pinned).length;
    setConfirmPending({
      message: `Close ${ids.length} other tab${ids.length > 1 ? 's' : ''} in this window?`,
      action: () => closeTabsWithUndo(
        ids,
        `Closed ${ids.length} tab${ids.length > 1 ? 's' : ''}` +
        (pinnedSkipped > 0 ? `, kept ${pinnedSkipped} pinned` : '')
      ),
    });
  }, [filteredWindows, closeTabsWithUndo]);

  const handleDuplicate = useCallback((tabId) => {
    tabs.duplicateTab(tabId);
    toast.success('Tab duplicated', { duration: 1500 });
  }, [tabs]);

  const handleSwitchTab = useCallback((tabId) => {
    const tab = tabs.allTabs.find(t => t.id === tabId);
    // `active` is per-window — every window has its own active tab. So "already
    // here" is only true when the tab is active AND its window is the focused
    // one. Otherwise it's the active tab of *another* window and clicking it
    // must switch windows (the old check fired the "already on this tab" toast
    // and refused to switch).
    const focusedWin = tabs.windows.find(w => w.focused);
    const alreadyHere = tab?.active && (!focusedWin || tab.windowId === focusedWin.id);
    if (alreadyHere) {
      toast.info("You're already on this tab", { duration: 1500 });
      return;
    }
    tabs.switchToTab(tabId);
    setVisitCounts(prev => ({ ...prev, [tabId]: (prev[tabId] || 0) + 1 }));
    if (tab) toast.info(`Switched to: ${tab.title}`, { duration: 1500 });
  }, [tabs]);

  const handleCloseTab = useCallback((tabId) => {
    const tabTitle = tabs.allTabs.find(t => t.id === tabId)?.title?.slice(0, 35) || 'Tab';
    withConfirm(`Close "${tabTitle}"?`, () => {
      animateList(() => tabs.closeTab(tabId));
      toast.success(`Closed: ${tabTitle}`, {
        duration: 3000,
        action: { label: 'Undo', onClick: () => animateList(() => tabs.undoCloseTab()) },
      });
    });
  }, [tabs, withConfirm, animateList]);

  // Same single toast + Undo as every other bulk close.
  const handleCloseDuplicates = useCallback(() => {
    if (duplicateInfo.count === 0) { toast.info('No duplicates found'); return; }
    animateList(async () => {
      const count = await tabs.closeDuplicates();
      if (count > 0) undoToast(`Closed ${count} duplicate tab${count > 1 ? 's' : ''}`, count);
      else toast.info('No duplicates found');
    });
  }, [tabs, duplicateInfo.count, animateList, undoToast]);

  // Toolbar "Group by site" toggle. In another panel the button shows unpressed,
  // so a click there means "show the list by site"; in the list it flips.
  const handleToggleView = useCallback(() => {
    if (activePanel) { setActivePanel(null); setViewMode('domain'); return; }
    setViewMode(prev => prev === 'window' ? 'domain' : 'window');
  }, [activePanel]);

  const handleToggleFocus = useCallback(() => {
    setActivePanel(prev => prev === 'focus' ? null : 'focus');
    setViewMode('window');
  }, []);

  // "Background" is literal: every tab that is not the foreground one in its
  // window. It used to be called "inactive", which read as "idle for a while" and
  // made suspending 15 of 16 tabs look like a bug.
  // Note the await — without it this compared a Promise to 0 and always claimed
  // there was nothing to suspend, even right after suspending tabs.
  const handleSuspendBackground = useCallback(async () => {
    const { attempted, suspended } = await tabs.suspendBackgroundTabs();
    if (suspended > 0) {
      const refused = attempted - suspended;
      toast.success(
        `Suspended ${suspended} background tab${suspended > 1 ? 's' : ''}` +
        (refused > 0 ? `, ${refused} could not be suspended` : '')
      );
    } else if (attempted > 0) {
      toast.info(`Chrome would not suspend ${attempted === 1 ? 'that tab' : 'any of those tabs'} right now`);
    } else {
      toast.info('No background tabs to suspend');
    }
  }, [tabs]);

  const handleUnsuspendAll = useCallback(async () => {
    const count = await tabs.unsuspendAll();
    if (count > 0) toast.success(`Restored ${count} tab${count > 1 ? 's' : ''}`);
    else toast.info('No suspended tabs');
  }, [tabs]);

  // Paused tabs as a group. Close: every visible tab Chrome has paused, with the
  // same single toast + Undo every bulk close uses (More menu and footer).
  // Select: enter select mode with exactly the paused tabs ticked, so the action
  // bar can close them or keep only them.
  const pausedIds = useMemo(
    () => filteredAllTabs.filter(t => tabs.suspendedTabs.has(t.id)).map(t => t.id),
    [filteredAllTabs, tabs.suspendedTabs]
  );
  const handleClosePaused = useCallback(() => {
    if (pausedIds.length === 0) { toast.info('No paused tabs'); return; }
    closeTabsWithUndo(pausedIds, `Closed ${pausedIds.length} paused tab${pausedIds.length > 1 ? 's' : ''}`);
  }, [pausedIds, closeTabsWithUndo]);
  const handleSelectPaused = useCallback(() => {
    if (pausedIds.length === 0) { toast.info('No paused tabs'); return; }
    setActivePanel(null);
    setSelectMode(true);
    setSelectedTabIds(new Set(pausedIds));
  }, [pausedIds]);

  const handleUnmuteAll = useCallback(() => {
    tabs.unmuteAll();
    toast.success('All tabs unmuted');
  }, [tabs]);

  // Keep-open handler for auto-close pre-warning — adds tab to visitCounts which
  // removes it from atRiskTabs evaluation, effectively resetting the auto-close timer
  const handleKeepOpenTab = useCallback((tabId) => {
    setVisitCounts(prev => ({ ...prev, [tabId]: (prev[tabId] || 0) + 1 }));
    const tab = tabs.allTabs.find(t => t.id === tabId);
    toast.success(`Kept open: ${tab?.title?.slice(0, 35) || 'Tab'}`, { duration: 1500 });
  }, [tabs]);

  // Keyboard. Rows are focusable (tabIndex -1) and keys act only on the row that
  // has focus, so nothing can act on a tab you cannot see. ArrowDown from the
  // search field (or nowhere) enters the list; Up/Down move between visible rows;
  // Enter opens (or ticks, in select mode); Delete/Backspace closes. Esc leaves
  // select mode.
  useEffect(() => {
    const handler = (e) => {
      // Keys inside the toolbar, the More menu, the action bar or an open
      // suggestion list belong to them.
      if (e.defaultPrevented || e.target.closest?.('[focusgroup], [popover], [role="menu"], [role="dialog"]')) return;
      // Cmd+K (mac) / Ctrl+K (win/linux) opens the command palette.
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdPaletteOpen(true);
        return;
      }
      if (cmdPaletteOpen) return;
      if (e.key === 'Escape' && selectMode) { setSelectMode(false); setSelectedTabIds(new Set()); return; }

      const row = e.target.closest?.('.tr-row');
      const rows = () => [...(listRef.current?.querySelectorAll('.tr-row') || [])].filter(r => r.checkVisibility());
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const outside = e.target === document.body || e.target === searchInputRef.current;
        if (!row && !(outside && e.key === 'ArrowDown')) return;
        const list = rows();
        const next = row ? list[list.indexOf(row) + (e.key === 'ArrowDown' ? 1 : -1)] : list[0];
        if (!next) return;
        e.preventDefault();
        next.focus();
        next.scrollIntoView({ block: 'nearest' });
        return;
      }
      if (!row || e.target !== row) return;
      const tab = filteredAllTabs.find(t => String(t.id) === row.dataset.tabId);
      if (!tab) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (selectMode) toggleTabSelection(tab.id); else handleSwitchTab(tab.id);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && !selectMode) {
        e.preventDefault();
        const list = rows();
        const i = list.indexOf(row);
        (list[i + 1] || list[i - 1])?.focus(); // keep focus in the list
        handleCloseTab(tab.id);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [filteredAllTabs, handleSwitchTab, handleCloseTab, toggleTabSelection, cmdPaletteOpen, selectMode]);

  const sharedTabProps = {
    showFavicons: settings.showFavicons,
    showUrls: settings.showUrls,
    compact: settings.compactMode,
    highlightText: search.query ? search.highlightText : null,
    matchingTabIds: search.matchingTabIds,
    windows: filteredWindows,
    suspendedTabs: tabs.suspendedTabs,
    duplicateTabIds,
    onSwitch: handleSwitchTab,
    onClose: handleCloseTab,
    onPin: tabs.pinTab,
    onMute: tabs.muteTab,
    onDuplicate: handleDuplicate,
    onMoveToWindow: tabs.moveTab,
    onMoveToNewWindow: tabs.moveTabToNewWindow,
    onCloseOthers: handleCloseOthersInWindow,
    onCloseToRight: tabs.closeTabsToRight,
    onReorderTab: tabs.reorderTab,
    onMoveTab: tabs.moveTab,
    onSuspend: tabs.suspendTab,
    onUnsuspend: tabs.unsuspendTab,
    isFavorite,
    toggleFavorite,
    selectMode,
    selectedTabIds,
    onToggleSelect: toggleTabSelection,
    onSelectAllInWindow: selectAllInWindow,
    onSelectTabs: selectTabs,
  };

  // Everything that is not search, view switch or select lives in the toolbar's
  // single "More actions" menu. New tab / new window are gone: Chrome has them.
  const menuItems = [
    { id: 'focus', icon: Focus, label: 'Focus mode', onClick: handleToggleFocus },
    { id: 'heatmap', icon: Flame, label: 'Activity', onClick: () => setActivePanel(prev => prev === 'heatmap' ? null : 'heatmap') },
    { id: 'autoclose', icon: Timer, label: 'Auto-close', onClick: () => setActivePanel('autoclose') },
    { id: 'sep1', sep: true },
    { id: 'suspend', icon: Pause, label: 'Suspend background tabs', onClick: handleSuspendBackground },
    { id: 'resume', icon: Play, label: 'Resume paused tabs', onClick: handleUnsuspendAll },
    { id: 'select-paused', icon: CirclePause, label: 'Select paused tabs', onClick: handleSelectPaused },
    { id: 'close-paused', icon: Trash2, label: 'Close paused tabs', onClick: handleClosePaused },
    { id: 'mute', icon: VolumeX, label: 'Mute all', onClick: () => { tabs.muteAll(); toast.success('All tabs muted'); } },
    { id: 'unmute', icon: Volume2, label: 'Unmute all', onClick: handleUnmuteAll },
    { id: 'dupes', icon: CopyMinus, label: 'Close duplicates', onClick: handleCloseDuplicates },
    // Web preview only: the Chrome side panel has no collapse API.
    ...(onCollapse && !isExtensionContext() ? [
      { id: 'sep2', sep: true },
      { id: 'collapse', icon: PanelLeftClose, label: 'Collapse sidebar', onClick: () => onCollapse() },
    ] : []),
  ];

  const showBackButton = ['settings', 'heatmap', 'help', 'autoclose', 'profiles'].includes(activePanel);

  if (activePanel === 'focus') {
    return (
      <TooltipProvider delayDuration={300}>
        <div className="tr-panel flex flex-col h-full bg-background font-body" data-testid="sidebar">
          <FocusMode
            allTabs={tabs.allTabs}
            windows={tabs.windows}
            onSwitch={handleSwitchTab}
            onExit={() => { setActivePanel(null); setPersistedFocus(null); }}
            onHideTabs={tabs.hideTabs}
            onUnhideTabs={tabs.unhideTabs}
            persistedFocus={persistedFocus}
          />
          <div className="tr-foot"><FooterStats allTabs={tabs.allTabs} suspendedCount={tabs.suspendedTabs.size} dupCount={duplicateInfo.count} /></div>
        </div>
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div className="tr-panel flex flex-col h-full bg-background font-body" data-testid="sidebar">
        <CommandPalette allTabs={tabs.allTabs} onSwitch={handleSwitchTab} isOpen={cmdPaletteOpen} onClose={() => setCmdPaletteOpen(false)} />

        {/* First-time tour */}
        {showTour && <TourGuide onComplete={() => setShowTour(false)} />}

        {/* Confirm action dialog */}
        {confirmPending && (
          <div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/50" onClick={() => setConfirmPending(null)}>
            <div
              className="bg-popover border border-border rounded-2xl p-5 shadow-2xl w-[280px] space-y-4 animate-slide-in"
              onClick={(e) => e.stopPropagation()}
              data-testid="confirm-dialog"
            >
              <p className="text-[13px] font-body text-foreground leading-relaxed">{confirmPending.message}</p>
              <div className="flex gap-2">
                <button
                  data-testid="confirm-action-btn"
                  onClick={() => { confirmPending.action(); setConfirmPending(null); }}
                  className="cursor-pointer flex-1 h-8 text-[11px] font-heading font-semibold bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                >
                  Confirm
                </button>
                <button
                  data-testid="cancel-action-btn"
                  onClick={() => setConfirmPending(null)}
                  className="cursor-pointer flex-1 h-8 text-[11px] font-heading text-muted-foreground border border-border rounded-lg hover:text-foreground hover:bg-[hsl(var(--hover-subtle))] transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Header: one row, search plus at most three icon buttons */}
        <div className="tr-hdr" data-testid="sidebar-header">
          <SearchBar
            query={search.query} setQuery={search.setQuery}
            resultCount={search.resultCount} clearSearch={search.clearSearch}
            inputRef={searchInputRef} suggestions={search.suggestions}
            onSwitchTab={handleSwitchTab}
          />
          <QuickActions
            viewMode={viewMode} onToggleView={handleToggleView} inListView={!activePanel}
            selectMode={selectMode} onToggleSelectMode={toggleSelectMode} showSelect={!activePanel}
            menuItems={menuItems}
          />
        </div>
        <RowHints />

        {/* Back button — always visible outside scroll area */}
        {showBackButton && (
          <button
            data-testid={`back-from-${activePanel}`}
            onClick={() => setActivePanel(null)}
            className="cursor-pointer flex items-center gap-1.5 px-3 py-1.5 text-[10px] text-muted-foreground hover:text-foreground transition-colors w-full border-b border-border/30 bg-background"
          >
            <ArrowLeft size={10} strokeWidth={1.5} /> Back to tabs
          </button>
        )}

        {/* Content */}
        <ScrollArea className="flex-1">
          <div className="w-full" data-testid="sidebar-scroll-content">
          {activePanel === 'settings' ? (
            <div className="animate-panel-enter"><SettingsPanel settings={settings} onUpdate={updateSetting} onOpenProfiles={() => setActivePanel('profiles')} /></div>
          ) : activePanel === 'heatmap' ? (
            <div className="animate-panel-enter">
              <HeatmapPanel allTabs={tabs.allTabs} onSwitch={handleSwitchTab} selectMode={selectMode} selectedTabIds={selectedTabIds} onToggleSelect={toggleTabSelection} />
            </div>
          ) : activePanel === 'help' ? (
            <div className="animate-panel-enter"><HelpPanel onBack={() => setActivePanel(null)} /></div>
          ) : activePanel === 'autoclose' ? (
            <div className="animate-panel-enter">
              <AutoClosePanel allTabs={filteredAllTabs} onClose={handleCloseTab} onAutoClose={tabs.closeTab} settings={settings} onUpdateSetting={updateSetting} visitCounts={visitCounts} onKeepOpen={handleKeepOpenTab} />
            </div>
          ) : activePanel === 'profiles' ? (
            <div className="animate-panel-enter"><ProfilePanel /></div>
          ) : (
            <div ref={listRef}>
              {/* Duplicate banner sits at the top, next to the tabs it refers to */}
              <DuplicatePanel allTabs={filteredAllTabs} duplicates={duplicateInfo.groups} onCloseDuplicates={handleCloseDuplicates} onCloseTab={handleCloseTab} />
              {/* Favorites section — proper card (border + rounded + tint)
                  so it reads as a distinct group. Stars are hidden on
                  TabItems inside (via hideStar) because the section header
                  already marks these as favorites — no need to repeat it
                  per row. User can still unfavorite via right-click menu. */}
              {(() => {
                const favoritedTabs = filteredAllTabs.filter(t => isFavorite(t.url));
                if (favoritedTabs.length === 0) return null;
                return (
                  <div className="ml-2 mr-0.5 my-1.5 rounded-md border border-primary/30 bg-primary/[0.05] overflow-hidden" data-testid="favorites-section">
                    <div className="flex items-center gap-1.5 px-2.5 pt-2 pb-1">
                      <Star size={12} className="text-primary shrink-0" fill="currentColor" strokeWidth={2} />
                      <span className="text-[11px] font-heading font-semibold text-primary/90 truncate">
                        Favorites
                      </span>
                      <span className="text-[11px] font-mono text-primary/50 ml-auto">{favoritedTabs.length}</span>
                    </div>
                    <div className="pb-1">
                      {favoritedTabs.map(tab => (
                        <TabItem
                          key={tab.id}
                          tab={tab}
                          isActive={tab.active}
                          showFavicons={settings.showFavicons}
                          showUrls={false}
                          compact={true}
                          suspended={tabs.suspendedTabs.has(tab.id)}
                          isDuplicate={duplicateTabIds.has(tab.id)}
                          onSwitch={handleSwitchTab}
                          onClose={handleCloseTab}
                          onPin={tabs.pinTab}
                          onMute={tabs.muteTab}
                          onDuplicate={handleDuplicate}
                          onMoveToNewWindow={tabs.moveTabToNewWindow}
                          onMoveToWindow={tabs.moveTab}
                          onCloseOthers={handleCloseOthersInWindow}
                          onCloseToRight={tabs.closeTabsToRight}
                          onSuspend={tabs.suspendTab}
                          onUnsuspend={tabs.unsuspendTab}
                          isFavorite={isFavorite}
                          toggleFavorite={toggleFavorite}
                          hideStar={true}
                          windows={filteredWindows}
                          currentWindowId={tab.windowId}
                          selectMode={selectMode}
                          isSelected={selectedTabIds.has(tab.id)}
                          onToggleSelect={toggleTabSelection}
                        />
                      ))}
                    </div>
                  </div>
                );
              })()}
              <div className="tr-list px-1 pb-2">
              {viewMode === 'window' ? (
                filteredWindows.map(win => (
                  <WindowGroup
                    key={win.id} window={win} tabGroups={tabs.tabGroups}
                    onCloseWindow={(winId) => {
                      // Always confirm window close regardless of settings
                      setConfirmPending({ message: 'Close this window and all its tabs?', action: () => tabs.closeWindow(winId) });
                    }}
                    onMinimizeWindow={tabs.minimizeWindow}
                    onCreateTabInWindow={tabs.createTabInWindow}
                    onRenameWindow={tabs.renameWindow}
                    {...sharedTabProps}
                  />
                ))
              ) : (
                <DomainView allTabs={filteredAllTabs} {...sharedTabProps} />
              )}
              </div>
              {(filteredAllTabs.length === 0 || (search.query.trim() && search.resultCount === 0)) && (
                <div className="px-4 py-12 text-center" data-testid="empty-state">
                  <p className="text-[12px] font-body text-muted-foreground">
                    {search.query ? `No tabs match "${search.query}"` : 'No tabs open'}
                  </p>
                  {search.query && (
                    <button
                      onClick={search.clearSearch}
                      className="cursor-pointer mt-2 text-[11px] font-heading font-semibold text-primary hover:underline"
                    >
                      Clear search
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
          </div>
        </ScrollArea>

        {/* Select mode: compact action bar above the footer. Count, then icon
            actions with tooltips. An action that cannot run stays focusable
            (aria-disabled) and its tooltip says why. */}
        {selectMode && !activePanel && (() => {
          const n = selectedTabIds.size;
          const total = filteredAllTabs.length;
          const allSel = total > 0 && n === total;
          const keepWhy = n === 0
            ? 'Select the tabs to keep first'
            : othersToClose.length > 0 ? null
              : allSel ? 'Nothing else to close' : 'Nothing else to close. Pinned tabs are always kept';
          const acts = [
            { id: 'close', icon: Trash2, label: 'Close selected tabs', tip: n ? `Close ${n} selected` : 'Select tabs to close', off: n === 0, run: handleBulkClose, testid: 'bulk-close-btn' },
            { id: 'keep', icon: ListFilter, label: 'Keep only selected tabs', tip: keepWhy || `Keep these ${n}, close the other ${othersToClose.length}`, off: !!keepWhy, run: handleCloseOthers, testid: 'bulk-close-others-btn' },
            { id: 'clear', icon: X, label: 'Clear selection', tip: 'Clear selection', off: n === 0, run: deselectAllTabs, testid: 'bulk-clear-btn' },
          ];
          return (
            <div className="tr-actbar" data-testid="bulk-action-bar">
              <div className="tr-actbar-in" role="toolbar" aria-label="Selected tabs" {...{ focusgroup: 'toolbar' }}>
                <input
                  type="checkbox"
                  className="tr-cbx"
                  checked={allSel}
                  ref={(el) => { if (el) el.indeterminate = n > 0 && !allSel; }}
                  onChange={allSel ? deselectAllTabs : selectAllTabs}
                  aria-label="Select all tabs"
                  data-testid="select-all-checkbox"
                />
                <span className="n" data-testid="selected-count" aria-live="polite">{n} selected</span>
                <span className="sp" />
                {acts.map(({ id, icon: Icon, label, off, run, testid }) => (
                  <button
                    key={id}
                    type="button"
                    className="tr-ib"
                    aria-label={label}
                    aria-disabled={off || undefined}
                    onClick={() => { if (!off) run(); }}
                    data-testid={testid}
                    {...{ interestfor: `tr-tip-act-${id}` }}
                  >
                    <Icon aria-hidden="true" strokeWidth={1.75} />
                  </button>
                ))}
              </div>
              {acts.map(({ id, tip }) => (
                <div key={id} id={`tr-tip-act-${id}`} popover="hint" className="tr-hint" aria-hidden="true">{tip}</div>
              ))}
            </div>
          );
        })()}

        <ProfileSwitcher onOpenSettings={() => setActivePanel('settings')} onOpenHelp={() => setActivePanel('help')} onOpenProfiles={() => setActivePanel('profiles')} allTabs={filteredAllTabs} suspendedCount={tabs.suspendedTabs.size} dupCount={duplicateInfo.count} onReopenPaused={handleUnsuspendAll} onClosePaused={handleClosePaused} />
      </div>
    </TooltipProvider>
  );
}
