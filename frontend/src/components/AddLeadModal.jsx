import { useEffect, useState } from "react";
import { createLead } from "../api/leads";

export default function AddLeadModal({ open, onClose, onCreated }) {
  const [form, setForm] = useState({
    name: "",
    category: "",
    address: "",
    city: "Cebu City",
    phone: "",
    email: "",
    website: "",
    sourceUrl: "",
    followUpDate: "",
    notes: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    document.body.classList.add("modal-open");
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.classList.remove("modal-open");
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setError("");
    try {
      const created = await createLead(form);
      setForm({
        name: "",
        category: "",
        address: "",
        city: "Cebu City",
        phone: "",
        email: "",
        website: "",
        sourceUrl: "",
        followUpDate: "",
        notes: "",
      });
      onCreated(created);
    } catch (err) {
      if (err.fields) setFieldErrors(err.fields);
      setError(err.message || "Failed to save lead");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-lead-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="drawer" onSubmit={handleSubmit} noValidate>
        <div className="drawer-header">
          <div>
            <h2 id="add-lead-title" className="drawer-title">
              New lead
            </h2>
            <p className="drawer-subtitle">
              New leads start as New and Pending review.
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close new lead drawer"
          >
            ×
          </button>
        </div>

        <div className="drawer-body">
          {error && <div className="error-banner">{error}</div>}

          <div className="drawer-section">
            <div>
              <h3 className="drawer-section-title">Business information</h3>
              <p className="helper-text" style={{ marginTop: "3px" }}>
                Fields marked with * are required.
              </p>
            </div>

            <div className="form-field">
              <label htmlFor="add-name">Business name *</label>
              <input
                id="add-name"
                className="input"
                value={form.name}
                onChange={(e) => setField("name", e.target.value)}
                required
              />
              {fieldErrors.name && <p className="field-error">{fieldErrors.name}</p>}
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="add-category">Category *</label>
                <select
                  id="add-category"
                  className="select"
                  value={form.category}
                  onChange={(e) => setField("category", e.target.value)}
                  required
                >
                  <option value="">Select a category</option>
                  <option value="Restaurant">Restaurant</option>
                  <option value="Cafe">Cafe</option>
                  <option value="Hotel">Hotel</option>
                </select>
                {fieldErrors.category && (
                  <p className="field-error">{fieldErrors.category}</p>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="add-city">City *</label>
                <input
                  id="add-city"
                  className="input"
                  value={form.city}
                  onChange={(e) => setField("city", e.target.value)}
                  required
                />
                {fieldErrors.city && <p className="field-error">{fieldErrors.city}</p>}
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="add-address">Address *</label>
              <input
                id="add-address"
                className="input"
                value={form.address}
                onChange={(e) => setField("address", e.target.value)}
                required
              />
              {fieldErrors.address && (
                <p className="field-error">{fieldErrors.address}</p>
              )}
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="add-phone">Phone number</label>
                <input
                  id="add-phone"
                  type="tel"
                  className="input"
                  value={form.phone}
                  onChange={(e) => setField("phone", e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="add-email">Email</label>
                <input
                  id="add-email"
                  type="email"
                  className="input"
                  value={form.email}
                  onChange={(e) => setField("email", e.target.value)}
                />
                {fieldErrors.email && (
                  <p className="field-error">{fieldErrors.email}</p>
                )}
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="add-website">Website</label>
                <input
                  id="add-website"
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

              <div className="form-field">
                <label htmlFor="add-source">Source URL *</label>
                <input
                  id="add-source"
                  type="url"
                  className="input"
                  placeholder="https://www.openstreetmap.org/node/..."
                  value={form.sourceUrl}
                  onChange={(e) => setField("sourceUrl", e.target.value)}
                  required
                />
                {fieldErrors.sourceUrl && (
                  <p className="field-error">{fieldErrors.sourceUrl}</p>
                )}
              </div>
            </div>
          </div>

          <div className="drawer-section">
            <h3 className="drawer-section-title">Lead tracking</h3>
            <div className="form-field">
              <label htmlFor="add-followup">Follow-up date</label>
              <input
                id="add-followup"
                type="date"
                className="input"
                value={form.followUpDate}
                onChange={(e) => setField("followUpDate", e.target.value)}
              />
            </div>
          </div>

          <div className="drawer-section">
            <h3 className="drawer-section-title">Notes</h3>
            <div className="form-field">
              <label htmlFor="add-notes">Add a note</label>
              <textarea
                id="add-notes"
                className="textarea"
                placeholder="Write a note about this business..."
                value={form.notes}
                onChange={(e) => setField("notes", e.target.value)}
              />
              <p className="helper-text">Notes are added when you save.</p>
            </div>
          </div>
        </div>

        <div className="drawer-footer">
          <div className="drawer-footer-right">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? "Saving..." : "Save lead"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
