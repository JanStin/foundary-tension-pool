import { afterEach, expect, it, vi } from "vitest";
import { attachWidgetPosition } from "../src/ui/widget-position";

const cleanup: (() => void)[] = [];
afterEach(() => { cleanup.splice(0).forEach(stop => stop()); document.body.replaceChildren(); });

function setup(stored: unknown = {}) {
  const element = document.createElement("div");
  element.innerHTML = '<section><p>Пул</p><button><span>+1</span></button><label>N<input type="number"></label></section>';
  document.body.append(element);
  let captured: number | undefined;
  element.setPointerCapture = vi.fn(id => { captured = id; });
  element.hasPointerCapture = id => captured === id;
  element.releasePointerCapture = vi.fn(() => { captured = undefined; });
  vi.spyOn(element, "getBoundingClientRect").mockImplementation(() => ({
    left: parseFloat(element.style.left) || 100, top: parseFloat(element.style.top) || 100,
    width: 320, height: 120, right: 420, bottom: 220, x: 100, y: 100, toJSON: () => ({})
  }));
  const preferences = { read: () => stored, save: vi.fn(async () => {}), error: vi.fn() };
  const movement = attachWidgetPosition(element, preferences);
  cleanup.push(movement.destroy);
  return { element, preferences, movement };
}

function pointer(target: Element, type: string, x: number, y: number, button = 0, id = 1) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button, buttons: type === "pointerup" ? 0 : 1 });
  Object.defineProperties(event, { pointerId: { value: id }, pointerType: { value: "mouse" }, isPrimary: { value: true } });
  target.dispatchEvent(event);
}

it("перетаскивает за свободную область и сохраняет только после отпускания", async () => {
  const { element, preferences } = setup();
  pointer(element.querySelector("p")!, "pointerdown", 110, 110);
  pointer(element, "pointermove", 160, 140);
  expect(element.style.left).toBe("150px");
  expect(element.style.top).toBe("130px");
  expect(element.style.bottom).toBe("auto");
  expect(preferences.save).not.toHaveBeenCalled();
  pointer(element, "pointerup", 160, 140);
  await vi.waitFor(() => expect(preferences.save).toHaveBeenCalledExactlyOnceWith({ left: 150, top: 130 }));
  expect(element.classList.contains("is-dragging")).toBe(false);
});

it("не перехватывает кнопки, поле N, подпись и правую кнопку мыши", () => {
  const { element } = setup();
  for (const selector of ["button span", "input", "label"]) {
    pointer(element.querySelector(selector)!, "pointerdown", 110, 110);
    pointer(element, "pointermove", 160, 140);
    pointer(element, "pointerup", 160, 140);
  }
  pointer(element, "pointerdown", 110, 110, 2);
  pointer(element, "pointermove", 160, 140);
  expect(element.style.left).toBe("");
  expect(element.setPointerCapture).not.toHaveBeenCalled();
});

it("не сохраняет обычный щелчок и игнорирует другой указатель", () => {
  const { element, preferences } = setup();
  pointer(element, "pointerdown", 110, 110);
  pointer(element, "pointermove", 111, 111);
  pointer(element, "pointermove", 900, 900, 0, 2);
  pointer(element, "pointerup", 111, 111);
  expect(element.style.left).toBe("");
  expect(preferences.save).not.toHaveBeenCalled();
});

it.each(["pointercancel", "lostpointercapture"])("откатывает позицию при %s", type => {
  const { element, preferences } = setup();
  pointer(element, "pointerdown", 110, 110);
  pointer(element, "pointermove", 200, 200);
  pointer(element, type, 200, 200);
  expect(element.style.left).toBe("100px");
  expect(element.style.top).toBe("100px");
  expect(preferences.save).not.toHaveBeenCalled();
});

it("ограничивает восстановленные координаты экраном и повторно ограничивает после изменения размера", () => {
  const { element, movement } = setup({ left: 99999, top: -100 });
  expect(parseFloat(element.style.left)).toBe(window.innerWidth - 328);
  expect(element.style.top).toBe("8px");
  vi.mocked(element.getBoundingClientRect).mockReturnValue({ width: 500, height: 200 } as DOMRect);
  window.dispatchEvent(new Event("resize"));
  expect(parseFloat(element.style.left)).toBe(window.innerWidth - 508);
  movement.destroy();
  pointer(element, "pointerdown", 100, 100);
  expect(element.setPointerCapture).not.toHaveBeenCalled();
});

it("предоставляет клавиатурное перемещение, не перехватывая стрелки поля N", async () => {
  const { element, preferences } = setup();
  element.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  await vi.waitFor(() => expect(preferences.save).toHaveBeenCalledWith({ left: 110, top: 100 }));
  element.querySelector("input")!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  expect(preferences.save).toHaveBeenCalledTimes(1);
});

it("показывает ошибку сохранения и сохраняет возможность перемещения", async () => {
  const { element, preferences } = setup();
  preferences.save.mockRejectedValueOnce(new Error("storage"));
  element.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
  await vi.waitFor(() => expect(preferences.error).toHaveBeenCalled());
  element.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
  await vi.waitFor(() => expect(preferences.save).toHaveBeenCalledTimes(2));
});
