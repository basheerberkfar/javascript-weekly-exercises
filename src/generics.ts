import { setTimeout as sleep } from "node:timers/promises";

export interface Entity {
  id: string;
}

export class Repository<T extends Entity> {
  private items = new Map<string, T>();

  add(item: T): void {
    if (this.items.has(item.id)) throw new Error("Duplicate id");
    this.items.set(item.id, { ...item });
  }

  findById(id: string): T | undefined {
    const item = this.items.get(id);
    return item && { ...item };
  }

  list(): T[] {
    return Array.from(this.items.values(), item => ({ ...item }));
  }

  update(id: string, changes: Partial<Omit<T, "id">>): T | undefined {
    const item = this.items.get(id);
    if (!item) return undefined;
    this.items.set(id, { ...item, ...changes, id });
    return this.findById(id);
  }

  remove(id: string): boolean {
    return this.items.delete(id);
  }
}

function positive(value: number, name: string) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new RangeError(name + " must be a positive integer");
  }
}

export async function retry<T>(
  fn: () => Promise<T>,
  attempts: number,
  backoff: number
): Promise<T> {
  positive(attempts, "attempts");
  if (!Number.isFinite(backoff) || backoff < 0) throw new RangeError("Invalid delay");
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt === attempts) throw error;
      await sleep(backoff);
    }
  }
}

export function paginate<T>(items: readonly T[], page: number, limit: number) {
  positive(page, "page");
  positive(limit, "limit");
  const start = (page - 1) * limit;
  return {
    data: items.slice(start, start + limit),
    page, limit, total: items.length, totalPages: Math.ceil(items.length / limit)
  };
}
