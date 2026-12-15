import { devices, expect, test } from '@playwright/test'
import { dialog, fillPatientForm, patient, resetPatients, rowNames, rows } from './helpers.js'

// Real browser + real Vite frontend + real Flask API + real SQLite database.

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

const addButton = (page) => page.getByRole('main').getByRole('button', { name: 'Add patient' })
const submit = (page) => dialog(page).getByRole('button', { name: /^(Add patient|Save changes)$/ })

async function apiPatients(request) {
  return (await request.get('/api/patients')).json()
}

function tomorrow() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return d.toLocaleDateString('en-CA')
}

// Counts POST/PUT requests to the API, to prove the browser blocked a submit.
function countWrites(page) {
  const counter = { count: 0 }
  page.on('request', (req) => {
    if (req.url().includes('/api/patients') && ['POST', 'PUT'].includes(req.method())) {
      counter.count += 1
    }
  })
  return counter
}

test.describe('desktop', () => {
  test('shows the empty state when there are no patients', async ({ page, request }) => {
    await resetPatients(request)
    await page.goto('/')
    await expect(page.getByText('No patients yet. Add one to get started.')).toBeVisible()
    await expect(page.getByRole('table')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'All 0' })).toBeVisible()
  })

  test('adds a patient, which is saved and still there after a reload', async ({ page, request }) => {
    await resetPatients(request, [patient(1)])
    await page.goto('/')
    await addButton(page).click()
    await fillPatientForm(page, VALID)
    await submit(page).click()

    await expect(dialog(page)).toBeHidden()
    await expect(rows(page).first()).toContainText('Ada King Lovelace')
    await expect(rows(page).first()).toContainText('12 Analytical Way, Apt 3, Boston, MA 02130')

    await page.reload()
    await expect(rows(page).first()).toContainText('Ada King Lovelace')
    expect(await apiPatients(request)).toHaveLength(2)
  })

  test('saves with the optional middle name and unit left blank', async ({ page, request }) => {
    await resetPatients(request)
    await page.goto('/')
    await addButton(page).click()
    await fillPatientForm(page, { ...VALID, middle_name: '', address_line2: '' })
    await submit(page).click()

    await expect(rows(page)).toHaveCount(1)
    expect(await rowNames(page)).toEqual(['Ada Lovelace'])
    await expect(rows(page).first()).toContainText('12 Analytical Way, Boston, MA 02130')
  })

  test('the browser blocks an incomplete form and a future date of birth', async ({ page, request }) => {
    await resetPatients(request)
    await page.goto('/')
    const writes = countWrites(page)
    await addButton(page).click()

    await fillPatientForm(page, { first_name: 'Ada', last_name: 'Lovelace' })
    await submit(page).click()
    await expect(dialog(page)).toBeVisible()
    expect(await dialog(page).getByLabel('City').evaluate((el) => el.validity.valueMissing)).toBe(true)

    await fillPatientForm(page, { ...VALID, dob: tomorrow() })
    await submit(page).click()
    await expect(dialog(page)).toBeVisible()
    expect(
      await dialog(page).getByLabel('Date of birth').evaluate((el) => el.validity.rangeOverflow),
    ).toBe(true)

    expect(writes.count).toBe(0)
    expect(await apiPatients(request)).toHaveLength(0)
  })

  test('Cancel discards typed data, so reopening starts with an empty form', async ({ page, request }) => {
    await resetPatients(request)
    await page.goto('/')
    await addButton(page).click()
    await fillPatientForm(page, VALID)
    await dialog(page).getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog(page)).toBeHidden()

    await addButton(page).click()
    for (const label of ['First name', 'Last name', 'Street address', 'City', 'ZIP code']) {
      await expect(dialog(page).getByLabel(label, { exact: true })).toHaveValue('')
    }
    await expect(dialog(page).getByLabel('State')).toHaveValue('')
    expect(await apiPatients(request)).toHaveLength(0)
  })

  test('edits a patient, and does not save when a required field is cleared', async ({ page, request }) => {
    await resetPatients(request, [patient(1)])
    await page.goto('/')

    // Clicking anywhere on the row opens it.
    await rows(page).first().locator('td.address').click()
    await expect(dialog(page).getByRole('heading', { level: 2 })).toHaveText('Edit patient')
    await fillPatientForm(page, { city: 'Chicago', zip: '60614', status: 'churned' })
    await submit(page).click()
    await expect(dialog(page)).toBeHidden()
    await page.reload()
    await expect(rows(page).first()).toContainText('Chicago, IL 60614')
    await expect(rows(page).first()).toContainText('Churned')

    const writes = countWrites(page)
    await page.getByRole('button', { name: 'First1 Last1' }).click()
    await fillPatientForm(page, { last_name: '' })
    await submit(page).click()
    await expect(dialog(page)).toBeVisible()
    expect(writes.count).toBe(0)
    expect((await apiPatients(request))[0].last_name).toBe('Last1')
  })

  test('delete asks "are you sure" and only deletes when confirmed', async ({ page, request }) => {
    await resetPatients(request, [patient(1), patient(2)])
    await page.goto('/')
    await page.getByRole('button', { name: 'First1 Last1' }).click()

    page.once('dialog', (confirm) => confirm.dismiss())
    await dialog(page).getByRole('button', { name: 'Delete' }).click()
    await expect(dialog(page)).toBeVisible()
    expect(await apiPatients(request)).toHaveLength(2)

    page.once('dialog', (confirm) => {
      expect(confirm.type()).toBe('confirm')
      expect(confirm.message()).toContain('First1 Last1')
      confirm.accept()
    })
    await dialog(page).getByRole('button', { name: 'Delete' }).click()
    await expect(dialog(page)).toBeHidden()
    expect(await rowNames(page)).toEqual(['First2 Last2'])
    expect((await apiPatients(request)).map((p) => p.first_name)).toEqual(['First2'])
  })

  test('shows 10 patients per page, newest first, with Previous/Next', async ({ page, request }) => {
    await resetPatients(request, Array.from({ length: 23 }, (_, i) => patient(i + 1)))
    await page.goto('/')
    const next = page.getByRole('button', { name: 'Next' })
    const previous = page.getByRole('button', { name: 'Previous' })

    await expect(rows(page)).toHaveCount(10)
    expect((await rowNames(page))[0]).toBe('First23 Last23')
    await expect(page.getByText('1–10 of 23')).toBeVisible()
    await expect(previous).toBeDisabled()

    await next.click()
    await expect(page.getByText('11–20 of 23')).toBeVisible()
    expect((await rowNames(page))[0]).toBe('First13 Last13')

    await next.click()
    await expect(rows(page)).toHaveCount(3)
    await expect(next).toBeDisabled()

    await previous.click()
    await expect(page.getByText('Page 2 of 3')).toBeVisible()
  })

  test('search and status tabs filter the real data', async ({ page, request }) => {
    await resetPatients(request, [
      patient(1, { first_name: 'Maya', last_name: 'Okafor', status: 'inquiry', city: 'Austin', state: 'TX', zip: '78704' }),
      patient(2, { first_name: 'Noah', last_name: 'Whitaker', status: 'active', city: 'Columbus', state: 'OH', zip: '43215' }),
      patient(3, { first_name: 'Leah', last_name: 'Abernathy', status: 'active', city: 'Raleigh', state: 'NC', zip: '27601' }),
    ])
    await page.goto('/')
    const search = page.getByRole('searchbox', { name: 'Search patients' })

    await search.fill('RALEIGH')
    expect(await rowNames(page)).toEqual(['Leah Abernathy'])
    await search.fill('78704')
    expect(await rowNames(page)).toEqual(['Maya Okafor'])
    await search.fill('no-such-patient')
    await expect(page.getByText('No patients match your filters.')).toBeVisible()
    await search.fill('')
    await expect(rows(page)).toHaveCount(3)

    await expect(page.getByRole('button', { name: 'Active 2' })).toBeVisible()
    await page.getByRole('button', { name: 'Active 2' }).click()
    await expect(page.getByRole('button', { name: 'Active 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(await rowNames(page)).toEqual(['Leah Abernathy', 'Noah Whitaker'])
    await page.getByRole('button', { name: 'Churned 0' }).click()
    await expect(page.getByText('No patients match your filters.')).toBeVisible()
  })

  test('truncates long names and addresses with "…" and keeps rows the same height', async ({ page, request }) => {
    const longName = { first_name: 'Samuel', middle_name: 'Oluwaseun Bartholomew Alexander', last_name: 'Adeyemi-Montgomery' }
    const longAddress = { address_line1: '12345 Extraordinarily Long Boulevard Northwest', address_line2: 'Building C, Suite 1400', city: 'Salt Lake City', state: 'UT', zip: '84103' }
    // Long patient in the middle: the last row has no bottom border, so compare two bordered rows.
    await resetPatients(request, [patient(1), patient(2, { ...longName, ...longAddress }), patient(3)])
    await page.goto('/')

    const nameButton = page.getByRole('button', { name: /^Samuel Oluwaseun/ })
    await expect(nameButton).toHaveCSS('text-overflow', 'ellipsis')
    expect(await nameButton.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
    await expect(nameButton).toHaveAttribute('title', 'Samuel Oluwaseun Bartholomew Alexander Adeyemi-Montgomery')

    const address = rows(page).nth(1).locator('td.address .truncate')
    expect(await address.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)

    const [shortRow, longRow] = await Promise.all([rows(page).nth(0).boundingBox(), rows(page).nth(1).boundingBox()])
    expect(Math.round(longRow.height)).toBe(Math.round(shortRow.height))
  })

  test('the pencil icon only appears on the hovered row', async ({ page, request }) => {
    await resetPatients(request, [patient(1), patient(2)])
    await page.goto('/')
    const pencil = (i) => rows(page).nth(i).locator('.row-icon')

    await expect(pencil(0)).toHaveCSS('opacity', '0')
    await rows(page).nth(0).hover()
    await expect(pencil(0)).toHaveCSS('opacity', '1')
    await expect(pencil(1)).toHaveCSS('opacity', '0')
  })
})

// Phone size, touch screen, no hover. (defaultBrowserType is dropped because
// it can't change inside a file; Pixel 7 is Chromium anyway.)
// eslint-disable-next-line no-unused-vars
const { defaultBrowserType, ...pixel7 } = devices['Pixel 7']

test.describe('phone', () => {
  test.use(pixel7)

  test('rows become cards with no sideways scrolling, and the pencil is always shown', async ({ page, request }) => {
    await resetPatients(request, [patient(1), patient(2, { first_name: 'Samuel', middle_name: 'Oluwaseun Bartholomew', last_name: 'Adeyemi-Montgomery' })])
    await page.goto('/')

    await expect(rows(page)).toHaveCount(2)
    await expect(page.locator('table.patients thead')).not.toBeInViewport()
    await expect(rows(page).first()).toHaveCSS('display', 'grid')
    await expect(rows(page).first().locator('.row-icon')).toHaveCSS('opacity', '1')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })

  test('the form stacks into one column and still saves', async ({ page, request }) => {
    await resetPatients(request)
    await page.goto('/')
    await addButton(page).click()

    const first = await dialog(page).getByLabel('First name').boundingBox()
    const last = await dialog(page).getByLabel('Last name').boundingBox()
    expect(last.y).toBeGreaterThan(first.y) // stacked, not side by side

    await fillPatientForm(page, VALID)
    await submit(page).click()
    await expect(dialog(page)).toBeHidden()
    expect(await rowNames(page)).toEqual(['Ada King Lovelace'])
  })
})
