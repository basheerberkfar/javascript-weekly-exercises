import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { HttpError, json, list, send } from "./http.js";
import { Storage } from "./storage.js";

function object(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}

function item(input: unknown) {
  const { name, price } = object(input);
  const fields: Record<string, string> = {};
  if (typeof name !== "string" || !name.trim()) fields.name = "Name is required";
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
    fields.price = "Expected a number greater than 0";
  }
  if (Object.keys(fields).length) throw new HttpError(400, "Validation failed", fields);
  return { name: (name as string).trim(), price: price as number };
}

function note(input: unknown) {
  const data = object(input);
  const fields: Record<string, string> = {};
  function text(key: string, max: number) {
    const value = data[key];
    const result = typeof value === "string" ? value.trim() : "";
    if (!result || result.length > max) fields[key] = "Expected 1–" + max + " characters";
    return result;
  }
  const result = { title: text("title", 120), body: text("body", 5000) };
  if (Object.keys(fields).length) throw new HttpError(400, "Validation failed", fields);
  return result;
}

type Handler = (req: IncomingMessage, res: ServerResponse, url: URL, id: string) => Promise<void>;
type Route = { pattern: RegExp; handlers: Record<string, Handler> };

export function api(store: Storage) {
  const routes: Route[] = [
    { pattern: /^\/health$/, handlers: {
      GET: async (_, res) => { send(res, 200, { status: "ok" }); }
    }},
    { pattern: /^\/time$/, handlers: {
      GET: async (_, res) => { send(res, 200, { time: new Date().toISOString() }); }
    }},
    { pattern: /^\/echo$/, handlers: {
      POST: async (req, res) => { send(res, 200, await json(req)); }
    }}
  ];

  for (const resource of ["items", "notes"] as const) {
    const collection: Route["handlers"] = {
      GET: async (_, res, url) => {
        const db = await store.read();
        send(res, 200, resource === "items"
          ? list(db.items, url.searchParams, ["name", "price"])
          : list(db.notes, url.searchParams, ["title"]));
      },
      POST: async (req, res) => {
        const input = await json(req);
        const id = randomUUID();
        const saved = await store.change(db => {
          if (resource === "items") {
            const row = { id, ...item(input) };
            db.items.push(row);
            return row;
          }
          const row = { id, ...note(input) };
          db.notes.push(row);
          return row;
        });
        res.setHeader("Location", "/" + resource + "/" + id);
        send(res, 201, saved);
      }
    };
    const single: Route["handlers"] = {
      GET: async (_, res, url, id) => {
        const row = (await store.read())[resource].find(r => r.id === id);
        if (!row) throw new HttpError(404, "Not found");
        send(res, 200, row);
      }
    };
    if (resource === "notes") {
      single.PUT = async (req, res, _, id) => {
        const replacement = { id, ...note(await json(req)) };
        await store.change(db => {
          const index = db.notes.findIndex(n => n.id === id);
          if (index < 0) throw new HttpError(404, "Not found");
          db.notes[index] = replacement;
        });
        send(res, 200, replacement);
      };
      single.DELETE = async (_, res, url, id) => {
        await store.change(db => {
          const index = db.notes.findIndex(n => n.id === id);
          if (index < 0) throw new HttpError(404, "Not found");
          db.notes.splice(index, 1);
        });
        send(res, 204);
      };
    }
    routes.push({ pattern: new RegExp("^/" + resource + "$"), handlers: collection },
      { pattern: new RegExp("^/" + resource + "/([^/]+)$"), handlers: single });
  }

  return createServer(async (req, res) => {
    try {
      const url = new URL("http://localhost" + req.url);
      for (const route of routes) {
        const match = route.pattern.exec(url.pathname);
        if (!match) continue;
        const handle = route.handlers[req.method ?? ""];
        if (!handle) {
          res.setHeader("Allow", Object.keys(route.handlers).join(", "));
          throw new HttpError(405, "Method not allowed");
        }
        await handle(req, res, url, match[1] ?? "");
        return;
      }
      throw new HttpError(404, "Not found");
    } catch (error) {
      req.resume();
      if (error instanceof HttpError) send(res, error.status, { error: error.message, fields: error.fields });
      else {
        console.error(error);
        send(res, 500, { error: "Internal server error" });
      }
    }
  });
}
