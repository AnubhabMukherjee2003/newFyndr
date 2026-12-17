import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminConfigurationService, ModuleRecord, RoleModuleRecord, RoleSchemaRecord } from '../../../../services/admin-configuration.service';

@Component({
  selector: 'app-role-schema-master',
  standalone: true,
  imports: [CommonModule, FormsModule],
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
  propagationPreview = signal<unknown | null>(null);
  previewConfirmed = signal(false);
  onboardingPreview = signal<unknown | null>(null);

  roleDraft: Partial<RoleSchemaRecord> = { roleName: '', description: '', isActive: true, profileTemplate: {} };
  requirementDraft = { moduleId: '', targetRoleId: '', requirementQuestion: '', matchStrategy: null as any, weight: 1 };

  ngOnInit() { this.load(); }

  load() {
    this.loading.set(true);
    this.service.listRoles(true).subscribe({
      next: (roles) => this.roles.set(roles),
      error: (error) => this.error.set(error.error?.error || 'Unable to load roles'),
      complete: () => this.loading.set(false),
    });
    this.service.listModules(false).subscribe({ next: (modules) => this.modules.set(modules), error: (error) => this.error.set(error.error?.error || 'Unable to load modules') });
  }

  newRole() {
    this.editorOpen.set(true);
    this.selected.set(null);
    this.step.set(1);
    this.roleDraft = { roleName: '', description: '', isActive: true, profileTemplate: {} };
    this.profileTemplateText = '{}';
    this.selectedTargetIds = [];
    this.propagationPreview.set(null);
    this.previewConfirmed.set(false);
    this.onboardingPreview.set(null);
  }

  selectRole(role: RoleSchemaRecord) {
    this.editorOpen.set(true);
    this.service.getRole(role.id).subscribe({
      next: (detail) => {
        this.selected.set(detail);
        this.roleDraft = { roleName: detail.roleName, description: detail.description, isActive: detail.isActive, profileTemplate: detail.profileTemplate };
        this.profileTemplateText = JSON.stringify(detail.profileTemplate ?? {}, null, 2);
        this.selectedTargetIds = (detail.assignedRoleLinks ?? []).map((link) => link.targetRoleId);
        this.step.set(1);
        this.propagationPreview.set(null);
        this.previewConfirmed.set(false);
        this.onboardingPreview.set(null);
      },
      error: (error) => this.error.set(error.error?.error || 'Unable to load role'),
    });
  }

  closeEditor() {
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
      next: (detail) => { this.selected.set(detail); this.step.set(3); this.previewConfirmed.set(false); },
      error: (error) => this.error.set(error.error?.error || 'Unable to save assigned roles'),
    });
  }

  addRequirement() {
    const role = this.selected();
    if (!role) return;
    if (!this.requirementDraft.moduleId || !this.requirementDraft.targetRoleId || !this.requirementDraft.requirementQuestion.trim()) {
      this.error.set('Module, target role, and requirement question are required');
      return;
    }
    if (this.requireRows(role).some(row => row.moduleId === this.requirementDraft.moduleId && row.targetRoleId === this.requirementDraft.targetRoleId)) {
      this.error.set('This module is already required from the selected target role');
      return;
    }
    this.saving.set(true);
    this.service.addRequirement(role.id, {
      moduleId: this.requirementDraft.moduleId,
      targetRoleId: this.requirementDraft.targetRoleId,
      requirementQuestion: this.requirementDraft.requirementQuestion,
      matchStrategy: this.requirementDraft.matchStrategy,
      weight: this.requirementDraft.weight,
    }).subscribe({
      next: () => {
        this.requirementDraft = { moduleId: '', targetRoleId: '', requirementQuestion: '', matchStrategy: null, weight: 1 };
        this.previewConfirmed.set(false);
        this.selectRole(role);
      },
      error: (error) => { this.saving.set(false); this.error.set(error.error?.error || 'Unable to save requirement'); },
      complete: () => this.saving.set(false),
    });
  }

  deleteRequirement(row: RoleModuleRecord) {
    const role = this.selected();
    if (!role) return;
    this.service.getPropagationPreview(role.id).subscribe({
      next: (preview) => {
        this.propagationPreview.set(preview);
        if (!confirm('This read-only summary shows currently assigned targets; it is not a predicted diff. Remove this requirement and let the backend recalculate provider mappings?')) return;
        this.saving.set(true);
        this.service.deleteRoleModule(row.id).subscribe({
          next: () => { this.previewConfirmed.set(false); this.selectRole(role); },
          error: (error) => { this.saving.set(false); this.error.set(error.error?.error || 'Unable to delete requirement'); },
          complete: () => this.saving.set(false),
        });
      },
      error: (error) => this.error.set(error.error?.error || 'Unable to load propagation summary'),
    });
  }

  previewPropagation() {
    const role = this.selected();
    if (!role) return;
    this.service.getPropagationPreview(role.id).subscribe({
      next: (preview) => { this.propagationPreview.set(preview); this.previewConfirmed.set(false); },
      error: (error) => this.error.set(error.error?.error || 'Unable to load propagation preview'),
    });
  }

  confirmAndAddRequirement() {
    if (!this.propagationPreview()) {
      const role = this.selected();
      if (!role) return;
      this.error.set(null);
      this.service.getPropagationPreview(role.id).subscribe({
        next: (preview) => {
          this.propagationPreview.set(preview);
          this.previewConfirmed.set(false);
        },
        error: (error) => this.error.set(error.error?.error || error.error?.message || 'Unable to load the assigned-target summary. You can still submit without a preview.'),
      });
      return;
    }
    if (!confirm('This read-only summary shows currently assigned targets; it is not a predicted diff. Add this requirement and let the backend recalculate provider mappings?')) return;
    this.previewConfirmed.set(true);
    this.addRequirement();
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

  providedGroups(role: RoleSchemaRecord): Array<{ role: RoleSchemaRecord | undefined; rows: RoleModuleRecord[] }> {
    const groups = new Map<string, RoleModuleRecord[]>();
    for (const row of this.provideRows(role)) {
      const targetRoleId = row.targetRoleId ?? 'unassigned';
      groups.set(targetRoleId, [...(groups.get(targetRoleId) ?? []), row]);
    }
    return [...groups.entries()].map(([id, rows]) => ({ role: this.roles().find(candidate => candidate.id === id), rows }));
  }
}
