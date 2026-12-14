import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";

function exactMatch(a: unknown, b: unknown) {
  if (typeof a === "string" && typeof b === "string") return a.trim().toLowerCase() === b.trim().toLowerCase() ? 1 : 0;
  return JSON.stringify(a) === JSON.stringify(b) ? 1 : 0;
}

function setOverlap(a: unknown, b: unknown) {
  if (!Array.isArray(a) || !Array.isArray(b)) return 0;
  const left = new Set(a.map(String));
  const right = new Set(b.map(String));
  const union = new Set([...left, ...right]);
  if (union.size === 0) return 1;
  let intersection = 0;
  for (const value of left) if (right.has(value)) intersection++;
  return intersection / union.size;
}

function numericMin(required: unknown, provided: unknown) {
  if (typeof required !== "number" || typeof provided !== "number" || required <= 0) return 0;
  if (provided >= required) return 1;
  return Math.max(0, Math.min(1, provided / required));
}

function booleanEqual(required: unknown, provided: unknown) {
  return typeof required === "boolean" && typeof provided === "boolean" && required === provided ? 1 : 0;
}

function rangeOverlap(required: unknown, provided: unknown) {
  if (!required || !provided || typeof required !== "object" || typeof provided !== "object") return 0;
  const r = required as { min: number; max: number };
  const p = provided as { min: number; max: number };
  if (![r.min, r.max, p.min, p.max].every((value) => typeof value === "number" && Number.isFinite(value))) return 0;
  const requiredLength = r.max - r.min;
  if (requiredLength <= 0) return r.min === p.min && r.max === p.max ? 1 : 0;
  const intersection = Math.max(0, Math.min(r.max, p.max) - Math.max(r.min, p.min));
  return Math.max(0, Math.min(1, intersection / requiredLength));
}

function match(strategy: string, required: unknown, provided: unknown) {
  switch (strategy) {
    case "EXACT_MATCH": return exactMatch(required, provided);
    case "SET_OVERLAP": return setOverlap(required, provided);
    case "NUMERIC_MIN": return numericMin(required, provided);
    case "BOOLEAN_EQUAL": return booleanEqual(required, provided);
    case "RANGE_OVERLAP": return rangeOverlap(required, provided);
    default: return 0;
  }
}

export async function getFeed(userId: string, cursor?: string, limit = 20) {
  const currentUser = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roleSchema: {
        include: {
          assignedRoleLinks: true,
          roleModules: { include: { module: true } },
        },
      },
      moduleAnswers: { include: { roleModule: { include: { module: true } } } },
    },
  });
  if (!currentUser) throw new AppError(404, "User not found");
  if (!currentUser.roleSchemaId || !currentUser.roleSchema) throw new AppError(400, "Assign a role before viewing feed");

  const eligibleRoleIds = currentUser.roleSchema.assignedRoleLinks.map((link) => link.targetRoleId);
  const interacted = await prisma.interaction.findMany({ where: { senderId: userId }, select: { receiverId: true } });
  const excludedIds = [userId, ...interacted.map((row) => row.receiverId)];

  const candidates = await prisma.user.findMany({
    where: {
      id: {
        notIn: excludedIds,
        ...(cursor ? { gt: cursor } : {}),
      },
      roleSchemaId: { in: eligibleRoleIds },
    },
    include: {
      roleSchema: { select: { id: true, roleName: true, description: true } },
      moduleAnswers: { include: { roleModule: { include: { module: true } } } },
    },
    orderBy: { id: "asc" },
  });

  const requirements = currentUser.roleSchema.roleModules.filter((row) => row.direction === "REQUIRE");
  const myAnswers = new Map(currentUser.moduleAnswers.map((answer) => [answer.roleModuleId, answer.value]));

  const ranked = candidates.map((candidate) => {
    let weightedScore = 0;
    let comparableWeight = 0;
    let applicableWeight = 0;

    for (const requirement of requirements) {
      if (requirement.targetRoleId !== candidate.roleSchemaId || (requirement.weight ?? 0) <= 0) continue;
      const weight = requirement.weight ?? 1;
      applicableWeight += weight;

      const requiredAnswer = myAnswers.get(requirement.id);
      if (requiredAnswer === undefined) continue;

      const providerRow = candidate.moduleAnswers.find((answer) =>
        answer.roleModule.roleSchemaId === candidate.roleSchemaId &&
        answer.roleModule.moduleId === requirement.moduleId &&
        answer.roleModule.direction === "PROVIDE"
      );
      if (!providerRow) continue;

      const strategy = requirement.matchStrategy ?? requirement.module.defaultMatchStrategy;
      if (strategy === "NONE") continue;

      comparableWeight += weight;
      weightedScore += match(strategy, requiredAnswer, providerRow.value) * weight;
    }

    const score = comparableWeight === 0 ? null : weightedScore / comparableWeight;
    const coverage = applicableWeight === 0 ? 0 : comparableWeight / applicableWeight;
    return {
      candidate: {
        id: candidate.id,
        name: candidate.name,
        profilePhotoUrl: candidate.profilePhotoUrl,
        profileData: candidate.profileData,
        role: candidate.roleSchema,
      },
      score,
      coverage,
      matchTier: score === null ? "BASE" : "SCORED",
    };
  });

  ranked.sort((a, b) => {
    if (a.matchTier !== b.matchTier) return a.matchTier === "SCORED" ? -1 : 1;
    if (a.score !== null && b.score !== null && a.score !== b.score) return b.score - a.score;
    return a.candidate.id.localeCompare(b.candidate.id);
  });

  const page = ranked.slice(0, limit);
  const nextCursor = page.length === limit && candidates.length > limit ? page[page.length - 1].candidate.id : null;
  return { items: page, nextCursor };
}
