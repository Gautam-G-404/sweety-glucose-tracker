import { it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import Form from "./Form";
afterEach(cleanup);
function submit(value, save = vi.fn()) {
  render(
    <Form
      row={{ reading_date: "2024-01-01" }}
      user={{ today: "2024-01-01", slots: ["After lunch"] }}
      save={save}
    />,
  );
  fireEvent.change(screen.getByLabelText(/Glucose/), { target: { value } });
  fireEvent.click(screen.getByText("Save reading"));
  return save;
}
it.each(["", "39", "50.5", "601"])("validates %s", (value) => {
  expect(submit(value)).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toContain(
    value ? "between" : "Please",
  );
});
it("submits numeric reading", () =>
  expect(submit("120")).toHaveBeenCalledWith({
    reading_date: "2024-01-01",
    time_slot: "After lunch",
    glucose_value: 120,
  }));
it("shows API errors", async () => {
  submit("120", vi.fn().mockRejectedValue(Error("Duplicate")));
  await screen.findByText("Duplicate");
});
