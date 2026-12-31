/**
 * A `parseValue` for ISO `YYYY-MM-DD` demo columns: blank clears, a real date inside the bounds is kept, and anything
 * else is rejected (`undefined`), so a bad paste leaves the cell as it was.
 */
export function parseDemoDate(
  input: string,
  min?: string,
  max?: string,
): string | undefined {
  const value = input.trim();
  if (value === "") {
    return "";
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return undefined;
  }
  if ((min && value < min) || (max && value > max)) {
    return undefined;
  }
  return value;
}
