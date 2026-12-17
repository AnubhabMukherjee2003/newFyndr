
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SafeHtmlPipe } from '../../../pipes/safe-html.pipe';
import { ResolverService } from '@/src/app/services/resolver.service';
import Swal from 'sweetalert2';

export interface Package {
  id: number;
  name: string;
  priceMonthly: number;
  priceYearly: number;
  swipeLimit: number | 'Unlimited';
  interestLimit: number | 'Unlimited';
  roles: number[];
  features: Array<string | {code: string; value: number}>;
  priorityWeight: number;
  status: 'Active' | 'Inactive';
  createdAt: Date;
  updatedAt: Date;
}

export interface Discount {
  id: number;
  code: string;
  type: 'Percentage' | 'Fixed Amount';
  value: number;
  appliesToPackageIds: number[];
  expiryDate: Date;
  status: 'Active' | 'Inactive';
}


@Component({
  selector: 'app-package-system',
  templateUrl: './package-system.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, SafeHtmlPipe],
})
export class PackageSystemComponent {
  // --- Package State ---
  availableRoles = signal<any[]>([]);
  availableFeatures = signal<any[]>([]);
  allPackages = signal<Package[]>([]);
  searchTerm = signal('');
  showAddModal = signal(false);
  showEditModal = signal(false);
  openActionMenu = signal<number | null>(null);
  newPackage = signal<Partial<Package>>({});
  editingPackage = signal<Package | null>(null);
  formError = signal<string | null>(null);

  // --- Discount State ---
  allDiscounts = signal<Discount[]>([
    { id: 1, code: 'SUMMER20', type: 'Percentage', value: 20, appliesToPackageIds: [2, 3], expiryDate: new Date('2024-08-31'), status: 'Active' },
    { id: 2, code: 'NEWUSER10', type: 'Fixed Amount', value: 10, appliesToPackageIds: [2, 3, 4], expiryDate: new Date('2024-12-31'), status: 'Active' },
    { id: 3, code: 'EXPIRED', type: 'Percentage', value: 15, appliesToPackageIds: [3], expiryDate: new Date('2023-12-31'), status: 'Inactive' },
  ]);
  showDiscountsModal = signal(false);
  showAddEditDiscountModal = signal(false);
  editingDiscount = signal<Discount | null>(null);
  newDiscount = signal<Partial<Discount>>({});
  discountFormError = signal<string | null>(null);
  openDiscountActionMenu = signal<number | null>(null);

  actionIcons = {
    edit: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fill-rule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clip-rule="evenodd" /></svg>',
    toggleStatus: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 9a1 1 0 000 2h6a1 1 0 100-2H7z" clip-rule="evenodd" /></svg>',
    delete: '<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h--3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" /></svg>'
  };

  filteredPackages = computed(() => {
    const term = this.searchTerm().toLowerCase();
    return this.allPackages().filter(p => p.name.toLowerCase().includes(term));
  });

  constructor(private api: ResolverService) {

  }
  ngOnInit() {
    this.loadRoles();
    this.loadFeatures();
    this.loadPackages();

  }
  loadFeatures() {
    this.api.getFeatures().subscribe({
      next: features => {
        // Filter out system features (price, limits, etc.)
        const userFeatures = features.filter(f => 
          !['monthly_price', 'yearly_price', 'swipe_limit', 'interest_limit', 'discovery_weight'].includes(f.code)
        );
        this.availableFeatures.set(userFeatures);
      },
      error: () => {
        alert('Failed to load features');
      }
    });
  }
  loadRoles() {
    this.api.getUserRoles().subscribe({
      next: roles => {
        this.availableRoles.set(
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
  loadPackages() {


    this.api.getPackages().subscribe({
      next: (res) => {
        const mapped: any = res.map(p => ({
          id: p.id,
          name: p.name,
          priceMonthly: Number(
            p.planFeatures.find(f => f.feature.code === 'monthly_price')
              ?.overrideValue ?? 0
          ),
          priceYearly: Number(
            p.planFeatures.find(f => f.feature.code === 'yearly_price')
              ?.overrideValue ?? 0
          ),
          swipeLimit:
            Number(
              p.planFeatures.find(f => f.feature.code === 'swipe_limit')
                ?.overrideValue ?? 0
            ) || 'Unlimited',
          interestLimit:
            Number(
              p.planFeatures.find(f => f.feature.code === 'interest_limit')
                ?.overrideValue ?? 0
            ) || 'Unlimited',
          priorityWeight:
            Number(
              p.planFeatures.find(f => f.feature.code === 'discovery_weight')
                ?.overrideValue ?? 1
            ),
          roles: p.planRoles ? p.planRoles.map((item) => item.roleId) : [],
          features: p.planFeatures
            .filter(f => 
              f.isEnabled && 
              !['monthly_price', 'yearly_price', 'swipe_limit', 'interest_limit', 'discovery_weight'].includes(f.feature.code)
            )
            .map(f => {
              if (f.feature.type === 'numeric' && f.overrideValue) {
                return { code: f.feature.code, value: Number(f.overrideValue) };
              }
              return f.feature.code;
            }),
          status: p.isActive ? 'Active' : 'Inactive',
          createdAt: new Date(p.createdAt * 1000),
          updatedAt: p.updatedAt
            ? new Date(p.updatedAt * 1000)
            : new Date(),
        }));

        this.allPackages.set(mapped);
      },
      error: () => Swal.fire('Error', 'Failed to load packages', 'error'),
    });
  }


  getPackageName(id: number): string {
    return this.allPackages().find(p => p.id === id)?.name || 'Unknown';
  }

  getFeatureName(code: string): string {
    return this.availableFeatures().find(f => f.code === code)?.name || code;
  }

  getRoleName(roleId: number): string {
    return this.availableRoles().find(r => r.id === roleId)?.name || 'Unknown';
  }

  // --- Package Methods ---
  toggleActionMenu(pkgId: number) { this.openActionMenu.update(current => (current === pkgId ? null : pkgId)); }
  onAction(action: string, item: Package) { this.handleAction(action, item); this.openActionMenu.set(null); }
  handleAction(action: string, item: Package) {
    if (action === 'edit') this.openEditModal(item);
    if (action === 'toggleStatus') this.toggleStatus(item);
    if (action === 'delete') this.deletePackage(item);
  }
  openAddModal() {
    this.newPackage.set({ name: '', priceMonthly: 0, priceYearly: 0, swipeLimit: 0, interestLimit: 0, roles: [], features: [], priorityWeight: 1 });
    this.formError.set(null); this.showAddModal.set(true);
  }
  saveNewPackage() {
    const p = this.newPackage();

    if (!p.name) {
      this.formError.set('Package name is required');
      return;
    }

    const payload = {
      name: p.name,
      monthlyPrice: p.priceMonthly,
      yearlyPrice: p.priceYearly,
      swipeLimit: p.swipeLimit === 'Unlimited' ? 0 : p.swipeLimit,
      interestLimit: p.interestLimit === 'Unlimited' ? 0 : p.interestLimit,
      discoveryWeight: p.priorityWeight,
      featureCodes: p.features || [],
      roleIds: p.roles || []
    };

    Swal.fire({ title: 'Saving...', didOpen: () => Swal.showLoading() });

    this.api.createPackage(payload).subscribe({
      next: () => {
        Swal.fire('Saved', 'Package created', 'success');
        this.showAddModal.set(false);
        this.loadPackages();
      },
      error: (e) =>
        Swal.fire('Error', e.error?.message || 'Create failed', 'error'),
    });
  }

  openEditModal(pkg: Package) {
    this.editingPackage.set({ ...pkg, roles: [...pkg.roles], features: [...pkg.features] });
    this.formError.set(null); this.showEditModal.set(true);
  }
  updatePackage() {
    const p = this.editingPackage();

    if (!p?.name) {
      this.formError.set('Package name cannot be empty');
      return;
    }

    Swal.fire({ title: 'Updating...', didOpen: () => Swal.showLoading() });

    this.api.updatePackage(p.id, {
      name: p.name,
      monthlyPrice: p.priceMonthly,
    }).subscribe({
      next: () => {
        Swal.fire('Updated', 'Package updated', 'success');
        this.showEditModal.set(false);
        this.loadPackages();
      },
      error: () => Swal.fire('Error', 'Update failed', 'error'),
    });
  }

  toggleStatus(pkg: Package) {
    Swal.fire({
      title: 'Deactivate package?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Deactivate',
    }).then(r => {
      if (!r.isConfirmed) return;

      this.api.deactivatePackage(pkg.id).subscribe({
        next: () => {
          Swal.fire('Updated', 'Package deactivated', 'success');
          this.loadPackages();
        },
      });
    });
  }
  deletePackage(pkg: Package) {
    Swal.fire({
      title: `Delete ${pkg.name}?`,
      text: 'This action is irreversible',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Delete',
    }).then(r => {
      if (!r.isConfirmed) return;

      this.api.deletePackage(pkg.id).subscribe({
        next: () => {
          Swal.fire('Deleted', 'Package removed', 'success');
          this.loadPackages();
        },
      });
    });
  }
  updatePackageProperty(isEdit: boolean, property: keyof Omit<Package, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'roles' | 'features'>, value: any) {
    let finalValue: string | number | 'Unlimited' = value;
    if (['priceMonthly', 'priceYearly', 'priorityWeight'].includes(property)) { finalValue = +value; }
    else if (['swipeLimit', 'interestLimit'].includes(property)) { finalValue = +value === 0 ? 'Unlimited' : +value; }
    if (isEdit) { this.editingPackage.update(pkg => (pkg ? { ...pkg, [property]: finalValue } : null)); }
    else { this.newPackage.update(pkg => ({ ...pkg, [property]: finalValue })); }
  }
  toggleRole(roleId: number, type: 'new' | 'edit') {
    const target = type === 'edit' ? this.editingPackage : this.newPackage;

    target.update(pkg => {
      if (!pkg) return pkg as any;

      const roles = [...(pkg.roles ?? [])];
      const index = roles.indexOf(roleId);

      if (index > -1) {
        roles.splice(index, 1);
      } else {
        roles.push(roleId);
      }

      return {
        ...pkg,
        roles,
      };
    });
  }
  toggleFeature(featureCode: string, type: 'new' | 'edit', value?: number) {
    const feature = this.availableFeatures().find(f => f.code === featureCode);
    if (!feature) return;

    if (type === 'new') {
      this.newPackage.update(p => {
        const features = p.features ?? [];
        const index = features.findIndex(f => 
          typeof f === 'string' ? f === featureCode : f.code === featureCode
        );
        
        if (index > -1) {
          features.splice(index, 1);
        } else {
          if (feature.type === 'numeric') {
            features.push({ code: featureCode, value: value ?? 1 });
          } else {
            features.push(featureCode);
          }
        }
        return {...p, features};
      });
    } else {
      this.editingPackage.update(p => {
        if (!p) return p;
        const features = [...p.features];
        const index = features.findIndex(f => 
          typeof f === 'string' ? f === featureCode : f.code === featureCode
        );
        
        if (index > -1) {
          features.splice(index, 1);
        } else {
          if (feature.type === 'numeric') {
            features.push({ code: featureCode, value: value ?? 1 });
          } else {
            features.push(featureCode);
          }
        }
        return {...p, features};
      });
    }
  }

  updateFeatureValue(featureCode: string, value: number, type: 'new' | 'edit') {
    if (type === 'new') {
      this.newPackage.update(p => {
        const features = p.features ?? [];
        const index = features.findIndex(f => 
          typeof f === 'object' && f.code === featureCode
        );
        if (index > -1) {
          features[index] = { code: featureCode, value };
        }
        return {...p, features};
      });
    } else {
      this.editingPackage.update(p => {
        if (!p) return p;
        const features = [...p.features];
        const index = features.findIndex(f => 
          typeof f === 'object' && f.code === featureCode
        );
        if (index > -1) {
          features[index] = { code: featureCode, value };
        }
        return {...p, features};
      });
    }
  }

  getFeatureValue(featureCode: string, pkg: Partial<Package>): number {
    const feature = pkg.features?.find(f => 
      typeof f === 'object' && f.code === featureCode
    );
    return typeof feature === 'object' ? feature.value : 1;
  }

  isFeatureEnabled(featureCode: string, pkg: Partial<Package>): boolean {
    return pkg.features?.some(f => 
      typeof f === 'string' ? f === featureCode : f.code === featureCode
    ) ?? false;
  }

  onSearch(event: Event) { this.searchTerm.set((event.target as HTMLInputElement).value); }

  // --- Discount Methods ---
  toggleDiscountActionMenu(id: number) { this.openDiscountActionMenu.update(current => (current === id ? null : id)); }
  onDiscountAction(action: string, item: Discount) {
    if (action === 'edit') this.openEditDiscountModal(item);
    if (action === 'toggleStatus') this.toggleDiscountStatus(item);
    if (action === 'delete') this.deleteDiscount(item);
    this.openDiscountActionMenu.set(null);
  }
  openAddDiscountModal() {
    this.editingDiscount.set(null);
    this.newDiscount.set({ code: '', type: 'Percentage', value: 10, appliesToPackageIds: [], expiryDate: new Date(), status: 'Active' });
    this.discountFormError.set(null);
    this.showAddEditDiscountModal.set(true);
  }
  openEditDiscountModal(discount: Discount) {
    this.newDiscount.set({});
    this.editingDiscount.set({ ...discount, appliesToPackageIds: [...discount.appliesToPackageIds] });
    this.discountFormError.set(null);
    this.showAddEditDiscountModal.set(true);
  }
  saveDiscount() {
    const discountData = this.editingDiscount() || this.newDiscount();
    if (!discountData.code || !discountData.value || !discountData.expiryDate) {
      this.discountFormError.set('Code, Value, and Expiry Date are required.'); return;
    }
    if (this.editingDiscount()) {
      this.allDiscounts.update(discounts => discounts.map(d => d.id === discountData.id ? this.editingDiscount()! : d));
    } else {
      const newDiscount: Discount = {
        id: Math.max(0, ...this.allDiscounts().map(d => d.id)) + 1,
        ...this.newDiscount()
      } as Discount;
      this.allDiscounts.update(discounts => [...discounts, newDiscount]);
    }
    this.showAddEditDiscountModal.set(false);
  }
  deleteDiscount(discount: Discount) {
    if (confirm(`Are you sure you want to delete discount code "${discount.code}"?`)) {
      this.allDiscounts.update(d => d.filter(i => i.id !== discount.id));
    }
  }
  toggleDiscountStatus(discount: Discount) {
    this.allDiscounts.update(discounts => discounts.map(d => d.id === discount.id ? { ...d, status: d.status === 'Active' ? 'Inactive' : 'Active' } : d));
  }
  updateDiscountProperty(property: keyof Discount, value: any) {
    const target = this.editingDiscount() ? this.editingDiscount : this.newDiscount;
    if (property === 'expiryDate') {
      value = new Date(value);
    }
    target.update(d => ({ ...d, [property]: value }));
  }
  toggleDiscountPackage(packageId: number) {
    const target = this.editingDiscount() ? this.editingDiscount : this.newDiscount;
    target.update(d => {
      const packageIds = d.appliesToPackageIds ? [...d.appliesToPackageIds] : [];
      const index = packageIds.indexOf(packageId);
      if (index > -1) packageIds.splice(index, 1); else packageIds.push(packageId);
      return { ...d, appliesToPackageIds: packageIds };
    });
  }
  getFormattedDate(date: Date): string {
    return date.toISOString().split('T')[0];
  }
}
