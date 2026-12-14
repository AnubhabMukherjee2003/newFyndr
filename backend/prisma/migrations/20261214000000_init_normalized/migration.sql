-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');
CREATE TYPE "ModuleDirection" AS ENUM ('REQUIRE', 'PROVIDE');
CREATE TYPE "ModuleValueType" AS ENUM ('STRING', 'STRING_ARRAY', 'NUMBER', 'BOOLEAN', 'NUMBER_RANGE');
CREATE TYPE "ModuleInputType" AS ENUM ('TEXT', 'TEXTAREA', 'SINGLE_SELECT', 'MULTI_SELECT', 'NUMBER', 'RANGE', 'BOOLEAN');
CREATE TYPE "MatchStrategy" AS ENUM ('NONE', 'EXACT_MATCH', 'SET_OVERLAP', 'BOOLEAN_EQUAL', 'NUMERIC_MIN', 'RANGE_OVERLAP');
CREATE TYPE "InteractionType" AS ENUM ('LIKE', 'PASS', 'MATCH');

CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "profilePhotoUrl" TEXT,
    "roleSchemaId" TEXT,
    "profileData" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RoleSchema" (
    "id" TEXT NOT NULL,
    "roleName" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "profileTemplate" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RoleSchema_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RoleAssignment" (
    "id" TEXT NOT NULL,
    "sourceRoleId" TEXT NOT NULL,
    "targetRoleId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RoleAssignment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Module" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "providerQuestion" TEXT NOT NULL,
    "inputType" "ModuleInputType" NOT NULL,
    "valueType" "ModuleValueType" NOT NULL,
    "options" JSONB,
    "defaultMatchStrategy" "MatchStrategy" NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Module_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RoleModule" (
    "id" TEXT NOT NULL,
    "roleSchemaId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "direction" "ModuleDirection" NOT NULL,
    "requirementQuestion" TEXT,
    "targetRoleId" TEXT,
    "matchStrategy" "MatchStrategy",
    "weight" DOUBLE PRECISION,
    "moduleVersion" INTEGER NOT NULL DEFAULT 1,
    "providerKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RoleModule_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "UserModuleAnswer" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roleModuleId" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "UserModuleAnswer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Interaction" (
    "id" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "receiverId" TEXT NOT NULL,
    "type" "InteractionType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Interaction_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "RoleSchema_roleName_key" ON "RoleSchema"("roleName");
CREATE UNIQUE INDEX "RoleAssignment_sourceRoleId_targetRoleId_key" ON "RoleAssignment"("sourceRoleId", "targetRoleId");
CREATE INDEX "RoleAssignment_targetRoleId_idx" ON "RoleAssignment"("targetRoleId");
CREATE UNIQUE INDEX "Module_key_key" ON "Module"("key");
CREATE UNIQUE INDEX "RoleModule_providerKey_key" ON "RoleModule"("providerKey");
CREATE UNIQUE INDEX "RoleModule_roleSchemaId_moduleId_direction_targetRoleId_key" ON "RoleModule"("roleSchemaId", "moduleId", "direction", "targetRoleId");
CREATE INDEX "RoleModule_moduleId_idx" ON "RoleModule"("moduleId");
CREATE INDEX "RoleModule_targetRoleId_idx" ON "RoleModule"("targetRoleId");
CREATE UNIQUE INDEX "UserModuleAnswer_userId_roleModuleId_key" ON "UserModuleAnswer"("userId", "roleModuleId");
CREATE INDEX "UserModuleAnswer_roleModuleId_idx" ON "UserModuleAnswer"("roleModuleId");
CREATE UNIQUE INDEX "Interaction_senderId_receiverId_key" ON "Interaction"("senderId", "receiverId");
CREATE INDEX "Interaction_receiverId_type_idx" ON "Interaction"("receiverId", "type");

ALTER TABLE "User" ADD CONSTRAINT "User_roleSchemaId_fkey" FOREIGN KEY ("roleSchemaId") REFERENCES "RoleSchema"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RoleAssignment" ADD CONSTRAINT "RoleAssignment_sourceRoleId_fkey" FOREIGN KEY ("sourceRoleId") REFERENCES "RoleSchema"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RoleAssignment" ADD CONSTRAINT "RoleAssignment_targetRoleId_fkey" FOREIGN KEY ("targetRoleId") REFERENCES "RoleSchema"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RoleModule" ADD CONSTRAINT "RoleModule_roleSchemaId_fkey" FOREIGN KEY ("roleSchemaId") REFERENCES "RoleSchema"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RoleModule" ADD CONSTRAINT "RoleModule_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RoleModule" ADD CONSTRAINT "RoleModule_targetRoleId_fkey" FOREIGN KEY ("targetRoleId") REFERENCES "RoleSchema"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "UserModuleAnswer" ADD CONSTRAINT "UserModuleAnswer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserModuleAnswer" ADD CONSTRAINT "UserModuleAnswer_roleModuleId_fkey" FOREIGN KEY ("roleModuleId") REFERENCES "RoleModule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Interaction" ADD CONSTRAINT "Interaction_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Interaction" ADD CONSTRAINT "Interaction_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
