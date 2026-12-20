#!/usr/bin/env node
import path from "node:path";
import { createPackage } from "./commands/create.js";
import { publishPackage } from "./commands/publish.js";
import { validatePackage } from "./commands/validate.js";

function parseFlags(args: string[]): { positional: string[]; flags: Record<string, string> } {
  const positional: string[] = [];
  const flags: Record<string, string> = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = args[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = "true";
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  const { positional, flags } = parseFlags(rest);

  try {
    if (command === "create") {
      const id = flags.id || positional[0];
      if (!id) {
        throw new Error("Usage: fpixel-pkg create --id <package-id> [--type base|loader|core|gameplay|mod] [--version 0.1.0] [--target 26.3] [--out <dir>]");
      }
      const outDir = path.resolve(flags.out || `./packages/${id}`);
      const result = createPackage({
        id,
        name: flags.name,
        type: flags.type,
        version: flags.version,
        targetVersion: flags.target,
        description: flags.description,
        author: flags.author,
        outDir,
      });
      console.log(`Created ${result.manifest.id}@${result.manifest.version} at ${result.manifestPath}`);
      return;
    }

    if (command === "validate") {
      const targetDir = path.resolve(positional[0] || ".");
      const result = validatePackage(targetDir);
      if (!result.valid) {
        console.error("Validation failed:");
        for (const err of result.errors) {
          console.error(`  - ${err}`);
        }
        process.exit(1);
      }
      console.log(`Valid package: ${result.manifest!.id}@${result.manifest!.version} (${result.manifest!.type})`);
      return;
    }

    if (command === "publish") {
      const packageDir = path.resolve(positional[0] || ".");
      const registryDir = path.resolve(flags.registry || ".");
      const result = publishPackage(packageDir, registryDir);
      console.log(
        `Published ${result.entry.id}@${result.entry.latest} (sha256=${result.entry.sha256.slice(0, 12)}...) -> ${result.registryPath}`,
      );
      return;
    }

    console.log("FPixel Packages CLI");
    console.log("Commands: create | validate | publish");
    process.exit(command ? 1 : 0);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}

main();
