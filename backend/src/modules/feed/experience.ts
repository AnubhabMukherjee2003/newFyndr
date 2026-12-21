import {AppError} from "../../middleware/errorHandler";

const bandNames = ["under-1", "1-2", "3-5", "6-9", "10-plus"];

export function experienceFilter(bands: unknown, minimum: unknown, policyMinimum: number | null = null) {
  const selected = typeof bands === "string" ? bands.split(",") : [];
  if (bands !== undefined && (!selected.length || selected.some(b => !bandNames.includes(b))))
    throw new AppError(400, "Invalid experienceBands.");
  const min = minimum === undefined ? 0 : Number(minimum);
  if (minimum !== undefined && (typeof minimum !== "string" || !minimum.trim() || !Number.isFinite(min) || min < 0))
    throw new AppError(400, "minExperience must be a nonnegative number.");
  if (!selected.length && minimum === undefined && policyMinimum === null) return undefined;

  return (profile: unknown) => {
    if (!profile || typeof profile !== "object" || Array.isArray(profile)) return false;
    const data = Object.fromEntries(Object.entries(profile).map(([key, value]) =>
      [key.toLowerCase().replace(/[^a-z0-9]/g, ""), value]));
    const raw = data.yearsofexperience ?? data.experienceyears ?? data.experience ?? data.pastexperience;
    const years = typeof raw === "number" || (typeof raw === "string" && raw.trim()) ? Number(raw) : NaN;
    if (!Number.isFinite(years) || years < Math.max(min, policyMinimum ?? 0)) return false;
    const band = years < 1 ? 0 : years < 3 ? 1 : years < 6 ? 2 : years < 10 ? 3 : 4;
    return !selected.length || selected.includes(bandNames[band]);
  };
}
