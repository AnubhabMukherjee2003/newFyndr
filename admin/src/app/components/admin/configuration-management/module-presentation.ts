import { MatchStrategy, ModuleInputType, ModuleValueType } from '../../../services/admin-configuration.service';

export const inputLabels: Record<ModuleInputType, string> = {
  TEXT: 'Short text', TEXTAREA: 'Long text', SINGLE_SELECT: 'Choose one option',
  MULTI_SELECT: 'Choose multiple options', NUMBER: 'Number', RANGE: 'Number range', BOOLEAN: 'Yes or no',
};
export const valueTypes: Record<ModuleInputType, ModuleValueType> = {
  TEXT: 'STRING', TEXTAREA: 'STRING', SINGLE_SELECT: 'STRING', MULTI_SELECT: 'STRING_ARRAY',
  NUMBER: 'NUMBER', RANGE: 'NUMBER_RANGE', BOOLEAN: 'BOOLEAN',
};
export const strategyLabels: Record<MatchStrategy, string> = {
  NONE: 'Collect information only', EXACT_MATCH: 'Exact match', SET_OVERLAP: 'Shared options',
  BOOLEAN_EQUAL: 'Same yes/no answer', NUMERIC_MIN: 'Minimum required number', RANGE_OVERLAP: 'Overlapping number ranges',
};
export const strategyHelp: Record<MatchStrategy, string> = {
  NONE: 'Answers are collected without contributing to the match score.',
  EXACT_MATCH: 'The answers must be equal to receive credit for this question.',
  SET_OVERLAP: 'The score increases when the offered options overlap with the requested options.',
  BOOLEAN_EQUAL: 'Both answers must be yes or both must be no.',
  NUMERIC_MIN: 'Compares the offered number with the minimum requested number.',
  RANGE_OVERLAP: 'Compares how much the two numeric ranges overlap.',
};
export function strategiesFor(type: ModuleValueType): MatchStrategy[] {
  switch (type) {
    case 'STRING': return ['EXACT_MATCH', 'NONE'];
    case 'STRING_ARRAY': return ['SET_OVERLAP', 'EXACT_MATCH', 'NONE'];
    case 'NUMBER': return ['NUMERIC_MIN', 'NONE'];
    case 'BOOLEAN': return ['BOOLEAN_EQUAL', 'NONE'];
    case 'NUMBER_RANGE': return ['RANGE_OVERLAP', 'NONE'];
  }
}
export function optionsOf(options: unknown): {value: string; label?: string}[] {
  return Array.isArray(options) ? options.filter(option => option && typeof option.value === 'string') : [];
}
export function keyFromLabel(label: string): string {
  return label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}
