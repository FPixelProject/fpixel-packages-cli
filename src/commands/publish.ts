import fs from "node:fs";
import path from "node:path";
import {
  computePackageSha256,
  type RegistryEntry,
  type RegistryIndex,
} from "../schema.js";
import { validatePackage } from "./validate.js";

export interface PublishResult {
  entry: RegistryEntry;
  registryPath: string;
  metadataPath: string;
  releasePath: string;
}

export function publishPackage(packageDir: string, registryDir: string): PublishResult {
  const validation = validatePackage(packageDir);
  if (!validation.valid || !validation.manifest) {
    throw new Error(`Package validation failed:\n- ${validation.errors.join("\n- ")}`);
  }

  const manifest = validation.manifest;
  const sha256 = computePackageSha256(packageDir);
  const now = new Date().toISOString();

  const entry: RegistryEntry = {
    id: manifest.id,
    name: manifest.name,
    type: manifest.type,
    latest: manifest.version,
    target_version: manifest.target_version,
    description: manifest.description,
    author: manifest.author,
    dependencies: manifest.dependencies,
    sha256,
    ...(manifest.entrypoint ? { entrypoint: manifest.entrypoint } : {}),
    ...(manifest.mojang_manifest ? { mojang_manifest: manifest.mojang_manifest } : {}),
    ...(manifest.download_url ? { download_url: manifest.download_url } : {}),
    updated_at: now,
  };

  fs.mkdirSync(registryDir, { recursive: true });
  const registryPath = path.join(registryDir, "registry.json");

  let index: RegistryIndex = {
    schema_version: "1.0.0",
    updated_at: now,
    packages: [],
  };
  if (fs.existsSync(registryPath)) {
    index = JSON.parse(fs.readFileSync(registryPath, "utf8")) as RegistryIndex;
    if (!Array.isArray(index.packages)) {
      index.packages = [];
    }
  }

  const existingIdx = index.packages.findIndex((p) => p.id === entry.id);
  if (existingIdx >= 0) {
    index.packages[existingIdx] = entry;
  } else {
    index.packages.push(entry);
  }
  index.packages.sort((a, b) => a.id.localeCompare(b.id));
  index.updated_at = now;

  fs.writeFileSync(registryPath, `${JSON.stringify(index, null, 2)}\n`, "utf8");

  const pkgOutDir = path.join(registryDir, "packages", manifest.id);
  const releasesDir = path.join(pkgOutDir, "releases");
  fs.mkdirSync(releasesDir, { recursive: true });

  const metadataPath = path.join(pkgOutDir, "metadata.json");
  fs.writeFileSync(metadataPath, `${JSON.stringify(entry, null, 2)}\n`, "utf8");

  const releasePath = path.join(releasesDir, `${manifest.version}.json`);
  fs.writeFileSync(
    releasePath,
    `${JSON.stringify(
      {
        id: manifest.id,
        version: manifest.version,
        type: manifest.type,
        target_version: manifest.target_version,
        sha256,
        dependencies: manifest.dependencies,
        ...(manifest.entrypoint ? { entrypoint: manifest.entrypoint } : {}),
        ...(manifest.mojang_manifest ? { mojang_manifest: manifest.mojang_manifest } : {}),
        ...(manifest.download_url ? { download_url: manifest.download_url } : {}),
        published_at: now,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );

  return { entry, registryPath, metadataPath, releasePath };
}
