import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { AttachmentChip } from "./attachment-chip";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, o?: { count?: number }) => `${key}:${o?.count}`,
  }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));

afterEach(cleanup);

it("renders the count with an accessible label", () => {
  render(<AttachmentChip task={{ attachmentCount: 3 }} />);
  expect(screen.getByText("tasks:attachmentCount:3")).toBeInTheDocument();
  expect(screen.getByText("3")).toBeInTheDocument();
});

it.each([0, undefined])("renders nothing for %s", (attachmentCount) => {
  const { container } = render(<AttachmentChip task={{ attachmentCount }} />);
  expect(container).toBeEmptyDOMElement();
});
