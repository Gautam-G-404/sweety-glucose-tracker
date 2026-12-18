const { db, slots, today, migrate } = require("./db");
const bcrypt = require("bcrypt");
async function setup() {
  await migrate();
  if (process.argv[2] !== "seed") return;
  const password = "DemoSweet42!";
  const email = "demo@example.com";
  await db.query(
    "INSERT INTO users(name,email,password_hash) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
    ["Maya Patel", email, await bcrypt.hash(password, 12)],
  );
  const {
    rows: [user],
  } = await db.query("SELECT * FROM users WHERE email=$1", [email]);
  if (!(await bcrypt.compare(password, user.password_hash)))
    throw Error("Demo email already in use");
  await db.query(
    `INSERT INTO readings(user_id,reading_date,time_slot,glucose_value)
SELECT $1,day::date,slot,(array[92,128,137,122])[i]+round(12*sin(extract(day from day)*1.6+i)+6*cos(extract(day from day)))::int
FROM generate_series(date_trunc('month',$2::date::timestamp)-interval '1 month',$2::date::timestamp,interval '1 day') day
CROSS JOIN unnest($3::text[]) WITH ORDINALITY AS s(slot,i)
WHERE day<$2::date OR i<=2 ON CONFLICT DO NOTHING`,
    [user.id, today(), slots],
  );
}
setup().finally(() => db.end());
