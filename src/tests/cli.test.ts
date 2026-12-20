import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { createPackage } from "../commands/create.js";
import { publishPackage } from "../commands/publish.js";
import { validatePackage } from "../commands/validate.js";
import type { RegistryIndex } from "../schema.js";

describe("fpixel-packages-cli", () => {
  it("scaffolds, validates, blocks Mojang binaries, and publishes with SHA-256", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fpixel-pkg-test-"));
    try {
      const baseDir = path.join(tmp, "packages", "fpixel-minecraft-base");
      const registryDir = path.join(tmp, "registry");

      // Create base package
      createPackage({
        id: "fpixel-minecraft-base",
        name: "FPixel Minecraft Base",
        type: "base",
        version: "26.3.0",
        targetVersion: "26.3",
        description: "Official Mojang manifest reference for 26.3",
        outDir: baseDir,
      });

      const validRes = validatePackage(baseDir);
      assert.equal(validRes.valid, true);
      assert.equal(validRes.manifest?.type, "base");
      assert.equal(validRes.manifest?.mojang_manifest?.version_id, "26.3");

      // Forbidden Mojang binary must fail EULA validation
      const jarPath = path.join(baseDir, "client.jar");
      fs.writeFileSync(jarPath, "not-allowed");
      const blockedRes = validatePackage(baseDir);
      assert.equal(blockedRes.valid, false);
      assert.ok(blockedRes.errors.some((e) => e.includes("EULA violation") && e.includes("client.jar")));
      fs.unlinkSync(jarPath);

      // Publish updates registry.json with SHA-256 and release metadata
      const pub = publishPackage(baseDir, registryDir);
      assert.match(pub.entry.sha256, /^[a-f0-9]{64}$/);
      assert.ok(fs.existsSync(pub.registryPath));
      assert.ok(fs.existsSync(pub.metadataPath));
      assert.ok(fs.existsSync(pub.releasePath));

      const index = JSON.parse(fs.readFileSync(pub.registryPath, "utf8")) as RegistryIndex;
      assert.equal(index.packages.length, 1);
      assert.equal(index.packages[0].id, "fpixel-minecraft-base");
      assert.equal(index.packages[0].sha256, pub.entry.sha256);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
