import { STATUS_LABELS } from '../api.js'
import { ageFrom, formatAddress, formatDate, fullName } from '../format.js'

const header = (
  <thead>
    <tr>
      <th scope="col">Name</th>
      <th scope="col">Date of birth</th>
      <th scope="col">Status</th>
      <th scope="col">Address</th>
      <th scope="col">
        <span className="visually-hidden">Actions</span>
      </th>
    </tr>
  </thead>
)

// Grey placeholder rows shown while patients load; same layout as the real table.
export function PatientTableSkeleton({ rows = 6 }) {
  return (
    <div className="table-wrap" role="status">
      <span className="visually-hidden">Loading patients…</span>
      <table className="patients" aria-hidden="true">
        {header}
        <tbody>
          {Array.from({ length: rows }, (_, i) => (
            <tr key={i}>
              <td className="name">
                <span className="skeleton" style={{ width: `${7 + ((i * 3) % 5)}em` }} />
              </td>
              <td className="dob">
                <span className="skeleton" style={{ width: '9em' }} />
              </td>
              <td className="status">
                <span className="skeleton skeleton-pill" />
              </td>
              <td className="address">
                <span className="skeleton" style={{ width: `${12 + ((i * 5) % 7)}em` }} />
              </td>
              <td className="actions">
                <span className="skeleton" style={{ width: '1em' }} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const pencil = (
  <svg className="row-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
    <path
      d="M11.3 2.7a1.6 1.6 0 0 1 2.3 2.3L5.5 13.1 2.5 13.5l.4-3zM10 4l2 2"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

// Clicking anywhere on a row opens the patient. The name is a real button so
// keyboard and screen-reader users get the same action; its click bubbles up
// to the row's handler.
export default function PatientTable({ patients, onEdit }) {
  function openRow(patient) {
    // Don't open when the user was just selecting text in the row.
    if (window.getSelection()?.toString()) return
    onEdit(patient)
  }

  return (
    <div className="table-wrap">
      <table className="patients">
        {header}
        <tbody>
          {patients.map((p) => (
            <tr key={p.id} className="row-link" onClick={() => openRow(p)}>
              <td className="name">
                <button type="button" className="row-button truncate" title={fullName(p)}>
                  {fullName(p)}
                </button>
              </td>
              <td className="dob" data-label="DOB">
                {formatDate(p.dob)}
                <span className="muted"> ({ageFrom(p.dob)} yrs)</span>
              </td>
              <td className="status">
                <span className={`badge badge-${p.status}`}>
                  {STATUS_LABELS[p.status]}
                </span>
              </td>
              <td className="address">
                <span className="truncate" title={formatAddress(p)}>
                  {formatAddress(p)}
                </span>
              </td>
              <td className="actions">{pencil}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
