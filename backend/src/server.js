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
const unsupportedTypeRegex = /Unrecognized Type Passed Read from Controller:\s*(\d+)/;
const maxStringLength = Number(process.env.PLC_MAX_STRING_LENGTH || 512);

function createTag(tagName, program = null) {
    return program ? new Tag(tagName, program) : new Tag(tagName);
}

function extractUnsupportedTypeCode(error) {
    const message = error instanceof Error ? error.message : String(error);
    const match = message.match(unsupportedTypeRegex);
    return match ? Number(match[1]) : null;
}

async function tryReadLogixString(baseTagName, program = null) {
    const lenTag = createTag(`${baseTagName}.LEN`, program);
    await plc.readTag(lenTag);

    const length = Number(lenTag.value);
    if (!Number.isInteger(length) || length < 0) {
        throw new Error(`Invalid LEN value for ${baseTagName}.LEN: ${lenTag.value}`);
    }
    if (length > maxStringLength) {
        throw new Error(`LEN value ${length} exceeds max allowed ${maxStringLength}`);
    }
    if (length === 0) {
        return "";
    }

    const chars = [];
    for (let index = 0; index < length; index += 1) {
        const byteTag = createTag(`${baseTagName}.DATA[${index}]`, program);
        await plc.readTag(byteTag);

        const byteValue = Number(byteTag.value);
        if (!Number.isInteger(byteValue) || byteValue < 0 || byteValue > 255) {
            throw new Error(
                `Invalid DATA byte at ${baseTagName}.DATA[${index}]: ${byteTag.value}`
            );
        }

        chars.push(String.fromCharCode(byteValue));
    }

    return chars.join("");
}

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
        const tag = createTag(tagName, program);
        await plc.readTag(tag);

        return res.json({
            tagName,
            program,
            value: tag.value,
            typeCode: tag.type ?? null,
            decodedAs: "atomic",
        });
    } catch (error) {
        const unsupportedTypeCode = extractUnsupportedTypeCode(error);

        if (unsupportedTypeCode !== null) {
            try {
                const stringValue = await tryReadLogixString(tagName, program);
                return res.json({
                    tagName,
                    program,
                    value: stringValue,
                    typeCode: unsupportedTypeCode,
                    decodedAs: "logix-string-fallback",
                });
            } catch (fallbackError) {
                return res.status(422).json({
                    error: `Unsupported PLC data type for direct read (${unsupportedTypeCode})`,
                    details: error instanceof Error ? error.message : "Read failed",
                    fallbackError:
                        fallbackError instanceof Error
                            ? fallbackError.message
                            : "String fallback failed",
                    hint:
                        "Read an atomic member tag (for example SomeUdt.Member) or use a library that supports UDT/STRING natively.",
                });
            }
        }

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
