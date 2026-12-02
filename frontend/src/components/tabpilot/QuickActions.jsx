import { useEffect, useRef, useState } from 'react';
import { Globe, ListChecks, EllipsisVertical } from 'lucide-react';

// Toolbar beside the search field: at most three icon buttons.
//   1. View switch (by window <-> by site), a toggle button (aria-pressed = by site)
//   2. Select mode, a toggle button
//   3. "More actions": a native popover menu holding every other action
// One tab stop (focusgroup="toolbar"), arrow keys move between the buttons.
// Each icon button has an aria-label plus a native interest tooltip
// (popover="hint" + interestfor). The hints sit outside the toolbar.
const MENU_ID = 'tr-more-menu';
const TRIGGER_ID = 'tr-more-trigger';

export function QuickActions({ viewMode, onToggleView, inListView, selectMode, onToggleSelectMode, showSelect, menuItems }) {
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  // Only keyboard opens move focus into the menu; pointer opens leave it on the trigger.
  const enterOnOpen = useRef(false);
  const [open, setOpen] = useState(false);

  const items = () => [...(menuRef.current?.querySelectorAll('[focusgroup] > button') || [])];

  // aria-expanded follows the popover's own state (Esc, light dismiss, re-click).
  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return undefined;
    const onToggle = (e) => {
      const isOpen = e.newState === 'open';
      setOpen(isOpen);
      if (isOpen && enterOnOpen.current) items()[0]?.focus();
      enterOnOpen.current = false;
    };
    menu.addEventListener('toggle', onToggle);
    return () => menu.removeEventListener('toggle', onToggle);
  }, []);

  const onTriggerKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      enterOnOpen.current = true; // the native click that follows opens the menu
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (menuRef.current?.matches(':popover-open')) items()[0]?.focus();
      else { enterOnOpen.current = true; triggerRef.current?.click(); }
    }
  };

  // ArrowUp/Down come from focusgroup; Home/End and Tab are ours.
  const onMenuKeyDown = (e) => {
    const list = items();
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      list[e.key === 'Home' ? 0 : list.length - 1]?.focus();
    } else if (e.key === 'Tab') {
      menuRef.current?.hidePopover(); // leave the menu, never trap focus
    }
  };

  const run = (action) => {
    menuRef.current?.hidePopover(); // focus returns to the trigger natively
    action();
  };

  // Toggle buttons keep one label; aria-pressed carries the on/off state.
  const viewTip = 'Group by site';

  return (
    <>
      <div className="tr-bar" role="toolbar" aria-label="Tab list" data-testid="quick-actions" {...{ focusgroup: 'toolbar wrap' }}>
        <button
          type="button"
          className="tr-ib"
          data-testid="action-view-toggle"
          aria-label={viewTip}
          aria-pressed={inListView && viewMode === 'domain'}
          onClick={onToggleView}
          {...{ interestfor: 'tr-tip-view' }}
        >
          <Globe aria-hidden="true" strokeWidth={1.75} />
        </button>
        {showSelect && (
          <button
            type="button"
            className="tr-ib"
            data-testid="action-select-toggle"
            aria-label="Select tabs"
            aria-pressed={selectMode}
            onClick={onToggleSelectMode}
            {...{ interestfor: 'tr-tip-select' }}
          >
            <ListChecks aria-hidden="true" strokeWidth={1.75} />
          </button>
        )}
        <button
          ref={triggerRef}
          id={TRIGGER_ID}
          type="button"
          className="tr-ib"
          data-testid="advanced-menu-btn"
          aria-label="More actions"
          aria-haspopup="menu"
          aria-expanded={open}
          onKeyDown={onTriggerKeyDown}
          {...{ commandfor: MENU_ID, command: 'toggle-popover' }}
          {...(open ? {} : { interestfor: 'tr-tip-more' })}
        >
          <EllipsisVertical aria-hidden="true" strokeWidth={1.75} />
        </button>
        {/* Directly after its trigger, so the browser adds no implicit aria-details */}
        <div ref={menuRef} id={MENU_ID} popover="auto" className="tr-menu" data-testid="more-menu">
          <div {...{ focusgroup: 'menu nomemory' }} aria-labelledby={TRIGGER_ID} onKeyDown={onMenuKeyDown}>
            {menuItems.map((item) => {
              if (item.sep) return <hr key={item.id} />;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`advanced-${item.id}`}
                  onPointerMove={(e) => { if (document.activeElement !== e.currentTarget) e.currentTarget.focus(); }}
                  onClick={() => run(item.onClick)}
                >
                  <Icon aria-hidden="true" strokeWidth={1.75} />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {/* Tooltips: each repeats its button's aria-label, so hidden from AT to avoid a double read */}
      <div id="tr-tip-view" popover="hint" className="tr-hint" aria-hidden="true">{viewTip}</div>
      {showSelect && <div id="tr-tip-select" popover="hint" className="tr-hint" aria-hidden="true">Select tabs</div>}
      <div id="tr-tip-more" popover="hint" className="tr-hint" aria-hidden="true">More actions</div>
    </>
  );
}
