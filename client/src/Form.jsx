import { useState } from "react";
export default function Form({ row, user, save, cancel }) {
  const [error, set] = useState(""),
    [busy, wait] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (!data.glucose_value.trim()) return set("Please enter a glucose value.");
    if (
      !/^\d+$/.test(data.glucose_value) ||
      +data.glucose_value < 40 ||
      +data.glucose_value > 600
    )
      return set("Value must be between 40 and 600 mg/dl.");
    if (!data.reading_date) return set("Enter a valid date.");
    if (data.reading_date > user.today)
      return set("Date cannot be in the future.");
    wait(true);
    try {
      await save({ ...data, glucose_value: +data.glucose_value });
    } catch (err) {
      set(err.message);
      wait(false);
    }
  }
  return (
    <form noValidate onSubmit={submit}>
      <h2>{row.id ? "Edit" : "Add"} reading</h2>
      <label>
        Date
        <input
          type="date"
          name="reading_date"
          defaultValue={row.reading_date}
          max={user.today}
        />
      </label>
      <label>
        Time slot
        <select name="time_slot" defaultValue={row.time_slot}>
          {user.slots.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label>
        Glucose (mg/dl)
        <input
          name="glucose_value"
          inputMode="numeric"
          placeholder="40–600"
          defaultValue={row.glucose_value}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <footer>
        <button type="button" onClick={cancel}>
          Cancel
        </button>
        <button className="primary" disabled={busy}>
          Save reading
        </button>
      </footer>
    </form>
  );
}
