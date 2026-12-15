import { getStore } from "@netlify/blobs";

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export default async (req) => {
  const store = getStore({ name: "elektr", consistency: "strong" });

  if (req.method === "GET") {
    const state = (await store.get("state", { type: "json" })) || {};
    const log = (await store.get("log", { type: "json" })) || [];
    return json({ state, log });
  }

  if (req.method === "POST") {
    let body;
    try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }

    const state = (await store.get("state", { type: "json" })) || {};
    let log = (await store.get("log", { type: "json" })) || [];

    if (body.clearLog) {
      log = [];
    } else if (body.removeLog) {
      log = log.filter((e) => e.id !== body.removeLog);
    } else {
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
          x: String(e.x || "").slice(0, 120),
          a: e.a ? 1 : 0,
          who: String(e.who || "").slice(0, 30),
          c: e.c ?? null,
          k: e.k ?? null,
          cells: Array.isArray(e.cells) ? e.cells.slice(0, 80) : [],
          at: Date.now(),
        });
        log = log.slice(0, 500);
      }
    }

    await store.setJSON("state", state);
    await store.setJSON("log", log);
    return json({ state, log });
  }

  return json({ error: "method" }, 405);
};

export const config = { path: "/api/state" };
