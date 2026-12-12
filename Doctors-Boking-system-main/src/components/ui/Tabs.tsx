import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../../lib/cn";

export interface TabItem {
  id: string;
  label: string;
  /** Rendered inside the panel when this tab is active. */
  content: ReactNode;
  count?: number;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  /** Accessible name for the tablist. */
  label: string;
}

/** Accessible tabs: proper roles, arrow-key roving focus, one panel at a time. */
export function Tabs({ items, value, onChange, className, label }: TabsProps) {
  const listRef = useRef<HTMLDivElement | null>(null);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
    if (!keys.includes(event.key)) return;
    const currentIndex = items.findIndex((item) => item.id === value);
    if (currentIndex < 0) return;
    event.preventDefault();
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % items.length;
    if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + items.length) % items.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = items.length - 1;
    const next = items[nextIndex];
    if (!next) return;
    onChange(next.id);
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    buttons?.[nextIndex]?.focus();
  };

  const active = items.find((item) => item.id === value) ?? items[0];

  return (
    <div className={className}>
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        onKeyDown={handleKeyDown}
        className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line"
      >
        {items.map((item) => {
          const selected = item.id === value;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`tabpanel-${item.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(item.id)}
              className={cn(
                "relative whitespace-nowrap px-3.5 py-2.5 text-sm font-medium transition-colors",
                selected ? "text-primary-ink" : "text-muted hover:text-ink"
              )}
            >
              {item.label}
              {typeof item.count === "number" ? (
                <span className="tabular ml-1.5 text-xs text-muted">{item.count}</span>
              ) : null}
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inset-x-2 -bottom-px h-0.5 origin-left rounded-full bg-primary transition-transform duration-300",
                  selected ? "scale-x-100" : "scale-x-0"
                )}
              />
            </button>
          );
        })}
      </div>
      {active ? (
        <div
          role="tabpanel"
          id={`tabpanel-${active.id}`}
          aria-labelledby={`tab-${active.id}`}
          tabIndex={0}
          className="pt-4 focus:outline-none"
        >
          {active.content}
        </div>
      ) : null}
    </div>
  );
}
