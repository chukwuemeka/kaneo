import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { DescriptionChip } from "./description-chip";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));

afterEach(cleanup);

it("renders when the task has a description", () => {
  render(<DescriptionChip task={{ description: "Hello" }} />);
  expect(screen.getByText("tasks:hasDescription")).toBeInTheDocument();
});

it("renders when the description is deferred from the board payload", () => {
  render(
    <DescriptionChip task={{ description: null, descriptionDeferred: true }} />,
  );
  expect(screen.getByText("tasks:hasDescription")).toBeInTheDocument();
});

it.each([null, "", "  \n "])("renders nothing for %j", (description) => {
  const { container } = render(<DescriptionChip task={{ description }} />);
  expect(container).toBeEmptyDOMElement();
});
