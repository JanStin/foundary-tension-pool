// Точка входа сборки Vite (vite.config.ts: build.lib.entry). Реальная логика — в src/foundry/.
import { registerPool } from "./foundry";
import type { FoundryRuntime } from "./foundry/runtime";

registerPool(globalThis as unknown as FoundryRuntime);

export {};
