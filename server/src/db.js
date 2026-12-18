require("dotenv").config({
  path: require("path").join(__dirname, "../../.env"),
  quiet: true,
});
const { Pool, types } = require("pg");
types.setTypeParser(1082, (value) => value);
const url =
  process.env.NODE_ENV === "test"
    ? process.env.TEST_DATABASE_URL
    : process.env.DATABASE_URL;
if (
  !url ||
  (process.env.NODE_ENV === "test" &&
    (new URL(url).pathname != "/sweety_test" ||
      url === process.env.DATABASE_URL))
)
  throw Error("Check database configuration");
const db = new Pool({ connectionString: url });
const slots = [
  "Morning (fasting)",
  "After breakfast",
  "After lunch",
  "After dinner",
];
const today = () =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: process.env.APP_TIMEZONE || "Asia/Kolkata",
  }).format(new Date());
const migrate = () =>
  db.query(
    require("fs").readFileSync(
      require("path").join(__dirname, "../../database/schema.sql"),
      "utf8",
    ),
  );
module.exports = { db, slots, today, migrate };
