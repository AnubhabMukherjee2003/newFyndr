import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { inputLabels, strategyLabels, strategyHelp, strategiesFor } from '../module-presentation';
import { QuestionPreviewComponent } from '../question-preview.component';
import { AdminConfigurationService, ModuleRecord, MatchStrategy, RoleModuleRecord, RoleSchemaRecord } from '../../../../services/admin-configuration.service';

@Component({
  selector: 'app-role-schema-master',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, QuestionPreviewComponent],
  templateUrl: './role-schema-master.component.html',
})
export class RoleSchemaMasterComponent implements OnInit {
  private service = inject(AdminConfigurationService);

  roles = signal<RoleSchemaRecord[]>([]);
  modules = signal<ModuleRecord[]>([]);
  selected = signal<RoleSchemaRecord | null>(null);
  step = signal<1 | 2 | 3>(1);
  loading = signal(false);
  saving = signal(false);
  editorOpen = signal(false);
  error = signal<string | null>(null);
  profileTemplateText = '{}';
  selectedTargetIds: string[] = [];
  propagationPreview = signal<{roleId:string;assignedTargets:{targetRoleId:string;targetRoleName:string;provideModules:string[]}[]} | null>(null);
  onboardingPreview = signal<RoleSchemaRecord | null>(null);

  roleDraft: Partial<RoleSchemaRecord> = { roleName: '', description: '', isActive: true, profileTemplate: {} };
  requirementDraft = { moduleId: '', targetRoleId: '', requirementQuestion: '', matchStrategy: null as MatchStrategy | null, weight: 1 };

  ngOnInit() { this.load(); }

  load() {
    this.loading.set(true);
    this.service.listRoles(true).subscribe({
      next: (roles) => this.roles.set(roles),
      error: (error) => { this.loading.set(false); this.error.set(error.error?.error || 'Unable to load roles'); },
      complete: () => this.loading.set(false),
    });
    this.service.listModules(false).subscribe({ next: (modules) => this.modules.set(modules), error: (error) => this.error.set(error.error?.error || 'Unable to load modules') });
  }

  newRole() {
    this.resetRequirement();
    this.editorOpen.set(true);
    this.selected.set(null);
    this.step.set(1);
    this.roleDraft = { roleName: '', description: '', isActive: true, profileTemplate: {} };
    this.profileTemplateText = '{}';
    this.selectedTargetIds = [];
    this.propagationPreview.set(null);

    this.onboardingPreview.set(null);
  }

  selectRole(role: RoleSchemaRecord, section: 1 | 2 | 3 = 1) {
    this.resetRequirement();
    this.error.set(null);
    this.editorOpen.set(true);
    this.service.getRole(role.id).subscribe({
      next: (detail) => {
        this.selected.set(detail);
        this.roleDraft = { roleName: detail.roleName, description: detail.description, isActive: detail.isActive, profileTemplate: detail.profileTemplate };
        this.profileTemplateText = JSON.stringify(detail.profileTemplate ?? {}, null, 2);
        this.selectedTargetIds = (detail.assignedRoleLinks ?? []).map((link) => link.targetRoleId);
        this.step.set(section);
        this.propagationPreview.set(null);

        this.onboardingPreview.set(null);
      },
      error: (error) => this.error.set(error.error?.error || 'Unable to load role'),
    });
  }

  closeEditor() {
    this.resetRequirement();
    this.editorOpen.set(false);
    this.selected.set(null);
    this.error.set(null);
  }

  saveBasic(): void {
    this.error.set(null);
    if (!this.roleDraft.roleName?.trim()) { this.error.set('Role name is required'); return; }
    let profileTemplate: unknown = {};
    try { profileTemplate = this.profileTemplateText.trim() ? JSON.parse(this.profileTemplateText) : {}; }
    catch { this.error.set('profileTemplate must be valid JSON'); return; }

    const payload = { roleName: this.roleDraft.roleName.trim(), description: this.roleDraft.description ?? null, isActive: this.roleDraft.isActive ?? true, profileTemplate };
    const selected = this.selected();
    const operation = selected ? this.service.updateRole(selected.id, payload) : this.service.createRole(payload);
    operation.subscribe({
      next: (role) => { this.load(); this.selected.set(role); this.roleDraft = { roleName: role.roleName, description: role.description, isActive: role.isActive, profileTemplate: role.profileTemplate }; },
      error: (error) => this.error.set(error.error?.error || 'Unable to save role'),
    });
  }

  toggleTarget(id: string) {
    this.selectedTargetIds = this.selectedTargetIds.includes(id)
      ? this.selectedTargetIds.filter((targetId) => targetId !== id)
      : [...this.selectedTargetIds, id];
  }

  saveAssignedRoles() {
    const role = this.selected();
    if (!role) { this.error.set('Save basic details first'); return; }
    this.service.replaceAssignedRoles(role.id, this.selectedTargetIds).subscribe({
      next: (detail) => { this.selected.set(detail); this.resetRequirement(); this.step.set(3); },
      error: (error) => this.error.set(error.error?.error || 'Unable to save assigned roles'),
    });
  }


  readonly strategyLabels = strategyLabels;
  readonly strategyHelp = strategyHelp;
  readonly inputLabels = inputLabels;
  editingRequirement = signal<RoleModuleRecord | null>(null);
  get draftModule() { return this.modules().find(module => module.id === this.requirementDraft.moduleId) ?? this.editingRequirement()?.module; }
  get strategyChoices() { return this.draftModule ? strategiesFor(this.draftModule.valueType) : []; }
  get eligibleTargets() { return this.roles().filter(role => this.selectedTargetIds.includes(role.id)); }
  roleName(id: string | null | undefined) { return this.roles().find(role => role.id === id)?.roleName ?? 'Role unavailable'; }
  moduleName(key: string) { return this.modules().find(module => module.key === key)?.name ?? key; }
  providerConsumers(role: RoleSchemaRecord, row: RoleModuleRecord) {
    return [...new Set((role.targetedRequirements ?? []).filter(required => required.moduleId === row.moduleId).map(required => required.roleSchema.roleName))].join(', ');
  }
  resetRequirement() {
    this.requirementDraft = { moduleId: '', targetRoleId: '', requirementQuestion: '', matchStrategy: null, weight: 1 };
    this.editingRequirement.set(null);
  }
  changeModule(id: string) {
    this.requirementDraft.moduleId = id;
    this.requirementDraft.matchStrategy = null;
  }
  editRequirement(row: RoleModuleRecord) {
    this.editingRequirement.set(row);
    this.requirementDraft = { moduleId: row.moduleId, targetRoleId: row.targetRoleId ?? '', requirementQuestion: row.requirementQuestion ?? '', matchStrategy: row.matchStrategy ?? null, weight: row.weight ?? 1 };
  }
  addRequirement() {
    const role = this.selected();
    if (!role) return;
    this.error.set(null);
    const draft = this.requirementDraft;
    if (!draft.moduleId || !draft.targetRoleId || !draft.requirementQuestion.trim()) {
      this.error.set('Choose a target role, a module and enter the question.');
      return;
    }
    if (draft.weight == null || !Number.isFinite(draft.weight) || draft.weight < 0) {
      this.error.set('Weight must be a nonnegative number.');
      return;
    }
    const editing = this.editingRequirement();
    if (!editing && this.requireRows(role).some(row => row.moduleId === draft.moduleId && row.targetRoleId === draft.targetRoleId)) {
      this.error.set('This module already exists for the selected target role.');
      return;
    }
    const settings = { requirementQuestion: draft.requirementQuestion.trim(), matchStrategy: draft.matchStrategy, weight: draft.weight };
    const request = editing ? this.service.updateRoleModule(editing.id, settings) : this.service.addRequirement(role.id, { ...settings, moduleId: draft.moduleId, targetRoleId: draft.targetRoleId });
    this.saving.set(true);
    request.subscribe({
      next: () => { this.resetRequirement(); this.selectRole(role, 3); },
      error: error => { this.saving.set(false); this.error.set(error.error?.error || 'Unable to save matching question'); },
      complete: () => this.saving.set(false),
    });
  }
  deleteRequirement(row: RoleModuleRecord) {
    const role = this.selected();
    if (!role || !confirm('Remove this matching question? Provider questions will be recalculated for affected roles.')) return;
    this.saving.set(true);
    this.service.deleteRoleModule(row.id).subscribe({
      next: () => this.selectRole(role, 3),
      error: error => { this.saving.set(false); this.error.set(error.error?.error || 'Unable to delete requirement'); },
      complete: () => this.saving.set(false),
    });
  }
  previewPropagation() {
    const role = this.selected();
    if (!role) return;
    this.service.getPropagationPreview(role.id).subscribe({
      next: preview => this.propagationPreview.set(preview),
      error: error => this.error.set(error.error?.error || 'Unable to load assigned target summary'),
    });
  }

  previewOnboarding() {
    const role = this.selected();
    if (!role) return;
    this.service.getOnboardingSchema(role.id).subscribe({
      next: (preview) => this.onboardingPreview.set(preview),
      error: (error) => this.error.set(error.error?.error || 'Unable to load onboarding schema'),
    });
  }

  deleteRole(role: RoleSchemaRecord) {
    if (!confirm(`Delete role "${role.roleName}"?`)) return;
    this.service.deleteRole(role.id).subscribe({ next: () => { this.closeEditor(); this.load(); }, error: (error) => this.error.set(error.error?.error || 'Unable to delete role') });
  }

  requireRows(role: RoleSchemaRecord): RoleModuleRecord[] {
    return (role.roleModules ?? []).filter((row) => row.direction === 'REQUIRE');
  }

  provideRows(role: RoleSchemaRecord): RoleModuleRecord[] {
    return (role.roleModules ?? []).filter((row) => row.direction === 'PROVIDE');
  }

}
