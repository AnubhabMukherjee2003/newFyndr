import bcrypt from "bcrypt";
import { prisma } from "../lib/prisma";

export async function ensureSeedAdmin() {
  const email = process.env.SEED_ADMIN_MAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!email && !password) {
    console.warn("Admin bootstrap skipped: SEED_ADMIN_MAIL and SEED_ADMIN_PASSWORD are not configured.");
    return null;
  }
  if (!email || !password) {
    throw new Error("SEED_ADMIN_MAIL and SEED_ADMIN_PASSWORD must both be configured.");
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) throw new Error("SEED_ADMIN_MAIL is required");
  if (password.length < 8) throw new Error("SEED_ADMIN_PASSWORD must be at least 8 characters");

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    if (existing.role !== "ADMIN") {
      await prisma.user.update({ where: { id: existing.id }, data: { role: "ADMIN" } });
    }
    console.log(`Admin bootstrap: ${normalizedEmail} already exists.`);
    return existing;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await prisma.user.create({
    data: {
      name: "Admin",
      email: normalizedEmail,
      passwordHash,
      role: "ADMIN",
    },
  });
  console.log(`Admin bootstrap: created ${admin.email}.`);
  return admin;
}
