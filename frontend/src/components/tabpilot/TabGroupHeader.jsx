import { TAB_GROUP_COLORS } from '@/utils/mockData';
import { ChevronRight } from 'lucide-react';

// Chrome tab group label inside a window: colour dot, name, chevron.
export function TabGroupHeader({ group, collapsed, onToggle }) {
  const color = TAB_GROUP_COLORS[group.color] || TAB_GROUP_COLORS.grey;

  return (
    <button
      type="button"
      data-testid={`tab-group-header-${group.id}`}
      onClick={onToggle}
      aria-expanded={!collapsed}
      className="tr-gh-btn"
    >
      <span className="dot" style={{ backgroundColor: color.bg }} />
      <span className="n">{group.title}</span>
      <ChevronRight className="tr-chev" aria-hidden="true" strokeWidth={2} />
    </button>
  );
}
