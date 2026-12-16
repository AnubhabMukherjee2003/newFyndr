import AsyncStorage from '@react-native-async-storage/async-storage';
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
export interface Match {id: string; receiver: PublicProfile; createdAt: string}
const me = '/api/users/me';
const id = encodeURIComponent;
const json = (method: string, data: unknown) => ({method, body: JSON.stringify(data)});
export const matching = {
  roles: () => api.request<Role[]>('/api/roles'),
  schema: (roleId: string) => api.request<Schema>('/api/roles/' + id(roleId) + '/onboarding-schema'),
  assign: (roleSchemaId: string) => api.request(me + '/role', json('POST', {roleSchemaId})),
  profile: (name: string, profileData: Record<string, unknown>) => api.request(me, json('PATCH', {name, profileData})),
  answers: (answers: {roleModuleId: string; value: Answer}[]) => api.request(me + '/module-answers', json('PUT', {answers})),
  clearAnswer: (key: string) => api.request(me + '/module-answers/' + id(key), {method: 'DELETE'}),
  photo: (url: string) => api.request(me + '/profile-photo', url ? json('POST', {profilePhotoUrl: url}) : {method: 'DELETE'}),
  feed: (cursor?: string | null) => api.request<{items: FeedItem[]; nextCursor: string | null}>('/api/feed?limit=20' + (cursor ? '&cursor=' + id(cursor) : '')),
  interact: (action: 'like' | 'pass', personId: string) => api.request<{matched?: boolean}>('/api/interactions/' + action + '/' + id(personId), {method: 'POST'}),
  matches: () => api.request<Match[]>('/api/interactions/matches'),
  publicProfile: (personId: string) => api.request<PublicProfile>('/api/users/' + id(personId) + '/public-profile'),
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
  return error instanceof Error ? error.message : 'Unable to reach the server. Please try again.';
}
