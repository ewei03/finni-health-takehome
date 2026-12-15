# Provider Portal

A small web app for providers to enter and view patient information: name, date of birth, status (Inquiry, Onboarding, Active, Churned) and address. All data is fictional.

- **Frontend:** React 19 + Vite, plain CSS (no component library)
- **Backend:** Flask 3, REST JSON API
- **Database:** SQLite, via Python's built-in `sqlite3`

## Running it

You need Python 3.9+ and Node 20.19+ (required by Vite 8). Run the backend and frontend in two terminals.

**Backend** (http://localhost:5001, not 5000, because macOS's AirPlay Receiver uses that port):

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
flask seed                      # loads 25 fictional patients
flask run
```

`.flaskenv` already sets `FLASK_APP`, so no extra configuration is needed. The database file is created at `backend/instance/patients.sqlite` on first start. `flask seed --reset` wipes it and reloads the sample patients.

**Frontend** (http://localhost:5173):

```bash
cd frontend
npm install
npm run dev
```

Vite proxies `/api` to the Flask server, so open http://localhost:5173.

## Features

- **Patient list** showing name, date of birth with age, status badge and address. Newest patients appear first, 10 per page.
- **Status tabs** (All, Inquiry, Onboarding, Active, Churned) with live counts. They filter the list.
- **Search** by name or any part of the address (street, city, state, ZIP).
- **Add, edit and delete** in a modal form. Click any row to edit. Delete asks "are you sure?" in the browser's confirm box.

## Tests

```bash
cd backend && pip install -r requirements-dev.txt && pytest     # 36 API tests
cd frontend && npm test                                          # 34 UI tests
cd frontend && npx playwright install chromium && npm run test:e2e   # 13 end-to-end tests
```

Test suite was designed by me, Claude helped write the cases.

- **Backend (pytest):** every endpoint against a temporary SQLite file. Covers required fields, optional-field defaults, future and malformed dates, state and ZIP rules, unknown and read-only fields, PUT and PATCH, delete, 404s, and that a rejected request saves nothing. Also covers the `seed` command.
- **Frontend (Vitest + React Testing Library):** the full app against an in-memory fake API, driven like a user would.
  - Empty, loading and error states.
  - Adding patients with short and long names and addresses, and with the optional fields left out.
  - Blocking an incomplete form, a bad ZIP or a future date of birth.
  - Cancel clearing the form.
  - Editing, including clearing a required field.
  - Delete confirmation, both confirming and cancelling.
  - Previous/Next.
  - Search by name, street, city, state and ZIP, including no matches.
  - Status tabs and their counts.

  Tests find elements by their accessible role and name, so they also check what screen readers get.
- **End-to-end (Playwright):** a real Chromium browser against the real frontend, Flask API and SQLite. Playwright starts its own servers on ports 5002 and 5174 with a throwaway database in the OS temp folder, so it doesn't touch your dev servers or data. Each test resets the data through the API. Covers:
  - Adding (and still being there after a reload), editing, and delete with the real confirm box.
  - The browser blocking incomplete forms and future birth dates.
  - Pagination, search and status tabs on real data.
  - Things jsdom can't check: the "…" actually appearing with equal row heights, the hover-only pencil, and the phone layout (cards, no sideways scrolling, a stacked form).

The three layers split the work. pytest checks every API rule quickly. Vitest checks UI logic in detail. Playwright checks that the real pieces work together in a real browser.

## API

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/patients` | List all patients |
| `GET` | `/api/patients/:id` | Get one patient |
| `POST` | `/api/patients` | Create (returns `201` and a `Location` header) |
| `PUT` | `/api/patients/:id` | Replace all fields |
| `PATCH` | `/api/patients/:id` | Update only the fields sent |
| `DELETE` | `/api/patients/:id` | Delete (returns `204`) |

A patient looks like this:

```json
{
  "id": 1,
  "first_name": "Maya",
  "middle_name": "Rose",
  "last_name": "Okafor",
  "dob": "2017-03-14",
  "status": "active",
  "address_line1": "418 Juniper Ln",
  "address_line2": "Apt 2B",
  "city": "Austin",
  "state": "TX",
  "zip": "78704"
}
```

Invalid input returns `400` with an error for each field, for example `{"error": "invalid patient data", "fields": {"zip": "must be a 5-digit ZIP or ZIP+4 (12345-6789)"}}`. The frontend shows each message next to its field.

All assumptions and decisions were made by me.

## Assumptions

- US patients only since we only serve US-based providers. Addresses use the USPS format: 50 states + DC, and 5-digit or ZIP+4 codes. Territories are out of scope (e.g. Puerto Rico & Guam).
- Middle name & second address line are optional.
- Single user (no login). A real version would need user auth but for the sake of simplicity, I did not implement it here.
- Date of birth can't be in the future.
- Statuses are fixed and the set of statuses won't change, enforced by a `CHECK` constraint in the database and by the API.

## Decisions

- Tech stack: **React** frontend + **Flask** backend + **SQLite + raw SQL** for data. **Playwright** for e2e testing. Relational data for ACID compliance, and can handle complex relationships if more features are to be added. REST API as well. SQL injection is prevented because column names in the SQL always come from a fixed server-side list, and values are always parameterised.
- Structured address instead of one text field - in healthcare, addresses feed claims and eligibility checks, which need street, city, state and ZIP as separate fields. Also easier to validate an address when it is structured.
- Always newest first (sorted by id basically), no column sorting, because search and the status tabs are strong enough filters.
- To edit a record, the rows are clickable; a pencil icon appears on hover (on mobile/touch devices it is always shown).
- Long names and addresses are truncated with "…" and a tooltip, so rows don't inadvertently vary in height.
- UI decisions: skeleton loading, WCAG AA compliant colour scheming, responsive design.

## Possible next steps

- Broader e2e coverage: more browsers (Firefox, Safari), screenshot comparison to catch visual regressions etc. I didn't wanna spend too long on the test suite so I kept it simple.
- User authentication and roles e.g. providers should only be able to see their own patients. I chose not to build a login system for simplicity but obviously in real life we'd want providers to be able to log in to the system.
- some way to make Protected Health Information completely confidential.
- Address verification and autocomplete, for example Google Places.
- Server-side pagination, search and sorting once the patient list grows. Client-side would be far too slow.
- Database migration if the app grows (SQLite was only for the scope of this assignment). Migrate to something like Postgres (backups, recovery etc.)
- Maybe a `created_at` timestamp which would allow reporting like "time from inquiry to active" if that is ever necessary.
- Component library may be needed if the app grows.
- Navigation sidebar + more detailed top bar if the web app were to include new features such as Appointments, Medical Records...

## Project structure

```
backend/
  api/
    __init__.py   app factory
    db.py         SQLite connection and schema
    models.py     Patient model and validation
    patients.py   /api/patients endpoints
    seed.py       `flask seed` command (fictional data)
frontend/
  src/
    App.jsx       page layout, data loading, filtering and pagination
    api.js        API client
    format.js     date, age, name and address formatting
    usStates.js   state list for the form
    components/   PatientTable, PatientDialog, StatusTabs, Pagination
```
