"""Patient model and request validation."""

import re
from dataclasses import asdict, dataclass
from datetime import date

STATUSES = ("inquiry", "onboarding", "active", "churned")
FIELDS = (
    "first_name",
    "middle_name",
    "last_name",
    "dob",
    "status",
    "address_line1",
    "address_line2",
    "city",
    "state",
    "zip",
)
OPTIONAL = ("middle_name", "address_line2")
REQUIRED = tuple(f for f in FIELDS if f not in OPTIONAL)

# US addresses only (use frozenset for immutability)
US_STATES = frozenset(
    "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN "
    "MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA "
    "WV WI WY".split()
)
ZIP_RE = re.compile(r"[0-9]{5}(-[0-9]{4})?")


@dataclass
class Patient:
    id: int
    first_name: str
    middle_name: str
    last_name: str
    dob: str  # YYYY-MM-DD
    status: str
    address_line1: str
    address_line2: str
    city: str
    state: str  # two-letter USPS code
    zip: str  # 12345 or 12345-6789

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

    if "state" in data:
        data["state"] = data["state"].upper()
        if data["state"] not in US_STATES:
            errors["state"] = "must be a two-letter US state code"

    if "zip" in data and not ZIP_RE.fullmatch(data["zip"]):
        errors["zip"] = "must be a 5-digit ZIP or ZIP+4 (12345-6789)"

    if "dob" in data:
        try:
            if date.fromisoformat(data["dob"]) > date.today():
                errors["dob"] = "must not be in the future"
        except ValueError:
            errors["dob"] = "must be a date in YYYY-MM-DD format"

    if errors:
        raise ValidationError(errors)

    if not partial:
        for field in OPTIONAL:
            data.setdefault(field, "")
    return data
