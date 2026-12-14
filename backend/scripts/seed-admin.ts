import { ensureSeedAdmin } from "../src/config/adminBootstrap";
import { prisma } from "../src/lib/prisma";

ensureSeedAdmin()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => prisma.$disconnect());
