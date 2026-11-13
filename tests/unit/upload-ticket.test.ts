import { afterEach, describe, expect, it, vi } from "vitest";
import { readUploadTicket, signUploadTicket } from "../../lib/upload-ticket";

afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });
describe("private cloud upload tickets", () => {
  it("accepts a signed unexpired upload and rejects modified metadata", () => {
    vi.stubEnv("APP_PASSWORD_HASH", "test-only-server-secret");
    const metadata = { key: "receipts/unique.png", name: "receipt.png", type: "image/png", size: 100, kind: "receipt" as const, expires: Date.now() + 60_000 };
    const ticket = signUploadTicket(metadata);
    expect(readUploadTicket(ticket)).toEqual(metadata);
    const forged = Buffer.from(JSON.stringify({ ...metadata, key: "backups/private.zip" })).toString("base64url");
    expect(() => readUploadTicket(`${forged}.${ticket.split(".")[1]}`)).toThrow("Invalid upload ticket");
  });
  it("rejects expired tickets and cannot issue tickets without a configured secret", () => {
    vi.stubEnv("APP_PASSWORD_HASH", "test-only-server-secret");
    const ticket = signUploadTicket({ key: "uploads/test.zip", name: "test.zip", type: "application/zip", size: 100, kind: "backup", expires: Date.now() - 1 });
    expect(() => readUploadTicket(ticket)).toThrow("Upload expired");
    vi.stubEnv("APP_PASSWORD_HASH", "");
    expect(() => readUploadTicket(ticket)).toThrow("Missing cloud configuration");
  });
});
