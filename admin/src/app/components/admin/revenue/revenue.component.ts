
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableComponent } from '../shared/table/table.component';
import { Column } from '../shared/table/column.model';

export interface Transaction {
  id: string;
  user: {
    id: number;
    name: string;
    email: string;
    avatar: string;
  };
  package: string;
  amount: number;
  status: 'Completed' | 'Pending' | 'Failed';
  date: Date;
}

@Component({
  selector: 'app-revenue',
  templateUrl: './revenue.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TableComponent],
})
export class RevenueComponent {
  allTransactions = signal<Transaction[]>([
    { id: 'txn_1a2b3c', user: { id: 1, name: 'Alice Johnson', email: 'alice@example.com', avatar: 'https://picsum.photos/id/1011/50' }, package: 'Premium', amount: 29.00, status: 'Completed', date: new Date('2024-05-20T10:00:00Z') },
    { id: 'txn_4d5e6f', user: { id: 2, name: 'Bob Williams', email: 'bob@example.com', avatar: 'https://picsum.photos/id/1012/50' }, package: 'Pro', amount: 49.00, status: 'Completed', date: new Date('2024-05-19T11:30:00Z') },
    { id: 'txn_7g8h9i', user: { id: 6, name: 'Fiona Garcia', email: 'fiona@example.com', avatar: 'https://picsum.photos/id/1016/50' }, package: 'Investor', amount: 99.00, status: 'Completed', date: new Date('2024-05-18T15:00:00Z') },
    { id: 'txn_j1k2l3', user: { id: 7, name: 'George Rodriguez', email: 'george@example.com', avatar: 'https://picsum.photos/id/1018/50' }, package: 'Premium', amount: 29.00, status: 'Pending', date: new Date('2024-05-17T09:45:00Z') },
    { id: 'txn_m4n5o6', user: { id: 4, name: 'Diana Miller', email: 'diana@example.com', avatar: 'https://picsum.photos/id/1014/50' }, package: 'Free', amount: 0.00, status: 'Completed', date: new Date('2024-05-16T18:20:00Z') },
    { id: 'txn_p7q8r9', user: { id: 8, name: 'Hannah Martinez', email: 'hannah@example.com', avatar: 'https://picsum.photos/id/1020/50' }, package: 'Investor', amount: 999.00, status: 'Failed', date: new Date('2024-05-15T12:00:00Z') },
    { id: 'txn_s1t2u3', user: { id: 1, name: 'Alice Johnson', email: 'alice@example.com', avatar: 'https://picsum.photos/id/1011/50' }, package: 'Premium (Yearly)', amount: 299.00, status: 'Completed', date: new Date('2023-05-20T10:00:00Z') },
  ]);

  searchTerm = signal('');

  columns: Column[] = [
    { header: 'Transaction ID', field: 'id', type: 'text' },
    { header: 'User', field: 'user', type: 'user' },
    { header: 'Package', field: 'package', type: 'text' },
    { header: 'Amount', field: 'amount', type: 'currency' },
    {
      header: 'Status',
      field: 'status',
      type: 'status-badge',
      badgeColors: {
        'Completed': 'bg-green-100 text-green-800',
        'Pending': 'bg-yellow-100 text-yellow-800',
        'Failed': 'bg-red-100 text-red-800'
      }
    },
    { header: 'Date', field: 'date', type: 'date' },
  ];

  filteredTransactions = computed(() => {
    const term = this.searchTerm().toLowerCase();
    if (!term) return this.allTransactions();

    return this.allTransactions().filter(tx =>
      tx.id.toLowerCase().includes(term) ||
      tx.user.name.toLowerCase().includes(term) ||
      tx.user.email.toLowerCase().includes(term) ||
      tx.package.toLowerCase().includes(term)
    );
  });

  onSearch(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  exportCSV() {
    const transactions = this.filteredTransactions();
    const headers = ['Transaction ID', 'User Name', 'User Email', 'Package', 'Amount', 'Status', 'Date'];
    const csvRows = [
      headers.join(','),
      ...transactions.map(tx => [
        tx.id,
        `"${tx.user.name}"`,
        tx.user.email,
        tx.package,
        tx.amount,
        tx.status,
        `"${tx.date.toISOString()}"`
      ].join(','))
    ];

    const csvString = csvRows.join('\n');
    const blob = new Blob([csvString], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', 'transactions.csv');
    a.click();
    window.URL.revokeObjectURL(url);
  }
}
