import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import manifest from "../module.json";
import packageInfo from "../package.json";

describe("Манифест модуля", () => {
  it("согласован с пакетом и конфигурацией сборки", () => {
    expect(manifest.id).toBe(packageInfo.name);
    expect(manifest.version).toBe(packageInfo.version);
    expect(manifest.compatibility.minimum).toBe("14");
    expect(manifest.esmodules).toEqual(["scripts/module.js"]);
    for (const path of manifest.styles) expect(existsSync(path)).toBe(true);
  });
});

