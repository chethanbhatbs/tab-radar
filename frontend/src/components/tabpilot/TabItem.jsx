import { memo } from 'react';
import { getDisplayDomain, getFaviconUrl, handleFaviconError, getLetterAvatar } from '@/utils/grouping';
import { Pin, Volume2, VolumeX, X, Loader2, Copy, Star, CirclePause } from 'lucide-react';
import {
  ContextMenu, ContextMenuContent, ContextMenuItem,
  ContextMenuSeparator, ContextMenuSub, ContextMenuSubTrigger,
  ContextMenuSubContent, ContextMenuTrigger
} from '@/components/ui/context-menu';
import { toast } from 'sonner';

const PAUSED_TIP = 'Paused by Chrome to save memory';

// One shared tooltip per row control. Many buttons point at the same hint with
// interestfor; the browser anchors it to whichever button showed it. Render once
// per panel, outside the list, so an open hint never sits inside a row.
// aria-hidden: each hint repeats its button's aria-label, so it must not be read twice.
export function RowHints() {
  const tips = [
    ['tr-tip-close', 'Close tab'],
    ['tr-tip-unpin', 'Unpin tab'],
    ['tr-tip-mute', 'Mute tab'],
    ['tr-tip-unmute', 'Unmute tab'],
    ['tr-tip-paused', PAUSED_TIP],
  ];
  return tips.map(([id, text]) => (
    <div key={id} id={id} popover="hint" className="tr-hint" aria-hidden="true">{text}</div>
  ));
}

function TabItemImpl({
  tab, isActive, showFavicons, showUrls, compact, suspended, isDuplicate,
  highlightText, onSwitch, onClose, onPin, onMute, onDuplicate,
  onMoveToNewWindow, onMoveToWindow, onCloseOthers, onCloseToRight,
  onSuspend, onUnsuspend,
  windows, currentWindowId,
  onDragStart, onDragEnd,
  onHoverEnter, onHoverLeave,
  selectMode, isSelected, onToggleSelect,
  isFavorite, toggleFavorite,
  hideStar = false,  // suppress the star slot (used inside the Favorites box)
}) {
  const domain = getDisplayDomain(tab.url);
  const faviconUrl = showFavicons ? getFaviconUrl(tab.url, tab.favIconUrl) : null;
  const avatar = !faviconUrl ? getLetterAvatar(tab.url) : null;
  const isLoading = tab.status === 'loading';
  const isPinned = tab.pinned;
  const isAudible = tab.audible && !tab.mutedInfo?.muted;
  const isMuted = tab.mutedInfo?.muted;
  const isSuspended = suspended;
  const tabIsFavorite = isFavorite?.(tab.url);

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(tab.url);
    toast.success('URL copied');
  };

  const otherWindows = windows?.filter(w => w.id !== currentWindowId) || [];

  // The row: favicon, title, domain on a second line, then pin / mute / paused
  // markers and a close button that shows on hover or keyboard focus. The whole
  // row is draggable, so there is no separate grip. Icon-only buttons get a
  // native interest tooltip (see RowHints) plus an aria-label.
  // Labels keep the full text in the DOM; CSS truncates and reveals it on hover.
  const label = (text) => <span className="tr-trunc"><span>{highlightText ? highlightText(text) : text}</span></span>;
  const row = (
        <div
          data-testid={`tab-item-${tab.id}`}
          data-tab-id={tab.id}
          tabIndex={-1}
          draggable
          onDragStart={(e) => { e.currentTarget.classList.add('tp-dragging'); onDragStart?.(e, tab); }}
          onDragEnd={(e) => { e.currentTarget.classList.remove('tp-dragging'); onDragEnd?.(e); }}
          onMouseEnter={(e) => onHoverEnter?.(tab, e)}
          onMouseLeave={() => onHoverLeave?.()}
          onClick={() => {
            if (selectMode) { onToggleSelect?.(tab.id); return; }
            if (isSuspended) onUnsuspend?.(tab.id);
            onSwitch(tab.id);
          }}
          aria-label={isSuspended ? `${tab.title}, paused by Chrome` : undefined}
          className={`tr-row ${compact ? 'compact' : ''} ${isActive ? 'active' : ''} ${isSuspended ? 'paused' : ''} ${isSelected ? 'selected' : ''}`}
        >
          {/* Native checkbox (accent-color). It toggles the same way the row does,
              and stops there so one click never toggles twice. */}
          {selectMode && (
            <input
              type="checkbox"
              className="tr-cbx"
              checked={!!isSelected}
              onChange={() => {}}
              onClick={(e) => { e.stopPropagation(); onToggleSelect?.(tab.id); }}
              aria-label={`Select ${tab.title}`}
              data-testid={`select-checkbox-${tab.id}`}
            />
          )}

          {/* Favicon: greyed out (not replaced) when the tab is paused */}
          <span className="tr-fav" style={!faviconUrl && !isLoading ? { background: avatar?.color.bg, color: avatar?.color.fg } : undefined}>
            {faviconUrl ? (
              <img src={faviconUrl} alt="" decoding="async" data-tab-url={tab.url} data-chrome-favicon={tab.favIconUrl || ''} onError={handleFaviconError} />
            ) : isLoading ? (
              <Loader2 size={14} className="animate-spin text-primary" strokeWidth={2} />
            ) : (
              avatar?.letter
            )}
          </span>

          <span className="txt">
            <span className="tt">{label(tab.title)}</span>
            {showUrls && !compact && <span className="dm">{label(domain)}</span>}
          </span>

          <span className="rcol">
            {isPinned && (
              <button
                type="button"
                className="tr-mini pinned"
                aria-label="Unpin tab"
                {...{ interestfor: 'tr-tip-unpin' }}
                onClick={(e) => { e.stopPropagation(); onPin(tab.id); }}
                data-testid={`pin-badge-${tab.id}`}
              >
                <Pin strokeWidth={2} />
              </button>
            )}
            {(isAudible || isMuted) && (
              <button
                type="button"
                className={`tr-mini ${isAudible ? 'audible' : ''}`}
                aria-label={isMuted ? 'Unmute tab' : 'Mute tab'}
                {...{ interestfor: isMuted ? 'tr-tip-unmute' : 'tr-tip-mute' }}
                onClick={(e) => { e.stopPropagation(); onMute(tab.id); }}
                data-testid={`tab-mute-${tab.id}`}
              >
                {isMuted ? <VolumeX strokeWidth={2} /> : <Volume2 strokeWidth={2} />}
              </button>
            )}
            {/* Paused marker. A click bubbles to the row, which reopens the tab. */}
            {isSuspended && (
              <button
                type="button"
                className="tr-mini paused"
                aria-label={PAUSED_TIP}
                {...{ interestfor: 'tr-tip-paused' }}
                data-testid={`paused-badge-${tab.id}`}
              >
                <CirclePause strokeWidth={2} />
              </button>
            )}
            {/* Fixed slot so nothing shifts when the close button appears.
                Hidden while selecting so a stray click can't close a tab. */}
            <span className="xslot">
              {!selectMode && (
                <button
                  type="button"
                  data-testid={`tab-close-${tab.id}`}
                  aria-label="Close tab"
                  {...{ interestfor: 'tr-tip-close' }}
                  onClick={(e) => { e.stopPropagation(); onClose(tab.id); }}
                  className="tr-mini x"
                >
                  <X strokeWidth={2} />
                </button>
              )}
            </span>
          </span>
        </div>
  );

  return (
    <ContextMenu>
      <ContextMenuTrigger>{row}</ContextMenuTrigger>

      <ContextMenuContent className="w-52 font-body text-xs" data-testid={`tab-context-menu-${tab.id}`}>
        {/* Navigation */}
        <ContextMenuItem className="cursor-pointer" onClick={() => onSwitch(tab.id)}>Switch to tab</ContextMenuItem>
        <ContextMenuSeparator />

        {/* Favorite toggle */}
        <ContextMenuItem
          className="cursor-pointer"
          onClick={() => {
            toggleFavorite?.(tab.url);
            const title = tab.title?.slice(0, 40) || 'Tab';
            if (tabIsFavorite) toast.info(`Unfavorited: ${title}`, { duration: 1500 });
            else toast.success(`Favorited: ${title}`, { duration: 1500 });
          }}
          data-testid={`tab-ctx-fav-${tab.id}`}
        >
          <Star size={12} className="mr-1.5" strokeWidth={1.5} fill={tabIsFavorite ? 'currentColor' : 'none'} />
          {tabIsFavorite ? 'Remove from favorites' : 'Add to favorites'}
        </ContextMenuItem>

        {/* Tab state */}
        <ContextMenuItem className="cursor-pointer" onClick={() => onPin(tab.id)}>
          <Pin size={12} className="mr-1.5" strokeWidth={1.5} />
          {isPinned ? 'Unpin tab' : 'Pin tab'}
        </ContextMenuItem>
        <ContextMenuItem className="cursor-pointer" onClick={() => onMute(tab.id)}>
          {isMuted ? <Volume2 size={12} className="mr-1.5" strokeWidth={1.5} /> : <VolumeX size={12} className="mr-1.5" strokeWidth={1.5} />}
          {isMuted ? 'Unmute tab' : 'Mute tab'}
        </ContextMenuItem>
        {isSuspended ? (
          <ContextMenuItem className="cursor-pointer" onClick={() => onUnsuspend?.(tab.id)}>Reload tab</ContextMenuItem>
        ) : (
          <ContextMenuItem className="cursor-pointer" onClick={() => onSuspend?.(tab.id)}>Suspend tab</ContextMenuItem>
        )}
        <ContextMenuSeparator />

        {/* Organization */}
        <ContextMenuItem className="cursor-pointer" onClick={() => onDuplicate(tab.id)}>
          <Copy size={12} className="mr-1.5" strokeWidth={1.5} />
          Duplicate tab
        </ContextMenuItem>
        <ContextMenuSub>
          <ContextMenuSubTrigger className="cursor-pointer">Move to</ContextMenuSubTrigger>
          <ContextMenuSubContent className="font-body text-xs">
            {isPinned ? (
              <ContextMenuItem className="text-muted-foreground cursor-default" disabled>
                Pinned tabs cannot be moved. Unpin first.
              </ContextMenuItem>
            ) : (
              <>
                {otherWindows.map(w => (
                  <ContextMenuItem className="cursor-pointer" key={w.id} onClick={() => onMoveToWindow(tab.id, w.id)}>
                    {w.name || 'Window'} ({w.tabs.length} tabs)
                  </ContextMenuItem>
                ))}
                <ContextMenuSeparator />
                <ContextMenuItem className="cursor-pointer" onClick={() => onMoveToNewWindow(tab.id)}>New Window</ContextMenuItem>
              </>
            )}
          </ContextMenuSubContent>
        </ContextMenuSub>
        <ContextMenuSeparator />

        {/* Clipboard */}
        <ContextMenuItem className="cursor-pointer" onClick={handleCopyUrl}>
          <Copy size={12} className="mr-1.5" strokeWidth={1.5} /> Copy URL
        </ContextMenuItem>
        <ContextMenuSeparator />

        {/* Destructive actions */}
        <ContextMenuItem onClick={() => onCloseToRight(tab.id, currentWindowId)} className="cursor-pointer text-destructive/70 focus:text-destructive">
          Close tabs to the right
        </ContextMenuItem>
        <ContextMenuItem onClick={() => onCloseOthers(tab.id, currentWindowId)} className="cursor-pointer text-destructive/70 focus:text-destructive">
          Close other tabs
        </ContextMenuItem>
        <ContextMenuItem onClick={() => onClose(tab.id)} className="cursor-pointer text-destructive focus:text-destructive font-semibold">
          Close tab
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

// Memoized so a change to one tab (or a parent re-render) doesn't re-render
// every row. Most props are stable (useCallback handlers); the per-render arrow
// props are few, so shallow comparison still avoids the bulk of row re-renders.
export const TabItem = memo(TabItemImpl);
