import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from './api-config.generated';
import { AuthService, expiresSoon } from './services/auth.service';

function authorized(request:HttpRequest<unknown>, token:string) {
  return request.clone({setHeaders:{Authorization:'Bearer '+token}});
}

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(API_BASE_URL+'/')) return next(request);
  const path=request.url.slice(API_BASE_URL.length).split('?')[0];
  const req=request.clone({withCredentials:true});
  if (path==='/auth/login' || path==='/auth/refresh' || path==='/auth/register')
    return next(req);
  const auth=inject(AuthService);
  const token=auth.accessToken;
  if (!token) return next(req);
  const generation=auth.sessionVersion;

  const refreshAndRetry=()=>auth.refreshAccessToken(token,generation).pipe(
    switchMap(fresh=>next(authorized(req,fresh)).pipe(
      catchError(error=>{
        if(error instanceof HttpErrorResponse && error.status===401)
          auth.invalidateSession(fresh,generation);
        return throwError(()=>error);
      })
    ))
  );
  // Avoid sending an already expired token. Requests arriving together share one refresh.
  if(expiresSoon(token)) return refreshAndRetry();
  return next(authorized(req,token)).pipe(
    catchError(error=>error instanceof HttpErrorResponse && error.status===401
      ? refreshAndRetry() : throwError(()=>error))
  );
};
