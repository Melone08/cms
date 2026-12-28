import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { FormProviders } from "../../tests/stubs/providers";
import { createSessionStore } from "../data/session";
import { setMessages, t } from "../i18n";
import english from "../i18n/locales/en.json";
import { Sidebar } from "./Sidebar";

beforeAll(() => {
  setMessages("en", english);
});

afterEach(() => {
  cleanup();
});

test("the first row names the site and opens it in a new tab", () => {
  const session = createSessionStore({
    user: {
      id: "u-ada",
      name: "Ada Admin",
      email: "ada@oxleaf.test",
      admin_language: "en",
      theme: "system",
    },
    ui_state: { last_site: "demo-en", sidebar_collapsed: false, recent_leaves: [] },
    access: {
      capabilities: [],
      sites: [
        {
          site: "demo-en",
          site_group: "demo",
          capabilities: [],
          leaf_actions: ["view"],
          panels: [],
        },
      ],
    },
  });
  render(
    <FormProviders session={session}>
      <Sidebar open={false} onOpenChange={() => {}} menuButton={{ current: null }} />
    </FormProviders>,
  );

  const switcher = screen.getByRole("button", {
    name: t("nav.switchSite", { group: "Oxleaf Demo", site: "English" }),
  });
  expect(within(switcher).getByText("English")).toBeTruthy();
  const link = screen.getByRole("link", { name: t("nav.viewSite") });
  expect(link.getAttribute("href")).toBe("http://localhost:8000/");
  expect(link.getAttribute("target")).toBe("_blank");
});
