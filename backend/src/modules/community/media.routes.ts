import express, { Router } from "express";
import multer from "multer";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { authenticate } from "../../middleware/auth";
import { AppError } from "../../middleware/errorHandler";

import { servePhoto } from "./photo";

const router = Router();
router.get("/photo/:id/:version/:expires/:signature", servePhoto);
const fields = {
  id: true,
  slot: true,
  filename: true,
  mime: true,
  updatedAt: true,
} as const;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 16 * 1024 * 1024, files: 1, fields: 0, parts: 2 },
});
const slot = z.enum(["intro", "pitch", "document1", "document2", "document3"]);

router.get("/asset/:id", async (req, res) => {
  try {
    jwt.verify(String(req.query.ticket || ""), env.JWT_ACCESS_SECRET, {
      audience: "profile-asset",
      subject: req.params.id,
      algorithms: ["HS256"],
    });
  } catch {
    throw new AppError(403, "File link expired. Reopen the profile.");
  }
  const file = await prisma.profileAsset.findFirst({
    where: { id: req.params.id, owner: { isActive: true } },
    select: { mime: true, content: true },
  });
  if (!file) throw new AppError(404, "File unavailable.");
  const bytes = Buffer.from(file.content);
  res.set({
    "Content-Type": file.mime,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "sandbox",
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
  });
  const range = req.headers.range;
  if (!range) {
    res.send(bytes);
    return;
  }
  const match = /^bytes=(\d+)-(\d*)$/.exec(range);
  const start = Number(match?.[1]),
    end = match?.[2]
      ? Math.min(Number(match[2]), bytes.length - 1)
      : bytes.length - 1;
  if (!match || start > end || start >= bytes.length) {
    res
      .status(416)
      .set("Content-Range", "bytes */" + bytes.length)
      .end();
    return;
  }
  res
    .status(206)
    .set("Content-Range", `bytes ${start}-${end}/${bytes.length}`)
    .send(bytes.subarray(start, end + 1));
});
router.use(authenticate);
router.get("/profile/:id", async (req, res) => {
  const ownerId = req.params.id === "me" ? req.user!.userId : req.params.id;
  const person = await prisma.user.findFirst({
    where: { id: ownerId, isActive: true },
    select: {
      linkedinUrl: true,
      commitment: true,
      identityVerificationStatus: true,
      assets: { select: fields, orderBy: { slot: "asc" } },
    },
  });
  if (!person) throw new AppError(404, "Profile unavailable.");
  const {identityVerificationStatus,...trust}=person;
  res.json({
    ...trust,
    isVerified:identityVerificationStatus==='VERIFIED',
    assets: person.assets.map((a) => ({
      ...a,
      path:
        "/api/media/asset/" +
        a.id +
        "?ticket=" +
        jwt.sign({}, env.JWT_ACCESS_SECRET, {
          audience: "profile-asset",
          subject: a.id,
          expiresIn: "10m",
        }),
    })),
  });
});
router.patch("/me", async (req, res) => {
  const data = z
    .object({
      linkedinUrl: z
        .string()
        .url()
        .max(500)
        .refine(
          (v) => /^https:\/\/(?:[a-z]+\.)?linkedin\.com\//i.test(v),
          "Use a LinkedIn profile URL."
        )
        .nullable(),
      commitment: z.string().trim().max(160).nullable(),
    })
    .parse(req.body);
  await prisma.user.update({ where: { id: req.user!.userId }, data });
  res.json({ saved: true });
});
router.put("/me/:slot", upload.single("file"), async (req, res) => {
  const key = slot.parse(req.params.slot),
    file = req.file;
  if (!file) throw new AppError(400, "Choose a file.");
  const video = key === "intro";
  const pdf = file.buffer.subarray(0, 5).toString() === "%PDF-";
  const mp4 =
    file.buffer.length >= 12 &&
    file.buffer.subarray(4, 8).toString() === "ftyp" &&
    ["video/mp4", "video/quicktime"].includes(file.mimetype);
  if (video ? !mp4 : !pdf)
    throw new AppError(
      400,
      video ? "Choose an MP4 or MOV video." : "Choose a PDF document."
    );
  if (!video && file.size > 8 * 1024 * 1024)
    throw new AppError(413, "PDFs must be under 8 MB.");
  const ownerId = req.user!.userId,
    filename =
      file.originalname.replace(/[\\/\r\n]/g, "_").slice(0, 160) || key;
  const data = {
    filename,
    mime: video ? file.mimetype : "application/pdf",
    content: new Uint8Array(file.buffer),
  };
  await prisma.profileAsset.upsert({
    where: { ownerId_slot: { ownerId, slot: key } },
    create: { ownerId, slot: key, ...data },
    update: data,
    select: { id: true },
  });
  res.json({ saved: true });
});
router.delete("/me/:slot", async (req, res) => {
  await prisma.profileAsset.deleteMany({
    where: { ownerId: req.user!.userId, slot: slot.parse(req.params.slot) },
  });
  res.json({ removed: true });
});
router.use(
  (
    err: Error,
    _req: express.Request,
    _res: express.Response,
    next: express.NextFunction
  ) =>
    next(
      err instanceof multer.MulterError
        ? new AppError(err.code === "LIMIT_FILE_SIZE" ? 413 : 400, err.message)
        : err
    )
);
export default router;
