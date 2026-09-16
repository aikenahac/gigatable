export const faqs = [
  [
    "What is Gigatable?",
    "Gigatable is an open-source React data grid built on TanStack Table and TanStack Virtual. Its CLI copies the TypeScript implementation into your application.",
  ],
  [
    "Is Gigatable a spreadsheet?",
    "No. It is a data grid with spreadsheet interactions such as editing, range selection, clipboard paste, fill, and history. It is not a workbook engine and does not provide formulas or XLSX file handling.",
  ],
  [
    "How is it different from TanStack Table?",
    "TanStack Table supplies headless row, column, and state models. Gigatable keeps that model and adds a rendered, virtualized grid plus editing, selection, clipboard, fill, and history behavior.",
  ],
  [
    "Can users copy and paste data from Excel or Google Sheets?",
    "Yes. Gigatable reads and writes rectangular TSV clipboard data. Columns can parse incoming strings into numbers, dates, enums, or other application values.",
  ],
  [
    "How does source installation work?",
    "Run npx gigatable init. The CLI validates the project, copies the component source, and installs TanStack Table, TanStack Virtual, and clsx.",
  ],
  [
    "Is Gigatable free for commercial projects?",
    "Yes. Gigatable is released under the MIT license for personal and commercial use.",
  ],
  [
    "How does it handle large datasets?",
    "The default renderer virtualizes rows and columns so only the visible windows are mounted. Real performance still depends on your data operations and cell renderers.",
  ],
];
