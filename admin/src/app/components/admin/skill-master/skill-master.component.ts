
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableComponent } from '../shared/table/table.component';
import { Column } from '../shared/table/column.model';
import { ResolverService } from '@/src/app/services/resolver.service';
import Swal from 'sweetalert2';

export interface Skill {
  id: number;
  name: string;
  weight: number;
  status: 'Active' | 'Inactive';
  createdAt: Date;
  updatedAt: Date;
}

@Component({
  selector: 'app-skill-master',
  templateUrl: './skill-master.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TableComponent],
})
export class SkillMasterComponent {
  allSkills = signal<Skill[]>([
    // { id: 1, name: 'React', weight: 90, status: 'Active', createdAt: new Date('2024-03-10T10:00:00Z'), updatedAt: new Date('2024-05-18T11:00:00Z') },
    // { id: 2, name: 'Sales', weight: 85, status: 'Active', createdAt: new Date('2024-03-11T12:30:00Z'), updatedAt: new Date('2024-05-20T14:00:00Z') },
    // { id: 3, name: 'Fundraising', weight: 95, status: 'Active', createdAt: new Date('2024-03-12T15:00:00Z'), updatedAt: new Date('2024-05-19T09:30:00Z') },
    // { id: 4, name: 'Angular', weight: 80, status: 'Inactive', createdAt: new Date('2024-04-01T09:00:00Z'), updatedAt: new Date('2024-05-01T16:45:00Z') },
    // { id: 5, name: 'Product Management', weight: 88, status: 'Active', createdAt: new Date('2024-04-05T11:20:00Z'), updatedAt: new Date('2024-05-22T10:15:00Z') },
  ]);

  searchTerm = signal('');
  showAddModal = signal(false);
  showEditModal = signal(false);

  newSkillName = signal('');
  newSkillWeight = signal<number>(50);
  formError = signal<string | null>(null);

  editingSkill = signal<Skill | null>(null);

  columns: Column[] = [
    { header: 'Skill Name', field: 'name', type: 'text' },
    { header: 'Weight', field: 'weight', type: 'text' },
    {
      header: 'Status',
      field: 'status',
      type: 'status-badge',
      badgeColors: {
        'Active': 'bg-green-100 text-green-800',
        'Inactive': 'bg-gray-100 text-gray-800'
      }
    },
    { header: 'Created', field: 'createdAt', type: 'date' },
    { header: 'Updated', field: 'updatedAt', type: 'date' },
    {
      header: 'Actions',
      field: 'id',
      type: 'text',
      actions: [
        { label: () => 'Edit', action: 'edit', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fill-rule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clip-rule="evenodd" /></svg>', class: 'text-gray-700 hover:bg-gray-100' },
        { label: (item: Skill) => item.status === 'Active' ? 'Deactivate' : 'Activate', action: 'toggleStatus', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 9a1 1 0 000 2h6a1 1 0 100-2H7z" clip-rule="evenodd" /></svg>', class: 'text-gray-700 hover:bg-gray-100' },
        { label: () => 'Delete', action: 'delete', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" /></svg>', class: 'text-red-700 hover:bg-gray-100' },
      ]
    }
  ];

  filteredSkills = computed(() => {
    const term = this.searchTerm().toLowerCase();
    return this.allSkills().filter(skill => skill.name.toLowerCase().includes(term));
  });

  constructor(private api: ResolverService) {

  }

  ngOnInit() {
    this.loadSkills()
  }
  loadSkills() {
    this.api.getSkills().subscribe({
      next: (data) => {
        this.allSkills.set(
          data.map(s => ({
            id: s.id,
            name: s.name,
            weight: s.weight,
            status: s.isActive ? 'Active' : 'Inactive',
            createdAt: new Date(s.createdAt * 1000),
            updatedAt: s.updatedAt ? new Date(s.updatedAt * 1000) : new Date(),
          }))
        );
       
      },
      error: (err) => {
        Swal.fire('Error', err.error?.error?.message || 'Failed to load skills', 'error');
      }
    });
  }


  handleSkillAction({ action, item }: { action: string, item: Skill }) {
    switch (action) {
      case 'edit':
        this.openEditModal(item);
        break;
      case 'toggleStatus':
        this.toggleStatus(item);
        break;
      case 'delete':
        this.deleteSkill(item);
        break;
    }
  }

  openAddModal() {
    this.newSkillName.set('');
    this.newSkillWeight.set(50);
    this.formError.set(null);
    this.showAddModal.set(true);
  }

  closeAddModal() {
    this.showAddModal.set(false);
  }

  saveNewSkill() {
    const name = this.newSkillName().trim();
    const weight = this.newSkillWeight();

    if (!name) {
      this.formError.set('Skill name is required');
      return;
    }

    if (weight < 1 || weight > 100) {
      this.formError.set('Weight must be between 1 and 100');
      return;
    }

    this.api.createSkill({ name, weight }).subscribe({
      next: () => {
        Swal.fire('Success', 'Skill created successfully', 'success');
        this.closeAddModal();
        this.loadSkills();
      },
      error: (err) => {
        Swal.fire('Error', err.error?.error?.message || 'Failed to create skill', 'error');
      }
    });
  }

  openEditModal(skill: Skill) {
    this.editingSkill.set({ ...skill });
    this.formError.set(null);
    this.showEditModal.set(true);
  }

  closeEditModal() {
    this.showEditModal.set(false);
    this.editingSkill.set(null);
  }

  updateSkill() {
    const skill = this.editingSkill();

    if (!skill?.name.trim()) {
      this.formError.set('Skill name cannot be empty');
      return;
    }

    if (skill.weight < 1 || skill.weight > 100) {
      this.formError.set('Weight must be between 1 and 100');
      return;
    }

    this.api.updateSkill(skill.id, {
      name: skill.name.trim(),
      weight: skill.weight
    }).subscribe({
      next: () => {
        Swal.fire('Updated', 'Skill updated successfully', 'success');
        this.closeEditModal();
        this.loadSkills();
      },
      error: (err) => {
        Swal.fire('Error', err.error?.error?.message || 'Update failed', 'error');
      }
    });
  }


  updateEditingSkill(field: keyof Omit<Skill, 'id' | 'createdAt' | 'updatedAt' | 'status'>, value: string | number) {
    this.editingSkill.update(skill => {
      if (skill) {
        return { ...skill, [field]: value };
      }
      return null;
    });
  }

  toggleStatus(skill: Skill) {
    const action = skill.status === 'Active' ? 'Deactivate' : 'Activate';
    Swal.fire({
      title: `${action} skill?`,
      text: `"${skill.name}" will be ${skill.status === 'Active' ? 'deactivated' : 'activated'}.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: action,
    }).then(result => {
      if (!result.isConfirmed) return;
      this.api.toggleSkillActive(skill.id).subscribe({
        next: () => {
          Swal.fire(action + 'd', `Skill ${action.toLowerCase()}d successfully`, 'success');
          this.loadSkills();
        },
        error: (err) => {
          Swal.fire('Error', err.error?.error?.message || `Failed to ${action.toLowerCase()}`, 'error');
        }
      });
    });
  }


  deleteSkill(skill: Skill) {
    Swal.fire({
      title: 'Delete skill?',
      text: 'This action cannot be undone',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      confirmButtonText: 'Delete'
    }).then(result => {
      if (!result.isConfirmed) return;

      this.api.deleteSkill(skill.id).subscribe({
        next: () => {
          Swal.fire('Deleted', 'Skill deleted successfully', 'success');
          this.loadSkills();
        },
        error: (err) => {
          Swal.fire('Error', err.error?.error?.message || 'Delete failed', 'error');
        }
      });
    });
  }


  onSearch(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }
}
