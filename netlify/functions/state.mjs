import { getStore } from "@netlify/blobs";

const DEFAULT_NAMES = ["Anvar", "Arslan", "Ruslan", "Shokir"];

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export default async (req) => {
  const store = getStore({ name: "elektr", consistency: "strong" });
  const read = async (k, d) => (await store.get(k, { type: "json" })) ?? d;

  if (req.method === "GET") {
    return json({
      state: await read("state", {}),
      log: await read("log", []),
      names: await read("names", DEFAULT_NAMES),
    });
  }

  if (req.method === "POST") {
    let body;
    try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }

    const state = await read("state", {});
    let log = await read("log", []);
    let names = await read("names", DEFAULT_NAMES.slice());

    if (body.clearLog) log = [];
    if (body.removeLog) log = log.filter((e) => e.id !== body.removeLog);

    if (body.addName) {
      const n = String(body.addName).trim().slice(0, 30);
      if (n && !names.includes(n) && names.length < 40) names.push(n);
    }
    if (body.removeName) names = names.filter((n) => n !== body.removeName);

    const changes = body.changes || {};
    for (const [k, v] of Object.entries(changes)) {
      if (typeof k === "string" && k.length < 40) {
        if (v === false) state[k] = false; else delete state[k];
      }
    }

    const e = body.entry;
    if (e && typeof e === "object") {
      log.unshift({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        x: String(e.x || "").slice(0, 200),
        a: e.a ? 1 : 0,
        who: String(e.who || "").slice(0, 30),
        reason: e.reason ? String(e.reason).slice(0, 200) : undefined,
        c: e.c ?? null,
        k: e.k ?? null,
        cells: Array.isArray(e.cells) ? e.cells.slice(0, 80) : [],
        at: Date.now(),
      });
      log = log.slice(0, 500);
    }

    await store.setJSON("state", state);
    await store.setJSON("log", log);
    await store.setJSON("names", names);
    return json({ state, log, names });
  }

  return json({ error: "method" }, 405);
};

export const config = { path: "/api/state" };
