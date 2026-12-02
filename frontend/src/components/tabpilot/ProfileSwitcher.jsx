import { useMemo, useState, useEffect } from 'react';
import { FileText, Volume2, Pause, CopyMinus, Settings, HelpCircle, Users, RotateCcw, Trash2 } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Root as Popover, Trigger as PopoverTrigger, Portal as PopoverPortal, Content as PopoverContent } from '@radix-ui/react-popover';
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

// Footer stats: icon plus number each. Neutral at zero; audio takes the accent
// and paused / duplicates turn amber when there are any. Each stat has a
// tooltip (native interest hint) and its words for screen readers. With
// onReopenPaused / onClosePaused the paused count is a button that opens a
// small menu to reopen or close every paused tab. Also used by Focus mode.
export function FooterStats({ allTabs = [], suspendedCount = 0, dupCount = 0, onReopenPaused, onClosePaused }) {
  const [pausedOpen, setPausedOpen] = useState(false);
  const audibleCount = useMemo(() => allTabs.filter(t => t.audible && !t.mutedInfo?.muted).length, [allTabs]);
  const stats = [
    { key: 'tabs', icon: FileText, label: 'Tabs', value: allTabs.length, cls: 'tabs' },
    { key: 'audio', icon: Volume2, label: 'Playing audio', value: audibleCount, cls: audibleCount > 0 ? 'hot' : '' },
    { key: 'paused', icon: Pause, label: 'Paused tabs', value: suspendedCount, cls: suspendedCount > 0 ? 'amber' : '' },
    { key: 'dupes', icon: CopyMinus, label: 'Duplicate tabs', value: dupCount, cls: dupCount > 0 ? 'amber' : '' },
  ];
  const canActOnPaused = suspendedCount > 0 && (onReopenPaused || onClosePaused);

  return (
    <div className="tr-stats" data-testid="stats-bar">
      {stats.map(({ key, icon: Icon, label, value, cls }) => {
        const tipId = `tr-tip-stat-${key}`;
        const tip = <div id={tipId} popover="hint" className="tr-hint" aria-hidden="true">{label}</div>;
        if (key === 'paused' && canActOnPaused) {
          return (
            <Popover key={key} open={pausedOpen} onOpenChange={setPausedOpen}>
              <PopoverTrigger asChild>
                <button type="button" className={`tr-stat btn ${cls}`} data-testid="footer-paused-btn" aria-label={`${value} paused tabs`} {...(pausedOpen ? {} : { interestfor: tipId })}>
                  <Icon aria-hidden="true" strokeWidth={2} />{value}
                </button>
              </PopoverTrigger>
              {tip}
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
        // Static stats are not controls, and interest hints need a button or link,
        // so these keep the Radix hover tooltip; a hidden word gives screen readers the meaning.
        return (
          <Tooltip key={key}>
            <TooltipTrigger asChild>
              <span className={`tr-stat ${cls}`} data-testid={`stat-${key}`}>
                <Icon aria-hidden="true" strokeWidth={2} />{value}<span className="sr-only"> {label}</span>
              </span>
            </TooltipTrigger>
            <TooltipContent side="top">{label}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}

// Footer bar: stats on the left; Help, Settings, Profiles on the right as icon
// buttons with native interest tooltips. Profiles sits in the corner, the
// easiest pointer target, with Help (least used) furthest from it.
export function ProfileSwitcher({ onOpenSettings, onOpenHelp, onOpenProfiles, allTabs = [], suspendedCount = 0, dupCount = 0, onReopenPaused, onClosePaused }) {
  const activeProfile = useActiveProfile();
  const profileTip = activeProfile ? `${activeProfile.name}: switch profile` : 'Profiles and windows';

  return (
    <div className="tr-foot" data-testid="profile-bottom-bar">
      <FooterStats allTabs={allTabs} suspendedCount={suspendedCount} dupCount={dupCount} onReopenPaused={onReopenPaused} onClosePaused={onClosePaused} />
      <div className="tr-foot-acts">
        <button type="button" onClick={onOpenHelp} aria-label="Help" data-testid="footer-help-btn" className="tr-ib" {...{ interestfor: 'tr-tip-help' }}>
          <HelpCircle aria-hidden="true" strokeWidth={1.75} />
        </button>
        <button type="button" onClick={onOpenSettings} aria-label="Settings" data-testid="footer-settings-btn" className="tr-ib" {...{ interestfor: 'tr-tip-settings' }}>
          <Settings aria-hidden="true" strokeWidth={1.75} />
        </button>
        {onOpenProfiles && (
          <button type="button" onClick={onOpenProfiles} aria-label={activeProfile ? `Profile: ${activeProfile.name}` : 'Switch profile'} data-testid="footer-profiles-btn" className="tr-ib" {...{ interestfor: 'tr-tip-profiles' }}>
            {activeProfile ? (
              activeProfile.picture ? (
                <img src={activeProfile.picture} alt="" className="tr-avatar" />
              ) : (
                <span className="tr-avatar" style={{ background: avatarColor(activeProfile.name) }}>
                  {(activeProfile.name || '?').charAt(0).toUpperCase()}
                </span>
              )
            ) : (
              <Users aria-hidden="true" strokeWidth={1.75} />
            )}
          </button>
        )}
      </div>
      <div id="tr-tip-help" popover="hint" className="tr-hint" aria-hidden="true">Help</div>
      <div id="tr-tip-settings" popover="hint" className="tr-hint" aria-hidden="true">Settings</div>
      {onOpenProfiles && <div id="tr-tip-profiles" popover="hint" className="tr-hint" aria-hidden="true">{profileTip}</div>}
    </div>
  );
}
