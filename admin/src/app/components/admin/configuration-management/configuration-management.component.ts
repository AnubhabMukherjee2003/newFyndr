import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { ModuleMasterComponent } from './module-master/module-master.component';
import { RoleSchemaMasterComponent } from './role-schema-master/role-schema-master.component';

@Component({
  selector: 'app-configuration-management',
  standalone: true,
  imports: [CommonModule, ModuleMasterComponent, RoleSchemaMasterComponent],
  templateUrl: './configuration-management.component.html',
})
export class ConfigurationManagementComponent {
  activeTab: 'modules' | 'roles' = 'roles';
}
