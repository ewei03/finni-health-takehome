import pytest

from api import create_app


@pytest.fixture
def app(tmp_path):
    # A fresh SQLite file per test, so tests never touch instance/patients.sqlite.
    return create_app({"TESTING": True, "DATABASE": str(tmp_path / "test.sqlite")})


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def valid_patient():
    return {
        "first_name": "Maya",
        "middle_name": "Rose",
        "last_name": "Okafor",
        "dob": "2017-03-14",
        "status": "active",
        "address_line1": "418 Juniper Ln",
        "address_line2": "Apt 2B",
        "city": "Austin",
        "state": "TX",
        "zip": "78704",
    }
