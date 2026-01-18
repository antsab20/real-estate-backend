export function toNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

export function toFiniteNumber(value: unknown): number | null {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

export function parseBoundedInt(
  value: unknown,
  defaultValue: number,
  min: number,
  max: number
): number {
  const parsed = toFiniteNumber(value);
  if (parsed === null) {
    return defaultValue;
  }
  const truncated = Math.trunc(parsed);
  return Math.min(Math.max(truncated, min), max);
}

export function sanitizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function parseBbox(value: unknown): [number, number, number, number] | null {
  if (typeof value !== "string") {
    return null;
  }
  const parts = value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length !== 4) {
    return null;
  }
  const numbers = parts.map((part) => toFiniteNumber(part));
  if (numbers.some((num) => num === null)) {
    return null;
  }
  const [w, s, e, n] = numbers as number[];
  return [w, s, e, n];
}
