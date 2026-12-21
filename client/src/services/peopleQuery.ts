export type ChoiceKey = 'role' | 'industry' | 'city' | 'years';
export type FilterOptions = Record<ChoiceKey, string[]>;
export type PeopleQuery = Partial<FilterOptions> & {search?: string; recent?: boolean; photo?: boolean};
type Person = {name: string; profileData: Record<string, unknown> | null; profilePhotoUrl?: string | null};

const experienceCodes: Record<string,string> = {
  'Under 1 year':'under-1', '1–2 years':'1-2', '3–5 years':'3-5', '6–9 years':'6-9', '10+ years':'10-plus',
};
const experienceBands = Object.keys(experienceCodes);

export function feedExperienceBands(selected?: string[]) {
  return experienceBands.filter(band => selected?.includes(band)).map(band => experienceCodes[band]).join(',');
}

function strings(value: unknown): string[] {
  const values = Array.isArray(value) ? value : [value];
  return values.filter((v): v is string => typeof v === 'string' && !!v.trim()).map(v => v.trim());
}

function facets(person: Person, role?: string): FilterOptions {
  const data = Object.fromEntries(Object.entries(person.profileData || {}).map(([key, v]) =>
    [key.toLowerCase().replace(/[^a-z0-9]/g, ''), v]));
  const raw = data.yearsofexperience ?? data.experienceyears ?? data.experience ?? data.pastexperience;
  const n = typeof raw === 'number' || (typeof raw === 'string' && raw.trim()) ? Number(raw) : NaN;
  const band = n < 1 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4;
  return {role: strings(role), industry: strings(data.industry ?? data.industries),
    city: strings(data.city ?? data.location), years: Number.isFinite(n) && n >= 0 ? [experienceBands[band]] : []};
}

export function filterOptions(people: {person: Person; role?: string}[]): FilterOptions {
  const values = people.map(({person, role}) => facets(person, role));
  function options(key: ChoiceKey) {
    const unique = new Map<string, string>();
    for (const row of values) for (const v of row[key]) unique.set(v.toLowerCase(), v);
    return Array.from(unique.values()).sort((a, b) => a.localeCompare(b));
  }
  return {role: options('role'), industry: options('industry'), city: options('city'), years: experienceBands};
}

export function includesPerson(person: Person, role: string | undefined, date: string | undefined, q: PeopleQuery) {
  if (q.search?.trim() && !(person.name + ' ' + (role || '')).toLowerCase().includes(q.search.trim().toLowerCase())) return false;
  if (q.photo && !person.profilePhotoUrl) return false;
  if (q.recent && !(date && Date.parse(date) >= Date.now() - 7 * 86400000)) return false;
  const values = facets(person, role);
  return (Object.keys(values) as ChoiceKey[]).every(key =>
    !q[key]?.length || q[key]!.some(choice => values[key].some(v => v.toLowerCase() === choice.toLowerCase())));
}

export function activeFilterCount(query: PeopleQuery) {
  return (['role', 'industry', 'city', 'years'] as const).filter(key => query[key]?.length).length +
    Number(!!query.photo) + Number(!!query.recent);
}
