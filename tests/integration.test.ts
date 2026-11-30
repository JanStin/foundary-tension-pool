import { afterEach, expect, it, vi } from "vitest";
import { registerPool, MODULE_ID } from "../src/foundry";
import { initialStore, type PoolStore } from "../src/foundry/controller";
import { mockFoundry } from "./mocks/foundry";

afterEach(() => { document.body.replaceChildren(); });

it("подключает инструмент заметок, запуск, сохранение, виджет и публичный чат", async () => {
  const mock = mockFoundry();
  registerPool(mock.runtime);
  mock.fire("init"); mock.fire("ready"); mock.fire("getSceneControlButtons", mock.controls);
  mock.controls.notes.tools!.tensionPool.onChange();
  await vi.waitFor(() => expect(mock.applications[0].element.textContent).toContain("0 / 6 d6"));
  const button = mock.applications[0].element.querySelector<HTMLButtonElement>('button[aria-label="Добавить 1"]')!;
  button.click();
  await vi.waitFor(() => expect((mock.settings.get("pool") as PoolStore).pool.count).toBe(1));
  expect(mock.messages.size).toBe(2);
  for (const message of mock.messages.values()) {
    expect(message.whisper).toEqual([]);
    expect(message.blind).toBe(false);
  }
  expect(mock.definitions.get("pool")?.scope).toBe("world");
  expect(mock.definitions.get("collapsed")?.scope).toBe("client");
  expect(mock.definitions.get("widgetPosition")?.scope).toBe("client");
});

it("восстанавливает активный виджет игрока и персонально сворачивает его", async () => {
  const mock = mockFoundry();
  const store = initialStore();
  store.pool.active = true; store.pool.count = 3; store.pool.lastRoll = [1, 4]; store.pool.complications = 1;
  mock.settings.set("pool", store);
  mock.settings.set("widgetPosition", { left: 80, top: 90 });
  mock.runtime.game.user = { id: "player", isGM: false };
  registerPool(mock.runtime);
  mock.fire("init"); mock.fire("ready"); mock.fire("getSceneControlButtons", mock.controls);
  await vi.waitFor(() => expect(mock.applications[0].element.textContent).toContain("3 / 6 d6"));
  const element = mock.applications[0].element;
  expect(element.style.left).toBe("80px");
  expect(element.style.top).toBe("90px");
  expect(element.textContent).toContain("Осложнений: 1");
  expect(element.querySelectorAll("button")).toHaveLength(1);
  expect(mock.controls.notes.tools!.tensionPool.visible).toBe(false);
  element.querySelector("button")!.click();
  await vi.waitFor(() => expect(element.querySelector(".is-collapsed")).not.toBeNull());
  expect(mock.settings.get("pool")).toEqual(store);
  expect(mock.runtime.game.settings.set).toHaveBeenCalledWith(MODULE_ID, "collapsed", true);
});

it("отмена запуска не изменяет мир", async () => {
  const mock = mockFoundry();
  vi.mocked(mock.runtime.foundry.applications.api.DialogV2.input).mockResolvedValue(null);
  registerPool(mock.runtime); mock.fire("init"); mock.fire("ready");
  mock.fire("getSceneControlButtons", mock.controls);
  mock.controls.notes.tools!.tensionPool.onChange();
  await vi.waitFor(() => expect(mock.runtime.foundry.applications.api.DialogV2.input).toHaveBeenCalled());
  expect(mock.runtime.game.settings.set).not.toHaveBeenCalled();
});

it("обновление world-настройки обновляет клиентский виджет", async () => {
  const mock = mockFoundry();
  mock.runtime.game.user = { id: "player", isGM: false };
  registerPool(mock.runtime); mock.fire("init"); mock.fire("ready");
  const store = initialStore(); store.pool.active = true; store.pool.count = 4;
  await mock.runtime.game.settings.set(MODULE_ID, "pool", store);
  await vi.waitFor(() => expect(mock.applications[0].element.textContent).toContain("4 / 6 d6"));
  store.pool.active = false;
  await mock.runtime.game.settings.set(MODULE_ID, "pool", store);
  await vi.waitFor(() => expect(mock.applications[0].element.textContent).toBe(""));
});

it("отмена завершения оставляет пул активным", async () => {
  const mock = mockFoundry();
  const store = initialStore(); store.pool.active = true; store.pool.count = 3;
  mock.settings.set("pool", store);
  vi.mocked(mock.runtime.foundry.applications.api.DialogV2.confirm).mockResolvedValue(false);
  registerPool(mock.runtime); mock.fire("init"); mock.fire("ready");
  await vi.waitFor(() => expect(mock.applications[0].element.querySelector('button[aria-label="Завершить активный пул"]')).not.toBeNull());
  mock.applications[0].element.querySelector<HTMLButtonElement>('button[aria-label="Завершить активный пул"]')!.click();
  await vi.waitFor(() => expect(mock.applications[0].element.querySelector("section")?.getAttribute("aria-busy")).toBe("false"));
  expect(mock.settings.get("pool")).toEqual(store);
  expect(mock.messages.size).toBe(0);
});

it("не завершает пул, изменившийся во время подтверждения", async () => {
  const mock = mockFoundry();
  const store = initialStore(); store.pool.active = true;
  mock.settings.set("pool", store);
  let accept!: (value: boolean) => void;
  vi.mocked(mock.runtime.foundry.applications.api.DialogV2.confirm).mockReturnValue(new Promise(resolve => { accept = resolve; }));
  registerPool(mock.runtime); mock.fire("init"); mock.fire("ready");
  await vi.waitFor(() => expect(mock.applications[0].element.querySelector('button[aria-label="Завершить активный пул"]')).not.toBeNull());
  mock.applications[0].element.querySelector<HTMLButtonElement>('button[aria-label="Завершить активный пул"]')!.click();
  store.revision += 1; store.pool.count = 2;
  mock.settings.set("pool", store);
  accept(true);
  await vi.waitFor(() => expect(mock.applications[0].element.textContent).toContain("Пул изменился"));
  expect((mock.settings.get("pool") as PoolStore).pool.active).toBe(true);
  expect(mock.messages.size).toBe(0);
});

it("не теряет pending при отмене создания сообщения сторонним хуком", async () => {
  const mock = mockFoundry();
  vi.mocked(mock.runtime.ChatMessage.create).mockResolvedValue(undefined);
  registerPool(mock.runtime); mock.fire("init"); mock.fire("ready");
  mock.fire("getSceneControlButtons", mock.controls);
  mock.controls.notes.tools!.tensionPool.onChange();
  await vi.waitFor(() => expect(mock.runtime.ui.notifications.error).toHaveBeenCalled());
  expect((mock.settings.get("pool") as PoolStore).pending).not.toBeNull();
  expect((mock.settings.get("pool") as PoolStore).pool.active).toBe(false);
});
