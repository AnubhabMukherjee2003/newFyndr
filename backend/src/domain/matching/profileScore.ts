import type { Prisma } from "@prisma/client";
import { applyMatchStrategy } from "./strategies/matchers";

export const viewerScoreSelect = {
  roleSchema: { select: { roleModules: { select: {
    id: true, direction: true, targetRoleId: true, weight: true, moduleId: true, matchStrategy: true,
    module: { select: { defaultMatchStrategy: true } },
  } } } },
  moduleAnswers: { select: { roleModuleId: true, value: true } },
} as const;

export const candidateScoreSelect = {
  roleSchemaId: true,
  moduleAnswers: { select: { value: true, roleModule: { select: {
    roleSchemaId: true, moduleId: true, direction: true,
  } } } },
} as const;

type Viewer = Prisma.UserGetPayload<{ select: typeof viewerScoreSelect }>;
type Candidate = Prisma.UserGetPayload<{ select: typeof candidateScoreSelect }>;

export function scoreForViewer(viewer: Viewer) {
  const requirements = viewer.roleSchema?.roleModules.filter(row => row.direction === "REQUIRE") ?? [];
  const myAnswers = new Map(viewer.moduleAnswers.map(answer => [answer.roleModuleId, answer.value]));
  return (candidate: Candidate) => {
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
      weightedScore += applyMatchStrategy(strategy, requiredAnswer, providerRow.value) * weight;
    }

    const score = comparableWeight === 0 ? null : weightedScore / comparableWeight;
    const coverage = applicableWeight === 0 ? 0 : comparableWeight / applicableWeight;
    const matchTier: "SCORED" | "BASE" = score === null ? "BASE" : "SCORED";
    return { score, coverage, matchTier };
  };
}
