
import { Injectable, signal, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { ResolverService } from './resolver.service';

interface LoginResponse {
  token: string;
  user: {
    id: number;
    email: string;
    fullName: string;
    role: string;
  };
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private router = inject(Router);
  private resolverService = inject(ResolverService);
  
  isAuthenticated = signal<boolean>(false);
  currentUser = signal<LoginResponse['user'] | null>(null);

  constructor() {
    this.initializeAuth();
  }

  private initializeAuth(): void {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');
    
    if (token && user) {
      this.isAuthenticated.set(true);
      this.currentUser.set(JSON.parse(user));
    }
  }

  login(email: string, password: string): Observable<LoginResponse> {
    return this.resolverService.adminLogin({ email, password }).pipe(
      tap((response: LoginResponse) => {
        const { token, user } = response;
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        
        this.isAuthenticated.set(true);
        this.currentUser.set(user);
      })
    );
  }

  logout(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    
    this.isAuthenticated.set(false);
    this.currentUser.set(null);
    
    this.router.navigate(['/login']);
  }
}
