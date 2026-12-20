const STATUS_CLASS = {
  New: "status-new",
  Contacted: "status-contacted",
  Interested: "status-interested",
  "Not Interested": "status-not-interested",
};

export default function StatusBadge({ status }) {
  const cls = STATUS_CLASS[status] || "status-new";
  return (
    <span className={`pill ${cls}`}>
      <span className="pill-dot" aria-hidden="true" />
      {status || "New"}
    </span>
  );
}
