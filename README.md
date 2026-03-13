# PLC Communication With React (Allen-Bradley + `ethernet-ip`)

This project is a starter blueprint for a React + Tailwind UI that can:

1. Connect to an Allen-Bradley PLC.
2. Read a user-provided tag.
3. Display the value on a simple landing page.

## Why This Architecture

A browser cannot directly open EtherNet/IP TCP connections to a PLC on port `44818`.  
Use a backend bridge:

- `frontend` (React + Tailwind): UI only
- `backend` (Node + Express + `ethernet-ip`): PLC communication

React calls backend REST endpoints, and the backend talks to the PLC.

## Current Tooling Notes (March 13, 2026)

- Vite setup: `npm create vite@latest`
- Tailwind setup with Vite plugin: `tailwindcss` + `@tailwindcss/vite`
- `ethernet-ip` API pattern: `Controller.connect(ip, slot)`, `Tag`, `readTag`

## Prerequisites

- Node.js `20.19+` (recommended; aligns with current Vite docs)
- npm `10+`
- Network route from backend machine to PLC IP
- PLC slot number (usually `0` for CompactLogix, chassis slot for ControlLogix)
- Test PLC or non-production environment first

## Target Repository Layout

```text
PlcCommunicationWithReact/
  backend/
    src/
      server.js
    .env.example
    package.json
  frontend/
    src/
      App.tsx
      index.css
      main.tsx
    vite.config.ts
    package.json
  README.md
```

## 1. Scaffold Frontend (React + Tailwind)

From repo root:

```powershell
npm create vite@latest frontend -- --template react-ts
Set-Location frontend
npm install
npm install tailwindcss @tailwindcss/vite
Set-Location ..
```

Update `frontend/vite.config.ts`:

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:3001",
    },
  },
});
```

Update `frontend/src/index.css`:

```css
@import "tailwindcss";
```

Replace `frontend/src/App.tsx`:

```tsx
import { FormEvent, useState } from "react";

type ReadTagResponse = {
  tagName: string;
  program: string | null;
  value: unknown;
};

export default function App() {
  const [ip, setIp] = useState("192.168.1.10");
  const [slot, setSlot] = useState(0);
  const [tagName, setTagName] = useState("MyTag");
  const [program, setProgram] = useState("");
  const [connected, setConnected] = useState(false);
  const [status, setStatus] = useState("Idle");
  const [value, setValue] = useState<ReadTagResponse | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleConnect(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setStatus("Connecting...");
    setValue(null);

    try {
      const response = await fetch("/api/plc/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip, slot }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "Connect failed");
      }

      setConnected(true);
      setStatus(`Connected to ${ip} (slot ${slot})`);
    } catch (error) {
      setConnected(false);
      setStatus(error instanceof Error ? error.message : "Connect failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleReadTag() {
    setLoading(true);
    setStatus("Reading tag...");
    setValue(null);

    try {
      const response = await fetch("/api/plc/read-tag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tagName,
          program: program.trim() || null,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "Read failed");
      }

      setValue(data);
      setStatus("Read successful");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Read failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6 sm:p-10">
        <header className="space-y-2">
          <p className="text-xs uppercase tracking-widest text-cyan-400">
            Allen-Bradley PLC Reader
          </p>
          <h1 className="text-3xl font-semibold sm:text-4xl">
            PLC Landing Page
          </h1>
          <p className="text-slate-300">
            Connect to a PLC, enter a tag, and read the current value.
          </p>
        </header>

        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl">
          <form onSubmit={handleConnect} className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1 sm:col-span-1">
              <span className="text-sm text-slate-300">PLC IP</span>
              <input
                className="rounded-md border border-slate-700 bg-slate-800 px-3 py-2 outline-none ring-cyan-500 focus:ring"
                value={ip}
                onChange={(e) => setIp(e.target.value)}
                placeholder="192.168.1.10"
              />
            </label>

            <label className="flex flex-col gap-1 sm:col-span-1">
              <span className="text-sm text-slate-300">Slot</span>
              <input
                className="rounded-md border border-slate-700 bg-slate-800 px-3 py-2 outline-none ring-cyan-500 focus:ring"
                type="number"
                min={0}
                value={slot}
                onChange={(e) => setSlot(Number(e.target.value))}
              />
            </label>

            <button
              type="submit"
              className="rounded-md bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2"
              disabled={loading}
            >
              {loading ? "Working..." : "Connect"}
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1 sm:col-span-1">
              <span className="text-sm text-slate-300">Tag Name</span>
              <input
                className="rounded-md border border-slate-700 bg-slate-800 px-3 py-2 outline-none ring-cyan-500 focus:ring"
                value={tagName}
                onChange={(e) => setTagName(e.target.value)}
                placeholder="MyTag"
              />
            </label>

            <label className="flex flex-col gap-1 sm:col-span-1">
              <span className="text-sm text-slate-300">Program (optional)</span>
              <input
                className="rounded-md border border-slate-700 bg-slate-800 px-3 py-2 outline-none ring-cyan-500 focus:ring"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                placeholder="MainProgram"
              />
            </label>

            <button
              type="button"
              className="rounded-md bg-emerald-500 px-4 py-2 font-medium text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2"
              disabled={!connected || loading}
              onClick={handleReadTag}
            >
              {loading ? "Working..." : "Read Tag"}
            </button>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl">
          <p className="text-sm text-slate-300">Status</p>
          <p className="mt-1 font-medium text-cyan-300">{status}</p>

          {value && (
            <pre className="mt-4 overflow-auto rounded-md border border-slate-700 bg-slate-950 p-3 text-sm text-slate-100">
              {JSON.stringify(value, null, 2)}
            </pre>
          )}
        </section>
      </div>
    </main>
  );
}
```

## 2. Scaffold Backend (Express + `ethernet-ip`)

From repo root:

```powershell
New-Item -ItemType Directory backend
Set-Location backend
npm init -y
npm install express cors dotenv ethernet-ip
npm install -D nodemon
New-Item -ItemType Directory src
Set-Location ..
```

Replace `backend/package.json` scripts section:

```json
{
  "scripts": {
    "dev": "nodemon src/server.js",
    "start": "node src/server.js"
  }
}
```

Create `backend/.env.example`:

```env
PORT=3001
CORS_ORIGIN=http://localhost:5173
PLC_CONNECT_TIMEOUT_MS=10000
```

Create `backend/src/server.js`:

```js
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const { Controller, Tag } = require("ethernet-ip");

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3001);
const connectTimeoutMs = Number(process.env.PLC_CONNECT_TIMEOUT_MS || 10000);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:5173",
  })
);
app.use(express.json());

let plc = null;
let isConnected = false;
let endpoint = { ip: null, slot: null };

function withTimeout(promise, timeoutMs, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
    }),
  ]);
}

app.get("/api/health", (_, res) => {
  res.json({ ok: true, isConnected, endpoint });
});

app.post("/api/plc/connect", async (req, res) => {
  const { ip, slot = 0 } = req.body || {};

  if (!ip || typeof ip !== "string") {
    return res.status(400).json({ error: "ip is required" });
  }

  try {
    plc = new Controller();
    await withTimeout(plc.connect(ip, Number(slot)), connectTimeoutMs, "PLC connect");

    isConnected = true;
    endpoint = { ip, slot: Number(slot) };

    return res.json({
      connected: true,
      endpoint,
      properties: plc.properties,
    });
  } catch (error) {
    plc = null;
    isConnected = false;
    endpoint = { ip: null, slot: null };

    return res.status(500).json({
      error: error instanceof Error ? error.message : "Failed to connect",
    });
  }
});

app.post("/api/plc/read-tag", async (req, res) => {
  if (!plc || !isConnected) {
    return res.status(400).json({ error: "PLC is not connected" });
  }

  const { tagName, program = null } = req.body || {};
  if (!tagName || typeof tagName !== "string") {
    return res.status(400).json({ error: "tagName is required" });
  }

  try {
    const tag = program ? new Tag(tagName, program) : new Tag(tagName);
    await plc.readTag(tag);

    return res.json({
      tagName,
      program,
      value: tag.value,
    });
  } catch (error) {
    return res.status(500).json({
      error: error instanceof Error ? error.message : "Failed to read tag",
    });
  }
});

app.post("/api/plc/disconnect", async (_, res) => {
  try {
    if (plc && typeof plc.disconnect === "function") {
      await plc.disconnect();
    }
  } catch {
    // best effort only
  } finally {
    plc = null;
    isConnected = false;
    endpoint = { ip: null, slot: null };
  }

  return res.json({ disconnected: true });
});

app.listen(port, () => {
  console.log(`PLC backend listening on http://localhost:${port}`);
});
```

## 3. Run the App

Terminal 1:

```powershell
Set-Location backend
Copy-Item .env.example .env
npm run dev
```

Terminal 2:

```powershell
Set-Location frontend
npm run dev
```

Open `http://localhost:5173`.

Flow:

1. Enter PLC IP and slot.
2. Click **Connect**.
3. Enter tag name (and program name if needed).
4. Click **Read Tag**.
5. View JSON output.

## API Contract

`POST /api/plc/connect`

```json
{
  "ip": "192.168.1.10",
  "slot": 0
}
```

`POST /api/plc/read-tag`

```json
{
  "tagName": "MyTag",
  "program": null
}
```

`POST /api/plc/disconnect`

```json
{}
```

`GET /api/health`

```json
{
  "ok": true,
  "isConnected": true,
  "endpoint": {
    "ip": "192.168.1.10",
    "slot": 0
  }
}
```

## PLC Notes and Constraints

- `ethernet-ip` examples use `Controller.connect(ip, slot)` and `Tag` reads.
- Program-scoped tag syntax is supported via constructor program argument or full tag notation.
- Historical docs for `ethernet-ip` mention best support for atomic data types (for example `BOOL`, `DINT`, `REAL`).
- Validate tag naming and data-type behavior against your specific PLC firmware and project.

## Safety and Security Checklist

- Use a test PLC first.
- Keep read operations only until the read path is validated.
- Add authentication before exposing this backend outside localhost.
- Restrict host firewall rules to known operator stations/subnets.
- Log connect/read requests with timestamps and user identity.
- Add request rate limits and input validation in production.

## GitHub Repo Breakdown

Recommended branch model:

- `main`: protected production-ready branch
- `develop`: integration branch
- `feature/<short-name>`: feature work
- `hotfix/<short-name>`: urgent production fixes

Recommended commit style:

- `feat(ui): add plc connect form`
- `feat(api): add read-tag endpoint`
- `fix(api): handle timeout on connect`
- `docs(readme): add plc setup guide`

Recommended pull request checklist:

- Unit/manual test evidence for connect + read flows
- PLC safety impact reviewed
- No secrets committed (`.env` ignored)
- Updated README/API docs if behavior changed

## AI Context Section (For Future Agent Runs)

Use this section to quickly align any future AI agent with project intent and constraints.

### Project Purpose

- Build a web UI for PLC operators/engineers.
- Current scope: connect to an Allen-Bradley PLC and read one tag value.
- Protocol path: React UI -> Node API -> PLC (`ethernet-ip`).

### Non-Negotiable Constraints

- Do not try direct PLC sockets from browser code.
- Backend owns all PLC communication.
- Prefer safe read-only operations unless write behavior is explicitly requested.

### Key Files (Expected)

- `frontend/src/App.tsx`: landing page UI and API calls
- `frontend/vite.config.ts`: dev proxy and Tailwind plugin
- `backend/src/server.js`: PLC connection lifecycle and API endpoints
- `backend/.env`: runtime configuration

### Local Dev Commands

```powershell
# backend
Set-Location backend
npm run dev

# frontend
Set-Location frontend
npm run dev
```

### Definition of Done (Current Milestone)

- User can connect to PLC by IP + slot.
- User can input a tag and read value.
- UI clearly shows connection/read success or failure.
- README and API contract stay up to date.

## Suggested Next Steps

1. Add endpoint and UI for reading multiple tags in one request.
2. Add connection manager for multiple PLC endpoints.
3. Add write-tag flow with role-based access and audit logging.
4. Add tests with mocked PLC adapter.
5. Evaluate actively maintained alternatives if long-term maintenance is required.

## References

- Vite getting started: https://vite.dev/guide/
- Tailwind with Vite plugin: https://tailwindcss.com/docs/installation
- `node-ethernet-ip` README/API examples: https://github.com/cmseaton42/node-ethernet-ip
