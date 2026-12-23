import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { AddMembersFields } from "./add-members-fields";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/components/automation/pickers/member-picker", () => ({
  MemberPicker: ({
    onChange,
    value,
  }: {
    onChange: (ids: string[]) => void;
    value: string[];
  }) => (
    <button type="button" onClick={() => onChange([...value, "u1"])}>
      pick member
    </button>
  ),
}));

const NS = "settings:automations.actions";
const action = { type: "add_members" as const, users: [] as string[] };

afterEach(cleanup);

describe("AddMembersFields", () => {
  it("saves picked users", () => {
    const onChange = vi.fn();
    render(<AddMembersFields action={action} onChange={onChange} />);
    fireEvent.click(screen.getByText("pick member"));
    expect(onChange).toHaveBeenCalledWith({ ...action, users: ["u1"] });
  });

  it("toggles the actor and the task creator", () => {
    const onChange = vi.fn();
    render(<AddMembersFields action={action} onChange={onChange} />);
    fireEvent.click(
      screen.getByRole("checkbox", { name: `${NS}.addMembersActorOption` }),
    );
    expect(onChange).toHaveBeenLastCalledWith({ ...action, actor: true });
    fireEvent.click(
      screen.getByRole("checkbox", { name: `${NS}.recipients.originator` }),
    );
    expect(onChange).toHaveBeenLastCalledWith({ ...action, originator: true });
  });

  it("hides the actor option on due-date rules", () => {
    render(<AddMembersFields action={action} hideActor onChange={vi.fn()} />);
    expect(
      screen.queryByRole("checkbox", { name: `${NS}.addMembersActorOption` }),
    ).toBeNull();
    expect(
      screen.getByRole("checkbox", { name: `${NS}.recipients.originator` }),
    ).toBeTruthy();
  });
});
