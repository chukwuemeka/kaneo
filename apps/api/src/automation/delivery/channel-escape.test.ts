import { describe, expect, it } from "vite-plus/test";
import { renderTemplate } from "../render-template";
import { CHANNEL_ESCAPE, isChatIntegrationType } from "./channel-escape";

const vars = (title: string) => ({
  task: {
    title,
    number: 1,
    url: "http://kaneo.test/t",
    key: "WEB-7",
    status: "To do",
    assignee: null,
    priority: "low",
    dueDate: null,
  },
  actor: { name: "Ada" },
});

describe("CHANNEL_ESCAPE", () => {
  it("neutralises Slack control characters in values only", () => {
    expect(
      renderTemplate(
        "*Done:* {{task.title}}",
        vars("<!channel> & co"),
        CHANNEL_ESCAPE.slack,
      ),
    ).toBe("*Done:* &lt;!channel&gt; &amp; co");
  });

  it("escapes HTML for Telegram", () => {
    expect(CHANNEL_ESCAPE.telegram("<b>x</b>")).toBe("&lt;b&gt;x&lt;/b&gt;");
  });

  it("stops Discord mentions and markdown", () => {
    const out = CHANNEL_ESCAPE.discord("@everyone **bold**");
    expect(out).toContain("@\u200beveryone");
    expect(out).toContain("\\*\\*bold\\*\\*");
  });

  it("stops Mattermost mentions and markdown links", () => {
    const out = CHANNEL_ESCAPE.mattermost("@all [x](http://evil)");
    expect(out).toContain("@\u200ball");
    expect(out).toContain("\\[x\\]\\(http://evil\\)");
  });
});

describe("isChatIntegrationType", () => {
  it("accepts chat integrations only", () => {
    expect(isChatIntegrationType("slack")).toBe(true);
    expect(isChatIntegrationType("github")).toBe(false);
    expect(isChatIntegrationType("generic-webhook")).toBe(false);
  });
});
