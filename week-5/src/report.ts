import { readFile } from "node:fs/promises";
import { Repository } from "./generics.js";

function timed<This, Args extends unknown[], Result>(
  method: (this: This, ...args: Args) => Promise<Result>,
  context: ClassMethodDecoratorContext<This, (this: This, ...args: Args) => Promise<Result>>
) {
  return async function (this: This, ...args: Args) {
    const start = performance.now();
    try {
      return await method.apply(this, args);
    } finally {
      console.error(String(context.name) + ": " + (performance.now() - start).toFixed(2) + " ms");
    }
  };
}

interface Product {
  id: string;
  quantity: number;
}

function isProduct(value: unknown): value is Product {
  return typeof value === "object" && value !== null &&
    "id" in value && typeof value.id === "string" && value.id.trim() !== "" &&
    "quantity" in value && typeof value.quantity === "number" &&
    Number.isSafeInteger(value.quantity) && value.quantity >= 0;
}

export class InventoryReport {
  @timed
  async generate(path: string) {
    const input = await readFile(path, "utf8");
    const rows: unknown = JSON.parse(input);
    if (!Array.isArray(rows)) throw new Error("Expected an array of products");

    const products = new Repository<Product>();
    for (const [index, row] of rows.entries()) {
      if (!isProduct(row)) throw new Error("Invalid product at row " + (index + 1));
      if (products.findById(row.id)) throw new Error("Duplicate id at row " + (index + 1));
      products.add(row);
    }

    const items = products.list();
    const units = items.reduce((sum, item) => sum + item.quantity, 0);
    if (!Number.isSafeInteger(units)) throw new Error("Total exceeds safe integer range");
    return { products: items.length, units, outOfStock: items.filter(p => p.quantity === 0).length };
  }
}
