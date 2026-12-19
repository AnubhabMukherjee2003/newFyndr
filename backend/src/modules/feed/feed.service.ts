import { candidateScoreSelect, scoreForViewer, viewerScoreSelect } from "../../domain/matching/profileScore";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";

export async function getFeed(userId: string, cursor?: string, limit = 20, experience?: (profile: unknown) => boolean) {
  const currentUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      ...viewerScoreSelect,
      roleSchemaId: true,
      roleSchema: { select: { ...viewerScoreSelect.roleSchema.select, assignedRoleLinks: true } },
    },
  });
  if (!currentUser) throw new AppError(404, "User not found");
  if (!currentUser.roleSchemaId || !currentUser.roleSchema) throw new AppError(400, "Assign a role before viewing feed");

  const eligibleRoleIds = currentUser.roleSchema.assignedRoleLinks.map((link) => link.targetRoleId);

  const candidates = await prisma.user.findMany({
    where: {
      id: { not: userId },
      isActive: true,
      receivedInteractions: {none: {senderId: userId}},
      roleSchemaId: { in: eligibleRoleIds },
    },
    select: {
      id: true, name: true, createdAt: true, profilePhotoUrl: true, profileData: true, identityVerificationStatus: true,
      roleSchema: { select: { id: true, roleName: true, description: true } },
      ...candidateScoreSelect,
    },
    orderBy: { id: "asc" },
  });

  const scoreCandidate = scoreForViewer(currentUser);
  const eligible = experience ? candidates.filter(person => experience(person.profileData)) : candidates;
  const ranked = eligible.map((candidate) => {
    return {
      candidate: {
        id: candidate.id,
        name: candidate.name,
        isVerified: candidate.identityVerificationStatus === 'VERIFIED',
        createdAt: candidate.createdAt,
        profilePhotoUrl: candidate.profilePhotoUrl,
        profileData: candidate.profileData,
        role: candidate.roleSchema,
      },
      ...scoreCandidate(candidate),
    };
  });

  ranked.sort(compareRanked);

  const cursorData = cursor ? decodeCursor(cursor) : null;
  if (cursor && !cursorData) throw new AppError(400, "Invalid feed cursor");

  let startIndex = 0;
  if (cursorData) {
    const cursorItem = {
      candidate: { id: cursorData.id },
      score: cursorData.score,
      matchTier: cursorData.matchTier,
    };
    const exactIndex = ranked.findIndex((item) => item.candidate.id === cursorData.id);
    startIndex = exactIndex >= 0 ? exactIndex + 1 : ranked.findIndex((item) => compareRanked(item, cursorItem) > 0);
    if (startIndex < 0) startIndex = ranked.length;
  }

  const remaining = ranked.slice(startIndex);
  const page = remaining.slice(0, limit);
  const nextCursor = page.length === limit && startIndex + page.length < ranked.length
    ? encodeCursor(page[page.length - 1])
    : null;
  return { items: page, nextCursor };
}

interface FeedCursor {
  matchTier: "SCORED" | "BASE";
  score: number | null;
  id: string;
}

function encodeCursor(item: { candidate: { id: string }; score: number | null; matchTier: "SCORED" | "BASE" }) {
  const cursor: FeedCursor = { matchTier: item.matchTier, score: item.score, id: item.candidate.id };
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

function decodeCursor(cursor: string): FeedCursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as FeedCursor;
    if (!parsed.id || (parsed.matchTier !== "SCORED" && parsed.matchTier !== "BASE") || (parsed.score !== null && typeof parsed.score !== "number")) return null;
    return parsed;
  } catch {
    return null;
  }
}

function compareRanked(
  a: { candidate: { id: string }; score: number | null; matchTier: "SCORED" | "BASE" },
  b: { candidate: { id: string }; score: number | null; matchTier: "SCORED" | "BASE" },
) {
  if (a.matchTier !== b.matchTier) return a.matchTier === "SCORED" ? -1 : 1;
  if (a.score !== null && b.score !== null && a.score !== b.score) return b.score - a.score;
  if (a.score !== null && b.score === null) return -1;
  if (a.score === null && b.score !== null) return 1;
  return a.candidate.id.localeCompare(b.candidate.id);
}
