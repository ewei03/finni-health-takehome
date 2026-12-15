import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App.jsx'
import { installFakeApi, makePatient } from './test/fakeApi.js'

// ---------------------------------------------------------------- helpers

async function renderApp(patients = []) {
  const api = installFakeApi(patients)
  const user = userEvent.setup()
  render(<App />)
  // Wait for the first load to finish (the skeleton is a role="status" region).
  await waitFor(() => expect(screen.queryByText('Loading patients…')).not.toBeInTheDocument())
  return { api, user }
}

function bodyRows() {
  const table = screen.queryByRole('table')
  return table ? within(table).getAllByRole('row').slice(1) : []
}

// Patient names in table order (each name is the row's button).
function rowNames() {
  return bodyRows().map((row) => within(row).getByRole('button').textContent)
}

function dialog() {
  return screen.getByRole('dialog')
}

async function openAddDialog(user) {
  await user.click(screen.getByRole('button', { name: 'Add patient' }))
  return dialog()
}

async function fillForm(user, values) {
  const d = dialog()
  const text = {
    first_name: 'First name',
    middle_name: 'Middle name (optional)',
    last_name: 'Last name',
    address_line1: 'Street address',
    address_line2: 'Apt, suite, unit (optional)',
    city: 'City',
    zip: 'ZIP code',
  }
  for (const [field, label] of Object.entries(text)) {
    if (values[field] == null) continue
    const input = within(d).getByLabelText(label)
    await user.clear(input)
    if (values[field]) await user.type(input, values[field])
  }
  if (values.dob != null) {
    // Typing into a date input is unreliable in jsdom; set the value directly.
    fireEvent.change(within(d).getByLabelText('Date of birth'), { target: { value: values.dob } })
  }
  if (values.status) await user.selectOptions(within(d).getByLabelText('Status'), values.status)
  if (values.state) await user.selectOptions(within(d).getByLabelText('State'), values.state)
}

const submitButton = () => within(dialog()).getByRole('button', { name: /^(Add patient|Save changes)$/ })

const VALID = {
  first_name: 'Ada',
  middle_name: 'King',
  last_name: 'Lovelace',
  dob: '2016-12-10',
  status: 'onboarding',
  address_line1: '12 Analytical Way',
  address_line2: 'Apt 3',
  city: 'Boston',
  state: 'MA',
  zip: '02130',
}

function tomorrow() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return d.toLocaleDateString('en-CA')
}

// ------------------------------------------------------------------ tests

describe('loading and empty states', () => {
  it('shows an empty message and no table when there are zero patients', async () => {
    await renderApp([])
    expect(screen.getByText('No patients yet. Add one to get started.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^All/ })).toHaveTextContent('0')
  })

  it('shows a skeleton while loading', async () => {
    installFakeApi([])
    render(<App />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading patients…')
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
  })

  it('shows an error with a working retry when the backend is unreachable', async () => {
    const { fetchMock } = installFakeApi([makePatient(1)])
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError('Failed to fetch')))
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByText(/Could not load patients/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('First1 Last1')).toBeInTheDocument()
  })
})

describe('adding a patient', () => {
  it('adds a patient with every field filled in and shows it first in the list', async () => {
    const { user, api } = await renderApp([makePatient(1)])
    await openAddDialog(user)
    await fillForm(user, VALID)
    await user.click(submitButton())

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(rowNames()[0]).toBe('Ada King Lovelace')
    const row = bodyRows()[0]
    expect(row).toHaveTextContent('12 Analytical Way, Apt 3, Boston, MA 02130')
    expect(row).toHaveTextContent('Onboarding')
    expect(api.db).toHaveLength(2)
  })

  it('accepts a short name and a short address', async () => {
    const { user } = await renderApp()
    await openAddDialog(user)
    await fillForm(user, {
      ...VALID,
      first_name: 'Al',
      middle_name: '',
      last_name: 'Li',
      address_line1: '1 A St',
      address_line2: '',
      city: 'Ely',
      state: 'NV',
      zip: '89301',
    })
    await user.click(submitButton())

    await waitFor(() => expect(rowNames()).toEqual(['Al Li']))
    expect(bodyRows()[0]).toHaveTextContent('1 A St, Ely, NV 89301')
  })

  it('keeps long names and addresses intact, with the full text in a tooltip', async () => {
    // jsdom has no layout, so the visual "…" can't be measured here; this checks
    // the truncation hooks: full text in the DOM, `truncate` class, title tooltip.
    const longName = {
      first_name: 'Samuel',
      middle_name: 'Oluwaseun Bartholomew Alexander',
      last_name: 'Adeyemi-Montgomery-Fitzwilliam',
    }
    const longAddress = {
      address_line1: '12345 Extraordinarily Long Boulevard Northwest',
      address_line2: 'Building C, Suite 1400',
      city: 'Salt Lake City',
    }
    const { user } = await renderApp()
    await openAddDialog(user)
    await fillForm(user, { ...VALID, ...longName, ...longAddress, state: 'UT', zip: '84103-1234' })
    await user.click(submitButton())

    const fullName = 'Samuel Oluwaseun Bartholomew Alexander Adeyemi-Montgomery-Fitzwilliam'
    const fullAddress =
      '12345 Extraordinarily Long Boulevard Northwest, Building C, Suite 1400, Salt Lake City, UT 84103-1234'
    const nameButton = await screen.findByRole('button', { name: fullName })
    expect(nameButton).toHaveClass('truncate')
    expect(nameButton).toHaveAttribute('title', fullName)
    const address = screen.getByTitle(fullAddress)
    expect(address).toHaveClass('truncate')
    expect(address).toHaveTextContent(fullAddress)
  })

  it('saves with the optional middle name and unit left out', async () => {
    const { user, api } = await renderApp()
    await openAddDialog(user)
    await fillForm(user, { ...VALID, middle_name: '', address_line2: '' })
    await user.click(submitButton())

    await waitFor(() => expect(rowNames()).toEqual(['Ada Lovelace']))
    expect(bodyRows()[0]).toHaveTextContent('12 Analytical Way, Boston, MA 02130')
    const [, { body }] = api.calls('POST')[0]
    expect(JSON.parse(body)).toMatchObject({ middle_name: '', address_line2: '' })
  })

  it('does not submit an incomplete form', async () => {
    const { user, api } = await renderApp()
    await openAddDialog(user)
    await fillForm(user, { first_name: 'Ada', last_name: 'Lovelace' }) // no DOB, address, state, ZIP
    await user.click(submitButton())

    expect(api.calls('POST')).toHaveLength(0)
    expect(dialog()).toBeInTheDocument()
    expect(within(dialog()).getByLabelText('City')).toBeInvalid()
    expect(api.db).toHaveLength(0)
  })

  it('does not submit a ZIP code in the wrong format', async () => {
    const { user, api } = await renderApp()
    await openAddDialog(user)
    await fillForm(user, { ...VALID, zip: '1234' })
    await user.click(submitButton())

    expect(api.calls('POST')).toHaveLength(0)
    expect(within(dialog()).getByLabelText('ZIP code')).toBeInvalid()
  })

  it('does not save a date of birth in the future', async () => {
    const { user, api } = await renderApp()
    await openAddDialog(user)
    await fillForm(user, { ...VALID, dob: tomorrow() })
    await user.click(submitButton())

    expect(api.calls('POST')).toHaveLength(0)
    expect(within(dialog()).getByLabelText('Date of birth')).toBeInvalid()
    expect(api.db).toHaveLength(0)
  })

  it('shows the API error next to the field if the server rejects the patient', async () => {
    const { user, api } = await renderApp()
    const { fetchMock } = api
    fetchMock.mockImplementationOnce(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({ error: 'invalid patient data', fields: { city: 'must not be empty' } }),
          { status: 400 },
        ),
      ),
    )
    await openAddDialog(user)
    await fillForm(user, VALID)
    await user.click(submitButton())

    const city = await within(dialog()).findByLabelText('City')
    await waitFor(() => expect(city).toHaveAttribute('aria-invalid', 'true'))
    expect(city).toHaveAccessibleDescription('must not be empty')
    expect(screen.getByRole('alert')).toHaveTextContent('invalid patient data')
  })
})

describe('cancelling', () => {
  it('discards typed data, so reopening Add patient starts with an empty form', async () => {
    const { user, api } = await renderApp()
    await openAddDialog(user)
    await fillForm(user, VALID)
    await user.click(within(dialog()).getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(api.calls('POST')).toHaveLength(0)

    const d = await openAddDialog(user)
    for (const label of ['First name', 'Middle name (optional)', 'Last name', 'Street address', 'City', 'ZIP code']) {
      expect(within(d).getByLabelText(label)).toHaveValue('')
    }
    expect(within(d).getByLabelText('Date of birth')).toHaveValue('')
    expect(within(d).getByLabelText('State')).toHaveValue('')
    expect(within(d).getByLabelText('Status')).toHaveValue('inquiry')
  })

  it('discards unsaved edits to an existing patient', async () => {
    const { user, api } = await renderApp([makePatient(1)])
    await user.click(screen.getByRole('button', { name: 'First1 Last1' }))
    await fillForm(user, { first_name: 'Changed' })
    await user.click(within(dialog()).getByRole('button', { name: 'Cancel' }))

    expect(api.calls('PUT')).toHaveLength(0)
    expect(rowNames()).toEqual(['First1 Last1'])
    await user.click(screen.getByRole('button', { name: 'First1 Last1' }))
    expect(within(dialog()).getByLabelText('First name')).toHaveValue('First1')
  })
})

describe('editing a patient', () => {
  it('opens the patient when the row is clicked and saves changes', async () => {
    const { user, api } = await renderApp([makePatient(1)])
    await user.click(bodyRows()[0].querySelector('td.address'))
    expect(within(dialog()).getByRole('heading', { level: 2 })).toHaveTextContent('Edit patient')
    expect(within(dialog()).getByLabelText('First name')).toHaveValue('First1')

    await fillForm(user, { last_name: 'Renamed', status: 'churned' })
    await user.click(submitButton())

    await waitFor(() => expect(rowNames()).toEqual(['First1 Renamed']))
    expect(bodyRows()[0]).toHaveTextContent('Churned')
    expect(api.db[0]).toMatchObject({ last_name: 'Renamed', status: 'churned' })
  })

  it('does not update when a required field is cleared', async () => {
    const { user, api } = await renderApp([makePatient(1)])
    await user.click(screen.getByRole('button', { name: 'First1 Last1' }))
    await fillForm(user, { last_name: '' })
    await user.click(submitButton())

    expect(api.calls('PUT')).toHaveLength(0)
    expect(within(dialog()).getByLabelText('Last name')).toBeInvalid()
    expect(api.db[0].last_name).toBe('Last1')
  })
})

describe('deleting a patient', () => {
  it('asks "are you sure" by name, then removes the patient', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { user, api } = await renderApp([makePatient(1), makePatient(2)])
    await user.click(screen.getByRole('button', { name: 'First1 Last1' }))
    await user.click(within(dialog()).getByRole('button', { name: 'Delete' }))

    expect(confirm).toHaveBeenCalledOnce()
    expect(confirm.mock.calls[0][0]).toMatch(/Are you sure you want to delete First1 Last1\b/)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(rowNames()).toEqual(['First2 Last2'])
    expect(api.db.map((p) => p.id)).toEqual([2])
  })

  it('keeps the patient when the confirmation is cancelled', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { user, api } = await renderApp([makePatient(1)])
    await user.click(screen.getByRole('button', { name: 'First1 Last1' }))
    await user.click(within(dialog()).getByRole('button', { name: 'Delete' }))

    expect(api.calls('DELETE')).toHaveLength(0)
    expect(dialog()).toBeInTheDocument() // still editing
    expect(api.db).toHaveLength(1)
  })

  it('moves back a page when the last patient on the final page is deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const patients = Array.from({ length: 11 }, (_, i) => makePatient(i + 1))
    const { user } = await renderApp(patients)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(rowNames()).toEqual(['First1 Last1'])

    await user.click(screen.getByRole('button', { name: 'First1 Last1' }))
    await user.click(within(dialog()).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(bodyRows()).toHaveLength(10))
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
  })
})

describe('pagination', () => {
  const patients = Array.from({ length: 25 }, (_, i) => makePatient(i + 1))

  it('shows 10 patients per page, newest first, with working Previous/Next', async () => {
    const { user } = await renderApp(patients)
    const next = screen.getByRole('button', { name: 'Next' })
    const previous = screen.getByRole('button', { name: 'Previous' })

    expect(bodyRows()).toHaveLength(10)
    expect(rowNames()[0]).toBe('First25 Last25')
    expect(screen.getByText('1–10 of 25')).toBeInTheDocument()
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
    expect(previous).toBeDisabled()

    await user.click(next)
    expect(screen.getByText('11–20 of 25')).toBeInTheDocument()
    expect(rowNames()[0]).toBe('First15 Last15')

    await user.click(next)
    expect(screen.getByText('21–25 of 25')).toBeInTheDocument()
    expect(bodyRows()).toHaveLength(5)
    expect(next).toBeDisabled()

    await user.click(previous)
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument()
  })

  it('hides the controls when everything fits on one page', async () => {
    await renderApp(patients.slice(0, 10))
    expect(bodyRows()).toHaveLength(10)
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
  })

  it('jumps to page 1 to show a newly added patient', async () => {
    const { user } = await renderApp(patients)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await openAddDialog(user)
    await fillForm(user, VALID)
    await user.click(submitButton())

    await waitFor(() => expect(rowNames()[0]).toBe('Ada King Lovelace'))
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
  })
})

describe('search', () => {
  const patients = [
    makePatient(1, { first_name: 'Maya', last_name: 'Okafor', city: 'Austin', state: 'TX', zip: '78704' }),
    makePatient(2, { first_name: 'Noah', last_name: 'Whitaker', city: 'Columbus', state: 'OH', zip: '43215' }),
    makePatient(3, { first_name: 'Leah', last_name: 'Abernathy', city: 'Raleigh', state: 'NC', zip: '27601' }),
  ]
  const search = () => screen.getByRole('searchbox', { name: 'Search patients' })

  it('matches names case-insensitively', async () => {
    const { user } = await renderApp(patients)
    await user.type(search(), 'mAyA')
    expect(rowNames()).toEqual(['Maya Okafor'])
    expect(screen.getByText('Showing 1 of 3')).toBeInTheDocument()
  })

  it.each([
    ['street', '2 Main'],
    ['city', 'raleigh'],
    ['state', 'OH'],
    ['ZIP', '78704'],
  ])('matches by %s', async (_, query) => {
    const expected = { '2 Main': 'Noah Whitaker', raleigh: 'Leah Abernathy', OH: 'Noah Whitaker', 78704: 'Maya Okafor' }
    const { user } = await renderApp(patients)
    await user.type(search(), query)
    expect(rowNames()).toEqual([expected[query]])
  })

  it('shows a message when nothing matches, and recovers when cleared', async () => {
    const { user } = await renderApp(patients)
    await user.type(search(), 'zzz-no-such-patient')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByText('No patients match your filters.')).toBeInTheDocument()

    await user.clear(search())
    expect(bodyRows()).toHaveLength(3)
  })

  it('ignores leading and trailing spaces', async () => {
    const { user } = await renderApp(patients)
    await user.type(search(), '   okafor   ')
    expect(rowNames()).toEqual(['Maya Okafor'])
  })

  it('returns to page 1 when the search changes', async () => {
    const many = Array.from({ length: 25 }, (_, i) => makePatient(i + 1))
    const { user } = await renderApp(many)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.type(search(), 'Last')
    expect(screen.getByText('1–10 of 25')).toBeInTheDocument()
  })
})

describe('status tabs', () => {
  const patients = [
    makePatient(1, { status: 'inquiry' }),
    makePatient(2, { status: 'inquiry' }),
    makePatient(3, { status: 'onboarding' }),
    makePatient(4, { status: 'active' }),
    makePatient(5, { status: 'active' }),
    makePatient(6, { status: 'active' }),
  ]
  const tab = (label) => screen.getByRole('button', { name: new RegExp(`^${label} \\d+$`) })

  it('shows a count for each status', async () => {
    await renderApp(patients)
    expect(tab('All')).toHaveTextContent('6')
    expect(tab('Inquiry')).toHaveTextContent('2')
    expect(tab('Onboarding')).toHaveTextContent('1')
    expect(tab('Active')).toHaveTextContent('3')
    expect(tab('Churned')).toHaveTextContent('0')
    expect(tab('All')).toHaveAttribute('aria-pressed', 'true')
  })

  it('filters the table to the selected status', async () => {
    const { user } = await renderApp(patients)
    await user.click(tab('Active'))

    expect(tab('Active')).toHaveAttribute('aria-pressed', 'true')
    expect(tab('All')).toHaveAttribute('aria-pressed', 'false')
    expect(rowNames()).toEqual(['First6 Last6', 'First5 Last5', 'First4 Last4'])
    for (const row of bodyRows()) expect(row).toHaveTextContent('Active')

    await user.click(tab('All'))
    expect(bodyRows()).toHaveLength(6)
  })

  it('shows the no-match message for a status with no patients', async () => {
    const { user } = await renderApp(patients)
    await user.click(tab('Churned'))
    expect(screen.getByText('No patients match your filters.')).toBeInTheDocument()
  })

  it('combines with search', async () => {
    const { user } = await renderApp(patients)
    await user.click(tab('Inquiry'))
    await user.type(screen.getByRole('searchbox'), 'First2')
    expect(rowNames()).toEqual(['First2 Last2'])
  })

  it('updates the counts after a status change', async () => {
    const { user } = await renderApp(patients)
    await user.click(screen.getByRole('button', { name: 'First1 Last1' }))
    await fillForm(user, { status: 'churned' })
    await user.click(submitButton())

    await waitFor(() => expect(tab('Churned')).toHaveTextContent('1'))
    expect(tab('Inquiry')).toHaveTextContent('1')
  })
})
