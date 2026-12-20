import fs from "node:fs";
import path from "node:path";
import {
  isValidPackageId,
  isValidSemver,
  VALID_PACKAGE_TYPES,
  type PackageManifest,
  type PackageType,
} from "../schema.js";

export interface CreateOptions {
  id: string;
  name?: string;
  type?: string;
  version?: string;
  targetVersion?: string;
  description?: string;
  author?: string;
  outDir: string;
}

export function createPackage(options: CreateOptions): { manifestPath: string; manifest: PackageManifest } {
  const id = options.id.trim();
  const type = (options.type ?? "mod").trim() as PackageType;
  const version = (options.version ?? "0.1.0").trim();
  const targetVersion = (options.targetVersion ?? "26.3").trim();
  const name = (options.name ?? id).trim();
  const description = (options.description ?? `FPixel v3 ${type} package`).trim();
  const author = (options.author ?? "FPixelProject").trim();

  if (!isValidPackageId(id)) {
    throw new Error(`Invalid package id "${id}" (use 3-64 lowercase letters, digits, or hyphens)`);
  }
  if (!VALID_PACKAGE_TYPES.includes(type)) {
    throw new Error(`Invalid package type "${type}" (expected one of: ${VALID_PACKAGE_TYPES.join(", ")})`);
  }
  if (!isValidSemver(version)) {
    throw new Error(`Invalid SemVer version "${version}"`);
  }

  fs.mkdirSync(options.outDir, { recursive: true });

  const manifest: PackageManifest = {
    id,
    name,
    type,
    version,
    target_version: targetVersion,
    description,
    author,
    license: "MIT",
    dependencies: type === "base" ? [] : ["fpixel-minecraft-base"],
    ...(type === "base"
      ? {
          mojang_manifest: {
            version_id: targetVersion,
            manifest_url: "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json",
            patch_hooks: ["fpixel-package-loader:pre-launch", "fpixel-package-loader:lua-runtime"],
          },
        }
      : {
          entrypoint: type === "loader" ? "loader/bootstrap.lua" : "src/main.lua",
        }),
  };

  const manifestPath = path.join(options.outDir, "fpixel-package.json");
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  const readmePath = path.join(options.outDir, "README.md");
  if (!fs.existsSync(readmePath)) {
    fs.writeFileSync(
      readmePath,
      `# ${name}\n\n${description}\n\n- **ID:** \`${id}\`\n- **Type:** \`${type}\`\n- **Target:** \`${targetVersion}\`\n`,
      "utf8",
    );
  }

  return { manifestPath, manifest };
}
