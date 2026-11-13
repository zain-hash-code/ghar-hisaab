import { execFileSync } from "node:child_process";
import path from "node:path";
import { prisma } from "../lib/db";
import { ensureSeed } from "../lib/seed";

async function deploy() {
  if (process.env.STORAGE_BACKEND !== "supabase") throw new Error("Cloud deployment requires STORAGE_BACKEND=supabase.");
  for (const key of ["DATABASE_URL", "DIRECT_URL", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "APP_PASSWORD_HASH"]) {
    if (!process.env[key]) throw new Error(`Missing ${key}`);
  }
  execFileSync(process.execPath, [path.resolve("node_modules/prisma/build/index.js"), "migrate", "deploy", "--schema", "prisma/cloud/schema.prisma"], { stdio: "inherit" });
  await ensureSeed();
  const response = await fetch(`${process.env.SUPABASE_URL}/storage/v1/bucket`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`, apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ id: process.env.SUPABASE_STORAGE_BUCKET || "ghar-hisaab", name: process.env.SUPABASE_STORAGE_BUCKET || "ghar-hisaab", public: false, file_size_limit: 50 * 1024 * 1024 }),
  });
  if (!response.ok) {
    const message = await response.json();
    if (message.error !== "Duplicate" && message.statusCode !== "409") throw new Error("Could not initialize the private storage bucket.");
  }
}
deploy().finally(() => prisma.$disconnect()).catch((error) => { console.error(error); process.exitCode = 1; });
