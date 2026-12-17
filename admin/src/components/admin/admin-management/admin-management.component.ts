
import { ChangeDetectionStrategy, Component, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableComponent } from '../shared/table/table.component';
import { Column } from '../shared/table/column.model';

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
  email: string;
  password?: string; // Only for creation/update
  roleId: number;
  status: 'Active' | 'Inactive';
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
  allAdminRoles = signal<AdminRole[]>([
    {
      id: 1,
      name: 'Super Admin',
      permissions: this.featuresList.reduce((acc, feature) => {
        acc[feature] = { create: true, read: true, update: true, delete: true };
        return acc;
      }, {} as { [feature: string]: PermissionSet })
    },
    {
      id: 2,
      name: 'Content Manager',
      permissions: this.featuresList.reduce((acc, feature) => {
        const canAccess = ['CMS', 'Category Master', 'Role Master', 'Skill Master', 'Stage Master'].includes(feature);
        acc[feature] = { create: canAccess, read: true, update: canAccess, delete: false };
        if (feature === 'Dashboard') {
          acc[feature].read = true;
        }
        return acc;
      }, {} as { [feature: string]: PermissionSet })
    }
  ]);
  showRoleModal = signal(false);
  editingRole = signal<AdminRole | null>(null);
  roleFormError = signal<string | null>(null);

  // --- Users State ---
  allAdminUsers = signal<AdminUser[]>([
    { id: 1, email: 'super@admin.com', roleId: 1, status: 'Active' },
    { id: 2, email: 'content@admin.com', roleId: 2, status: 'Active' },
    { id: 3, email: 'inactive@admin.com', roleId: 2, status: 'Inactive' },
  ]);
  showUserModal = signal(false);
  editingUser = signal<AdminUser | null>(null);
  userFormError = signal<string | null>(null);

  // --- Computed Values ---
  getRoleName = (roleId: number) => this.allAdminRoles().find(r => r.id === roleId)?.name || 'Unknown Role';

  usersTableData = computed(() => {
    return this.allAdminUsers().map(user => ({
      ...user,
      roleName: this.getRoleName(user.roleId)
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
      header: 'Actions',
      field: 'id',
      type: 'text', // not used for rendering
      actions: [
        { label: () => 'Edit', action: 'editUser', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fill-rule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clip-rule="evenodd" /></svg>', class: 'text-gray-700 hover:bg-gray-100' },
        { label: (item: AdminUser) => item.status === 'Active' ? 'Deactivate' : 'Activate', action: 'toggleUserStatus', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 9a1 1 0 000 2h6a1 1 0 100-2H7z" clip-rule="evenodd" /></svg>', class: 'text-gray-700 hover:bg-gray-100' },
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

  // --- Action Handlers for Tables ---
  handleUserAction({ action, item }: { action: string, item: AdminUser }) {
    switch (action) {
      case 'editUser': this.openEditUserModal(item); break;
      case 'toggleUserStatus': this.toggleUserStatus(item); break;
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

  saveRole() {
    const role = this.editingRole();
    if (!role || !role.name.trim()) {
      this.roleFormError.set('Role name is required.');
      return;
    }

    if (role.id === -1) { // New Role
      const newRole: AdminRole = {
        ...role,
        id: Math.max(0, ...this.allAdminRoles().map(r => r.id)) + 1,
      };
      this.allAdminRoles.update(roles => [...roles, newRole]);
    } else { // Update Role
      this.allAdminRoles.update(roles => 
        roles.map(r => r.id === role.id ? role : r)
      );
    }
    this.closeRoleModal();
  }

  deleteRole(roleId: number) {
    if (this.allAdminUsers().some(u => u.roleId === roleId)) {
        alert('Cannot delete role. It is currently assigned to one or more admin users.');
        return;
    }
    if (confirm('Are you sure you want to delete this role?')) {
      this.allAdminRoles.update(roles => roles.filter(r => r.id !== roleId));
    }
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
    this.editingUser.set({ id: -1, email: '', password: '', roleId: this.allAdminRoles()[0]?.id || 0, status: 'Active' });
    this.userFormError.set(null);
    this.showUserModal.set(true);
  }

  openEditUserModal(user: AdminUser) {
    this.editingUser.set({ ...user, password: '' }); // Clear password for edit form
    this.userFormError.set(null);
    this.showUserModal.set(true);
  }

  closeUserModal() {
    this.showUserModal.set(false);
    this.editingUser.set(null);
  }

  saveUser() {
    const user = this.editingUser();
    if (!user || !user.email.trim()) {
      this.userFormError.set('Email is required.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(user.email)) {
        this.userFormError.set('Please enter a valid email address.');
        return;
    }
    if (user.id === -1 && !user.password) { // New user requires password
        this.userFormError.set('Password is required for new users.');
        return;
    }
    
    if (user.id === -1) { // New User
      const newUser: AdminUser = {
        id: Math.max(0, ...this.allAdminUsers().map(u => u.id)) + 1,
        email: user.email,
        roleId: user.roleId,
        status: 'Active'
      };
      this.allAdminUsers.update(users => [...users, newUser]);
    } else { // Update User
      this.allAdminUsers.update(users => users.map(u => {
        if (u.id === user.id) {
          return { ...u, email: user.email, roleId: user.roleId };
        }
        return u;
      }));
    }
    this.closeUserModal();
  }

  deleteUser(userId: number) {
    if (confirm('Are you sure you want to delete this admin user?')) {
      this.allAdminUsers.update(users => users.filter(u => u.id !== userId));
    }
  }

  toggleUserStatus(user: AdminUser) {
    this.allAdminUsers.update(users => 
      users.map(u => 
        u.id === user.id ? { ...u, status: u.status === 'Active' ? 'Inactive' : 'Active' } : u
      )
    );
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
