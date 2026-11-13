// Runs Prisma migrations against the database inside DATA_DIR (default ./data).
import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";

const dataDir = path.resolve(process.env.DATA_DIR || "data");
mkdirSync(path.join(dataDir, "receipts"), { recursive: true });
mkdirSync(path.join(dataDir, "backups"), { recursive: true });
const url = "file:" + path.join(dataDir, "app.db").split(path.sep).join("/");
const mode = process.argv[2] || "deploy";
const cmd =
  mode === "dev"
    ? `npx prisma migrate dev --name ${process.argv[3] || "change"}`
    : "npx prisma migrate deploy";
execSync(cmd, { stdio: "inherit", env: { ...process.env, DATABASE_URL: url } });
