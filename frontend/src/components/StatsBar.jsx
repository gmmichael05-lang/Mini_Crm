export default function StatsBar({
  stats,
  quickFilter,
  onSelectQuickFilter,
}) {
  const total = stats?.total ?? 0;
  const cebuCount = stats?.byCity?.["Cebu City"] ?? 0;
  const pendingReview = stats?.pendingReview ?? 0;
  const followUpsDue = stats?.followUpsDue ?? 0;

  const tiles = [
    {
      key: "all",
      label: "All businesses",
      value: total,
      sub: "Saved directory",
    },
    {
      key: "cebu",
      label: "Cebu City",
      value: cebuCount,
      sub: "Primary market",
    },
    {
      key: "pending",
      label: "Pending review",
      value: pendingReview,
      sub: "Needs verification",
    },
    {
      key: "due",
      label: "Follow-ups due",
      value: followUpsDue,
      sub: "Due today or earlier",
    },
  ];

  return (
    <section className="stats-grid" aria-label="Directory quick filters">
      {tiles.map((tile) => {
        const active = quickFilter === tile.key;
        return (
          <button
            key={tile.key}
            type="button"
            className={`stat-card ${active ? "active" : ""}`}
            aria-pressed={active}
            onClick={() =>
              onSelectQuickFilter(active && tile.key !== "all" ? "all" : tile.key)
            }
          >
            <span className="stat-value">{tile.value}</span>
            <span className="stat-label">{tile.label}</span>
            <span className="stat-sub">{tile.sub}</span>
          </button>
        );
      })}
    </section>
  );
}
