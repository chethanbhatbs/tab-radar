import { TAB_GROUP_COLORS } from '@/utils/mockData';
import { ChevronRight } from 'lucide-react';

export function TabGroupHeader({ group, collapsed, onToggle }) {
  const color = TAB_GROUP_COLORS[group.color] || TAB_GROUP_COLORS.grey;

  return (
    <button
      data-testid={`tab-group-header-${group.id}`}
      onClick={onToggle}
      className="flex items-center gap-1.5 w-full px-2 py-0.5 text-[11px] font-heading font-semibold tracking-tight
        transition-colors duration-150 hover:bg-[hsl(var(--hover-subtle))] cursor-pointer"
    >
      <div
        className="h-1.5 w-1.5 rounded-full shrink-0"
        style={{ backgroundColor: color.bg }}
      />
      <span className="font-semibold text-foreground/65">{group.title}</span>
      <ChevronRight
        size={9}
        className={`transition-transform duration-200 opacity-50 ${collapsed ? '' : 'rotate-90'}`}
        strokeWidth={2}
        style={{ color: color.bg }}
      />
      {collapsed && (
        <span className="text-[11px] text-muted-foreground/50 font-mono font-normal normal-case tracking-normal ml-auto">
          collapsed
        </span>
      )}
    </button>
  );
}
