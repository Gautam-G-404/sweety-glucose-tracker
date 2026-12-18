import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef } from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  useLocation,
  Navigate,
} from "react-router-dom";
import {
  Droplet,
  LayoutDashboard,
  History,
  ChartNoAxesCombined,
  LogOut,
  Plus,
  Pencil,
  Trash2,
  Sunrise,
  Coffee,
  Sun,
  Moon,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  ListChecks,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import Form from "./Form";
import "./style.css";
async function api(path, method = "GET", data) {
  const res = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json", "X-Sweety": "1" },
    body: JSON.stringify(data),
  });
  if (res.status === 204) return;
  if (res.status === 401 && !path.startsWith("auth/"))
    location.replace("/login");
  const result = await res.json();
  if (!res.ok) throw Object.assign(Error(result.error), { status: res.status });
  return result;
}
const logo = (
  <strong>
    <Droplet fill="currentColor" />
    Sweety
  </strong>
);
function Auth({ register }) {
  const [error, set] = useState(""),
    [busy, wait] = useState(false);
  async function submit(e) {
    e.preventDefault();
    wait(true);
    try {
      await api(
        register ? "auth/register" : "auth/login",
        "POST",
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      location.replace("/");
    } catch (err) {
      set(err.message);
      wait(false);
    }
  }
  return (
    <div className="auth">
      <form className="panel" onSubmit={submit}>
        {logo}
        <h1>{register ? "Create your account" : "Welcome back"}</h1>
        <p>
          {register
            ? "Start your personal glucose log."
            : "Sign in to your blood glucose tracker."}
        </p>
        {register && (
          <label>
            Name
            <input name="name" required maxLength={80} />
          </label>
        )}
        <label>
          Email
          <input
            name="email"
            type="email"
            required
            placeholder="you@example.com"
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            required
            minLength={8}
            placeholder="At least 8 characters"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary w-full my-5">
          {register ? "Create account" : "Sign in"}
        </button>
        <p>
          {register ? "Already registered?" : "New to Sweety?"}{" "}
          <Link to={register ? "/login" : "/register"}>
            {register ? "Sign in" : "Create account"}
          </Link>
        </p>
      </form>
    </div>
  );
}
const day = (d) =>
  new Date(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
function Trend({ report, daily }) {
  const groups = {};
  for (const r of report.readings)
    (groups[daily ? r.time_slot : r.reading_date] ??= []).push(r.glucose_value);
  const points = Object.entries(groups).map(([key, values]) => ({
    label: daily ? key : day(key).slice(0, -5),
    value: +(values.reduce((a, b) => a + b) / values.length).toFixed(1),
  }));
  return (
    <section className="panel">
      <h2>Glucose trend</h2>
      <p>{daily ? "By time slot" : "Daily average"} · mg/dl</p>
      {points.length ? (
        <ResponsiveContainer width="100%" height={215}>
          <AreaChart data={points} margin={{ top: 22, right: 28, left: -17 }}>
            <CartesianGrid vertical={false} strokeDasharray="4 5" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              minTickGap={22}
            />
            <YAxis
              domain={["auto", "auto"]}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip />
            <Area
              dataKey="value"
              name="Glucose"
              unit=" mg/dl"
              stroke="#00877b"
              strokeWidth={3}
              fill="#acede0"
              fillOpacity={0.4}
              dot={{ r: 3, fill: "white" }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <p className="py-8">Add a reading to see your trend.</p>
      )}
    </section>
  );
}
function Modal({ row, user, save, cancel }) {
  const ref = useRef(null),
    [error, set] = useState("");
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={cancel} aria-label="Manage reading">
      {row.remove ? (
        <>
          <h2>Delete reading?</h2>
          <p>
            {day(row.reading_date)} · {row.time_slot} · {row.glucose_value}{" "}
            mg/dl
          </p>
          <p role="alert">{error}</p>
          <footer>
            <button onClick={cancel}>Cancel</button>
            <button
              className="danger"
              onClick={() => save().catch((e) => set(e.message))}
            >
              Delete
            </button>
          </footer>
        </>
      ) : (
        <Form {...{ row, user, save, cancel }} />
      )}
    </dialog>
  );
}
function Workspace({ user, path }) {
  const home = path === "/",
    history = path === "/history",
    reports = path === "/reports";
  const [date, choose] = useState(user.today),
    [period, tab] = useState("daily"),
    [page, turn] = useState(1),
    [data, set] = useState(null),
    [row, open] = useState(null),
    [version, refresh] = useState(0),
    [notice, tell] = useState("");
  useEffect(() => {
    let active = true;
    set(null);
    const report = (p) => api("reports/" + p + "?date=" + date);
    Promise.all([
      !history && report(period),
      home && report("month-to-date"),
      !reports && api("readings?page=" + page + "&limit=" + (home ? 5 : 20)),
    ])
      .then(([summary, trend, list]) => {
        if (active) set({ summary, trend, list });
      })
      .catch((e) => {
        if (active) set({ error: e.message });
      });
    return () => {
      active = false;
    };
  }, [date, period, page, version, home, history, reports]);
  useEffect(() => {
    const timer = setTimeout(() => tell(""), 3000);
    return () => clearTimeout(timer);
  }, [version]);
  async function save(body) {
    await api(
      "readings" + (row.id ? "/" + row.id : ""),
      row.remove ? "DELETE" : row.id ? "PUT" : "POST",
      body,
    );
    if (body) choose(body.reading_date);
    if (history && row.remove && data.list.readings.length === 1 && page > 1)
      turn(page - 1);
    open(null);
    tell(row.remove ? "Reading deleted" : "Reading saved");
    refresh((v) => v + 1);
  }
  const actions = (r) => (
    <div className="flex">
      <button aria-label="Edit reading" onClick={() => open(r)}>
        <Pencil />
      </button>
      <button
        aria-label="Delete reading"
        onClick={() => open({ ...r, remove: true })}
      >
        <Trash2 />
      </button>
    </div>
  );
  const s = data?.summary,
    l = data?.list;
  const add = (slot) => open({ reading_date: date, time_slot: slot });
  const rows = reports ? s?.readings : l?.readings;
  return (
    <>
      <header>
        <div>
          {logo}
          <nav>
            <NavLink to="/">
              <LayoutDashboard />
              Dashboard
            </NavLink>
            <NavLink to="/history">
              <History />
              History
            </NavLink>
            <NavLink to="/reports">
              <ChartNoAxesCombined />
              Reports
            </NavLink>
          </nav>
          <button
            aria-label="Sign out"
            onClick={() =>
              api("auth/logout", "POST")
                .then(() => location.replace("/login"))
                .catch((e) => tell(e.message))
            }
          >
            <LogOut />
          </button>
        </div>
      </header>
      <main>
        <div className="bar">
          <div>
            <h1>
              {home
                ? "Welcome back, " + user.name.split(" ")[0]
                : history
                  ? "Reading history"
                  : "Reports"}
            </h1>
            <p>
              {home
                ? "Your glucose overview"
                : history
                  ? "All readings, newest first"
                  : "Explore your glucose readings by date"}
            </p>
          </div>
          <div className="flex gap-3 flex-wrap">
            {!history && (
              <input
                aria-label="Selected date"
                type="date"
                value={date}
                max={user.today}
                onChange={(e) => {
                  if (e.target.value && e.target.validity.valid)
                    choose(e.target.value);
                }}
              />
            )}
            {!reports && (
              <button
                className="primary"
                onClick={() =>
                  add(
                    user.slots.find(
                      (slot) => !s?.readings.some((r) => r.time_slot === slot),
                    ),
                  )
                }
              >
                <Plus />
                Add reading
              </button>
            )}
          </div>
        </div>
        {reports && (
          <div className="tabs">
            {["daily", "month-to-date", "monthly"].map((p) => (
              <button
                key={p}
                className={period === p ? "primary" : ""}
                onClick={() => tab(p)}
              >
                {p[0].toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
        )}
        {!data ? (
          <p>Loading…</p>
        ) : data.error ? (
          <p role="alert">
            {data.error}{" "}
            <button onClick={() => refresh(version + 1)}>Retry</button>
          </p>
        ) : (
          <>
            {reports && (
              <h2>
                {day(s.start)}
                {s.start !== s.finish && " – " + day(s.finish)}
              </h2>
            )}
            {home && (
              <>
                <div className="bar">
                  <h2>{date === user.today ? "Today’s" : "Daily"} readings</h2>
                  <b>{s.count} of 4 logged</b>
                </div>
                <div className="grid4">
                  {user.slots.map((slot, i) => {
                    const r = s.readings.find((r) => r.time_slot === slot),
                      Icon = [Sunrise, Coffee, Sun, Moon][i];
                    return (
                      <section key={slot} className="panel slot">
                        <h3>
                          <i>
                            <Icon />
                          </i>
                          {slot}
                        </h3>
                        {r ? (
                          <div className="bar">
                            <div>
                              <em>{r.glucose_value}</em> mg/dl
                            </div>
                            {actions(r)}
                          </div>
                        ) : (
                          <button className="empty" onClick={() => add(slot)}>
                            <Plus />
                            Add reading
                          </button>
                        )}
                      </section>
                    );
                  })}
                </div>
              </>
            )}
            {s &&
              (s.count ? (
                <div className="grid4 stats">
                  {["highest", "lowest", "average", "count"].map((k, i) => {
                    const Icon = [
                      ArrowUpRight,
                      ArrowDownRight,
                      Activity,
                      ListChecks,
                    ][i];
                    return (
                      <section key={k} className="panel">
                        <h3>
                          <Icon />
                          {k}
                        </h3>
                        <em>{s[k]}</em> {i === 3 ? "readings" : "mg/dl"}
                      </section>
                    );
                  })}
                </div>
              ) : (
                <p>No readings for this period yet.</p>
              ))}
            <div className={home ? "split" : "space-y-5"}>
              {s && (
                <Trend
                  report={data.trend || s}
                  daily={reports && period === "daily"}
                />
              )}
              {rows && period === "daily" && (
                <section className="panel">
                  <div className="bar">
                    <h2>
                      {home
                        ? "Recent readings"
                        : history
                          ? l.total + " readings"
                          : "Daily readings"}
                    </h2>
                    {home && <Link to="/history">View all</Link>}
                  </div>
                  {!rows.length && (
                    <p className="py-5">Your readings will appear here.</p>
                  )}
                  {rows.map((r) => (
                    <div className="line" key={r.id}>
                      <div>
                        {r.time_slot}
                        <p>{day(r.reading_date)}</p>
                      </div>
                      <div>
                        <b>{r.glucose_value}</b> mg/dl
                      </div>
                      {!home && actions(r)}
                    </div>
                  ))}
                  {history && l.totalPages > 1 && (
                    <footer>
                      <button
                        disabled={page === 1}
                        onClick={() => turn(page - 1)}
                      >
                        Previous
                      </button>
                      {page} / {l.totalPages}
                      <button
                        disabled={page >= l.totalPages}
                        onClick={() => turn(page + 1)}
                      >
                        Next
                      </button>
                    </footer>
                  )}
                </section>
              )}
            </div>
          </>
        )}
        {row && <Modal {...{ row, user, save }} cancel={() => open(null)} />}
        {notice && <aside role="status">{notice}</aside>}
      </main>
    </>
  );
}
function App() {
  const { pathname: path } = useLocation(),
    [user, set] = useState(),
    [error, fail] = useState("");
  useEffect(() => {
    api("auth/me")
      .then(set)
      .catch((e) => (e.status === 401 ? set(null) : fail(e.message)));
  }, []);
  if (error)
    return (
      <p role="alert">
        {error} <button onClick={() => location.reload()}>Retry</button>
      </p>
    );
  if (user === undefined) return <p>Loading…</p>;
  if (!user)
    return ["/register", "/login"].includes(path) ? (
      <Auth key={path} register={path === "/register"} />
    ) : (
      <Navigate replace to="/login" />
    );
  return ["/", "/history", "/reports"].includes(path) ? (
    <Workspace key={path} {...{ user, path }} />
  ) : (
    <Navigate replace to="/" />
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
