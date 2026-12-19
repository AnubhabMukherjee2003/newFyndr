import {AppSettingsComponent} from './components/admin/app-settings/app-settings.component';
import { Routes } from '@angular/router';
import { AdminLayoutComponent } from './components/admin/admin-layout.component';
import { AdminManagementComponent } from './components/admin/admin-management/admin-management.component';
import { CategoryMasterComponent } from './components/admin/category-master/category-master.component';
import { CmsComponent } from './components/admin/cms/cms.component';
import { ConfigurationManagementComponent } from './components/admin/configuration-management/configuration-management.component';
import { RoleSchemaMasterComponent } from './components/admin/configuration-management/role-schema-master/role-schema-master.component';
import { ModuleMasterComponent } from './components/admin/configuration-management/module-master/module-master.component';
import { DashboardComponent } from './components/admin/dashboard/dashboard.component';
import { FeatureToggleComponent } from './components/admin/feature-toggle/feature-toggle.component';
import { MatchingRulesComponent } from './components/admin/matching-rules/matching-rules.component';
import { NotificationsComponent } from './components/admin/notifications/notifications.component';
import { PackageSystemComponent } from './components/admin/package-system/package-system.component';
import { RevenueComponent } from './components/admin/revenue/revenue.component';
import { RoleMasterComponent } from './components/admin/role-master/role-master.component';
import { SkillMasterComponent } from './components/admin/skill-master/skill-master.component';
import { StageMasterComponent } from './components/admin/stage-master/stage-master.component';
import { SubscriptionComponent } from './components/admin/subscription/subscription.component';
import { UserManagementComponent } from './components/admin/user-management/user-management.component';
import { LoginComponent } from './components/login/login.component';
import { authGuard } from './guards/auth.guard';

export const APP_ROUTES: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'app-settings', component: AppSettingsComponent },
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
      { path: 'configuration', component: ConfigurationManagementComponent },
      { path: 'role-schema-master', component: RoleSchemaMasterComponent },
      { path: 'module-master', component: ModuleMasterComponent },
    ],
  },
  { path: '**', redirectTo: 'login' }, // Redirect any other path to login
];
