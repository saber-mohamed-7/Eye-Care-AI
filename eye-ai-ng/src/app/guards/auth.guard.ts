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
  const data = inject(DataService);
  const router = inject(Router);

  const user = data.loadCurrentUser();
  if (user) {
    return true;
  }

  router.navigate(['/login']);
  return false;
};

/**
 * Role-based guard factory — restrict routes to specific roles.
 *
 * Usage:
 *   { path: 'admin-dashboard', component: AdminDashboardComponent, canActivate: [roleGuard('admin')] },
 *   { path: 'doctor-dashboard', component: DoctorDashboardComponent, canActivate: [roleGuard('doctor')] },
 */
export function roleGuard(...allowedRoles: string[]): CanActivateFn {
  return () => {
    const data = inject(DataService);
    const router = inject(Router);

    const user = data.loadCurrentUser();
    if (user && allowedRoles.includes(user.role)) {
      return true;
    }

    router.navigate(['/login']);
    return false;
  };
}
