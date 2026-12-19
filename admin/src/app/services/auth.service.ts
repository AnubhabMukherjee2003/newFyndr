import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, map, Observable, of, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { ResolverService } from './resolver.service';

interface LoginResponse { accessToken:string }
interface CurrentUser { id:string; name:string; email?:string; role:'USER'|'ADMIN' }

function tokenClaims(token:string):{userId:string;role:string;exp:number}|null {
  try {
    return JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
  } catch {return null;}
}
export function expiresSoon(token:string) {
  const claims=tokenClaims(token);
  return !claims || !Number.isFinite(claims.exp) || claims.exp*1000<=Date.now()+30000;
}

@Injectable({providedIn:'root'})
export class AuthService {
  private router=inject(Router);
  private resolverService=inject(ResolverService);
  private generation=0;
  private refreshing:Observable<string>|null=null;
  isAuthenticated=signal(false);
  currentUser=signal<CurrentUser|null>(null);

  constructor(){
    const token=this.accessToken, stored=localStorage.getItem('adminUser');
    if(token && stored){
      try{
        const user=JSON.parse(stored) as CurrentUser;
        if(user.role==='ADMIN'){
          this.currentUser.set(user);
          this.isAuthenticated.set(true);
          return;
        }
      }catch{}
    }
    this.clearSession();
  }
  get accessToken(){return localStorage.getItem('accessToken');}
  get sessionVersion(){return this.generation;}

  refreshAccessToken(rejected:string,generation:number):Observable<string>{
    const current=this.accessToken;
    if(generation!==this.generation || !current)
      return throwError(()=>new Error('Session changed.'));
    if(current!==rejected){
      if(tokenClaims(current)?.userId===tokenClaims(rejected)?.userId && !expiresSoon(current))return of(current);
      return throwError(()=>new Error('Session changed.'));
    }
    if(this.refreshing)return this.refreshing;
    const expected=tokenClaims(rejected)?.userId;
    let request:Observable<string>;
    request=this.resolverService.refresh().pipe(
      map((response:LoginResponse)=>{
        if(generation!==this.generation || this.accessToken!==rejected)
          throw new Error('Session changed.');
        const claims=tokenClaims(response.accessToken);
        if(!claims || claims.role!=='ADMIN' || claims.userId!==expected){
          this.invalidateSession(rejected,generation);
          throw new Error('Admin session expired.');
        }
        localStorage.setItem('accessToken',response.accessToken);
        return response.accessToken;
      }),
      catchError(error=>{
        if(error instanceof HttpErrorResponse && [400,401,403].includes(error.status))
          this.invalidateSession(rejected,generation);
        return throwError(()=>error);
      }),
      finalize(()=>{if(this.refreshing===request)this.refreshing=null;}),
      shareReplay({bufferSize:1,refCount:false})
    );
    this.refreshing=request;
    return request;
  }

  login(email:string,password:string):Observable<CurrentUser>{
    this.clearSession();
    const generation=this.generation;
    return this.resolverService.login({email,password}).pipe(
      switchMap((response:LoginResponse)=>{
        if(generation!==this.generation)throw new Error('Session changed.');
        localStorage.setItem('accessToken',response.accessToken);
        return this.resolverService.getMe();
      }),
      tap((user:CurrentUser)=>{
        if(generation!==this.generation)throw new Error('Session changed.');
        if(user.role!=='ADMIN')throw new Error('Admin access is required');
        localStorage.setItem('adminUser',JSON.stringify(user));
        this.currentUser.set(user);
        this.isAuthenticated.set(true);
      }),
      catchError(error=>{
        if(generation===this.generation)this.clearSession();
        return throwError(()=>error);
      })
    );
  }

  invalidateSession(token:string,generation:number){
    if(this.accessToken===token && this.generation===generation)this.logout();
  }

  private clearSession(){
    this.generation++;
    this.refreshing=null;
    for(const key of ['accessToken','adminUser','token','user'])localStorage.removeItem(key);
    this.currentUser.set(null);
    this.isAuthenticated.set(false);
  }

  logout(){
    this.clearSession();
    this.router.navigate(['/login']);
  }
}
