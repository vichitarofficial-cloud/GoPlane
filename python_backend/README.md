# GoPlane FMS · Python + MySQL backend

A standalone Flask + MySQL implementation of the same Flight Management System
that runs in this project (the live preview uses Next.js + PostgreSQL because
that is what the hosting sandbox provides). Both versions share the same
features, table layout and visual design.

## Features

**Passenger interface**
- Browse flights and the on-board menu
- Book tickets (Economy / Middle / Business) with automatic seat + PNR
- Select food to eat while booking, or change meals later from the ticket page
- Declare checked luggage – excess weight is charged per class allowance
- Find bookings by mobile number or PNR

**Admin login** (`admin` / `admin123`)
- Flight details management – add, edit, delay / cancel, delete
- Food menu management – add, edit, hide / show, delete
- Luggage management – allowances & fees per class, bag tagging and status tracking
- Bookings – check-in, cancel, delete

## Run it

```bash
# 1. Create the database and seed data
mysql -u root -p < schema.sql

# 2. Install dependencies
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# 3. Configure (optional – these are the defaults)
export MYSQL_HOST=localhost MYSQL_USER=root MYSQL_PASSWORD=yourpassword MYSQL_DB=goplane
export SECRET_KEY=change-me

# 4. Start
python app.py
# open http://127.0.0.1:5000
```

## Files

| Path | Purpose |
| --- | --- |
| `schema.sql` | MySQL tables + seed flights, menu and luggage rules |
| `app.py` | Flask application: routes, booking logic, admin auth |
| `templates/` | Plain HTML (Jinja) pages |
| `static/style.css` | Shared stylesheet matching the reference design |
| `/api/flights`, `/api/menu`, `/api/bookings/<pnr>` | JSON endpoints |
