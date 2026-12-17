
import { ChangeDetectionStrategy, Component, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableComponent } from '../shared/table/table.component';
import { Column } from '../shared/table/column.model';
import { ResolverService } from '@/src/app/services/resolver.service';
import Swal from 'sweetalert2';

// --- Interfaces ---
export interface PermissionSet {
  create: boolean;
  read: boolean;
  update: boolean;
  delete: boolean;
}

export interface AdminRole {
  id: number;
  name: string;
  permissions: { [feature: string]: PermissionSet };
}

export interface AdminUser {
  id: number;
  fullName: string;
  email: string;
  password?: string; // Only for creation/update
  roleId: number;
  isVerified?: boolean;
  status: 'Active' | 'Inactive';
  roles?:Array<any>;
}

@Component({
  selector: 'app-admin-management',
  templateUrl: './admin-management.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TableComponent],
})
export class AdminManagementComponent {

  activeTab = signal<'users' | 'roles'>('users');

  // --- Features List for Permissions ---
  featuresList: string[] = [
    'Dashboard', 'User Management', 'Admin Management', 'Category Master',
    'Role Master', 'Skill Master', 'Stage Master', 'Matching Rules',
    'Feature Toggle', 'Package System', 'Subscription', 'Revenue', 'CMS', 'Notifications'
  ];

  // --- Roles State ---
  allAdminRoles = signal<AdminRole[]>([]);
  showRoleModal = signal(false);
  editingRole = signal<AdminRole | null>(null);
  roleFormError = signal<string | null>(null);

  // --- Users State ---
  allAdminUsers = signal<AdminUser[]>([]);
  showUserModal = signal(false);
  editingUser = signal<AdminUser | null>(null);
  userFormError = signal<string | null>(null);

  // --- Computed Values ---
  getRoleName = (roleId: number) => this.allAdminRoles().find(r => r.id === roleId)?.name || 'Unknown Role';

  usersTableData = computed(() => {
    return this.allAdminUsers().map(user => ({
      ...user,
      roleName: user.roles && user.roles.length ? user.roles.map((item) => item.name).toString():'-',
      verifiedLabel: user.isVerified ? 'Verified' : 'Unverified',
    }));
  });

  // --- Table Columns Definitions ---
  userColumns: Column[] = [
    { header: 'Email', field: 'email', type: 'text' },
    { header: 'Role', field: 'roleName', type: 'text' },
    {
      header: 'Status',
      field: 'status',
      type: 'status-badge',
      badgeColors: {
        'Active': 'bg-green-100 text-green-800',
        'Inactive': 'bg-gray-100 text-gray-800'
      }
    },
    {
      header: 'Verified',
      field: 'verifiedLabel',
      type: 'status-badge',
      badgeColors: {
        'Verified': 'bg-blue-100 text-blue-800',
        'Unverified': 'bg-yellow-100 text-yellow-800'
      }
    },
    {
      header: 'Actions',
      field: 'id',
      type: 'text',
      actions: [
        { label: () => 'Edit', action: 'editUser', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fill-rule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clip-rule="evenodd" /></svg>', class: 'text-gray-700 hover:bg-gray-100' },
        { label: (item: AdminUser) => item.status === 'Active' ? 'Deactivate' : 'Activate', action: 'toggleUserStatus', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 9a1 1 0 000 2h6a1 1 0 100-2H7z" clip-rule="evenodd" /></svg>', class: 'text-gray-700 hover:bg-gray-100' },
        { label: (item: AdminUser) => item.isVerified ? 'Unverify' : 'Verify', action: 'toggleVerified', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" /></svg>', class: 'text-blue-700 hover:bg-gray-100' },
        { label: () => 'Delete', action: 'deleteUser', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" /></svg>', class: 'text-red-700 hover:bg-gray-100' }
      ]
    }
  ];

  roleColumns: Column[] = [
    { header: 'Role Name', field: 'name', type: 'text' },
    {
      header: 'Actions',
      field: 'id',
      type: 'text', // not used for rendering
      actions: [
        { label: () => 'Edit Permissions', action: 'editRole', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fill-rule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clip-rule="evenodd" /></svg>', class: 'text-gray-700 hover:bg-gray-100' },
        { label: () => 'Delete', action: 'deleteRole', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" /></svg>', class: 'text-red-700 hover:bg-gray-100' }
      ]
    }
  ];

  pagesList:Array<any> = [];
  constructor(private api: ResolverService) {

  }
  ngOnInit() {

    this.loadPages();
  }
  loadPages() {
     this.api.getPages().subscribe({
      next: (pages) => {
        this.pagesList = pages;
        this.loadAdminUsers();
        this.loadAdminRoles();
      },
      error: () => {
        Swal.fire('Error', 'Failed to load  pages', 'error');
      },
    });
  
  }

  loadAdminUsers() {
  this.api.getAdminUsers().subscribe({
    next: (users) => {
      this.allAdminUsers.set(
        users.map((u: any) => ({
          id: u.id,
          fullName: u.fullName ?? '',
          email: u.email,
          roles: u.roles,
          isVerified: !!u.isVerified,
          roleId: u.roles && u.roles.length ? u.roles[u.roles.length - 1].id : null,
          status: u.isActive ? 'Active' : 'Inactive',
        }))
      );
    },
    error: () => {
      Swal.fire('Error', 'Failed to load admin users', 'error');
    },
  });
}


  loadAdminRoles() {
  this.api.getRoles().subscribe({
    next: (roles) => {
      this.allAdminRoles.set(
        roles.map((r: any) => ({
          id: r.id,
          name: r.name,
          permissions: this.mapApiPagesToPermissions(r.pages),
        }))
      );
    },
    error: () => {
      Swal.fire('Error', 'Failed to load admin roles', 'error');
    },
  });
}


  // --- Action Handlers for Tables ---
  handleUserAction({ action, item }: { action: string, item: AdminUser }) {
    switch (action) {
      case 'editUser': this.openEditUserModal(item); break;
      case 'toggleUserStatus': this.toggleUserStatus(item); break;
      case 'toggleVerified': this.toggleVerifiedStatus(item); break;
      case 'deleteUser': this.deleteUser(item.id); break;
    }
  }

  handleRoleAction({ action, item }: { action: string, item: AdminRole }) {
    switch (action) {
      case 'editRole': this.openEditRoleModal(item); break;
      case 'deleteRole': this.deleteRole(item.id); break;
    }
  }

  // --- Role Management Methods ---
  openAddRoleModal() {
    const newPermissions = this.featuresList.reduce((acc, feature) => {
      acc[feature] = { create: false, read: false, update: false, delete: false };
      return acc;
    }, {} as { [feature: string]: PermissionSet });

    this.editingRole.set({ id: -1, name: '', permissions: newPermissions });
    this.roleFormError.set(null);
    this.showRoleModal.set(true);
  }

  openEditRoleModal(role: AdminRole) {
    const permissionsCopy = JSON.parse(JSON.stringify(role.permissions));
    this.editingRole.set({ ...role, permissions: permissionsCopy });
    this.roleFormError.set(null);
    this.showRoleModal.set(true);
  }

  closeRoleModal() {
    this.showRoleModal.set(false);
    this.editingRole.set(null);
  }

  mapApiPagesToPermissions(pages: any[]) {
  const permissions = this.featuresList.reduce((acc, feature) => {
    acc[feature] = { create: false, read: false, update: false, delete: false };
    return acc;
  }, {} as { [key: string]: PermissionSet });

  for (const page of pages) {
    const feature = this.featuresList.find(
      f => f.replace(/\s+/g, '').toLowerCase() === page.pageName.toLowerCase()
    );

    if (!feature) continue;

    switch (page.accessLevel) {
      case 'read':
        permissions[feature].read = true;
        break;

      case 'write':
        permissions[feature].read = true;
        permissions[feature].update = true;
        break;

      case 'full':
        permissions[feature] = {
          create: true,
          read: true,
          update: true,
          delete: true,
        };
        break;
    }
  }

  return permissions;
}


  mapPermissionsToPages(role: AdminRole) {
    const pages = [];

    for (const feature of Object.keys(role.permissions)) {
      const perms = role.permissions[feature];

      // find pageId by feature name
      const page = this.pagesList.find(p => p.name.toLowerCase() === feature.replace(" ","").toLowerCase());
      if (!page) continue;

      let accessLevel: 'read' | 'write' | 'full' | null = null;

      if (perms.create && perms.read && perms.update && perms.delete) {
        accessLevel = 'full';
      } else if (perms.read || perms.update ||  perms.create) {
        accessLevel = 'write';
      } else if (perms.read) {
        accessLevel = 'read';
      }

      if (accessLevel) {
        pages.push({
          pageId: page.id,
          accessLevel,
        });
      }
    }

    return pages;
  }


saveRole() {
  const role = this.editingRole();
  if (!role || !role.name.trim()) {
    this.roleFormError.set('Role name is required.');
    return;
  }

  const pages = this.mapPermissionsToPages(role);

  if (!pages.length) {
    Swal.fire(
      'Validation error',
      'At least one page permission is required',
      'warning'
    );
    return;
  }

  const payload = {
    name: role.name,
    description: role.name,
    isAppRole: false,
    isAdminRole: true,
    pages,
  };

  // ======================
  // CREATE ROLE
  // ======================
  if (role.id === -1) {
    this.api.createRole(payload).subscribe({
      next: () => {
        Swal.fire('Success', 'Role created successfully', 'success');
        this.closeRoleModal();
        this.loadAdminRoles();
      },
      error: (err) => {
        Swal.fire(
          'Error',
          err.error?.message || 'Failed to create role',
          'error'
        );
      },
    });
    return;
  }

  // ======================
  // UPDATE ROLE
  // ======================
  this.api.updateRole(role.id, payload).subscribe({
    next: () => {
      Swal.fire('Success', 'Role updated successfully', 'success');
      this.closeRoleModal();
      this.loadAdminRoles();
    },
    error: (err) => {
      Swal.fire(
        'Error',
        err.error?.message || 'Failed to update role',
        'error'
      );
    },
  });
}


  deleteRole(roleId: number) {
    if (this.allAdminUsers().some(u => u.roleId === roleId)) {
      Swal.fire(
        'Action blocked',
        'This role is assigned to one or more admin users.',
        'warning'
      );
      return;
    }

    Swal.fire({
      title: 'Delete Role?',
      text: 'This action cannot be undone.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete',
    }).then(result => {
      if (!result.isConfirmed) return;

      this.api.deleteRole(roleId).subscribe({
        next: () => {
          Swal.fire('Deleted', 'Role deleted successfully', 'success');
          this.loadAdminRoles();
        },
        error: () => {
          Swal.fire('Error', 'Failed to delete role', 'error');
        },
      });
    });
  }


  togglePermission(feature: string, permission: keyof PermissionSet) {
    this.editingRole.update(role => {
      if (role) {
        role.permissions[feature][permission] = !role.permissions[feature][permission];
      }
      return role;
    });
  }

  toggleAllPermissions(feature: string, event: Event) {
    const checked = (event.target as HTMLInputElement).checked;
    this.editingRole.update(role => {
      if (role) {
        role.permissions[feature] = { create: checked, read: checked, update: checked, delete: checked };
      }
      return role;
    });
  }

  updateRoleName(name: string): void {
    this.editingRole.update(r => r ? { ...r, name } : null);
  }

  // --- User Management Methods ---
  openAddUserModal() {
    this.editingUser.set({ id: -1, fullName: '', email: '', password: '', roleId: this.allAdminRoles()[0]?.id || 0, status: 'Active' });
    this.userFormError.set(null);
    this.showUserModal.set(true);
  }

  openEditUserModal(user: AdminUser) {
    this.editingUser.set({ ...user, fullName: user.fullName ?? '', password: '' }); // Clear password for edit form
    this.userFormError.set(null);
    this.showUserModal.set(true);
  }

  closeUserModal() {
    this.showUserModal.set(false);
    this.editingUser.set(null);
  }

saveUser() {
  const user = this.editingUser();
  if (!user) return;

  if (!user.email.trim()) {
    this.userFormError.set('Email is required.');
    return;
  }

  if (!/^\S+@\S+\.\S+$/.test(user.email)) {
    this.userFormError.set('Please enter a valid email address.');
    return;
  }

  // ======================
  // CREATE USER
  // ======================
  if (user.id === -1) {
    if (!user.password) {
      this.userFormError.set('Password is required for new users.');
      return;
    }

    if (!user.fullName?.trim()) {
      this.userFormError.set('Full name is required.');
      return;
    }

    const payload = {
      fullName: user.fullName.trim(),
      email: user.email,
      password: user.password,
      roleId: user.roleId,
    };

    this.api.createAdminUser(payload).subscribe({
      next: () => {
        Swal.fire('Success', 'Admin user created successfully', 'success');
        this.closeUserModal();
        this.loadAdminUsers();
      },
      error: (err) => {
        Swal.fire(
          'Error',
          err.error?.message || 'Failed to create admin user',
          'error'
        );
      },
    });

    return;
  }

  // ======================
  // UPDATE USER
  // ======================
  const updatePayload: any = {
    roleId: user.roleId,
    ...(user.fullName?.trim() && {fullName: user.fullName.trim()}),
  };

  if (user.password) {
    updatePayload.password = user.password;
  }

  this.api.updateAdminUser(user.id, updatePayload).subscribe({
    next: () => {
      Swal.fire('Success', 'Admin user updated successfully', 'success');
      this.closeUserModal();
      this.loadAdminUsers();
    },
    error: (err) => {
      Swal.fire(
        'Error',
        err.error?.message || 'Failed to update admin user',
        'error'
      );
    },
  });
}



deleteUser(userId: number) {
  Swal.fire({
    title: 'Delete admin user?',
    text: 'This action cannot be undone.',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Delete',
  }).then(result => {
    if (!result.isConfirmed) return;

    this.api.deleteAdminUser(userId).subscribe({
      next: () => {
        Swal.fire('Deleted', 'Admin user deleted', 'success');
        this.loadAdminUsers();
      },
      error: () => {
        Swal.fire('Error', 'Failed to delete admin user', 'error');
      },
    });
  });
}


toggleUserStatus(user: AdminUser) {
  const action = user.status === 'Active' ? 'Deactivate' : 'Activate';

  Swal.fire({
    title: `${action} user?`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: action,
  }).then(result => {
    if (!result.isConfirmed) return;

    this.api.deactivateAdminUser(user.id).subscribe({
      next: () => {
        Swal.fire('Success', `User ${action.toLowerCase()}d`, 'success');
        this.loadAdminUsers();
      },
      error: () => {
        Swal.fire('Error', 'Failed to update user status', 'error');
      },
    });
  });
}


toggleVerifiedStatus(user: AdminUser) {
  const action = user.isVerified ? 'Unverify' : 'Verify';

  Swal.fire({
    title: `${action} user?`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: action,
  }).then(result => {
    if (!result.isConfirmed) return;

    this.api.toggleUserVerified(user.id).subscribe({
      next: () => {
        Swal.fire('Success', `User ${action.toLowerCase()}d`, 'success');
        this.loadAdminUsers();
      },
      error: () => {
        Swal.fire('Error', 'Failed to update verified status', 'error');
      },
    });
  });
}


  updateUserFullName(fullName: string): void {
    this.editingUser.update(u => u ? { ...u, fullName } : null);
  }

  updateUserEmail(email: string): void {
    this.editingUser.update(u => u ? { ...u, email } : null);
  }

  updateUserPassword(password: string): void {
    this.editingUser.update(u => u ? { ...u, password } : null);
  }

  updateUserRole(roleId: string): void {
    this.editingUser.update(u => u ? { ...u, roleId: +roleId } : null);
  }
}
