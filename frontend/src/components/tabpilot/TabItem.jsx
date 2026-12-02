import { memo } from 'react';
import { getDomain, getFaviconUrl, handleFaviconError, getLetterAvatar } from '@/utils/grouping';
import { Pin, Volume2, VolumeX, X, Loader2, Copy, GripVertical, Check, Star } from 'lucide-react';
import {
  ContextMenu, ContextMenuContent, ContextMenuItem,
  ContextMenuSeparator, ContextMenuSub, ContextMenuSubTrigger,
  ContextMenuSubContent, ContextMenuTrigger
} from '@/components/ui/context-menu';
import {
  Tooltip, TooltipContent, TooltipTrigger
} from '@/components/ui/tooltip';
import { toast } from 'sonner';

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
  const domain = getDomain(tab.url);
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

  // The row itself. Paused (Chrome-discarded) rows get an amber "Paused" badge
  // and a Chrome-style tooltip; clicking still switches to the tab, which makes
  // Chrome load it again.
  const row = (
        <div
          data-testid={`tab-item-${tab.id}`}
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
          className={`tr-row group ${compact ? 'compact' : ''} ${isActive ? 'active' : ''} ${isSuspended ? 'paused' : ''}`}
        >

          {/* Select checkbox or drag handle */}
          {selectMode ? (
            <span className={`tr-cb ${isSelected ? 'on' : ''}`} data-testid={`select-checkbox-${tab.id}`}>
              {isSelected && <Check strokeWidth={3} />}
            </span>
          ) : (
            <span className="grip" data-testid={`drag-handle-${tab.id}`}>
              <GripVertical strokeWidth={2} />
            </span>
          )}

          {/* Favicon — greyed out (not replaced) when the tab is paused */}
          <span className="tr-fav" style={!faviconUrl && !isLoading ? { background: avatar?.color.bg, color: avatar?.color.fg } : undefined}>
            {faviconUrl ? (
              // Show the favicon straight away; only fall back to a spinner while
              // loading if we have no icon at all.
              <img src={faviconUrl} alt="" decoding="async" data-tab-url={tab.url} data-chrome-favicon={tab.favIconUrl || ''} onError={handleFaviconError} />
            ) : isLoading ? (
              <Loader2 size={14} className="animate-spin text-primary" strokeWidth={2} />
            ) : (
              avatar?.letter
            )}
          </span>

          {/* Title + URL */}
          <span className="txt">
            <div className="tt">
              {highlightText ? highlightText(tab.title) : tab.title}
            </div>
            {showUrls && !compact && (
              <div className="dm">
                {highlightText ? highlightText(domain) : domain}
              </div>
            )}
          </span>

          {/* Fixed right column: pin / mute, then the Paused badge, then a
              reserved slot for the hover ✕ — so badges line up on every row and
              nothing shifts when the ✕ appears. */}
          <span className="rcol">
            {isPinned && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    className="tr-mini text-tp-pinned"
                    onClick={(e) => { e.stopPropagation(); e.preventDefault(); onPin(tab.id); }}
                    data-testid={`pin-badge-${tab.id}`}
                  >
                    <Pin size={11} strokeWidth={2} />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top">Click to unpin</TooltipContent>
              </Tooltip>
            )}
            {(isAudible || isMuted) && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    data-testid={`tab-mute-${tab.id}`}
                    onClick={(e) => { e.stopPropagation(); onMute(tab.id); }}
                    className={`tr-mini ${isAudible ? 'text-tp-audible' : ''}`}
                    style={isAudible ? undefined : { color: 'var(--ax-icon-2)' }}
                  >
                    {isMuted ? <VolumeX size={11} strokeWidth={1.5} /> : <Volume2 size={11} strokeWidth={1.5} />}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top">{isMuted ? 'Unmute tab' : 'Mute tab'}</TooltipContent>
              </Tooltip>
            )}
            {isSuspended && <span className="tr-badge" data-testid={`paused-badge-${tab.id}`}>Paused</span>}
            <span className="xslot">
              {/* Close — hover-only; hidden while selecting so a stray click can't close */}
              {!selectMode && (
                <button
                  data-testid={`tab-close-${tab.id}`}
                  aria-label="Close tab"
                  onClick={(e) => { e.stopPropagation(); onClose(tab.id); }}
                  className="x"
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
      <ContextMenuTrigger>
        {isSuspended ? (
          <Tooltip>
            <TooltipTrigger asChild>{row}</TooltipTrigger>
            {/* Below the row, aligned to the badge, so it never covers the row it explains */}
            <TooltipContent side="bottom" align="end" alignOffset={8} data-testid={`paused-tip-${tab.id}`}>
              Paused by Chrome to save memory. Click to reopen.
            </TooltipContent>
          </Tooltip>
        ) : row}
      </ContextMenuTrigger>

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
