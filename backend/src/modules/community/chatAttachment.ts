import { createHash } from "node:crypto";
import multer from "multer";
import type { RequestHandler } from "express";
import { AppError } from "../../middleware/errorHandler";

const parser = multer({
  storage: multer.memoryStorage(),
  limits: {fileSize: 8 * 1024 * 1024, files: 1, fields: 2, parts: 4, fieldSize: 16 * 1024},
}).single("file");

export const parseChatUpload: RequestHandler = (req, res, next) => {
  parser(req, res, error => {
    if (error instanceof multer.MulterError)
      return next(new AppError(error.code === "LIMIT_FILE_SIZE" ? 413 : 400, error.message));
    next(error);
  });
};

export function chatFile(file: Express.Multer.File) {
  const b = file.buffer;
  const formats = [
    {signature: Buffer.from("%PDF-"), mime: "application/pdf", extension: /\.pdf$/i},
    {signature: Buffer.from([255,216,255]), mime: "image/jpeg", extension: /\.jpe?g$/i},
    {signature: Buffer.from([137,80,78,71,13,10,26,10]), mime: "image/png", extension: /\.png$/i},
  ];
  const format = formats.find(f => b.subarray(0, f.signature.length).equals(f.signature));
  const filename = file.originalname.replace(/[\\/:*?"<>|\x00-\x1f\x7f]/g, "_");
  if (!format || filename.length > 160 || !format.extension.test(filename))
    throw new AppError(400, "Choose a PDF, JPEG or PNG with a matching filename (up to 160 characters).");
  return {filename, mime: format.mime, size: b.length, sha256: createHash("sha256").update(b).digest("hex"), content: new Uint8Array(b)};
}
