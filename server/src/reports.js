const { db, slots } = require("./db");
const { checkDate } = require("./readings");
module.exports = function reports(app, fail) {
  app.get("/api/reports/:period", async (req, res) => {
    const { period } = req.params,
      { date } = req.query;
    checkDate(date, fail);
    if (!["daily", "month-to-date", "monthly"].includes(period))
      fail("Unknown report.", 404);
    const { rows } = await db.query(
      `WITH bounds AS (
 SELECT date_trunc('month',$1::date::timestamp)::date AS first
), dates AS (
 SELECT CASE $2 WHEN 'daily' THEN $1::date WHEN 'monthly' THEN (first-interval '1 month')::date ELSE first END AS start,
 CASE WHEN $2='monthly' THEN first-1 ELSE $1::date END AS finish FROM bounds
)
SELECT start,finish,count(r.id)::int AS count,max(glucose_value) AS highest,min(glucose_value) AS lowest,round(avg(glucose_value),1) AS average,
coalesce(json_agg(r ORDER BY reading_date,array_position($4::text[],time_slot)) FILTER(WHERE r.id IS NOT NULL),'[]') AS readings
FROM dates LEFT JOIN readings r ON user_id=$3 AND reading_date BETWEEN start AND finish GROUP BY start,finish`,
      [date, period, req.user.id, slots],
    );
    res.json(rows[0]);
  });
};
