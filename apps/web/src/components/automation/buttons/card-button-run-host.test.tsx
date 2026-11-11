import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { useCardButtonRequests } from "./card-button-requests-store";
import { CardButtonRunHost } from "./card-button-run-host";
import { useRunningButtons } from "./running-buttons-store";
import { makeButton } from "./test-mocks";

const m = vi.hoisted(() => ({
  run: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/lib/i18n", () => ({ i18n: { t: (key: string) => key } }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { name?: string }) =>
      options?.name ? `${key}:${options.name}` : key,
    i18n: { language: "en-US", resolvedLanguage: "en-US" },
  }),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/lib/toast", () => ({ toast: m.toast }));
vi.mock("@/hooks/queries/column/use-get-columns", () => ({
  useGetColumns: () => ({
    data: [{ id: "done", isFinal: true }],
    isSuccess: true,
  }),
}));
vi.mock("@/hooks/mutations/automation/use-run-automation", () => ({
  useRunAutomation: () => ({ mutateAsync: m.run }),
}));
vi.mock("@/components/automation/references/use-describe-automation", () => ({
  useDescribeAutomation: () => "Move to Done",
}));

const succeeded = {
  runId: "r1",
  status: "succeeded",
  taskCount: 1,
  stepResults: [],
  error: null,
};

function send(button: ReturnType<typeof makeButton>) {
  act(() =>
    useCardButtonRequests.getState().send({
      projectId: "p1",
      workspaceId: "w1",
      run: { button, target: { taskId: "t1" }, scope: "t1" },
    }),
  );
}

describe("CardButtonRunHost", () => {
  afterEach(() => {
    cleanup();
    m.run.mockReset();
    m.toast.success.mockReset();
    useRunningButtons.setState({ running: {} });
    useCardButtonRequests.setState({ request: null });
  });

  it("runs a safe button, holding the task's running state until done", async () => {
    let resolve: (value: unknown) => void = () => {};
    m.run.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    render(<CardButtonRunHost />);
    send(makeButton({ id: "b1", name: "Ship it" }));

    await waitFor(() =>
      expect(m.run).toHaveBeenCalledWith({
        id: "b1",
        target: { taskId: "t1" },
      }),
    );
    expect(useRunningButtons.getState().running).toEqual({ t1: "b1" });
    await act(async () => resolve(succeeded));
    expect(m.toast.success).toHaveBeenCalledWith(
      "tasks:automationButtons.toast.succeeded:Ship it",
      { action: undefined },
    );
    expect(useRunningButtons.getState().running).toEqual({});
  });

  it("confirms a move into a final column before running", async () => {
    m.run.mockResolvedValue(succeeded);
    render(<CardButtonRunHost />);
    send(
      makeButton({
        id: "b1",
        name: "Done",
        actions: [{ type: "move_to_column", columnId: "done" }],
      } as never),
    );

    expect(await screen.findByText("Move to Done")).toBeTruthy();
    expect(m.run).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", {
        name: "tasks:automationButtons.confirm.runSingle",
      }),
    );
    await waitFor(() => expect(m.run).toHaveBeenCalled());
  });

  it("returns focus to the card after the confirm closes", async () => {
    render(
      <>
        <button type="button">Card</button>
        <CardButtonRunHost />
      </>,
    );
    const card = screen.getByRole("button", { name: "Card" });
    card.focus();
    send(
      makeButton({
        id: "b1",
        name: "Done",
        actions: [{ type: "unassign" }],
      } as never),
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "common:actions.cancel" }),
    );
    await waitFor(() => expect(document.activeElement).toBe(card));
    expect(m.run).not.toHaveBeenCalled();
  });
});
