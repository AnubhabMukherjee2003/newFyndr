import { MatchStrategy, ModuleInputType, ModuleValueType, Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { validateModuleContract } from "./moduleValidation";

export interface CreateModuleInput {
  key: string;
  name: string;
  description?: string | null;
  providerQuestion: string;
  inputType: ModuleInputType;
  valueType: ModuleValueType;
  options?: unknown;
  defaultMatchStrategy: MatchStrategy;
  isActive?: boolean;
}

function normalizeContract(input: CreateModuleInput) {
  const options = input.options == null ? Prisma.JsonNull : (input.options as Prisma.InputJsonValue);
  validateModuleContract({
    inputType: input.inputType,
    valueType: input.valueType,
    options,
    defaultMatchStrategy: input.defaultMatchStrategy,
  });
  return options;
}

export async function createModule(input: CreateModuleInput) {
  const key = input.key.trim();
  const name = input.name.trim();
  if (!key || !name) throw new AppError(400, "key and name are required");

  const existing = await prisma.module.findUnique({ where: { key } });
  if (existing) throw new AppError(409, "Module key already exists");

  const options = normalizeContract(input);
  return prisma.module.create({
    data: {
      key,
      name,
      description: input.description ?? null,
      providerQuestion: input.providerQuestion,
      inputType: input.inputType,
      valueType: input.valueType,
      options,
      defaultMatchStrategy: input.defaultMatchStrategy,
      isActive: input.isActive ?? true,
    },
  });
}

export async function listModules(includeInactive = false) {
  return prisma.module.findMany({
    where: includeInactive ? undefined : { isActive: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function getModule(id: string) {
  const module = await prisma.module.findUnique({ where: { id } });
  if (!module) throw new AppError(404, "Module not found");
  return module;
}

export async function updateModule(id: string, input: Partial<CreateModuleInput>) {
  const module = await getModule(id);
  if (input.key !== undefined) {
    const key = input.key.trim();
    if (!key) throw new AppError(400, "key is required");
    const duplicate = await prisma.module.findFirst({ where: { key, id: { not: id } } });
    if (duplicate) throw new AppError(409, "Module key already exists");
  }

  const contractChanged =
    input.inputType !== undefined && input.inputType !== module.inputType ||
    input.valueType !== undefined && input.valueType !== module.valueType ||
    input.options !== undefined;

  const merged = {
    key: input.key ?? module.key,
    name: input.name ?? module.name,
    description: input.description !== undefined ? input.description : module.description,
    providerQuestion: input.providerQuestion ?? module.providerQuestion,
    inputType: input.inputType ?? module.inputType,
    valueType: input.valueType ?? module.valueType,
    options: input.options !== undefined ? input.options : module.options,
    defaultMatchStrategy: input.defaultMatchStrategy ?? module.defaultMatchStrategy,
  };
  const options = normalizeContract({ ...merged, isActive: true });

  return prisma.module.update({
    where: { id },
    data: {
      ...(input.key !== undefined && { key: input.key.trim() }),
      ...(input.name !== undefined && { name: input.name.trim() }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.providerQuestion !== undefined && { providerQuestion: input.providerQuestion }),
      ...(input.inputType !== undefined && { inputType: input.inputType }),
      ...(input.valueType !== undefined && { valueType: input.valueType }),
      ...(input.options !== undefined && { options }),
      ...(input.defaultMatchStrategy !== undefined && { defaultMatchStrategy: input.defaultMatchStrategy }),
      ...(input.isActive !== undefined && { isActive: input.isActive }),
      ...(contractChanged && { version: { increment: 1 } }),
    },
  });
}

export async function deactivateModule(id: string) {
  await getModule(id);
  const usage = await prisma.roleModule.count({ where: { moduleId: id } });
  if (usage > 0) return prisma.module.update({ where: { id }, data: { isActive: false } });
  return prisma.module.delete({ where: { id } });
}
