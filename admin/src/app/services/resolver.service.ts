import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, throwError } from 'rxjs';
import { API_BASE_URL } from '../api-config.generated';
export interface FeatureSettings {
  investorMode: boolean;
  chatEnabled: boolean;
  newCategoryVisibility: boolean;
  geographyUnlock: {
    enabled: boolean;
    countries: string[];
  };
}

@Injectable({ providedIn: 'root' })
export class ResolverService {
  readonly apiURL = API_BASE_URL;
  constructor(private http: HttpClient) { }

  // =========================
  // AUTH
  // =========================
  login(payload: { email: string; password: string }): Observable<any> {
    return this.http.post(`${this.apiURL}/auth/login`, payload);
  }

  refresh(): Observable<{accessToken:string}> {
    return this.http.post<{accessToken:string}>(`${this.apiURL}/auth/refresh`, {}, {withCredentials:true});
  }

  getMe(): Observable<any> {
    return this.http.get(`${this.apiURL}/users/me`);
  }

  // =========================
  // ADMIN USERS
  // =========================
  getAdminUsers(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiURL}/admin/admin-users`);
  }

  getUsers(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiURL}/admin/users`);
  }

  toggleNormalUserActive(id: number): Observable<any> {
    return this.http.patch<any>(`${this.apiURL}/admin/users/${id}/toggle-active`, {});
  }

  toggleNormalUserVerified(id: number): Observable<any> {
    return this.http.patch<any>(`${this.apiURL}/admin/users/${id}/toggle-verified`, {});
  }

  updateNormalUser(id: number, payload: {fullName?: string; status?: string}): Observable<any> {
    return this.http.patch<any>(`${this.apiURL}/admin/users/${id}`, payload);
  }

  deleteNormalUser(id: number): Observable<any> {
    return this.http.delete<any>(`${this.apiURL}/admin/users/${id}`);
  }

  createNormalUser(payload: {fullName?: string; email: string; role?: string}): Observable<any> {
    return this.http.post<any>(`${this.apiURL}/admin/users`, payload);
  }

  toggleUserActive(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/admin-users/${id}/toggle-active`, {});
  }

  toggleUserVerified(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/admin-users/${id}/toggle-verified`, {});
  }

  createAdminUser(payload: {
    fullName: string;
    email: string;
    password: string;
    roleId: number;
  }): Observable<any> {
    return this.http.post(`${this.apiURL}/admin/admin-users`, payload);
  }

  updateAdminUser(id: number, payload: any): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/admin-users/${id}`, payload);
  }

  deactivateAdminUser(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/admin-users/${id}/toggle-active`, {});
  }

  deleteAdminUser(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiURL}/admin/admin-users/${id}`);
  }

  // =========================
  // admin ROLES
  // =========================
  getRoles(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiURL}/admin/admin-roles`);
  }

  createRole(payload: {
    name: string;
    isAppRole: boolean;
    isAdminRole: boolean;
  }): Observable<any> {
    return this.http.post(`${this.apiURL}/admin/admin-roles`, payload);
  }

  updateRole(id: number, payload: any): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/admin-roles/${id}`, payload);
  }

  deactivateRole(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/admin-roles/${id}/deactivate`, {});
  }

  deleteRole(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiURL}/admin/admin-roles/${id}`);
  }

  // ======================== 
  // User ROLES
  // ========================

  getUserRoles() {
    return this.http.get<any[]>(`${this.apiURL}/roles`); 
  }

  createUserRole(payload: { name: string; roleType: string }) {
    return this.http.post(`${this.apiURL}/admin/roles`, payload);
  }

  updateUserRole(id: number, payload: any) {
    return this.http.patch(`${this.apiURL}/admin/roles/${id}`, payload);
  }

  deactivateUserRole(id: number) {
    return this.http.patch(`${this.apiURL}/admin/roles/${id}/deactivate`, {});
  }

  deleteUserRole(id: number) {
    return this.http.delete(`${this.apiURL}/admin/roles/${id}`);
  }
  // =========================
  // CATEGORY
  // =========================
  getCategories(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiURL}/categories`);
  }

  createCategory(payload: any): Observable<any> {
    return this.http.post(`${this.apiURL}/admin/categories`, payload);
  }

  updateCategory(id: number, payload: any): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/categories/${id}`, payload);
  }

  deactivateCategory(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/categories/${id}/deactivate`, {});
  }

  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiURL}/admin/categories/${id}`);
  }

  // =========================
  // SKILLS
  // =========================
  getSkills(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiURL}/skills`);
  }

  createSkill(payload: { name: string; weight: number }): Observable<any> {
    return this.http.post(`${this.apiURL}/admin/skills`, payload);
  }

  updateSkill(id: number, payload: any): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/skills/${id}`, payload);
  }

  deactivateSkill(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/skills/${id}/deactivate`, {});
  }

  toggleSkillActive(id: number): Observable<any> {
    return this.http.patch<any>(`${this.apiURL}/admin/skills/${id}/toggle-active`, {});
  }

  deleteSkill(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiURL}/admin/skills/${id}`);
  }

  // =========================
  // STAGES
  // =========================
  getStages(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiURL}/stages`);
  }

  createStage(payload: { name: string; orderIndex: number }): Observable<any> {
    return this.http.post(`${this.apiURL}/admin/stages`, payload);
  }

  updateStage(id: number, payload: any): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/stages/${id}`, payload);
  }

  deactivateStage(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/stages/${id}/deactivate`, {});
  }

  toggleStageActive(id: number): Observable<any> {
    return this.http.patch<any>(`${this.apiURL}/admin/stages/${id}/toggle-active`, {});
  }

  deleteStage(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiURL}/admin/stages/${id}`);
  }

  // =========================
  // MATCHING RULES
  // =========================
  getMatchingRules(): Observable<any> {
    return this.http.get<any>(`${this.apiURL}/admin/matching-rules`);
  }

  saveMatchingRules(payload: any): Observable<any> {
    return this.http.patch(`${this.apiURL}/admin/matching-rules`, payload);
  }

  resetRules() {
    return this.http.post(`${this.apiURL}/admin/matching-rules/reset`, {});
  }

  getSettings() {
    return this.http.get<FeatureSettings>(this.apiURL+'/admin/settings')
      .pipe(catchError(err => throwError(() => err)));
  }

  saveSettings(payload: FeatureSettings) {
    return this.http.patch(this.apiURL+'/admin/settings', payload)
      .pipe(catchError(err => throwError(() => err)));
  }

  resetSettings() {
    return this.http.post(`${this.apiURL}/admin/settings/reset`, {})
      .pipe(catchError(err => throwError(() => err)));
  }

  getFeatures(): Observable<any> {
    return this.http.get<any>(`${this.apiURL}/features`);
  }
  // =========================
  // FEATURE TOGGLES
  // =========================
  getFeatureToggles(): Observable<any> {
    return this.http.get<any>(`${this.apiURL}/admin/feature-toggles`);
  }

  saveFeatureToggles(payload: {
    featureId: number;
    isEnabled: boolean;
    scope?: string;
    roleId?: number;
    geographyId?: number;
  }[]): Observable<any> {
    return this.http.patch(`${this.apiURL}/admin/feature-toggles`, payload);
  }

  resetFeatureToggles(): Observable<any> {
    return this.http.post(`${this.apiURL}/admin/feature-toggles/reset`, {});
  }

  // =========================
  // PACKAGES
  // =========================
  getPackages(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiURL}/admin/packages`);
  }

  createPackage(payload: any): Observable<any> {
    return this.http.post(`${this.apiURL}/admin/packages`, payload);
  }

  updatePackage(id: number, payload: any): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/packages/${id}`, payload);
  }

  deactivatePackage(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/packages/${id}/deactivate`, {});
  }

  deletePackage(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiURL}/admin/packages/${id}`);
  }

  // =========================
  // DISCOUNTS
  // =========================
  getDiscounts(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiURL}/admin/discounts`);
  }

  createDiscount(payload: any): Observable<any> {
    return this.http.post(`${this.apiURL}/admin/discounts`, payload);
  }

  updateDiscount(id: number, payload: any): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/discounts/${id}`, payload);
  }

  deactivateDiscount(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/discounts/${id}/deactivate`, {});
  }

  deleteDiscount(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiURL}/admin/discounts/${id}`);
  }

  // =========================
  // SUBSCRIPTIONS (IMPORTANT)
  // =========================
  getSubscriptions(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiURL}/admin/subscriptions`);
  }

  getEligibleUsers(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiURL}/admin/subscriptions/eligible-users`);
  }

  createSubscription(payload: {
    userId: number;
    planId: number;
    expiresAt: string;
  }): Observable<any> {
    return this.http.post(`${this.apiURL}/admin/subscriptions`, payload);
  }

  updateSubscription(id: number, payload: {
    planId?: number;
    expiresAt?: string;
  }): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/subscriptions/${id}`, payload);
  }

  cancelSubscription(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/subscriptions/${id}/cancel`, {});
  }

  deleteSubscription(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiURL}/admin/subscriptions/${id}`);
  }

  // =========================
  // CMS – FAQ
  // =========================
  getFaqs(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiURL}/admin/faqs`);
  }

  createFaq(payload: { question: string; answer: string; richContent?: unknown; displayOrder?: number }): Observable<any> {
    return this.http.post(`${this.apiURL}/admin/faqs`, payload);
  }

  updateFaq(id: number, payload: { question?: string; answer?: string; richContent?: unknown; displayOrder?: number }): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/faqs/${id}`, payload);
  }

  deleteFaq(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiURL}/admin/faqs/${id}`);
  }

  // =========================
  // CMS – TERMS / PRIVACY
  // =========================
  getCmsPage(slug: 'terms' | 'privacy' | 'auth-notice'): Observable<any> {
    return this.http.get(`${this.apiURL}/admin/cms/pages/${slug}`);
  }

  updateCmsPage(slug: string, payload: {
    title?: string;
    content?: string;
    richContent?: unknown;
    contentType?: string;
  }): Observable<void> {
    return this.http.patch<void>(`${this.apiURL}/admin/cms/pages/${slug}`, payload);
  }

  getPages(status: string = '1') {
    return this.http.get<any[]>(
      `${this.apiURL}/pages`,
      { params: { status } }
    );
  }


}


