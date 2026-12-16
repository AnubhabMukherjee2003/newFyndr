import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";

const dataImage = /^data:(image\/(?:jpeg|png|webp));base64,/i;
const day = 86_400;
const versionOf = (url: string) =>
  createHash("sha256").update(url).digest("hex").slice(0, 24);
function sign(id: string, version: string, expires: number) {
  return createHmac("sha256", env.JWT_ACCESS_SECRET)
    .update(JSON.stringify(["photo", id, version, expires]))
    .digest("base64url");
}

export function linkedPhoto(id: string, url: string | null) {
  if (!url || !dataImage.test(url)) return url;
  // Stable throughout the day and valid through the 24-hour offline list window.
  const expires = (Math.floor(Date.now() / (day * 1000)) + 2) * day;
  const version = versionOf(url);
  return (
    "/api/media/photo/" +
    [id, version, expires, sign(id, version, expires)]
      .map(String)
      .map(encodeURIComponent)
      .join("/")
  );
}

export async function servePhoto(req: Request, res: Response) {
  const id = String(req.params.id),
    version = String(req.params.version);
  const expires = Number(req.params.expires);
  const supplied = Buffer.from(String(req.params.signature));
  const expected = Buffer.from(sign(id, version, expires));
  if (
    !Number.isSafeInteger(expires) ||
    expires <= Date.now() / 1000 ||
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  ) {
    throw new AppError(403, "Refresh Discover to reload this photo.");
  }
  const owner = await prisma.user.findFirst({
    where: { id, isActive: true },
    select: { profilePhotoUrl: true },
  });
  const url = owner?.profilePhotoUrl;
  const header = url && dataImage.exec(url);
  if (!header || !url || versionOf(url) !== version)
    throw new AppError(404, "Photo unavailable.");
  res.set({
    "Content-Type": header[1],
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, max-age=3600",
  });
  res.send(Buffer.from(url.slice(header[0].length), "base64"));
}
