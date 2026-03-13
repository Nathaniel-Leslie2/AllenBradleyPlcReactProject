import { useState, type FormEvent } from "react";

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
