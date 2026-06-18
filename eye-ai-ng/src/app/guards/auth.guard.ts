import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { DataService } from '../services/data.service';

/**
 * Route guard — redirects to /login if no user is logged in.
 *
 * Usage in app.routes.ts:
 *   { path: 'dashboard', component: DashboardPageComponent, canActivate: [authGuard] },
 */
export const authGuard: CanActivateFn = () => {
  const router = inject(Router);
  
  // لازم الاسم هنا يكون "بالظبط" زي اللي في الصورة
  const token = localStorage.getItem('token'); 

  if (token) {
    console.log('Guard found the token! Access Granted.');
    return true;
  }

  console.log('Guard did NOT find the token! Access Denied.');
  router.navigate(['/login']);
  return false;
};

export function roleGuard(...allowedRoles: string[]): CanActivateFn {
  return () => {
    const router = inject(Router);
    const role = localStorage.getItem('role'); // الاسم هنا role (صغير) زي الصورة

    if (role && allowedRoles.includes(role)) {
      return true;
    }

    router.navigate(['/login']);
    return false;
  };
}