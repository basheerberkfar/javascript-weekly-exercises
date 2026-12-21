import { CsvExporter, JsonExporter } from "./exporters.js";
import { InventoryReport } from "./report.js";

async function main(args: string[]) {
  const [file, format = "json"] = args;
  if (!file || args.length > 2 || (format !== "json" && format !== "csv")) {
    throw new Error("Usage: node dist/cli.js <file.json> [json|csv]");
  }
  const report = await new InventoryReport().generate(file);
  const exporter = format === "csv" ? new CsvExporter() : new JsonExporter();
  console.log(exporter.export([report]));
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  const message = error instanceof Error ? error.message : "Report failed";
  console.error(error instanceof SyntaxError ? "Invalid JSON" : message);
  process.exitCode = 1;
}
