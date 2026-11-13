import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

function run(file, args = [], env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [file, ...args], { env, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) => code === 0 ? resolve() : reject(new Error(`${path.basename(file)} exited with ${code}`)));
  });
}
const services = spawn(process.execPath, ["scripts/cloud-test-services.mjs"], { stdio: ["ignore", "pipe", "inherit"] });
let next;
try {
  await new Promise((resolve, reject) => {
    services.stdout.on("data", (chunk) => {
      process.stdout.write(chunk);
      if (chunk.toString().includes("Cloud test services ready")) resolve();
    });
    services.on("error", reject);
    services.on("exit", (code) => reject(new Error(`Cloud test services exited (${code})`)));
  });
  const env = { ...process.env, ...JSON.parse(readFileSync("data-cloud-test/env.json", "utf8")) };
  await run("scripts/prisma-generate.mjs", [], env);
  await run("node_modules/tsx/dist/cli.mjs", ["scripts/cloud-deploy.ts"], env);
  await run("node_modules/next/dist/bin/next", ["build"], env);
  next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3102", "-H", "127.0.0.1"], { env, stdio: "inherit" });
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt++) {
    ready = await fetch("http://127.0.0.1:3102/unlock").then((r) => r.ok).catch(() => false);
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (!ready) throw new Error("Cloud test app did not start.");
  await run("node_modules/@playwright/test/cli.js", ["test", "-c", "playwright.cloud.config.ts"], env);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  next?.kill();
  services.kill();
}
