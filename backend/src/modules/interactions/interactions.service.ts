import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";

export async function like(senderId: string, receiverId: string) {
  if (senderId === receiverId) throw new AppError(400, "Cannot like yourself");

  const receiver = await prisma.user.findUnique({
    where: { id: receiverId },
    select: { id: true },
  });
  if (!receiver) throw new AppError(404, "Target user not found");

  return prisma.$transaction(async (tx) => {
    await tx.interaction.upsert({
      where: { senderId_receiverId: { senderId, receiverId } },
      create: { senderId, receiverId, type: "LIKE" },
      update: { type: "LIKE" },
    });

    const reverse = await tx.interaction.findUnique({
      where: { senderId_receiverId: { senderId: receiverId, receiverId: senderId } },
      select: { type: true },
    });

    if (reverse?.type === "LIKE") {
      await tx.interaction.updateMany({
        where: { senderId, receiverId },
        data: { type: "MATCH" },
      });
      await tx.interaction.updateMany({
        where: { senderId: receiverId, receiverId: senderId },
        data: { type: "MATCH" },
      });
      return { matched: true };
    }

    return { matched: false };
  });
}

export async function pass(senderId: string, receiverId: string) {
  if (senderId === receiverId) throw new AppError(400, "Cannot pass yourself");

  // Verify receiver exists
  const receiverExists = await prisma.user.findUnique({ where: { id: receiverId } });
  if (!receiverExists) throw new AppError(404, "Target user not found");

  await prisma.interaction.upsert({
    where:  { senderId_receiverId: { senderId, receiverId } },
    create: { senderId, receiverId, type: "PASS" },
    update: { type: "PASS" },
  });
  return { passed: true };
}

export async function getMatches(userId: string) {
  const matches = await prisma.interaction.findMany({
    where: { senderId: userId, type: "MATCH" },
    select: {
      id: true,
      createdAt: true,
      receiver: {
        select: {
          id: true,
          name: true,
          profilePhotoUrl: true,
          profileData: true,
          roleSchema: { select: { id: true, roleName: true, description: true } },
        },
      },
    },
  });
  return matches;
}
