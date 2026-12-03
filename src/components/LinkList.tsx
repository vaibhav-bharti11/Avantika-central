import type { LinkItem } from '../data/links'

export function LinkList({ items }: { items: LinkItem[] }) {
  return (
    <div className="flex flex-col gap-2">
      {items.map((l) => (
        <a
          key={l.url}
          href={l.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-[var(--ink)] hover:border-[var(--gold)] transition-all"
        >
          <span className="flex flex-col">
            <span className="text-xs font-semibold uppercase tracking-[0.16em]">{l.label}</span>
            <span className="text-[11px] text-[var(--ink-soft)]">{l.note}</span>
          </span>
          <span aria-hidden>↗</span>
        </a>
      ))}
    </div>
  )
}
