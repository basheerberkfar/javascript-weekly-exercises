import type { IncomingMessage, ServerResponse } from "node:http";

export class HttpError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}

export function send(res: ServerResponse, status: number, data?: unknown) {
  if (status === 204) return res.writeHead(204).end();
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

export async function json(req: IncomingMessage): Promise<unknown> {
  const type = req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
  if (type && type !== "application/json") throw new HttpError(415, "Expected application/json");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 65536) {
      req.resume();
      throw new HttpError(413, "Body too large");
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
}

export function list<T extends object>(rows: T[], query: URLSearchParams, keys: (keyof T & string)[]) {
  const errors: Record<string, string> = {};
  function integer(key: string, fallback: number, max = Number.MAX_SAFE_INTEGER) {
    const raw = query.get(key) ?? String(fallback);
    if (!/^[1-9]\d*$/.test(raw) || Number(raw) > max) errors[key] = "Expected an integer from 1 to " + max;
    return Number(raw);
  }
  const page = integer("page", 1);
  const limit = integer("limit", 10, 100);
  const sort = query.get("sort");
  if (sort !== null) {
    const key = keys.find(k => sort === k || sort === "-" + k);
    if (!key) errors.sort = "Choose " + keys.join(", ") + " with optional - prefix";
    else {
      const direction = sort.startsWith("-") ? -1 : 1;
      rows.sort((a, b) => a[key] === b[key] ? 0 : a[key] < b[key] ? -direction : direction);
    }
  }
  if (Object.keys(errors).length) throw new HttpError(400, "Invalid query", errors);
  const start = (page - 1) * limit;
  return { data: rows.slice(start, start + limit), page, limit,
    total: rows.length, totalPages: Math.ceil(rows.length / limit) };
}
