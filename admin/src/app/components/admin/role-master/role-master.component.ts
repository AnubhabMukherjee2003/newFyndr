
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableComponent } from '../shared/table/table.component';
import { Column } from '../shared/table/column.model';
import { ResolverService } from '@/src/app/services/resolver.service';
import Swal from 'sweetalert2';

export interface Role {
  id: number;
  name: string;
  type: 'Builder' | 'Joiner' | 'Investor';
  status: 'Active' | 'Inactive';
  createdAt: Date;
  updatedAt: Date;
}

@Component({
  selector: 'app-role-master',
  templateUrl: './role-master.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TableComponent],
})
export class RoleMasterComponent {
  allRoles = signal<Role[]>([
    // { id: 1, name: 'Founder', type: 'Builder', status: 'Active', createdAt: new Date('2024-01-15T10:00:00Z'), updatedAt: new Date('2024-05-10T11:00:00Z') },
    // { id: 2, name: 'CTO', type: 'Builder', status: 'Active', createdAt: new Date('2024-01-15T10:05:00Z'), updatedAt: new Date('2024-05-12T14:20:00Z') },
    // { id: 3, name: 'CMO', type: 'Joiner', status: 'Active', createdAt: new Date('2024-02-01T12:00:00Z'), updatedAt: new Date('2024-04-30T09:00:00Z') },
    // { id: 4, name: 'Advisor', type: 'Joiner', status: 'Inactive', createdAt: new Date('2024-02-10T15:30:00Z'), updatedAt: new Date('2024-05-01T18:00:00Z') },
    // { id: 5, name: 'Angel Investor', type: 'Investor', status: 'Active', createdAt: new Date('2024-03-05T09:45:00Z'), updatedAt: new Date('2024-05-21T13:00:00Z') },
  ]);

  searchTerm = signal('');

  showAddModal = signal(false);
  showEditModal = signal(false);

  newRoleName = signal('');
  newRoleType = signal<'Builder' | 'Joiner' | 'Investor'>('Builder');
  formError = signal<string | null>(null);

  editingRole = signal<Role | null>(null);

  columns: Column[] = [
    { header: 'Role Name', field: 'name', type: 'text' },
    {
      header: 'Role Type',
      field: 'type',
      type: 'status-badge',
      badgeColors: {
        'Builder': 'bg-blue-100 text-blue-800',
        'Joiner': 'bg-purple-100 text-purple-800',
        'Investor': 'bg-gray-100 text-gray-800'
      }
    },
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
        { label: (item: Role) => item.status === 'Active' ? 'Deactivate' : 'Activate', action: 'toggleStatus', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 9a1 1 0 000 2h6a1 1 0 100-2H7z" clip-rule="evenodd" /></svg>', class: 'text-gray-700 hover:bg-gray-100' },
        { label: () => 'Delete', action: 'delete', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" /></svg>', class: 'text-red-700 hover:bg-gray-100' },
      ]
    }
  ];

  filteredRoles = computed(() => {
    const term = this.searchTerm().toLowerCase();
    return this.allRoles().filter(role => role.name.toLowerCase().includes(term));
  });

  constructor(private api: ResolverService) {

  }
  ngOnInit() {
    this.loadRoles();
  }
  loadRoles() {
    this.api.getUserRoles().subscribe({
      next: roles => {
        this.allRoles.set(
          roles.map(r => ({
            id: r.id,
            name: r.name,
            type: r.description,
            status: r.isActive ? 'Active' : 'Inactive',
            createdAt: new Date(r.createdAt * 1000),
            updatedAt: r.updatedAt ? new Date(r.updatedAt * 1000) : new Date(),
          }))
        );
      },
      error: () => {
        alert('Failed to load roles');
      }
    });
  }

  handleRoleAction({ action, item }: { action: string, item: Role }) {
    switch (action) {
      case 'edit':
        this.openEditModal(item);
        break;
      case 'toggleStatus':
        this.toggleStatus(item);
        break;
      case 'delete':
        this.deleteRole(item);
        break;
    }
  }

  openAddModal() {
    this.newRoleName.set('');
    this.newRoleType.set('Builder');
    this.formError.set(null);
    this.showAddModal.set(true);
  }

  closeAddModal() {
    this.showAddModal.set(false);
  }

  saveNewRole() {
    if (!this.newRoleName().trim()) {
      this.formError.set('Role Name is required.');
      return;
    }

    this.api.createUserRole({
      name: this.newRoleName().trim(),
      roleType: this.newRoleType(),
    }).subscribe({
      next: () => {
        Swal.fire('Created', 'Role created successfully', 'success');
        this.closeAddModal();
        this.loadRoles();
      },
      error: err => {
        Swal.fire(
          'Error',
          err.error?.message || 'Failed to create role',
          'error'
        );
      }
    });
  }


  openEditModal(role: Role) {
    this.editingRole.set({ ...role });
    this.formError.set(null);
    this.showEditModal.set(true);
  }

  closeEditModal() {
    this.showEditModal.set(false);
    this.editingRole.set(null);
  }

  updateRole() {
    const role = this.editingRole();

    if (!role || !role.name.trim()) {
      this.formError.set('Role Name cannot be empty.');
      return;
    }

    this.api.updateUserRole(role.id, {
      name: role.name,
      roleType: role.type,
    }).subscribe({
      next: () => {
        Swal.fire('Updated', 'Role updated successfully', 'success');
        this.closeEditModal();
        this.loadRoles();
      },
      error: err => {
        Swal.fire(
          'Error',
          err.error?.message || 'Failed to update role',
          'error'
        );
      }
    });
  }


  updateEditingRole(field: keyof Omit<Role, 'id' | 'createdAt' | 'updatedAt' | 'status'>, value: string) {
    this.editingRole.update(role => {
      if (role) {
        return { ...role, [field]: value };
      }
      return null;
    });
  }

  toggleStatus(role: Role) {
    const isDeactivating = role.status === 'Active';

    Swal.fire({
      title: isDeactivating ? 'Deactivate Role?' : 'Activate Role?',
      text: isDeactivating
        ? 'This role will no longer be usable.'
        : 'This role will be activated.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: isDeactivating ? 'Deactivate' : 'Activate',
    }).then(result => {
      if (!result.isConfirmed) return;

      const request$ = isDeactivating
        ? this.api.deactivateUserRole(role.id)
        : this.api.updateUserRole(role.id, { isActive: true });

      request$.subscribe({
        next: () => {
          Swal.fire(
            'Success',
            `Role ${isDeactivating ? 'deactivated' : 'activated'} successfully`,
            'success'
          );
          this.loadRoles();
        },
        error: () => {
          Swal.fire('Error', 'Failed to update role status', 'error');
        }
      });
    });
  }


  deleteRole(role: Role) {
    Swal.fire({
      title: 'Delete Role?',
      text: `Role "${role.name}" will be permanently removed.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Yes, delete',
    }).then(result => {
      if (!result.isConfirmed) return;

      this.api.deleteUserRole(role.id).subscribe({
        next: () => {
          Swal.fire('Deleted', 'Role deleted successfully', 'success');
          this.loadRoles();
        },
        error: err => {
          Swal.fire(
            'Error',
            err.error?.message || 'Failed to delete role',
            'error'
          );
        }
      });
    });
  }

  onSearch(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }
}
