"""`flask seed`: load fictional sample patients into the database."""

import click
from flask.cli import with_appcontext

from .db import get_db
from .models import validate

# All names and addresses are made up.
PATIENTS = [
    {"first_name": "Maya", "middle_name": "Rose", "last_name": "Okafor", "dob": "2017-03-14", "status": "active", "address": "418 Juniper Ln, Austin, TX 78704"},
    {"first_name": "Elijah", "middle_name": "", "last_name": "Brennan", "dob": "2019-08-02", "status": "onboarding", "address": "92 Harbor View Dr, Portland, ME 04101"},
    {"first_name": "Sofia", "middle_name": "Isabel", "last_name": "Delgado", "dob": "2015-11-23", "status": "active", "address": "2750 Sycamore Ct, San Diego, CA 92104"},
    {"first_name": "Noah", "middle_name": "James", "last_name": "Whitaker", "dob": "2020-01-30", "status": "inquiry", "address": "15 Maple Hollow Rd, Columbus, OH 43215"},
    {"first_name": "Aiden", "middle_name": "", "last_name": "Nakamura", "dob": "2016-06-09", "status": "churned", "address": "803 Cedar Bluff Ave, Seattle, WA 98103"},
    {"first_name": "Leah", "middle_name": "Grace", "last_name": "Abernathy", "dob": "2018-12-17", "status": "active", "address": "61 Willow Creek Blvd, Raleigh, NC 27601"},
    {"first_name": "Mateo", "middle_name": "Luis", "last_name": "Fernandez", "dob": "2021-04-05", "status": "inquiry", "address": "3309 Pinecrest Way, Phoenix, AZ 85016"},
    {"first_name": "Chloe", "middle_name": "", "last_name": "Lindqvist", "dob": "2014-09-28", "status": "onboarding", "address": "227 Birchwood Ter, Minneapolis, MN 55408"},
    {"first_name": "Jonah", "middle_name": "Elliot", "last_name": "Marchetti", "dob": "2017-07-21", "status": "active", "address": "540 Lakeshore Pl, Chicago, IL 60614"},
    {"first_name": "Priya", "middle_name": "Anand", "last_name": "Raman", "dob": "2019-02-11", "status": "churned", "address": "1186 Magnolia St, Atlanta, GA 30308"},
]


@click.command("seed")
@click.option("--reset", is_flag=True, help="Delete existing patients first.")
@with_appcontext
def seed_command(reset):
    """Load fictional sample patients."""
    db = get_db()
    count = db.execute("SELECT COUNT(*) FROM patients").fetchone()[0]
    if count and not reset:
        raise click.ClickException(
            f"database already has {count} patients; use --reset to replace them"
        )
    if reset:
        db.execute("DELETE FROM patients")
        db.execute("DELETE FROM sqlite_sequence WHERE name = 'patients'")

    for patient in PATIENTS:
        data = validate(patient)
        columns = ", ".join(data)
        placeholders = ", ".join("?" for _ in data)
        db.execute(
            f"INSERT INTO patients ({columns}) VALUES ({placeholders})",
            tuple(data.values()),
        )
    db.commit()
    click.echo(f"Seeded {len(PATIENTS)} patients.")
