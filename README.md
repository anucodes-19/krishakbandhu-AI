# KrishakBandhu AI (কৃষকবন্ধু AI)

**মাটির বন্ধু, কৃষকের সাথী।** — Climate-resilient, memory-aware Bengali farm advisory built for **Studio1 Buildathon 2026 (PS-04)** targeting small farmers in West Bengal.

## Stack

- **Next.js (App Router) + TypeScript + Tailwind CSS**
- **Geniffy (`geniffy` SDK)** — persistent per-farmer isolated memory (`space`), `briefing()` before every AI call, structured exact files (`/farm/*.json`) + dated semantic memories, provenance tracking, and **Forget Me** (`forgetSpace`).
- **Google Gemini API (`@google/genai`)** — server-side only Bengali farming conversations, Crop Memory Doctor guidance, and Cyclone Memory Shield checklists.
- **Open-Meteo** — key-free live weather forecasts for West Bengal districts.

## Key Features

- **Mati (মাটি):** Original paddy-plant mascot wearing a Bengali gamcha scarf, reacting across moods (`welcome`, `happy`, `thinking`, `alert`, `care`, `remember`).
- **Cyclone Memory Shield:** Separates **live verified Open-Meteo alerts** from **synthetic historical cyclone records** (never fabricates live warnings) and generates a personalized timed Bengali checklist.
- **Crop Memory Doctor:** Logs crop symptoms, dates, plot, and *only actually reported* treatments/sprays, tracks follow-up recovery outcomes (improved / same / worsened), and never auto-prescribes chemicals or invents diagnoses.
- **7+ Sections:** Dashboard (`/`), My Farm (`/my-farm`), Ask Mati (`/ask-mati`), Mati Vision (`/mati-vision`), Crop Memory Doctor (`/crop-doctor`), Cyclone Memory Shield (`/cyclone-shield`), Crop Diary (`/crop-diary`), and Memory Centre (`/memory-centre`).

## Setup & Run

1. Copy `.env.example` to `.env.local` and fill in your server-side API keys:
   ```powershell
   Copy-Item .env.example .env.local
   ```
   - `GENIFFY_API_KEY` — required for persistent memory, Memory Centre, and Forget Me
   - `GEMINI_API_KEY` — required for Bengali AI responses, advice, and checklists
   - `GEMINI_MODEL` — optional (defaults to `gemini-3.5-flash-lite`)
   - `SESSION_SECRET` — optional random secret for signing the `HttpOnly` farmer session cookie
   - *Open-Meteo requires no API key.*

2. Install dependencies & run:
   ```powershell
   npm install
   npm run dev
   ```
   Or production build:
   ```powershell
   npm run build
   npm start
   ```

3. Run unit tests & verify live Geniffy persistence (`save → retrieve → space isolation → forgetSpace`):
   ```powershell
   npm run test:unit
   npm run test:geniffy
   ```

## Synthetic Data Notice

Demo farmer profiles (*রহিম মণ্ডল*, *মিনা দাস*, *সুকান্ত ঘোষ*) and their seeded cyclone/symptom histories are **synthetic test data only**, explicitly tagged as *নমুনা (Synthetic Demo)* across the UI.
