import {browseCache, type Validator} from './browseCache';
import {ChatOutbox, type ChatMessage} from './chatOutbox';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {clearPushRegistration, pushBridge, requestPushPermission} from './pushNotifications';

import {API_BASE_URL} from './mobileConfig';

// Storage keys
const TOKEN_KEY = '@auth_token';
const USER_KEY = '@user_data';
const TRUST_BOARD_KEY = '@trust_board_data';

export interface TrustBoard {
  id?: number;
  userId?: number;
  govIdFilekey?: string;
  govIdFilename?: string;
  govIdPreviewUrl?: string;
  linkedinUrl?: string;
  linkedinName?: string;
  introVidKey?: string;
  introVidName?: string;
  introVidPreviewUrl?: string;
  seriousScale?: number;
}

export interface User {
  id: string;
  roleSchema?: import('./matching').Role | null;
  profileData?: Record<string, unknown>;
  moduleAnswers?: {roleModuleId: string; value: import('./matching').Answer}[];
  email: string;
  fullName: string;
  role?: string;
  bio?: string;
  isActive?: boolean;
  emailVerified?: boolean;
  identityVerificationStatus?: 'NOT_STARTED' | 'PENDING' | 'VERIFIED' | 'FAILED' | 'EXPIRED';
  identityVerifiedAt?: string | null;
  isVerified?: boolean;
  profilePhotoKey?: string;
  profilePhotoName?: string;
  profilePhotoUrl?: string;
  trustBoard?: TrustBoard | null;
}

export interface StartupOverviewData {
  id?: number;
  name?: string;
  description?: string;
  targetCustomer?: string;
  geography?: string;
  problemStatement?: string;
  currentAlternatives?: string;
  solution?: string;
}

export interface VisionFuturePlanData {
  id?: number;
  vision?: string;
  shortTerm?: string;
  longTerm?: string;
  revenueStatus?: string;
  revenueRange?: string;
  pricingModel?: string;
  fundingStatus?: string;
}

export interface WebsiteLinksData {
  id?: number;
  website?: string;
  linkedin?: string;
  demoLink?: string;
  githubLink?: string;
  notionLink?: string;
}

export interface BuilderProfileData {
  id?: number;
  startupName?: string;
  description?: string;
  targetCustomer?: string;
  geography?: string;
  problemStatement?: string;
  currentAlternatives?: string;
  solution?: string;
  vision?: string;
  shortTerm?: string;
  longTerm?: string;
  revenueStatus?: string;
  revenueRange?: string;
  pricingModel?: string;
  fundingStatus?: string;
  website?: string;
  linkedin?: string;
  demoLink?: string;
  githubLink?: string;
  notionLink?: string;
  startupStageId?: number;
  startupCategoryId?: number;
  fundingRequired?: number;
  city?: string;
}

export interface JoinerSkillEntry {
  skillId: number;
  proficiencyLevel?: 'beginner' | 'intermediate' | 'expert';
}

export interface JoinerProfileData {
  id?: number;
  currentRole?: string;
  designation?: string;
  yearsOfExperience?: number;
  preferredStages?: number[];
  preferredIndustries?: number[];
  availability?: 'full-time' | 'part-time' | 'advisor';
  city?: string;
  skills?: JoinerSkillEntry[];
}

export interface InvestorProfileData {
  id?: number;
  investorType?: string;
  preferredStages?: number[];
  preferredIndustries?: number[];
  preferredEquityPercentage?: number;
  portfolioSize?: number;
  minTicketSize?: number;
  maxTicketSize?: number;
  followOnCapability?: boolean;
  lookingForRevenue?: boolean;
  lookingForTraction?: boolean;
  lookingForMvp?: boolean;
  city?: string;
}

export interface FeedUser {
  id: number;
  fullName?: string;
  role?: 'builder' | 'joiner' | 'investor';
  bio?: string;
  profilePhotoKey?: string;
  profilePhotoName?: string;
  profilePhotoUrl?: string | null;
  matchScore?: number;
  roleProfile?: BuilderProfileData | JoinerProfileData | InvestorProfileData;
}

export interface ConversationItem {
  id: number;
  matchId: number;
  lastMessage?: string | null;
  lastMessageAt?: number | string | null;
  createdAt: number | string;
  unreadCount: number;
  otherUser: FeedUser | null;
}

export interface MessageItem {
  id: number;
  conversationId: number;
  senderId: number;
  receiverId: number;
  messageType: 'text' | 'image' | 'file';
  messageText?: string;
  isRead: boolean;
  createdAt: number | string;
}

interface HostedSession {
  accessToken?: string;
  token?: string;
  tokens?: {accessToken?: string};
  user?: User & {name?: string};
}

type HostedAuthResponse = HostedSession & {data?: HostedSession};

/** Strip read-only / server-generated fields before sending to API */
function stripReadOnly<T extends Record<string, any>>(data: T): Omit<T, 'id' | 'userId' | 'createdAt' | 'updatedAt'> {
  const { id, userId, createdAt, updatedAt, ...clean } = data as any;
  return clean;
}

export class HttpError extends Error {
  constructor(readonly status: number, message: string, readonly code?:string) { super(message); }
}

class ApiService {
  private sessionEpoch = 0;
  private pushSync?: {epoch: number; promise: Promise<void>};
  private registeredPush?: {epoch: number; token: string};
  private refreshing?: {epoch: number; promise: Promise<string>};
  onSessionExpired?: () => void;
  private token: string | null = null;
  readonly chatOutbox = new ChatOutbox((peer, body, signal) =>
    this.request<ChatMessage>('/api/community/conversations/' + encodeURIComponent(peer) + '/messages',
      {method: 'POST', body, signal}));

  get baseUrl(): string {
    return API_BASE_URL;
  }

  // ============ Storage Methods ============
  async saveToken(token: string): Promise<void> {
    this.token = token;
    await AsyncStorage.setItem(TOKEN_KEY, token);
  }

  async getToken(): Promise<string | null> {
    if (this.token) return this.token;
    const epoch = this.sessionEpoch;
    const stored = await AsyncStorage.getItem(TOKEN_KEY);
    if (epoch === this.sessionEpoch && !this.token) this.token = stored;
    return this.token;
  }

  async saveUser(user: User): Promise<void> {
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  async getUser(): Promise<User | null> {
    const userData = await AsyncStorage.getItem(USER_KEY);
    return userData ? JSON.parse(userData) : null;
  }

  async saveTrustBoard(tb: TrustBoard): Promise<void> {
    await AsyncStorage.setItem(TRUST_BOARD_KEY, JSON.stringify(tb));
  }

  async getTrustBoard(): Promise<TrustBoard | null> {
    const data = await AsyncStorage.getItem(TRUST_BOARD_KEY);
    return data ? JSON.parse(data) : null;
  }

  async clearAuth(): Promise<void> {
    const accessToken = this.token;
    this.sessionEpoch++;
    this.registeredPush = undefined;
    this.token = null;
    this.chatOutbox.reset();
    const pushToken = await clearPushRegistration();
    if (pushToken && accessToken) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      void fetch(API_BASE_URL + '/api/community/push-devices', {
        method: 'DELETE',
        headers: {'Authorization': 'Bearer ' + accessToken, 'Content-Type': 'application/json'},
        body: JSON.stringify({token: pushToken}),
        signal: controller.signal,
      }).catch(() => {}).finally(() => clearTimeout(timeout));
    }
    await Promise.all([browseCache.reset(), AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY, TRUST_BOARD_KEY])]);
  }

  // Run registration outside startup and serialize it across account switches.
  async syncPushDevice(): Promise<void> {
    const bridge = pushBridge();
    if (!bridge) return;
    const epoch = this.sessionEpoch;
    if (this.pushSync) {
      if (this.pushSync.epoch === epoch) return this.pushSync.promise;
      await this.pushSync.promise;
      if (this.sessionEpoch !== epoch) return;
      return this.syncPushDevice();
    }
    const promise = (async () => {
      try {
        const user = await this.getUser();
        if (!user?.id || !await this.getToken() || this.sessionEpoch !== epoch) return;
        const token = await bridge.getToken();
        if (!token || this.sessionEpoch !== epoch || !await requestPushPermission()) return;
        const previous = await bridge.getRegistration();
        if (this.sessionEpoch !== epoch) return;
        if (this.registeredPush?.epoch === epoch && this.registeredPush.token === token &&
            previous.owner === user.id && previous.token === token) return;
        await this.sessionJson('/api/community/push-devices', {
          method: 'PUT',
          body: JSON.stringify({token, previousToken: previous.owner === user.id ? previous.token ?? undefined : undefined}),
        });
        if (this.sessionEpoch !== epoch) return;
        await bridge.setRegistration(user.id, token);
        if (this.sessionEpoch !== epoch) return;
        this.registeredPush = {epoch, token};
        if (__DEV__) console.info('[FCM] Notification device registered with backend');
      } catch (error) {
        if (__DEV__) console.info('[FCM] Device registration pending', error instanceof HttpError ? error.status : 'unavailable');
      }
    })();
    this.pushSync = {epoch, promise};
    try { await promise; }
    finally { if (this.pushSync?.promise === promise) this.pushSync = undefined; }
  }

  async isAuthenticated(): Promise<boolean> {
    const token = await this.getToken();
    return !!token;
  }

  // ============ HTTP Methods ============
  private async expireSession(epoch: number) {
    if (epoch !== this.sessionEpoch) return;
    await this.clearAuth();
    this.onSessionExpired?.();
  }

  // Bound the profile read and the shared refresh it may need independently.
  // A timeout is temporary. Only a definitive auth rejection expires the session.
  private async sessionJson<T>(endpoint: string, options: RequestInit): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      return await this.request<T>(endpoint, {...options, signal: controller.signal});
    } catch (error) {
      if (controller.signal.aborted && error instanceof Error && error.name === 'AbortError') {
        throw new HttpError(408, 'The connection timed out. Please try again.');
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  private async renewAccessToken(epoch: number): Promise<string> {
    try {
      const result = await this.sessionJson<{accessToken: string}>('/api/auth/refresh', {method: 'POST'});
      if (!result.accessToken) throw new HttpError(401, 'Please sign in again.');
      if (this.sessionEpoch !== epoch) throw Error('Session changed.');
      await this.saveToken(result.accessToken);
      return result.accessToken;
    } catch (error) {
      if (error instanceof HttpError && [400, 401, 403].includes(error.status)) await this.expireSession(epoch);
      throw error;
    }
  }

  private refreshOnce(epoch: number) {
    if (!this.refreshing || this.refreshing.epoch !== epoch) {
      const promise = this.renewAccessToken(epoch).finally(() => {
        if (this.refreshing?.epoch === epoch) this.refreshing = undefined;
      });
      this.refreshing = {epoch, promise};
    }
    return this.refreshing.promise;
  }

  private async sessionRequest<R extends {status: number}>(useSession: boolean, epoch: number, send: (token: string | null) => Promise<R>) {
    const token = useSession ? await this.getToken() : null;
    if (useSession && epoch !== this.sessionEpoch) throw Error('Session changed.');
    let response = await send(token);
    if (token && response.status === 401 && epoch === this.sessionEpoch) {
      const latest = await this.getToken();
      if (epoch !== this.sessionEpoch || !latest) throw Error('Session changed.');
      const next = latest === token ? await this.refreshOnce(epoch) : latest;
      if (epoch !== this.sessionEpoch) throw Error('Session changed.');
      response = await send(next);
      if (response.status === 401) await this.expireSession(epoch);
    }
    if (useSession && epoch !== this.sessionEpoch) throw Error('Please sign in again.');
    return response;
  }

  async downloadChatFile(peer: string, messageId: string, destination: string) {
    const transfer = (await import('react-native-blob-util')).default;
    const url = API_BASE_URL + '/api/community/conversations/' + encodeURIComponent(peer)
      + '/messages/' + encodeURIComponent(messageId) + '/attachment';
    const {status} = await this.sessionRequest(true, this.sessionEpoch, async token => {
      if (!token) throw Error('Please sign in again.');
      const result = await transfer.config({path: destination, overwrite: true, followRedirect: false})
        .fetch('GET', url, {Authorization: 'Bearer ' + token});
      return {status: result.info().status};
    });
    if (status !== 200) throw Error('Could not download attachment (' + status + ').');
  }

  async request<T>(endpoint: string, options: RequestInit = {}, validator?: Validator<T>): Promise<T> {
    const epoch = this.sessionEpoch;
    const headers = new Headers(options.headers);
    if (validator?.tag && validator.previous !== undefined) headers.set('If-None-Match', validator.tag);
    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    const publicContent = endpoint.startsWith('/api/cms/pages/') || endpoint === '/api/faqs';
    const useSession = !endpoint.startsWith('/api/auth/') && !publicContent && !headers.has('Authorization');
    const response = await this.sessionRequest(useSession, epoch, async token => {
      if (token) headers.set('Authorization', 'Bearer ' + token);
      const result = await fetch(API_BASE_URL + endpoint, {...options, headers, credentials: 'include'});
      console.log('API', options.method || 'GET', endpoint.split('?')[0], result.status);
      return result;
    });
    if (response.status === 304 && validator?.previous !== undefined && headers.has('If-None-Match')) return validator.previous;
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      const detail = error?.details?.[0]?.message || error?.error?.message ||
        (typeof error?.error === 'string' && error.error) || error?.message;
      throw new HttpError(response.status, detail || 'Request failed (' + response.status + ')', typeof error?.code==='string'?error.code:undefined);
    }
    if (validator) validator.tag = response.headers.get('ETag') ?? undefined;
    const body = await response.text();
    if (useSession && epoch !== this.sessionEpoch) throw Error('Please sign in again.');
    if (options.method && options.method !== 'GET') {
      if (endpoint.startsWith('/api/users/me')) browseCache.invalidate('me', 'feed', 'matches');
      if (endpoint.startsWith('/api/interactions/')) browseCache.invalidate('feed', 'matches', 'entitlements');
      if (endpoint === '/api/media/me' || endpoint.startsWith('/api/media/me/')) browseCache.invalidate('trust/me');
      if (endpoint === '/api/catalog/membership/select' || /^\/api\/catalog\/payments\/[^/]+\/(verify|cancel)$/.test(endpoint)) browseCache.invalidate('membership','entitlements');
    }
    return body ? JSON.parse(body) : ({} as T);
  }

  // ============ Auth APIs ============
  async login(email: string, password: string): Promise<void> {
    const response = await this.request<HostedAuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({email, password}),
    });
    if (!(await this.storeHostedSession(response))) {
      throw new Error('The server did not return a sign-in token.');
    }
  }

  async requestLoginEmailOtp(email:string):Promise<void>{
    await this.request('/api/auth/request-login-otp',{method:'POST',body:JSON.stringify({email})});
  }

  async loginWithEmailOtp(email:string,otp:string):Promise<void>{
    const response=await this.request<HostedAuthResponse>('/api/auth/verify-login-otp',{method:'POST',body:JSON.stringify({email,otp})});
    if(!await this.storeHostedSession(response))throw new Error('The server did not return a sign-in token.');
  }

  async signup(name: string, email: string, password: string): Promise<boolean | 'verification-required'> {
    const response = await this.request<HostedAuthResponse & {emailVerificationRequired?: boolean}>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({name, email, password}),
    });
    if (response.emailVerificationRequired) return 'verification-required';
    return this.storeHostedSession(response);
  }

  async verifySignupEmailOtp(email: string, otp: string): Promise<boolean> {
    const response = await this.request<HostedAuthResponse>('/api/auth/verify-email-otp', {method: 'POST', body: JSON.stringify({email, otp})});
    return this.storeHostedSession(response);
  }

  async resendSignupEmailOtp(email: string): Promise<void> {
    await this.request('/api/auth/resend-email-otp', {method: 'POST', body: JSON.stringify({email})});
  }

  async startIdentityVerification(): Promise<{status: 'PENDING'; redirectUrl: string}> {
    return this.request('/api/identity-verification/start', {method: 'POST', body: JSON.stringify({})});
  }

  async getIdentityVerificationStatus(refreshProvider = false): Promise<{status: NonNullable<User['identityVerificationStatus']>; isVerified: boolean; verifiedAt: string | null}> {
    return this.request('/api/identity-verification/status', {
      method: refreshProvider ? 'POST' : 'GET',
    });
  }

  private async storeHostedSession(response: HostedAuthResponse): Promise<boolean> {
    const session = response?.data ?? response;
    const token = session?.accessToken ?? session?.tokens?.accessToken ?? session?.token;
    if (typeof token !== 'string' || !token.trim()) return false;

    const user = session.user?.id != null
      ? this.normalizeUser(session.user)
      : await this.getCurrentUser(token);
    if (user.id == null) throw new Error('The server did not return an account profile.');
    if (user.isActive === false) throw new Error('Your account has been deactivated. Please contact support.');

    await this.clearAuth();
    try {
      browseCache.start(user.id);
      await this.saveUser(user);
      if (user.trustBoard) await this.saveTrustBoard(user.trustBoard);
      await this.saveToken(token);
    } catch (error) {
      await this.clearAuth();
      throw error;
    }
    return true;
  }

  async logout(): Promise<void> {
    await this.clearAuth();
  }

  /** Fetch fresh enriched user (with trustBoard + preview URLs) and persist to AsyncStorage */
  async refreshUser(force = false): Promise<User> {
    return browseCache.read('me', () => this.getCurrentUser(), force, 60_000, async user => {
      await this.saveUser(user);
      if (user.trustBoard) await this.saveTrustBoard(user.trustBoard);
    });
  }

  // ============ User APIs ============

  /** Normalize backend field names to frontend names (userRole → role) */
  private normalizeUser(raw: any): User {
    return {
      ...raw,
      fullName: raw.fullName ?? raw.name,
      role: raw.roleSchema?.roleName,
    };
  }

  /** Strip read-only frontend fields before sending PATCH to backend */
  private toUserPatch(data: Partial<User>): Record<string, any> {
    const { id, email, isActive, profilePhotoKey, profilePhotoName, profilePhotoUrl, trustBoard, ...rest } = data as any;
    return rest;
  }

  async getCurrentUser(token?: string): Promise<User> {
    const response = await this.sessionJson<any>('/api/users/me', {
      method: 'GET',
      headers: token ? {Authorization: `Bearer ${token}`} : {},
    });
    const profile = response.data ?? response;
    return this.normalizeUser(profile.user ?? profile);
  }

  async updateCurrentUser(data: Partial<User>): Promise<void> {
    return this.request<void>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(this.toUserPatch(data)),
    });
  }

  async getAllUsers(): Promise<User[]> {
    const raw = await this.request<any[]>('/users', { method: 'GET' });
    return raw.map(u => this.normalizeUser(u));
  }

  async getUserById(id: number): Promise<User> {
    const raw = await this.request<any>(`/users/${id}`, { method: 'GET' });
    return this.normalizeUser(raw);
  }

  async updateUserById(id: number, data: Partial<User>): Promise<void> {
    return this.request<void>(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(this.toUserPatch(data)),
    });
  }

  async deleteUserById(id: number): Promise<void> {
    return this.request<void>(`/users/${id}`, {
      method: 'DELETE',
    });
  }

  // ============ User Trust Board APIs ============
  async createTrustBoard(data: {
    govIdFilekey?: string;
    govIdFilename?: string;
    linkedinUrl?: string;
    linkedinName?: string;
    introVidKey?: string;
    introVidName?: string;
    seriousScale?: number;
  }): Promise<any> {
    return this.request<any>('/user-trust-board', {
      method: 'POST',
      body: JSON.stringify(stripReadOnly(data as any)),
    });
  }

  async getMyTrustBoard(): Promise<any> {
    return this.request<any>('/user-trust-board/me', {
      method: 'GET',
    });
  }

  async updateMyTrustBoard(data: {
    govIdFilekey?: string;
    govIdFilename?: string;
    linkedinUrl?: string;
    linkedinName?: string;
    introVidKey?: string;
    introVidName?: string;
    seriousScale?: number;
  }): Promise<void> {
    return this.request<void>('/user-trust-board/me', {
      method: 'PATCH',
      body: JSON.stringify(stripReadOnly(data as any)),
    });
  }

  // ============ Profile Photo ============
  async uploadProfilePhoto(formData: FormData): Promise<{key: string; name: string; url: string}> {
    const token = await this.getToken();
    const response = await fetch(`${API_BASE_URL}/users/me/upload/profile-photo`, {
      method: 'POST',
      headers: {Authorization: `Bearer ${token}`},
      body: formData,
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Upload failed');
    }
    return response.json();
  }

  // ============ Deactivate Account ============
  async deactivateAccount(): Promise<void> {
    return this.request<void>('/users/me/deactivate', {method: 'POST'});
  }

  // ============ Startup Overview ============
  async getMyStartupOverview(): Promise<StartupOverviewData | null> {
    return this.request<StartupOverviewData | null>('/startup-overview/me', {method: 'GET'});
  }

  async saveMyStartupOverview(data: StartupOverviewData): Promise<StartupOverviewData> {
    return this.request<StartupOverviewData>('/startup-overview/me', {
      method: 'POST',
      body: JSON.stringify(stripReadOnly(data as any)),
    });
  }

  // ============ Vision & Future Plan ============
  async getMyVisionFuturePlan(): Promise<VisionFuturePlanData | null> {
    return this.request<VisionFuturePlanData | null>('/vision-future-plan/me', {method: 'GET'});
  }

  async saveMyVisionFuturePlan(data: VisionFuturePlanData): Promise<VisionFuturePlanData> {
    return this.request<VisionFuturePlanData>('/vision-future-plan/me', {
      method: 'POST',
      body: JSON.stringify(stripReadOnly(data as any)),
    });
  }

  // ============ Website Links ============
  async getMyWebsiteLinks(): Promise<WebsiteLinksData | null> {
    return this.request<WebsiteLinksData | null>('/website-links/me', {method: 'GET'});
  }

  async saveMyWebsiteLinks(data: WebsiteLinksData): Promise<WebsiteLinksData> {
    return this.request<WebsiteLinksData>('/website-links/me', {
      method: 'POST',
      body: JSON.stringify(stripReadOnly(data as any)),
    });
  }

  // ============ Builder Profile ============
  async getMyBuilderProfile(): Promise<BuilderProfileData | null> {
    try {
      return await this.request<BuilderProfileData | null>('/builder-profile/me', {method: 'GET'});
    } catch {
      return null;
    }
  }

  async saveMyBuilderProfile(data: BuilderProfileData): Promise<BuilderProfileData> {
    return this.request<BuilderProfileData>('/builder-profile/me', {
      method: 'POST',
      body: JSON.stringify(stripReadOnly(data as any)),
    });
  }

  async patchMyBuilderProfile(data: Partial<BuilderProfileData>): Promise<BuilderProfileData> {
    return this.request<BuilderProfileData>('/builder-profile/me', {
      method: 'PATCH',
      body: JSON.stringify(stripReadOnly(data as any)),
    });
  }

  // ============ Joiner Profile ============
  async getMyJoinerProfile(): Promise<JoinerProfileData | null> {
    try {
      return await this.request<JoinerProfileData | null>('/joiner-profile/me', {method: 'GET'});
    } catch {
      return null;
    }
  }

  async saveMyJoinerProfile(data: JoinerProfileData): Promise<JoinerProfileData> {
    const clean = stripReadOnly(data as any);
    // Skills from GET response may include extra fields (id, joinerProfileId) — keep only API-accepted fields
    if (clean.skills) {
      clean.skills = clean.skills.map((s: any) => ({
        skillId: s.skillId,
        proficiencyLevel: s.proficiencyLevel,
      }));
    }
    return this.request<JoinerProfileData>('/joiner-profile/me', {
      method: 'POST',
      body: JSON.stringify(clean),
    });
  }

  async patchMyJoinerProfile(data: Partial<JoinerProfileData>): Promise<JoinerProfileData> {
    const clean = stripReadOnly(data as any);
    if (clean.skills) {
      clean.skills = clean.skills.map((s: any) => ({
        skillId: s.skillId,
        proficiencyLevel: s.proficiencyLevel,
      }));
    }
    return this.request<JoinerProfileData>('/joiner-profile/me', {
      method: 'PATCH',
      body: JSON.stringify(clean),
    });
  }

  // ============ Investor Profile ============
  async getMyInvestorProfile(): Promise<InvestorProfileData | null> {
    return this.request<InvestorProfileData | null>('/investor-profile/me', {method: 'GET'});
  }

  async saveMyInvestorProfile(data: InvestorProfileData): Promise<InvestorProfileData> {
    return this.request<InvestorProfileData>('/investor-profile/me', {
      method: 'POST',
      body: JSON.stringify(stripReadOnly(data as any)),
    });
  }

  async patchMyInvestorProfile(data: Partial<InvestorProfileData>): Promise<InvestorProfileData> {
    return this.request<InvestorProfileData>('/investor-profile/me', {
      method: 'PATCH',
      body: JSON.stringify(stripReadOnly(data as any)),
    });
  }

  // ============ Chat ============

  async getConversations(): Promise<ConversationItem[]> {
    return this.request<ConversationItem[]>('/conversations', {method: 'GET'});
  }

  async getMessages(conversationId: number, offset = 0, limit = 50): Promise<MessageItem[]> {
    return this.request<MessageItem[]>(
      `/conversations/${conversationId}/messages?offset=${offset}&limit=${limit}`,
      {method: 'GET'},
    );
  }

  async markRead(conversationId: number): Promise<void> {
    return this.request<void>(`/conversations/${conversationId}/read`, {method: 'PATCH'});
  }
}

export default new ApiService();

