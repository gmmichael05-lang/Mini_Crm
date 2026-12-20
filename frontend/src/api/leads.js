// Only client-safe public API configuration is read here.
// React never connects directly to Supabase or holds any database secrets.
const RAW_BASE = import.meta.env.VITE_API_URL || "/api";
const BASE = RAW_BASE.replace(/\/+$/, "");

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      qs.set(key, String(value));
    }
  });
  return qs.toString();
}

async function parseError(res, fallbackMessage) {
  try {
    const data = await res.json();
    if (data?.fields && typeof data.fields === "object") {
      const firstError = Object.entries(data.fields)
        .map(([field, msg]) => `${field}: ${msg}`)
        .join(", ");
      const err = new Error(firstError || fallbackMessage);
      err.fields = data.fields;
      err.code = data.error;
      return err;
    }
    const err = new Error(data?.message || fallbackMessage);
    err.code = data?.error;
    return err;
  } catch {
    return new Error(fallbackMessage);
  }
}

export async function listLeads(params) {
  const qs = buildQuery(params);
  const res = await fetch(`${BASE}/leads${qs ? `?${qs}` : ""}`);
  if (!res.ok) throw await parseError(res, "Failed to load leads");
  return res.json();
}

export async function getLead(id) {
  const res = await fetch(`${BASE}/leads/${encodeURIComponent(id)}`);
  if (!res.ok) throw await parseError(res, "Failed to load lead details");
  return res.json();
}

export async function updateLead(id, changes) {
  const res = await fetch(`${BASE}/leads/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
  if (!res.ok) throw await parseError(res, "Failed to save changes");
  return res.json();
}

export async function createLead(payload) {
  const res = await fetch(`${BASE}/leads`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, "Failed to create lead");
  return res.json();
}

export async function saveBulkLeads(leads) {
  const res = await fetch(`${BASE}/leads/bulk`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ leads }),
  });
  if (!res.ok) throw await parseError(res, "Failed to save selected leads");
  return res.json();
}

export async function deleteLead(id) {
  const res = await fetch(`${BASE}/leads/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok) throw await parseError(res, "Failed to delete lead");
}

export async function getFilters() {
  const res = await fetch(`${BASE}/leads/filters`);
  if (!res.ok) throw await parseError(res, "Failed to load filter options");
  return res.json();
}

export async function getStats() {
  const res = await fetch(`${BASE}/stats`);
  if (!res.ok) throw await parseError(res, "Failed to load statistics");
  return res.json();
}

export async function previewLeadsCsv(file) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${BASE}/leads/import/preview`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw await parseError(res, "Failed to preview CSV file");
  return res.json();
}

export async function importLeadsCsv(file) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${BASE}/leads/import`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw await parseError(res, "Failed to import CSV file");
  return res.json();
}

export async function discoverLeads({ location, category, target, live }) {
  const qs = buildQuery({
    location,
    category,
    target,
    live: live ? "true" : "false",
  });
  const res = await fetch(`${BASE}/discovery${qs ? `?${qs}` : ""}`);
  if (!res.ok) throw await parseError(res, "Failed to discover leads");
  return res.json();
}

export function exportUrl(params = {}) {
  const qs = buildQuery({
    search: params.search,
    city: params.city,
    category: params.category,
    status: params.status,
    reviewed: params.reviewed,
    followUpDue: params.followUpDue,
  });
  return `${BASE}/leads/export${qs ? `?${qs}` : ""}`;
}
