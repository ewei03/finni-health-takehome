import { STATUSES, STATUS_LABELS } from '../api.js'

// Status filter shown as tabs above the table, each with a count. These are
// toggle buttons (aria-pressed) that filter one list, not ARIA tabs with
// separate panels.
export default function StatusTabs({ patients, selected, onSelect, loading }) {
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]))
  for (const p of patients) counts[p.status] += 1

  const tabs = [
    { key: 'all', label: 'All', count: patients.length },
    ...STATUSES.map((s) => ({ key: s, label: STATUS_LABELS[s], count: counts[s] })),
  ]

  return (
    <div className="status-tabs" role="group" aria-label="Filter by status">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          className={`status-tab status-tab-${t.key}`}
          aria-pressed={selected === t.key}
          onClick={() => onSelect(t.key)}
        >
          {t.key !== 'all' && <span className="status-dot" aria-hidden="true" />}
          {t.label}{' '}
          {/* The space keeps the accessible name "Active 3", not "Active3". */}
          <span className="tab-count">
            {loading ? <span className="skeleton skeleton-count" aria-hidden="true" /> : t.count}
          </span>
        </button>
      ))}
    </div>
  )
}
