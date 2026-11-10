import { describe, expect, it } from "vite-plus/test";
import { renderTemplate, type TemplateVariables } from "./render-template";

const vars: TemplateVariables = {
  task: { title: "Fix <login>", number: 42, url: "https://kaneo.test/t/42" },
  actor: { name: "Ada" },
};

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
