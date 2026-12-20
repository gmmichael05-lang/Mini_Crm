import { useEffect, useState } from "react";

export default function FilterBar({
  search,
  city,
  category,
  status,
  options,
  hasActiveFilters,
  onSearchChange,
  onFilterChange,
  onClear,
}) {
  const [draftSearch, setDraftSearch] = useState(search);

  useEffect(() => {
    setDraftSearch(search);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (draftSearch !== search) {
        onSearchChange(draftSearch);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [draftSearch, search, onSearchChange]);

  return (
    <div className="filter-bar">
      <div className="filter-grid">
        <div className="input-with-icon">
          <span className="input-leading-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </span>
          <input
            type="search"
            className="input"
            placeholder="Search businesses..."
            value={draftSearch}
            onChange={(e) => setDraftSearch(e.target.value)}
            aria-label="Search businesses"
          />
          {draftSearch && (
            <button
              type="button"
              className="search-clear"
              onClick={() => {
                setDraftSearch("");
                onSearchChange("");
              }}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        <div className="filter-dropdowns">
          <select
            id="filter-city"
            className="select"
            aria-label="Filter by city"
            value={city}
            onChange={(e) => onFilterChange("city", e.target.value)}
          >
            <option value="">All cities</option>
            {(options.cities || []).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            id="filter-category"
            className="select"
            aria-label="Filter by category"
            value={category}
            onChange={(e) => onFilterChange("category", e.target.value)}
          >
            <option value="">All categories</option>
            {(options.categories || ["Restaurant", "Cafe", "Hotel"]).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            id="filter-status"
            className="select filter-status-select"
            aria-label="Filter by lead status"
            value={status}
            onChange={(e) => onFilterChange("status", e.target.value)}
          >
            <option value="">All statuses</option>
            {(
              options.statuses || [
                "New",
                "Contacted",
                "Interested",
                "Not Interested",
              ]
            ).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={!hasActiveFilters}
            onClick={() => {
              setDraftSearch("");
              onClear();
            }}
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}
