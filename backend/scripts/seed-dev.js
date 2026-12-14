"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const bcrypt_1 = __importDefault(require("bcrypt"));
const prisma_1 = require("../src/lib/prisma");
async function main() {
    const password = process.env.DEV_SEED_PASSWORD;
    if (!password)
        throw new Error("DEV_SEED_PASSWORD is required");
    const passwordHash = await bcrypt_1.default.hash(password, 12);
    const admin = await prisma_1.prisma.user.upsert({
        where: { email: "admin@test.com" },
        update: { role: "ADMIN" },
        create: { name: "Admin", email: "admin@test.com", passwordHash, role: "ADMIN" },
    });
    const skills = await prisma_1.prisma.module.upsert({
        where: { key: "skills" },
        update: {},
        create: {
            key: "skills",
            name: "Programming skills",
            description: "A reusable catalogue module for technical skills.",
            providerQuestion: "Which programming skills do you have?",
            inputType: "MULTI_SELECT",
            valueType: "STRING_ARRAY",
            options: [
                { value: "react", label: "React" },
                { value: "node", label: "Node.js" },
                { value: "python", label: "Python" },
            ],
            defaultMatchStrategy: "SET_OVERLAP",
        },
    });
    const experience = await prisma_1.prisma.module.upsert({
        where: { key: "experience" },
        update: {},
        create: {
            key: "experience",
            name: "Years of experience",
            providerQuestion: "How many years of relevant experience do you have?",
            inputType: "NUMBER",
            valueType: "NUMBER",
            defaultMatchStrategy: "NUMERIC_MIN",
        },
    });
    const founder = await prisma_1.prisma.roleSchema.upsert({
        where: { roleName: "Founder" },
        update: {},
        create: { roleName: "Founder", description: "Builds and hires for a startup", profileTemplate: {} },
    });
    const employee = await prisma_1.prisma.roleSchema.upsert({
        where: { roleName: "Employee" },
        update: {},
        create: { roleName: "Employee", description: "Joins and works at a startup", profileTemplate: {} },
    });
    await prisma_1.prisma.roleAssignment.upsert({
        where: { sourceRoleId_targetRoleId: { sourceRoleId: founder.id, targetRoleId: employee.id } },
        update: {},
        create: { sourceRoleId: founder.id, targetRoleId: employee.id },
    });
    await prisma_1.prisma.$transaction(async (tx) => {
        await tx.roleModule.upsert({
            where: { roleSchemaId_moduleId_direction_targetRoleId: { roleSchemaId: founder.id, moduleId: skills.id, direction: "REQUIRE", targetRoleId: employee.id } },
            create: { roleSchemaId: founder.id, moduleId: skills.id, direction: "REQUIRE", requirementQuestion: "Which skills should your ideal employee have?", targetRoleId: employee.id, weight: 0.7, moduleVersion: skills.version },
            update: { requirementQuestion: "Which skills should your ideal employee have?", weight: 0.7 },
        });
        await tx.roleModule.upsert({
            where: { roleSchemaId_moduleId_direction_targetRoleId: { roleSchemaId: founder.id, moduleId: experience.id, direction: "REQUIRE", targetRoleId: employee.id } },
            create: { roleSchemaId: founder.id, moduleId: experience.id, direction: "REQUIRE", requirementQuestion: "What minimum experience should the candidate have?", targetRoleId: employee.id, weight: 0.3, moduleVersion: experience.version },
            update: { requirementQuestion: "What minimum experience should the candidate have?", weight: 0.3 },
        });
        for (const module of [skills, experience]) {
            await tx.roleModule.upsert({
                where: { providerKey: `${employee.id}:${module.id}` },
                create: { roleSchemaId: employee.id, moduleId: module.id, direction: "PROVIDE", providerKey: `${employee.id}:${module.id}`, moduleVersion: module.version },
                update: { moduleVersion: module.version },
            });
        }
    });
    await prisma_1.prisma.user.upsert({
        where: { email: "founder@test.com" },
        update: { roleSchemaId: founder.id },
        create: { name: "Demo Founder", email: "founder@test.com", passwordHash, roleSchemaId: founder.id },
    });
    await prisma_1.prisma.user.upsert({
        where: { email: "employee@test.com" },
        update: { roleSchemaId: employee.id },
        create: { name: "Demo Employee", email: "employee@test.com", passwordHash, roleSchemaId: employee.id },
    });
    console.log(`Seeded dev data. Admin: ${admin.email}`);
}
main()
    .catch((error) => { console.error(error); process.exit(1); })
    .finally(async () => prisma_1.prisma.$disconnect());
