import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminConfigurationService, ModuleInputType, ModuleRecord, ModuleValueType, MatchStrategy } from '../../../../services/admin-configuration.service';

@Component({
  selector: 'app-module-master',
  standalone: true,
  imports: [CommonModule, FormsModule],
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

  draft: Partial<ModuleRecord> = this.emptyDraft();
  optionsText = '';

  ngOnInit() { this.load(); }

  emptyDraft(): Partial<ModuleRecord> {
    return { key: '', name: '', description: '', providerQuestion: '', inputType: 'TEXT', valueType: 'STRING', options: null, defaultMatchStrategy: 'EXACT_MATCH', isActive: true };
  }

  load() {
    this.loading.set(true);
    this.service.listModules(this.includeInactive).subscribe({
      next: (rows) => this.modules.set(rows),
      error: (error) => this.error.set(error.error?.error || 'Unable to load modules'),
      complete: () => this.loading.set(false),
    });
  }

  newModule() {
    this.editorOpen.set(true);
    this.selected.set(null);
    this.draft = this.emptyDraft();
    this.optionsText = '';
  }

  edit(module: ModuleRecord) {
    this.editorOpen.set(true);
    this.selected.set(module);
    this.draft = { ...module };
    this.optionsText = Array.isArray(module.options) ? JSON.stringify(module.options, null, 2) : '';
  }

  closeEditor() {
    this.editorOpen.set(false);
    this.selected.set(null);
    this.error.set(null);
  }

  recommendedValueType(inputType: ModuleInputType): ModuleValueType {
    const map: Record<ModuleInputType, ModuleValueType> = { TEXT:'STRING', TEXTAREA:'STRING', SINGLE_SELECT:'STRING', MULTI_SELECT:'STRING_ARRAY', NUMBER:'NUMBER', RANGE:'NUMBER_RANGE', BOOLEAN:'BOOLEAN' };
    return map[inputType];
  }

  recommendedStrategy(valueType: ModuleValueType): MatchStrategy {
    const map: Record<ModuleValueType, MatchStrategy> = { STRING:'EXACT_MATCH', STRING_ARRAY:'SET_OVERLAP', NUMBER:'NUMERIC_MIN', NUMBER_RANGE:'RANGE_OVERLAP', BOOLEAN:'BOOLEAN_EQUAL' };
    return map[valueType];
  }

  get filteredModules(): ModuleRecord[] {
    const term = this.searchTerm.trim().toLowerCase();
    return this.modules().filter(module => !term || `${module.name} ${module.key} ${module.providerQuestion}`.toLowerCase().includes(term));
  }

  strategyRecommendation(valueType: ModuleValueType): string {
    const descriptions: Record<ModuleValueType, string> = {
      STRING: 'Exact categorical answers are usually compared with EXACT_MATCH.',
      STRING_ARRAY: 'Lists such as skills or interests are usually compared with SET_OVERLAP.',
      NUMBER: 'NUMERIC_MIN suits threshold questions; choose NONE if this should not affect matching.',
      BOOLEAN: 'Boolean answers are usually compared with BOOLEAN_EQUAL.',
      NUMBER_RANGE: 'Numeric ranges are usually compared with RANGE_OVERLAP.',
    };
    return descriptions[valueType];
  }

  save() {
    this.error.set(null);
    if (!this.draft.key?.trim() || !this.draft.name?.trim() || !this.draft.providerQuestion?.trim()) {
      this.error.set('Key, name, and provider question are required');
      return;
    }

    let options: unknown = null;
    const select = this.draft.inputType === 'SINGLE_SELECT' || this.draft.inputType === 'MULTI_SELECT';
    if (select) {
      try { options = this.optionsText.trim() ? JSON.parse(this.optionsText) : []; }
      catch { this.error.set('Options must be valid JSON'); return; }
      if (!Array.isArray(options) || options.length === 0) { this.error.set('Select modules require options'); return; }
      if (!options.every(option => option && typeof option === 'object' && typeof option.value === 'string' && option.value.trim() && (option.label === undefined || typeof option.label === 'string'))) { this.error.set('Each option needs a non-empty string value and an optional string label'); return; }
      const values = options.map((option: {value: string}) => option.value);
      if (new Set(values).size !== values.length) { this.error.set('Option values must be unique'); return; }
    }

    const payload = { ...this.draft, key: this.draft.key.trim(), name: this.draft.name.trim(), providerQuestion: this.draft.providerQuestion.trim(), options };
    const selected = this.selected();
    const operation = selected ? this.service.updateModule(selected.id, payload) : this.service.createModule(payload);
    this.saving.set(true);
    operation.subscribe({
      next: () => { this.load(); this.closeEditor(); },
      error: (error) => { this.saving.set(false); this.error.set(error.error?.error || error.error?.message || 'Unable to save module'); },
      complete: () => this.saving.set(false),
    });
  }

  deactivate(module: ModuleRecord) {
    if (!confirm(`Deactivate or delete module "${module.name}"?`)) return;
    this.service.deactivateModule(module.id).subscribe({
      next: () => this.load(),
      error: (error) => this.error.set(error.error?.error || 'Unable to deactivate module'),
    });
  }
}
