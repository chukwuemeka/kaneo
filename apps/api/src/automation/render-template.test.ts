import { describe, expect, it } from "vite-plus/test";
import { renderTemplate, type TemplateVariables } from "./render-template";

const vars: TemplateVariables = {
  task: {
    title: "Fix <login>",
    number: 42,
    url: "https://kaneo.test/t/42",
    key: "KAN-42",
    status: "In Review",
    assignee: "Grace",
    priority: "high",
    dueDate: new Date("2026-12-23T23:30:00Z"),
  },
  actor: { name: "Ada" },
};

describe("renderTemplate new placeholders", () => {
  it("renders each new placeholder", () => {
    expect(
      renderTemplate(
        "{{task.key}} | {{task.status}} | {{task.assignee}} | {{task.priority}} | {{task.dueDate}}",
        vars,
      ),
    ).toBe("KAN-42 | In Review | Grace | High | 23 Dec 2026");
  });

  it("renders empty cases", () => {
    const empty = {
      ...vars,
      task: {
        ...vars.task,
        key: null,
        assignee: null,
        priority: "no-priority",
        dueDate: null,
      },
    };
    expect(
      renderTemplate(
        "[{{task.key}}] {{task.assignee}} {{task.priority}} {{task.dueDate}}",
        empty,
      ),
    ).toBe("[] Unassigned No priority No due date");
  });

  it("tolerates whitespace in new placeholders", () => {
    expect(renderTemplate("{{ task.key }}", vars)).toBe("KAN-42");
  });

  it("leaves unknown placeholders as written", () => {
    expect(renderTemplate("{{task.labels}}", vars)).toBe("{{task.labels}}");
  });

  it("escapes new values", () => {
    const upper = (value: string) => `<${value}>`;
    expect(renderTemplate("{{task.assignee}}", vars, upper)).toBe("<Grace>");
    expect(renderTemplate("{{task.dueDate}}", vars, upper)).toBe(
      "<23 Dec 2026>",
    );
  });

  it("renders the UTC date at 00:10 UTC", () => {
    expect(
      renderTemplate("{{task.dueDate}}", {
        ...vars,
        task: { ...vars.task, dueDate: new Date("2026-12-24T00:10:00Z") },
      }),
    ).toBe("24 Dec 2026");
  });
});

describe("renderTemplate", () => {
  it("substitutes every supported placeholder", () => {
    expect(
      renderTemplate(
        "#{{task.number}} {{task.title}} by {{actor.name}}: {{task.url}}",
        vars,
      ),
    ).toBe("#42 Fix <login> by Ada: https://kaneo.test/t/42");
  });

  it("tolerates whitespace inside braces", () => {
    expect(renderTemplate("{{ task.title }}", vars)).toBe("Fix <login>");
  });

  it("leaves unknown placeholders untouched", () => {
    expect(renderTemplate("{{task.secret}} {{user.email}}", vars)).toBe(
      "{{task.secret}} {{user.email}}",
    );
  });

  it("renders a missing task number as empty", () => {
    expect(
      renderTemplate("#{{task.number}}", {
        ...vars,
        task: { ...vars.task, number: null },
      }),
    ).toBe("#");
  });

  it("escapes substituted values only", () => {
    const html = (value: string) =>
      value.replace(/</g, "&lt;").replace(/>/g, "&gt;");
    expect(renderTemplate("<b>{{task.title}}</b>", vars, html)).toBe(
      "<b>Fix &lt;login&gt;</b>",
    );
  });

  it("does not expand placeholders inside substituted values", () => {
    expect(
      renderTemplate("{{task.title}}", {
        ...vars,
        task: { ...vars.task, title: "{{actor.name}}" },
      }),
    ).toBe("{{actor.name}}");
  });
});
