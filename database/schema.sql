CREATE TABLE IF NOT EXISTS users (
 id serial PRIMARY KEY,
 name varchar(80) NOT NULL,
 email varchar(254) UNIQUE NOT NULL,
 password_hash text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS readings (
 id serial PRIMARY KEY,
 user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 reading_date date NOT NULL,
 time_slot text NOT NULL CHECK(time_slot IN ('Morning (fasting)','After breakfast','After lunch','After dinner')),
 glucose_value integer NOT NULL CHECK(glucose_value BETWEEN 40 AND 600),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,reading_date,time_slot)
);
