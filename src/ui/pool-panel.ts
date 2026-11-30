export interface PoolView {
  active: boolean;
  count: number;
  maximum: number;
  complications?: number;
  lastRoll?: number[];
  collapsed?: boolean;
  pending?: boolean;
}

export interface PoolActions {
  isGM(): boolean;
  add(count: number): Promise<void>;
  reset(): Promise<void>;
  confirmReset(): Promise<boolean>;
  finish?(): Promise<void>;
  confirmFinish?(): Promise<boolean>;
  canWrite?(): boolean;
  toggleCollapsed?(): Promise<void>;
  recover?(): Promise<void>;
}

/** Представление не изменяет состояние мира: операции предоставляет слой Foundry. */
export function createPoolPanel(state: PoolView, actions: PoolActions): HTMLElement {
  const panel = document.createElement("section");
  panel.className = "tension-pool-panel";
  panel.setAttribute("aria-label", "Пул напряжения");
  panel.hidden = !state.active;
  const title = document.createElement("h2");
  title.textContent = "Напряжение";
  const count = document.createElement("p");
  count.className = "tension-pool-count";
  count.setAttribute("role", "status");
  count.textContent = `${state.count} / ${state.maximum} d6`;
  const header = document.createElement("div");
  header.className = "tension-pool-header";
  header.title = "Перетащите за свободное место, чтобы переместить виджет";
  header.append(title, count);
  panel.append(header);
  if (!state.active) return panel;
  if (actions.toggleCollapsed) {
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "tension-pool-toggle";
    const name = state.collapsed ? "Развернуть" : "Свернуть";
    toggle.setAttribute("aria-label", name);
    toggle.title = name;
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 16 16");
    icon.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", state.collapsed ? "M4 6 8 10 12 6" : "M4 10 8 6 12 10");
    icon.append(path);
    toggle.append(icon);
    toggle.setAttribute("aria-expanded", String(!state.collapsed));
    toggle.addEventListener("click", async () => {
      toggle.disabled = true;
      try { await actions.toggleCollapsed!(); }
      catch { toggle.setAttribute("aria-label", "Повторить сворачивание"); toggle.title = "Повторить сворачивание"; }
      finally { toggle.disabled = false; }
    });
    header.append(toggle);
  }
  if (state.collapsed) {
    panel.classList.add("is-collapsed");
    return panel;
  }
  const results = document.createElement("p");
  const roll = document.createElement("span");
  roll.textContent = `Бросок: ${state.lastRoll?.length ? state.lastRoll.join(", ") : "—"}`;
  const complications = document.createElement("span");
  complications.textContent = `Осложнений: ${state.complications ?? 0}`;
  results.append(roll, complications);
  results.className = "tension-pool-results";
  panel.append(results);
  if (!actions.isGM()) return panel;

  const controls = document.createElement("fieldset");
  const legend = document.createElement("legend");
  legend.textContent = "Управление пулом";
  controls.append(legend);
  const feedback = document.createElement("p");
  feedback.className = "tension-pool-feedback";
  feedback.setAttribute("role", "status");
  let pending = false;
  async function run(operation: () => Promise<void>): Promise<void> {
    if (pending || !actions.isGM() || actions.canWrite?.() === false) return;
    pending = true;
    controls.disabled = true;
    panel.setAttribute("aria-busy", "true");
    feedback.textContent = "Выполняется…";
    try {
      await operation();
      feedback.textContent = "";
    } catch (error) {
      feedback.textContent = error instanceof Error ? error.message : "Операция не выполнена. Проверьте состояние пула перед повтором.";
    } finally {
      pending = false;
      controls.disabled = actions.canWrite?.() === false;
      panel.setAttribute("aria-busy", "false");
    }
  }
  if (state.pending && actions.recover) {
    controls.append(button("Восстановить операцию", actions.recover));
    feedback.textContent = "Публикация операции не завершена. Восстановление использует прежний результат броска.";
    controls.disabled = actions.canWrite?.() === false;
    panel.append(controls, feedback);
    return panel;
  }
  function button(text: string, operation: () => Promise<void>, compact = text): HTMLButtonElement {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = compact;
    element.setAttribute("aria-label", text);
    element.title = text;
    element.addEventListener("click", () => { void run(operation); });
    return element;
  }
  const label = document.createElement("label");
  label.textContent = "N";
  label.title = "Количество кубиков";
  const input = document.createElement("input");
  input.type = "number";
  input.min = "1";
  input.step = "1";
  input.value = "1";
  input.required = true;
  input.setAttribute("aria-label", "Количество кубиков");
  label.append(input);
  controls.append(button("Добавить 1", () => actions.add(1), "+1"), label,
    button("Добавить N", async () => {
      const value = input.valueAsNumber;
      if (!Number.isSafeInteger(value) || value < 1) {
        throw new Error("Количество должно быть положительным целым числом.");
      }
      await actions.add(value);
    }, "+N"), button("Сбросить пул", async () => {
      if (await actions.confirmReset() && actions.isGM()) await actions.reset();
    }, "Сброс"));
  if (actions.finish && actions.confirmFinish) {
    controls.append(button("Завершить активный пул", async () => {
      if (await actions.confirmFinish!() && actions.isGM()) await actions.finish!();
    }, "Завершить"));
  }
  controls.disabled = actions.canWrite?.() === false;
  if (controls.disabled) feedback.textContent = "Управление доступно активному мастеру Foundry.";
  input.addEventListener("input", () => {
    input.setCustomValidity(Number.isSafeInteger(input.valueAsNumber) && input.valueAsNumber > 0
      ? "" : "Введите положительное целое число.");
  });
  panel.append(controls, feedback);
  return panel;
}
