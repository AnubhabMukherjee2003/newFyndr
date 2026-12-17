
import { ChangeDetectionStrategy, Component, computed, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ResolverService } from '../../../services/resolver.service';

// Local interfaces to avoid importing from other components
export interface User {
  id: number;
  fullName: string;
  email: string;
  phone?: string;
  isActive: boolean;
  isVerified: boolean;
  roles?: Array<{id: number; name: string}>;
}

export interface Package {
  id: number;
  name: string;
}

export interface UserSubscription {
  id: number;
  userId: number;
  planId: number;
  startedAt: number;
  expiresAt: number;
  status: string;
  user?: User;
  plan?: Package;
}


@Component({
  selector: 'app-subscription',
  templateUrl: './subscription.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
})
export class SubscriptionComponent implements OnInit {
  private api = inject(ResolverService);

  allUsers = signal<User[]>([]);
  allPackages = signal<Package[]>([]);
  allSubscriptions = signal<UserSubscription[]>([]);
  eligibleUsers = signal<User[]>([]);

  searchTerm = signal('');
  
  // State for "Manage Existing Subscription" Modal
  showManageModal = signal(false);
  managingUser = signal<User | null>(null);
  managingUserSubscription = signal<UserSubscription | undefined | null>(null);

  // State for "Add New Subscription" Modal
  showAddModal = signal(false);
  selectedUserIdForNewSub = signal<number | null>(null);
  addFormError = signal<string | null>(null);
  
  // Shared Modal form state
  selectedPackageId = signal<number | null>(null);
  subscriptionEndDate = signal<string>(''); // YYYY-MM-DD for input[type=date]

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    // Load all users
    this.api.getUsers().subscribe({
      next: (users) => this.allUsers.set(users),
      error: (err) => console.error('Failed to load users:', err)
    });

    // Load packages
    this.api.getPackages().subscribe({
      next: (packages) => {
        const mapped = packages.map(p => ({ id: p.id, name: p.name }));
        this.allPackages.set(mapped);
      },
      error: (err) => console.error('Failed to load packages:', err)
    });

    // Load subscriptions
    this.loadSubscriptions();

    // Load eligible users
    this.loadEligibleUsers();
  }

  loadSubscriptions() {
    this.api.getSubscriptions().subscribe({
      next: (subs) => this.allSubscriptions.set(subs),
      error: (err) => console.error('Failed to load subscriptions:', err)
    });
  }

  loadEligibleUsers() {
    this.api.getEligibleUsers().subscribe({
      next: (users) => this.eligibleUsers.set(users),
      error: (err) => console.error('Failed to load eligible users:', err)
    });
  }

  // Main computed property for the view
  usersWithSubscriptionData = computed(() => {
    const term = this.searchTerm().toLowerCase();
    const subs = this.allSubscriptions();

    return subs
      .filter(s => {
        const user = (s as any).users || (s as any).user;
        if (!user) return false;
        return user.fullName?.toLowerCase().includes(term) || user.email?.toLowerCase().includes(term);
      })
      .map(sub => {
        const user = (sub as any).users || (sub as any).user;
        const plan = (sub as any).plan;
        const expiresAt = sub.expiresAt ? new Date(sub.expiresAt) : undefined;
        const isActive = sub.status === '1' && expiresAt && expiresAt.getTime() > Date.now();

        return {
          id: user?.id,
          fullName: user?.fullName || '',
          email: user?.email || '',
          subscription: sub,
          packageName: plan?.name || 'None',
          subscriptionStatus: isActive ? 'Active' : 'Expired',
          endDate: expiresAt,
        };
      });
  });

  usersWithoutActiveSubscription = computed(() => {
    return this.eligibleUsers();
  });
  
  // --- Manage Existing Subscription Methods ---
  openManageModal(user: any) {
    this.managingUser.set(user);
    const currentSub = this.allSubscriptions().find(s => s.userId === user.id && s.status === '1');
    this.managingUserSubscription.set(currentSub);
    this.selectedPackageId.set(currentSub?.planId ?? this.allPackages()[0]?.id);
    const endDate = currentSub?.expiresAt ? new Date(Number(currentSub.expiresAt) * 1000) : new Date(new Date().setFullYear(new Date().getFullYear() + 1));
    this.subscriptionEndDate.set(this.formatDateForInput(endDate));
    this.showManageModal.set(true);
  }

  closeManageModal() {
    this.showManageModal.set(false);
    this.managingUser.set(null);
    this.managingUserSubscription.set(null);
  }

  saveSubscription() {
    const user = this.managingUser();
    const packageId = this.selectedPackageId();
    const endDate = this.subscriptionEndDate();
    if (!user || !packageId || !endDate) return;

    const existingSub = this.allSubscriptions().find(s => s.userId === user.id && s.status === '1');

    if (existingSub) {
      // Update existing subscription
      const expiresAtTimestamp = Math.floor(new Date(endDate).getTime() / 1000);
      this.api.updateSubscription(existingSub.id, {
        planId: packageId,
        expiresAt: expiresAtTimestamp.toString()
      }).subscribe({
        next: () => {
          this.loadSubscriptions();
          this.closeManageModal();
        },
        error: (err) => {
          console.error('Failed to update subscription:', err);
          alert('Failed to update subscription');
        }
      });
    } else {
      // Create new subscription
      this.api.createSubscription({
        userId: user.id,
        planId: packageId,
        expiresAt: endDate
      }).subscribe({
        next: () => {
          this.loadSubscriptions();
          this.loadEligibleUsers();
          this.closeManageModal();
        },
        error: (err) => {
          console.error('Failed to create subscription:', err);
          alert('Failed to create subscription');
        }
      });
    }
  }
  
  cancelSubscription() {
    const user = this.managingUser();
    if (!user) return;

    const existingSub = this.allSubscriptions().find(s => s.userId === user.id && s.status === '1');
    if (existingSub) {
      if (confirm('Are you sure you want to cancel this subscription?')) {
        this.api.cancelSubscription(existingSub.id).subscribe({
          next: () => {
            this.loadSubscriptions();
            this.loadEligibleUsers();
            this.closeManageModal();
          },
          error: (err) => {
            console.error('Failed to cancel subscription:', err);
            alert('Failed to cancel subscription');
          }
        });
      }
    }
  }

  // --- Add New Subscription Methods ---
  openAddSubscriptionModal() {
    this.addFormError.set(null);
    this.selectedUserIdForNewSub.set(null);
    this.selectedPackageId.set(this.allPackages().length > 0 ? this.allPackages()[0].id : null);
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    this.subscriptionEndDate.set(this.formatDateForInput(nextYear));
    this.showAddModal.set(true);
  }

  closeAddSubscriptionModal() {
    this.showAddModal.set(false);
  }

  saveNewSubscription() {
    this.addFormError.set(null);
    const userId = this.selectedUserIdForNewSub();
    const packageId = this.selectedPackageId();
    const endDate = this.subscriptionEndDate();

    if (!userId) {
      this.addFormError.set('Please select a user.');
      return;
    }
    if (!packageId || !endDate) {
      this.addFormError.set('Please select a package and end date.');
      return;
    }
    
    this.api.createSubscription({
      userId: userId,
      planId: packageId,
      expiresAt: endDate
    }).subscribe({
      next: () => {
        this.loadSubscriptions();
        this.loadEligibleUsers();
        this.closeAddSubscriptionModal();
      },
      error: (err) => {
        console.error('Failed to create subscription:', err);
        this.addFormError.set('Failed to create subscription. Please try again.');
      }
    });
  }

  onSearch(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  private formatDateForInput(date: Date): string {
    return date.toISOString().split('T')[0];
  }
}