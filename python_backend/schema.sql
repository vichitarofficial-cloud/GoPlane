-- GoPlane FMS · MySQL schema
-- Run:  mysql -u root -p < schema.sql

CREATE DATABASE IF NOT EXISTS goplane CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE goplane;

CREATE TABLE IF NOT EXISTS admins (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(60)  NOT NULL UNIQUE,
  password_hash TEXT         NOT NULL,
  display_name  VARCHAR(120) NOT NULL,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS flights (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  code           VARCHAR(12)  NOT NULL UNIQUE,
  origin         VARCHAR(80)  NOT NULL,
  destination    VARCHAR(80)  NOT NULL,
  day_of_week    VARCHAR(12)  NOT NULL,
  departure_time VARCHAR(5)   NOT NULL,
  arrival_time   VARCHAR(5)   NOT NULL,
  aircraft       VARCHAR(60)  NOT NULL DEFAULT 'Airbus A320',
  seats_total    INT          NOT NULL DEFAULT 180,
  economy_fare   INT          NOT NULL,
  middle_fare    INT          NOT NULL,
  business_fare  INT          NOT NULL,
  status         VARCHAR(20)  NOT NULL DEFAULT 'scheduled',
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS food_items (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(120) NOT NULL,
  description TEXT,
  category    VARCHAR(20)  NOT NULL DEFAULT 'veg',
  price       INT          NOT NULL,
  available   TINYINT(1)   NOT NULL DEFAULT 1,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS luggage_rules (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  travel_class     VARCHAR(20) NOT NULL UNIQUE,
  cabin_kg         INT NOT NULL,
  checked_kg       INT NOT NULL,
  extra_fee_per_kg INT NOT NULL
);

CREATE TABLE IF NOT EXISTS bookings (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  pnr            VARCHAR(10)  NOT NULL UNIQUE,
  flight_id      INT          NOT NULL,
  passenger_name VARCHAR(120) NOT NULL,
  mobile         VARCHAR(15)  NOT NULL,
  travel_class   VARCHAR(20)  NOT NULL,
  seat_number    VARCHAR(6)   NOT NULL,
  fare           INT          NOT NULL,
  luggage_fee    INT          NOT NULL DEFAULT 0,
  meal_total     INT          NOT NULL DEFAULT 0,
  total_amount   INT          NOT NULL,
  status         VARCHAR(20)  NOT NULL DEFAULT 'confirmed',
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_booking_flight FOREIGN KEY (flight_id) REFERENCES flights(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS booking_meals (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  booking_id   INT NOT NULL,
  food_item_id INT NOT NULL,
  quantity     INT NOT NULL DEFAULT 1,
  unit_price   INT NOT NULL,
  CONSTRAINT fk_meal_booking FOREIGN KEY (booking_id)   REFERENCES bookings(id)   ON DELETE CASCADE,
  CONSTRAINT fk_meal_food    FOREIGN KEY (food_item_id) REFERENCES food_items(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS luggage_items (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  booking_id INT         NOT NULL,
  tag_number VARCHAR(16) NOT NULL UNIQUE,
  weight_kg  INT         NOT NULL,
  status     VARCHAR(20) NOT NULL DEFAULT 'checked_in',
  note       VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bag_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
);

-- Seed data ---------------------------------------------------------------
INSERT INTO flights (code, origin, destination, day_of_week, departure_time, arrival_time, aircraft, seats_total, economy_fare, middle_fare, business_fare) VALUES
  ('GP 101', 'Delhi',     'Mumbai',    'Monday',    '09:30', '11:40', 'Airbus A320neo', 180, 5000, 7200, 9500),
  ('GP 202', 'Bengaluru', 'Delhi',     'Tuesday',   '13:15', '16:05', 'Boeing 737 MAX', 174, 6200, 8400, 11800),
  ('GP 309', 'Mumbai',    'Kolkata',   'Friday',    '18:40', '21:25', 'Airbus A321',    220, 5800, 7900, 10600),
  ('GP 415', 'Chennai',   'Hyderabad', 'Wednesday', '07:10', '08:25', 'ATR 72-600',      72, 3200, 4300, 5900),
  ('GP 520', 'Kolkata',   'Bengaluru', 'Saturday',  '16:05', '18:45', 'Airbus A320',    180, 6600, 8900, 12400),
  ('GP 618', 'Hyderabad', 'Delhi',     'Sunday',    '11:20', '13:35', 'Boeing 737-800', 168, 5400, 7500, 9900);

INSERT INTO food_items (name, description, category, price) VALUES
  ('Veg Burger',        'Crispy potato patty, lettuce and house sauce in a toasted bun.',      'veg',      130),
  ('Chicken Biryani',   'Fragrant basmati rice slow-cooked with spiced chicken and raita.',    'non-veg',  300),
  ('Coffee',            'Freshly brewed filter coffee, served hot.',                            'beverage', 70),
  ('Paneer Tikka Wrap', 'Smoky paneer tikka with mint chutney in a soft roti wrap.',            'veg',      180),
  ('Masala Chai',       'Classic Indian spiced tea with ginger and cardamom.',                  'beverage', 50),
  ('Gulab Jamun',       'Two warm gulab jamuns soaked in rose-cardamom syrup.',                 'dessert',  90);

INSERT INTO luggage_rules (travel_class, cabin_kg, checked_kg, extra_fee_per_kg) VALUES
  ('economy',  7, 15, 500),
  ('middle',   7, 25, 400),
  ('business', 10, 35, 300);

-- The default admin (admin / admin123) is created automatically by app.py on first start.
