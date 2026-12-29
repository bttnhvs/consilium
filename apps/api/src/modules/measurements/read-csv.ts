/** Spreadsheet programs in Hungary still save windows-1250. */
export function decodeText(bytes: Buffer): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1250').decode(bytes);
  }
}

export interface CsvRow {
  /** Line in the file, counted from 1. */
  line: number;
  cells: string[];
}

/** Rows with content; quoted cells may hold separators and line breaks. */
export function readCsv(text: string): CsvRow[] {
  const separator = detectSeparator(text);
  const rows: CsvRow[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let start = 1;
  const endRow = () => {
    cells.push(cell.trim());
    if (cells.some((c) => c !== '')) rows.push({ line: start, cells });
    cells = [];
    cell = '';
  };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '\n') line++;
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (char === '"' && cell.trim() === '') {
      cell = '';
      quoted = true;
    } else if (char === separator) {
      cells.push(cell.trim());
      cell = '';
    } else if (char === '\n') {
      endRow();
      start = line;
    } else if (char !== '\r') cell += char;
  }
  endRow();
  return rows;
}

/** The candidate that is most frequent in the first line outside quotes. */
function detectSeparator(text: string): string {
  const header = (text.split(/\r?\n/).find((l) => l.trim() !== '') ?? '')
    // Units and decimals in quotes would win otherwise.
    .replace(/"[^"]*"/g, '');
  const count = (char: string) => header.split(char).length;
  return [';', '\t', ','].reduce((best, char) =>
    count(char) > count(best) ? char : best,
  );
}
