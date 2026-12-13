"""REST endpoints for patients: /api/patients."""

from flask import Blueprint, abort, jsonify, request, url_for

from .db import get_db
from .models import Patient, ValidationError, validate

bp = Blueprint("patients", __name__, url_prefix="/api/patients")


@bp.errorhandler(ValidationError)
def invalid(error):
    return jsonify(error="invalid patient data", fields=error.errors), 400


def _get_or_404(patient_id):
    row = get_db().execute(
        "SELECT * FROM patients WHERE id = ?", (patient_id,)
    ).fetchone()
    if row is None:
        abort(404)
    return Patient.from_row(row)


@bp.get("")
def list_patients():
    rows = get_db().execute("SELECT * FROM patients ORDER BY id").fetchall()
    return jsonify([Patient.from_row(row).to_dict() for row in rows])


@bp.get("/<int:patient_id>")
def get_patient(patient_id):
    return jsonify(_get_or_404(patient_id).to_dict())


@bp.post("")
def create_patient():
    data = validate(request.get_json(silent=True))
    columns = ", ".join(data)
    placeholders = ", ".join("?" for _ in data)
    db = get_db()
    cursor = db.execute(
        f"INSERT INTO patients ({columns}) VALUES ({placeholders})",
        tuple(data.values()),
    )
    db.commit()
    patient = _get_or_404(cursor.lastrowid)
    location = url_for(".get_patient", patient_id=patient.id)
    return jsonify(patient.to_dict()), 201, {"Location": location}


@bp.route("/<int:patient_id>", methods=["PUT", "PATCH"])
def update_patient(patient_id):
    _get_or_404(patient_id)
    data = validate(request.get_json(silent=True), partial=request.method == "PATCH")
    if data:
        # Column names come from models.FIELDS, never from the client.
        assignments = ", ".join(f"{column} = ?" for column in data)
        db = get_db()
        db.execute(
            f"UPDATE patients SET {assignments} WHERE id = ?",
            (*data.values(), patient_id),
        )
        db.commit()
    return jsonify(_get_or_404(patient_id).to_dict())


@bp.delete("/<int:patient_id>")
def delete_patient(patient_id):
    _get_or_404(patient_id)
    db = get_db()
    db.execute("DELETE FROM patients WHERE id = ?", (patient_id,))
    db.commit()
    return "", 204
