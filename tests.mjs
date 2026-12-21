import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { request } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { api } from "./dist/router.js";
import { Storage } from "./dist/storage.js";

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), "raw-api-"));
  const file = join(dir, "db.json");
  t.after(() => rm(dir, { recursive: true, force: true }));
  const server = api(new Storage(file));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port;
  async function call(
    path,
    method = "GET",
    data,
    status = 200,
    type = "application/json",
  ) {
    const response = await fetch(base + path, {
      method,
      headers: { "Content-Type": type },
      body: typeof data === "string" ? data : JSON.stringify(data),
    });
    assert.equal(response.status, status, method + " " + path);
    const text = await response.text();
    return {
      headers: response.headers,
      result: text ? JSON.parse(text) : undefined,
    };
  }
  return { call, file };
}

test("health and UTC time", async (t) => {
  const { call } = await setup(t);
  assert.equal((await call("/health")).result.status, "ok");
  const { time } = (await call("/time")).result;
  assert.equal(new Date(time).toISOString(), time);
});

test("echo returns nested JSON, including Unicode and null", async (t) => {
  const { call } = await setup(t);
  for (const data of [{ hello: ["مرحبا", 1] }, null, false]) {
    assert.deepEqual((await call("/echo", "POST", data)).result, data);
  }
});

test("bad bodies, media types and size limits", async (t) => {
  const { call } = await setup(t);
  await call("/echo", "POST", "{", 400);
  await call("/echo", "POST", "", 400);
  await call("/echo", "POST", "{}", 415, "text/plain");
  await call("/echo", "POST", "x".repeat(70000), 413);
});

test("unknown path, missing item and wrong method", async (t) => {
  const { call } = await setup(t);
  await call("/other", "GET", undefined, 404);
  await call("/items/no", "GET", undefined, 404);
  const { headers } = await call("/items", "DELETE", undefined, 405);
  assert.equal(headers.get("Allow"), "GET, POST");
});

test("field errors are returned together", async (t) => {
  const { call } = await setup(t);
  for (const price of [0, -1, "3", null]) {
    const { result } = await call("/items", "POST", { name: " ", price }, 400);
    assert.deepEqual(Object.keys(result.fields), ["name", "price"]);
  }
  assert.equal((await call("/items")).result.total, 0);
});

test("concurrent item writes persist and support lookup", async (t) => {
  const { call, file } = await setup(t);
  const saved = await Promise.all(
    [10, 2, 4].map((price) =>
      call("/items", "POST", { name: " pen ", price }, 201),
    ),
  );
  assert.equal((await new Storage(file).read()).items.length, 3);
  const { headers, result } = saved[0];
  assert.equal(result.name, "pen");
  assert.deepEqual((await call(headers.get("Location"))).result, result);
  const page = (await call("/items?sort=-price&limit=2&page=2")).result;
  assert.deepEqual(page, {
    data: [saved[1].result],
    page: 2,
    limit: 2,
    total: 3,
    totalPages: 2,
  });
});

test("pagination rejects invalid values", async (t) => {
  const { call } = await setup(t);
  const { result } = await call(
    "/items?page=0&limit=101&sort=id",
    "GET",
    undefined,
    400,
  );
  assert.deepEqual(Object.keys(result.fields), ["page", "limit", "sort"]);
});

test("notes contract covers creation, listing, replacement and deletion", async (t) => {
  const { call } = await setup(t);
  const { headers, result } = await call(
    "/notes",
    "POST",
    { title: " B ", body: "Hi" },
    201,
  );
  const path = headers.get("Location");
  assert.equal(path, "/notes/" + result.id);
  assert.equal(result.title, "B");
  await call("/notes", "POST", { title: "A", body: "Hello" }, 201);
  assert.equal((await call("/notes?sort=title")).result.data[0].title, "A");
  const changed = { title: "New", body: "Text" };
  await call(path, "PUT", changed);
  assert.deepEqual((await call(path)).result, { id: result.id, ...changed });
  assert.equal((await call(path, "DELETE", undefined, 204)).result, undefined);
  await call(path, "GET", undefined, 404);
  await call(path, "PUT", changed, 404);
  await call(path, "DELETE", undefined, 404);
});

test("invalid note cannot be stored", async (t) => {
  const { call } = await setup(t);
  const { result } = await call(
    "/notes",
    "POST",
    { title: "x".repeat(121) },
    400,
  );
  assert.deepEqual(Object.keys(result.fields), ["title", "body"]);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  test(
    signal + " drains an active POST and saves it before restart",
    {
      skip: process.platform === "win32",
      timeout: 8000,
    },
    async (t) => {
      const { file } = await setup(t);
      async function start() {
        const child = spawn(process.execPath, ["dist/server.js"], {
          env: { ...process.env, PORT: "0", DATA_FILE: file },
        });
        t.after(() => {
          if (child.exitCode === null) child.kill("SIGKILL");
        });
        const [line] = await once(child.stdout, "data");
        return { child, url: line.toString().trim() };
      }
      const { child, url } = await start();
      const req = request(url + "/items", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Connection: "close",
          Expect: "100-continue",
        },
      });
      const response = once(req, "response");
      req.flushHeaders();
      await once(req, "continue");
      const ended = once(child, "exit");
      child.kill(signal);
      req.end('{"name":"Book","price":3}');
      const [res] = await response;
      res.resume();
      assert.equal(res.statusCode, 201);
      assert.deepEqual(await ended, [0, null]);
      const restarted = await start();
      const page = await (await fetch(restarted.url + "/items")).json();
      assert.equal(page.data[0].name, "Book");
      const done = once(restarted.child, "exit");
      restarted.child.kill(signal);
      await done;
    },
  );
}
