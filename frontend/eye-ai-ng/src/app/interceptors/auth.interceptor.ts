import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

/**
 * Auth Interceptor — automatically attaches JWT token to all API requests
 * and handles 401 responses by redirecting to login.
 *
 * Register in app.config.ts:
 *   provideHttpClient(withInterceptors([authInterceptor]))
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const token = localStorage.getItem('eyecare_auth_token');

  // Clone request and add auth header if token exists
  if (token) {
    req = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        // Token expired or invalid — clear storage and redirect
        localStorage.removeItem('eyecare_auth_token');
        localStorage.removeItem('eyecare_current_user');
        router.navigate(['/login']);
      }
      return throwError(() => error);
    })
  );
};
