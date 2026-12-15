"""`flask seed`: load fictional sample patients into the database."""

import click
from flask.cli import with_appcontext

from .db import get_db
from .models import validate

# All names and addresses are made up.
PATIENTS = [
    {"first_name": "Maya", "middle_name": "Rose", "last_name": "Okafor", "dob": "2017-03-14", "status": "active", "address_line1": "418 Juniper Ln", "address_line2": "Apt 2B", "city": "Austin", "state": "TX", "zip": "78704"},
    {"first_name": "Elijah", "middle_name": "", "last_name": "Brennan", "dob": "2019-08-02", "status": "onboarding", "address_line1": "92 Harbor View Dr", "address_line2": "", "city": "Portland", "state": "ME", "zip": "04101"},
    {"first_name": "Sofia", "middle_name": "Isabel", "last_name": "Delgado", "dob": "2015-11-23", "status": "active", "address_line1": "2750 Sycamore Ct", "address_line2": "", "city": "San Diego", "state": "CA", "zip": "92104"},
    {"first_name": "Noah", "middle_name": "James", "last_name": "Whitaker", "dob": "2020-01-30", "status": "inquiry", "address_line1": "15 Maple Hollow Rd", "address_line2": "", "city": "Columbus", "state": "OH", "zip": "43215"},
    {"first_name": "Aiden", "middle_name": "", "last_name": "Nakamura", "dob": "2016-06-09", "status": "churned", "address_line1": "803 Cedar Bluff Ave", "address_line2": "", "city": "Seattle", "state": "WA", "zip": "98103"},
    {"first_name": "Leah", "middle_name": "Grace", "last_name": "Abernathy", "dob": "2018-12-17", "status": "active", "address_line1": "61 Willow Creek Blvd", "address_line2": "", "city": "Raleigh", "state": "NC", "zip": "27601"},
    {"first_name": "Mateo", "middle_name": "Luis", "last_name": "Fernandez", "dob": "2021-04-05", "status": "inquiry", "address_line1": "3309 Pinecrest Way", "address_line2": "", "city": "Phoenix", "state": "AZ", "zip": "85016"},
    {"first_name": "Chloe", "middle_name": "", "last_name": "Lindqvist", "dob": "2014-09-28", "status": "onboarding", "address_line1": "227 Birchwood Ter", "address_line2": "Unit 305", "city": "Minneapolis", "state": "MN", "zip": "55408"},
    {"first_name": "Jonah", "middle_name": "Elliot", "last_name": "Marchetti", "dob": "2017-07-21", "status": "active", "address_line1": "540 Lakeshore Pl", "address_line2": "", "city": "Chicago", "state": "IL", "zip": "60614"},
    {"first_name": "Priya", "middle_name": "Anand", "last_name": "Raman", "dob": "2019-02-11", "status": "churned", "address_line1": "1186 Magnolia St", "address_line2": "", "city": "Atlanta", "state": "GA", "zip": "30308"},
    {"first_name": "Owen", "middle_name": "Thomas", "last_name": "Gallagher", "dob": "2018-05-19", "status": "active", "address_line1": "74 Orchard Hill Rd", "address_line2": "", "city": "Boston", "state": "MA", "zip": "02130"},
    {"first_name": "Amara", "middle_name": "", "last_name": "Osei", "dob": "2020-10-03", "status": "onboarding", "address_line1": "1912 Prairie Wind Dr", "address_line2": "", "city": "Denver", "state": "CO", "zip": "80211"},
    {"first_name": "Lucas", "middle_name": "Andrés", "last_name": "Moreno", "dob": "2016-02-27", "status": "active", "address_line1": "455 Riverbend Ct", "address_line2": "", "city": "San Antonio", "state": "TX", "zip": "78209"},
    {"first_name": "Hannah", "middle_name": "Claire", "last_name": "Vogel", "dob": "2019-11-08", "status": "inquiry", "address_line1": "38 Foxglove Ln", "address_line2": "", "city": "Madison", "state": "WI", "zip": "53703"},
    {"first_name": "Ethan", "middle_name": "", "last_name": "Kowalski", "dob": "2015-04-12", "status": "churned", "address_line1": "2604 Elmwood Ave", "address_line2": "", "city": "Buffalo", "state": "NY", "zip": "14222"},
    {"first_name": "Zara", "middle_name": "Noor", "last_name": "Siddiqui", "dob": "2021-07-25", "status": "inquiry", "address_line1": "817 Bayberry Way", "address_line2": "Apt 12", "city": "Tampa", "state": "FL", "zip": "33606"},
    {"first_name": "Caleb", "middle_name": "Wade", "last_name": "Thornton", "dob": "2017-09-14", "status": "active", "address_line1": "129 Ridgeline Dr", "address_line2": "", "city": "Nashville", "state": "TN", "zip": "37206"},
    {"first_name": "Isla", "middle_name": "Mae", "last_name": "Fitzgerald", "dob": "2018-01-06", "status": "onboarding", "address_line1": "560 Quarry Rd", "address_line2": "", "city": "Burlington", "state": "VT", "zip": "05401"},
    {"first_name": "Daniel", "middle_name": "", "last_name": "Cho", "dob": "2016-12-02", "status": "active", "address_line1": "3381 Garnet St", "address_line2": "", "city": "Oakland", "state": "CA", "zip": "94609"},
    {"first_name": "Nadia", "middle_name": "Elena", "last_name": "Petrova", "dob": "2020-03-30", "status": "inquiry", "address_line1": "246 Aspen Glen Ct", "address_line2": "", "city": "Salt Lake City", "state": "UT", "zip": "84103"},
    {"first_name": "Gabriel", "middle_name": "Jose", "last_name": "Santos", "dob": "2014-08-17", "status": "active", "address_line1": "905 Coral Reef Dr", "address_line2": "Suite 4", "city": "Miami", "state": "FL", "zip": "33133"},
    {"first_name": "Ruby", "middle_name": "", "last_name": "Hargrove", "dob": "2019-06-21", "status": "onboarding", "address_line1": "71 Thistle Ridge Rd", "address_line2": "", "city": "Boise", "state": "ID", "zip": "83702"},
    {"first_name": "Kai", "middle_name": "Alexander", "last_name": "Mahoe", "dob": "2017-11-29", "status": "active", "address_line1": "1440 Palm Grove Pl", "address_line2": "", "city": "Honolulu", "state": "HI", "zip": "96814"},
    {"first_name": "Eliza", "middle_name": "June", "last_name": "Whitfield", "dob": "2015-10-10", "status": "churned", "address_line1": "388 Cobblestone Way", "address_line2": "", "city": "Richmond", "state": "VA", "zip": "23220"},
    {"first_name": "Samuel", "middle_name": "Oluwaseun Bartholomew", "last_name": "Adeyemi-Montgomery", "dob": "2021-01-15", "status": "inquiry", "address_line1": "622 Sunflower Ave", "address_line2": "", "city": "Kansas City", "state": "MO", "zip": "64111"},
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
