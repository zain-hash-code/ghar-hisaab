// Isolated PostgreSQL-compatible database and Supabase Storage API test double.
// This never connects to a real Supabase project or reads the user's data folder.
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { createServer } from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";
import crypto from "node:crypto";

const db = await PGlite.create();
const server = new PGLiteSocketServer({ db, port: 55432, host: "127.0.0.1" });
await server.start();
const objects = new Map();
let bucketCreated = false;
const storage = createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "http://127.0.0.1:3102");
  res.setHeader("Access-Control-Allow-Headers", "content-type");
  res.setHeader("Access-Control-Allow-Methods", "PUT,GET,POST,DELETE,OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204).end(); return; }
  const url = new URL(req.url, "http://127.0.0.1:55433");
  const route = decodeURIComponent(url.pathname.replace("/storage/v1/", ""));
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const bytes = Buffer.concat(chunks);
  const json = () => JSON.parse(bytes.toString() || "{}");
  const reply = (data, status = 200) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(data)); };
  if (route === "bucket") {
    if (bucketCreated) return reply({ error: "Duplicate", statusCode: "409" }, 409);
    bucketCreated = true; return reply({ name: "ghar-hisaab" });
  }
  const bucket = "ghar-hisaab/";
  if (route.startsWith(`object/upload/sign/${bucket}`)) {
    if (req.method === "POST") return reply({ url: `/${route}?token=test-token` });
    objects.set(route.slice(`object/upload/sign/${bucket}`.length), { bytes, type: req.headers["content-type"], time: new Date().toISOString() });
    return reply({ Key: route });
  }
  if (route === "object/ghar-hisaab" && req.method === "DELETE") {
    for (const key of json().prefixes) objects.delete(key);
    return reply([]);
  }
  if (route === "object/list/ghar-hisaab") {
    const { prefix, limit, offset } = json();
    return reply([...objects].filter(([key]) => key.startsWith(prefix + "/")).sort().reverse().slice(offset, offset + limit).map(([key, file]) => ({ name: key.slice(prefix.length + 1), id: key, created_at: file.time, metadata: { size: file.bytes.length } })));
  }
  if (route.startsWith(`object/sign/${bucket}`) && req.method === "POST") return reply({ signedURL: `/${route}?token=test-token` });
  for (const prefix of [`object/authenticated/${bucket}`, `object/sign/${bucket}`]) {
    if (route.startsWith(prefix) && req.method === "GET") {
      const file = objects.get(route.slice(prefix.length));
      if (!file) return reply({ error: "Missing" }, 404);
      res.setHeader("Content-Type", file.type || "application/octet-stream");
      if (url.searchParams.has("download")) res.setHeader("Content-Disposition", `attachment; filename="${url.searchParams.get("download")}"`);
      res.end(file.bytes); return;
    }
  }
  if (route.startsWith(`object/${bucket}`) && req.method === "POST") {
    const key = route.slice(`object/${bucket}`.length);
    if (objects.has(key)) return reply({ error: "Exists" }, 409);
    objects.set(key, { bytes, type: req.headers["content-type"], time: new Date().toISOString() });
    return reply({ Key: key });
  }
  reply({ error: "Unknown test storage route" }, 404);
});
await new Promise((resolve) => storage.listen(55433, "127.0.0.1", resolve));
const salt = "cloud-test-only";
const hash = `${salt}:${crypto.scryptSync("cloud-test-password-only", salt, 32).toString("hex")}`;
const env = { STORAGE_BACKEND: "supabase", DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:55432/postgres?pgbouncer=true&connection_limit=1", DIRECT_URL: "postgresql://postgres:postgres@127.0.0.1:55432/postgres", SUPABASE_URL: "http://127.0.0.1:55433", SUPABASE_SERVICE_ROLE_KEY: "cloud-test-key-only", APP_PASSWORD_HASH: hash };
mkdirSync("data-cloud-test", { recursive: true });
writeFileSync("data-cloud-test/env.json", JSON.stringify(env));
writeFileSync("data-cloud-test/services.pid", String(process.pid));
console.log("Cloud test services ready (55432, 55433).");
