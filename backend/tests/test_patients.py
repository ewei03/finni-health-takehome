"""API tests for /api/patients: CRUD, validation and the seed command."""

from datetime import date, timedelta

import pytest


def create(client, payload):
    return client.post("/api/patients", json=payload)


# --- Listing and reading ----------------------------------------------------


def test_list_is_empty_on_a_new_database(client):
    response = client.get("/api/patients")
    assert response.status_code == 200
    assert response.get_json() == []


def test_get_unknown_patient_is_404(client):
    response = client.get("/api/patients/999")
    assert response.status_code == 404
    assert response.get_json() == {"error": "not found"}


# --- Create -----------------------------------------------------------------


def test_create_returns_the_patient_with_an_id_and_location(client, valid_patient):
    response = create(client, valid_patient)
    assert response.status_code == 201
    body = response.get_json()
    assert body["id"] == 1
    assert {k: body[k] for k in valid_patient} == valid_patient
    assert response.headers["Location"].endswith("/api/patients/1")


def test_optional_fields_can_be_omitted_and_default_to_empty(client, valid_patient):
    del valid_patient["middle_name"]
    del valid_patient["address_line2"]
    body = create(client, valid_patient).get_json()
    assert body["middle_name"] == ""
    assert body["address_line2"] == ""


def test_long_names_and_addresses_are_stored_in_full(client, valid_patient):
    valid_patient.update(
        first_name="Samuel",
        middle_name="Oluwaseun Bartholomew Alexander",
        last_name="Adeyemi-Montgomery-Fitzwilliam",
        address_line1="12345 Extraordinarily Long Boulevard Northwest",
        address_line2="Building C, Suite 1400, Attention Front Desk",
    )
    body = create(client, valid_patient).get_json()
    for field in ("middle_name", "last_name", "address_line1", "address_line2"):
        assert body[field] == valid_patient[field]


def test_whitespace_is_trimmed_and_state_is_uppercased(client, valid_patient):
    valid_patient.update(first_name="  Maya ", city=" Austin ", state="tx")
    body = create(client, valid_patient).get_json()
    assert body["first_name"] == "Maya"
    assert body["city"] == "Austin"
    assert body["state"] == "TX"


@pytest.mark.parametrize(
    "field",
    ["first_name", "last_name", "dob", "status", "address_line1", "city", "state", "zip"],
)
def test_each_required_field_is_required(client, valid_patient, field):
    del valid_patient[field]
    response = create(client, valid_patient)
    assert response.status_code == 400
    assert response.get_json()["fields"] == {field: "required"}


def test_blank_required_field_is_rejected(client, valid_patient):
    valid_patient["last_name"] = "   "
    response = create(client, valid_patient)
    assert response.status_code == 400
    assert response.get_json()["fields"] == {"last_name": "must not be empty"}


def test_future_date_of_birth_is_rejected(client, valid_patient):
    valid_patient["dob"] = (date.today() + timedelta(days=1)).isoformat()
    response = create(client, valid_patient)
    assert response.status_code == 400
    assert response.get_json()["fields"] == {"dob": "must not be in the future"}


def test_date_of_birth_today_is_allowed(client, valid_patient):
    valid_patient["dob"] = date.today().isoformat()
    assert create(client, valid_patient).status_code == 201


@pytest.mark.parametrize(
    "field, value, message",
    [
        ("dob", "14/03/2017", "must be a date in YYYY-MM-DD format"),
        ("status", "lead", "must be one of: inquiry, onboarding, active, churned"),
        ("state", "ZZ", "must be a two-letter US state code"),
        ("state", "Texas", "must be a two-letter US state code"),
        ("zip", "7870", "must be a 5-digit ZIP or ZIP+4 (12345-6789)"),
        ("zip", "78704-12", "must be a 5-digit ZIP or ZIP+4 (12345-6789)"),
        ("zip", "abcde", "must be a 5-digit ZIP or ZIP+4 (12345-6789)"),
        ("first_name", 42, "must be a string"),
    ],
)
def test_invalid_values_are_rejected(client, valid_patient, field, value, message):
    valid_patient[field] = value
    response = create(client, valid_patient)
    assert response.status_code == 400
    assert response.get_json()["fields"] == {field: message}


def test_zip_plus_four_is_accepted(client, valid_patient):
    valid_patient["zip"] = "78704-1234"
    assert create(client, valid_patient).get_json()["zip"] == "78704-1234"


def test_unknown_and_read_only_fields_are_rejected(client, valid_patient):
    response = create(client, {**valid_patient, "id": 7, "address": "old field"})
    assert response.status_code == 400
    assert response.get_json()["fields"] == {"id": "read-only", "address": "unknown field"}


def test_non_object_body_is_rejected(client):
    response = client.post("/api/patients", json=["not", "an", "object"])
    assert response.status_code == 400
    assert response.get_json()["fields"] == {"_body": "expected a JSON object"}


def test_rejected_create_saves_nothing(client, valid_patient):
    valid_patient["zip"] = "bad"
    create(client, valid_patient)
    assert client.get("/api/patients").get_json() == []


# --- Update -----------------------------------------------------------------


def test_put_replaces_the_patient(client, valid_patient):
    create(client, valid_patient)
    updated = {**valid_patient, "status": "churned", "city": "Dallas", "zip": "75201"}
    response = client.put("/api/patients/1", json=updated)
    assert response.status_code == 200
    assert response.get_json()["city"] == "Dallas"
    assert client.get("/api/patients/1").get_json()["status"] == "churned"


def test_patch_changes_only_the_fields_sent(client, valid_patient):
    create(client, valid_patient)
    body = client.patch("/api/patients/1", json={"status": "onboarding"}).get_json()
    assert body["status"] == "onboarding"
    assert body["first_name"] == "Maya"


def test_update_that_blanks_a_required_field_is_rejected_and_not_saved(client, valid_patient):
    create(client, valid_patient)
    response = client.put("/api/patients/1", json={**valid_patient, "first_name": ""})
    assert response.status_code == 400
    assert response.get_json()["fields"] == {"first_name": "must not be empty"}
    assert client.get("/api/patients/1").get_json()["first_name"] == "Maya"


def test_update_unknown_patient_is_404(client, valid_patient):
    assert client.put("/api/patients/999", json=valid_patient).status_code == 404


# --- Delete -----------------------------------------------------------------


def test_delete_removes_the_patient(client, valid_patient):
    create(client, valid_patient)
    response = client.delete("/api/patients/1")
    assert response.status_code == 204
    assert client.get("/api/patients/1").status_code == 404
    assert client.get("/api/patients").get_json() == []


def test_delete_unknown_patient_is_404(client):
    assert client.delete("/api/patients/999").status_code == 404


# --- Seed command -----------------------------------------------------------


def test_seed_loads_valid_patients_and_refuses_to_double_seed(app, client):
    runner = app.test_cli_runner()
    result = runner.invoke(args=["seed"])
    assert result.exit_code == 0
    seeded = len(client.get("/api/patients").get_json())
    assert seeded > 10  # enough for more than one page

    again = runner.invoke(args=["seed"])
    assert again.exit_code != 0
    assert "use --reset" in again.output

    reset = runner.invoke(args=["seed", "--reset"])
    assert reset.exit_code == 0
    patients = client.get("/api/patients").get_json()
    assert len(patients) == seeded
    assert patients[0]["id"] == 1  # ids restart after --reset
