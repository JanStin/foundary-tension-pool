import { vi } from "vitest";
import type { FoundryRuntime, SceneControls } from "../../src/foundry/runtime";

export function mockFoundry() {
  const callbacks = new Map<string, Function[]>();
  const settings = new Map<string, unknown>();
  const definitions = new Map<string, Record<string, unknown>>();
  const messages = new Map<string, Record<string, unknown>>();
  const applications: MockApplication[] = [];
  class MockApplication {
    element = document.createElement("div");
    constructor() {
      const options = (this.constructor as unknown as { DEFAULT_OPTIONS?: { id?: string; classes?: string[] } }).DEFAULT_OPTIONS;
      this.element.id = options?.id ?? "";
      this.element.className = options?.classes?.join(" ") ?? "";
      applications.push(this);
    }
    async render() {
      const app = this as unknown as {
        _renderHTML(): Promise<HTMLElement>;
        _replaceHTML(result: HTMLElement, content: HTMLElement): void;
        _insertElement?(element: HTMLElement): Promise<void>;
      };
      app._replaceHTML(await app._renderHTML(), this.element);
      if (!this.element.isConnected) await app._insertElement?.(this.element);
      return this;
    }
    async close() { this.element.replaceChildren(); this.element.remove(); return this; }
  }
  const on = (event: string, callback: Function) => { callbacks.set(event, [...(callbacks.get(event) ?? []), callback]); };
  let id = 0;
  const runtime: FoundryRuntime = {
    Hooks: { once: on, on },
    game: {
      user: { id: "gm", isGM: true }, users: { activeGM: { id: "gm" } },
      settings: {
        register: (_module, key, options) => { definitions.set(key, options); if (!settings.has(key)) settings.set(key, structuredClone(options.default)); },
        get: (_module, key) => structuredClone(settings.get(key)),
        set: vi.fn(async (_module, key, value) => {
          settings.set(key, structuredClone(value));
          (definitions.get(key)?.onChange as (() => void))?.();
        })
      }, messages
    },
    ui: { notifications: { error: vi.fn() } },
    ChatMessage: { create: vi.fn(async data => { messages.set(String(data._id), data); return data; }) },
    foundry: {
      utils: { randomID: () => String(++id).padStart(16, "0") },
      applications: { api: {
        ApplicationV2: MockApplication,
        DialogV2: { input: vi.fn(async () => ({ mode: "accumulate", maximum: 6 })), confirm: vi.fn(async () => true) }
      } },
      dice: { Roll: class {
        dice: { results: { result: number }[] }[];
        constructor(formula: string) { this.dice = [{ results: Array.from({ length: Number(formula.split("d")[0]) }, () => ({ result: 2 })) }]; }
        async evaluate() {}
        async toMessage() { return { rolls: ["evaluated"] }; }
      } }
    }
  };
  const fire = (event: string, ...args: unknown[]) => { for (const callback of callbacks.get(event) ?? []) callback(...args); };
  const controls: SceneControls = { notes: { tools: {} } };
  return { runtime, fire, settings, messages, applications, controls, definitions };
}
