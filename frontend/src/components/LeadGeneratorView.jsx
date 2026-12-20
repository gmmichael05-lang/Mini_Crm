import { useCallback, useEffect, useState } from "react";
import { discoverLeads, saveBulkLeads } from "../api/leads";

export default function LeadGeneratorView({ onSavedLeads, onError }) {
  const [location, setLocation] = useState("Cebu City");
  const [category, setCategory] = useState("All");
  const [target, setTarget] = useState(50);
  const [liveMode, setLiveMode] = useState(false);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());

  const runSearch = useCallback(
    async (opts) => {
      setLoading(true);
      try {
        const res = await discoverLeads({
          location: opts?.location ?? location,
          category: opts?.category ?? category,
          target: Number(opts?.target ?? target) || 50,
          live: opts?.live ?? liveMode,
        });
        setData(res);
        setSelectedIds(new Set());
      } catch (err) {
        onError?.(err.message || "Lead discovery failed");
      } finally {
        setLoading(false);
      }
    },
    [location, category, target, liveMode, onError]
  );

  useEffect(() => {
    runSearch({ location: "Cebu City", category: "All", target: 50, live: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const results = data?.results || [];
  const newResults = results.filter((r) => !r.alreadySaved);

  const toggleRow = (osmId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(osmId)) next.delete(osmId);
      else next.add(osmId);
      return next;
    });
  };

  const selectAllNew = () => {
    setSelectedIds(new Set(newResults.map((r) => r.osmId)));
  };

  const handleSaveSelected = async () => {
    const toSave = results.filter((r) => selectedIds.has(r.osmId) && !r.alreadySaved);
    if (toSave.length === 0) return;
    setSaving(true);
    try {
      const payload = toSave.map((item) => ({
        osmId: item.osmId,
        name: item.name,
        category: item.category,
        city: item.city,
        address: item.address,
        phone: item.phone,
        email: item.email,
        website: item.website,
        sourceUrl: item.sourceUrl,
        latitude: item.latitude,
        longitude: item.longitude,
      }));
      const result = await saveBulkLeads(payload);
      onSavedLeads(result);
      await runSearch();
    } catch (err) {
      onError?.(err.message || "Could not save selected leads");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
      <div className="page-hero">
        <div>
          <div className="eyebrow">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            Lead discovery
          </div>
          <h1 className="page-title">Lead Generator</h1>
          <p className="page-subtitle">
            Discover local hospitality venues from OpenStreetMap, verify listings,
            and save new leads directly to your directory.
          </p>
        </div>

        <span className="header-pill" style={{ alignSelf: "flex-start" }}>
          <span className="header-pill-dot" />
          OpenStreetMap · Overpass
        </span>
      </div>

      {/* Card 1: Search Criteria */}
      <section className="card" aria-label="Search criteria">
        <div className="card-header">
          <div>
            <h2 className="card-title">Search criteria</h2>
            <p className="card-subtitle">
              Searches cached Overpass JSON &amp; dataset first, with optional live Overpass API query.
            </p>
          </div>
        </div>

        <form
          className="criteria-form"
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
        >
          <div className="form-field">
            <label htmlFor="disc-location">Location *</label>
            <div className="input-with-icon">
              <span className="input-leading-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </span>
              <input
                id="disc-location"
                className="input"
                placeholder="Enter a city (e.g. Cebu City)"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="disc-category">Business type</label>
            <select
              id="disc-category"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="All">All</option>
              <option value="Restaurant">Restaurant</option>
              <option value="Cafe">Cafe</option>
              <option value="Hotel">Hotel</option>
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="disc-target">Target number of leads *</label>
            <input
              id="disc-target"
              type="number"
              min="1"
              max="250"
              className="input"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            {loading ? "Searching..." : "Find leads"}
          </button>
        </form>

        <div className="discovery-options-row">
          <label className="checkbox-inline">
            <input
              type="checkbox"
              checked={liveMode}
              onChange={(e) => setLiveMode(e.target.checked)}
            />
            Query live Overpass API if city is not cached locally
          </label>
          {data?.sourceMode && (
            <span>Source: {data.sourceMode}</span>
          )}
        </div>
      </section>

      {/* Card 2: Search Results */}
      <section className="card" aria-label="Search results">
        <div className="card-header card-header-row">
          <div>
            <h2 className="card-title">Search results</h2>
            <p className="card-subtitle">
              {data
                ? `${data.totalMatched} listings found · Target: ${data.target} · ${data.location}`
                : "Run a search to discover leads"}
            </p>
          </div>

          <div className="results-toolbar">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={newResults.length === 0 || loading}
              onClick={selectAllNew}
            >
              Select all new
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={selectedIds.size === 0 || saving}
              onClick={handleSaveSelected}
            >
              {saving
                ? "Saving..."
                : `Save selected leads${selectedIds.size > 0 ? ` (${selectedIds.size})` : ""}`}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="state-box">
            <div className="spinner" />
            <p>Scanning OpenStreetMap records...</p>
          </div>
        ) : results.length === 0 ? (
          <div className="state-box">
            <h3>No listings matched</h3>
            <p>
              Try searching for <strong>Cebu City</strong>, or enable live Overpass API querying for another city.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="desktop-table-wrap">
              <table className="crm-table">
                <thead>
                  <tr>
                    <th style={{ width: "44px" }} aria-label="Select" />
                    <th>Business name</th>
                    <th>Category</th>
                    <th>City</th>
                    <th>Public phone</th>
                    <th>Email</th>
                    <th>Source</th>
                    <th>Result status</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((item) => {
                    const checked = selectedIds.has(item.osmId);
                    return (
                      <tr key={item.osmId}>
                        <td>
                          <input
                            type="checkbox"
                            className="crm-checkbox"
                            disabled={item.alreadySaved}
                            checked={checked}
                            onChange={() => toggleRow(item.osmId)}
                            aria-label={`Select ${item.name}`}
                          />
                        </td>
                        <td>
                          <div className="lead-primary-name">{item.name}</div>
                          <div className="lead-secondary-addr" title={item.address}>
                            {item.address}
                          </div>
                        </td>
                        <td>{item.category}</td>
                        <td>{item.city}</td>
                        <td style={{ color: "var(--muted)" }}>{item.phone || "—"}</td>
                        <td style={{ color: "var(--muted)" }}>{item.email || "—"}</td>
                        <td>
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontWeight: 600, fontSize: "13px" }}
                          >
                            OSM ↗
                          </a>
                        </td>
                        <td>
                          {item.alreadySaved ? (
                            <span className="pill badge-duplicate">Already saved</span>
                          ) : (
                            <span className="pill badge-ready">+ New</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="mobile-card-list">
              {results.map((item) => {
                const checked = selectedIds.has(item.osmId);
                return (
                  <div key={item.osmId} className="mobile-lead-card" style={{ cursor: "default" }}>
                    <div className="mobile-card-head">
                      <input
                        type="checkbox"
                        className="crm-checkbox"
                        disabled={item.alreadySaved}
                        checked={checked}
                        onChange={() => toggleRow(item.osmId)}
                        aria-label={`Select ${item.name}`}
                      />
                      {item.alreadySaved ? (
                        <span className="pill badge-duplicate">Already saved</span>
                      ) : (
                        <span className="pill badge-ready">+ New</span>
                      )}
                    </div>
                    <div>
                      <div className="lead-primary-name">{item.name}</div>
                      <div className="lead-secondary-addr" style={{ maxWidth: "100%", whiteSpace: "normal" }}>
                        {item.address}
                      </div>
                    </div>
                    <div className="mobile-card-meta-row">
                      <span>{item.category}</span>
                      <span>·</span>
                      <span>{item.city}</span>
                    </div>
                    <div className="mobile-card-bottom">
                      <span>{item.phone || item.email || "No public contact"}</span>
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontWeight: 600 }}
                      >
                        OSM ↗
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <div className="card-footer-bar">
          <span>
            {data ? `${data.newCount} new · ${data.alreadySavedCount} already saved` : "0 results"}
          </span>
          <span>{selectedIds.size} selected</span>
        </div>
      </section>
    </div>
  );
}
