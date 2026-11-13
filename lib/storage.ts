import { cloudEnv } from "./cloud";

const objectPath = (key: string) => key.split("/").map(encodeURIComponent).join("/");
const bucket = () => process.env.SUPABASE_STORAGE_BUCKET || "ghar-hisaab";

async function request(route: string, init: RequestInit = {}) {
  const secret = cloudEnv("SUPABASE_SERVICE_ROLE_KEY");
  const response = await fetch(`${cloudEnv("SUPABASE_URL")}/storage/v1/${route}`, {
    ...init,
    headers: { apikey: secret, Authorization: `Bearer ${secret}`, ...init.headers },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Cloud storage request failed (${response.status}).`);
  return response;
}

export async function putObject(key: string, bytes: Buffer, type = "application/octet-stream") {
  await request(`object/${bucket()}/${objectPath(key)}`, {
    method: "POST", headers: { "Content-Type": type, "x-upsert": "false" }, body: new Uint8Array(bytes),
  });
}

export async function readObject(key: string): Promise<Buffer> {
  const response = await request(`object/authenticated/${bucket()}/${objectPath(key)}`);
  return Buffer.from(await response.arrayBuffer());
}

export async function deleteObject(key: string) {
  await request(`object/${bucket()}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prefixes: [key] }) });
}

export async function signedDownload(key: string, download?: string): Promise<string> {
  const response = await request(`object/sign/${bucket()}/${objectPath(key)}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 120 }),
  });
  const data = await response.json() as { signedURL: string };
  const url = new URL(`${cloudEnv("SUPABASE_URL")}/storage/v1${data.signedURL}`);
  if (download) url.searchParams.set("download", download);
  return url.href;
}

export async function signedUpload(key: string): Promise<string> {
  const response = await request(`object/upload/sign/${bucket()}/${objectPath(key)}`, { method: "POST" });
  const data = await response.json() as { url: string };
  return `${cloudEnv("SUPABASE_URL")}/storage/v1${data.url}`;
}

export async function listObjects(prefix: string) {
  const all: { name: string; size: number; mtime: Date }[] = [];
  for (let offset = 0; ; offset += 100) {
    const response = await request(`object/list/${bucket()}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefix, limit: 100, offset, sortBy: { column: "name", order: "desc" } }),
    });
    const rows = await response.json() as { name: string; id: string | null; created_at: string; metadata?: { size?: number } }[];
    for (const row of rows) if (row.id) all.push({ name: row.name, size: row.metadata?.size || 0, mtime: new Date(row.created_at) });
    if (rows.length < 100) break;
  }
  return all;
}
