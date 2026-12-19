import {Component, effect, inject, signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {API_BASE_URL} from '../../../api-config.generated';

interface Metric {title:string; value:number; previous:number}
const isoDay = (time:number) => new Date(time).toISOString().slice(0,10);

@Component({selector:'app-dashboard',templateUrl:'./dashboard.component.html'})
export class DashboardComponent {
  private http = inject(HttpClient);
  from = signal(isoDay(Date.now()-89*86400000));
  to = signal(isoDay(Date.now()));
  cards = signal<Metric[]>([]);
  state = signal('');
  revision = signal(0);
  constructor() {
    effect(cleanup=>{
      this.revision();
      const from=this.from(), to=this.to();
      this.cards.set([]);
      if (!from || !to || from>to) { this.state.set('Choose a valid date range.'); return; }
      this.state.set('Loading dashboard…');
      const request=this.http.get<Metric[]>(API_BASE_URL+'/admin/operations/dashboard',{params:{from,to}}).subscribe({
        next:cards=>{this.cards.set(cards);this.state.set('');},
        error:()=>this.state.set('Dashboard data could not be loaded.')
      });
      cleanup(()=>request.unsubscribe());
    });
  }
  refresh(){this.revision.update(n=>n+1);}
  growth(card:Metric){return card.previous ? ((card.value-card.previous)*100/card.previous).toFixed(1)+'%' : '—';}
}
