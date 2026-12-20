import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export type PackageType = "base" | "loader" | "core" | "gameplay" | "mod";

export const VALID_PACKAGE_TYPES: readonly PackageType[] = [
  "base",
  "loader",
  "core",
  "gameplay",
  "mod",
];

export interface MojangManifestRef {
  version_id: string;
  manifest_url: string;
  patch_hooks: string[];
}

export interface PackageManifest {
  id: string;
  name: string;
  type: PackageType;
  version: string;
  target_version: string;
  description: string;
  author: string;
  license?: string;
  dependencies: string[];
  entrypoint?: string;
  mojang_manifest?: MojangManifestRef;
  download_url?: string;
}

export interface RegistryEntry {
  id: string;
  name: string;
  type: PackageType;
  latest: string;
  target_version: string;
  description: string;
  author: string;
  dependencies: string[];
  sha256: string;
  entrypoint?: string;
  mojang_manifest?: MojangManifestRef;
  download_url?: string;
  updated_at: string;
}

export interface RegistryIndex {
  schema_version: string;
  updated_at: string;
  packages: RegistryEntry[];
}

const PACKAGE_ID_RE = /^[a-z0-9][a-z0-9-]{2,63}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const FORBIDDEN_FILE_NAMES = new Set(["client.jar", "server.jar"]);
const FORBIDDEN_EXTENSIONS = new Set([".class"]);
const FORBIDDEN_NAME_RE = /^minecraft.*\.jar$/i;

export function isValidPackageId(id: string): boolean {
  return PACKAGE_ID_RE.test(id);
}

export function isValidSemver(version: string): boolean {
  return SEMVER_RE.test(version);
}

export function findForbiddenFiles(dir: string): string[] {
  const hits: string[] = [];

  function walk(current: string) {
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === ".git" || entry.name === "node_modules") {
        continue;
      }
      const fullPath = path.join(current, entry.name);
      const relPath = path.relative(dir, fullPath).replace(/\\/g, "/");
      if (entry.isDirectory()) {
        if (relPath === "assets/objects" || relPath.endsWith("/assets/objects")) {
          hits.push(relPath);
          continue;
        }
        walk(fullPath);
        continue;
      }
      const lower = entry.name.toLowerCase();
      const ext = path.extname(lower);
      if (
        FORBIDDEN_FILE_NAMES.has(lower) ||
        FORBIDDEN_EXTENSIONS.has(ext) ||
        FORBIDDEN_NAME_RE.test(lower)
      ) {
        hits.push(relPath);
      }
    }
  }

  walk(dir);
  return hits.sort();
}

export function validateManifest(raw: unknown): string[] {
  const errors: string[] = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return ["Manifest must be a JSON object"];
  }
  const m = raw as Record<string, unknown>;

  if (typeof m.id !== "string" || !isValidPackageId(m.id)) {
    errors.push("id must be 3-64 lowercase alphanumeric characters or hyphens");
  }
  if (typeof m.name !== "string" || m.name.trim().length < 2) {
    errors.push("name must be a non-empty string");
  }
  if (typeof m.type !== "string" || !VALID_PACKAGE_TYPES.includes(m.type as PackageType)) {
    errors.push(`type must be one of: ${VALID_PACKAGE_TYPES.join(", ")}`);
  }
  if (typeof m.version !== "string" || !isValidSemver(m.version)) {
    errors.push("version must follow SemVer (e.g. 0.1.0 or 26.3.0)");
  }
  if (typeof m.target_version !== "string" || m.target_version.trim().length === 0) {
    errors.push("target_version is required (e.g. 26.3)");
  }
  if (typeof m.description !== "string" || m.description.trim().length === 0) {
    errors.push("description is required");
  }
  if (typeof m.author !== "string" || m.author.trim().length === 0) {
    errors.push("author is required");
  }
  if (!Array.isArray(m.dependencies) || !m.dependencies.every((d) => typeof d === "string")) {
    errors.push("dependencies must be an array of package id strings");
  }

  if (m.type === "base") {
    const mm = m.mojang_manifest as Record<string, unknown> | undefined;
    if (!mm || typeof mm !== "object") {
      errors.push("base packages must define mojang_manifest (EULA-safe version reference)");
    } else {
      if (typeof mm.version_id !== "string" || !mm.version_id.trim()) {
        errors.push("mojang_manifest.version_id is required");
      }
      if (typeof mm.manifest_url !== "string" || !mm.manifest_url.startsWith("https://")) {
        errors.push("mojang_manifest.manifest_url must be an https:// URL");
      }
      if (!Array.isArray(mm.patch_hooks) || !mm.patch_hooks.every((h) => typeof h === "string")) {
        errors.push("mojang_manifest.patch_hooks must be an array of strings");
      }
    }
  }

  return errors;
}

export function computePackageSha256(dir: string): string {
  const hash = crypto.createHash("sha256");
  const files: string[] = [];

  function walk(current: string) {
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === ".git" || entry.name === "node_modules") {
        continue;
      }
      const fullPath = path.join(current, entry.name);
      const rel = path.relative(dir, fullPath).replace(/\\/g, "/");
      // Exclude generated release metadata so repeated publishes produce stable hashes
      if (rel === "metadata.json" || rel.startsWith("releases/")) {
        continue;
      }
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        files.push(rel);
      }
    }
  }

  walk(dir);
  files.sort();

  for (const rel of files) {
    const content = fs.readFileSync(path.join(dir, rel));
    hash.update(rel);
    hash.update("\0");
    hash.update(content);
    hash.update("\0");
  }

  return hash.digest("hex");
}
