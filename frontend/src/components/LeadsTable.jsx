import { CategoryIcon } from "./CategoryIcon";
import { ReviewBadge } from "./ReviewBadge";
import StatusBadge from "./StatusBadge";

function SortIndicator({ column, activeSort }) {
  const [field, dir] = (activeSort || "name,asc").split(",");
  if (field !== column) {
    return <span style={{ opacity: 0.35 }} aria-hidden="true">↕</span>;
  }
  return <span aria-hidden="true">{dir === "desc" ? "↓" : "↑"}</span>;
}

function formatDate(isoDate) {
  if (!isoDate) return "—";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function LeadsTable({
  leads,
  selectedId,
  sort,
  loading,
  error,
  onSortChange,
  onSelectLead,
  onRetry,
  onOpenImport,
  onSwitchToDiscovery,
}) {
  const handleSort = (column) => {
    const [field, dir] = (sort || "name,asc").split(",");
    if (field === column) {
      onSortChange(`${column},${dir === "asc" ? "desc" : "asc"}`);
    } else {
      onSortChange(`${column},asc`);
    }
  };

  if (loading) {
    return (
      <div className="state-box" role="status">
        <div className="spinner" aria-hidden="true" />
        <p>Loading business directory...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="state-box" role="alert">
        <h3>Could not load businesses</h3>
        <p>{error}</p>
        <button type="button" className="btn btn-primary btn-sm" onClick={onRetry}>
          Try Again
        </button>
      </div>
    );
  }

  if (!leads || leads.length === 0) {
    return (
      <div className="state-box">
        <h3>No businesses match this view</h3>
        <p>
          Adjust your filters, preview and import <code>data/leads.csv</code>, or
          save fresh OpenStreetMap leads from Lead Generator.
        </p>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onOpenImport}
          >
            Import businesses
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onSwitchToDiscovery}
          >
            Open Lead Generator
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Desktop Table */}
      <div className="desktop-table-wrap">
        <table className="crm-table">
          <thead>
            <tr>
              <th style={{ width: "28%" }}>
                <button type="button" className="sort-btn" onClick={() => handleSort("name")}>
                  Business Name <SortIndicator column="name" activeSort={sort} />
                </button>
              </th>
              <th style={{ width: "12%" }}>
                <button type="button" className="sort-btn" onClick={() => handleSort("category")}>
                  Category <SortIndicator column="category" activeSort={sort} />
                </button>
              </th>
              <th style={{ width: "14%" }}>
                <button type="button" className="sort-btn" onClick={() => handleSort("city")}>
                  City <SortIndicator column="city" activeSort={sort} />
                </button>
              </th>
              <th style={{ width: "15%" }}>
                <button type="button" className="sort-btn" onClick={() => handleSort("status")}>
                  Lead Status <SortIndicator column="status" activeSort={sort} />
                </button>
              </th>
              <th style={{ width: "16%" }}>
                <button type="button" className="sort-btn" onClick={() => handleSort("reviewed")}>
                  Review Status <SortIndicator column="reviewed" activeSort={sort} />
                </button>
              </th>
              <th style={{ width: "11%" }}>
                <button type="button" className="sort-btn" onClick={() => handleSort("followUpDate")}>
                  Follow-up <SortIndicator column="followUpDate" activeSort={sort} />
                </button>
              </th>
              <th style={{ width: "4%" }} aria-label="Open details" />
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => (
              <tr
                key={lead.id}
                className={`clickable ${selectedId === lead.id ? "selected" : ""}`}
                onClick={() => onSelectLead(lead)}
              >
                <td>
                  <div className="lead-name-wrap">
                    <CategoryIcon category={lead.category} />
                    <div style={{ minWidth: 0 }}>
                      <div className="lead-primary-name">{lead.name}</div>
                      <div className="lead-secondary-addr" title={lead.address}>
                        {lead.address}
                      </div>
                    </div>
                  </div>
                </td>
                <td>{lead.category}</td>
                <td>
                  <span className="city-inline">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                    {lead.city}
                  </span>
                </td>
                <td>
                  <StatusBadge status={lead.status} />
                </td>
                <td>
                  <ReviewBadge reviewed={lead.reviewed} />
                </td>
                <td style={{ color: "var(--muted)" }}>
                  {formatDate(lead.followUpDate)}
                </td>
                <td>
                  <span className="row-chevron" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Phone Card List */}
      <div className="mobile-card-list" role="list">
        {leads.map((lead) => (
          <div
            key={lead.id}
            role="listitem"
            tabIndex={0}
            className={`mobile-lead-card ${selectedId === lead.id ? "selected" : ""}`}
            onClick={() => onSelectLead(lead)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectLead(lead);
              }
            }}
          >
            <div className="mobile-card-head">
              <div className="lead-name-wrap">
                <CategoryIcon category={lead.category} />
                <div style={{ minWidth: 0 }}>
                  <div className="lead-primary-name">{lead.name}</div>
                  <div className="lead-secondary-addr" style={{ maxWidth: "100%", whiteSpace: "normal" }}>
                    {lead.address}
                  </div>
                </div>
              </div>
              <span className="row-chevron" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </span>
            </div>

            <div className="mobile-card-meta-row">
              <span>{lead.category}</span>
              <span>·</span>
              <span className="city-inline">{lead.city}</span>
            </div>

            <div className="mobile-card-bottom">
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <StatusBadge status={lead.status} />
                <ReviewBadge reviewed={lead.reviewed} />
              </div>
              <span>Follow-up: {formatDate(lead.followUpDate)}</span>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
