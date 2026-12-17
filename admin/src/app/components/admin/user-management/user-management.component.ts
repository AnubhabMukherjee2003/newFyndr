import { ChangeDetectionStrategy, Component, computed, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableComponent } from '../shared/table/table.component';
import { Column } from '../shared/table/column.model';

interface User {
  id: number;
  name: string; // Mapped from fullName
  email: string;
  role: string | null;
  status: string;
  isActive: boolean;
  activeStatus: string;
  isVerified: boolean;
  verifiedStatus: string;
  createdAt: string | number | Date;
  updatedAt: string | number | Date;
  // UI helper props
  avatar?: string;
}

@Component({
  selector: 'app-user-management',
  templateUrl: './user-management.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TableComponent],
})
export class UserManagementComponent {
  allUsers = signal<User[]>([
    { id: 1, name: 'Aarav Mehta', email: 'aarav@example.test', role: 'builder', status: 'active', isActive: true, activeStatus: 'Yes', isVerified: true, verifiedStatus: 'Yes', createdAt: new Date('2025-02-12'), updatedAt: new Date('2025-02-12') },
    { id: 2, name: 'Maya Shah', email: 'maya@example.test', role: 'investor', status: 'active', isActive: true, activeStatus: 'Yes', isVerified: false, verifiedStatus: 'No', createdAt: new Date('2025-03-04'), updatedAt: new Date('2025-03-04') },
    { id: 3, name: 'Rohan Das', email: 'rohan@example.test', role: 'joiner', status: 'inactive', isActive: false, activeStatus: 'No', isVerified: true, verifiedStatus: 'Yes', createdAt: new Date('2025-04-19'), updatedAt: new Date('2025-04-19') },
  ]);

  searchTerm = signal('');
  roleFilter = signal<string>('All');
  
  showAddUserModal = signal(false);
  newUserName = signal('');
  newUserEmail = signal('');
  newUserRole = signal<string>('');
  newUserError = signal<string | null>(null);

  columns: Column[] = [
    { header: 'User', field: 'name', type: 'user' },
    { header: 'Full Name', field: 'fullName', type: 'text' },
    { 
      header: 'Role', 
      field: 'role', 
      type: 'status-badge',
      badgeColors: {
        'builder': 'bg-blue-100 text-blue-800',
        'joiner': 'bg-purple-100 text-purple-800',
        'investor': 'bg-gray-100 text-gray-800'
      }
    },
    { 
      header: 'Status', 
      field: 'status', 
      type: 'status-badge',
      badgeColors: {
        'active': 'bg-green-100 text-green-800',
        'inactive': 'bg-gray-100 text-gray-800',
        'Suspended': 'bg-yellow-100 text-yellow-800',
        'Banned': 'bg-red-100 text-red-800'
      }
    },
    { 
      header: 'Active', 
      field: 'activeStatus', 
      type: 'status-badge',
      badgeColors: {
        'Yes': 'bg-green-100 text-green-800',
        'No': 'bg-red-100 text-red-800'
      }
    },
    { 
      header: 'Verified', 
      field: 'verifiedStatus', 
      type: 'status-badge',
      badgeColors: {
        'Yes': 'bg-blue-100 text-blue-800',
        'No': 'bg-gray-100 text-gray-800'
      }
    },
    { header: 'Created', field: 'createdAt', type: 'date' },
    { 
      header: 'Actions', 
      field: 'id',
      type: 'text', 
      actions: [
        { label: (item: User) => item.isActive ? 'Deactivate' : 'Activate', action: 'toggleActive', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 9a1 1 0 000 2h6a1 1 0 100-2H7z" clip-rule="evenodd" /></svg>', class: 'text-gray-700 hover:bg-gray-100' },
        { label: (item: User) => item.isVerified ? 'Unverify' : 'Verify', action: 'toggleVerify', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" /></svg>', class: 'text-blue-700 hover:bg-gray-100' },
        { label: (_item: User) => 'Delete', action: 'deleteUser', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd" /></svg>', class: 'text-red-700 hover:bg-gray-100' }
      ]
    }
  ];

  toggleActiveStatus(user: User) {
    this.allUsers.update(users => users.map(row => row.id === user.id ? { ...row, isActive: !row.isActive, activeStatus: row.isActive ? 'No' : 'Yes', status: row.isActive ? 'inactive' : 'active' } : row));
  }

  toggleVerifyStatus(user: User) {
    this.allUsers.update(users => users.map(row => row.id === user.id ? { ...row, isVerified: !row.isVerified, verifiedStatus: row.isVerified ? 'No' : 'Yes' } : row));
  }

  deleteUser(user: User) { this.allUsers.update(users => users.filter(row => row.id !== user.id)); }

  filteredUsers = computed(() => {
    const term = this.searchTerm().toLowerCase();
    const role = this.roleFilter();

    return this.allUsers().filter(user => {
      const matchesSearch =
        (user.name ?? '').toLowerCase().includes(term) ||
        (user.email ?? '').toLowerCase().includes(term);
      // role field is the users.role enum (builder/joiner/investor), not a user-role relation
      const matchesRole = role === 'All' || user.role === role;
      return matchesSearch && matchesRole;
    });
  });

  onSearch(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  onRoleChange(event: Event) {
    this.roleFilter.set((event.target as HTMLSelectElement).value);
  }

  handleUserAction({ action, item }: { action: string, item: any }) {
    // Cast item to User for type safety now that we have a local User interface
    const user = item as User;
    
    switch(action) {
      case 'toggleActive':
        this.toggleActiveStatus(user);
        break;
      case 'toggleVerify':
        this.toggleVerifyStatus(user);
        break;
      case 'deleteUser':
        this.deleteUser(user);
        break;
    }
  }

  openAddUserModal() {
    this.newUserName.set('');
    this.newUserEmail.set('');
    this.newUserRole.set('');
    this.newUserError.set(null);
    this.showAddUserModal.set(true);
  }

  closeAddUserModal() {
    this.showAddUserModal.set(false);
  }

  saveNewUser() {
    const email = this.newUserEmail().trim();
    if (!email) { this.newUserError.set('Email is required'); return; }
    const id = Math.max(0, ...this.allUsers().map(user => user.id)) + 1;
    const name = this.newUserName().trim() || email;
    this.allUsers.update(users => [...users, { id, name, email, role: this.newUserRole() || 'builder', status: 'active', isActive: true, activeStatus: 'Yes', isVerified: false, verifiedStatus: 'No', createdAt: new Date(), updatedAt: new Date() }]);
    this.closeAddUserModal();
  }
}
