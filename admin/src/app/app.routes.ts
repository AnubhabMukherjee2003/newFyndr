
import { Routes } from '@angular/router';
import { LoginComponent } from './components/login/login.component';
import { AdminLayoutComponent } from './components/admin/admin-layout.component';
import { DashboardComponent } from './components/admin/dashboard/dashboard.component';
import { authGuard } from './guards/auth.guard';
import { UserManagementComponent } from './components/admin/user-management/user-management.component';
import { CategoryMasterComponent } from './components/admin/category-master/category-master.component';
import { RoleMasterComponent } from './components/admin/role-master/role-master.component';
import { SkillMasterComponent } from './components/admin/skill-master/skill-master.component';
import { StageMasterComponent } from './components/admin/stage-master/stage-master.component';
import { MatchingRulesComponent } from './components/admin/matching-rules/matching-rules.component';
import { FeatureToggleComponent } from './components/admin/feature-toggle/feature-toggle.component';
import { SubscriptionComponent } from './components/admin/subscription/subscription.component';
import { RevenueComponent } from './components/admin/revenue/revenue.component';
import { CmsComponent } from './components/admin/cms/cms.component';
import { NotificationsComponent } from './components/admin/notifications/notifications.component';
import { PackageSystemComponent } from './components/admin/package-system/package-system.component';
import { AdminManagementComponent } from './components/admin/admin-management/admin-management.component';

export const APP_ROUTES: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      { path: 'user-management', component: UserManagementComponent },
      { path: 'admin-management', component: AdminManagementComponent },
      { path: 'category-master', component: CategoryMasterComponent },
      { path: 'role-master', component: RoleMasterComponent },
      { path: 'skill-master', component: SkillMasterComponent },
      { path: 'stage-master', component: StageMasterComponent },
      { path: 'matching-rules', component: MatchingRulesComponent },
      { path: 'feature-toggle', component: FeatureToggleComponent },
      { path: 'subscription', component: SubscriptionComponent },
      { path: 'revenue', component: RevenueComponent },
      { path: 'cms', component: CmsComponent },
      { path: 'notifications', component: NotificationsComponent },
      { path: 'package-system', component: PackageSystemComponent },
    ],
  },
  { path: '**', redirectTo: 'login' }, // Redirect any other path to login
];
