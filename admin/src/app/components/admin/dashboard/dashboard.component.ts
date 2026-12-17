
import { ChangeDetectionStrategy, Component, AfterViewInit, ViewChild, ElementRef, signal, computed, effect, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';

declare var Chart: any;
declare var Litepicker: any;

// Mock data interfaces
interface User {
  id: number;
  role: 'Founder' | 'Co-Founder' | 'Investor';
  createdAt: Date;
}
interface Interest {
  id: number;
  createdAt: Date;
}
interface Match {
  id: number;
  createdAt: Date;
}
interface Revenue {
  id: number;
  amount: number;
  date: Date;
}

interface StatCard {
  title: string;
  value: string | number;
  icon: string;
  color: string;
  growth: number | null;
}

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
})
export class DashboardComponent implements AfterViewInit, OnDestroy {
  @ViewChild('revenueChartEl') revenueChartEl!: ElementRef<HTMLCanvasElement>;
  @ViewChild('datepicker') datepickerEl!: ElementRef<HTMLInputElement>;
  private chartInstance: any = null;
  private litepickerInstance: any = null;

  // --- Filter Signals ---
  startDate = signal<string>(this.formatDateForInput(new Date(new Date().setDate(new Date().getDate() - 90))));
  endDate = signal<string>(this.formatDateForInput(new Date()));

  // --- Raw Data Signals (Mock Data) ---
  private allUsers = signal<User[]>(this.generateUsers());
  private allInterests = signal<Interest[]>(this.generateDatedItems(2500));
  private allMatches = signal<Match[]>(this.generateDatedItems(800));
  private allRevenue = signal<Revenue[]>(this.generateRevenue());
  
  // --- Computed Signals for Filtering ---
  private dateRange = computed(() => {
    const start = this.startDate();
    const end = this.endDate();
    const startDate = start ? new Date(start) : new Date(0);
    const endDate = end ? new Date(new Date(end).setDate(new Date(end).getDate() + 1)) : new Date();
    return { start: startDate, end: endDate };
  });

  private previousDateRange = computed(() => {
    const currentStart = new Date(this.startDate());
    const currentEnd = new Date(this.endDate());
    const diff = currentEnd.getTime() - currentStart.getTime();
    
    const prevEnd = new Date(currentStart.getTime() - (24 * 60 * 60 * 1000));
    const prevStart = new Date(prevEnd.getTime() - diff);
    
    return { start: prevStart, end: new Date(prevEnd.setDate(prevEnd.getDate() + 1)) };
  });

  private filteredUsers = computed(() => {
    const range = this.dateRange();
    return this.allUsers().filter(u => u.createdAt >= range.start && u.createdAt < range.end);
  });
  private filteredInterests = computed(() => {
    const range = this.dateRange();
    return this.allInterests().filter(i => i.createdAt >= range.start && i.createdAt < range.end);
  });
  private filteredMatches = computed(() => {
    const range = this.dateRange();
    return this.allMatches().filter(m => m.createdAt >= range.start && m.createdAt < range.end);
  });
  private filteredRevenue = computed(() => {
    const range = this.dateRange();
    return this.allRevenue().filter(r => r.date >= range.start && r.date < range.end);
  });
  
  // --- Computed signals for previous period stats ---
   private previousFilteredUsers = computed(() => {
    const range = this.previousDateRange();
    return this.allUsers().filter(u => u.createdAt >= range.start && u.createdAt < range.end);
  });
  private previousFilteredInterests = computed(() => {
    const range = this.previousDateRange();
    return this.allInterests().filter(i => i.createdAt >= range.start && i.createdAt < range.end);
  });
  private previousFilteredMatches = computed(() => {
    const range = this.previousDateRange();
    return this.allMatches().filter(m => m.createdAt >= range.start && m.createdAt < range.end);
  });

  // --- Computed Signals for Display ---
  statCards = computed<StatCard[]>(() => {
    const currentUsers = this.filteredUsers();
    const previousUsers = this.previousFilteredUsers();
    const currentInterests = this.filteredInterests();
    const previousInterests = this.previousFilteredInterests();
    const currentMatches = this.filteredMatches();
    const previousMatches = this.previousFilteredMatches();

    const calculateGrowth = (current: number, previous: number): number | null => {
      if (previous === 0) {
        return current > 0 ? 100.0 : 0.0;
      }
      return ((current - previous) / previous) * 100;
    };

    return [
      { title: 'Total Users', value: currentUsers.length, icon: 'users', color: 'blue', growth: calculateGrowth(currentUsers.length, previousUsers.length) },
      { title: 'Founders Count', value: currentUsers.filter(u => u.role === 'Founder').length, icon: 'founders', color: 'indigo', growth: calculateGrowth(currentUsers.filter(u => u.role === 'Founder').length, previousUsers.filter(u => u.role === 'Founder').length) },
      { title: 'Co-Founders Count', value: currentUsers.filter(u => u.role === 'Co-Founder').length, icon: 'cofounders', color: 'purple', growth: calculateGrowth(currentUsers.filter(u => u.role === 'Co-Founder').length, previousUsers.filter(u => u.role === 'Co-Founder').length) },
      { title: 'Investors Count', value: currentUsers.filter(u => u.role === 'Investor').length, icon: 'investors', color: 'gray', growth: calculateGrowth(currentUsers.filter(u => u.role === 'Investor').length, previousUsers.filter(u => u.role === 'Investor').length) },
      { title: 'Total Interests', value: currentInterests.length, icon: 'interests', color: 'pink', growth: calculateGrowth(currentInterests.length, previousInterests.length) },
      { title: 'Total Matches', value: currentMatches.length, icon: 'matches', color: 'green', growth: calculateGrowth(currentMatches.length, previousMatches.length) },
    ];
  });

  constructor() {
    effect(() => {
      // Re-render chart when filtered revenue data changes
      this.updateRevenueChart(this.filteredRevenue());
    });
  }

  ngAfterViewInit(): void {
    this.createRevenueChart();
    this.initDatepicker();
  }
  
  ngOnDestroy(): void {
    this.chartInstance?.destroy();
    this.litepickerInstance?.destroy();
  }
  
  private initDatepicker(): void {
    this.litepickerInstance = new Litepicker({
      element: this.datepickerEl.nativeElement,
      singleMode: false,
      format: 'MMM D, YYYY',
      startDate: new Date(this.startDate()),
      endDate: new Date(this.endDate()),
      setup: (picker: any) => {
        picker.on('selected', (date1: any, date2: any) => {
          this.startDate.set(this.formatDateForInput(date1.dateInstance));
          this.endDate.set(this.formatDateForInput(date2.dateInstance));
        });
      }
    });
  }

  private createRevenueChart(): void {
    const ctx = this.revenueChartEl.nativeElement.getContext('2d');
    if (ctx) {
      this.chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
          labels: [],
          datasets: [{
            label: 'Subscription Revenue',
            data: [],
            borderColor: 'rgba(79, 70, 229, 1)',
            backgroundColor: 'rgba(79, 70, 229, 0.1)',
            fill: true,
            tension: 0.4,
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { y: { beginAtZero: true } },
          plugins: { legend: { display: false } }
        }
      });
      this.updateRevenueChart(this.filteredRevenue()); // Initial population
    }
  }

  private updateRevenueChart(revenueData: Revenue[]): void {
    if (!this.chartInstance) return;

    const monthlyRevenue = revenueData.reduce((acc, transaction) => {
      const month = transaction.date.toLocaleString('default', { month: 'short', year: 'numeric' });
      acc[month] = (acc[month] || 0) + transaction.amount;
      return acc;
    }, {} as Record<string, number>);

    const sortedMonths = Object.keys(monthlyRevenue).sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
    const chartLabels = sortedMonths;
    const chartData = sortedMonths.map(month => monthlyRevenue[month]);

    this.chartInstance.data.labels = chartLabels;
    this.chartInstance.data.datasets[0].data = chartData;
    this.chartInstance.update();
  }

  private formatDateForInput(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  // --- Mock Data Generation ---
  private generateUsers(): User[] {
    const users: User[] = [];
    const roles: Array<'Founder' | 'Co-Founder' | 'Investor'> = ['Founder', 'Co-Founder', 'Investor'];
    for (let i = 0; i < 500; i++) {
      users.push({
        id: i,
        role: roles[i % 3],
        createdAt: new Date(new Date().setDate(new Date().getDate() - Math.floor(Math.random() * 365)))
      });
    }
    return users;
  }
  private generateDatedItems(count: number): Array<{id: number, createdAt: Date}> {
     return Array.from({ length: count }, (_, i) => ({
      id: i,
      createdAt: new Date(new Date().setDate(new Date().getDate() - Math.floor(Math.random() * 365)))
    }));
  }
  private generateRevenue(): Revenue[] {
     return Array.from({ length: 1000 }, (_, i) => ({
      id: i,
      amount: Math.floor(Math.random() * 100) + 10,
      date: new Date(new Date().setDate(new Date().getDate() - Math.floor(Math.random() * 365)))
    }));
  }
}