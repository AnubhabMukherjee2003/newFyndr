const accents: Record<string, string> = {
  builder: '#B44BFF',
  joiner: '#00D4FF',
  investor: '#FFB020',
};

export function roleAccent(role: string) {
  const key = role.toLowerCase().split(/\W+/).find(word => Object.prototype.hasOwnProperty.call(accents, word));
  return accents[key ?? 'builder'];
}

export function getInitials(name?: string): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? `${Array.from(parts[0])[0]}${Array.from(parts[parts.length - 1])[0]}`.toUpperCase()
    : Array.from(name.trim()).slice(0, 2).join('').toUpperCase();
}
