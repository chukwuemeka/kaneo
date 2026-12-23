import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { RecipientsFields } from "./recipients-fields";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/components/automation/pickers/member-picker", () => ({
  MemberPicker: () => null,
}));

const NS = "settings:automations.actions.recipients";
const value = {
  assignee: false,
  originator: false,
  mentioned: false,
  userIds: [],
};

afterEach(cleanup);

describe("RecipientsFields", () => {
  it("toggles the creator flag", () => {
    const onChange = vi.fn();
    render(<RecipientsFields value={value} onChange={onChange} />);
    fireEvent.click(screen.getByRole("checkbox", { name: `${NS}.originator` }));
    expect(onChange).toHaveBeenCalledWith({ ...value, originator: true });
  });

  it("toggles the mentioned flag for comment triggers", () => {
    const onChange = vi.fn();
    render(
      <RecipientsFields value={value} commentTrigger onChange={onChange} />,
    );
    fireEvent.click(screen.getByRole("checkbox", { name: `${NS}.mentioned` }));
    expect(onChange).toHaveBeenCalledWith({ ...value, mentioned: true });
  });

  it("hides the mentioned option for other triggers", () => {
    render(<RecipientsFields value={value} onChange={vi.fn()} />);
    expect(
      screen.queryByRole("checkbox", { name: `${NS}.mentioned` }),
    ).toBeNull();
    expect(
      screen.getByRole("checkbox", { name: `${NS}.originator` }),
    ).toBeTruthy();
  });
});
