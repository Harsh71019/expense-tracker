/**
 * Dev runner for `pnpm dev`: one `tsc --watch` + one API process, restarted only
 * when a build has actually settled.
 *
 * Why not `node --watch --watch-path=dist`: Node restarts on *every* file write
 * with no debounce, and tsc writes hundreds of .js/.map files per compile (plus a
 * full re-emit on watch startup), so one save produced a burst of restarts — each
 * also firing the "api started" ntfy ping — and sometimes booted a half-written dist.
 *
 * Restart triggers:
 *  - tsc reports "Found 0 errors" → restart. Compiles with errors leave the
 *    running process alone, so a typo mid-edit doesn't take the API down.
 *  - packages/shared/dist changes (its own `tsc --watch` from the root `pnpm dev`)
 *    → restart once writes have been quiet for SHARED_DEBOUNCE_MS. If the API's
 *    tsc picks the same change up (shared .d.ts changed), its compile supersedes
 *    the pending shared restart so the pair still yields a single restart.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { watch } from "node:fs";
import { fileURLToPath } from "node:url";

const API_DIR = fileURLToPath(new URL("..", import.meta.url));
const SHARED_DIST = fileURLToPath(new URL("../../../packages/shared/dist", import.meta.url));
const SHARED_DEBOUNCE_MS = 400;
const KILL_TIMEOUT_MS = 10_000;

const NODE_ARGS = [
  "--env-file=../../.env",
  "--env-file-if-exists=../../.env.development.local",
  "--enable-source-maps",
  "dist/main.js"
];

// tsc's watch-status lines; ANSI codes stripped before matching.
const COMPILE_START = /File change detected|Starting compilation in watch mode/;
const COMPILE_DONE = /Found (\d+) errors?\. Watching for file changes/;
// eslint-disable-next-line no-control-regex -- matching terminal escape sequences is the point
const ANSI = /\u001b\[[0-9;]*m/g;

function log(message: string): void {
  process.stdout.write(`\u001b[35m[dev]\u001b[0m ${message}\n`);
}

let app: ChildProcess | null = null;
let compiling = true;
let hasCleanBuild = false;
let restartChain: Promise<void> = Promise.resolve();
let sharedTimer: NodeJS.Timeout | null = null;
let shuttingDown = false;

function stopApp(): Promise<void> {
  const proc = app;
  app = null;
  if (proc === null || proc.exitCode !== null || proc.signalCode !== null) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const killTimer = setTimeout(() => {
      log("api did not exit in time, sending SIGKILL");
      proc.kill("SIGKILL");
    }, KILL_TIMEOUT_MS);
    proc.once("exit", () => {
      clearTimeout(killTimer);
      resolve();
    });
    proc.kill("SIGTERM");
  });
}

function startApp(): void {
  const proc = spawn(process.execPath, NODE_ARGS, { cwd: API_DIR, stdio: "inherit" });
  proc.once("exit", (code, signal) => {
    if (app === proc && !shuttingDown) {
      log(`api exited (${signal ?? `code ${String(code)}`}); waiting for the next change`);
      app = null;
    }
  });
  app = proc;
}

function restart(reason: string): void {
  if (sharedTimer !== null) {
    clearTimeout(sharedTimer);
    sharedTimer = null;
  }
  // Serialize restarts so two triggers can never run two API processes at once.
  restartChain = restartChain.then(async () => {
    if (shuttingDown) return;
    log(app === null ? `starting api (${reason})` : `restarting api (${reason})`);
    await stopApp();
    if (!shuttingDown) startApp();
  });
}

const tsc = spawn("tsc", ["--watch", "-p", "tsconfig.json", "--preserveWatchOutput"], {
  cwd: API_DIR,
  stdio: ["ignore", "pipe", "inherit"]
});

let pending = "";
tsc.stdout.setEncoding("utf8");
tsc.stdout.on("data", (chunk: string) => {
  process.stdout.write(chunk);
  pending += chunk;
  const lines = pending.split("\n");
  pending = lines.pop() ?? "";
  for (const raw of lines) {
    const line = raw.replace(ANSI, "");
    if (COMPILE_START.test(line)) {
      compiling = true;
      continue;
    }
    const done = COMPILE_DONE.exec(line);
    if (done === null) continue;
    compiling = false;
    if (done[1] === "0") {
      hasCleanBuild = true;
      restart("compiled");
    } else {
      log("compile has errors; keeping the current api process");
    }
  }
});

tsc.once("exit", (code) => {
  if (!shuttingDown) {
    log(`tsc exited with code ${String(code)}`);
    void shutdown(1);
  }
});

watch(SHARED_DIST, { recursive: true }, () => {
  if (!hasCleanBuild) return;
  if (sharedTimer !== null) clearTimeout(sharedTimer);
  sharedTimer = setTimeout(() => {
    sharedTimer = null;
    // The API's tsc is recompiling against the new shared types; its "Found 0
    // errors" will restart us, so don't double up.
    if (compiling) return;
    restart("shared package rebuilt");
  }, SHARED_DEBOUNCE_MS);
});

async function shutdown(exitCode: number): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  tsc.kill("SIGTERM");
  await restartChain;
  await stopApp();
  process.exit(exitCode);
}

process.once("SIGINT", () => void shutdown(0));
process.once("SIGTERM", () => void shutdown(0));
