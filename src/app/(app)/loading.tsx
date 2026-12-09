export default function Loading() {
  return (
    <div className="grid gap-3" aria-busy="true" aria-label="Laddar">
      <div className="h-10 w-2/3 animate-pulse rounded-xl bg-surface-2" />
      <div className="h-32 animate-pulse rounded-[var(--radius-card)] bg-surface" />
      <div className="h-20 animate-pulse rounded-[var(--radius-card)] bg-surface" />
    </div>
  );
}
