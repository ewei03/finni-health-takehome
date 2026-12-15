// 10 records per page for cleanliness - Prev and Next controls with a "1–10 of X" range label (X > 10).
export default function Pagination({ page, pageCount, pageSize, total, onChange }) {
  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)

  return (
    <nav className="pagination" aria-label="Pagination">
      <span className="muted">
        {first}–{last} of {total}
      </span>
      <div className="pagination-buttons">
        <button
          type="button"
          className="secondary"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
        >
          Previous
        </button>
        <span className="muted" aria-live="polite">
          Page {page} of {pageCount}
        </span>
        <button
          type="button"
          className="secondary"
          onClick={() => onChange(page + 1)}
          disabled={page >= pageCount}
        >
          Next
        </button>
      </div>
    </nav>
  )
}
