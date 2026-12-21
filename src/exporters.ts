type Row = Record<string, string | number | boolean | null>;

export abstract class Exporter {
  abstract export(rows: readonly Row[]): string;
}

export class JsonExporter extends Exporter {
  export(rows: readonly Row[]) {
    return JSON.stringify(rows, null, 2);
  }
}

function cell(value: Row[string] | undefined) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

export class CsvExporter extends Exporter {
  export(rows: readonly Row[]) {
    const keys = [...new Set(rows.flatMap(row => Object.keys(row)))];
    const lines = rows.map(row =>
      keys.map(key => cell(Object.hasOwn(row, key) ? row[key] : undefined)).join(",")
    );
    return [keys.map(cell).join(","), ...lines].join("\r\n");
  }
}
