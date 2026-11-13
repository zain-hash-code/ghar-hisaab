import crypto from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

const password = crypto.randomBytes(24).toString("base64url");
const salt = crypto.randomBytes(16).toString("hex");
const hash = `${salt}:${crypto.scryptSync(password, salt, 32).toString("hex")}`;
mkdirSync("artifacts", { recursive: true });
writeFileSync("artifacts/cloud-access.json", JSON.stringify({ password, APP_PASSWORD_HASH: hash }, null, 2), { mode: 0o600, flag: "wx" });
console.log("Access password saved to artifacts/cloud-access.json (excluded from Git).");
