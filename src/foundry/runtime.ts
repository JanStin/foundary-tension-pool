import type { ApplicationV2Base } from "../ui/pool-application";

export interface SceneTool {
  name: string;
  title: string;
  icon: string;
  order: number;
  button: boolean;
  visible: boolean;
  onChange(): void;
}
export type SceneControls = Record<string, { tools?: Record<string, SceneTool> }>;

/** Только используемая часть официального API Foundry VTT 14. */
export interface FoundryRuntime {
  Hooks: {
    once(event: string, callback: () => void): void;
    on(event: "getSceneControlButtons", callback: (controls: SceneControls) => void): void;
    on(event: "userConnected" | "updateUser", callback: () => void): void;
  };
  game: {
    user: { id: string; isGM: boolean };
    users: { activeGM: { id: string } | null };
    settings: {
      register(module: string, key: string, options: Record<string, unknown>): void;
      get(module: string, key: string): unknown;
      set(module: string, key: string, value: unknown): Promise<unknown>;
    };
    messages: { has(id: string): boolean };
  };
  ui: { notifications: { error(message: string): void } };
  foundry: {
    applications: { api: {
      ApplicationV2: ApplicationV2Base;
      DialogV2: {
        input(options: Record<string, unknown>): Promise<Record<string, unknown> | null>;
        confirm(options: Record<string, unknown>): Promise<boolean>;
      };
    } };
    utils: { randomID(): string };
    dice: { Roll: new(formula: string) => {
      evaluate(): Promise<void>;
      dice: { results: { result: number; active?: boolean }[] }[];
      toMessage(data: Record<string, unknown>, options: { create: false; messageMode: "public" }): Promise<Record<string, unknown>>;
    } };
  };
  ChatMessage: {
    create(data: Record<string, unknown>, options: { keepId: true }): Promise<unknown>;
  };
}
