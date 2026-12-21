
import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { SidebarComponent } from './sidebar/sidebar.component';
import { HeaderComponent } from './header/header.component';
import { ImpersonationService } from '../../services/impersonation.service';
import { SidebarService } from '../../services/sidebar.service';

@Component({
  selector: 'app-admin-layout',
  templateUrl: './admin-layout.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, SidebarComponent, HeaderComponent, CommonModule],
})
export class AdminLayoutComponent {
  impersonationService = inject(ImpersonationService);
  sidebarService = inject(SidebarService);

  @HostListener('document:keydown.escape') closeMobileMenu() { this.sidebarService.closeMobile(); }
  @HostListener('window:resize') onResize() { if(window.innerWidth>=1024)this.sidebarService.closeMobile(); }
}
