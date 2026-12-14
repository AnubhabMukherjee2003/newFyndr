import { MatchStrategy, ModuleInputType, ModuleValueType } from "@prisma/client";
import { AppError } from "../../middleware/errorHandler";

const compatibleValueTypes: Record<ModuleInputType, ModuleValueType> = {
  TEXT: "STRING",
  TEXTAREA: "STRING",
  SINGLE_SELECT: "STRING",
  MULTI_SELECT: "STRING_ARRAY",
  NUMBER: "NUMBER",
  RANGE: "NUMBER_RANGE",
  BOOLEAN: "BOOLEAN",
};

const compatibleStrategies: Record<ModuleValueType, MatchStrategy[]> = {
  STRING: ["NONE", "EXACT_MATCH"],
  STRING_ARRAY: ["NONE", "EXACT_MATCH", "SET_OVERLAP"],
  NUMBER: ["NONE", "NUMERIC_MIN"],
  BOOLEAN: ["NONE", "BOOLEAN_EQUAL"],
  NUMBER_RANGE: ["NONE", "RANGE_OVERLAP"],
};

export function validateModuleContract(input: {
  inputType: ModuleInputType;
  valueType: ModuleValueType;
  options: unknown;
  defaultMatchStrategy: MatchStrategy;
}) {
  if (compatibleValueTypes[input.inputType] !== input.valueType) {
    throw new AppError(400, `Input type ${input.inputType} requires value type ${compatibleValueTypes[input.inputType]}`);
  }

  const isSelect = input.inputType === "SINGLE_SELECT" || input.inputType === "MULTI_SELECT";
  if (isSelect) {
    if (!Array.isArray(input.options) || input.options.length === 0) {
      throw new AppError(400, "Select modules require a non-empty options array");
    }
    const options = input.options as unknown[];
    const values = options.map((option) => {
      if (!option || typeof option !== "object") throw new AppError(400, "Each select option must be an object");
      const candidate = option as { value?: unknown; label?: unknown };
      if (typeof candidate.value !== "string" || candidate.value.trim().length === 0) throw new AppError(400, "Each select option requires a non-empty value");
      if (candidate.label !== undefined && typeof candidate.label !== "string") throw new AppError(400, "Select option labels must be strings");
      return candidate.value;
    });
    if (new Set(values).size !== values.length) throw new AppError(400, "Select module option values must be unique");
  } else if (input.options !== null && input.options !== undefined) {
    throw new AppError(400, "Only select modules may define options");
  }

  if (!compatibleStrategies[input.valueType].includes(input.defaultMatchStrategy)) {
    throw new AppError(400, `Match strategy ${input.defaultMatchStrategy} is incompatible with value type ${input.valueType}`);
  }
}

export function validateAnswer(valueType: ModuleValueType, options: unknown, value: unknown) {
  switch (valueType) {
    case "STRING":
      if (typeof value !== "string") throw new AppError(400, "Answer must be a string");
      if (options !== null && options !== undefined) {
        const values = (options as Array<{ value: string }>).map((option) => option.value);
        if (!values.includes(value)) throw new AppError(400, "Answer is not one of the available options");
      }
      break;
    case "STRING_ARRAY":
      if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
        throw new AppError(400, "Answer must be an array of strings");
      }
      if (options !== null && options !== undefined) {
        const values = (options as Array<{ value: string }>).map((option) => option.value);
        if (!value.every((item) => values.includes(item))) throw new AppError(400, "Answer contains an unavailable option");
      }
      break;
    case "NUMBER":
      if (typeof value !== "number" || !Number.isFinite(value)) throw new AppError(400, "Answer must be a number");
      break;
    case "BOOLEAN":
      if (typeof value !== "boolean") throw new AppError(400, "Answer must be a boolean");
      break;
    case "NUMBER_RANGE":
      if (!value || typeof value !== "object") throw new AppError(400, "Answer must contain min and max");
      const range = value as { min?: unknown; max?: unknown };
      if (typeof range.min !== "number" || typeof range.max !== "number" || !Number.isFinite(range.min) || !Number.isFinite(range.max) || range.min > range.max) {
        throw new AppError(400, "Answer range must have finite min and max values with min <= max");
      }
      break;
  }
}
