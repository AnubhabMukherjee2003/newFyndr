export const valueTypes = {
  TEXT: 'STRING', TEXTAREA: 'STRING', SINGLE_SELECT: 'STRING', MULTI_SELECT: 'STRING_ARRAY',
  NUMBER: 'NUMBER', RANGE: 'NUMBER_RANGE', BOOLEAN: 'BOOLEAN',
} as const;
export type InputType = keyof typeof valueTypes;

export const strategies = {
  STRING: ['NONE', 'EXACT_MATCH'], STRING_ARRAY: ['NONE', 'EXACT_MATCH', 'SET_OVERLAP'],
  NUMBER: ['NONE', 'NUMERIC_MIN'], NUMBER_RANGE: ['NONE', 'RANGE_OVERLAP'], BOOLEAN: ['NONE', 'BOOLEAN_EQUAL'],
};
export interface CatalogueModule {
  id: string;
  key: string;
  name: string;
  providerQuestion: string;
  description: string | null;
  inputType: InputType;
  options: {value: string; label?: string}[] | null;
  defaultMatchStrategy: string;
  isActive: boolean;
}
