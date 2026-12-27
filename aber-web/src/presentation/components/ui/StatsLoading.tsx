export function StatsLoading({ cards }: { cards: 4 | 6 }) {
  return (
    <div
      role="status"
      className={'grid grid-cols-2 gap-3 ' + (cards === 4 ? 'xl:grid-cols-4' : 'sm:grid-cols-3')}
    >
      <span className="sr-only">جارٍ تحميل الإحصاءات…</span>
      {Array.from({ length: cards }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 shadow-card sm:flex-row sm:items-center"
        >
          <span className="size-10 shrink-0 rounded-lg bg-line motion-safe:animate-pulse" />
          <div className="grid flex-1 gap-2">
            <span className="h-4 w-3/4 rounded bg-tint" />
            <span className="h-6 w-1/2 rounded bg-line motion-safe:animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}
