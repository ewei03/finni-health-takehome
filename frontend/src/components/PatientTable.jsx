import { STATUS_LABELS } from '../api.js'
import { ageFrom, formatDate, fullName } from '../format.js'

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
                <span className="skeleton" style={{ width: '2.5em' }} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function PatientTable({ patients, onEdit }) {
  return (
    <div className="table-wrap">
      <table className="patients">
        {header}
        <tbody>
          {patients.map((p) => (
            <tr key={p.id}>
              <td className="name">{fullName(p)}</td>
              <td className="dob" data-label="DOB">
                {formatDate(p.dob)}
                <span className="muted"> ({ageFrom(p.dob)} yrs)</span>
              </td>
              <td className="status">
                <span className={`badge badge-${p.status}`}>
                  {STATUS_LABELS[p.status]}
                </span>
              </td>
              <td className="address">{p.address}</td>
              <td className="actions">
                <button type="button" className="link" onClick={() => onEdit(p)}>
                  Edit<span className="visually-hidden"> {fullName(p)}</span>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
