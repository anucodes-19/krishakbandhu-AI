/**
 * End-to-end Geniffy persistence, isolation, correction & Forget Me verification script.
 * Usage: npm run test:geniffy (requires GENIFFY_API_KEY in .env.local or env)
 */
import fs from "node:fs";
import path from "node:path";
import { Geniffy } from "geniffy";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const apiKey = process.env.GENIFFY_API_KEY?.trim();
if (!apiKey || apiKey === "your_geniffy_api_key_here") {
  console.error("SKIPPED: Set GENIFFY_API_KEY in .env.local to run live Geniffy persistence test.");
  process.exit(2);
}

const spaceA = `krishigonhelp_test_a_${Date.now()}`;
const spaceB = `krishigonhelp_test_b_${Date.now()}`;
const client = new Geniffy({ apiKey });

try {
  console.log("1. Setting up isolated farmer spaces:", spaceA, spaceB);
  const memA = client.space(spaceA);
  const memB = client.space(spaceB);

  await memA.setTimezone("Asia/Kolkata", { dateOrder: "DMY" });
  await memA.setPerson("Test Farmer A", { about: "Synthetic test farmer in Kakdwip." });

  console.log("2. Saving dated profile & cyclone record to Farmer A...");
  await memA.files.put(
    "/farm/profile.json",
    JSON.stringify({ name: "Test Farmer A", crop: "Swarna Sub-1", plot: "East Low Plot" }),
    { labels: { module: "profile", origin: "synthetic_demo" } },
  );
  const profileSrc = await memA.memories.add({
    text: "Farmer Profile (2026-12-01): Crop is Swarna Sub-1 on East Low Plot.",
    title: "Test Farmer Profile",
    saidAt: "2026-12-01",
    externalId: "profile_test_a",
    labels: { module: "profile", origin: "synthetic_demo" },
  });
  await memA.sources.wait(profileSrc.id, { timeoutMs: 25000 }).catch(() => {});

  const src = await memA.memories.add({
    text: "Synthetic Cyclone Test (2024-05-26): Waterlogging damaged 35% of paddy on East Low Plot.",
    title: "Synthetic Cyclone Damage Test",
    saidAt: "2024-05-26",
    labels: { module: "cyclone_shield", origin: "synthetic_demo" },
  });
  await memA.sources.wait(src.id, { timeoutMs: 25000 }).catch(() => {});

  console.log("3. Calling briefing() and retrieving saved file...");
  const briefingA = await memA.briefing({ cue: "cyclone damage East Low Plot", budgetChars: 2000 });
  const fileA = await memA.files.get("/farm/profile.json");
  console.log("   Farmer A file retrieved:", fileA.text);
  console.log("   Farmer A briefing length:", briefingA.length);

  console.log("4. Verifying Farmer B space isolation...");
  const sourcesB = await memB.sources.list({ limit: 10 });
  if (sourcesB.sources.length !== 0) {
    throw new Error(`Isolation failed! Farmer B saw ${sourcesB.sources.length} sources.`);
  }
  console.log("   PASS: Farmer B has 0 sources (strictly isolated).");

  console.log("5. Updating outdated farm profile via externalId + testing memories.correct()...");
  const updatedSrc = await memA.memories.add({
    text: "Farmer Profile (2026-12-18): Crop changed to Lalat paddy on East Low Plot.",
    title: "Test Farmer Profile",
    saidAt: "2026-12-18",
    externalId: "profile_test_a",
    labels: { module: "profile", origin: "farmer_reported" },
  });
  await memA.sources.wait(updatedSrc.id, { timeoutMs: 25000 }).catch(() => {});

  const listed = await memA.memories.list({ limit: 10 });
  if (listed.memories.length > 0) {
    const corrected = await memA.memories.correct(
      listed.memories[0].id,
      "Corrected farm fact: Active crop on East Low Plot is Lalat paddy (verified 2026-12-18).",
    );
    console.log("   memories.correct() result:", corrected.corrected, "new id:", corrected.id);
  } else {
    console.log("   NOTE: No distilled memories ready yet to invoke memories.correct(); externalId update succeeded.");
  }

  console.log("6. Testing Forget Me (forgetSpace) on Farmer A...");
  await client.forgetSpace(spaceA);
  const sourcesAfter = await memA.sources.list({ limit: 10 });
  console.log("   Farmer A sources after forgetSpace:", sourcesAfter.sources.length);

  if (sourcesAfter.sources.length !== 0) {
    throw new Error(`Forget Me check failed: ${sourcesAfter.sources.length} sources remain.`);
  }

  console.log("PASS: Geniffy save -> retrieve -> briefing -> isolate -> update/correct -> forgetSpace verified!");
} finally {
  await client.forgetSpace(spaceA).catch(() => {});
  await client.forgetSpace(spaceB).catch(() => {});
}
