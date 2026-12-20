import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  exportUrl,
  getFilters,
  getLead,
  getStats,
  listLeads,
} from "../api/leads";
import AddLeadModal from "../components/AddLeadModal";
import FilterBar from "../components/FilterBar";
import ImportModal from "../components/ImportModal";
import LeadDetailPanel from "../components/LeadDetailPanel";
import LeadGeneratorView from "../components/LeadGeneratorView";
import LeadsTable from "../components/LeadsTable";
import Pagination from "../components/Pagination";
import StatsBar from "../components/StatsBar";
import Toast from "../components/Toast";

export default function LeadsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get("tab") === "discover" ? "discover" : "directory";
  const search = searchParams.get("search") || "";
  const city = searchParams.get("city") || "";
  const category = searchParams.get("category") || "";
  const status = searchParams.get("status") || "";
  const reviewedParam = searchParams.get("reviewed") || "";
  const followUpDueParam = searchParams.get("followUpDue") || "";
  const page = Number(searchParams.get("page") || "0");
  const size = Number(searchParams.get("size") || "20");
  const sort = searchParams.get("sort") || "name,asc";
  const openLeadId = searchParams.get("lead") || "";

  const [leads, setLeads] = useState([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filterOptions, setFilterOptions] = useState({
    cities: [],
    categories: ["Restaurant", "Cafe", "Hotel"],
    statuses: ["New", "Contacted", "Interested", "Not Interested"],
  });
  const [stats, setStats] = useState(null);

  const [selectedLead, setSelectedLead] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [toast, setToast] = useState(null);

  const quickFilter =
    reviewedParam === "false"
      ? "pending"
      : followUpDueParam === "true"
        ? "due"
        : city === "Cebu City" && !search && !category && !status
          ? "cebu"
          : !search && !city && !category && !status
            ? "all"
            : "";

  const updateParams = useCallback(
    (updates, resetPage = false) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(updates).forEach(([key, value]) => {
            if (value === undefined || value === null || String(value) === "") {
              next.delete(key);
            } else {
              next.set(key, String(value));
            }
          });
          if (resetPage) {
            next.delete("page");
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const loadLeads = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listLeads({
        search,
        city,
        category,
        status,
        reviewed: reviewedParam,
        followUpDue: followUpDueParam,
        page,
        size,
        sort,
      });
      setLeads(data.content || []);
      setTotalElements(data.totalElements ?? 0);
      setTotalPages(data.totalPages ?? 0);
    } catch (err) {
      setError(err.message || "Unable to connect to the backend API.");
    } finally {
      setLoading(false);
    }
  }, [search, city, category, status, reviewedParam, followUpDueParam, page, size, sort]);

  const loadMeta = useCallback(async () => {
    try {
      const [filtersData, statsData] = await Promise.all([
        getFilters(),
        getStats(),
      ]);
      setFilterOptions(filtersData);
      setStats(statsData);
    } catch {
      // Keep page usable if summary metadata fails temporarily
    }
  }, []);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    if (!openLeadId) {
      setSelectedLead(null);
      return;
    }
    const existing = leads.find((item) => item.id === openLeadId);
    if (existing) {
      setSelectedLead(existing);
      return;
    }
    let cancelled = false;
    getLead(openLeadId)
      .then((data) => {
        if (!cancelled) setSelectedLead(data);
      })
      .catch(() => {
        if (!cancelled) {
          setSelectedLead(null);
          updateParams({ lead: "" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [openLeadId, leads, updateParams]);

  const handleSearchChange = useCallback(
    (value) => updateParams({ search: value }, true),
    [updateParams]
  );

  const handleFilterChange = (key, value) => {
    updateParams({ [key]: value }, true);
  };

  const handleQuickFilter = (key) => {
    if (key === "all") {
      updateParams(
        { search: "", city: "", category: "", status: "", reviewed: "", followUpDue: "" },
        true
      );
    } else if (key === "cebu") {
      updateParams(
        { search: "", city: "Cebu City", category: "", status: "", reviewed: "", followUpDue: "" },
        true
      );
    } else if (key === "pending") {
      updateParams({ reviewed: "false", followUpDue: "" }, true);
    } else if (key === "due") {
      updateParams({ followUpDue: "true", reviewed: "" }, true);
    }
  };

  const handleClearFilters = () => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams();
        if (prev.get("tab")) next.set("tab", prev.get("tab"));
        if (prev.get("size")) next.set("size", prev.get("size"));
        if (prev.get("sort")) next.set("sort", prev.get("sort"));
        return next;
      },
      { replace: true }
    );
  };

  const handleLeadSaved = (updated) => {
    setLeads((prev) =>
      prev.map((row) => (row.id === updated.id ? updated : row))
    );
    setSelectedLead(updated);
    setToast({ type: "success", message: `Saved changes to ${updated.name}.` });
    loadMeta();
  };

  const handleLeadDeleted = (id) => {
    setLeads((prev) => prev.filter((row) => row.id !== id));
    setTotalElements((prev) => Math.max(prev - 1, 0));
    setSelectedLead(null);
    updateParams({ lead: "" });
    setToast({ type: "success", message: "Lead removed from directory." });
    loadMeta();
  };

  const handleLeadCreated = (created) => {
    setShowAddModal(false);
    setToast({ type: "success", message: `Added ${created.name} to directory.` });
    loadLeads();
    loadMeta();
  };

  const handleImported = (result) => {
    setToast({
      type: "success",
      message: `Imported CSV: ${result.inserted} added, ${result.updated} updated.`,
    });
    loadLeads();
    loadMeta();
  };

  const handleBulkSaved = (result) => {
    setToast({
      type: "success",
      message: `Saved ${result.inserted} new lead${result.inserted === 1 ? "" : "s"} to directory.`,
    });
    loadLeads();
    loadMeta();
  };

  const hasActiveFilters = Boolean(
    search || city || category || status || reviewedParam || followUpDueParam
  );

  const csvExportHref = exportUrl({
    search,
    city,
    category,
    status,
    reviewed: reviewedParam,
    followUpDue: followUpDueParam,
  });

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="container top-header-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </div>
            <div className="brand-wordmark">
              <strong>HarborLead</strong>
              <span>Mini CRM</span>
            </div>
          </div>

          <span className="header-pill">
            <span className="header-pill-dot" />
            Live API · Supabase
          </span>
        </div>
      </header>

      <nav className="tab-nav" aria-label="CRM navigation">
        <div className="container tab-nav-inner">
          <button
            type="button"
            className={`tab-link ${activeTab === "directory" ? "active" : ""}`}
            onClick={() => updateParams({ tab: "" })}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect width="7" height="9" x="3" y="3" rx="1" />
              <rect width="7" height="5" x="14" y="3" rx="1" />
              <rect width="7" height="9" x="14" y="12" rx="1" />
              <rect width="7" height="5" x="3" y="16" rx="1" />
            </svg>
            Saved leads
            {stats?.total != null && <span className="tab-count">{stats.total}</span>}
          </button>

          <button
            type="button"
            className={`tab-link ${activeTab === "discover" ? "active" : ""}`}
            onClick={() => updateParams({ tab: "discover", lead: "" })}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            Lead Generator
          </button>
        </div>
      </nav>

      <main className="container main-content">
        {activeTab === "discover" ? (
          <LeadGeneratorView
            onSavedLeads={handleBulkSaved}
            onError={(msg) => setToast({ type: "error", message: msg })}
          />
        ) : (
          <>
            <div className="page-hero">
              <div>
                <div className="eyebrow">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect width="18" height="18" x="3" y="3" rx="2" />
                    <path d="M3 9h18" />
                  </svg>
                  CRM Workspace
                </div>
                <h1 className="page-title">Business Directory</h1>
                <p className="page-subtitle">
                  Manage restaurant, café, and hotel leads sourced from OpenStreetMap
                  and track outreach across the Philippines.
                </p>
              </div>

              <div className="hero-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowImportModal(true)}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  Import businesses
                </button>
                <a
                  href={csvExportHref}
                  className="btn btn-secondary"
                  onClick={() =>
                    setToast({
                      type: "success",
                      message: "Downloading filtered leads-export.csv...",
                    })
                  }
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  Export CSV
                </a>
                <button
                  type="button"
                  className="btn btn-primary btn-new-lead"
                  onClick={() => setShowAddModal(true)}
                >
                  + New lead
                </button>
              </div>
            </div>

            <StatsBar
              stats={stats}
              quickFilter={quickFilter}
              onSelectQuickFilter={handleQuickFilter}
            />

            <section className="card" aria-label="Business directory table">
              <FilterBar
                search={search}
                city={city}
                category={category}
                status={status}
                options={filterOptions}
                hasActiveFilters={hasActiveFilters}
                onSearchChange={handleSearchChange}
                onFilterChange={handleFilterChange}
                onClear={handleClearFilters}
              />

              <LeadsTable
                leads={leads}
                selectedId={openLeadId}
                sort={sort}
                loading={loading}
                error={error}
                onSortChange={(nextSort) => updateParams({ sort: nextSort }, true)}
                onSelectLead={(lead) => {
                  setSelectedLead(lead);
                  updateParams({ lead: lead.id });
                }}
                onRetry={loadLeads}
                onOpenImport={() => setShowImportModal(true)}
                onSwitchToDiscovery={() => updateParams({ tab: "discover", lead: "" })}
              />

              <Pagination
                page={page}
                size={size}
                totalElements={totalElements}
                totalPages={totalPages}
                onPageChange={(nextPage) => updateParams({ page: nextPage })}
                onSizeChange={(nextSize) => updateParams({ size: nextSize }, true)}
              />
            </section>

            <div className="directory-note">
              <span>
                ⓘ Data ©{" "}
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  OpenStreetMap contributors
                </a>{" "}
                (ODbL). Edits persist in Supabase Postgres via Spring Boot.
              </span>
              <span>HarborLead · React · Spring Boot · Supabase</span>
            </div>
          </>
        )}
      </main>

      <LeadDetailPanel
        lead={selectedLead}
        onClose={() => {
          setSelectedLead(null);
          updateParams({ lead: "" });
        }}
        onSaved={handleLeadSaved}
        onDeleted={handleLeadDeleted}
        onError={(msg) => setToast({ type: "error", message: msg })}
      />

      <AddLeadModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        onCreated={handleLeadCreated}
      />

      <ImportModal
        open={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImported={handleImported}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
