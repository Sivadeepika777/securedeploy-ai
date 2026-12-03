# SecureDeploy AI — Pre-Deployment Security & Misconfiguration Scanner

SecureDeploy AI is a full-stack pre-deployment security and DevSecOps platform that scans project archives (`.zip`) and public GitHub repositories before deployment, calculates a weighted risk score and deployment readiness verdict, explains why each vulnerability is dangerous, and provides a Gemini-powered **AI Security Assistant** alongside a **What-If Security Simulator**.

---

## Key Features

- **Multi-Engine Pre-Deployment Scanner (`server/scanners/`)**
  - **Secret Scanner (`secretScanner.ts`)**: Detects hardcoded API keys, private keys, database connection URIs, cloud credentials, and high-entropy tokens.
  - **Dependency Scanner (`dependencyScanner.ts`)**: Audits `package.json`, `requirements.txt`, and `pom.xml` against known CVE advisories and builds dependency graphs.
  - **Configuration Scanner (`configScanner.ts`)**: Flags insecure `.env`, CORS, debug mode, TLS/SSL, and cookie/session settings.
  - **Code Misconfiguration Scanner (`misconfigScanner.ts`)**: Detects dangerous execution sinks (`eval`, SQL string concatenation, unsafe subprocess calls, weak crypto).
  - **Docker Scanner (`dockerScanner.ts`)**: Audits `Dockerfile` definitions for `root` execution, `:latest` tags, exposed sensitive ports, and leaked secrets.
  - **Infrastructure-as-Code Scanner (`infraScanner.ts`)**: Inspects Terraform (`.tf`) and Kubernetes/YAML manifests for public buckets, `0.0.0.0/0` ingress rules, and privileged pods.
- **Input Methods**
  - **Project ZIP Upload** (validated via `multer` + `jszip`)
  - **Public GitHub Repository Scanning** (`githubFetcher.ts`)
  - **Demo Repositories** (Vulnerable vs. Hardened baseline projects)
- **AI Security Assistant (`server/ai/geminiService.ts`)**
  - Dedicated full-page **AI Assistant** workspace + floating bottom-right assistant drawer.
  - Grounded strictly in the active scan, focused vulnerability details, and recent scan history via backend-only `@google/genai` calls (API key never exposed to the browser).
- **What-If Security Simulator (`src/components/WhatIfSimulatorView.tsx`)**
  - Simulates fixing or suppressing specific findings in real time and previews the updated risk score and deployment gate status.
- **Analytics, Compliance & Reporting**
  - **Security Dashboard**, **Dependency Map**, **CycloneDX SBOM Generator** (`sbomBuilder.ts`), **Health Centre**, **Security Trends**, **Scan History**, **Compare Scans**, **Risk Policy Settings**, and **Exportable PDF / JSON / Markdown Security Reports** (`reportBuilder.ts`).
- **Authentication & 10-Accent Cybersecurity Theme System**
  - Sign up, sign in, password reset UI, profile management, salted `scrypt` password hashing, and persistent Light / Dark / System modes with 10 selectable cybersecurity accent palettes.

---

## Tech Stack & Dependencies

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Motion (`motion/react`), jsPDF
- **Backend**: Node.js (`>= 22.0.0`, uses built-in `node:sqlite`), Express 4, Multer, JSZip, `@google/genai`
- **Dependency Management**: Defined in `package.json` (`bun.lock` also included). *(This project is 100% TypeScript/Node.js and does not require Python or a Python `requirements.txt`.)*

---

## Project Structure

```text
SecureDeploy_AI_Complete_Project/
├── .env.example                 # Environment variable template (placeholders only)
├── .gitignore                   # Git exclusions (node_modules, dist, .env*, data/, etc.)
├── index.html                   # HTML entry point and font/meta configuration
├── metadata.json                # Application metadata
├── package.json                 # Node dependencies and npm scripts
├── bun.lock                     # Dependency lockfile
├── tsconfig.json                # TypeScript configuration
├── vite.config.ts               # Vite + Tailwind v4 configuration
├── server.ts                    # Express server + API routes + Vite SSR/static middleware
├── server/
│   ├── types.ts                 # Shared backend domain & scanner types
│   ├── ai/
│   │   └── geminiService.ts     # Server-side Gemini AI Security & Support assistant
│   ├── db/
│   │   └── database.ts          # SQLite schema, auth hashing, sessions, scans & preferences
│   ├── reports/
│   │   ├── reportBuilder.ts     # Executive summary & remediation report builder
│   │   └── sbomBuilder.ts       # CycloneDX SBOM generator
│   └── scanners/
│       ├── configScanner.ts
│       ├── demoProjects.ts
│       ├── dependencyScanner.ts
│       ├── dockerScanner.ts
│       ├── githubFetcher.ts     # Public GitHub repository tree & file fetcher
│       ├── infraScanner.ts
│       ├── misconfigScanner.ts
│       ├── orchestrator.ts      # Risk score, priority ranking & policy evaluation
│       └── secretScanner.ts
└── src/
    ├── App.tsx                  # Main application shell, navigation & theme syncing
    ├── index.css                # Tailwind v4 imports & 10-color CSS variable themes
    ├── main.tsx                 # React entry point
    ├── types.ts                 # Frontend TypeScript interfaces
    ├── api/
    │   └── client.ts            # Typed API client
    ├── assets/images/           # Generated security architecture & UI visuals
    ├── theme/
    │   └── accentThemes.ts      # 10 cybersecurity accent theme definitions
    └── components/              # Dashboard, Scanner, AI Assistant, What-If Simulator, Reports, Auth, etc.
```

---

## Installation & Running Locally

### 1. Prerequisites
- **Node.js 22.0.0 or higher** (required for Node's built-in `node:sqlite` module)
- **npm** (included with Node.js)
- A **Google Gemini API key** (for the AI Security Assistant and automated AI scan summaries)

### 2. Configure Environment Variables
Copy `.env.example` to `.env` in the project root:

```bash
cp .env.example .env
```

Edit `.env` and replace the placeholder values:

```env
GEMINI_API_KEY="your_real_gemini_api_key_here"
APP_URL="http://localhost:3000"
```

> **Security Note**: Never commit `.env` or hardcode API keys in source files. `.gitignore` automatically ignores `.env*` while keeping `.env.example`.

### 3. Install Dependencies

```bash
npm install
```

### 4. Run in Development Mode
Starts the Express backend and Vite dev middleware on port **3000**:

```bash
npm run dev
```

Open your browser to: `http://localhost:3000`

### 5. Build & Run in Production Mode

```bash
npm run build
npm start
```

### 6. Type Check

```bash
npm run lint
```

---

## Opening in Visual Studio Code

1. Extract `SecureDeploy_AI_Complete_Project.zip` to a folder on your computer.
2. Open **Visual Studio Code**.
3. Go to **File → Open Folder...** and select the extracted `SecureDeploy_AI_Complete_Project` folder.
4. Open the integrated terminal (**Terminal → New Terminal** or `` Ctrl+` ``).
5. Run `npm install`, configure `.env` from `.env.example`, and run `npm run dev`.
