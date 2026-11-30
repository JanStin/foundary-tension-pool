import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, expect, it } from "vitest";
import { createPoolApplication } from "../src/ui/pool-application";
import { mockFoundry } from "./mocks/foundry";

afterEach(() => {
  document.body.replaceChildren();
  document.head.querySelector("style[data-pool-test]")?.remove();
});

it("вставляет HUD отдельно от интерфейса и исключает его из потока CSS", async () => {
  const style = document.createElement("style");
  style.dataset.poolTest = "";
  style.textContent = readFileSync(resolve("styles/module.css"), "utf8");
  document.head.append(style);
  document.body.innerHTML = '<main id="interface"><aside id="ui-right">Чат</aside></main>';
  const originalInterface = document.querySelector("#interface")!.outerHTML;
  const mock = mockFoundry();
  let state = { active: true, count: 3, maximum: 6, collapsed: false };
  const app = createPoolApplication(mock.runtime.foundry.applications.api.ApplicationV2, () => state, {
    isGM: () => false, add: async () => {}, reset: async () => {}, confirmReset: async () => false,
    toggleCollapsed: async () => {}
  });
  await app.refresh();
  const element = document.getElementById("tension-pool-widget")!;
  expect(element.parentElement).toBe(document.body);
  expect(getComputedStyle(element).position).toBe("fixed");
  expect(getComputedStyle(element).pointerEvents).toBe("auto");
  expect(element.querySelector("section")!.hidden).toBe(false);
  expect(element.textContent).toContain("3 / 6 d6");
  expect(document.querySelector("#interface")!.outerHTML).toBe(originalInterface);

  state = { ...state, count: 4, collapsed: true };
  await app.refresh();
  expect(document.querySelectorAll("#tension-pool-widget")).toHaveLength(1);
  expect(element.textContent).toContain("4 / 6 d6");
  expect(element.querySelector(".is-collapsed")).not.toBeNull();
  expect(document.querySelector("#interface")!.outerHTML).toBe(originalInterface);

  state = { ...state, active: false };
  await app.refresh();
  expect(document.getElementById("tension-pool-widget")).toBeNull();
  state = { ...state, active: true };
  await app.refresh();
  expect(document.querySelectorAll("#tension-pool-widget")).toHaveLength(1);
  expect(element.parentElement).toBe(document.body);
});
