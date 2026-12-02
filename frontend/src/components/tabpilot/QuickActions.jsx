import { Focus, CheckSquare } from 'lucide-react';

// Toolbar under the search field. The old "New" button (new tab / window) is
// gone from here; a new tab is still on each window's menu. The view switch is a
// fixed two-part control so it always shows which view you are in, instead of a
// button whose label flipped between "Sites" and "Tabs".
export function QuickActions({ handlers, viewMode, activePanel, selectMode, onToggleSelectMode }) {
  // Heatmap / focus are not one of the two list views, so neither segment is pressed.
  const inListView = !activePanel;
  return (
    <div className="tr-tools" data-testid="quick-actions">
      <div className="tr-seg" role="group" aria-label="Group tabs">
        <button
          type="button"
          data-testid="action-group-window"
          aria-pressed={inListView && viewMode === 'window'}
          onClick={() => handlers.onSetViewMode('window')}
        >
          By window
        </button>
        <button
          type="button"
          data-testid="action-group-domain"
          aria-pressed={inListView && viewMode === 'domain'}
          onClick={() => handlers.onSetViewMode('domain')}
        >
          By site
        </button>
      </div>
      <button
        type="button"
        data-testid="action-focus-mode"
        onClick={handlers.onToggleFocus}
        aria-pressed={activePanel === 'focus'}
        className={`tr-btn ghost ${activePanel === 'focus' ? 'on' : ''}`}
      >
        <Focus strokeWidth={2} />
        Focus
      </button>

      <span className="flex-1" />

      {/* Select mode toggle — only visible on tabs/sites view */}
      {!activePanel && (
        <button
          type="button"
          data-testid="action-select-toggle"
          onClick={onToggleSelectMode}
          aria-pressed={selectMode}
          className={`tr-btn ghost ${selectMode ? 'on' : ''}`}
        >
          <CheckSquare strokeWidth={2} />
          Select
        </button>
      )}
    </div>
  );
}
