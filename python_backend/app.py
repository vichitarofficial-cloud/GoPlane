"""
GoPlane FMS – Flask + MySQL backend.

    mysql -u root -p < schema.sql
    pip install -r requirements.txt
    python app.py
"""
import os
import random
import string
from functools import wraps

import mysql.connector
from flask import (
    Flask,
    abort,
    flash,
    g,
    jsonify,
    redirect,
    render_template,
    request,
    session,
    url_for,
)
from werkzeug.security import check_password_hash, generate_password_hash

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "goplane-dev-secret-change-me")

DB_CONFIG = {
    "host": os.environ.get("MYSQL_HOST", "localhost"),
    "user": os.environ.get("MYSQL_USER", "root"),
    "password": os.environ.get("MYSQL_PASSWORD", ""),
    "database": os.environ.get("MYSQL_DB", "goplane"),
}

TRAVEL_CLASSES = ["economy", "middle", "business"]
CLASS_LABEL = {"economy": "Economy", "middle": "Middle", "business": "Business"}
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
FLIGHT_STATUSES = ["scheduled", "delayed", "cancelled"]
BOOKING_STATUSES = ["confirmed", "checked_in", "cancelled"]
LUGGAGE_STATUSES = ["checked_in", "loaded", "delivered", "lost"]
FOOD_CATEGORIES = ["veg", "non-veg", "beverage", "dessert"]
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


# --------------------------------------------------------------------------
# Database helpers
# --------------------------------------------------------------------------
def get_db():
    if "db" not in g:
        g.db = mysql.connector.connect(**DB_CONFIG)
    return g.db


@app.teardown_appcontext
def close_db(_exc):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def query(sql, params=(), one=False):
    cur = get_db().cursor(dictionary=True)
    cur.execute(sql, params)
    rows = cur.fetchall()
    cur.close()
    return (rows[0] if rows else None) if one else rows


def execute(sql, params=()):
    db = get_db()
    cur = db.cursor()
    cur.execute(sql, params)
    db.commit()
    last_id = cur.lastrowid
    cur.close()
    return last_id


def ensure_admin():
    """Creates the default admin (admin / admin123) if no admin exists."""
    with app.app_context():
        if not query("SELECT id FROM admins LIMIT 1", one=True):
            execute(
                "INSERT INTO admins (username, password_hash, display_name) VALUES (%s, %s, %s)",
                ("admin", generate_password_hash("admin123"), "GoPlane Administrator"),
            )


# --------------------------------------------------------------------------
# Utilities
# --------------------------------------------------------------------------
def rupees(amount):
    """Indian digit grouping: 1234567 -> ₹12,34,567"""
    s = str(int(amount or 0))
    if len(s) <= 3:
        return "₹" + s
    head, tail = s[:-3], s[-3:]
    parts = []
    while len(head) > 2:
        parts.insert(0, head[-2:])
        head = head[:-2]
    if head:
        parts.insert(0, head)
    return "₹" + ",".join(parts) + "," + tail


def title_case(value):
    return " ".join(w.capitalize() for w in str(value).split("_"))


app.jinja_env.filters["rupees"] = rupees
app.jinja_env.filters["title_case"] = title_case
app.jinja_env.globals.update(
    CLASS_LABEL=CLASS_LABEL,
    TRAVEL_CLASSES=TRAVEL_CLASSES,
    DAYS=DAYS,
    FLIGHT_STATUSES=FLIGHT_STATUSES,
    BOOKING_STATUSES=BOOKING_STATUSES,
    LUGGAGE_STATUSES=LUGGAGE_STATUSES,
    FOOD_CATEGORIES=FOOD_CATEGORIES,
)


def random_code(n):
    return "".join(random.choice(ALPHABET) for _ in range(n))


def fare_for(flight, travel_class):
    return flight[f"{travel_class}_fare"]


def assign_seat(travel_class, already_booked):
    base = {"business": 1, "middle": 4, "economy": 9}[travel_class]
    return f"{base + already_booked // 6}{'ABCDEF'[already_booked % 6]}"


def luggage_rule(travel_class):
    return query("SELECT * FROM luggage_rules WHERE travel_class=%s", (travel_class,), one=True) or {
        "cabin_kg": 7,
        "checked_kg": 15,
        "extra_fee_per_kg": 500,
    }


def read_meals(form):
    """Reads meal_<id>=qty fields and returns [(food_item, qty), ...] for available items."""
    lines = []
    for key, value in form.items():
        if key.startswith("meal_"):
            try:
                item_id, qty = int(key[5:]), max(0, min(5, int(value or 0)))
            except ValueError:
                continue
            if qty > 0:
                item = query("SELECT * FROM food_items WHERE id=%s AND available=1", (item_id,), one=True)
                if item:
                    lines.append((item, qty))
    return lines


def recompute_totals(booking_id):
    booking = query("SELECT * FROM bookings WHERE id=%s", (booking_id,), one=True)
    if not booking:
        return
    kg = query("SELECT COALESCE(SUM(weight_kg),0) AS kg FROM luggage_items WHERE booking_id=%s", (booking_id,), one=True)["kg"]
    rule = luggage_rule(booking["travel_class"])
    luggage_fee = max(0, int(kg) - rule["checked_kg"]) * rule["extra_fee_per_kg"]
    meal_total = query(
        "SELECT COALESCE(SUM(quantity*unit_price),0) AS t FROM booking_meals WHERE booking_id=%s", (booking_id,), one=True
    )["t"]
    execute(
        "UPDATE bookings SET luggage_fee=%s, meal_total=%s, total_amount=%s WHERE id=%s",
        (luggage_fee, meal_total, booking["fare"] + int(meal_total) + luggage_fee, booking_id),
    )


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if not session.get("admin_id"):
            return redirect(url_for("admin_login", next=request.path))
        return view(*args, **kwargs)

    return wrapped


# --------------------------------------------------------------------------
# Passenger pages
# --------------------------------------------------------------------------
@app.route("/")
def index():
    flights = query("SELECT * FROM flights WHERE status<>'cancelled' ORDER BY id LIMIT 3")
    menu = query("SELECT * FROM food_items WHERE available=1 ORDER BY id LIMIT 3")
    return render_template("index.html", flights=flights, menu=menu)


@app.route("/flights")
def flights_page():
    return render_template("index.html", flights=query("SELECT * FROM flights ORDER BY id"), menu=[], only_flights=True)


@app.route("/menu")
def menu_page():
    return render_template(
        "index.html", flights=[], menu=query("SELECT * FROM food_items WHERE available=1 ORDER BY category, id"), only_menu=True
    )


@app.route("/book/<int:flight_id>", methods=["GET", "POST"])
def book(flight_id):
    flight = query("SELECT * FROM flights WHERE id=%s", (flight_id,), one=True)
    if not flight:
        abort(404)
    menu = query("SELECT * FROM food_items WHERE available=1 ORDER BY category, id")
    rules = {r["travel_class"]: r for r in query("SELECT * FROM luggage_rules")}
    error = None

    if request.method == "POST":
        name = request.form.get("passengerName", "").strip()
        mobile = "".join(ch for ch in request.form.get("mobile", "") if ch.isdigit())
        travel_class = request.form.get("travelClass", "economy")
        try:
            checked_kg = max(0, int(request.form.get("checkedKg") or 0))
        except ValueError:
            checked_kg = 0

        booked = query(
            "SELECT COUNT(*) AS c FROM bookings WHERE flight_id=%s AND status<>'cancelled'", (flight_id,), one=True
        )["c"]
        if len(name) < 2:
            error = "Please enter the passenger's full name."
        elif len(mobile) != 10:
            error = "Please enter a valid 10-digit mobile number."
        elif travel_class not in TRAVEL_CLASSES:
            error = "Please choose a travel class."
        elif flight["status"] == "cancelled":
            error = "This flight has been cancelled."
        elif booked >= flight["seats_total"]:
            error = "Sorry, this flight is sold out."
        elif checked_kg > 60:
            error = "Checked luggage cannot exceed 60 kg."

        if not error:
            in_class = query(
                "SELECT COUNT(*) AS c FROM bookings WHERE flight_id=%s AND travel_class=%s AND status<>'cancelled'",
                (flight_id, travel_class),
                one=True,
            )["c"]
            meals = read_meals(request.form)
            meal_total = sum(item["price"] * qty for item, qty in meals)
            rule = luggage_rule(travel_class)
            luggage_fee = max(0, checked_kg - rule["checked_kg"]) * rule["extra_fee_per_kg"]
            fare = fare_for(flight, travel_class)
            pnr = "GP" + random_code(6)
            booking_id = execute(
                """INSERT INTO bookings (pnr, flight_id, passenger_name, mobile, travel_class, seat_number,
                   fare, luggage_fee, meal_total, total_amount) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (pnr, flight_id, name, mobile, travel_class, assign_seat(travel_class, in_class),
                 fare, luggage_fee, meal_total, fare + meal_total + luggage_fee),
            )
            for item, qty in meals:
                execute(
                    "INSERT INTO booking_meals (booking_id, food_item_id, quantity, unit_price) VALUES (%s,%s,%s,%s)",
                    (booking_id, item["id"], qty, item["price"]),
                )
            if checked_kg > 0:
                execute(
                    "INSERT INTO luggage_items (booking_id, tag_number, weight_kg, note) VALUES (%s,%s,%s,%s)",
                    (booking_id, "BAG" + random_code(7), checked_kg, "Declared at booking"),
                )
            flash("Your seat is booked! Save your PNR to find this ticket later.", "ok")
            return redirect(url_for("ticket", pnr=pnr))

    return render_template("book.html", flight=flight, menu=menu, rules=rules, error=error, form=request.form)


def load_booking(pnr):
    booking = query(
        """SELECT b.*, f.code, f.origin, f.destination, f.day_of_week, f.departure_time, f.arrival_time, f.aircraft
           FROM bookings b JOIN flights f ON f.id=b.flight_id WHERE b.pnr=%s""",
        (pnr.upper(),),
        one=True,
    )
    if not booking:
        abort(404)
    return booking


@app.route("/bookings/<pnr>")
def ticket(pnr):
    booking = load_booking(pnr)
    meals = query(
        "SELECT bm.*, fi.name FROM booking_meals bm JOIN food_items fi ON fi.id=bm.food_item_id WHERE bm.booking_id=%s",
        (booking["id"],),
    )
    bags = query("SELECT * FROM luggage_items WHERE booking_id=%s ORDER BY id", (booking["id"],))
    menu = query("SELECT * FROM food_items WHERE available=1 ORDER BY category, id")
    current = {m["food_item_id"]: m["quantity"] for m in meals}
    return render_template(
        "ticket.html", b=booking, meals=meals, bags=bags, menu=menu, current=current, rule=luggage_rule(booking["travel_class"])
    )


@app.route("/bookings/<pnr>/meals", methods=["POST"])
def update_meals(pnr):
    booking = load_booking(pnr)
    if booking["status"] != "cancelled":
        execute("DELETE FROM booking_meals WHERE booking_id=%s", (booking["id"],))
        for item, qty in read_meals(request.form):
            execute(
                "INSERT INTO booking_meals (booking_id, food_item_id, quantity, unit_price) VALUES (%s,%s,%s,%s)",
                (booking["id"], item["id"], qty, item["price"]),
            )
        recompute_totals(booking["id"])
        flash("Your meal selection has been updated.", "ok")
    return redirect(url_for("ticket", pnr=pnr))


@app.route("/bookings/<pnr>/luggage", methods=["POST"])
def add_luggage(pnr):
    booking = load_booking(pnr)
    try:
        weight = int(request.form.get("weightKg") or 0)
    except ValueError:
        weight = 0
    if booking["status"] == "cancelled" or not 1 <= weight <= 40:
        flash("Bag weight must be between 1 and 40 kg.", "err")
    else:
        execute(
            "INSERT INTO luggage_items (booking_id, tag_number, weight_kg, note) VALUES (%s,%s,%s,%s)",
            (booking["id"], "BAG" + random_code(7), weight, "Added by passenger"),
        )
        recompute_totals(booking["id"])
        flash("Your bag has been added to this booking.", "ok")
    return redirect(url_for("ticket", pnr=pnr))


@app.route("/bookings/<pnr>/cancel", methods=["POST"])
def cancel_booking(pnr):
    booking = load_booking(pnr)
    execute("UPDATE bookings SET status='cancelled' WHERE id=%s", (booking["id"],))
    flash("This booking has been cancelled.", "err")
    return redirect(url_for("ticket", pnr=pnr))


@app.route("/my-bookings")
def my_bookings():
    q = request.args.get("q", "").strip()
    digits = "".join(ch for ch in q if ch.isdigit())
    results = []
    if q:
        results = query(
            """SELECT b.*, f.code, f.origin, f.destination, f.day_of_week, f.departure_time
               FROM bookings b JOIN flights f ON f.id=b.flight_id
               WHERE b.pnr=%s OR b.mobile=%s ORDER BY b.created_at DESC""",
            (q.upper(), digits or "-"),
        )
    return render_template("my_bookings.html", q=q, results=results)


# --------------------------------------------------------------------------
# JSON API
# --------------------------------------------------------------------------
@app.route("/api/flights")
def api_flights():
    return jsonify(query("SELECT * FROM flights ORDER BY id"))


@app.route("/api/menu")
def api_menu():
    return jsonify(query("SELECT * FROM food_items WHERE available=1 ORDER BY id"))


@app.route("/api/bookings/<pnr>")
def api_booking(pnr):
    booking = load_booking(pnr)
    booking["meals"] = query(
        "SELECT fi.name, bm.quantity, bm.unit_price FROM booking_meals bm JOIN food_items fi ON fi.id=bm.food_item_id WHERE bm.booking_id=%s",
        (booking["id"],),
    )
    booking["luggage"] = query("SELECT tag_number, weight_kg, status FROM luggage_items WHERE booking_id=%s", (booking["id"],))
    return jsonify(booking)


# --------------------------------------------------------------------------
# Admin
# --------------------------------------------------------------------------
@app.route("/admin/login", methods=["GET", "POST"])
def admin_login():
    error = None
    if request.method == "POST":
        admin = query("SELECT * FROM admins WHERE username=%s", (request.form.get("username", "").strip().lower(),), one=True)
        if admin and check_password_hash(admin["password_hash"], request.form.get("password", "")):
            session["admin_id"] = admin["id"]
            session["admin_name"] = admin["display_name"]
            return redirect(request.form.get("next") or url_for("admin"))
        error = "Incorrect username or password."
    return render_template("admin_login.html", error=error)


@app.route("/admin/logout", methods=["POST"])
def admin_logout():
    session.clear()
    return redirect(url_for("admin_login"))


@app.route("/admin")
@login_required
def admin():
    flights = query(
        """SELECT f.*, (SELECT COUNT(*) FROM bookings b WHERE b.flight_id=f.id AND b.status<>'cancelled') AS booked
           FROM flights f ORDER BY f.id"""
    )
    menu = query(
        """SELECT fi.*, (SELECT COALESCE(SUM(quantity),0) FROM booking_meals bm WHERE bm.food_item_id=fi.id) AS ordered
           FROM food_items fi ORDER BY fi.category, fi.id"""
    )
    rules = {r["travel_class"]: r for r in query("SELECT * FROM luggage_rules")}
    bags = query(
        """SELECT li.*, b.pnr, b.passenger_name, b.travel_class, f.code, f.origin, f.destination
           FROM luggage_items li JOIN bookings b ON b.id=li.booking_id JOIN flights f ON f.id=b.flight_id
           ORDER BY li.created_at DESC"""
    )
    bookings = query(
        """SELECT b.*, f.code, f.origin, f.destination, f.day_of_week, f.departure_time,
           (SELECT GROUP_CONCAT(CONCAT(bm.quantity,'x ',fi.name) SEPARATOR ', ')
              FROM booking_meals bm JOIN food_items fi ON fi.id=bm.food_item_id WHERE bm.booking_id=b.id) AS meals
           FROM bookings b JOIN flights f ON f.id=b.flight_id ORDER BY b.created_at DESC"""
    )
    stats = {
        "flights": len(flights),
        "bookings": sum(1 for b in bookings if b["status"] != "cancelled"),
        "revenue": sum(b["total_amount"] for b in bookings if b["status"] != "cancelled"),
        "bags": len(bags),
    }
    edit_flight = next((f for f in flights if str(f["id"]) == request.args.get("edit_flight")), None)
    edit_food = next((m for m in menu if str(m["id"]) == request.args.get("edit_food")), None)
    return render_template(
        "admin.html",
        flights=flights, menu=menu, rules=rules, bags=bags, bookings=bookings, stats=stats,
        edit_flight=edit_flight, edit_food=edit_food, section=request.args.get("section", "flights"),
    )


def flight_values(form):
    f = form
    values = (
        f.get("code", "").strip().upper(), f.get("origin", "").strip(), f.get("destination", "").strip(),
        f.get("dayOfWeek", "Monday"), f.get("departureTime", ""), f.get("arrivalTime", ""),
        f.get("aircraft", "").strip() or "Airbus A320", int(f.get("seatsTotal") or 180),
        int(f.get("economyFare") or 0), int(f.get("middleFare") or 0), int(f.get("businessFare") or 0),
        f.get("status", "scheduled"),
    )
    if not values[0] or not values[1] or not values[2]:
        raise ValueError("Code, origin and destination are required.")
    if values[3] not in DAYS or values[11] not in FLIGHT_STATUSES:
        raise ValueError("Invalid day or status.")
    if min(values[8], values[9], values[10]) <= 0:
        raise ValueError("All fares must be positive.")
    return values


@app.route("/admin/flights", methods=["POST"])
@login_required
def admin_create_flight():
    try:
        execute(
            """INSERT INTO flights (code, origin, destination, day_of_week, departure_time, arrival_time, aircraft,
               seats_total, economy_fare, middle_fare, business_fare, status) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
            flight_values(request.form),
        )
        flash("Flight added.", "ok")
    except (ValueError, mysql.connector.Error) as exc:
        flash(f"Could not save flight: {exc}", "err")
    return redirect(url_for("admin", section="flights"))


@app.route("/admin/flights/<int:flight_id>/update", methods=["POST"])
@login_required
def admin_update_flight(flight_id):
    try:
        execute(
            """UPDATE flights SET code=%s, origin=%s, destination=%s, day_of_week=%s, departure_time=%s, arrival_time=%s,
               aircraft=%s, seats_total=%s, economy_fare=%s, middle_fare=%s, business_fare=%s, status=%s WHERE id=%s""",
            flight_values(request.form) + (flight_id,),
        )
        flash("Flight updated.", "ok")
    except (ValueError, mysql.connector.Error) as exc:
        flash(f"Could not save flight: {exc}", "err")
    return redirect(url_for("admin", section="flights"))


@app.route("/admin/flights/<int:flight_id>/status", methods=["POST"])
@login_required
def admin_flight_status(flight_id):
    status = request.form.get("status")
    if status in FLIGHT_STATUSES:
        execute("UPDATE flights SET status=%s WHERE id=%s", (status, flight_id))
    return redirect(url_for("admin", section="flights"))


@app.route("/admin/flights/<int:flight_id>/delete", methods=["POST"])
@login_required
def admin_delete_flight(flight_id):
    execute("DELETE FROM flights WHERE id=%s", (flight_id,))
    flash("Flight removed.", "ok")
    return redirect(url_for("admin", section="flights"))


def food_values(form):
    name = form.get("name", "").strip()
    price = int(form.get("price") or 0)
    category = form.get("category", "veg")
    if not name or price <= 0 or category not in FOOD_CATEGORIES:
        raise ValueError("Name, a positive price and a valid category are required.")
    return (name, form.get("description", "").strip(), category, price, 1 if form.get("available") == "on" else 0)


@app.route("/admin/menu", methods=["POST"])
@login_required
def admin_create_food():
    try:
        execute("INSERT INTO food_items (name, description, category, price, available) VALUES (%s,%s,%s,%s,%s)", food_values(request.form))
        flash("Menu item added.", "ok")
    except ValueError as exc:
        flash(str(exc), "err")
    return redirect(url_for("admin", section="menu"))


@app.route("/admin/menu/<int:item_id>/update", methods=["POST"])
@login_required
def admin_update_food(item_id):
    try:
        execute(
            "UPDATE food_items SET name=%s, description=%s, category=%s, price=%s, available=%s WHERE id=%s",
            food_values(request.form) + (item_id,),
        )
        flash("Menu item updated.", "ok")
    except ValueError as exc:
        flash(str(exc), "err")
    return redirect(url_for("admin", section="menu"))


@app.route("/admin/menu/<int:item_id>/toggle", methods=["POST"])
@login_required
def admin_toggle_food(item_id):
    execute("UPDATE food_items SET available = NOT available WHERE id=%s", (item_id,))
    return redirect(url_for("admin", section="menu"))


@app.route("/admin/menu/<int:item_id>/delete", methods=["POST"])
@login_required
def admin_delete_food(item_id):
    execute("DELETE FROM food_items WHERE id=%s", (item_id,))
    flash("Menu item removed.", "ok")
    return redirect(url_for("admin", section="menu"))


@app.route("/admin/luggage/rules", methods=["POST"])
@login_required
def admin_luggage_rules():
    travel_class = request.form.get("travelClass")
    if travel_class in TRAVEL_CLASSES:
        values = (
            travel_class, int(request.form.get("cabinKg") or 0),
            int(request.form.get("checkedKg") or 0), int(request.form.get("extraFeePerKg") or 0),
        )
        execute(
            """INSERT INTO luggage_rules (travel_class, cabin_kg, checked_kg, extra_fee_per_kg) VALUES (%s,%s,%s,%s)
               ON DUPLICATE KEY UPDATE cabin_kg=VALUES(cabin_kg), checked_kg=VALUES(checked_kg), extra_fee_per_kg=VALUES(extra_fee_per_kg)""",
            values,
        )
        flash("Luggage allowances updated.", "ok")
    return redirect(url_for("admin", section="luggage"))


@app.route("/admin/luggage/bags", methods=["POST"])
@login_required
def admin_add_bag():
    booking = query("SELECT * FROM bookings WHERE pnr=%s", (request.form.get("pnr", "").strip().upper(),), one=True)
    try:
        weight = int(request.form.get("weightKg") or 0)
    except ValueError:
        weight = 0
    if not booking:
        flash("No booking found for that PNR.", "err")
    elif not 1 <= weight <= 60:
        flash("Weight must be between 1 and 60 kg.", "err")
    else:
        execute(
            "INSERT INTO luggage_items (booking_id, tag_number, weight_kg, note) VALUES (%s,%s,%s,%s)",
            (booking["id"], "BAG" + random_code(7), weight, request.form.get("note", "").strip() or "Added by admin"),
        )
        recompute_totals(booking["id"])
        flash("Bag added to the booking.", "ok")
    return redirect(url_for("admin", section="luggage"))


@app.route("/admin/luggage/bags/<int:bag_id>/status", methods=["POST"])
@login_required
def admin_bag_status(bag_id):
    status = request.form.get("status")
    if status in LUGGAGE_STATUSES:
        execute("UPDATE luggage_items SET status=%s WHERE id=%s", (status, bag_id))
    return redirect(url_for("admin", section="luggage"))


@app.route("/admin/luggage/bags/<int:bag_id>/delete", methods=["POST"])
@login_required
def admin_delete_bag(bag_id):
    bag = query("SELECT * FROM luggage_items WHERE id=%s", (bag_id,), one=True)
    if bag:
        execute("DELETE FROM luggage_items WHERE id=%s", (bag_id,))
        recompute_totals(bag["booking_id"])
    return redirect(url_for("admin", section="luggage"))


@app.route("/admin/bookings/<int:booking_id>/status", methods=["POST"])
@login_required
def admin_booking_status(booking_id):
    status = request.form.get("status")
    if status in BOOKING_STATUSES:
        execute("UPDATE bookings SET status=%s WHERE id=%s", (status, booking_id))
    return redirect(url_for("admin", section="bookings"))


@app.route("/admin/bookings/<int:booking_id>/delete", methods=["POST"])
@login_required
def admin_delete_booking(booking_id):
    execute("DELETE FROM bookings WHERE id=%s", (booking_id,))
    flash("Booking deleted.", "ok")
    return redirect(url_for("admin", section="bookings"))


if __name__ == "__main__":
    ensure_admin()
    app.run(debug=True)
