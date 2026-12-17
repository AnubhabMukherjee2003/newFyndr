
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SafeHtmlPipe } from '../../../pipes/safe-html.pipe';
import { TableComponent } from '../shared/table/table.component';
import { Column } from '../shared/table/column.model';
import { ResolverService } from '@/src/app/services/resolver.service';
import Swal from 'sweetalert2';

export interface Icon {
  name: string;
  svg: string;
}

export interface Category {
  id: number;
  name: string;
  order: number;
  status: 'Active' | 'Inactive';
  createdAt: Date;
  updatedAt: Date;
}

@Component({
  selector: 'app-category-master',
  templateUrl: './category-master.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, SafeHtmlPipe, TableComponent],
})
export class CategoryMasterComponent {
  availableIcons: Icon[] = [
    { name: 'EV', svg: '<svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>' },
    { name: 'AI', svg: '<svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>' },
    { name: 'SaaS', svg: '<svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14M12 5l7 7-7 7" /></svg>' },
    { name: 'D2C', svg: '<svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg>' },
    { name: 'Fintech', svg: '<svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" /></svg>' }
  ];

  allCategories = signal<Category[]>([
    // { id: 1, name: 'EV', icon: this.availableIcons[0], order: 1, status: 'Active', createdAt: new Date('2024-01-10T09:00:00Z'), updatedAt: new Date('2024-05-15T14:00:00Z') },
    // { id: 2, name: 'AI', icon: this.availableIcons[1], order: 2, status: 'Active', createdAt: new Date('2024-02-20T11:00:00Z'), updatedAt: new Date('2024-05-20T10:30:00Z') },
    // { id: 3, name: 'SaaS', icon: this.availableIcons[2], order: 3, status: 'Inactive', createdAt: new Date('2024-03-05T16:30:00Z'), updatedAt: new Date('2024-04-25T11:00:00Z') },
    // { id: 4, name: 'D2C', icon: this.availableIcons[3], order: 4, status: 'Active', createdAt: new Date('2024-04-12T13:45:00Z'), updatedAt: new Date('2024-05-22T08:20:00Z') },
  ]);

  searchTerm = signal('');

  showAddModal = signal(false);
  showEditModal = signal(false);

  newCategoryName = signal('');
  newCategoryIcon = signal<Icon>(this.availableIcons[0]);
  newCategoryOrder = signal<number | null>(null);
  formError = signal<string | null>(null);

  editingCategory = signal<Category | null>(null);

  columns: Column[] = [
    { header: 'Category', field: 'name', type: 'text' },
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
        { label: (item: Category) => item.status === 'Active' ? 'Deactivate' : 'Activate', action: 'toggleStatus', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 9a1 1 0 000 2h6a1 1 0 100-2H7z" clip-rule="evenodd" /></svg>', class: 'text-gray-700 hover:bg-gray-100' },
        { label: () => 'Delete', action: 'delete', icon: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" /></svg>', class: 'text-red-700 hover:bg-gray-100' },
      ]
    }
  ];

  filteredCategories = computed(() => {
    const term = this.searchTerm().toLowerCase();
    return this.allCategories()
      .filter(cat => cat.name.toLowerCase().includes(term))
      .sort((a, b) => a.order - b.order);
  });

  constructor(private api: ResolverService) {

  }
  ngOnInit() {
    this.loadCategories()
  }
  handleCategoryAction({ action, item }: { action: string, item: Category }) {
    switch (action) {
      case 'edit':
        this.openEditModal(item);
        break;
      case 'toggleStatus':
        this.toggleStatus(item);
        break;
      case 'delete':
        this.deleteCategory(item);
        break;
    }
  }

  openAddModal() {
    this.newCategoryName.set('');
    this.newCategoryIcon.set(this.availableIcons[0]);
    const nextOrder = Math.max(0, ...this.allCategories().map(c => c.order)) + 1;
    this.newCategoryOrder.set(nextOrder);
    this.formError.set(null);
    this.showAddModal.set(true);
  }

  closeAddModal() {
    this.showAddModal.set(false);
  }
  loadCategories() {
  

    this.api.getCategories().subscribe({
      next: (data) => {
        this.allCategories.set(
          data.map((c, index) => ({
            id: c.id,
            name: c.name,
            order: c.displayOrder,
            status: c.isActive ? 'Active' : 'Inactive',
            createdAt: new Date(c.createdAt * 1000),
            updatedAt: c.updatedAt ? new Date(c.updatedAt * 1000) : new Date(),
          }))
        );
      },
      error: () => {
        Swal.fire('Error', 'Failed to load categories', 'error');
      }
    });
  }
  saveNewCategory() {
    const name = this.newCategoryName().trim();
    const order = this.newCategoryOrder();

    if (!name) {
      this.formError.set('Category name is required');
      return;
    }

    this.api.createCategory({ name,order }).subscribe({
      next: () => {
        Swal.fire('Success', 'Category created successfully', 'success');
        this.closeAddModal();
        this.loadCategories()
      },
      error: (err) => {
        Swal.fire('Error', err.error?.error?.message || 'Failed to create category', 'error');
      }
    });
  }


  openEditModal(category: Category) {
    this.editingCategory.set({ ...category });
    this.formError.set(null);
    this.showEditModal.set(true);
  }

  closeEditModal() {
    this.showEditModal.set(false);
    this.editingCategory.set(null);
  }

  updateCategory() {
    const cat = this.editingCategory();

    if (!cat?.name.trim()) {
      this.formError.set('Category name cannot be empty');
      return;
    }

    this.api.updateCategory(cat.id, { name: cat.name }).subscribe({
      next: () => {
        Swal.fire('Updated', 'Category updated successfully', 'success');
        this.closeEditModal();
        this.loadCategories()
      },
      error: (err) => {
        Swal.fire('Error', err.error?.error?.message || 'Update failed', 'error');
      }
    });
  }


  updateEditingCategory(field: keyof Omit<Category, 'id' | 'createdAt' | 'updatedAt' | 'status'>, value: string | number | Icon) {
    this.editingCategory.update(cat => {
      if (cat) {
        return { ...cat, [field]: value };
      }
      return null;
    });
  }

 toggleStatus(category: Category) {
    const isDeactivating = category.status === 'Active';

    Swal.fire({
      title: isDeactivating ? 'Deactivate Category?' : 'Activate Category?',
      text: isDeactivating
        ? 'This role will no longer be usable.'
        : 'This role will be activated.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: isDeactivating ? 'Deactivate' : 'Activate',
    }).then(result => {
      if (!result.isConfirmed) return;

      const request$ = isDeactivating
        ? this.api.deactivateCategory(category.id)
        : this.api.updateCategory(category.id, { isActive: true });

      request$.subscribe({
        next: () => {
          Swal.fire(
            'Success',
            `Category ${isDeactivating ? 'deactivated' : 'activated'} successfully`,
            'success'
          );
          this.loadCategories();
        },
        error: () => {
          Swal.fire('Error', 'Failed to update category status', 'error');
        }
      });
    });
  }


  deleteCategory(category: Category) {
    Swal.fire({
      title: 'Delete category?',
      text: 'This action cannot be undone',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      confirmButtonText: 'Delete'
    }).then(result => {
      if (!result.isConfirmed) return;

      this.api.deleteCategory(category.id).subscribe({
        next: () => {
          Swal.fire('Deleted', 'Category deleted successfully', 'success');
          this.loadCategories()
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
