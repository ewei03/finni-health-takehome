import { useEffect, useMemo, useState } from 'react'
import { listPatients } from './api.js'
import { formatAddress, fullName } from './format.js'
import Pagination from './components/Pagination.jsx'
import PatientDialog from './components/PatientDialog.jsx'
import PatientTable, { PatientTableSkeleton } from './components/PatientTable.jsx'
import StatusTabs from './components/StatusTabs.jsx'
import './App.css'

const PAGE_SIZE = 10

// Ids auto-increment, so a higher id means the patient was added later.
function newestFirst(a, b) {
  return b.id - a.id
}

export default function App() {
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [statusFilter, setStatusFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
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
          formatAddress(p).toLowerCase().includes(q),
      )
      .sort(newestFirst)
  }, [patients, statusFilter, query])

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  // clamp e.g. after deleting last patient from page
  const currentPage = Math.min(page, pageCount)
  const pageRows = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function changeFilter(status) {
    setStatusFilter(status)
    setPage(1)
  }

  function changeQuery(value) {
    setQuery(value)
    setPage(1)
  }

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
    // Jump to first page to show newest patient
    if (!patients.some((p) => p.id === saved.id)) setPage(1)
    setEditing(null)
  }

  function handleDeleted(id) {
    setPatients((list) => list.filter((p) => p.id !== id))
    setEditing(null)
  }

  let body
  if (loading) {
    body = <PatientTableSkeleton />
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
        No patients yet. Add one to get started.
      </p>
    )
  } else if (visible.length === 0) {
    body = <p className="empty">No patients match your filters.</p>
  } else {
    body = (
      <>
        <PatientTable patients={pageRows} onEdit={setEditing} />
        {pageCount > 1 && (
          <Pagination
            page={currentPage}
            pageCount={pageCount}
            pageSize={PAGE_SIZE}
            total={visible.length}
            onChange={setPage}
          />
        )}
      </>
    )
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">
            <img src="/logo.ico" alt="" width="24" height="24" />
            Provider Portal
          </span>
        </div>
      </header>

      <main className="app">
        <div className="app-header">
          <h1>Patients</h1>
          <button type="button" className="primary" onClick={() => setEditing({})}>
            Add patient
          </button>
        </div>

        <section className="panel">
          <StatusTabs
            patients={patients}
            selected={statusFilter}
            onSelect={changeFilter}
            loading={loading}
          />
          <div className="toolbar">
            <input
              type="search"
              className="search"
              placeholder="Search by name or address..."
              aria-label="Search patients"
              value={query}
              onChange={(e) => changeQuery(e.target.value)}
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
    </>
  )
}
