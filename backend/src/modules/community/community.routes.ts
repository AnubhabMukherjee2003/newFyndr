import {deleteMember} from "./deleteMember";
import bcrypt from "bcrypt";
import {chatFile, parseChatUpload} from "./chatAttachment";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { authenticate } from "../../middleware/auth";
import { AppError } from "../../middleware/errorHandler";
import { resolveEffectivePlan } from "../admin/membership";
import { pushNotice } from "./push";

const router = Router();
router.use(authenticate);
const pushToken = z.string().trim().min(20).max(4096);
router.put("/push-devices", async (req, res) => {
  if (req.user!.role !== "USER") throw new AppError(403, "Only members can register notification devices.");
  const {token, previousToken} = z.object({
    token: pushToken,
    previousToken: pushToken.optional(),
  }).parse(req.body);
  const userId = req.user!.userId;
  await prisma.$transaction(async tx => {
    if (previousToken && previousToken !== token) {
      await tx.pushDevice.deleteMany({where: {token: previousToken, userId}});
    }
    await tx.pushDevice.upsert({
      where: {token},
      create: {token, userId},
      update: {userId, updatedAt: new Date()},
    });
  });
  res.status(204).end();
});
router.delete("/push-devices", async (req, res) => {
  const {token} = z.object({token: pushToken}).parse(req.body);
  await prisma.pushDevice.deleteMany({where: {token, userId: req.user!.userId}});
  res.status(204).end();
});

const attachmentFields = {filename: true, mime: true, size: true} as const;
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
  const plan=await resolveEffectivePlan(prisma,req.user!.userId);
  if(!plan.canSeeWhoLiked) throw new AppError(403,"See who liked you is not included in your plan.", "LIKES_NOT_INCLUDED");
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
      sender: { select: { id: true, name: true, identityVerificationStatus:true } },
    },
  });
  res.json({count:rows.length,items:rows.map(({sender:{identityVerificationStatus,...sender},...row})=>({...row,sender:{...sender,isVerified:identityVerificationStatus==='VERIFIED'}}))});
});
router.get("/conversations", async (req, res) => {
  const id = req.user!.userId;
  const rows = await prisma.$queryRaw`
    SELECT p.id, p.name, (p."identityVerificationStatus" = 'VERIFIED') AS "isVerified", last.body AS "lastMessage", last."createdAt" AS "lastAt",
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
    include: {attachment: {select: attachmentFields}},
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
router.get("/conversations/:peer/messages/:id/attachment", async (req, res) => {
  const me = req.user!.userId, peer = req.params.peer;
  await requireMatch(me, peer);
  const file = await prisma.chatAttachment.findFirst({
    where: {messageId: req.params.id, message: {OR: [{senderId: me, recipientId: peer}, {senderId: peer, recipientId: me}]}},
    select: {...attachmentFields, content: true},
  });
  if (!file) throw new AppError(404, "Attachment unavailable.");
  res.attachment(file.filename).type(file.mime).set({
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox",
  }).send(Buffer.from(file.content));
});

router.post("/conversations/:peer/messages", async (req, _res, next) => {
  await requireMatch(req.user!.userId, z.string().parse(req.params.peer));
  next();
}, parseChatUpload, async (req, res) => {
  const senderId = req.user!.userId,
    recipientId = z.string().parse(req.params.peer);
  const attachment = req.file && chatFile(req.file);
  const { body: caption, clientKey } = z
    .object({
      body: z.string().trim().max(4000).default(""),
      clientKey: z.string().min(8).max(100),
    })
    .parse(req.body);
  if (!caption && !attachment) throw new AppError(400, "Enter a message or select a file.");
  const body = caption || "Attachment: " + attachment!.filename;
  const data = await prisma.$transaction(async (tx) => {
    const created = await tx.chatMessage.createMany({
      data: [{ senderId, recipientId, body, clientKey }],
      skipDuplicates: true,
    });
    const row = await tx.chatMessage.findUniqueOrThrow({
      where: { senderId_clientKey: { senderId, clientKey } },
    });
    if (created.count && attachment)
      await tx.chatAttachment.create({data: {messageId: row.id, ...attachment}, select: {messageId: true}});
    const meta = await tx.chatAttachment.findUnique({where: {messageId: row.id}, select: {...attachmentFields, sha256: true}});
    if (row.recipientId !== recipientId || row.body !== body || attachment?.sha256 !== meta?.sha256 || attachment?.filename !== meta?.filename)
      throw new AppError(409, "Message retry does not match the original.");
    if (created.count)
      await tx.notice.create({
        data: { userId: recipientId, actorId: senderId, kind: "message" },
      });
    const info = meta && {filename: meta.filename, mime: meta.mime, size: meta.size};
    return {msg: {...row, attachment: info}, created: created.count > 0};
  });
  if (data.created) {
    req.app.emit("chat:changed", senderId, recipientId);
    pushNotice(recipientId, "message");
  }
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
  const plan=await resolveEffectivePlan(prisma,userId);
  const rows = await prisma.notice.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 51,
    ...(before && { cursor: { id: before }, skip: 1 }),
  });
  const unreadCount = await prisma.notice.count({where:{userId,readAt:null}});
  const items = rows.slice(0, 50);
  const people = await prisma.user.findMany({
    where: { id: { in: items.map((r) => r.actorId) }, isActive: true },
    select: { id: true, name: true, identityVerificationStatus: true },
  });
  const actors = new Map(people.map(p => [p.id,p]));
  res.json({
    items: items.map(r=>{
      if(!plan.canSeeWhoLiked && (r.kind==="like" || r.kind==="super_like"))
        return {...r,actorId:"",name:"Someone",available:false};
      const actor=actors.get(r.actorId);
      return {...r,name:actor?.name??"Former member",available:!!actor,isVerified:actor?.identityVerificationStatus==="VERIFIED"};
    }),
    next: rows.length > 50 ? items[49].id : null,
    unreadCount,
  });
});
router.post("/notices/read", async (req, res) => {
  const { ids: list } = ids.parse(req.body);
  const userId = req.user!.userId;
  const result = await prisma.notice.updateMany({
    where: { userId, id: { in: list }, readAt: null },
    data: { readAt: new Date() },
  });
  if (result.count) req.app.emit("notice:changed", userId);
  res.json(result);
});
router.delete("/me", async (req, res) => {
  if (req.user!.role !== "USER") throw new AppError(403, "Only member accounts can be deleted here.");
  const id = req.user!.userId;
  const {password} = z.object({password: z.string().min(1)}).parse(req.body);
  const account = await prisma.user.findUnique({where: {id}, select: {passwordHash: true}});
  if (!account || !await bcrypt.compare(password, account.passwordHash)) throw new AppError(403, "Incorrect password.");
  await deleteMember(req.app,id,account.passwordHash);
  res.clearCookie("refreshToken", {path: "/"}).json({deleted: true});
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
