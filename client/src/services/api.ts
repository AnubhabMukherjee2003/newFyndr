import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = 'https://fyndr.mahakarshan.com';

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
  id: number;
  email: string;
  fullName: string;
  role?: 'builder' | 'joiner' | 'investor';
  bio?: string;
  isActive?: boolean;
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
  pitchDeckKey?: string;
  pitchDeckName?: string;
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
  pitchDeckKey?: string;
  pitchDeckName?: string;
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

export interface MatchItem {
  matchId: number;
  matchedAt?: number | string;
  status?: string;
  user: FeedUser;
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

class ApiService {
  private token: string | null = null;

  get baseUrl(): string {
    return API_BASE_URL;
  }

  // ============ Storage Methods ============
  async saveToken(token: string): Promise<void> {
    await AsyncStorage.setItem(TOKEN_KEY, token);
    this.token = token;
  }

  async getToken(): Promise<string | null> {
    if (this.token) return this.token;
    this.token = await AsyncStorage.getItem(TOKEN_KEY);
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
    this.token = null;
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY, TRUST_BOARD_KEY]);
  }

  async isAuthenticated(): Promise<boolean> {
    const token = await this.getToken();
    return !!token;
  }

  // ============ HTTP Methods ============
  async request<T>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<T> {
    const token = await this.getToken();
    const headers: Record<string, string> = {
      ...(options.body ? {'Content-Type': 'application/json'} : {}),
      ...(options.headers as Record<string, string>),
    };

    if (token && !headers.Authorization && !endpoint.includes('/auth/')) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const url = `${API_BASE_URL}${endpoint}`;
    console.log('📡 API Request:', {
      method: options.method || 'GET',
      url,
      hasToken: !!token,
    });

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      console.log('📡 API Response:', {
        url,
        status: response.status,
        statusText: response.statusText,
        ok: response.ok,
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({
          message: response.statusText,
        }));
        // API returns errors as { error: { message } } or { message }
        const msg =
          errorBody?.details?.[0]?.message ||
          errorBody?.error?.message ||
          (typeof errorBody?.error === 'string' && errorBody.error) ||
          errorBody?.message ||
          `Something went wrong (${response.status})`;
        throw new Error(msg);
      }

      // Handle 204 No Content
      if (response.status === 204) {
        return {} as T;
      }

      const body = await response.text();
      return body ? JSON.parse(body) : ({} as T);
    } catch (error) {
      console.error('❌ API Request Failed:', error);
      throw error;
    }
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

  async signup(name: string, email: string, password: string): Promise<boolean> {
    const response = await this.request<HostedAuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({name, email, password}),
    });
    return this.storeHostedSession(response);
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
  async refreshUser(): Promise<User> {
    const user = await this.getCurrentUser();
    await this.saveUser(user);
    if (user.trustBoard) {
      await this.saveTrustBoard(user.trustBoard);
    }
    return user;
  }

  // ============ User APIs ============

  /** Normalize backend field names to frontend names (userRole → role) */
  private normalizeUser(raw: any): User {
    return {
      ...raw,
      fullName: raw.fullName ?? raw.name,
      role: raw.userRole ?? raw.role,
    };
  }

  /** Strip read-only frontend fields before sending PATCH to backend */
  private toUserPatch(data: Partial<User>): Record<string, any> {
    const { id, email, isActive, profilePhotoKey, profilePhotoName, profilePhotoUrl, trustBoard, ...rest } = data as any;
    return rest;
  }

  async getCurrentUser(token?: string): Promise<User> {
    const response = await this.request<any>('/api/users/me', {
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

  // ============ Feed ============
  async getFeed(filters?: {minExpYr?: number}): Promise<FeedUser[]> {
    const params = new URLSearchParams();
    if (filters?.minExpYr !== undefined) params.set('minExpYr', String(filters.minExpYr));
    const qs = params.toString();
    const raw = await this.request<any[]>(`/users/feed${qs ? `?${qs}` : ''}`, {method: 'GET'});
    return raw.map(u => ({ ...u, role: u.userRole ?? u.role }));
  }

  // ============ Swipe / Likes ============
  async swipeRight(likedId: number): Promise<{liked: boolean; matched: boolean; match?: any}> {
    return this.request<{liked: boolean; matched: boolean; match?: any}>('/likes', {
      method: 'POST',
      body: JSON.stringify({likedId}),
    });
  }

  async getMyLikesCount(): Promise<number> {
    const res = await this.request<{count: number}>('/likes/me', {method: 'GET'});
    return res.count ?? 0;
  }

  // ============ Matches ============
  async getMyMatches(): Promise<MatchItem[]> {
    const raw = await this.request<any[]>('/matches/me', {method: 'GET'});
    return raw.map(m => ({
      ...m,
      user: m.user ? { ...m.user, role: m.user.userRole ?? m.user.role } : m.user,
    }));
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

