import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, expect, test } from "vitest";
import { contentTypeOf, type SchemaDescription } from "../data/schema";
import { setMessages, t } from "../i18n";
import english from "../i18n/locales/en.json";
import { createDataStub } from "../../tests/stubs/data";
import { FormProviders } from "../../tests/stubs/providers";
import { uxDocument, uxSchema } from "../../tests/ux";
import { RenderProbeContext } from "./Field";
import { LeafFormView } from "./LeafFormView";
import { createLeafForm, type LeafForm } from "./model";

beforeAll(() => {
  setMessages("en", english);
});

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
});

function helloForm(
  schema: SchemaDescription,
  data: ReturnType<typeof createDataStub> | null = null,
): LeafForm {
  const doc = uxDocument("leaf.helloOxleaf@demo-en");
  return createLeafForm({
    schema,
    contentType: doc.content_type,
    values: { slug: doc.slug ?? "", fields: doc.fields },
    baseVersion: doc.version,
    site: doc.site,
    leaf: doc.leaf,
    data,
  });
}

function renderForm(
  form: LeafForm,
  schema: SchemaDescription,
  probe?: (name: string, component: string) => void,
) {
  return render(
    <FormProviders schema={schema}>
      <RenderProbeContext.Provider value={probe ?? null}>
        <LeafFormView
          form={form}
          title="Form"
          readOnly={false}
          editShared
          groupName="Oxleaf Demo"
          leaf={form.leaf}
        />
      </RenderProbeContext.Provider>
    </FormProviders>,
  );
}

test("AC-AFORM-46 a field type outside the registry renders UnsupportedField and keeps its value", async () => {
  const schema = structuredClone(uxSchema);
  const summary = contentTypeOf(schema, "article")?.fields.find(
    (field) => field.handle === "summary",
  );
  if (summary === undefined) throw new Error("no article.summary");
  (summary as { type: string }).type = "color";
  const form = helloForm(schema);
  const loaded = form.getValue("fields.summary");
  const renders = new Map<string, string>();
  const view = renderForm(form, schema, (name, component) => {
    renders.set(name, component);
  });
  await userEvent.type(screen.getByRole("textbox", { name: "Title" }), "!");

  const field = view.container.querySelector('[data-field="summary"]');
  expect(field?.textContent).toContain(t("field.unsupported"));
  expect(field?.querySelector("input, textarea, select, button, [contenteditable]")).toBeNull();
  for (const description of contentTypeOf(schema, "article")?.fields ?? []) {
    if (description.handle === "summary" || description.tab !== null) continue;
    expect(renders.get(`fields.${description.handle}`), description.handle).toBeDefined();
    expect(renders.get(`fields.${description.handle}`)).not.toBe("UnsupportedField");
  }
  expect(form.toSaveInput().fields["summary"]).toBe(loaded);
  form.destroy();
});

test("AC-AFORM-47 an emptied required field does not block saving and shows nothing before a blur", async () => {
  const doc = uxDocument("leaf.helloOxleaf@demo-en");
  const data = createDataStub({
    leaf_update: () => Promise.resolve({ version: doc.version + 1 }),
  });
  const form = helloForm(uxSchema, data);
  renderForm(form, uxSchema);
  const title = screen.getByRole("textbox", { name: "Title" });
  await userEvent.clear(title);
  expect(await form.saveNow()).toBe(true);

  const updates = data.calls.filter((call) => call.name === "leaf_update");
  expect(updates).toHaveLength(1);
  const input = updates[0]?.input as { fields: { title: string } } | undefined;
  expect(input?.fields.title).toBe("");
  expect(screen.queryByText(/problems? to fix/)).toBeNull();
  expect(screen.getByRole("textbox", { name: "Title" }).getAttribute("aria-invalid")).toBeNull();
  form.destroy();
});

/** The UX schema with `article.format` declared required or not, nullable or not. */
function withFormat(required: boolean, nullable: boolean): SchemaDescription {
  const schema = structuredClone(uxSchema);
  const format = contentTypeOf(schema, "article")?.fields.find(
    (field) => field.handle === "format",
  );
  if (format === undefined) throw new Error("no article.format");
  Object.assign(format, { required, options: { ...format.options, nullable } });
  return schema;
}

test("a nullable select that is not required has an empty option that clears its value", async () => {
  const schema = withFormat(false, true);
  const form = helloForm(schema);
  renderForm(form, schema);
  await userEvent.click(screen.getByRole("combobox", { name: "Format" }));
  const options = await screen.findAllByRole("option");
  expect(options.map((option) => option.textContent)).toEqual([
    t("field.noValue"),
    "Standard",
    "Long read",
    "Video",
  ]);
  await userEvent.click(screen.getByRole("option", { name: t("field.noValue") }));

  expect(form.getValue("fields.format")).toBeNull();
  expect(form.toSaveInput().fields["format"]).toBeNull();
  expect(screen.getByRole("combobox", { name: "Format" }).textContent).toBe(t("field.noValue"));
  form.destroy();
});

test("a required select has no empty option, nullable or not", async () => {
  for (const nullable of [false, true]) {
    const schema = withFormat(true, nullable);
    const form = helloForm(schema);
    renderForm(form, schema);
    await userEvent.click(screen.getByRole("combobox", { name: "Format" }));
    const options = await screen.findAllByRole("option");
    expect(
      options.map((option) => option.textContent),
      `nullable ${String(nullable)}`,
    ).toEqual(["Standard", "Long read", "Video"]);
    await userEvent.keyboard("{Escape}");
    form.destroy();
    cleanup();
  }
});

test("a select that is not nullable has no empty option, required or not", async () => {
  const schema = withFormat(false, false);
  const form = helloForm(schema);
  renderForm(form, schema);
  await userEvent.click(screen.getByRole("combobox", { name: "Format" }));
  const options = await screen.findAllByRole("option");
  expect(options.map((option) => option.textContent)).toEqual(["Standard", "Long read", "Video"]);
  form.destroy();
});

test("multiline code uses monospace and preserves the text as typed", async () => {
  const schema = structuredClone(uxSchema);
  const summary = contentTypeOf(schema, "article")?.fields.find(
    (field) => field.handle === "summary",
  );
  if (summary === undefined) throw new Error("no article.summary");
  Object.assign(summary.options, { multiline: true, monospace: true });
  const form = helloForm(schema);
  renderForm(form, schema);
  const area = screen.getByRole("textbox", { name: "Summary" });
  expect(area.tagName).toBe("TEXTAREA");
  expect(area.classList.contains("font-mono")).toBe(true);
  expect(area.getAttribute("spellcheck")).toBe("false");
  await userEvent.clear(area);
  await userEvent.type(area, "code{Enter}  example");
  expect(form.toSaveInput().fields["summary"]).toBe("code\n  example");
  form.destroy();
});

test("required asset and relation fields say so in their description before any submit", () => {
  // `hero_image` is optional in the fixture; made required here, it stands for every asset field.
  const schema = structuredClone(uxSchema);
  const heroImage = contentTypeOf(schema, "article")?.fields.find(
    (field) => field.handle === "hero_image",
  );
  if (heroImage === undefined) throw new Error("no article.hero_image");
  Object.assign(heroImage, { required: true });
  const form = helloForm(schema);
  renderForm(form, schema);
  const required = /^Required\b/;

  for (const name of ["Category", "Hero image"]) {
    // The group keeps its visible label and its name; its description starts with "Required".
    const group = screen.getByRole("group", { name, description: required });
    expect(
      document.getElementById(group.getAttribute("aria-labelledby") ?? "")?.textContent,
      name,
    ).toBe(`${name}*`);
    // So does the description of the field's control, a button, which has no `aria-required`.
    expect(within(group).getAllByRole("button", { description: required }), name).toHaveLength(1);
    expect(group.querySelector("[aria-required]"), name).toBeNull();
  }

  const optional = screen.getByRole("group", { name: "Related articles" });
  expect(
    screen.queryByRole("group", { name: "Related articles", description: /Required/ }),
  ).toBeNull();
  expect(within(optional).queryAllByRole("button", { description: /Required/ })).toHaveLength(0);
  expect(optional.textContent).not.toContain("Required");
  form.destroy();
});

test("a multi-select shows its choices as chips, keeps the declared order and removes one", async () => {
  const form = helloForm(uxSchema);
  renderForm(form, uxSchema);
  const tags = screen.getByRole("combobox", { name: "Tags" });
  expect(tags.textContent).toBe("News");

  // The list stays open while several are chosen.
  await userEvent.click(tags);
  await userEvent.click(await screen.findByRole("option", { name: "Guide" }));
  await userEvent.click(screen.getByRole("option", { name: "Update" }));
  expect(form.getValue("fields.tags")).toEqual(["news", "update", "guide"]);
  await userEvent.keyboard("{Escape}");

  await userEvent.click(screen.getByRole("button", { name: "Remove News" }));
  expect(form.getValue("fields.tags")).toEqual(["update", "guide"]);
  expect(document.activeElement).toBe(tags);
  await userEvent.click(screen.getByRole("button", { name: "Remove Update" }));
  await userEvent.click(screen.getByRole("button", { name: "Remove Guide" }));
  expect(form.getValue("fields.tags")).toEqual([]);
  expect(screen.getByText("Select tags")).toBeTruthy();
  form.destroy();
});

test("the rows of a relation and of a gallery move and go away through their menu", async () => {
  const schema = structuredClone(uxSchema);
  const hero = contentTypeOf(schema, "article")?.fields.find(
    (field) => field.handle === "hero_image",
  );
  if (hero === undefined) throw new Error("no article.hero_image");
  Object.assign(hero.options, { multiple: true, max: 3 });
  const form = helloForm(schema);
  for (const [name, handle, add] of [
    ["Related articles", "related", "Add article"],
    ["Hero image", "hero_image", "Add hero image"],
  ] as const) {
    const [one, two, three] = [1, 2, 3].map(
      (n) => `0000000${String(n)}-0000-4000-8000-00000000000${String(n)}`,
    ) as [string, string, string];
    const leaves = {
      [one]: { title: "One" },
      [two]: { title: "Two" },
      [three]: { title: "Three" },
    };
    const assets = {
      [one]: { filename: "One", kind: "image" },
      [two]: { filename: "Two", kind: "image" },
      [three]: { filename: "Three", kind: "image" },
    };
    form.addRefs(handle === "related" ? { leaves } : { assets });
    form.setValue(`fields.${handle}`, [one, two, three]);
    renderForm(form, schema);
    const field = within(screen.getByRole("group", { name }));
    const choose = async (row: string, item: string) => {
      await userEvent.click(field.getByRole("button", { name: `Actions for ${row}` }));
      await userEvent.click(await screen.findByRole("menuitem", { name: item }));
    };

    expect(field.getByText("3 of 3")).toBeTruthy();
    expect(field.getByRole("button", { name: add }).getAttribute("aria-disabled")).toBe("true");
    await choose("One", "Move down");
    expect(form.getValue(`fields.${handle}`)).toEqual([two, one, three]);
    await choose("Three", "Move up");
    expect(form.getValue(`fields.${handle}`)).toEqual([two, three, one]);
    await choose("Two", "Remove");
    expect(form.getValue(`fields.${handle}`)).toEqual([three, one]);
    expect(field.getByText("2 of 3")).toBeTruthy();
    await waitFor(() => {
      expect(document.activeElement).toBe(field.getByRole("button", { name: "Actions for Three" }));
    });
    cleanup();
  }
  form.destroy();
});

test("a relation and an image that are emptied keep the focus on their field", async () => {
  const form = helloForm(uxSchema);
  renderForm(form, uxSchema);
  for (const [name, choose] of [
    ["Category", "Choose category"],
    ["Hero image", "Choose hero image"],
  ] as const) {
    const field = within(screen.getByRole("group", { name }));
    await userEvent.click(field.getByRole("button", { name: /^Remove/ }));
    await waitFor(() => {
      expect(document.activeElement).toBe(field.getByRole("button", { name: choose }));
    });
  }
  expect(form.getValue("fields.category")).toBeNull();
  expect(form.getValue("fields.hero_image")).toBeNull();
  form.destroy();
});
