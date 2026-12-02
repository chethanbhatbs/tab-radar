import { useState } from 'react';
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Globe } from 'lucide-react';
import { getDisplayDomain, getFaviconUrl, groupByDomain, handleFaviconError } from '@/utils/grouping';
import { TabItem } from './TabItem';

const TAB_LIMIT = 10;

// By-site view: an accordion of native <details>, one per site. A bar on top
// holds a single expand / collapse all button (aria-expanded is true only when
// every site is open). In select mode each site gets a real checkbox that
// selects all of that site's tabs; the site name itself only opens and closes.
export function DomainView({ allTabs, matchingTabIds, windows, selectMode, selectedTabIds, onToggleSelect, onSelectTabs, ...rowProps }) {
  const [closed, setClosed] = useState(() => new Set());

  const tabs = matchingTabIds ? allTabs.filter(t => matchingTabIds.has(t.id)) : allTabs;
  const sites = groupByDomain(tabs);
  const focusedWindowId = windows?.find(w => w.focused)?.id;
  const allOpen = sites.every(s => !closed.has(s.domain));

  const setOpen = (domain, open) => setClosed(prev => {
    if (open !== prev.has(domain)) return prev; // already in sync
    const next = new Set(prev);
    if (open) next.delete(domain); else next.add(domain);
    return next;
  });
  const toggleAll = () => setClosed(allOpen ? new Set(sites.map(s => s.domain)) : new Set());
  const allLabel = allOpen ? 'Collapse all sites' : 'Expand all sites';

  return (
    <div data-testid="domain-view">
      {/* Sticky; the inner row reads the bar's stuck state to show a hairline */}
      <div className="tr-sites-bar">
        <div className="tr-sites-in">
        <span className="tr-sites-n">{sites.length} site{sites.length === 1 ? '' : 's'}</span>
        <button
          type="button"
          className="tr-ib sm"
          aria-expanded={allOpen}
          aria-label={allLabel}
          onClick={toggleAll}
          data-testid="sites-toggle-all"
          {...{ interestfor: 'tr-tip-sites' }}
        >
          {allOpen ? <ChevronsDownUp aria-hidden="true" strokeWidth={1.75} /> : <ChevronsUpDown aria-hidden="true" strokeWidth={1.75} />}
        </button>
        </div>
        <div id="tr-tip-sites" popover="hint" className="tr-hint" aria-hidden="true">{allLabel}</div>
      </div>
      {sites.map(({ domain, tabs: siteTabs }) => (
        <SiteGroup
          key={domain}
          domain={domain}
          tabs={siteTabs}
          open={!closed.has(domain)}
          onOpenChange={setOpen}
          focusedWindowId={focusedWindowId}
          windows={windows}
          selectMode={selectMode}
          selectedTabIds={selectedTabIds}
          onToggleSelect={onToggleSelect}
          onSelectTabs={onSelectTabs}
          rowProps={rowProps}
        />
      ))}
    </div>
  );
}

function SiteGroup({ domain, tabs, open, onOpenChange, focusedWindowId, windows, selectMode, selectedTabIds, onToggleSelect, onSelectTabs, rowProps }) {
  const [showAll, setShowAll] = useState(false);
  const first = tabs[0];
  const name = getDisplayDomain(first?.url) === 'Extension' ? 'Extension' : domain.replace(/^www\./, '');
  const faviconUrl = rowProps.showFavicons ? getFaviconUrl(first?.url, first?.favIconUrl) : null;
  const nSelected = tabs.filter(t => selectedTabIds?.has(t.id)).length;
  const all = nSelected === tabs.length;
  const visible = showAll ? tabs : tabs.slice(0, TAB_LIMIT);
  const remaining = tabs.length - visible.length;

  return (
    <div className={`tr-site ${selectMode ? 'selecting' : ''}`} data-testid={`domain-group-${domain}`}>
      {/* Outside <summary>, so it is its own control and never opens or closes the site */}
      {selectMode && (
        <label className="tr-site-cb">
          <input
            type="checkbox"
            className="tr-cbx"
            checked={all}
            ref={(el) => { if (el) el.indeterminate = nSelected > 0 && !all; }}
            onChange={() => onSelectTabs(tabs.map(t => t.id), !all)}
            aria-label={`Select all ${tabs.length} tabs from ${name}`}
            data-testid={`select-site-${domain}`}
          />
        </label>
      )}
      <details open={open} onToggle={(e) => onOpenChange(domain, e.currentTarget.open)}>
        <summary className="tr-site-h">
          <ChevronRight className="tr-chev" aria-hidden="true" strokeWidth={2} />
          {faviconUrl ? (
            <img className="tr-site-fav" src={faviconUrl} alt="" data-tab-url={first?.url} data-chrome-favicon={first?.favIconUrl || ''} onError={handleFaviconError} />
          ) : (
            <Globe className="tr-site-fav" aria-hidden="true" strokeWidth={1.75} />
          )}
          <span className="tr-site-n">{name}</span>
          <span className="tr-site-c">{tabs.length}</span>
        </summary>
        <div className="tr-site-tabs">
          {visible.map(tab => (
            <TabItem
              key={tab.id}
              tab={tab}
              {...rowProps}
              showUrls={false}
              isActive={tab.active && tab.windowId === focusedWindowId}
              suspended={rowProps.suspendedTabs?.has(tab.id)}
              isDuplicate={rowProps.duplicateTabIds?.has(tab.id)}
              windows={windows}
              currentWindowId={tab.windowId}
              selectMode={selectMode}
              isSelected={selectedTabIds?.has(tab.id)}
              onToggleSelect={onToggleSelect}
            />
          ))}
          {remaining > 0 && (
            <button type="button" className="tr-more" onClick={() => setShowAll(true)}>
              Show {remaining} more
            </button>
          )}
        </div>
      </details>
    </div>
  );
}
