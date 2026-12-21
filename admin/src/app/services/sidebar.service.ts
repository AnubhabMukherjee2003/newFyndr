import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class SidebarService {
  isCollapsed = signal<boolean>(false);
  mobileOpen = signal(false);

  toggleMobile(): void { this.mobileOpen.update(open=>!open); }
  closeMobile(): void { this.mobileOpen.set(false); }

  constructor() {
    // Check localStorage for persisted state on initialization
    if (typeof window !== 'undefined') {
        const collapsed = localStorage.getItem('sidebarCollapsed') === 'true';
        this.isCollapsed.set(collapsed);
    }
  }

  toggle(): void {
    this.isCollapsed.update(v => !v);
    if (typeof window !== 'undefined') {
        localStorage.setItem('sidebarCollapsed', this.isCollapsed().toString());
    }
  }
}
