/** Server-only deployment settings. No credentials are exposed to the browser. */
export const isCloud = process.env.STORAGE_BACKEND === "supabase" || process.env.VERCEL === "1";

export function cloudEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing cloud configuration: ${name}`);
  return value;
}
