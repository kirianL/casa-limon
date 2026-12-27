// Builds blood/kernels.blood into scripts/blood/kernels.wasm.
//
//   npm run blood:build
//
// On Windows there is no Blood toolchain for the host (the language ships
// macOS and Linux builds only), so the build runs inside WSL. Configure with:
//   BLOOD_WSL_DISTRO  WSL distro name (default: blood)
//   BLOOD_BIN         compiler path. Default inside WSL: ~/.blood/bin/blood,
//                     elsewhere: blood from PATH
//   BLOOD_CC          C compiler identity (e.g. /usr/bin/clang-22). Blood only
//                     needs it to identify the toolchain; wasm-ld does the link.
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const bloodDir = join(root, "blood");
const outFile = join(root, "scripts", "blood", "kernels.wasm");
const publicWasm = join(root, "public", "assets", "wasm", "kernels.wasm");
const isWin = process.platform === "win32";

const args = [
  "build", "casa_limon_kernels.palette_lock",
  "--target", "wasm32-unknown-unknown",
  "--emit", "cdylib",
  "-o", outFile,
];

let cmd, cmdArgs, cwd = bloodDir, env = process.env;
if (isWin) {
  const distro = process.env.BLOOD_WSL_DISTRO || "blood";
  // C:\Users\... -> /mnt/c/Users/...
  const wslDir = bloodDir.replace(/\\/g, "/").replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`);
  const wslOut = outFile.replace(/\\/g, "/").replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`);
  const bin = process.env.BLOOD_BIN || "$HOME/.blood/bin/blood";
  const cc = process.env.BLOOD_CC ? `BLOOD_CC=${process.env.BLOOD_CC} ` : "";
  const build = `cd '${wslDir}' && ${cc}'${bin}' build casa_limon_kernels.palette_lock --target wasm32-unknown-unknown --emit cdylib -o '${wslOut}'`;
  cmd = "wsl";
  cmdArgs = ["-d", distro, "--", "bash", "-c", build];
  cwd = root;
} else {
  cmd = process.env.BLOOD_BIN || "blood";
  cmdArgs = args;
}

const result = spawnSync(cmd, cmdArgs, { cwd, stdio: "inherit", env });
if (result.status !== 0) {
  console.error(`blood build failed (${result.status ?? result.error?.message})`);
  process.exit(result.status || 1);
}
mkdirSync(dirname(publicWasm), { recursive: true });
copyFileSync(outFile, publicWasm);
console.log(`copied ${publicWasm}`);
