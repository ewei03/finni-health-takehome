import { expect } from '@playwright/test'

// Test data goes in and out through the real API, so every test starts from a
// known state without any test-only backdoor in the backend.

export function patient(n, overrides = {}) {
  return {
    first_name: `First${n}`,
    middle_name: '',
    last_name: `Last${n}`,
    dob: '2016-05-20',
    status: 'active',
    address_line1: `${n} Main St`,
    address_line2: '',
    city: 'Springfield',
    state: 'IL',
    zip: '62701',
    ...overrides,
  }
}

export async function resetPatients(request, patients = []) {
  const existing = await (await request.get('/api/patients')).json()
  for (const p of existing) {
    expect((await request.delete(`/api/patients/${p.id}`)).status()).toBe(204)
  }
  // Created in order, so the last one is the newest (shown first).
  for (const p of patients) {
    expect((await request.post('/api/patients', { data: p })).status()).toBe(201)
  }
}

export const rows = (page) => page.locator('table.patients tbody tr')
export const rowNames = (page) => page.locator('table.patients tbody .row-button').allTextContents()
export const dialog = (page) => page.getByRole('dialog')

export async function fillPatientForm(page, values) {
  const d = dialog(page)
  const labels = {
    first_name: 'First name',
    middle_name: 'Middle name (optional)',
    last_name: 'Last name',
    dob: 'Date of birth',
    address_line1: 'Street address',
    address_line2: 'Apt, suite, unit (optional)',
    city: 'City',
    zip: 'ZIP code',
  }
  for (const [field, label] of Object.entries(labels)) {
    if (values[field] != null) await d.getByLabel(label, { exact: true }).fill(values[field])
  }
  if (values.status) await d.getByLabel('Status').selectOption(values.status)
  if (values.state) await d.getByLabel('State').selectOption(values.state)
}
