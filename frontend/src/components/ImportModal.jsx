import { useEffect, useRef, useState } from "react";
import { importLeadsCsv, previewLeadsCsv } from "../api/leads";

const SAMPLE_CSV = [
  "osm_id,name,category,city,address,phone,email,website,source_url,latitude,longitude",
  'node/990001,Hablon Kitchen,Restaurant,Cebu City,"12 Acacia St, Cebu City",+63 32 412 8890,hello@hablonkitchen.ph,https://hablonkitchen.ph,https://www.openstreetmap.org/node/990001,10.3157,123.8854',
  'node/990002,Hablon Kitchen,Restaurant,Cebu City,"41 Paseo Saturnino, Cebu City",,,https://hablonkitchen.ph,https://www.openstreetmap.org/node/990002,10.3412,123.9012',
  'node/990003,Lantern Bay Hotel,Hotel,,"Pier 1 Waterfront, Cebu",,,https://lanternbay.ph,https://www.openstreetmap.org/node/990003,10.2921,123.9078',
  'node/990004,Pandan & Press,Cafe,Cebu City,"IT Park, Lahug, Cebu City",+63 32 238 4410,,,https://www.openstreetmap.org/node/990004,10.3304,123.9061',
].join("\n");

function resultBadgeClass(status) {
  if (status === "Ready") return "badge-ready";
  if (status === "Duplicate") return "badge-duplicate";
  if (status === "Missing city") return "badge-missing-city";
  return "badge-invalid";
}

export default function ImportModal({ open, onClose, onImported }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");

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

  const runPreview = async (targetFile) => {
    setFile(targetFile);
    setError("");
    setPreview(null);
    setLoadingPreview(true);
    try {
      const res = await previewLeadsCsv(targetFile);
      setPreview(res);
    } catch (err) {
      setError(err.message || "Could not preview CSV file");
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleTrySample = () => {
    const sampleFile = new File([SAMPLE_CSV], "sample-import.csv", {
      type: "text/csv",
    });
    runPreview(sampleFile);
  };

  const handleCommit = async () => {
    if (!file) return;
    setImporting(true);
    setError("");
    try {
      const res = await importLeadsCsv(file);
      onImported(res);
      resetAndClose();
    } catch (err) {
      setError(err.message || "Import failed");
    } finally {
      setImporting(false);
    }
  };

  const resetAndClose = () => {
    setFile(null);
    setPreview(null);
    setError("");
    onClose();
  };

  const readyRows = preview?.readyCount ?? 0;
  const dupRows = preview?.duplicateCount ?? 0;

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
    >
      <div className="modal-card">
        <div className="drawer-header">
          <div>
            <h2 id="import-modal-title" className="drawer-title">
              Import businesses
            </h2>
            <p className="drawer-subtitle">
              Preview CSV or sample records before adding them to your directory.
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={resetAndClose}
            aria-label="Close import modal"
          >
            ×
          </button>
        </div>

        <div className="drawer-body">
          {error && <div className="error-banner">{error}</div>}

          <div className="sample-import-box">
            <div>
              <div style={{ fontWeight: 600, fontSize: "14px" }}>Sample import</div>
              <div className="helper-text">
                4 sample business records (includes duplicate &amp; missing city checks).
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleTrySample}
              disabled={loadingPreview || importing}
            >
              Try sample import
            </button>
          </div>

          <div
            className="dropzone"
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => {
                const chosen = e.target.files?.[0];
                if (chosen) runPreview(chosen);
              }}
            />
            <strong style={{ fontSize: "14px", color: "var(--ink)" }}>
              {file ? file.name : "Choose leads.csv to preview"}
            </strong>
            <span className="helper-text">
              Required columns: name, category, city, address, source_url
            </span>
          </div>

          {loadingPreview && (
            <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "var(--muted)" }}>
              <div className="spinner" style={{ width: "20px", height: "20px" }} />
              <span>Validating rows against Supabase directory...</span>
            </div>
          )}

          {preview && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                <strong style={{ fontSize: "14px" }}>Import preview</strong>
                <span className="helper-text">
                  {preview.readyCount} ready · {preview.duplicateCount} duplicate ·{" "}
                  {preview.missingCityCount} missing city
                  {preview.invalidCount > 0 ? ` · ${preview.invalidCount} invalid` : ""}
                </span>
              </div>

              <div className="preview-table-wrap">
                <table className="crm-table" style={{ fontSize: "13px" }}>
                  <thead>
                    <tr>
                      <th>Business Name</th>
                      <th>Address</th>
                      <th>City</th>
                      <th>Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.slice(0, 50).map((row) => (
                      <tr key={row.rowNumber}>
                        <td style={{ fontWeight: 600 }}>{row.name || "—"}</td>
                        <td style={{ color: "var(--muted)" }}>{row.address || "—"}</td>
                        <td>{row.city || "—"}</td>
                        <td>
                          <span
                            className={`pill ${resultBadgeClass(row.validationStatus)}`}
                            title={row.reason || ""}
                          >
                            {row.validationStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {preview.rows.length > 50 && (
                <p className="helper-text">
                  Showing first 50 of {preview.rows.length} rows in preview.
                </p>
              )}
              <p className="helper-text">
                Valid rows will be inserted; existing leads matched by <code>osm_id</code>{" "}
                preserve their status, review flag, follow-up date, and notes.
              </p>
            </div>
          )}
        </div>

        <div className="drawer-footer">
          <div className="drawer-footer-right">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={resetAndClose}
              disabled={importing}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleCommit}
              disabled={importing || !preview || (readyRows === 0 && dupRows === 0)}
            >
              {importing
                ? "Importing..."
                : readyRows > 0
                  ? `Import ${readyRows} valid row${readyRows === 1 ? "" : "s"}`
                  : `Sync ${dupRows} existing row${dupRows === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
