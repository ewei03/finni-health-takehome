import { useEffect, useMemo, useState } from 'react'
import { listPatients } from './api.js'
import { fullName } from './format.js'
import PatientDialog from './components/PatientDialog.jsx'
import PatientTable from './components/PatientTable.jsx'
import StatusSummary from './components/StatusSummary.jsx'
import './App.css'

function byName(a, b) {
  return (
    a.last_name.localeCompare(b.last_name) ||
    a.first_name.localeCompare(b.first_name)
  )
}

export default function App() {
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [statusFilter, setStatusFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null) // null = closed, {} = new patient

  useEffect(() => {
    let ignore = false
    listPatients()
      .then((data) => {
        if (!ignore) setPatients(data)
      })
      .catch(() => {
        if (!ignore) setLoadError('Could not load patients. Is the backend running?')
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [reloadKey])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return patients
      .filter((p) => statusFilter === 'all' || p.status === statusFilter)
      .filter(
        (p) =>
          !q ||
          fullName(p).toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q),
      )
      .sort(byName)
  }, [patients, statusFilter, query])

  function retry() {
    setLoadError(null)
    setLoading(true)
    setReloadKey((k) => k + 1)
  }

  function handleSaved(saved) {
    setPatients((list) => {
      const exists = list.some((p) => p.id === saved.id)
      return exists ? list.map((p) => (p.id === saved.id ? saved : p)) : [...list, saved]
    })
    setEditing(null)
  }

  function handleDeleted(id) {
    setPatients((list) => list.filter((p) => p.id !== id))
    setEditing(null)
  }

  let body
  if (loading) {
    body = <p className="empty">Loading patients…</p>
  } else if (loadError) {
    body = (
      <div className="empty">
        <p>{loadError}</p>
        <button type="button" className="secondary" onClick={retry}>
          Try again
        </button>
      </div>
    )
  } else if (patients.length === 0) {
    body = (
      <p className="empty">
        No patients yet. Add one, or run <code>flask seed</code> in <code>backend/</code>.
      </p>
    )
  } else if (visible.length === 0) {
    body = <p className="empty">No patients match your filters.</p>
  } else {
    body = <PatientTable patients={visible} onEdit={setEditing} />
  }

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>Patients</h1>
          <p className="muted">Track patients from first inquiry through active care.</p>
        </div>
        <button type="button" className="primary" onClick={() => setEditing({})}>
          Add patient
        </button>
      </header>

      <main>
        <StatusSummary
          patients={patients}
          selected={statusFilter}
          onSelect={setStatusFilter}
        />

        <section className="panel">
          <div className="toolbar">
            <input
              type="search"
              className="search"
              placeholder="Search by name or address"
              aria-label="Search patients"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {!loading && !loadError && patients.length > 0 && (
              <span className="muted">
                Showing {visible.length} of {patients.length}
              </span>
            )}
          </div>
          {body}
        </section>
      </main>

      {editing && (
        <PatientDialog
          key={editing.id ?? 'new'}
          patient={editing}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  )
}
