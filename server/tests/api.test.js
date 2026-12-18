const request = require("supertest");
const app = require("../src/app");
const { db, migrate, slots } = require("../src/db");
const a = request.agent(app),
  b = request.agent(app);
const credentials = {
  name: "Test",
  email: Date.now() + "@example.com",
  password: "Example42!",
};
const other = { ...credentials, email: "b" + credentials.email };
const call = (agent, method, path, data) =>
  agent[method]("/api/" + path)
    .set("X-Sweety", "1")
    .send(data);
const post = (path, data) => call(a, "post", path, data);
const row = {
  reading_date: "2024-02-29",
  time_slot: slots[0],
  glucose_value: 40,
};
const add = (changes) => post("readings", { ...row, ...changes });
const report = (period, date, agent = a) =>
  agent
    .get("/api/reports/" + period + "?date=" + date)
    .expect(200)
    .then((r) => r.body);
let path;
beforeAll(migrate);
afterAll(async () => {
  await db.query("DELETE FROM users WHERE email IN ($1,$2)", [
    credentials.email,
    other.email,
  ]);
  await db.end();
});
test("unauthorized", async () => {
  for (const p of ["readings", "reports/daily"])
    await request(app)
      .get("/api/" + p)
      .expect(401);
});
test("invalid registration", () => post("auth/register", {}).expect(400));
test("register", async () => {
  const r = await post("auth/register", credentials).expect(201);
  expect(r.body.password_hash).toBeUndefined();
  await call(b, "post", "auth/register", other).expect(201);
});
test("normalized duplicate", () =>
  post("auth/register", {
    ...credentials,
    email: credentials.email.toUpperCase(),
  }).expect(409));
test("wrong password", () =>
  post("auth/login", { ...credentials, password: "incorrect" }).expect(401));
test("login", () => post("auth/login", credentials).expect(200));
test.each([null, 39, 601, 45.5, "abc"])("reject %p", (glucose_value) =>
  add({ glucose_value }).expect(400),
);
test.each([
  { reading_date: "2023-02-29" },
  { reading_date: "9999-01-01" },
  { time_slot: "tea" },
])("reject %j", (data) => add(data).expect(400));
test("create lower bound", async () => {
  path = "readings/" + (await add({}).expect(201)).body.id;
});
test("duplicate", () => add({}).expect(409));
test("same slot edit", () => call(a, "put", path, row).expect(200));
test("upper bound", () =>
  add({ time_slot: slots[1], glucose_value: 600 }).expect(201));
test("edit conflict", () =>
  call(a, "put", path, { ...row, time_slot: slots[1] }).expect(409));
test.each(["get", "put", "delete"])("foreign %s", (method) =>
  call(b, method, path, row).expect(404),
);
test("daily stats and isolation", async () => {
  expect(await report("daily", row.reading_date)).toMatchObject({
    highest: 600,
    lowest: 40,
    average: "320.0",
    count: 2,
  });
  expect(await report("daily", row.reading_date, b)).toMatchObject({
    average: null,
    count: 0,
    readings: [],
  });
});
test("leap month", async () => {
  await add({ reading_date: "2024-03-01" });
  expect(await report("monthly", "2024-03-12")).toMatchObject({
    start: "2024-02-01",
    finish: "2024-02-29",
    count: 2,
  });
});
test("month to date excludes later days", async () => {
  await add({ reading_date: "2024-02-01" });
  expect((await report("month-to-date", "2024-02-15")).count).toBe(1);
});
test("year boundary", async () => {
  await add({ reading_date: "2023-12-31" });
  expect(await report("monthly", "2024-01-01")).toMatchObject({
    count: 1,
    start: "2023-12-01",
    finish: "2023-12-31",
  });
});
test("fifth", async () => {
  for (const time_slot of slots.slice(2)) await add({ time_slot }).expect(201);
  await add({}).expect(409, { error: "You can add only 4 readings per day." });
});
test("pagination", async () => {
  expect((await a.get("/api/readings?page=2&limit=3")).body).toMatchObject({
    page: 2,
    total: 7,
    totalPages: 3,
  });
  await a.get("/api/readings?limit=101").expect(400);
});
test("move and delete", async () => {
  await call(a, "put", path, {
    ...row,
    reading_date: "2020-01-01",
    time_slot: slots[2],
  }).expect(200);
  await call(a, "delete", path).expect(204);
  await a.get("/api/" + path).expect(404);
});
