import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { authenticate } from "../../middleware/auth";
import { AppError } from "../../middleware/errorHandler";

const router = Router();
router.use(authenticate);
const ids = z.object({ ids: z.array(z.string().min(1)).min(1).max(100) });
async function requireMatch(userId: string, peer: string) {
  const match = await prisma.interaction.findFirst({
    where: {
      senderId: userId,
      receiverId: peer,
      type: "MATCH",
      receiver: { isActive: true },
    },
  });
  if (!match)
    throw new AppError(
      403,
      "Messaging is available between active mutual matches."
    );
}
router.get("/likes", async (req, res) => {
  const rows = await prisma.interaction.findMany({
    where: {
      receiverId: req.user!.userId,
      type: "LIKE",
      sender: {
        isActive: true,
        receivedInteractions: {
          none: { senderId: req.user!.userId, type: "PASS" },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      superLike: true,
      sender: { select: { id: true, name: true } },
    },
  });
  res.json({ count: rows.length, items: rows });
});
router.get("/conversations", async (req, res) => {
  const id = req.user!.userId;
  const rows = await prisma.$queryRaw`
    SELECT p.id, p.name, last.body AS "lastMessage", last."createdAt" AS "lastAt",
      (SELECT count(*)::int FROM "ChatMessage" m WHERE m."recipientId"=${id} AND m."senderId"=p.id AND m."readAt" IS NULL) AS unread
    FROM "Interaction" i JOIN "User" p ON p.id=i."receiverId"
    LEFT JOIN LATERAL (SELECT body,"createdAt" FROM "ChatMessage" m
      WHERE (m."senderId"=${id} AND m."recipientId"=p.id) OR (m."senderId"=p.id AND m."recipientId"=${id})
      ORDER BY m."createdAt" DESC,m.id DESC LIMIT 1) last ON TRUE
    WHERE i."senderId"=${id} AND i.type='MATCH' AND p."isActive"
    ORDER BY coalesce(last."createdAt",i."updatedAt") DESC,p.id`;
  res.json(rows);
});
router.get("/conversations/:peer/messages", async (req, res) => {
  const senderId = req.user!.userId,
    recipientId = req.params.peer;
  await requireMatch(senderId, recipientId);
  const before = z.string().optional().parse(req.query.before);
  const rows = await prisma.chatMessage.findMany({
    where: {
      OR: [
        { senderId, recipientId },
        { senderId: recipientId, recipientId: senderId },
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 51,
    ...(before && { cursor: { id: before }, skip: 1 }),
  });
  res.json({
    items: rows
      .slice(0, 50)
      .map((m) => ({ ...m, mine: m.senderId === senderId })),
    next: rows.length > 50 ? rows[49].id : null,
  });
});
router.post("/conversations/:peer/messages", async (req, res) => {
  const senderId = req.user!.userId,
    recipientId = req.params.peer;
  const { body, clientKey } = z
    .object({
      body: z.string().trim().min(1).max(4000),
      clientKey: z.string().min(8).max(100),
    })
    .parse(req.body);
  await requireMatch(senderId, recipientId);
  const data = await prisma.$transaction(async (tx) => {
    const created = await tx.chatMessage.createMany({
      data: [{ senderId, recipientId, body, clientKey }],
      skipDuplicates: true,
    });
    const msg = await tx.chatMessage.findUniqueOrThrow({
      where: { senderId_clientKey: { senderId, clientKey } },
    });
    if (msg.recipientId !== recipientId || msg.body !== body)
      throw new AppError(409, "Message retry does not match the original.");
    if (created.count)
      await tx.notice.create({
        data: { userId: recipientId, actorId: senderId, kind: "message" },
      });
    return {msg, created: created.count > 0};
  });
  if (data.created) req.app.emit("chat:changed", senderId, recipientId);
  res.status(201).json({ ...data.msg, mine: true });
});
router.post("/conversations/:peer/read", async (req, res) => {
  const { ids: list } = ids.parse(req.body);
  const result = await prisma.chatMessage.updateMany({
      where: {
        id: { in: list },
        recipientId: req.user!.userId,
        senderId: req.params.peer,
        readAt: null,
      },
      data: { readAt: new Date() },
    });
  if (result.count) req.app.emit("chat:changed", req.user!.userId, req.params.peer);
  res.json(result);
});
router.get("/notices", async (req, res) => {
  const userId = req.user!.userId;
  const before = z.string().optional().parse(req.query.before);
  const rows = await prisma.notice.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 51,
    ...(before && { cursor: { id: before }, skip: 1 }),
  });
  const items = rows.slice(0, 50);
  const people = await prisma.user.findMany({
    where: { id: { in: items.map((r) => r.actorId) }, isActive: true },
    select: { id: true, name: true },
  });
  const names = new Map(people.map((p) => [p.id, p.name]));
  res.json({
    items: items.map((r) => ({
      ...r,
      name: names.get(r.actorId) ?? "Former member",
      available: names.has(r.actorId),
    })),
    next: rows.length > 50 ? items[49].id : null,
  });
});
router.post("/notices/read", async (req, res) => {
  const { ids: list } = ids.parse(req.body);
  res.json(
    await prisma.notice.updateMany({
      where: { userId: req.user!.userId, id: { in: list }, readAt: null },
      data: { readAt: new Date() },
    })
  );
});
router.post("/me/deactivate", async (req, res) => {
  if (req.user!.role !== "USER")
    throw new AppError(403, "Only member accounts can deactivate here.");
  await prisma.user.update({
    where: { id: req.user!.userId },
    data: { isActive: false },
  });
  req.app.emit("chat:deactivated", req.user!.userId);
  res.clearCookie("refreshToken", { path: "/" }).json({ deactivated: true });
});
export default router;
