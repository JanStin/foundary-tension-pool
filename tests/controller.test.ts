import { describe, expect, it, vi } from "vitest";
import { initialStore, PoolController, type PoolPort } from "../src/foundry/controller";

function setup() {
  let state = initialStore();
  const messages = new Map<string, unknown>();
  let sequence = 0;
  const port: PoolPort = {
    canWrite: vi.fn(() => true), read: () => structuredClone(state),
    save: vi.fn(async value => { state = structuredClone(value); }),
    id: () => String(++sequence),
    roll: vi.fn(async count => ({ results: Array<number>(count).fill(2), message: { rolls: ["test"] } })),
    publish: vi.fn(async (id, message) => { if (!messages.has(id)) messages.set(id, message); })
  };
  return { port, controller: new PoolController(port), messages };
}

describe("Операции мира", () => {
  it("сохраняет накопление без броска и публикует добавление", async () => {
    const { port, controller, messages } = setup();
    await controller.start("accumulate", 6);
    await controller.add(2);
    expect(port.read().pool.count).toBe(2);
    expect(port.roll).not.toHaveBeenCalled();
    expect(messages.size).toBe(2);
  });
  it("считает одно осложнение за проверку, даже при нескольких единицах", async () => {
    const { port, controller } = setup();
    vi.mocked(port.roll).mockResolvedValue({ results: [1, 1], message: {} });
    await controller.start("check", 6);
    await controller.add(2);
    expect(port.read().pool).toMatchObject({ count: 0, complications: 1, lastRoll: [1, 1] });
    await controller.reset();
    expect(port.read().pool.complications).toBe(1);
    await controller.finish();
    await controller.start("check", 6);
    expect(port.read().pool.complications).toBe(0);
  });
  it("не меняет режим и максимум активного пула", async () => {
    const { controller, port } = setup();
    await controller.start("check", 6);
    await expect(controller.start("accumulate", 2)).rejects.toThrow("Сначала завершите");
    expect(port.read().pool).toMatchObject({ mode: "check", maximum: 6 });
  });
  it("запрещает изменения игроку и второму мастеру", async () => {
    const { controller, port } = setup();
    vi.mocked(port.canWrite).mockReturnValue(false);
    await expect(controller.start("check", 6)).rejects.toThrow("активному мастеру");
    expect(port.save).not.toHaveBeenCalled();
    expect(port.roll).not.toHaveBeenCalled();
  });
  it("блокирует параллельные действия", async () => {
    const { controller, port } = setup();
    await controller.start("check", 6);
    let release!: () => void;
    vi.mocked(port.roll).mockImplementation(async () => {
      await new Promise<void>(resolve => { release = resolve; });
      return { results: [2], message: {} };
    });
    const first = controller.add(1);
    await expect(controller.add(1)).rejects.toThrow("ещё выполняется");
    release();
    await first;
    expect(port.read().pool.count).toBe(1);
  });
  it("после ошибки чата восстанавливает сохранённый бросок без нового добавления", async () => {
    const { controller, port } = setup();
    await controller.start("check", 6);
    vi.mocked(port.publish).mockRejectedValueOnce(new Error("offline"));
    await expect(controller.add(1)).rejects.toThrow("offline");
    expect(port.read().pending).not.toBeNull();
    const reloaded = new PoolController(port);
    await expect(reloaded.add(1)).rejects.toThrow("восстановлена");
    expect(port.roll).toHaveBeenCalledTimes(1);
    expect(port.read().pool.count).toBe(1);
    expect(port.read().pending).toBeNull();
  });
  it("не дублирует чат при ошибке финального сохранения", async () => {
    const { controller, port, messages } = setup();
    await controller.start("check", 6);
    const save = vi.mocked(port.save).getMockImplementation()!;
    vi.mocked(port.save).mockImplementationOnce(save).mockRejectedValueOnce(new Error("save failed"));
    await expect(controller.add(1)).rejects.toThrow("save failed");
    await controller.recover();
    expect(messages.size).toBe(2);
    expect(port.read().pool.count).toBe(1);
    expect(port.roll).toHaveBeenCalledTimes(1);
  });
  it("не публикует результат, если запись намерения не удалась", async () => {
    const { controller, port, messages } = setup();
    await controller.start("check", 6);
    vi.mocked(port.save).mockRejectedValueOnce(new Error("save failed"));
    await expect(controller.add(1)).rejects.toThrow("save failed");
    expect(messages.size).toBe(1);
    expect(port.read().pool.count).toBe(0);
  });
});
