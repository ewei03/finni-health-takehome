import { vi } from 'vitest'

// An in-memory stand-in for the Flask API, installed as global fetch. It
// enforces the same core rules as the backend (required fields, no future
// DOB, ZIP format) so tests see realistic 400s if the form lets bad data through.

const REQUIRED = ['first_name', 'last_name', 'dob', 'status', 'address_line1', 'city', 'state', 'zip']

export function makePatient(id, overrides = {}) {
  return {
    id,
    first_name: `First${id}`,
    middle_name: '',
    last_name: `Last${id}`,
    dob: `2015-0${(id % 9) + 1}-1${id % 10}`,
    status: 'active',
    address_line1: `${id} Main St`,
    address_line2: '',
    city: 'Springfield',
    state: 'IL',
    zip: '62701',
    ...overrides,
  }
}

function validate(body) {
  const errors = {}
  for (const field of REQUIRED) {
    if (typeof body[field] !== 'string' || !body[field].trim()) errors[field] = 'must not be empty'
  }
  if (body.dob && body.dob > new Date().toLocaleDateString('en-CA')) {
    errors.dob = 'must not be in the future'
  }
  if (body.zip && !/^[0-9]{5}(-[0-9]{4})?$/.test(body.zip)) {
    errors.zip = 'must be a 5-digit ZIP or ZIP+4 (12345-6789)'
  }
  return errors
}

const json = (status, data) =>
  Promise.resolve(new Response(data == null ? null : JSON.stringify(data), { status }))

export function installFakeApi(initial = []) {
  const db = initial.map((p) => ({ ...p }))
  let nextId = Math.max(0, ...db.map((p) => p.id)) + 1

  const fetchMock = vi.fn((url, { method = 'GET', body } = {}) => {
    const id = Number(url.match(/\/api\/patients\/(\d+)/)?.[1])
    const data = body ? JSON.parse(body) : null

    if (method === 'GET') return json(200, db)
    if (method === 'POST') {
      const errors = validate(data)
      if (Object.keys(errors).length) return json(400, { error: 'invalid patient data', fields: errors })
      const patient = { middle_name: '', address_line2: '', ...data, id: nextId++ }
      db.push(patient)
      return json(201, patient)
    }
    const index = db.findIndex((p) => p.id === id)
    if (index === -1) return json(404, { error: 'not found' })
    if (method === 'PUT') {
      const errors = validate(data)
      if (Object.keys(errors).length) return json(400, { error: 'invalid patient data', fields: errors })
      db[index] = { ...data, id }
      return json(200, db[index])
    }
    if (method === 'DELETE') {
      db.splice(index, 1)
      return json(204, null)
    }
    return json(405, { error: 'method not allowed' })
  })

  vi.stubGlobal('fetch', fetchMock)
  return { db, fetchMock, calls: (method) => fetchMock.mock.calls.filter(([, o]) => (o?.method ?? 'GET') === method) }
}
