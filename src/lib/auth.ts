import crypto from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "kgh_session";
export const FARMER_REGISTRY_SPACE = "krishigonhelp_registry";
const MIN_SESSION_SECRET_LENGTH = 32;

const KNOWN_PLACEHOLDER_SECRETS = new Set([
  "replace_with_a_long_random_secret",
  "your_session_secret_here",
  "changeme",
  "secret",
]);

export function getSessionSecretConfigError(): string | null {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret) {
    return "SESSION_SECRET কনফিগার করা হয়নি। সার্ভারে অন্তত ৩২ অক্ষরের একটি র্যান্ডম SESSION_SECRET সেট করুন।";
  }
  if (
    KNOWN_PLACEHOLDER_SECRETS.has(secret.toLowerCase()) ||
    secret.toLowerCase().startsWith("replace_with_") ||
    secret.toLowerCase().startsWith("your_")
  ) {
    return "SESSION_SECRET এখনো placeholder অবস্থায় আছে। অনুগ্রহ করে একটি নিরাপদ র্যান্ডম মান ব্যবহার করুন।";
  }
  if (secret.length < MIN_SESSION_SECRET_LENGTH) {
    return `SESSION_SECRET খুবই ছোট (ন্যূনতম ${MIN_SESSION_SECRET_LENGTH} অক্ষর প্রয়োজন)।`;
  }
  return null;
}

export function isSessionSecretConfigured(): boolean {
  return getSessionSecretConfigError() === null;
}

function getSigningKey(): Buffer {
  const error = getSessionSecretConfigError();
  if (error) {
    throw new Error(`SESSION_SECRET_INVALID: ${error}`);
  }
  return crypto
    .createHash("sha256")
    .update(process.env.SESSION_SECRET!.trim())
    .digest();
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
    .slice(0, 48);
  return cleaned || "farmer_unknown";
}

/**
 * Generates a stable, unique ASCII-safe farmer ID that never relies solely on
 * display name and never collapses Bengali/non-ASCII names to short random fragments.
 * The farmer's full Bengali display name is preserved untouched in FarmerProfile.name.
 */
export function generateStableFarmerId(
  displayName: string,
  uniqueToken?: string,
): string {
  const asciiPrefix = displayName
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 20);

  const prefix = asciiPrefix && asciiPrefix.length >= 2 ? asciiPrefix : "farmer";
  const token = (uniqueToken ?? crypto.randomUUID())
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 12);

  const suffix =
    token.length >= 8
      ? token
      : crypto.randomUUID().replace(/-/g, "").slice(0, 12);

  return sanitizeFarmerId(`${prefix}_${suffix}`);
}

export function getFarmerSpaceName(farmerId: string): string {
  return `krishigonhelp_${sanitizeFarmerId(farmerId)}`;
}

function sign(payloadB64: string, key: Buffer): string {
  return crypto
    .createHmac("sha256", key)
    .update(payloadB64)
    .digest("base64url");
}

export function encodeSession(session: FarmerSession): string {
  const key = getSigningKey();
  const payloadB64 = Buffer.from(JSON.stringify(session), "utf8").toString(
    "base64url",
  );
  return `${payloadB64}.${sign(payloadB64, key)}`;
}

export function decodeSession(token: string | undefined): FarmerSession | null {
  if (!token) return null;
  if (!isSessionSecretConfigured()) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;

  try {
    const key = getSigningKey();
    const expected = sign(payloadB64, key);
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
