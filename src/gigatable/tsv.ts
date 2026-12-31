/**
 * Tab-separated clipboard text, Excel/Sheets compatible. Adapted from TanStack Table's spreadsheet example
 * (`examples/react/spreadsheet/src/spreadsheetModel.ts`).
 */

/**
 * Escapes one value: quotes fields with tabs, newlines or quotes, and prefixes values that a spreadsheet would run
 * as a formula (`=`, `+`, `-`, `@`) with an apostrophe.
 *
 * @param {string} text The cell text.
 * @return {string} The TSV field.
 */
export const escapeTsvValue = (text: string): string => {
  const safeText =
    /^[\t\r ]*[=+@]/.test(text) || /^[\t\r ]*-(?!\d)/.test(text)
      ? `'${text}`
      : text;
  return /["\t\n\r]/.test(safeText)
    ? `"${safeText.replace(/"/g, '""')}"`
    : safeText;
};

/**
 * Serializes a matrix of cell texts. A single cell is copied as its plain text, so pasting it into a text field (e.g. a
 * multi-line comment) gives the original value without TSV quotes or a formula apostrophe.
 *
 * @param {Array<Array<string>>} matrix Rows of cell texts.
 * @return {string} TSV text.
 */
export const serializeTsv = (matrix: Array<Array<string>>): string =>
  matrix.length === 1 && matrix[0].length === 1
    ? matrix[0][0]
    : matrix.map((row) => row.map(escapeTsvValue).join("\t")).join("\n");

/**
 * Parses TSV with quoted fields (as Excel and Google Sheets write them). A trailing newline does not add a row.
 *
 * @param {string} text Clipboard text.
 * @return {Array<Array<string>>} Rows of cell texts; never empty.
 */
export const parseTsv = (text: string): Array<Array<string>> => {
  const rows: Array<Array<string>> = [[]];
  let value = "";
  let quoted = false;

  for (let index = 0; index < text.length; index++) {
    const character = text[index];

    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        value += '"';
        index++;
      } else if (character === '"') {
        quoted = false;
      } else {
        value += character;
      }
      continue;
    }

    if (character === '"' && value.length === 0) {
      quoted = true;
    } else if (character === "\t") {
      rows[rows.length - 1].push(value);
      value = "";
    } else if (character === "\n") {
      rows[rows.length - 1].push(value);
      rows.push([]);
      value = "";
    } else if (character !== "\r") {
      value += character;
    }
  }

  rows[rows.length - 1].push(value);

  if (
    rows.length > 1 &&
    rows[rows.length - 1].length === 1 &&
    rows[rows.length - 1][0] === ""
  ) {
    rows.pop();
  }

  return rows;
};
