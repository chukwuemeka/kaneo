import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { PlaceActionFields } from "./place-action-fields";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(cleanup);

it("saves the chosen placement", async () => {
  const onChange = vi.fn();
  render(
    <PlaceActionFields
      action={{ type: "place_in_column", placement: "top" }}
      onChange={onChange}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: /settings:automations\.actions\.placement\.top/,
    }),
  );
  fireEvent.click(
    await screen.findByText("settings:automations.actions.placement.bottom"),
  );
  expect(onChange).toHaveBeenCalledWith({
    type: "place_in_column",
    placement: "bottom",
  });
});
