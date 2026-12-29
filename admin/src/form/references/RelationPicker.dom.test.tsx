import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { AdminError } from "../../data/errors";
import { contentTypeOf } from "../../data/schema";
import { setMessages } from "../../i18n";
import english from "../../i18n/locales/en.json";
import { createDataStub, type Answer } from "../../../tests/stubs/data";
import { FormProviders } from "../../../tests/stubs/providers";
import { uxSchema } from "../../../tests/ux";
import { RelationPicker, type RelationPickerProps } from "./RelationPicker";

beforeAll(() => {
  setMessages("en", english);
});

afterEach(() => {
  cleanup();
});

const OFFLINE = () => Promise.reject(new AdminError("network", 0, "offline"));

function hit(title: string) {
  return { leaf: title, title, content_type: "category", path: null, status: "published" };
}

/** The picker of a category field, with `leaf_search` answered by `search`. */
function renderPicker(search: Answer, props: Partial<RelationPickerProps> = {}) {
  render(
    <FormProviders data={createDataStub({ leaf_search: search })}>
      <RelationPicker
        open
        onClose={() => {}}
        title="Choose category"
        site="demo-en"
        contentTypes={["category"]}
        multiple={false}
        selected={[]}
        self={null}
        capacity={null}
        onPick={() => {}}
        {...props}
      />
    </FormProviders>,
  );
  return userEvent.setup();
}

test("a failed first read shows the error and Try again, never an empty list", async () => {
  let fail = true;
  const user = renderPicker(() =>
    fail ? OFFLINE() : Promise.resolve({ items: [hit("Product")], total: 1, page: 1 }),
  );
  const retry = await screen.findByRole("button", { name: "Try again" });
  expect(screen.getByRole("alert").textContent).toContain("Something went wrong. Try again.");
  expect(screen.queryByText("Nothing found.")).toBeNull();

  fail = false;
  await user.click(retry);
  await screen.findByRole("option", { name: "Product" });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("searchbox", { name: "Search categories" }));
});

test("a failed search drops the rows of the search before it", async () => {
  const user = renderPicker((input) =>
    (input as { q: string }).q === ""
      ? Promise.resolve({ items: [hit("Product")], total: 1, page: 1 })
      : OFFLINE(),
  );
  await screen.findByRole("option", { name: "Product" });

  await user.type(screen.getByRole("searchbox", { name: "Search categories" }), "eng");
  await screen.findByRole("alert");
  expect(screen.queryByRole("option")).toBeNull();
  expect(screen.queryByText("Nothing found.")).toBeNull();
});

test("a failed Show more keeps the rows and reads the same page again", async () => {
  const pages: number[] = [];
  let fail = true;
  const user = renderPicker((input) => {
    const { page } = input as { page: number };
    pages.push(page);
    if (page === 1) return Promise.resolve({ items: [hit("Product")], total: 2, page });
    return fail ? OFFLINE() : Promise.resolve({ items: [hit("Research")], total: 2, page });
  });
  await user.click(await screen.findByRole("button", { name: "Show more" }));
  const retry = await screen.findByRole("button", { name: "Try again" });
  expect(screen.getAllByRole("option")).toHaveLength(1);

  fail = false;
  await user.click(retry);
  await screen.findByRole("option", { name: "Research" });
  expect(screen.getAllByRole("option")).toHaveLength(2);
  expect(pages).toEqual([1, 2, 2]);
});

test("a picker of several counts down what can still be added and takes no more", async () => {
  const picked: string[][] = [];
  const user = renderPicker(
    () => Promise.resolve({ items: ["One", "Two", "Three"].map(hit), total: 3, page: 1 }),
    {
      multiple: true,
      capacity: 2,
      onPick: (rows) => {
        picked.push(rows.map((row) => row.title));
      },
    },
  );
  await user.click(await screen.findByRole("option", { name: "Two" }));
  expect(screen.getByRole("status").textContent).toBe("You can add one more.");
  await user.click(screen.getByRole("option", { name: "One" }));
  expect(screen.getByRole("status").textContent).toBe("You can't add any more.");
  await user.click(screen.getByRole("option", { name: "Three" }));
  expect(screen.getByRole("option", { name: "Three" }).getAttribute("aria-selected")).toBe("false");
  await user.click(screen.getByRole("button", { name: "Add 2" }));
  expect(picked).toEqual([["Two", "One"]]);
});

test("a picker of several types names the type of each row and filters by it", async () => {
  const asked: unknown[] = [];
  const user = renderPicker(
    (input) => {
      asked.push((input as { content_types: string[] }).content_types);
      return Promise.resolve({
        items: [{ ...hit("Product"), path: "/categories/product" }],
        total: 1,
        page: 1,
      });
    },
    { contentTypes: ["category", "article"] },
  );
  expect(await screen.findByText("Category /categories/product")).toBeTruthy();
  await user.click(screen.getByRole("combobox", { name: "Content type" }));
  await user.click(await screen.findByRole("option", { name: "Article" }));
  await screen.findByRole("option", { name: "Product" });
  expect(asked).toEqual([["category", "article"], ["article"]]);
});

test("the create slide-over keeps the picker out of reach and asks before it closes", async () => {
  const type = contentTypeOf(uxSchema, "category");
  if (type === null) throw new Error("category");
  const onClose = vi.fn();
  const onPick = vi.fn();
  const data = createDataStub({
    leaf_search: () => Promise.resolve({ items: [hit("Product")], total: 1, page: 1 }),
  });
  render(
    <FormProviders data={data}>
      {/* The classes that place both layers; the stylesheet is not loaded here. */}
      <style>{".fixed { position: fixed } .inset-0 { inset: 0 } .z-40 { z-index: 40 }"}</style>
      <RelationPicker
        open
        onClose={onClose}
        title="Choose category"
        site="demo-en"
        contentTypes={["category"]}
        multiple={false}
        selected={[]}
        self={null}
        capacity={null}
        onPick={onPick}
        create={{ type, parent: null }}
      />
    </FormProviders>,
  );
  const user = userEvent.setup();
  const option = await screen.findByRole("option", { name: "Product" });
  await user.click(screen.getByRole("button", { name: "Create new category" }));
  const slideOver = await screen.findByRole("dialog", { name: "Create new category" });
  const title = within(slideOver).getByRole("textbox", { name: "Title" });
  await user.type(title, "Seasonal");

  // The slide-over itself may lie over the option here, so look at what is beneath it.
  const { left, top, width, height } = option.getBoundingClientRect();
  const beneath = document
    .elementsFromPoint(left + width / 2, top + height / 2)
    .find((element) => !slideOver.contains(element));
  expect(beneath).toBeDefined();
  expect(option.closest("[role=dialog]")?.contains(beneath as Element)).toBe(false);

  await user.click(beneath as Element);
  const ask = await screen.findByRole("alertdialog", { name: "Discard changes?" });
  await user.click(within(ask).getByRole("button", { name: "Keep editing" }));
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(document.activeElement).toBe(title);
  });
  expect((title as HTMLInputElement).value).toBe("Seasonal");
  expect(onClose).not.toHaveBeenCalled();
  expect(onPick).not.toHaveBeenCalled();
});
