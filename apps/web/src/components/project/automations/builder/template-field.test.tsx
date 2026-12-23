import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { TemplateField } from "./template-field";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const V = "settings:automations.variables";

function openMenu(value = "Hi  there", cursor = 3) {
  const onChange = vi.fn();
  render(<TemplateField label="Body" value={value} onChange={onChange} />);
  const textarea = screen.getByLabelText("Body") as HTMLTextAreaElement;
  textarea.setSelectionRange(cursor, cursor);
  fireEvent.click(
    screen.getByText("settings:automations.builder.insertVariable"),
  );
  return onChange;
}

describe("TemplateField insert menu", () => {
  afterEach(cleanup);

  it("lists every placeholder", async () => {
    openMenu();
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(
      [
        "taskTitle",
        "taskNumber",
        "taskKey",
        "taskUrl",
        "taskStatus",
        "taskAssignee",
        "taskPriority",
        "taskDueDate",
        "actorName",
      ].map((key) => `${V}.${key}`),
    );
  });

  it("inserts the task key at the cursor", async () => {
    const onChange = openMenu("Hi  there", 3);
    fireEvent.click(await screen.findByText(`${V}.taskKey`));
    expect(onChange).toHaveBeenCalledWith("Hi {{task.key}} there");
  });
});
