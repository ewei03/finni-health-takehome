import { useEffect, useRef, useState } from 'react'
import {
  ApiError,
  EMPTY_PATIENT,
  STATUSES,
  STATUS_LABELS,
  createPatient,
  deletePatient,
  updatePatient,
} from '../api.js'

const today = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD, local time

// Add/edit form in a modal <dialog>. `patient` is {} for a new patient.
export default function PatientDialog({ patient, onClose, onSaved, onDeleted }) {
  const dialogRef = useRef(null)
  const isNew = patient.id == null
  const [values, setValues] = useState(() => {
    const initial = { ...EMPTY_PATIENT }
    for (const key of Object.keys(EMPTY_PATIENT)) {
      if (patient[key] != null) initial[key] = patient[key]
    }
    return initial
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog.open) dialog.showModal()
  }, [])

  function set(field) {
    return (e) => setValues((v) => ({ ...v, [field]: e.target.value }))
  }

  async function run(action) {
    setBusy(true)
    setFormError(null)
    setFieldErrors({})
    try {
      await action()
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message)
        setFieldErrors(err.fields ?? {})
      } else {
        setFormError('Could not reach the server. Is the backend running?')
      }
      setBusy(false)
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    run(async () => {
      const saved = isNew
        ? await createPatient(values)
        : await updatePatient(patient.id, values)
      onSaved(saved)
    })
  }

  function handleDelete() {
    if (!confirmingDelete) {
      setConfirmingDelete(true)
      return
    }
    run(async () => {
      await deletePatient(patient.id)
      onDeleted(patient.id)
    })
  }

  function field(name, label, input) {
    const error = fieldErrors[name]
    return (
      <label className={`field field-${name}`}>
        <span className="field-label">{label}</span>
        {input({
          name,
          value: values[name],
          onChange: set(name),
          'aria-invalid': error ? true : undefined,
          'aria-describedby': error ? `${name}-error` : undefined,
        })}
        {error && (
          <span className="field-error" id={`${name}-error`}>
            {error}
          </span>
        )}
      </label>
    )
  }

  return (
    <dialog ref={dialogRef} className="dialog" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <header className="dialog-header">
          <h2>{isNew ? 'Add patient' : 'Edit patient'}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <div className="form-grid">
          {field('first_name', 'First name', (p) => <input {...p} required autoFocus />)}
          {field('middle_name', 'Middle name', (p) => <input {...p} />)}
          {field('last_name', 'Last name', (p) => <input {...p} required />)}
          {field('dob', 'Date of birth', (p) => (
            <input {...p} type="date" max={today} required />
          ))}
          {field('status', 'Status', (p) => (
            <select {...p}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          ))}
          {field('address', 'Address', (p) => <input {...p} required />)}
        </div>

        {formError && (
          <p className="form-error" role="alert">
            {formError}
          </p>
        )}

        <footer className="dialog-footer">
          {!isNew && (
            <button
              type="button"
              className={confirmingDelete ? 'danger' : 'ghost-danger'}
              onClick={handleDelete}
              disabled={busy}
            >
              {confirmingDelete ? 'Confirm delete' : 'Delete'}
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Saving…' : isNew ? 'Add patient' : 'Save changes'}
          </button>
        </footer>
      </form>
    </dialog>
  )
}
