import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The macOS app uses the Job Radar icon (desktop-app spec "App icon"; app-icon change, D7).
describe("app icon in the build configuration", () => {
  const desktop = join(import.meta.dirname, "..");
  const config = JSON.parse(readFileSync(join(desktop, "electron-builder.json"), "utf8")) as {
    directories: { buildResources: string };
    mac: { icon?: string };
  };

  it("names an icon that exists under buildResources and is an icns file", () => {
    expect(config.mac.icon).toBe("icon.icns");
    const icns = readFileSync(join(desktop, config.directories.buildResources, config.mac.icon!));
    expect(icns.toString("ascii", 0, 4)).toBe("icns");
    expect(icns.readUInt32BE(4)).toBe(icns.length);
  });
});
