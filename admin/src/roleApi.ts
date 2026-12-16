import type {CatalogueModule} from './moduleContract';

export interface Role {
  description?: string | null;
  id: string;
  roleName: string;
  isActive: boolean;
  profileTemplate: Record<string, string>;
}
export interface RoleDetails extends Role {
  assignedRoleLinks: {targetRoleId: string}[];
  roleModules: {id: string; direction: 'PROVIDE' | 'REQUIRE'; requirementQuestion?: string; targetRoleId?: string; weight: number | null; matchStrategy: string | null; module: CatalogueModule}[];
}
export interface Preview {
  assignedTargets: {targetRoleId: string; targetRoleName: string; provideModules: string[]}[];
}
const base = import.meta.env.DEV
  ? '/api'
  : (import.meta.env.VITE_API_BASE || 'http://localhost:4000/api').replace(/\/$/, '');
const tokenKey = 'admin_token';
export const sessionEvent = 'fyndr-admin-session';
let pending: {token: string; promise: Promise<string>} | undefined;
let lastRenewal: {previous: string; next: string} | undefined;

// Only used to keep a draft or retry with the same account. The API checks permissions.
export function accountId(token: string | null): string | undefined {
  try {
    const payload = JSON.parse(atob(token!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.userId;
  } catch {return undefined;}
}
function expire(token: string): never {
  if (localStorage.getItem(tokenKey) === token) {
    localStorage.removeItem(tokenKey);
    window.dispatchEvent(new Event(sessionEvent));
  }
  throw new Error('Your session expired. Sign in again to continue.');
}
async function renew(token: string): Promise<string> {
  const current = localStorage.getItem(tokenKey);
  if (lastRenewal?.previous === token && lastRenewal.next === current) return current;
  if (current !== token) throw new Error('Your sign-in changed. Please reopen the dashboard.');
  if (pending?.token === token) return pending.promise;
  const promise = (async () => {
    const response = await fetch(base + '/auth/refresh', {method: 'POST', credentials: 'include'});
    if ([400, 401, 403].includes(response.status)) return expire(token);
    if (!response.ok) throw new Error('Session refresh failed (' + response.status + '). Please try again.');
    const {accessToken} = await response.json();
    if (localStorage.getItem(tokenKey) !== token) throw new Error('Your sign-in changed.');
    if (typeof accessToken !== 'string' || !accountId(token) || accountId(token) !== accountId(accessToken)) return expire(token);
    localStorage.setItem(tokenKey, accessToken);
    lastRenewal = {previous: token, next: accessToken};
    window.dispatchEvent(new Event(sessionEvent));
    return accessToken;
  })();
  pending = {token, promise};
  try {return await promise;}
  finally {if (pending?.promise === promise) pending = undefined;}
}

export async function request<T>(path: string, token: string | null, method = 'GET', body?: unknown): Promise<T> {
  const send = (bearer: string | null) => fetch(base + path, {
    credentials: 'include',
    method,
    headers: {
      ...(bearer ? {Authorization: 'Bearer ' + bearer} : {}),
      ...(body === undefined ? {} : {'Content-Type': 'application/json'}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let res = await send(token);
  if (res.status === 401 && token) {
    const renewed = await renew(token);
    res = await send(renewed);
    if (res.status === 401) expire(renewed);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const detail = data?.details?.[0]?.message || data?.error?.message || data?.error || res.statusText;
    throw new Error(method + ' ' + path.split('?')[0] + ' (' + res.status + ')' + (detail ? ' — ' + detail : ''));
  }
  return res.json() as Promise<T>;
}
export function rolePath(id: string) {
  return '/admin/roles/' + encodeURIComponent(id);
}
export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'The request failed. Please try again.';
}
