import { useEffect, useMemo, useState } from "react";
import { deleteLead, updateLead } from "../api/leads";
import { CategoryIcon } from "./CategoryIcon";

function toFormState(lead) {
  return {
    name: lead?.name ?? "",
    category: lead?.category ?? "Restaurant",
    city: lead?.city ?? "",
    address: lead?.address ?? "",
    phone: lead?.phone ?? "",
    email: lead?.email ?? "",
    website: lead?.website ?? "",
    status: lead?.status ?? "New",
    reviewed: Boolean(lead?.reviewed),
    followUpDate: lead?.followUpDate ?? "",
    newNote: "",
  };
}

export default function LeadDetailPanel({
  lead,
  onClose,
  onSaved,
  onDeleted,
  onError,
}) {
  const [form, setForm] = useState(() => toFormState(lead));
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setForm(toFormState(lead));
    setFieldErrors({});
    setSubmitError("");
    setConfirmDelete(false);
  }, [lead]);

  useEffect(() => {
    if (!lead) return undefined;
    document.body.classList.add("modal-open");
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.classList.remove("modal-open");
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lead, onClose]);

  const changes = useMemo(() => {
    if (!lead) return {};
    const initial = toFormState(lead);
    const diff = {};
    ["name", "category", "city", "address", "phone", "email", "website", "status"].forEach((key) => {
      if (form[key] !== initial[key]) {
        diff[key] = form[key];
      }
    });
    if (form.reviewed !== initial.reviewed) {
      diff.reviewed = form.reviewed;
    }
    if (form.followUpDate !== initial.followUpDate) {
      if (form.followUpDate === "") {
        diff.clearFollowUpDate = true;
      } else {
        diff.followUpDate = form.followUpDate;
      }
    }
    if (form.newNote.trim() !== "") {
      diff.appendNote = form.newNote.trim();
    }
    return diff;
  }, [form, lead]);

  const isDirty = Object.keys(changes).length > 0;

  if (!lead) return null;

  const setField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    setSubmitError("");
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isDirty) {
      onClose();
      return;
    }
    setSaving(true);
    setFieldErrors({});
    setSubmitError("");
    try {
      const updated = await updateLead(lead.id, changes);
      setForm((prev) => ({ ...prev, newNote: "" }));
      onSaved(updated);
    } catch (err) {
      if (err.fields) setFieldErrors(err.fields);
      setSubmitError(err.message || "Failed to save changes");
      onError?.(err.message || "Failed to save changes");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteLead(lead.id);
      onDeleted(lead.id);
    } catch (err) {
      setSubmitError(err.message || "Failed to delete lead");
      onError?.(err.message || "Failed to delete lead");
      setDeleting(false);
    }
  };

  const noteHistory =
    lead.noteHistory && lead.noteHistory.length > 0
      ? lead.noteHistory
      : lead.notes
        ? [{ text: lead.notes, createdAt: lead.updatedAt }]
        : [];

  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lead-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="drawer" onSubmit={handleSave} noValidate>
        <div className="drawer-header">
          <div style={{ minWidth: 0 }}>
            <div className="drawer-eyebrow">Business details</div>
            <div className="drawer-title-row">
              <CategoryIcon category={lead.category} />
              <div style={{ minWidth: 0 }}>
                <h2 id="lead-detail-title" className="drawer-title">
                  {lead.name}
                </h2>
                <p className="drawer-subtitle">
                  {lead.category} · {lead.city}
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close business details"
          >
            ×
          </button>
        </div>

        <div className="drawer-body">
          {submitError && <div className="error-banner">{submitError}</div>}

          <div className="drawer-section">
            <h3 className="drawer-section-title">Contact information</h3>
            <div className="contact-readonly-box">
              <div className="contact-readonly-row">
                <span className="contact-readonly-label">Address</span>
                <span>{lead.address}</span>
              </div>
              {lead.email && (
                <div className="contact-readonly-row">
                  <span className="contact-readonly-label">Email</span>
                  <span>{lead.email}</span>
                </div>
              )}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap", paddingTop: "4px" }}>
                <span style={{ fontSize: "12px", color: "var(--muted)" }}>
                  {lead.osmId ? `Verified OSM: ${lead.osmId}` : "Manual entry"}
                </span>
                <a
                  href={lead.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: "13px", fontWeight: 600 }}
                >
                  Open source ↗
                </a>
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="detail-phone">Phone number</label>
              <input
                id="detail-phone"
                type="tel"
                className="input"
                placeholder="+63 32 000 0000"
                value={form.phone}
                onChange={(e) => setField("phone", e.target.value)}
              />
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="detail-email">Email</label>
                <input
                  id="detail-email"
                  type="email"
                  className="input"
                  placeholder="contact@business.com"
                  value={form.email}
                  onChange={(e) => setField("email", e.target.value)}
                />
                {fieldErrors.email && (
                  <p className="field-error">{fieldErrors.email}</p>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="detail-website">Website</label>
                <input
                  id="detail-website"
                  type="url"
                  className="input"
                  placeholder="https://example.com"
                  value={form.website}
                  onChange={(e) => setField("website", e.target.value)}
                />
                {fieldErrors.website && (
                  <p className="field-error">{fieldErrors.website}</p>
                )}
              </div>
            </div>

            <details>
              <summary style={{ fontSize: "12px", fontWeight: 600, color: "var(--accent-deep)", cursor: "pointer" }}>
                Edit business name, category, city, or address
              </summary>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "10px" }}>
                <div className="form-field">
                  <label htmlFor="detail-name">Business name</label>
                  <input
                    id="detail-name"
                    className="input"
                    value={form.name}
                    onChange={(e) => setField("name", e.target.value)}
                  />
                  {fieldErrors.name && <p className="field-error">{fieldErrors.name}</p>}
                </div>
                <div className="form-grid-2">
                  <div className="form-field">
                    <label htmlFor="detail-category">Category</label>
                    <select
                      id="detail-category"
                      className="select"
                      value={form.category}
                      onChange={(e) => setField("category", e.target.value)}
                    >
                      <option value="Restaurant">Restaurant</option>
                      <option value="Cafe">Cafe</option>
                      <option value="Hotel">Hotel</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="detail-city">City</label>
                    <input
                      id="detail-city"
                      className="input"
                      value={form.city}
                      onChange={(e) => setField("city", e.target.value)}
                    />
                    {fieldErrors.city && <p className="field-error">{fieldErrors.city}</p>}
                  </div>
                </div>
                <div className="form-field">
                  <label htmlFor="detail-address">Address</label>
                  <input
                    id="detail-address"
                    className="input"
                    value={form.address}
                    onChange={(e) => setField("address", e.target.value)}
                  />
                  {fieldErrors.address && <p className="field-error">{fieldErrors.address}</p>}
                </div>
              </div>
            </details>
          </div>

          <div className="drawer-section">
            <h3 className="drawer-section-title">Lead tracking</h3>
            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="detail-status">Lead status</label>
                <select
                  id="detail-status"
                  className="select"
                  value={form.status}
                  onChange={(e) => setField("status", e.target.value)}
                >
                  <option value="New">New</option>
                  <option value="Contacted">Contacted</option>
                  <option value="Interested">Interested</option>
                  <option value="Not Interested">Not Interested</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="detail-followup">Follow-up date</label>
                <input
                  id="detail-followup"
                  type="date"
                  className="input"
                  value={form.followUpDate}
                  onChange={(e) => setField("followUpDate", e.target.value)}
                />
              </div>
            </div>

            <label className={`review-toggle-row ${form.reviewed ? "checked" : ""}`}>
              <div>
                <div style={{ fontWeight: 600, fontSize: "14px" }}>Mark as reviewed</div>
                <div className="helper-text">
                  Confirm details against the OpenStreetMap source
                </div>
              </div>
              <input
                type="checkbox"
                className="crm-checkbox"
                checked={form.reviewed}
                onChange={(e) => setField("reviewed", e.target.checked)}
              />
            </label>
          </div>

          <div className="drawer-section">
            <h3 className="drawer-section-title">Notes</h3>
            <div className="form-field">
              <label htmlFor="detail-note">Add a note</label>
              <textarea
                id="detail-note"
                className="textarea"
                placeholder="Write a note about this business..."
                value={form.newNote}
                onChange={(e) => setField("newNote", e.target.value)}
              />
              <p className="helper-text">Notes are added to history when you save.</p>
            </div>

            <div className="form-field">
              <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted)" }}>
                Note history
              </span>
              {noteHistory.length === 0 ? (
                <p className="helper-text">No notes yet.</p>
              ) : (
                <div className="note-history-list">
                  {noteHistory.map((entry, index) => (
                    <div key={`${entry.createdAt || index}-${index}`} className="note-history-item">
                      <p className="note-history-text">{entry.text}</p>
                      {entry.createdAt && (
                        <div className="note-history-date">
                          {new Date(entry.createdAt).toLocaleString()}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="drawer-footer">
          {!confirmDelete ? (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => setConfirmDelete(true)}
              disabled={saving || deleting}
            >
              Delete
            </button>
          ) : (
            <div style={{ display: "flex", gap: "6px" }}>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Confirm"}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                No
              </button>
            </div>
          )}

          <div className="drawer-footer-right">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving || !isDirty}
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
