import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Repository, retry, paginate } from "./dist/generics.js";
import { CsvExporter, JsonExporter } from "./dist/exporters.js";

test("repository CRUD preserves IDs and handles missing records", () => {
  const repo = new Repository();
  const item = { id: "p", quantity: 3 };
  repo.add(item);
  assert.throws(() => repo.add(item), /Duplicate/);
  assert.deepEqual(repo.findById("p"), item);
  repo.update("p", { id: "x", quantity: 0 });
  assert.deepEqual(repo.list(), [{ id: "p", quantity: 0 }]);
  assert.equal(repo.remove("p"), true);
  assert.equal(repo.findById("p"), undefined);
  assert.equal(repo.update("p", {}), undefined);
  assert.equal(repo.remove("p"), false);
});

for (const failures of [0, 1, 3]) {
  test("retry with " + failures + " failures", async () => {
    let calls = 0;
    const result = retry(async () => {
      if (++calls <= failures) throw new Error("failure " + calls);
      return 42;
    }, 3, 0);
    if (failures === 3) await assert.rejects(result, /failure 3/);
    else assert.equal(await result, 42);
    assert.equal(calls, Math.min(3, failures + 1));
  });
}

test("retry rejects invalid bounds", async () => {
  await assert.rejects(retry(async () => 1, 0, 0), RangeError);
  await assert.rejects(retry(async () => 1, 1, -1), RangeError);
});

test("pagination covers partial, empty and invalid pages", () => {
  assert.deepEqual(paginate(["a","b","c"], 2, 2),
    { data: ["c"], page: 2, limit: 2, total: 3, totalPages: 2 });
  assert.deepEqual(paginate([1], 3, 2).data, []);
  assert.equal(paginate([], 1, 2).totalPages, 0);
  assert.throws(() => paginate([], 1, 0), RangeError);
});

test("exporters preserve quotes, commas and newlines", () => {
  const rows = [{ text: 'a,"b"\nc' }, { count: 0 }];
  assert.deepEqual(JSON.parse(new JsonExporter().export(rows)), rows);
  assert.equal(new CsvExporter().export(rows), 'text,count\r\n"a,""b""\nc",\r\n,0');
});

function cli(...args) {
  return spawnSync(process.execPath, ["dist/cli.js", ...args], { encoding: "utf8" });
}

test("async timing goes to stderr and JSON stays readable", () => {
  const result = cli("example.json");
  assert.equal(result.status, 0);
  assert.match(result.stderr, /generate: \d+\.\d+ ms/);
  assert.deepEqual(JSON.parse(result.stdout), [{ products: 2, units: 12, outOfStock: 1 }]);
});

test("CLI exports CSV", () => {
  const result = cli("example.json", "csv");
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), "products,units,outOfStock\r\n2,12,1");
});

test("CLI handles missing input and invalid options", () => {
  for (const args of [[], ["example.json", "xml"], ["missing.json"]]) {
    const result = cli(...args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Usage|ENOENT/);
  }
});

test("invalid files never produce partial reports", async t => {
  const dir = await mkdtemp(join(tmpdir(), "report-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "data.json");
  const row = { id: "p", quantity: 1 };
  for (const [input, message] of [
    ["{", /Invalid JSON/],
    ["null", /Expected an array/],
    [JSON.stringify([row, { ...row, quantity: -1 }]), /Invalid product at row 2/],
    [JSON.stringify([row, row]), /Duplicate id/]
  ]) {
    await writeFile(file, input);
    const result = cli(file);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, message);
    assert.match(result.stderr, /generate:/);
  }
});
