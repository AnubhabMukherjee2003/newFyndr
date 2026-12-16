import AsyncStorage from '@react-native-async-storage/async-storage';
import {browseCache} from './browseCache';
import api, {type User} from './api';

export interface Role {
  id: string;
  roleName: string;
  description?: string | null;
}
export type InputType = 'TEXT' | 'TEXTAREA' | 'SINGLE_SELECT' | 'MULTI_SELECT' | 'NUMBER' | 'RANGE' | 'BOOLEAN';
export type Answer = string | string[] | number | boolean | {min: number; max: number};
export interface Question {
  id: string;
  direction: 'REQUIRE' | 'PROVIDE';
  requirementQuestion?: string;
  targetRoleId?: string;
  module: {name: string; inputType: InputType; providerQuestion?: string; options?: {value: string; label?: string}[]; isActive: boolean};
}
export interface Schema extends Role {
  profileTemplate: Record<string, string>;
  roleModules: Question[];
}
export interface Person {
  id: string;
  name: string;
  profilePhotoUrl?: string | null;
  profileData: Record<string, unknown> | null;
}
export interface PublicProfile extends Person {roleSchema: Role | null}
export interface FeedItem {candidate: Person & {role: Role | null}; score: number | null; coverage: number; matchTier: 'SCORED' | 'BASE'}
export function feedProfileParams({candidate, score, coverage, matchTier}: FeedItem) {
  return {personId: candidate.id, fromFeed: true, score, coverage, matchTier};
}

export interface FeedPage {items: FeedItem[]; nextCursor: string | null}
export interface Match {id: string; receiver: PublicProfile; createdAt: string}
const me = '/api/users/me';
const id = encodeURIComponent;
const json = (method: string, data: unknown) => ({method, body: JSON.stringify(data)});
export const matching = {
  roles: (force = false) => browseCache.read('roles', () => api.request<Role[]>('/api/roles'), force, 300_000),
  schema: (roleId: string, force = false) => browseCache.read('schema/' + roleId, () => api.request<Schema>('/api/roles/' + id(roleId) + '/onboarding-schema'), force, 60_000),
  assign: (roleSchemaId: string) => api.request(me + '/role', json('POST', {roleSchemaId})),
  profile: (name: string, profileData: Record<string, unknown>) => api.request(me, json('PATCH', {name, profileData})),
  answers: (answers: {roleModuleId: string; value: Answer}[]) => api.request(me + '/module-answers', json('PUT', {answers})),
  clearAnswer: (key: string) => api.request(me + '/module-answers/' + id(key), {method: 'DELETE'}),
  photo: (url: string) => api.request(me + '/profile-photo', url ? json('POST', {profilePhotoUrl: url}) : {method: 'DELETE'}),
  feed: (cursor?: string | null, force = false) => {
    const load = () => api.request<FeedPage>('/api/feed?limit=20' + (cursor ? '&cursor=' + id(cursor) : ''));
    return cursor ? load() : browseCache.read('feed', load, force);
  },
  interact: (action: 'like' | 'pass', personId: string) => api.request<{matched?: boolean}>('/api/interactions/' + action + '/' + id(personId), {method: 'POST'}),
  matches: (force = false) => browseCache.read('matches', () => api.request<Match[]>('/api/interactions/matches'), force),
  publicProfile: (personId: string) => browseCache.read('person/' + personId, () => api.request<PublicProfile>('/api/users/' + id(personId) + '/public-profile')),
};

// The API has no profile-completion flag. Resume a setup started on this device.
const setupKey = (user: User) => '@pending_profile/' + user.id;
export const beginSetup = (user: User, roleId: string) => AsyncStorage.setItem(setupKey(user), roleId);
export const finishSetup = (user: User) => AsyncStorage.removeItem(setupKey(user));
export async function entryScreen(user: User | null) {
  if (!user?.roleSchema?.id) return 'OnboardingReason';
  return (await AsyncStorage.getItem(setupKey(user))) === user.roleSchema.id ? 'CreateProfileScreen' : 'MainTabNavigator';
}
export function message(error: unknown) {
  if (error instanceof TypeError && /network|fetch|internet/i.test(error.message)) return 'Check your connection and try again.';
  return error instanceof Error ? error.message : 'Unable to reach the server. Please try again.';
}
