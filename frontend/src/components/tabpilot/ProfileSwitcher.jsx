import { useMemo, useState, useEffect } from 'react';
import { FileText, Volume2, Pause, AlertTriangle, Settings, HelpCircle, Users, ChevronUp, ChevronDown, RotateCcw, Trash2 } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Root as Popover, Trigger as PopoverTrigger, Portal as PopoverPortal, Content as PopoverContent } from '@radix-ui/react-popover';
import { normalizeUrl } from '@/utils/grouping';
import { isExtensionContext, chromeStorageGet, chromeGetProfiles } from '@/utils/chromeAdapter';

// Same avatar palette/logic as the Profiles panel, so the footer avatar matches.
const AVATAR_COLORS = ['#8ab4f8', '#81c995', '#f28b82', '#fdd663', '#c58af9', '#78d9ec', '#fcad70', '#ff8bcb', '#a8dab5', '#b4a7d6'];
function avatarColor(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

// Resolves the active Chrome profile for the footer avatar. Reads the cached
// meta first (instant); if it's missing but a verified profile exists, asks the
// native host once and caches the result. Stays null (→ generic icon) until set up.
function useActiveProfile() {
  const [profile, setProfile] = useState(null);
  useEffect(() => {
    if (!isExtensionContext()) return;
    let cancelled = false;

    const resolve = async () => {
      const data = await chromeStorageGet(['tabpilot_active_profile', 'tabpilot_my_profile', 'tabpilot_profile_verified']);
      if (cancelled) return;
      if (data?.tabpilot_active_profile) { setProfile(data.tabpilot_active_profile); return; }
      if (data?.tabpilot_my_profile && data?.tabpilot_profile_verified) {
        const res = await chromeGetProfiles();
        if (cancelled) return;
        const p = res?.profiles?.find(pr => pr.directory === data.tabpilot_my_profile);
        if (p) setProfile({ directory: p.directory, name: p.name, userName: p.userName, picture: p.picture || null });
      }
    };
    resolve();

    if (!chrome?.storage?.onChanged) return;
    const handler = (changes) => { if (changes.tabpilot_active_profile) resolve(); };
    chrome.storage.onChanged.addListener(handler);
    return () => { cancelled = true; chrome.storage.onChanged.removeListener(handler); };
  }, []);
  return profile;
}

// Footer bar: live tab stats on the left, control cluster on the bottom-right.
// Profiles get a dedicated icon here (not buried under Settings) so switching
// Chrome profiles is one click; Settings stays alongside it.
export function ProfileSwitcher({ onOpenSettings, onOpenHelp, onOpenProfiles, allTabs = [], suspendedCount = 0, dupCount: dupCountProp, onReopenPaused, onClosePaused }) {
  const activeProfile = useActiveProfile();
  const [pausedOpen, setPausedOpen] = useState(false);
  const tabCount = allTabs.length;
  const audibleCount = useMemo(
    () => allTabs.filter(t => t.audible && !t.mutedInfo?.muted).length,
    [allTabs]
  );
  const localDupCount = useMemo(() => {
    const urlMap = {};
    let d = 0;
    allTabs.forEach(t => {
      if (!t.url) return;
      const n = normalizeUrl(t.url);
      if (!n) return;
      if (urlMap[n]) d++;
      else urlMap[n] = true;
    });
    return d;
  }, [allTabs]);
  const dupCount = dupCountProp ?? localDupCount;

  // Neutral by default; audio and duplicates keep their colour when non-zero.
  const stats = [
    { key: 'tabs', icon: FileText, label: 'Tabs', value: tabCount, cls: 'tabs' },
    { key: 'audio', icon: Volume2, label: 'Playing audio', value: audibleCount, cls: audibleCount > 0 ? '!text-emerald-500 [&>svg]:!text-emerald-500' : '' },
    { key: 'paused', icon: Pause, label: 'Paused tabs', value: suspendedCount },
    { key: 'dupes', icon: AlertTriangle, label: 'Duplicates', value: dupCount, cls: dupCount > 0 ? '!text-rose-500 [&>svg]:!text-rose-500' : '' },
  ];

  return (
    <div className="tr-foot" data-testid="profile-bottom-bar">
        {/* Always show all four — keeps the home footer consistent with the
            Focus-mode footer (which shows them all), so stats don't appear/vanish. */}
        <div className="tr-stats" data-testid="stats-bar">
          {stats.map(({ key, icon: Icon, label, value, cls = '' }) => {
            // Paused count is a button when there is something paused: it opens a
            // small popover to reopen or close every paused tab.
            if (key === 'paused' && value > 0 && (onReopenPaused || onClosePaused)) {
              return (
                <Popover key={key} open={pausedOpen} onOpenChange={setPausedOpen}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <PopoverTrigger asChild>
                        <button type="button" className="tr-stat warn" data-testid="footer-paused-btn" aria-label={`${value} paused tabs`}>
                          <Icon strokeWidth={2} />{value}
                          {pausedOpen ? <ChevronDown className="chev" strokeWidth={2} /> : <ChevronUp className="chev" strokeWidth={2} />}
                        </button>
                      </PopoverTrigger>
                    </TooltipTrigger>
                    {!pausedOpen && <TooltipContent side="top">{label}</TooltipContent>}
                  </Tooltip>
                  <PopoverPortal>
                  <PopoverContent side="top" align="start" alignOffset={-12} sideOffset={7} className="tr-pop" data-testid="paused-popover" aria-label="Paused tabs">
                    <div className="t">{value} paused tab{value > 1 ? 's' : ''}</div>
                    <div className="d">Paused by Chrome to save memory.</div>
                    <div className="acts">
                      <button type="button" className="tr-btn" data-testid="paused-reopen-all"
                        onClick={() => { setPausedOpen(false); onReopenPaused?.(); }}>
                        <RotateCcw strokeWidth={2} />Reopen all
                      </button>
                      <button type="button" className="tr-btn destructive" data-testid="paused-close-all"
                        onClick={() => { setPausedOpen(false); onClosePaused?.(); }}>
                        <Trash2 strokeWidth={2} />Close all paused
                      </button>
                    </div>
                  </PopoverContent>
                  </PopoverPortal>
                </Popover>
              );
            }
            return (
              <Tooltip key={key}>
                <TooltipTrigger asChild>
                  <span className={`tr-stat ${cls}`} data-testid={`stat-${key}`}>
                    <Icon strokeWidth={2} />{value}
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top">{label}</TooltipContent>
              </Tooltip>
            );
          })}
        </div>

        {/* Help → Settings → Profiles, left to right. The crucial Profiles
            control sits in the bottom-right corner — the easiest pointer target
            (Fitts's law) — with Help (least used) furthest from it. */}
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={onOpenHelp}
                aria-label="Help"
                data-testid="footer-help-btn"
                className="tr-btn ghost icon"
              >
                <HelpCircle strokeWidth={2} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-[10px] font-body">Help</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={onOpenSettings}
                aria-label="Settings"
                data-testid="footer-settings-btn"
                className="tr-btn ghost icon"
              >
                <Settings strokeWidth={2} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-[10px] font-body">Settings</TooltipContent>
          </Tooltip>
          {onOpenProfiles && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={onOpenProfiles}
                  aria-label={activeProfile ? `Profile: ${activeProfile.name}` : 'Switch profile'}
                  data-testid="footer-profiles-btn"
                  className="tr-btn ghost icon"
                >
                  {activeProfile ? (
                    activeProfile.picture ? (
                      <img src={activeProfile.picture} alt="" className="w-[18px] h-[18px] rounded-full object-cover ring-1 ring-border/50" />
                    ) : (
                      <span
                        className="w-[18px] h-[18px] rounded-full flex items-center justify-center text-[9px] font-bold text-black/70 ring-1 ring-border/50"
                        style={{ background: avatarColor(activeProfile.name) }}
                      >
                        {(activeProfile.name || '?').charAt(0).toUpperCase()}
                      </span>
                    )
                  ) : (
                    <Users strokeWidth={2} />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-[10px] font-body">
                {activeProfile ? `${activeProfile.name} · switch profile` : 'Profiles & windows'}
              </TooltipContent>
            </Tooltip>
          )}
        </div>
    </div>
  );
}
