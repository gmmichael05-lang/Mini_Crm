export default function Pagination({ page, size, totalElements, totalPages, onPageChange, onSizeChange }) {
  const safeTotalPages = Math.max(totalPages || 0, 1);
  const start = totalElements === 0 ? 0 : page * size + 1;
  const end = Math.min((page + 1) * size, totalElements);

  return (
    <div className="card-footer-bar">
      <div>
        {totalElements === 0
          ? "Showing 0 businesses"
          : `Showing ${start}–${end} of ${totalElements} businesses`}
      </div>
      <div className="pagination-controls">
        <label className="sr-only" htmlFor="page-size-select">
          Rows per page
        </label>
        <select
          id="page-size-select"
          className="select page-size-select"
          value={size}
          onChange={(e) => onSizeChange(Number(e.target.value))}
        >
          <option value={10}>10 / page</option>
          <option value={20}>20 / page</option>
          <option value={50}>50 / page</option>
        </select>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={page <= 0}
          onClick={() => onPageChange(page - 1)}
        >
          Prev
        </button>
        <span className="page-indicator">
          {page + 1} / {safeTotalPages}
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={page + 1 >= safeTotalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
