export type MatchStrategy = "NONE" | "EXACT_MATCH" | "SET_OVERLAP" | "BOOLEAN_EQUAL" | "NUMERIC_MIN" | "RANGE_OVERLAP";

function normalizeString(value: string) {
  return value.trim().toLowerCase();
}

export function exactMatch(required: unknown, provided: unknown): number {
  if (typeof required === "string" && typeof provided === "string") {
    return normalizeString(required) === normalizeString(provided) ? 1 : 0;
  }
  return JSON.stringify(required) === JSON.stringify(provided) ? 1 : 0;
}

export function setOverlap(required: unknown, provided: unknown): number {
  if (!Array.isArray(required) || !Array.isArray(provided)) return 0;
  const left = new Set(required.map((value) => normalizeString(String(value))));
  const right = new Set(provided.map((value) => normalizeString(String(value))));
  if (left.size === 0 || right.size === 0) return 0;
  let intersection = 0;
  for (const value of left) if (right.has(value)) intersection++;
  return intersection / new Set([...left, ...right]).size;
}

export function numericMin(required: unknown, provided: unknown): number {
  if (typeof required !== "number" || typeof provided !== "number" || !Number.isFinite(required) || !Number.isFinite(provided)) return 0;
  if (required === 0) return provided >= 0 ? 1 : 0;
  if (required < 0) return 0;
  if (provided >= required) return 1;
  return Math.max(0, Math.min(1, provided / required));
}

export function booleanEqual(required: unknown, provided: unknown): number {
  return typeof required === "boolean" && typeof provided === "boolean" && required === provided ? 1 : 0;
}

export function rangeOverlap(required: unknown, provided: unknown): number {
  if (!required || !provided || typeof required !== "object" || typeof provided !== "object") return 0;
  const r = required as { min: number; max: number };
  const p = provided as { min: number; max: number };
  if (![r.min, r.max, p.min, p.max].every((value) => typeof value === "number" && Number.isFinite(value))) return 0;
  if (r.min > r.max || p.min > p.max) return 0;
  const requiredLength = r.max - r.min;
  if (requiredLength <= 0) return r.min === r.max && p.min <= r.min && r.min <= p.max ? 1 : 0;
  const overlap = Math.max(0, Math.min(r.max, p.max) - Math.max(r.min, p.min));
  return Math.max(0, Math.min(1, overlap / requiredLength));
}

export function applyMatchStrategy(strategy: MatchStrategy, required: unknown, provided: unknown): number {
  switch (strategy) {
    case "EXACT_MATCH": return exactMatch(required, provided);
    case "SET_OVERLAP": return setOverlap(required, provided);
    case "NUMERIC_MIN": return numericMin(required, provided);
    case "BOOLEAN_EQUAL": return booleanEqual(required, provided);
    case "RANGE_OVERLAP": return rangeOverlap(required, provided);
    case "NONE":
    default:
      return 0;
  }
}
