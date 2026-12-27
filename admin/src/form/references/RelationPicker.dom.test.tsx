import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, expect, test } from "vitest";
import { AdminError } from "../../data/errors";
import { setMessages } from "../../i18n";
import english from "../../i18n/locales/en.json";
import { createDataStub, type Answer } from "../../../tests/stubs/data";
import { FormProviders } from "../../../tests/stubs/providers";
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
