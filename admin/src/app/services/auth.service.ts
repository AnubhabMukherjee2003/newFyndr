import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, switchMap, tap } from 'rxjs';
import { ResolverService } from './resolver.service';

interface LoginResponse {
  accessToken: string;
}

interface CurrentUser {
  id: string;
  name: string;
  email?: string;
  role: 'USER' | 'ADMIN';
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private router = inject(Router);
  private resolverService = inject(ResolverService);
  
  isAuthenticated = signal<boolean>(false);
  currentUser = signal<CurrentUser | null>(null);

  constructor() {
    this.initializeAuth();
  }

  private initializeAuth(): void {
    const token = localStorage.getItem('accessToken');
    const user = localStorage.getItem('adminUser');

    if (token && user) {
      try {
        const parsed = JSON.parse(user) as CurrentUser;
        if (parsed.role === 'ADMIN') {
          this.isAuthenticated.set(true);
          this.currentUser.set(parsed);
        } else {
          this.logout();
        }
      } catch {
        this.logout();
      }
    }
  }

  login(email: string, password: string): Observable<CurrentUser> {
    return this.resolverService.login({ email, password }).pipe(
      switchMap((response: LoginResponse) => {
        localStorage.setItem('accessToken', response.accessToken);
        return this.resolverService.getMe().pipe(
          tap((user: CurrentUser) => {
            if (user.role !== 'ADMIN') {
              localStorage.removeItem('accessToken');
              localStorage.removeItem('adminUser');
              throw new Error('Admin access is required');
            }
            localStorage.setItem('adminUser', JSON.stringify(user));
            this.isAuthenticated.set(true);
            this.currentUser.set(user);
          }),
        );
      }),
    );
  }

  logout(): void {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('adminUser');
    localStorage.removeItem('token');
    localStorage.removeItem('user');

    this.isAuthenticated.set(false);
    this.currentUser.set(null);

    this.router.navigate(['/login']);
  }
}
