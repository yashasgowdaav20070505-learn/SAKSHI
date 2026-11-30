<div align="center">
  <img src="public/assets/aistudio/square_0e26ddec.webp" alt="SAKSHI Logo" width="96" />
  <h1>SAKSHI — The Invisible Work Ledger</h1>
  <p><strong>Multilingual, voice-first worker memory and wage intelligence PWA for India's informal workforce.</strong></p>
  <p>
    <a href="#-quick-start">Quick Start</a> •
    <a href="#-try-voice-commands">Try Voice Commands</a> •
    <a href="#-key-features">Key Features</a> •
    <a href="#-tech-stack">Tech Stack</a>
  </p>
</div>

---

## What is SAKSHI?

**SAKSHI** helps daily-wage workers, masons, painters, electricians, and helpers turn everyday spoken notes into a structured, tamper-evident work and wage ledger—without spreadsheets or complex forms.

- **6 Languages:** English, Kannada (`ಕನ್ನಡ`), Hindi (`हिन्दी`), Tamil (`தமிழ்`), Telugu (`తెలుగు`), and Marathi (`मराठी`)
- **Calculated Recorded Balance:** Deterministic tracking of expected wages, payments received, advances, deductions, and pending promises
- **Offline-Ready PWA:** Queues drafts locally when offline and syncs sequentially once connectivity returns

---

## ⚡ Quick Start

### Option A — One-Command Docker Deployment (Zero Config)
Runs immediately on port `3000` with **no `.env` file or API key required** (falls back automatically to the built-in local deterministic demo parser):
```bash
docker compose up --build
```
Open **[http://localhost:3000](http://localhost:3000)**.

### Option B — Local Node.js Development
1. **Install dependencies**
   ```bash
   npm install --legacy-peer-deps
   ```
2. **Optional:** Copy `.env.example` to `.env` and add `VITE_GEMINI_API_KEY` if you want live cloud Gemini voice & multimodal audio extraction:
   ```env
   VITE_GEMINI_API_KEY="your_gemini_api_key_here"
   ```
3. **Run the app** (starts Express + Vite on port `3000`)
   ```bash
   npm run dev
   ```

<details>
<summary><strong>📦 Other useful scripts (build, lint, start)</strong></summary>

| Command | Description |
| :--- | :--- |
| `docker compose up --build` | One-command containerized deployment on port `3000` |
| `npm run dev` | Start development server (`tsx server.ts`) |
| `npm run build` | Build production bundle (`vite build`) |
| `npm run start` | Run production server (`node server.ts`) |
| `npm run lint` | Type-check TypeScript (`tsc --noEmit`) |

</details>

---

## 🎙️ Try Voice Commands

Tap the **bottom-right Live Voice Assistant** and speak naturally—or click a section below to see example prompts across languages:

<details>
<summary><strong>💬 Ask About Your Balance (Stays on Current Page)</strong></summary>

- **English:** *"How much money should I receive?"*
- **Kannada:** *"ನನಗೆ ಎಷ್ಟು ಹಣ ಬರಬೇಕು?"*
- **Hindi:** *"रवि से कितने पैसे बाकी हैं?"*

</details>

<details>
<summary><strong>🧭 Navigate Inside the App</strong></summary>

- *"Open missing links"* → Jumps to `/missing-links`
- *"Open reports to export"* → Jumps to `/reports` and highlights PDF export
- *"Open my profile"* → Jumps to `/profile`

</details>

<details>
<summary><strong>📝 Log Work, Payments & Advances (Always Asks Confirmation)</strong></summary>

- *"Worked 2 days for Ravi at Whitefield site"*
- *"Received ₹1,200 cash from Meena today"*
- *"Took ₹500 advance from Ravi yesterday"*

</details>

<details>
<summary><strong>🛑 Stop Listening Anytime</strong></summary>

Say **"Stop"** (`en`), **"ಸಾಕು / ನಿಲ್ಲಿಸಿ"** (`kn`), **"रुको / बंद करो"** (`hi`), **"நிறுத்து"** (`ta`), **"ఆపు"** (`te`), or **"थांब"** (`mr`).

</details>

---

## ✨ Key Features

- [x] **Live Floating Voice Assistant:** Dual-mode microphone + regional audio capture with inline *Listening → Reasoning → Speaking* states
- [x] **Missing Links Engine:** Detects missing wage rates, unlinked payments, overdue promises, and duplicate entries
- [x] **Memory Graph & Timeline:** Visualizes relationships between employers, worksites, jobs, workdays, and payments
- [x] **Immutable Audit Trail:** Edits never overwrite history—corrections link via `CORRECTS` and recalculate balances immediately
- [x] **Offline Draft Queue:** Saves entries locally when offline and processes them one-by-one when back online
- [x] **PDF & CSV Export:** Shareable consent links and clean printable wage summaries

---

## 🛠 Tech Stack

| Layer | Stack |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Tailwind CSS v4, Lucide Icons |
| **Backend** | Node.js, Express (`server.ts`) |
| **AI & Voice** | `@google/genai` (server-side proxy), Web Speech & MediaRecorder |
| **PWA & Build** | Vite, `vite-plugin-pwa`, LocalStorage repository |
