import { describe, expect, it, vi } from "vitest";
import { createPoolPanel, type PoolActions } from "../src/ui/pool-panel";

const state = { active: true, count: 3, maximum: 6 };
function setup(isGM = true) {
  const actions: PoolActions = {
    isGM: vi.fn(() => isGM), add: vi.fn(async () => {}),
    reset: vi.fn(async () => {}), confirmReset: vi.fn(async () => true)
  };
  const panel = createPoolPanel(state, actions);
  const buttons = panel.querySelectorAll("button");
  return { actions, panel, buttons };
}
describe("Панель пула", () => {
  it("сохраняет полные доступные имена компактных кнопок", () => {
    const { buttons, panel } = setup();
    expect(buttons[0].textContent).toBe("+1");
    expect(buttons[0].getAttribute("aria-label")).toBe("Добавить 1");
    expect(buttons[1].getAttribute("aria-label")).toBe("Добавить N");
    expect(panel.querySelector("input")!.getAttribute("aria-label")).toBe("Количество кубиков");
  });
  it("показывает игроку только счётчик", () => {
    const { panel } = setup(false);
    expect(panel.textContent).toContain("3 / 6 d6");
    expect(panel.querySelector("button, input, [tabindex]")).toBeNull();
  });
  it("скрывает неактивный пул", () => {
    expect(createPoolPanel({ ...state, active: false }, setup().actions).hidden).toBe(true);
  });
  it("повторно проверяет права при действии", () => {
    const { actions, buttons } = setup();
    vi.mocked(actions.isGM).mockReturnValue(false);
    buttons[0].click();
    expect(actions.add).not.toHaveBeenCalled();
  });
  it("не отправляет дробное N", async () => {
    const { panel, actions, buttons } = setup();
    panel.querySelector("input")!.value = "1.5";
    buttons[1].click();
    await vi.waitFor(() => expect(panel.getAttribute("aria-busy")).toBe("false"));
    expect(actions.add).not.toHaveBeenCalled();
  });
  it("блокирует повторное действие до завершения", async () => {
    const { actions, buttons, panel } = setup();
    let finish!: () => void;
    vi.mocked(actions.add).mockReturnValue(new Promise<void>(resolve => { finish = resolve; }));
    buttons[0].click();
    buttons[0].click();
    expect(actions.add).toHaveBeenCalledTimes(1);
    finish();
    await vi.waitFor(() => expect(panel.getAttribute("aria-busy")).toBe("false"));
  });
  it("отмена подтверждения сохраняет пул", async () => {
    const { actions, buttons, panel } = setup();
    vi.mocked(actions.confirmReset).mockResolvedValue(false);
    buttons[2].click();
    await vi.waitFor(() => expect(panel.getAttribute("aria-busy")).toBe("false"));
    expect(actions.reset).not.toHaveBeenCalled();
  });
});
