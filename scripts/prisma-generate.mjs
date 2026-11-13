import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const cloud = process.env.STORAGE_BACKEND === "supabase" || process.env.VERCEL === "1";
// Keep one model definition; only the database provider differs between builds.
const source = readFileSync("prisma/schema.prisma", "utf8");
const schema = source.replace('provider = "sqlite"', 'provider = "postgresql"\n  directUrl = env("DIRECT_URL")');
mkdirSync("prisma/cloud", { recursive: true });
writeFileSync("prisma/cloud/schema.prisma", schema);
execFileSync(process.execPath, [path.resolve("node_modules/prisma/build/index.js"), "generate", "--schema", cloud ? "prisma/cloud/schema.prisma" : "prisma/schema.prisma"], { stdio: "inherit" });
