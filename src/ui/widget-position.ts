export interface WidgetPosition { left: number; top: number }
export interface PositionPreferences {
  read(): unknown;
  save(position: WidgetPosition): Promise<void>;
  error(error: unknown): void;
}

const interactive = "button, input, select, textarea, label, a, summary, [contenteditable], [role=button]";

/** Перемещение только представления клиента; координаты ограничены видимой областью. */
export function attachWidgetPosition(element: HTMLElement, preferences: PositionPreferences) {
  const view = element.ownerDocument.defaultView!;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let position: WidgetPosition | undefined;
  let drag: { id: number; x: number; y: number; start: WidgetPosition; moved: boolean } | undefined;
  let saves = Promise.resolve();

  function apply(point: WidgetPosition): void {
    const rect = element.getBoundingClientRect();
    position = {
      left: Math.max(8, Math.min(point.left, view.innerWidth - rect.width - 8)),
      top: Math.max(8, Math.min(point.top, view.innerHeight - rect.height - 8))
    };
    element.style.left = `${position.left}px`;
    element.style.top = `${position.top}px`;
    element.style.right = "auto";
    element.style.bottom = "auto";
  }
  function save(): void {
    if (!position) return;
    const snapshot = { ...position };
    saves = saves.then(() => preferences.save(snapshot)).catch(preferences.error);
  }
  function finish(commit: boolean): void {
    const previous = drag;
    drag = undefined;
    element.classList.remove("is-dragging");
    if (!previous) return;
    if (element.hasPointerCapture?.(previous.id)) element.releasePointerCapture(previous.id);
    if (!previous.moved) return;
    if (commit) save();
    else apply(previous.start);
  }

  const stored = preferences.read() as Partial<WidgetPosition> | null;
  if (stored && Number.isFinite(stored.left) && Number.isFinite(stored.top)) apply(stored as WidgetPosition);
  element.tabIndex = 0;
  element.setAttribute("aria-label", "Пул напряжения. Перемещение: стрелки клавиатуры или перетаскивание свободного места мышью.");
  element.addEventListener("pointerdown", event => {
    if (drag || event.button !== 0 || event.isPrimary === false || (event.pointerType && event.pointerType !== "mouse")) return;
    if (!(event.target instanceof Element) || event.target.closest(interactive)) return;
    const rect = element.getBoundingClientRect();
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
      start: { left: rect.left, top: rect.top }, moved: false };
    element.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
    element.focus({ preventScroll: true });
  }, options);
  element.addEventListener("pointermove", event => {
    if (!drag || drag.id !== event.pointerId) return;
    if (!(event.buttons & 1)) { finish(true); return; }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    drag.moved = true;
    element.classList.add("is-dragging");
    apply({ left: drag.start.left + dx, top: drag.start.top + dy });
    event.stopPropagation();
  }, options);
  element.addEventListener("pointerup", event => { if (drag?.id === event.pointerId) finish(true); }, options);
  element.addEventListener("pointercancel", event => { if (drag?.id === event.pointerId) finish(false); }, options);
  element.addEventListener("lostpointercapture", event => { if (drag?.id === event.pointerId) finish(false); }, options);
  element.addEventListener("keydown", event => {
    if (event.key === "Escape" && drag) { finish(false); event.preventDefault(); event.stopPropagation(); return; }
    if (event.target !== element || event.ctrlKey || event.metaKey || event.altKey || drag) return;
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction) return;
    const rect = element.getBoundingClientRect();
    const step = event.shiftKey ? 40 : 10;
    apply({ left: rect.left + direction[0] * step, top: rect.top + direction[1] * step });
    save();
    event.preventDefault();
    event.stopPropagation();
  }, options);
  const refresh = () => { if (position && !drag) apply(position); };
  view.addEventListener("resize", refresh, options);
  view.addEventListener("blur", () => finish(false), options);
  return {
    refresh,
    destroy() { finish(false); listeners.abort(); }
  };
}
