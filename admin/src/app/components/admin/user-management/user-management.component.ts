import { ChangeDetectionStrategy, Component, computed, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableComponent } from '../shared/table/table.component';
import { Column } from '../shared/table/column.model';
import { ImpersonationService } from '../../../services/impersonation.service';
import { ResolverService } from '../../../services/resolver.service';
import Swal from 'sweetalert2';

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
export class UserManagementComponent implements OnInit {
  impersonationService = inject(ImpersonationService);
  resolverService = inject(ResolverService);
  
  allUsers = signal<User[]>([]);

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

  ngOnInit() {
    this.fetchUsers();
  }

  fetchUsers() {
    this.resolverService.getUsers().subscribe({
      next: (data) => {
        const mappedUsers: User[] = data.map(u => ({
          ...u,
          name: u.fullName ?? u.email ?? 'Unknown',
          fullName: u.fullName ?? '',
          role: u.role ?? null,
          activeStatus: u.isActive ? 'Yes' : 'No',
          verifiedStatus: u.isVerified ? 'Yes' : 'No',
          avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(u.fullName ?? 'U')}&background=random`
        }));
        this.allUsers.set(mappedUsers);
      },
      error: (err) => console.error('Failed to fetch users', err)
    });
  }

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

  toggleActiveStatus(user: User) {
    this.resolverService.toggleNormalUserActive(user.id).subscribe({
      next: () => {
        this.fetchUsers();
      },
      error: (err) => console.error(err)
    });
  }

  toggleVerifyStatus(user: User) {
    this.resolverService.toggleNormalUserVerified(user.id).subscribe({
      next: () => {
        this.fetchUsers();
      },
      error: (err) => console.error(err)
    });
  }

  deleteUser(user: User) {
    Swal.fire({
      title: 'Delete user?',
      text: `This will soft-delete ${user.name}. They won't be able to log in.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#aaa',
      confirmButtonText: 'Delete',
    }).then(result => {
      if (!result.isConfirmed) return;
      this.resolverService.deleteNormalUser(user.id).subscribe({
        next: () => {
          Swal.fire('Deleted', 'User has been deleted.', 'success');
          this.fetchUsers();
        },
        error: (err) => {
          console.error(err);
          Swal.fire('Error', err.error?.message || 'Failed to delete user', 'error');
        }
      });
    });
  }

  impersonateUser(user: any) {
    // Adapting to the service's expected user type if needed
    this.impersonationService.startImpersonation(user as any); 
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
    this.newUserError.set(null);
    if (!this.newUserEmail()) {
      this.newUserError.set('Email is required');
      return;
    }

    const payload: {fullName?: string; email: string; role?: string} = {
      email: this.newUserEmail(),
    };
    if (this.newUserName()) payload.fullName = this.newUserName();
    if (this.newUserRole()) payload.role = this.newUserRole();

    this.resolverService.createNormalUser(payload).subscribe({
      next: () => {
        Swal.fire('Created', 'User created successfully', 'success');
        this.closeAddUserModal();
        this.fetchUsers();
      },
      error: (err) => {
        console.error(err);
        this.newUserError.set(err.error?.message || 'Failed to create user');
        Swal.fire('Error', err.error?.message || 'Failed to create user', 'error');
      }
    });
  }
}
