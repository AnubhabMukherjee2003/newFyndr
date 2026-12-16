export interface PeopleQuery {
  search?: string;
  role?: string;
  industry?: string;
  city?: string;
  years?: string;
  recent?: boolean;
  photo?: boolean;
}

export function includesPerson(
  person: {
    name: string;
    profileData: Record<string, unknown> | null;
    profilePhotoUrl?: string | null;
  },
  role: string | undefined,
  date: string | undefined,
  q: PeopleQuery,
) {
  const includes = (value: unknown, query?: string) =>
    !query?.trim() ||
    String(value ?? '')
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  const data = Object.fromEntries(
    Object.entries(person.profileData || {}).map(([k, v]) => [
      k.replace(/[^a-z0-9]/gi, '').toLowerCase(),
      v,
    ]),
  );
  const years =
    data.yearsofexperience ?? data.experienceyears ?? data.experience;
  return (
    includes(person.name + ' ' + (role || ''), q.search) &&
    includes(role, q.role) &&
    includes(data.industry ?? data.industries, q.industry) &&
    includes(data.city ?? data.location, q.city) &&
    (!q.years || (years != null && Number(years) >= Number(q.years))) &&
    (!q.photo || !!person.profilePhotoUrl) &&
    (!q.recent || (!!date && Date.parse(date) >= Date.now() - 7 * 86400000))
  );
}
