
export interface Column {
  header: string;
  field: string;
  type: 'text' | 'status-badge' | 'user' | 'date' | 'icon-text' | 'tags' | 'currency';
  badgeColors?: { [key: string]: string };
  actions?: { 
      label: (item: any) => string; 
      action: string; 
      icon: string;
      class: string; 
    }[];
}