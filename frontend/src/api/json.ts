export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function decodeArray<T>(value: unknown, decodeItem: (item: unknown) => T): T[] {
  if (!Array.isArray(value)) throw new Error("Expected an array.");
  return value.map(decodeItem);
}
