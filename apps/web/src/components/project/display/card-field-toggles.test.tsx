import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { useUserPreferencesStore } from "@/store/user-preferences";
import { CardFieldToggles } from "./card-field-toggles";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));

beforeEach(() => {
  useUserPreferencesStore.setState({
    showDescriptionIcon: true,
    showAttachmentIcon: true,
    showMembers: true,
  });
});

afterEach(() => {
  cleanup();
});

describe("CardFieldToggles icon switches", () => {
  it.each([
    ["tasks:display.descriptionIcon", "showDescriptionIcon"],
    ["tasks:display.attachmentsIcon", "showAttachmentIcon"],
    ["tasks:members.label", "showMembers"],
  ] as const)("%s reflects and changes %s", (name, key) => {
    render(<CardFieldToggles />);
    const toggle = screen.getByRole("button", { name });
    expect(toggle).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(toggle);
    expect(useUserPreferencesStore.getState()[key]).toBe(false);
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(toggle);
    expect(useUserPreferencesStore.getState()[key]).toBe(true);
  });

  it("shows an off preference as unpressed", () => {
    useUserPreferencesStore.setState({ showAttachmentIcon: false });
    render(<CardFieldToggles />);
    expect(
      screen.getByRole("button", { name: "tasks:display.attachmentsIcon" }),
    ).toHaveAttribute("aria-pressed", "false");
  });
});
