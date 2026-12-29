import type { Locator, Page } from "./fixture.ts";
import { expect, expectNoSeriousA11yViolations, ids, loginAs, showAltOf, test } from "./fixture.ts";

const NEWS = "/admin/sites/demo-en/panels/news";
const HELLO = `/admin/sites/demo-en/leaves/${ids["leaf.helloOxleaf"] ?? ""}`;

/** The middle of an element, for a press at the same point later. */
async function centre(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("the element has no box");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function heading(page: Page): Locator {
  return page.getByRole("heading", { level: 1 });
}

test.describe("at the minimum supported viewport", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test("AC-RESP-01 the News panel starts with the sidebar collapsed and fits the width", async ({
    page,
  }) => {
    await loginAs(page, "ada");
    await page.goto(NEWS);
    await expect(heading(page)).toHaveText("News");

    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
    const rows = page
      .getByRole("main")
      .getByRole("table")
      .getByRole("rowgroup")
      .nth(1)
      .getByRole("row");
    await expect(rows).toHaveCount(20);
    for (const row of await rows.all()) await expect(row).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      1024,
    );
  });

  test("AC-RESP-02 Details opens over the form and gives the focus back", async ({ page }) => {
    await loginAs(page, "ada");
    await page.goto(HELLO);
    await expect(heading(page)).toHaveText("Hello Oxleaf");
    await expect(page.getByRole("button", { name: "Save", exact: true })).toBeInViewport({
      ratio: 1,
    });
    const open = page.getByRole("button", { name: "Details", exact: true });
    await expect(page.locator('[data-section="sites"]')).toBeHidden();

    await open.click();
    const details = page.getByRole("dialog", { name: "Details" });
    await expect(details.getByRole("button", { name: "Close" })).toBeFocused();
    for (const section of ["status", "url", "sites", "history"])
      await expect(details.locator(`[data-section="${section}"]`)).toBeVisible();
    // The form under it takes no focus and no press.
    const title = page.getByRole("textbox", { name: "Title" });
    await expect(title.locator("xpath=ancestor::*[@inert]")).toHaveCount(1);
    await expectNoSeriousA11yViolations(page);

    // The slug is part of the form: Mod+S saves it from here.
    await details.getByRole("textbox", { name: "Slug" }).fill("hello-again");
    await page.keyboard.press("ControlOrMeta+KeyS");
    await expect(page.getByRole("status").filter({ hasText: "Changes saved" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(details).toHaveCount(0);
    await expect(open).toBeFocused();

    await open.click();
    await expect(details).toBeVisible();
    await page.mouse.click(300, 400);
    await expect(details).toHaveCount(0);
  });

  test("AC-RESP-11 a slug problem in the summary opens Details at the slug", async ({ page }) => {
    await loginAs(page, "ada");
    await page.goto(HELLO);
    await expect(heading(page)).toHaveText("Hello Oxleaf");
    await page.getByRole("button", { name: "Details", exact: true }).click();
    const slug = page.getByRole("textbox", { name: "Slug" });
    await slug.fill("");
    // Saved from Details, which makes way for the summary.
    await page.keyboard.press("ControlOrMeta+KeyS");

    const summary = page.getByRole("region", { name: "1 problem to fix" });
    await expect(summary).toBeFocused();
    await summary.getByRole("link", { name: /^Slug: / }).click();

    await expect(page.getByRole("dialog", { name: "Details" })).toBeVisible();
    await expect(slug).toBeFocused();
  });
});

test.describe("the navigation on a tablet", () => {
  test.use({ viewport: { width: 900, height: 700 } });

  test("AC-RESP-03 the expanded sidebar lies over the content and its menus are usable", async ({
    page,
  }) => {
    await loginAs(page, "ada");
    await page.goto(NEWS);
    await expect(heading(page)).toHaveText("News");
    const before = await page.getByRole("main").boundingBox();

    await page.getByRole("button", { name: "Expand sidebar" }).click();

    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(page.getByRole("button", { name: "Collapse sidebar" })).toBeVisible();
    expect((await nav.boundingBox())?.width).toBe(240);
    expect(await page.locator("#main").boundingBox()).toEqual(before);
    // What lies under it takes no focus and no press.
    await expect(page.locator("#main").locator("xpath=..")).toHaveAttribute("inert", "");
    await expectNoSeriousA11yViolations(page);
    await nav.getByRole("button", { name: /^Switch site, current:/ }).click();
    await page.getByRole("menuitemradio", { name: "Nederlands · nl" }).click();
    await expect(page).toHaveURL(/\/admin\/sites\/demo-nl\/panels\/news$/);
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  });

  test("AC-RESP-04 Escape, a press outside and a link close the expanded sidebar", async ({
    page,
  }) => {
    await loginAs(page, "ada");
    await page.goto(NEWS);
    await expect(heading(page)).toHaveText("News");
    const expand = page.getByRole("button", { name: "Expand sidebar" });
    const collapse = page.getByRole("button", { name: "Collapse sidebar" });

    await expand.click();
    await expect(collapse).toBeVisible();
    // Escape closes an open menu first, then the sidebar.
    await page.getByRole("button", { name: "User menu, Ada Admin" }).click();
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(collapse).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(expand).toBeVisible();

    await expand.click();
    await page.mouse.click(700, 400);
    await expect(expand).toBeVisible();
    await expect(page).toHaveURL(/\/panels\/news$/);

    await expand.click();
    await page.getByRole("link", { name: "Pages", exact: true }).click();
    await expect(heading(page)).toHaveText("Pages");
    await expect(expand).toBeVisible();
    await expect(heading(page)).toBeFocused();
  });

  test("AC-RESP-05 expanding it on a tablet leaves the choice made on a wide screen", async ({
    page,
  }) => {
    await loginAs(page, "ada");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(NEWS);
    const stored = page.waitForResponse((response) => response.url().endsWith("/session/ui-state"));
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await stored;

    await page.setViewportSize({ width: 900, height: 700 });
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await expect(page.getByRole("button", { name: "Collapse sidebar" })).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 900 });

    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
    await page.setViewportSize({ width: 900, height: 700 });
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.reload();
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  });
});

test("AC-RESP-06 the sidebar's button keeps its place and the focus", async ({ page }) => {
  for (const width of [1440, 900]) {
    await page.setViewportSize({ width, height: 800 });
    await loginAs(page, "ada");
    await page.goto(NEWS);
    await expect(heading(page)).toHaveText("News");
    const icon = page.locator('[data-icon="collapse"]');
    const button = page.getByRole("button", { name: /^(Expand|Collapse) sidebar$/ });
    const expanded = (await button.getAttribute("aria-expanded")) === "true";
    const place = await centre(icon);
    expect(place).toEqual({ x: 32, y: 800 - 98 });

    await button.focus();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-expanded", String(!expanded));
    await expect(button).toBeFocused();
    expect(await centre(icon)).toEqual(place);

    await page.mouse.click(place.x, place.y);
    await expect(button).toHaveAttribute("aria-expanded", String(expanded));
    await expect(button).toBeFocused();
  }
});

test.describe("the navigation on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("AC-RESP-07 the menu button opens the navigation, which gives the focus back", async ({
    page,
  }) => {
    await loginAs(page, "ada");
    await page.goto(NEWS);
    await expect(heading(page)).toHaveText("News");
    const nav = page.getByRole("navigation", { name: "Main" });
    const menu = page.getByRole("button", { name: "Open menu" });
    await expect(nav).toHaveCount(0);

    await menu.click();
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("button", { name: "Close menu" })).toBeFocused();
    await expectNoSeriousA11yViolations(page);
    await page.keyboard.press("Escape");
    await expect(nav).toHaveCount(0);
    await expect(menu).toBeFocused();

    await menu.click();
    await nav.getByRole("link", { name: "Pages", exact: true }).click();
    await expect(heading(page)).toHaveText("Pages");
    await expect(nav).toHaveCount(0);
    await expect(heading(page)).toBeFocused();
  });

  test("AC-RESP-08 the header holds the site, the search and the user menu, and a way back", async ({
    page,
  }) => {
    await loginAs(page, "ada");
    await page.goto(NEWS);
    await expect(heading(page)).toHaveText("News");
    const header = page.getByRole("banner");

    await header.getByRole("button", { name: "User menu, Ada Admin" }).click();
    // The three items and "Close".
    await expect(page.getByRole("menuitem")).toHaveCount(4);
    await expectNoSeriousA11yViolations(page);
    await page.keyboard.press("Escape");
    await header.getByRole("button", { name: /^Search/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    await header.getByRole("button", { name: /^Switch site, current:/ }).click();
    await page.getByRole("menuitemradio", { name: "Nederlands · nl" }).click();
    await expect(page).toHaveURL(/\/admin\/sites\/demo-nl\/panels\/news$/);

    await page.goto(HELLO);
    await expect(heading(page)).toHaveText("Hello Oxleaf");
    await header.getByRole("link", { name: "News" }).click();
    await expect(heading(page)).toHaveText("News");
  });
});

test.describe("the editor on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  /** The bar with the actions, pinned to the bottom. */
  const save = (page: Page) => page.getByRole("button", { name: "Save", exact: true });

  test("AC-RESP-09 the actions stay at the bottom and the preview covers the screen", async ({
    page,
  }) => {
    await loginAs(page, "ada");
    await page.goto(HELLO);
    await expect(heading(page)).toHaveText("Hello Oxleaf");
    const title = page.getByRole("textbox", { name: "Title" });
    const field = await title.boundingBox();
    // Not with the key End, which scrolls the page on macOS.
    await title.evaluate((input: HTMLInputElement) => {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
    await title.pressSequentially(" again");
    await expect(page.getByRole("status").filter({ hasText: "Unsaved changes" })).toBeVisible();
    // The save state and "Save and publish" do not move the field under the caret.
    expect(await title.boundingBox()).toEqual(field);

    await page.evaluate(() => {
      window.scrollTo(0, 300);
    });
    for (const button of [save(page), page.getByRole("button", { name: "Save and publish" })])
      await expect(button).toBeInViewport({ ratio: 1 });

    const preview = page.getByRole("button", { name: "Preview", exact: true });
    await preview.click();
    const pane = page.getByRole("dialog", { name: "Preview", exact: true });
    await expect(pane.getByRole("button", { name: "Close preview" })).toBeFocused();
    expect(await pane.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
    await expect(pane.locator("iframe").contentFrame().locator("h1")).toHaveText(
      "Hello Oxleaf again",
    );
    await expectNoSeriousA11yViolations(page);
    await page.keyboard.press("Escape");

    await expect(pane).toHaveCount(0);
    await expect(preview).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(300);
    await expect(title).toHaveValue("Hello Oxleaf again");

    // A preview left open does not cover the next item.
    await preview.click();
    await expect(pane).toBeVisible();
    await page.goto(HELLO);
    await expect(heading(page)).toHaveText("Hello Oxleaf");
    await expect(pane).toHaveCount(0);
  });

  test("AC-RESP-10 on a narrow phone Preview and Details are in More actions", async ({ page }) => {
    for (const width of [360, 320]) {
      await page.setViewportSize({ width, height: 792 });
      await loginAs(page, "ada");
      await page.goto(HELLO);
      await expect(heading(page)).toHaveText("Hello Oxleaf");
      await page.getByRole("textbox", { name: "Title" }).fill("Hello again");
      await expect(save(page)).toBeInViewport({ ratio: 1 });
      const publish = page.getByRole("button", { name: "Save and publish" });
      await expect(publish).toBeInViewport({ ratio: 1 });
      await expect(publish).toHaveText("Save and publish");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      const more = page.getByRole("button", { name: "More actions" });

      for (const name of ["Details", "Preview"]) {
        await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);
        await more.click();
        await page.getByRole("menuitem", { name, exact: true }).click();
        const layer = page.getByRole("dialog", { name, exact: true });
        await expect(layer.getByRole("button", { name: /^Close/ })).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(layer).toHaveCount(0);
        await expect(more).toBeFocused();
      }
      await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("Hello again");
    }
  });

  test("AC-RESP-14 the fields and their pickers fit a phone", async ({ page }) => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await loginAs(page, "ada");
      await page.goto(HELLO);
      await expect(heading(page)).toHaveText("Hello Oxleaf");
      const fits = async () => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          width,
        );
      };
      await fits();

      // The toolbar is one row; what it has no room for is in its menu.
      const toolbar = page.getByRole("toolbar", { name: "Formatting for Body" });
      await expect(toolbar.getByRole("button", { name: "More formatting" })).toBeVisible();
      const buttons = await toolbar.getByRole("button").all();
      const tops = await Promise.all(
        buttons.map(async (button) => (await button.boundingBox())?.y),
      );
      expect(new Set(tops).size).toBe(1);
      const body = page.getByRole("textbox", { name: "Body" });
      await body.getByText("Welcome to Oxleaf.").click();
      await toolbar.getByRole("button", { name: "More formatting" }).click();
      await expect(page.getByRole("menuitemcheckbox", { name: "Paragraph" })).toBeChecked();
      await page.getByRole("menuitemcheckbox", { name: "Heading 2" }).click();
      await expect(body.getByRole("heading", { level: 2 })).toHaveText("Welcome to Oxleaf.");
      await expect(body).toBeFocused();

      // "Replace" is in the menu of the image; the picker is a sheet across the screen.
      const hero = page.getByRole("group", { name: "Hero image", exact: true });
      const actions = hero.getByRole("button", { name: "Actions for hero-mountains.jpg" });
      await actions.click();
      await page.getByRole("menuitem", { name: "Replace" }).click();
      const picker = page.getByRole("dialog", { name: "Choose hero image" });
      await expect(picker.getByRole("option", { name: "office.png" })).toBeVisible();
      const box = await picker.boundingBox();
      expect([box?.x, box?.width, (box?.y ?? 0) + (box?.height ?? 0)]).toEqual([0, width, 844]);
      await expect(picker.getByRole("button", { name: "Choose", exact: true })).toBeInViewport({
        ratio: 1,
      });
      await expectNoSeriousA11yViolations(page);
      await picker.getByRole("button", { name: "Cancel" }).click();
      await expect(actions).toBeFocused();

      // A link's type is a select there, and its dialog a sheet.
      const cta = page.getByRole("group", { name: "Call to action link" });
      await cta.getByRole("button", { name: "Add link" }).click();
      const link = page.getByRole("dialog", { name: "Add link" });
      await link.getByRole("combobox", { name: "Link type" }).click();
      await page.getByRole("option", { name: "URL" }).click();
      await link
        .getByRole("textbox", { name: "URL" })
        .fill("https://example.com/a/rather/long/path");
      await expectNoSeriousA11yViolations(page);
      await link.getByRole("button", { name: "Apply" }).click();
      await expect(cta.getByRole("button", { name: "Edit link" })).toBeFocused();
      await expect(cta).toContainText("https://example.com/a/rather/long/path");
      await fits();
    }
  });

  test("AC-RESP-12 a reader keeps Preview and Details, and has no Save", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 792 });
    await loginAs(page, "tess");
    await page.goto(HELLO);
    await expect(heading(page)).toHaveText("Hello Oxleaf");

    await expect(page.getByRole("button", { name: "Voorbeeld", exact: true })).toBeInViewport();
    await expect(page.getByRole("button", { name: "Opslaan", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Details", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Details" })).toBeVisible();
  });
});

test("AC-RESP-13 an edit, its selection and its open slug survive a change of the width", async ({
  page,
}) => {
  await loginAs(page, "ada");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(HELLO);
  await expect(heading(page)).toHaveText("Hello Oxleaf");
  const title = page.getByRole("textbox", { name: "Title" });
  await title.fill("Hello wide world");
  await title.evaluate((input: HTMLInputElement) => {
    input.dataset["kept"] = "yes";
    input.setSelectionRange(6, 10);
  });

  for (const width of [1024, 390, 320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(title).toBeFocused();
    await expect(title).toHaveAttribute("data-kept", "yes");
    expect(
      await title.evaluate((input: HTMLInputElement) => [input.selectionStart, input.selectionEnd]),
    ).toEqual([6, 10]);
  }
  await expect(title).toHaveValue("Hello wide world");

  // Details is one part of the screen, over it on a tablet and beside the form on a desktop.
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.getByRole("button", { name: "Details", exact: true }).click();
  const slug = page.getByRole("textbox", { name: "Slug" });
  await slug.fill("hello-wide");
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole("complementary", { name: "Details" })).toBeVisible();
  await expect(slug).toBeFocused();
  await expect(slug).toHaveValue("hello-wide");
  await expect(title).toBeVisible();
});

test("AC-RESP-15 the history shows the revisions or their comparison on a narrow screen", async ({
  page,
}) => {
  await loginAs(page, "ada");
  const history = `/admin/sites/demo-en/leaves/${ids["leaf.services"] ?? ""}/revisions`;
  const list = page.getByRole("list", { name: "Revisions" });
  const table = page.getByRole("table", { name: "Compare" });
  const view = page.getByRole("radiogroup", { name: "View" });
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(history);
    await expect(list).toBeVisible();
    await expect(table).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (width === 390) await expectNoSeriousA11yViolations(page);

    // A revision opens its comparison, and Back returns to the list.
    await list.getByRole("link", { name: "#2 · Published" }).click();
    await expect(page.getByRole("heading", { name: "Comparing #1 with #2" })).toBeVisible();
    await expect(list).toBeHidden();
    await expect(heading(page)).toBeFocused();
    await expect(page.getByRole("button", { name: "Restore revision #2" })).toBeInViewport();
    await page.goBack();
    await expect(list).toBeVisible();

    // The switch shows the comparison of the draft, and another side keeps it.
    await view.getByRole("radio", { name: "Compare" }).click();
    await expect(table).toBeVisible();
    await page.getByRole("combobox", { name: "To" }).click();
    await page.getByRole("option", { name: "#1 · Created" }).click();
    await expect(page).toHaveURL(/\/revisions\/1$/);
    await page.getByRole("combobox", { name: "To" }).click();
    await page.getByRole("option", { name: "#3 · Draft" }).click();
    await expect(page).toHaveURL(/\/revisions\?compare=live$/);
    await expect(table).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (width === 390) await expectNoSeriousA11yViolations(page);
  }

  // From 1024 px both stand beside each other, without the switch.
  await page.setViewportSize({ width: 1024, height: 844 });
  await expect(list).toBeVisible();
  await expect(table).toBeVisible();
  await expect(view).toBeHidden();
});

test("AC-RESP-16 the messages of the editor stay in view on every tab and beside the preview", async ({
  page,
}) => {
  await loginAs(page, "paula");
  await page.setViewportSize({ width: 1024, height: 844 });
  await page.goto(`/admin/sites/demo-en/leaves/${ids["leaf.spring"] ?? ""}`);
  await expect(heading(page)).toHaveText("Spring campaign");
  await page.getByRole("textbox", { name: "Title" }).fill("Spring sale");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const stale = page.getByText("Your latest changes are not in the scheduled version.");
  await expect(stale).toBeInViewport();
  await page.getByRole("tab", { name: "SEO" }).click();
  await expect(stale).toBeInViewport();
  // The preview takes the place of the form here, not of its messages.
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Title" })).toBeHidden();
  await expect(stale).toBeInViewport();
  await page.getByRole("button", { name: "Close preview" }).click();

  await page.setViewportSize({ width: 320, height: 844 });
  await expect(stale).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const update = page.getByRole("button", { name: "Update scheduled version" });
  await update.click();
  await expect(stale).toHaveCount(0);
});

test("AC-RESP-17 the library and an asset fit a phone, and an edit survives its tabs", async ({
  page,
}) => {
  await loginAs(page, "ada");
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const view of ["", "?view=list"]) {
      await page.goto(`/admin/assets${view}`);
      await expect(page.getByRole("link", { name: "office.png" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    await expectNoSeriousA11yViolations(page);
  }

  await page.getByRole("button", { name: "Folder: All assets" }).click();
  await page.getByRole("treeitem", { name: "team", exact: true }).click();
  await expect(page).toHaveURL(/folder=images%2Fteam/);
  await page.getByRole("link", { name: "ada.jpg" }).click();
  await expect(heading(page)).toHaveText("ada.jpg");
  await page.getByRole("tab", { name: "Details" }).click();
  const dutch = page.getByRole("textbox", { name: "Nederlands (Oxleaf Demo)" });
  await showAltOf(page, /^Nederlands/);
  await dutch.fill("Portret van Ada");
  await page.getByRole("tab", { name: "Usage" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Used in 2" })).toBeVisible();
  await expectNoSeriousA11yViolations(page);

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Asset saved", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("tab", { name: "Details" }).click();
  await showAltOf(page, /^Nederlands/);
  await expect(dutch).toHaveValue("Portret van Ada");
});

test("AC-RESP-18 the administration screens fit a phone, with their filters in a sheet", async ({
  page,
}) => {
  await loginAs(page, "ada");
  const paula = `/admin/users/${ids["user.paula"] ?? ""}`;
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const url of [
      "/admin/users",
      paula,
      `${paula}?tab=tokens`,
      "/admin/roles/editor",
      "/admin/audit",
      "/admin/sites/demo-en/redirects",
      "/admin/trash",
    ]) {
      await page.goto(url);
      await expect(heading(page)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBe(width);
      if (width === 390) await expectNoSeriousA11yViolations(page);
    }
  }

  await page.getByRole("button", { name: "Filters", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Filters" });
  await sheet.getByRole("combobox", { name: "Show" }).click();
  await page.getByRole("option", { name: "Assets" }).click();
  await sheet.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/[?&]kind=asset(&|$)/);
  await expect(page.getByRole("row")).toHaveCount(1);

  // The whole row opens an entry of the audit log.
  await page.goto("/admin/audit");
  await page.getByRole("row").filter({ hasText: "Ivy Invited" }).click();
  await expect(page.getByRole("dialog", { name: "Audit entry" })).toBeVisible();

  // Unsaved changes on a user survive a wider screen, and "Save" stays in view.
  await page.goto(paula);
  const name = page.getByRole("textbox", { name: "Name" });
  await name.fill("Paula P.");
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(name).toHaveValue("Paula P.");
  await page.setViewportSize({ width: 390, height: 844 });
  const save = page.getByRole("button", { name: "Save", exact: true });
  await expect(save).toBeInViewport();
  await save.click();
  await expect(heading(page)).toHaveText("Paula P.");
});

test("AC-RESP-19 the sign-in, account, search and error screens fit a phone and a tablet", async ({
  page,
}) => {
  const fits = async (width: number, what: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth), what).toBe(width);
    if (width !== 320) await expectNoSeriousA11yViolations(page);
  };
  for (const width of [320, 390, 820]) {
    await page.context().clearCookies();
    await page.setViewportSize({ width, height: 844 });
    for (const url of ["/admin/login", "/admin/forgot-password", "/admin/reset-password/#gone"]) {
      await page.goto("about:blank");
      await page.goto(url);
      await expect(heading(page)).toBeVisible();
      await fits(width, url);
    }
    await loginAs(page, "ada");
    for (const url of [
      "/admin/account",
      "/admin/account/tokens",
      "/admin/users?q=zzzz",
      "/admin/sites/demo-en/leaves/00000000-0000-0000-0000-000000000000",
      `/admin/sites/demo-en/leaves/new?type=settings&parent=${ids["leaf.news"] ?? ""}`,
    ]) {
      await page.goto(url);
      await expect(heading(page)).toBeVisible();
      await fits(width, url);
    }
  }

  // On a phone the palette covers the screen, says which site a result is of, and can be closed.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin/sites/demo-en/panels/news");
  await page.getByRole("button", { name: /^Search/ }).click();
  const palette = page.getByRole("dialog", { name: "Search" });
  await palette.getByRole("combobox").fill("about brand");
  await palette.getByRole("button", { name: "Search all my sites" }).click();
  await expect(palette.getByRole("option").first()).toContainText("Page · Brand B");
  expect(await palette.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  await expectNoSeriousA11yViolations(page);
  await palette.getByRole("button", { name: "Close" }).click();
  await expect(palette).toHaveCount(0);
});
