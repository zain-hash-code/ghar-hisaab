// Starts the production build against a fresh, throwaway data folder for end-to-end tests.
import { execSync, spawn } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const dataDir = path.resolve("data-test");
rmSync(dataDir, { recursive: true, force: true });
const env = { ...process.env, DATA_DIR: dataDir };
execSync("node scripts/db.mjs deploy", { stdio: "inherit", env });
const child = spawn(process.execPath, [path.resolve("node_modules/next/dist/bin/next"), "start", "-p", "3100", "-H", "127.0.0.1"], { stdio: "inherit", env });
writeFileSync(path.join(dataDir, "server.pid"), String(child.pid));
const stop = () => child.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
child.on("exit", (code) => process.exit(code ?? 0));
