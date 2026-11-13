import { revalidatePath } from "next/cache";
import { requireUnlocked } from "./auth";

export type ActionResult = {
  ok: boolean;
  error?: string;
  message?: string;
  redirect?: string;
  id?: number;
  nonce?: number;
};

export type ServerAction = (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;

export class UserError extends Error {}

/**
 * Wraps a server action body: enforces the PIN lock, converts thrown errors into a
 * result the form can show, and refreshes every page after a successful change.
 */
export function act(
  fn: (fd: FormData) => Promise<Omit<ActionResult, "ok"> | void>,
  opts: { skipLock?: boolean } = {},
): ServerAction {
  return async (_prev: ActionResult | null, fd: FormData): Promise<ActionResult> => {
    try {
      if (!opts.skipLock) await requireUnlocked();
      const r = (await fn(fd)) || {};
      revalidatePath("/", "layout");
      return { ok: true, nonce: Date.now(), ...r };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!(e instanceof UserError)) console.error("[action]", e);
      return { ok: false, error: msg, nonce: Date.now() };
    }
  };
}
