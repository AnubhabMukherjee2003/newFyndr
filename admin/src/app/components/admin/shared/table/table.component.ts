
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Column } from './column.model';
import { SafeHtmlPipe } from '../../../../pipes/safe-html.pipe';

@Component({
  selector: 'app-table',
  templateUrl: './table.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, SafeHtmlPipe],
})
export class TableComponent {
  @Input() title: string = '';
  @Input() data: any[] = [];
  @Input() columns: Column[] = [];
  @Input() addLabel?: string;
  
  @Output() addItem = new EventEmitter<void>();
  @Output() action = new EventEmitter<{ action: string, item: any }>();

  openActionMenu = signal<number | string | null>(null);

  toggleActionMenu(itemId: number | string) {
    this.openActionMenu.update(current => (current === itemId ? null : itemId));
  }
  
  onAddItem() {
    this.addItem.emit();
  }

  onAction(action: string, item: any) {
    this.action.emit({ action, item });
    this.openActionMenu.set(null); // Close menu after action
  }

  // A helper function to safely get nested property values
  getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((o, key) => (o && o[key] !== 'undefined') ? o[key] : null, obj);
  }
}