
import { Injectable, signal, inject } from '@angular/core';
import { Router } from '@angular/router';

// Moved User interface here to break circular dependency
export interface User {
  id: number;
  name: string;
  email: string;
  role: 'Founder' | 'Co-Founder' | 'Investor';
  status: 'Active' | 'Inactive' | 'Suspended' | 'Banned';
  avatar: string;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable({
  providedIn: 'root',
})
export class ImpersonationService {
  private router = inject(Router);
  impersonatingUser = signal<User | null>(null);

  startImpersonation(user: User): void {
    this.impersonatingUser.set(user);
    // Navigate to the dashboard to simulate logging in as the user
    this.router.navigate(['/admin/dashboard']);
  }

  stopImpersonation(): void {
    this.impersonatingUser.set(null);
    // Navigate back to the user list after stopping
    this.router.navigate(['/admin/user-management']);
  }
}
