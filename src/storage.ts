import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export type Item = { id: string; name: string; price: number };
export type Note = { id: string; title: string; body: string };
type Database = { items: Item[]; notes: Note[] };

export class Storage {
  private pending = Promise.resolve();

  constructor(private file: string) {}

  async read(): Promise<Database> {
    try {
      const data = JSON.parse(await readFile(this.file, "utf8"));
      if (!Array.isArray(data?.items) || !Array.isArray(data?.notes)) {
        throw new Error("Invalid storage format");
      }
      return data;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return { items: [], notes: [] };
      throw error;
    }
  }

  // Serialize read-modify-write cycles within this server process.
  change<T>(edit: (db: Database) => T): Promise<T> {
    const task = this.pending.then(async () => {
      const db = await this.read();
      const result = edit(db);
      await mkdir(dirname(this.file), { recursive: true });
      const tmp = this.file + ".tmp";
      await writeFile(tmp, JSON.stringify(db, null, 2));
      await rename(tmp, this.file);
      return result;
    });
    this.pending = task.then(() => {}, () => {});
    return task;
  }

  drain() { return this.pending; }
}
