import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_BASE_URL } from '../api-config.generated';

export type ModuleInputType = 'TEXT'|'TEXTAREA'|'SINGLE_SELECT'|'MULTI_SELECT'|'NUMBER'|'RANGE'|'BOOLEAN';
export type ModuleValueType = 'STRING'|'STRING_ARRAY'|'NUMBER'|'BOOLEAN'|'NUMBER_RANGE';
export type MatchStrategy = 'NONE'|'EXACT_MATCH'|'SET_OVERLAP'|'BOOLEAN_EQUAL'|'NUMERIC_MIN'|'RANGE_OVERLAP';

export interface ModuleRecord {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  providerQuestion: string;
  inputType: ModuleInputType;
  valueType: ModuleValueType;
  options?: unknown;
  defaultMatchStrategy: MatchStrategy;
  version: number;
  isActive: boolean;
}

export interface RoleSchemaRecord {
  id: string;
  roleName: string;
  description?: string | null;
  isActive: boolean;
  profileTemplate: unknown;
  assignedRoleLinks?: Array<{ targetRoleId: string; targetRole?: RoleSchemaRecord }>;
  roleModules?: Array<RoleModuleRecord>;
  targetedRequirements?: Array<{moduleId:string;roleSchema:{id:string;roleName:string}}>;
}

export interface RoleModuleRecord {
  id: string;
  roleSchemaId: string;
  moduleId: string;
  direction: 'REQUIRE'|'PROVIDE';
  requirementQuestion?: string | null;
  targetRoleId?: string | null;
  matchStrategy?: MatchStrategy | null;
  weight?: number | null;
  providerKey?: string | null;
  module?: ModuleRecord;
}

@Injectable({ providedIn: 'root' })
export class AdminConfigurationService {
  private http = inject(HttpClient);
  private readonly baseUrl = API_BASE_URL;

  listModules(includeInactive = false) {
    return this.http.get<ModuleRecord[]>(`${this.baseUrl}/admin/modules${includeInactive ? '?includeInactive=true' : ''}`);
  }
  getModule(id: string) { return this.http.get<ModuleRecord>(`${this.baseUrl}/admin/modules/${id}`); }
  createModule(payload: Partial<ModuleRecord>) { return this.http.post<ModuleRecord>(`${this.baseUrl}/admin/modules`, payload); }
  updateModule(id: string, payload: Partial<ModuleRecord>) { return this.http.patch<ModuleRecord>(`${this.baseUrl}/admin/modules/${id}`, payload); }
  deactivateModule(id: string) { return this.http.delete<ModuleRecord>(`${this.baseUrl}/admin/modules/${id}`); }

  listRoles(includeInactive = false) {
    return this.http.get<RoleSchemaRecord[]>(`${this.baseUrl}/admin/roles${includeInactive ? '?includeInactive=true' : ''}`);
  }
  getRole(id: string) { return this.http.get<RoleSchemaRecord>(`${this.baseUrl}/admin/roles/${id}`); }
  createRole(payload: Partial<RoleSchemaRecord>) { return this.http.post<RoleSchemaRecord>(`${this.baseUrl}/admin/roles`, payload); }
  updateRole(id: string, payload: Partial<RoleSchemaRecord>) { return this.http.patch<RoleSchemaRecord>(`${this.baseUrl}/admin/roles/${id}`, payload); }
  deleteRole(id: string) { return this.http.delete(`${this.baseUrl}/admin/roles/${id}`); }

  replaceAssignedRoles(id: string, targetRoleIds: string[]) {
    return this.http.put<RoleSchemaRecord>(`${this.baseUrl}/admin/roles/${id}/assigned-roles`, { targetRoleIds });
  }
  addRequirement(sourceRoleId: string, payload: {
    moduleId: string;
    targetRoleId: string;
    requirementQuestion: string;
    matchStrategy?: MatchStrategy | null;
    weight?: number;
  }) {
    return this.http.post<RoleModuleRecord>(`${this.baseUrl}/admin/roles/${sourceRoleId}/requirements`, payload);
  }
  updateRoleModule(id: string, payload: Partial<Pick<RoleModuleRecord, 'requirementQuestion'|'matchStrategy'|'weight'>>) {
    return this.http.patch<RoleModuleRecord>(`${this.baseUrl}/admin/roles/role-modules/${id}`, payload);
  }
  deleteRoleModule(id: string) { return this.http.delete(`${this.baseUrl}/admin/roles/role-modules/${id}`); }
  getPropagationPreview(id: string) { return this.http.get<{roleId:string;assignedTargets:{targetRoleId:string;targetRoleName:string;provideModules:string[]}[]}>(`${this.baseUrl}/admin/roles/${id}/propagation-preview`); }
  getOnboardingSchema(id: string) { return this.http.get<RoleSchemaRecord>(`${this.baseUrl}/roles/${id}/onboarding-schema`); }
}
