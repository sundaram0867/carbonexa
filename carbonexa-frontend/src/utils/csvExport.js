const formulaPrefix = /^\s*[=+\-@]/;
const numericCell = /^-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

export function quoteCsvCell(value) {
  const text = String(value ?? '');
  const safeText = formulaPrefix.test(text) && !numericCell.test(text)
    ? `'${text}`
    : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

export function serializeCsvRows(rows, lineEnding = '\n') {
  return rows
    .map((row) => row.map(quoteCsvCell).join(','))
    .join(lineEnding);
}
