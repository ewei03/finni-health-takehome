// Thin client for the Flask patients API (proxied to :5001 by Vite in dev).

export const STATUSES = ['inquiry', 'onboarding', 'active', 'churned']

export const STATUS_LABELS = {
  inquiry: 'Inquiry',
  onboarding: 'Onboarding',
  active: 'Active',
  churned: 'Churned',
}

export const EMPTY_PATIENT = {
  first_name: '',
  middle_name: '',
  last_name: '',
  dob: '',
  status: 'inquiry',
  address_line1: '',
  address_line2: '',
  city: '',
  state: '',
  zip: '',
}

export class ApiError extends Error {
  constructor(message, status, fields = {}) {
    super(message)
    this.status = status
    this.fields = fields // field name -> message, from a 400 response
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/patients${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiError(
      data?.error ?? `Request failed (${res.status})`,
      res.status,
      data?.fields,
    )
  }
  return data
}

export const listPatients = () => request('')
export const createPatient = (patient) =>
  request('', { method: 'POST', body: patient })
export const updatePatient = (id, patient) =>
  request(`/${id}`, { method: 'PUT', body: patient })
export const deletePatient = (id) => request(`/${id}`, { method: 'DELETE' })
