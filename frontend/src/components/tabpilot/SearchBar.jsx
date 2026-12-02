import { useRef, useEffect, useState } from 'react';
import { Search, X, Globe } from 'lucide-react';
import { FaviconWithFallback } from './FaviconWithFallback';

// The handler accepts both ⌘ and Ctrl; show the one this platform uses.
const IS_MAC = /mac/i.test(navigator.userAgentData?.platform || navigator.platform || '');
const SHORTCUT_HINT = IS_MAC ? '⌘K' : 'Ctrl K';

export function SearchBar({ query, setQuery, resultCount, clearSearch, inputRef: externalRef, suggestions, onSwitchTab }) {
  const internalRef = useRef(null);
  const ref = externalRef || internalRef;
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'F') {
        e.preventDefault();
        ref.current?.focus();
      }
      // Esc inside an open popover (the More menu) only closes that popover.
      if (e.key === 'Escape' && query && !e.target.closest?.('[popover]')) {
        clearSearch();
        ref.current?.blur();
        setShowSuggestions(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [query, clearSearch, ref]);

  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleKeyDown = (e) => {
    if (!showSuggestions || !suggestions?.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx(prev => Math.min(prev + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx(prev => Math.max(prev - 1, -1));
    } else if (e.key === 'Enter' && selectedIdx >= 0) {
      e.preventDefault();
      const s = suggestions[selectedIdx];
      if (s.type === 'tab' && onSwitchTab) {
        onSwitchTab(s.id);
        setShowSuggestions(false);
      } else if (s.type === 'domain') {
        setQuery(s.domain);
      }
    }
  };

  const hasSuggestions = suggestions && suggestions.length > 0 && showSuggestions && query.length > 0;

  return (
    <div className="tr-search" ref={wrapperRef} data-testid="search-bar">
      <Search aria-hidden="true" strokeWidth={1.75} className="tr-search-ic" />
      <input
        ref={ref}
        data-testid="search-input"
        type="text"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setShowSuggestions(true); setSelectedIdx(-1); }}
        onFocus={() => setShowSuggestions(true)}
        onKeyDown={handleKeyDown}
        placeholder="Search tabs"
        aria-label="Search tabs"
        aria-keyshortcuts={IS_MAC ? 'Meta+K' : 'Control+K'}
      />
      {query ? (
        <div className="flex items-center gap-1 shrink-0">
          <span className="tr-count">{resultCount}</span>
          <button
            type="button"
            data-testid="search-clear-btn"
            aria-label="Clear search"
            {...{ interestfor: 'tr-tip-clear' }}
            onClick={() => { clearSearch(); setShowSuggestions(false); }}
            className="tr-mini"
          >
            <X aria-hidden="true" strokeWidth={2} />
          </button>
          <div id="tr-tip-clear" popover="hint" className="tr-hint" aria-hidden="true">Clear search</div>
        </div>
      ) : (
        <kbd className="tr-kbd" aria-hidden="true">{SHORTCUT_HINT}</kbd>
      )}

      {hasSuggestions && (
        <div
          className="fixed left-0 right-0 mx-2 mt-1 bg-popover border border-border rounded-lg shadow-xl z-[100] overflow-hidden max-h-[240px] overflow-y-auto"
          style={{ top: wrapperRef.current?.getBoundingClientRect().bottom }}
          data-testid="search-suggestions"
        >
          {suggestions.map((s, idx) => (
            <button
              key={s.id}
              data-testid={`search-suggestion-${s.id}`}
              onClick={() => {
                if (s.type === 'tab' && onSwitchTab) { onSwitchTab(s.id); setShowSuggestions(false); }
                else if (s.type === 'domain') setQuery(s.domain);
              }}
              className={`w-full flex items-center gap-2 px-3 py-2 text-left transition-colors
                ${idx === selectedIdx ? 'bg-primary/10' : 'hover:bg-[hsl(var(--hover-subtle))]'}
                ${idx > 0 ? 'border-t border-border/40' : ''}`}
            >
              {s.type === 'tab' ? (
                <>
                  <FaviconWithFallback url={s.url} favIconUrl={s.favIconUrl} className="w-3.5 h-3.5 rounded-[2px] shrink-0" />
                  <div className="flex-1 min-w-0 overflow-hidden">
                    <div className="text-[11px] font-body truncate text-foreground/80">{s.title}</div>
                    <div className="text-[11px] text-muted-foreground/50 truncate">{s.domain}</div>
                  </div>
                </>
              ) : (
                <>
                  <Globe size={13} className="text-muted-foreground/50 shrink-0" strokeWidth={1.5} />
                  <div className="flex-1 min-w-0 overflow-hidden">
                    <div className="text-[11px] font-body truncate text-foreground/80">{s.domain}</div>
                  </div>
                  <span className="text-[11px] text-muted-foreground/50 font-mono shrink-0">{s.count} tabs</span>
                </>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
