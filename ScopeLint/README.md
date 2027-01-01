<div align="center">

# 🔍 ScopeLint 

### Lint the scope before you write the code.

**ScopeLint turns messy client requests into clear, evidence-backed specifications.**
It flags vague requirements, missing decisions and contradictions before they become rework.

[![Live Demo](https://img.shields.io/badge/🚀_Live_Demo-Try_ScopeLint-2563eb?style=for-the-badge)](https://scopelint.techtitans-scopelint.workers.dev/)

![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers_+_D1-F38020?logo=cloudflare&logoColor=white)
![Gemini](https://img.shields.io/badge/Google-Gemini_(optional)-8E75B2?logo=googlegemini&logoColor=white)

**Built by Team Tech Titans**

</div>

---

## 💥 The problem

A client writes: *“I’m looking to build a simple ordering app for my café. Customers should be able to pay online…”*

It sounds simple. But who can see order status? Pickup or delivery? Which payment provider? What about refunds?

Questions nobody asks at the start turn into scope creep, missed deadlines and disputes later.

## 💡 The solution

ScopeLint works like a code linter, but for **client requirements**. Paste a request and get findings that you can check against the client’s own words.

From the built-in café sample, local analysis alone surfaces:

| Finding | Type | Question to ask the client |
|---|---|---|
| Order tracking | 🟡 Ambiguous | Who needs to track orders, and which status updates should they see? |
| Order fulfillment | 🔴 Gap | Should customers pick up, request delivery, or have both options? |
| Payment provider | 🔴 Gap | Which payment provider and methods should checkout support? |
| Refund policy | 🟠 Gap | Can customers cancel a paid order, and who can issue a refund? |

---

## ⚙️ How it works

```mermaid
flowchart LR
    A[📄 Paste text or<br/>upload TXT / PDF] --> B{Analyze}
    B --> C[Local rule engine]
    B -. opt-in .-> D[Google Gemini]
    C --> E[Findings linked<br/>to source text]
    D --> E
    E --> F[✅ Verify and<br/>answer questions]
    F --> G[📊 Readiness score]
    G --> H[📤 Markdown / PDF spec]
```

---

## ✨ Features

### 🧠 Analysis
- **Six finding types:** Supported, Ambiguous, Gap, Excluded, Conflict and Unsupported, each with High, Medium or Low risk.
- **Contradiction detection:** for example, “We do not need online payments” followed by “Patients must pay online”.
- **Works without an AI key:** a local English rule engine handles analysis.
- **Optional Gemini review:** adds AI suggestions, labelled as such. If Gemini fails, ScopeLint shows why and falls back to local findings.

### 🔎 Evidence-first review
- Click a highlighted phrase to jump to its finding.
- Compare conflicting passages.
- Select any text in the request to create your own finding.
- Verify, answer, dismiss, restore and undo.

### ❓ Clarification and readiness
- Copy selected questions to send to your client.
- Record answers and client approvals.
- See a readiness score with its breakdown and remaining blockers.

### 📐 Release planning
- Detects budget and timeline mentioned in the request.
- Estimates labour cost and team capacity from your hours and rate.
- Warns when a short release packs in many features.
- Set a **baseline** and see what was added, removed or changed in a revised request.

### 📤 Export and workspace
- Export the specification as **Markdown** or **print to PDF**.
- Save and reopen projects (requires an authenticated deployment, see [Deployment note](#-deployment-note)).
- Four sample projects: café, clinic, campus festival and storefront.

### ⌨️ Keyboard shortcuts

| Key | Action |
|---|---|
| `J` / `K` | Move between findings |
| `/` | Search |
| `F` | Focus on one finding |
| `Esc` | Return to the list |

---

## 🎬 Two-minute demo

1. Open the **[live demo](https://scopelint.techtitans-scopelint.workers.dev/)** and click **Start Analysis**.
2. Choose the **Clinic** sample and click **Analyze request**.
3. Open **Online payments** to see the contradiction, with both passages side by side.
4. In **Clarification Questions**, select questions to send to the client.
5. Record an example decision and watch **Spec readiness** update.
6. Open **Specification Preview** and **Export specification**.

---

## 📊 Readiness score

| Measure | Weight |
|---|---|
| High-risk gaps and conflicts resolved | 35% |
| Requirement coverage | 30% |
| Ambiguities resolved | 20% |
| Client confirmation | 15% |

Measures with nothing to count are left out and the rest are rescaled. The score reflects **known findings only**. It is not a guarantee that a spec is complete.

---

## 🛠️ Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Next.js-compatible app on Vinext and Vite, custom CSS |
| Backend | Cloudflare Workers |
| Database | Cloudflare D1 (SQLite), Drizzle schema and migrations |
| Validation | Zod |
| AI (optional) | Google Gemini API |
| File parsing | PDF.js |

---

## 🚀 Run locally

**Requirements:** Node.js 22.13 or newer, and npm.

```bash
git clone https://github.com/amansingh112007-max/ScopeLint.git
cd ScopeLint/ScopeLint

npm ci
npm run build

# Run once for a fresh local database
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js \
  d1 execute DB --local --config dist/server/wrangler.json \
  --persist-to .wrangler/state --file drizzle/0000_smart_agent_zero.sql

npm run dev
```

Open the address printed in the terminal.

### Gemini setup (optional)

- **In the app:** go to **Settings → Connect Gemini** and paste a key from [Google AI Studio](https://aistudio.google.com/apikey). The key stays in memory only until you disconnect or reload.
- **On the server:** set `GEMINI_API_KEY` as a Worker secret, or put it in an untracked `.dev.vars` file.
- **Model:** `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`.

Requests are limited to **20 per account per hour**. Google may charge for API usage.

---

## 🧪 Testing

```bash
npm test               # extraction, evidence, export, redaction, file and API tests
npm run test:workflow  # simulated end-to-end user flow
npx tsc --noEmit       # type check
```

The automated tests use an in-memory database and a mock Gemini response. A live Gemini test is skipped by default. To run it, set `GEMINI_API_KEY` and `SCOPELINT_LIVE=1`.

---

## 📁 Project structure

```text
ScopeLint/
├── app/          # Landing page, workspace, forms, planning and Gemini UI
├── lib/
│   ├── engine.ts    # Rules, schemas, risk and scoring
│   ├── brief.ts     # Specification and Markdown output
│   ├── planning.ts  # Budget, timeline and baseline comparison
│   ├── provider.ts  # Gemini calls and validation
│   ├── live.ts      # Gemini analysis and full test
│   └── file.ts      # File input and masking
├── worker/       # API and Worker entry point
├── db/           # Database schema
├── drizzle/      # SQL migrations
├── public/       # PDF parser, font and static assets
└── tests/        # Automated tests
```

### API routes

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/config` | AI availability and model |
| GET | `/api/projects` | List projects, or load one with `?id=` |
| POST | `/api/projects` | Save a project |
| POST | `/api/remove` | Delete a project |
| POST | `/api/analyze` | Gemini analysis |
| POST | `/api/gemini-test` | Test the Gemini connection |
| POST | `/api/gemini-direct` | Reserve quota for a direct browser call |

All routes require an authenticated account.

---

## 🔐 Security and privacy

- AI analysis is **opt-in**.
- Database queries are parameterized and scoped to the signed-in owner.
- Writes are checked for same origin, and request sizes are limited.
- Production builds send a Content Security Policy and other security headers.
- A masking helper can hide emails, phone numbers and secrets. It is heuristic, so review text before sharing.
- There is no application-level end-to-end encryption.

### 🌐 Deployment note

The API trusts the `oai-authenticated-user-id` header. A production deployment **must** sit behind a trusted identity gateway that removes client-supplied identity headers and sets the real account ID. Without one, saving and Gemini features will not work for normal visitors.

---

## ⚠️ Current limitations

- Local analysis is English-only and can miss or misread complex wording.
- Uploads: TXT or text-based PDF, up to 3 MB, 25 pages and 20,000 characters. No OCR.
- Up to 100 saved projects per account.
- Approvals are recorded by the reviewer, not verified with the client.
- This is a prototype and needs a security review before production use.

## 🗺️ Roadmap

- [ ] Public sign-in for saved projects
- [ ] Client reply links and verified approvals
- [ ] Signed approval history
- [ ] Full revision comparison
- [ ] OCR for scanned documents
- [ ] Multi-language analysis

---

## 👥 Team Tech Titans

| Name | Role |
|---|---|
| [Aman Kumar Singh](https://github.com/amansingh112007-max) | Team Lead / Backend & AI |
| [Tarun Yadav](https://github.com/tarun18-arc) | Frontend Engineer |
| [Ayush Chaurasiya](https://github.com/ayushh9009) | Full-Stack / DB Engineer |
| [Tushar Chandra Das](https://www.linkedin.com/in/tushar-chandra-das-bb41b8392/) | Product / QA / Pitch |

---

<div align="center">

**ScopeLint · Team Tech Titans**

*Ask the hard questions before the first line of code.*

⭐ If you find ScopeLint useful, give the repository a star!

</div>
