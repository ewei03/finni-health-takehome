import { STATUS_LABELS } from '../api.js'
import { ageFrom, formatDate, fullName } from '../format.js'

export default function PatientTable({ patients, onEdit }) {
  return (
    <div className="table-wrap">
      <table className="patients">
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
