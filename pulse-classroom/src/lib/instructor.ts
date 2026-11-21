import { supabase } from "@/integrations/supabase/client";

/**
 * Instructor invite codes are verified inside Postgres (`claim_instructor_role`, see
 * docs/db-patch/001_instructor_invite_and_pin.sql). The code never lives in this bundle.
 */

export type ClaimResult = "ok" | "invalid" | "locked" | "error";

type UntypedRpc = (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;

// `claim_instructor_role` is added by the DB patch, so it isn't in the generated types yet.
const rpc: UntypedRpc = (fn, args) => (supabase as unknown as { rpc: UntypedRpc }).rpc(fn, args);

export async function claimInstructorRole(code: string): Promise<ClaimResult> {
  const { data, error } = await rpc("claim_instructor_role", { _code: code.trim() });
  if (error) return error.message.includes("too_many_attempts") ? "locked" : "error";
  return data === true ? "ok" : "invalid";
}

const PENDING_KEY = "cprsync:pending-instructor-code";

/** Used when email confirmation is on: there is no session yet at sign-up, so keep the code until first sign-in. */
export function stashPendingInstructorCode(code: string) {
  try {
    localStorage.setItem(PENDING_KEY, code.trim());
  } catch {
    /* storage unavailable */
  }
}

export async function claimPendingInstructorCode(): Promise<ClaimResult | null> {
  let code: string | null = null;
  try {
    code = localStorage.getItem(PENDING_KEY);
    if (code) localStorage.removeItem(PENDING_KEY);
  } catch {
    return null;
  }
  return code ? claimInstructorRole(code) : null;
}
