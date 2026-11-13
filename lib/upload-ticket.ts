import crypto from "node:crypto";
import { cloudEnv } from "./cloud";

export type UploadTicket = { key: string; name: string; type: string; size: number; kind: "receipt" | "backup"; expires: number };
export function signUploadTicket(ticket: UploadTicket): string {
  const body = Buffer.from(JSON.stringify(ticket)).toString("base64url");
  const signature = crypto.createHmac("sha256", cloudEnv("APP_PASSWORD_HASH")).update(body).digest("base64url");
  return `${body}.${signature}`;
}
export function readUploadTicket(value: string): UploadTicket {
  const [body, signature] = value.split(".");
  if (!body || !signature) throw new Error("Invalid upload ticket.");
  const expected = crypto.createHmac("sha256", cloudEnv("APP_PASSWORD_HASH")).update(body).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) throw new Error("Invalid upload ticket.");
  const ticket = JSON.parse(Buffer.from(body, "base64url").toString()) as UploadTicket;
  if (ticket.expires < Date.now()) throw new Error("Upload expired. Choose the file again.");
  return ticket;
}
