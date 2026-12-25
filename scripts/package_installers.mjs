/* global console, process */
/**
 * scripts/package_installers.mjs
 * Builds Tauri installers for the current OS (or specified target) and copies
 * the final installer binaries into a flat `installers/{windows,macos,linux}` layout.
 */

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const BUNDLE_DIR = path.join(ROOT, "src-tauri", "target", "release", "bundle");
const INSTALLERS_DIR = path.join(ROOT, "installers");

const PLATFORM_MAP = {
  win32: {
    folder: "windows",
    bundles: "nsis",
    sources: [{ dir: "nsis", exts: [".exe"] }],
  },
  darwin: {
    folder: "macos",
    bundles: "dmg",
    sources: [{ dir: "dmg", exts: [".dmg"] }],
  },
  linux: {
    folder: "linux",
    bundles: "deb,rpm,appimage",
    sources: [
      { dir: "deb", exts: [".deb"] },
      { dir: "rpm", exts: [".rpm"] },
      { dir: "appimage", exts: [".AppImage"] },
    ],
  },
};

function ensureSubfolders() {
  for (const sub of ["windows", "macos", "linux"]) {
    fs.mkdirSync(path.join(INSTALLERS_DIR, sub), { recursive: true });
  }
}

function collectInstallers(platformCfg) {
  const destDir = path.join(INSTALLERS_DIR, platformCfg.folder);
  const copied = [];

  for (const { dir, exts } of platformCfg.sources) {
    const srcDir = path.join(BUNDLE_DIR, dir);
    if (!fs.existsSync(srcDir)) continue;

    for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      if (!exts.some((ext) => entry.name.endsWith(ext))) continue;

      const srcFile = path.join(srcDir, entry.name);
      const destFile = path.join(destDir, entry.name);
      fs.copyFileSync(srcFile, destFile);
      copied.push(destFile);
    }
  }

  return copied;
}

function main() {
  const skipBuild = process.argv.includes("--collect-only");
  const cfg = PLATFORM_MAP[process.platform];
  if (!cfg) {
    console.error(`Unsupported platform: ${process.platform}`);
    process.exit(1);
  }

  ensureSubfolders();

  if (!skipBuild) {
    const env = { ...process.env };
    if (process.platform === "win32" && env.LOCALAPPDATA) {
      const safeTemp = path.join(env.LOCALAPPDATA, "Temp");
      env.TEMP = safeTemp;
      env.TMP = safeTemp;
    }

    console.log(`Building Tauri bundles (${cfg.bundles}) for ${cfg.folder}...`);
    execSync(`npx tauri build --bundles ${cfg.bundles}`, {
      cwd: ROOT,
      env,
      stdio: "inherit",
    });
  }

  const copied = collectInstallers(cfg);
  if (copied.length === 0) {
    console.error(`No installers found in ${BUNDLE_DIR}`);
    process.exit(1);
  }

  console.log("\nInstallers ready:");
  for (const file of copied) {
    console.log(`  - ${path.relative(ROOT, file)}`);
  }
}

main();
