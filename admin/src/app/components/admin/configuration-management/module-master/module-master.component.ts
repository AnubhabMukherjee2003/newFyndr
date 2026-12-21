import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminConfigurationService, ModuleInputType, ModuleRecord } from '../../../../services/admin-configuration.service';
import { inputLabels, valueTypes, strategyLabels, strategyHelp, strategiesFor, optionsOf, keyFromLabel } from '../module-presentation';
import { QuestionPreviewComponent } from '../question-preview.component';

@Component({
  selector: 'app-module-master',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, QuestionPreviewComponent],
  templateUrl: './module-master.component.html',
})
export class ModuleMasterComponent implements OnInit {
  private service = inject(AdminConfigurationService);
  modules = signal<ModuleRecord[]>([]);
  selected = signal<ModuleRecord | null>(null);
  loading = signal(false);
  error = signal<string | null>(null);
  includeInactive = false;
  searchTerm = '';
  saving = signal(false);
  editorOpen = signal(false);
  readonly inputLabels = inputLabels;
  readonly inputTypes = Object.keys(inputLabels) as ModuleInputType[];
  readonly strategyLabels = strategyLabels;
  readonly strategyHelp = strategyHelp;
  readonly optionsOf = optionsOf;
  optionRows: {label: string; value: string; autoValue: boolean}[] = [];
  keyAuto = true;
  draft = this.emptyDraft();

  ngOnInit() { this.load(); }
  emptyDraft(): Omit<ModuleRecord, 'id' | 'version'> {
    return { key: '', name: '', description: '', providerQuestion: '', inputType: 'TEXT', valueType: 'STRING', options: null, defaultMatchStrategy: 'EXACT_MATCH', isActive: true };
  }
  load() {
    this.loading.set(true);
    this.service.listModules(this.includeInactive).subscribe({
      next: rows => this.modules.set(rows),
      error: error => { this.loading.set(false); this.error.set(error.error?.error || 'Unable to load modules'); },
      complete: () => this.loading.set(false),
    });
  }
  newModule() {
    this.editorOpen.set(true);
    this.selected.set(null);
    this.draft = this.emptyDraft();
    this.optionRows = [];
    this.keyAuto = true;
    this.error.set(null);
  }
  edit(module: ModuleRecord) {
    this.editorOpen.set(true);
    this.selected.set(module);
    this.draft = { ...module };
    this.optionRows = optionsOf(module.options).map(option => ({ ...option, label: option.label ?? '', autoValue: false }));
    this.keyAuto = false;
    this.error.set(null);
  }
  closeEditor() {
    this.editorOpen.set(false);
    this.selected.set(null);
    this.error.set(null);
  }
  updateName(name: string) {
    this.draft.name = name;
    if (this.keyAuto) this.draft.key = keyFromLabel(name);
  }
  changeInputType(type: ModuleInputType) {
    this.draft.inputType = type;
    this.draft.valueType = valueTypes[type];
    if (!this.strategyChoices.includes(this.draft.defaultMatchStrategy)) this.draft.defaultMatchStrategy = this.strategyChoices[0];
    if (this.isSelect && !this.optionRows.length) this.addOption();
  }
  get isSelect() { return this.draft.inputType === 'SINGLE_SELECT' || this.draft.inputType === 'MULTI_SELECT'; }
  get strategyChoices() { return strategiesFor(this.draft.valueType); }
  get previewOptions() { return this.optionRows.filter(row => row.value.trim() || row.label.trim()); }
  addOption() { this.optionRows.push({label: '', value: '', autoValue: true}); }
  updateOptionLabel(index: number, label: string) {
    const row = this.optionRows[index];
    row.label = label;
    if (row.autoValue) row.value = keyFromLabel(label);
  }
  get filteredModules() {
    const term = this.searchTerm.trim().toLowerCase();
    return this.modules().filter(module => !term || `${module.name} ${module.key} ${module.providerQuestion}`.toLowerCase().includes(term));
  }
  save() {
    this.error.set(null);
    if (!this.draft.key.trim() || !this.draft.name.trim() || !this.draft.providerQuestion.trim()) {
      this.error.set('Module name, identifier and question are required');
      return;
    }
    const options = this.isSelect ? this.optionRows.map(row => ({value: row.value, ...(row.label ? {label: row.label} : {})})) : null;
    if (options && (!options.length || options.some(option => !option.value.trim()))) { this.error.set('Add at least one option and give every option a stored value.'); return; }
    if (options && new Set(options.map(option => option.value)).size !== options.length) { this.error.set('Each option must have a unique stored value.'); return; }
    const selected = this.selected();
    const payload: Partial<ModuleRecord> = {
      key: this.draft.key.trim(), name: this.draft.name.trim(), description: this.draft.description,
      providerQuestion: this.draft.providerQuestion.trim(), inputType: this.draft.inputType, valueType: this.draft.valueType,
      defaultMatchStrategy: this.draft.defaultMatchStrategy, isActive: this.draft.isActive,
    };
    if (!selected || JSON.stringify(options) !== JSON.stringify(selected.options ?? null)) payload.options = options;
    const operation = selected ? this.service.updateModule(selected.id, payload) : this.service.createModule(payload);
    this.saving.set(true);
    operation.subscribe({
      next: () => { this.load(); this.closeEditor(); },
      error: error => { this.saving.set(false); this.error.set(error.error?.error || error.error?.message || 'Unable to save module'); },
      complete: () => this.saving.set(false),
    });
  }
  deactivate(module: ModuleRecord) {
    if (!confirm(`Deactivate or delete module "${module.name}"?`)) return;
    this.service.deactivateModule(module.id).subscribe({
      next: () => this.load(),
      error: error => this.error.set(error.error?.error || 'Unable to deactivate module'),
    });
  }
}
