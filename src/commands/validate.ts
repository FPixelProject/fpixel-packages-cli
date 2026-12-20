import fs from "node:fs";
import path from "node:path";
import { findForbiddenFiles, validateManifest, type PackageManifest } from "../schema.js";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  manifest?: PackageManifest;
}

export function validatePackage(packageDir: string): ValidationResult {
  const errors: string[] = [];
  const manifestPath = path.join(packageDir, "fpixel-package.json");

  if (!fs.existsSync(packageDir) || !fs.statSync(packageDir).isDirectory()) {
    return { valid: false, errors: [`Package directory not found: ${packageDir}`] };
  }
  if (!fs.existsSync(manifestPath)) {
    return { valid: false, errors: [`Missing fpixel-package.json in ${packageDir}`] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch (err) {
    return {
      valid: false,
      errors: [`Invalid JSON in fpixel-package.json: ${err instanceof Error ? err.message : String(err)}`],
    };
  }

  errors.push(...validateManifest(parsed));

  const forbidden = findForbiddenFiles(packageDir);
  if (forbidden.length > 0) {
    for (const file of forbidden) {
      errors.push(`EULA violation: forbidden Mojang/bytecode file detected (${file})`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    manifest: parsed as PackageManifest,
  };
}
