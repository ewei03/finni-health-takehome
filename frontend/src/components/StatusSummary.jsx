import { STATUSES, STATUS_LABELS } from '../api.js'

// Count tiles that double as the status filter.
export default function StatusSummary({ patients, selected, onSelect, loading }) {
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]))
  for (const p of patients) counts[p.status] += 1

  const tiles = [
    { key: 'all', label: 'All patients', count: patients.length },
    ...STATUSES.map((s) => ({ key: s, label: STATUS_LABELS[s], count: counts[s] })),
  ]

  return (
    <div className="summary" role="group" aria-label="Filter by status">
      {tiles.map((t) => (
        <button
          key={t.key}
          type="button"
          className={`tile tile-${t.key}`}
          aria-pressed={selected === t.key}
          onClick={() => onSelect(t.key)}
        >
          <span className="tile-count">
            {loading ? <span className="skeleton skeleton-count" aria-hidden="true" /> : t.count}
          </span>
          <span className="tile-label">{t.label}</span>
        </button>
      ))}
    </div>
  )
}
