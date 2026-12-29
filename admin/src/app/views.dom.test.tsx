import { render, screen } from "@testing-library/react";
import { beforeAll, expect, test, vi } from "vitest";
import { setMessages } from "../i18n";
import english from "../i18n/locales/en.json";
import { createRouterStub } from "../../tests/stubs/router";
import { RouterContext } from "./adminRouter";
import { LazyView, ViewLoaderContext } from "./Shell";
import { createViewLoader } from "./views";

beforeAll(() => {
  setMessages("en", english);
});

test("AC-ABUILD-20 a chunk that fails to load reloads the page once, then shows the crash screen", async () => {
  const items = new Map<string, string>();
  const storage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
  const location = { reload: vi.fn() };
  let now = 1_000_000;
  const load = createViewLoader({
    importers: {
      "test.view": () =>
        Promise.reject(new TypeError("Failed to fetch dynamically imported module")),
    },
    storage,
    location,
    now: () => now,
  });

  const view = (
    <RouterContext.Provider value={createRouterStub().router}>
      <ViewLoaderContext.Provider value={load}>
        <LazyView view="test.view" props={{}} />
      </ViewLoaderContext.Provider>
    </RouterContext.Provider>
  );
  const first = render(view);
  await vi.waitFor(() => {
    expect(location.reload).toHaveBeenCalledTimes(1);
  });
  first.unmount();

  now += 4000;
  render(view);
  expect(await screen.findByRole("heading", { name: "Something went wrong" })).toBeTruthy();
  expect(location.reload).toHaveBeenCalledTimes(1);
});
