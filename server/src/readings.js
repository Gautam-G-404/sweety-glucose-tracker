const { db, slots, today } = require("./db");
function integer(value, max = 2147483647) {
  return typeof value === "string" &&
    /^[1-9]\d*$/.test(value) &&
    Number(value) <= max
    ? Number(value)
    : null;
}
function checkDate(date, fail) {
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    date.startsWith("0000") ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    fail("Enter a valid date.");
  if (date > today()) fail("Date cannot be in the future.");
}
function routes(app, fail) {
  const path = "/api/readings";
  app.get(path, async (req, res) => {
    const page = integer(req.query.page ?? "1"),
      limit = integer(req.query.limit ?? "20", 100);
    if (!page || !limit) fail("Use a positive page and a limit from 1 to 100.");
    const user = req.user.id;
    const total = Number(
      (await db.query("SELECT count(*) FROM readings WHERE user_id=$1", [user]))
        .rows[0].count,
    );
    const { rows } = await db.query(
      "SELECT * FROM readings WHERE user_id=$1 ORDER BY reading_date DESC,array_position($2::text[],time_slot) DESC LIMIT $3 OFFSET $4",
      [user, slots, limit, (page - 1) * limit],
    );
    res.json({
      readings: rows,
      total,
      totalPages: Math.ceil(total / limit),
      page,
      limit,
    });
  });
  app.param("id", async (req, res, next, value) => {
    if (!integer(value)) fail("Invalid reading ID.");
    const { rows } = await db.query(
      "SELECT * FROM readings WHERE id=$1 AND user_id=$2",
      [value, req.user.id],
    );
    if (!rows.length) fail("Reading not found.", 404);
    req.reading = rows[0];
    next();
  });
  app.get(path + "/:id", (req, res) => res.json(req.reading));
  app.delete(path + "/:id", async (req, res) => {
    const result = await db.query(
      "DELETE FROM readings WHERE id=$1 AND user_id=$2",
      [req.params.id, req.user.id],
    );
    if (!result.rowCount) fail("Reading not found.", 404);
    res.sendStatus(204);
  });
  async function save(req, res) {
    const {
      reading_date: date,
      time_slot: slot,
      glucose_value: value,
    } = req.body || {};
    checkDate(date, fail);
    if (!slots.includes(slot)) fail("Choose a valid time slot.");
    if (value == null || value === "") fail("Please enter a glucose value.");
    if (!Number.isInteger(value) || value < 40 || value > 600)
      fail("Value must be between 40 and 600 mg/dl.");
    const id = req.reading?.id,
      user = req.user.id;
    const duplicate = () =>
      fail(
        `You already have ${slot.startsWith("A") ? "an" : "a"} ${slot} reading for this date.`,
        409,
      );
    const { rows } = await db.query(
      "SELECT time_slot FROM readings WHERE user_id=$1 AND reading_date=$2 AND id IS DISTINCT FROM $3",
      [user, date, id],
    );
    if (rows.length === 4) fail("You can add only 4 readings per day.", 409);
    if (rows.some((row) => row.time_slot === slot)) duplicate();
    const args = [user, date, slot, value];
    try {
      const result = id
        ? await db.query(
            "UPDATE readings SET reading_date=$2,time_slot=$3,glucose_value=$4,updated_at=now() WHERE user_id=$1 AND id=$5 RETURNING *",
            [...args, id],
          )
        : await db.query(
            "INSERT INTO readings(user_id,reading_date,time_slot,glucose_value) VALUES($1,$2,$3,$4) RETURNING *",
            args,
          );
      if (!result.rowCount) fail("Reading not found.", 404);
      res.status(id ? 200 : 201).json(result.rows[0]);
    } catch (error) {
      if (error.code === "23505") duplicate();
      throw error;
    }
  }
  app.post(path, save);
  app.put(path + "/:id", save);
}
module.exports = { routes, checkDate };
