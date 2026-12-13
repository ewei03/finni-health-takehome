"""Patient model and request validation."""

from dataclasses import asdict, dataclass
from datetime import date

STATUSES = ("inquiry", "onboarding", "active", "churned")
FIELDS = ("first_name", "middle_name", "last_name", "dob", "status", "address")
REQUIRED = ("first_name", "last_name", "dob", "status", "address") # middle name optional


@dataclass
class Patient:
    id: int
    first_name: str
    middle_name: str
    last_name: str
    dob: str  # YYYY-MM-DD
    status: str
    address: str

    @classmethod
    def from_row(cls, row):
        return cls(**{key: row[key] for key in row.keys()})

    def to_dict(self):
        return asdict(self)


class ValidationError(Exception):
    def __init__(self, errors):
        super().__init__("invalid patient data")
        self.errors = errors  # field name -> message


def validate(payload, partial=False):
    """Check a request body and return the cleaned patient fields.

    With partial=True (PATCH) only the fields present are checked; otherwise
    every required field must be there. Raises ValidationError.
    """
    if not isinstance(payload, dict):
        raise ValidationError({"_body": "expected a JSON object"})

    errors = {}
    for key in payload:
        if key == "id":
            errors[key] = "read-only"
        elif key not in FIELDS:
            errors[key] = "unknown field"

    data = {}
    for field in FIELDS:
        if field not in payload:
            if field in REQUIRED and not partial:
                errors[field] = "required"
            continue
        value = payload[field]
        if not isinstance(value, str):
            errors[field] = "must be a string"
            continue
        value = value.strip()
        if field in REQUIRED and not value:
            errors[field] = "must not be empty"
            continue
        data[field] = value

    if "status" in data and data["status"] not in STATUSES:
        errors["status"] = "must be one of: " + ", ".join(STATUSES)

    if "dob" in data:
        try:
            if date.fromisoformat(data["dob"]) > date.today():
                errors["dob"] = "must not be in the future"
        except ValueError:
            errors["dob"] = "must be a date in YYYY-MM-DD format"

    if errors:
        raise ValidationError(errors)

    if not partial:
        data.setdefault("middle_name", "")
    return data
