import crypto from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "kgh_session";

// Stable per-process dev fallback secret if SESSION_SECRET is unset in .env.local.
const FALLBACK_KEY = crypto
  .createHash("sha256")
  .update(
    `${process.cwd()}|krishigonhelp-session-v1|${process.env.GENIFFY_API_KEY ?? "local"}`,
  )
  .digest();

function getSigningKey(): Buffer {
  const secret = process.env.SESSION_SECRET?.trim();
  if (
    secret &&
    secret.length >= 16 &&
    secret !== "replace_with_a_long_random_secret"
  ) {
    return crypto.createHash("sha256").update(secret).digest();
  }
  return FALLBACK_KEY;
}

export interface FarmerSession {
  farmerId: string;
  farmerName: string;
  districtId: string;
  isSyntheticDemo: boolean;
  issuedAt: number;
}

export function sanitizeFarmerId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 40);
  return cleaned || "farmer_guest";
}

export function getFarmerSpaceName(farmerId: string): string {
  return `krishigonhelp_${sanitizeFarmerId(farmerId)}`;
}

function sign(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSigningKey())
    .update(payloadB64)
    .digest("base64url");
}

export function encodeSession(session: FarmerSession): string {
  const payloadB64 = Buffer.from(JSON.stringify(session), "utf8").toString(
    "base64url",
  );
  return `${payloadB64}.${sign(payloadB64)}`;
}

export function decodeSession(token: string | undefined): FarmerSession | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  const expected = sign(payloadB64);

  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8"),
    ) as FarmerSession;
    if (!parsed?.farmerId || typeof parsed.farmerId !== "string") return null;
    return {
      ...parsed,
      farmerId: sanitizeFarmerId(parsed.farmerId),
    };
  } catch {
    return null;
  }
}

export async function getActiveSession(): Promise<FarmerSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return decodeSession(token);
}
