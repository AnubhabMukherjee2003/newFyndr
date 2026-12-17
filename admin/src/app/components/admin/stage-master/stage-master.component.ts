
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableComponent } from '../shared/table/table.component';
import { Column } from '../shared/table/column.model';
import { ResolverService } from '@/src/app/services/resolver.service';
import Swal from 'sweetalert2';

export interface Stage {
  id: number;
  name: string;
  order: number;
  status: 'Active' | 'Inactive';
  createdAt: Date;
  updatedAt: Date;
}

@Component({
  selector: 'app-stage-master',
  templateUrl: './stage-master.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TableComponent],
})
export class StageMasterComponent {
  allStages = signal<Stage[]>([
    // { id: 1, name: 'Idea', order: 1, status: 'Active', createdAt: new Date('2024-01-20T10:00:00Z'), updatedAt: new Date('2024-05-10T11:00:00Z') },
    // { id: 2, name: 'MVP', order: 2, status: 'Active', createdAt: new Date('2024-02-15T10:05:00Z'), updatedAt: new Date('2024-05-12T14:20:00Z') },
    // { id: 3, name: 'Pre-seed', order: 3, status: 'Active', createdAt: new Date('2024-03-01T12:00:00Z'), updatedAt: new Date('2024-04-30T09:00:00Z') },
    // { id: 4, name: 'Seed', order: 4, status: 'Active', createdAt: new Date('2024-04-10T15:30:00Z'), updatedAt: new Date('2024-05-01T18:00:00Z') },
    // { id: 5, name: 'Revenue', order: 5, status: 'Inactive', createdAt: new Date('2024-05-05T09:45:00Z'), updatedAt: new Date('2024-05-21T13:00:00Z') },
  ]);

  searchTerm = signal('');
  showAddModal = signal(false);
  showEditModal = signal(false);

  newStageName = signal('');
  newStageOrder = signal<number | null>(null);
  formError = signal<string | null>(null);

  editingStage = signal<Stage | null>(null);

  columns: Column[] = [
    { header: 'Stage Name', field: 'name', type: 'text' },
    { header: 'Order', field: 'order', type: 'text' },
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
        { label: (item: Stage) => item.status === 'Active' ? 'Deactivate' : 'Activate', action: 'toggleStatus', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 9a1 1 0 000 2h6a1 1 0 100-2H7z" clip-rule="evenodd" /></svg>', class: 'text-gray-700 hover:bg-gray-100' },
        { label: () => 'Delete', action: 'delete', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" /></svg>', class: 'text-red-700 hover:bg-gray-100' },
      ]
    }
  ];

  filteredStages = computed(() => {
    const term = this.searchTerm().toLowerCase();
    return this.allStages()
      .filter(stage => stage.name.toLowerCase().includes(term))
      .sort((a, b) => a.order - b.order);
  });

  constructor(private api: ResolverService) { }
  ngOnInit() {
    this.loadStages();
  }

  loadStages() {


    this.api.getStages().subscribe({
      next: (data) => {
        this.allStages.set(
          data.map(s => ({
            id: s.id,
            name: s.name,
            order: s.orderIndex,
            status: s.isActive ? 'Active' : 'Inactive',
            createdAt: new Date(s.createdAt * 1000),
            updatedAt: s.updatedAt
              ? new Date(s.updatedAt * 1000)
              : new Date(),
          }))
        );
      },
      error: (err) => {
        Swal.fire(
          'Error',
          err.error?.error?.message || 'Failed to load stages',
          'error'
        );
      },
    });
  }

  handleStageAction({ action, item }: { action: string, item: Stage }) {
    switch (action) {
      case 'edit':
        this.openEditModal(item);
        break;
      case 'toggleStatus':
        this.toggleStatus(item);
        break;
      case 'delete':
        this.deleteStage(item);
        break;
    }
  }

  openAddModal() {
    this.newStageName.set('');
    const nextOrder = Math.max(0, ...this.allStages().map(c => c.order)) + 1;
    this.newStageOrder.set(nextOrder);
    this.formError.set(null);
    this.showAddModal.set(true);
  }

  closeAddModal() {
    this.showAddModal.set(false);
  }

  saveNewStage() {
  const name = this.newStageName().trim();
  const order = this.newStageOrder();

  if (!name || order === null) {
    this.formError.set('Stage name and order are required');
    return;
  }

  this.api.createStage({
    name,
    orderIndex: order,
  }).subscribe({
    next: () => {
      Swal.fire('Success', 'Stage created successfully', 'success');
      this.closeAddModal();
      this.loadStages();
    },
    error: (err) => {
      Swal.fire(
        'Error',
        err.error?.error?.message || 'Failed to create stage',
        'error'
      );
    },
  });
}


  openEditModal(stage: Stage) {
    this.editingStage.set({ ...stage });
    this.formError.set(null);
    this.showEditModal.set(true);
  }

  closeEditModal() {
    this.showEditModal.set(false);
    this.editingStage.set(null);
  }

  updateStage() {
  const stage = this.editingStage();

  if (!stage?.name.trim()) {
    this.formError.set('Stage name cannot be empty');
    return;
  }

  this.api.updateStage(stage.id, {
    name: stage.name.trim(),
    orderIndex: stage.order,
  }).subscribe({
    next: () => {
      Swal.fire('Updated', 'Stage updated successfully', 'success');
      this.closeEditModal();
      this.loadStages();
    },
    error: (err) => {
      Swal.fire(
        'Error',
        err.error?.error?.message || 'Update failed',
        'error'
      );
    },
  });
}


  updateEditingStage(field: keyof Omit<Stage, 'id' | 'createdAt' | 'updatedAt' | 'status'>, value: string | number) {
    this.editingStage.update(stage => {
      if (stage) {
        return { ...stage, [field]: value };
      }
      return null;
    });
  }

  toggleStatus(stage: Stage) {
    const action = stage.status === 'Active' ? 'Deactivate' : 'Activate';
    Swal.fire({
      title: `${action} stage?`,
      text: `"${stage.name}" will be ${stage.status === 'Active' ? 'deactivated' : 'activated'}.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: action,
    }).then(result => {
      if (!result.isConfirmed) return;
      this.api.toggleStageActive(stage.id).subscribe({
        next: () => {
          Swal.fire(action + 'd', `Stage ${action.toLowerCase()}d successfully`, 'success');
          this.loadStages();
        },
        error: (err) => {
          Swal.fire('Error', err.error?.error?.message || `Failed to ${action.toLowerCase()}`, 'error');
        },
      });
    });
  }


deleteStage(stage: Stage) {
  Swal.fire({
    title: 'Delete stage?',
    text: 'This action cannot be undone',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#d33',
    confirmButtonText: 'Delete',
  }).then(result => {
    if (!result.isConfirmed) return;

    this.api.deleteStage(stage.id).subscribe({
      next: () => {
        Swal.fire('Deleted', 'Stage deleted successfully', 'success');
        this.loadStages();
      },
      error: (err) => {
        Swal.fire(
          'Error',
          err.error?.error?.message || 'Delete failed',
          'error'
        );
      },
    });
  });
}


  onSearch(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }
}
