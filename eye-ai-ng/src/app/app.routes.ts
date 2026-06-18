import { Routes } from '@angular/router';
import { IndexPageComponent } from './pages/index-page/index-page.component';
import { AboutPageComponent } from './pages/about-page/about-page.component';
import { ServicesPageComponent } from './pages/services-page/services-page.component';
import { ContactPageComponent } from './pages/contact-page/contact-page.component';
import { DashboardPageComponent } from './pages/dashboard-page/dashboard-page.component';
import { AdminDashboardComponent } from './pages/admin-dashboard/admin-dashboard.component';
import { DoctorDashboardComponent } from './pages/doctor-dashboard/doctor-dashboard.component';
import { UploadPageComponent } from './pages/upload-page/upload-page.component';
import { LoginPageComponent } from './pages/login-page/login-page.component';
import { RegisterPageComponent } from './pages/register-page/register-page.component';
import { OtpPageComponent } from './pages/otp-page/otp-page.component';
import { ForgetPasswordPageComponent } from './pages/forget-password-page/forget-password-page.component';
import { ResendPageComponent } from './pages/resend-page/resend-page.component';
import { ResultsPageComponent } from './pages/results-page/results-page.component';
import { ReportsPageComponent } from './pages/reports-page/reports-page.component';
import { PendingPageComponent } from './pages/pending-page/pending-page.component';
import { authGuard,roleGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: '', component: IndexPageComponent },
 //{path :'', redirectTo:'/login',pathMatch:'full'},
  { path: 'about', component: AboutPageComponent },
  { path: 'services', component: ServicesPageComponent },
  { path: 'contact', component: ContactPageComponent },
  { path: 'dashboard', component: DashboardPageComponent,canActivate:[authGuard]},
  { path: 'admin-dashboard', component: AdminDashboardComponent,canActivate:[roleGuard] },
  { path: 'doctor-dashboard', component: DoctorDashboardComponent,canActivate:[roleGuard] },
  { path: 'upload', component: UploadPageComponent },
  { path: 'login', component: LoginPageComponent },
  { path: 'register', component: RegisterPageComponent },
  { path: 'forget-password', component: ForgetPasswordPageComponent },
  { path: 'resend', component: ResendPageComponent },
  { path: 'otp', component: OtpPageComponent },
  { path: 'results', component: ResultsPageComponent },
  { path: 'reports', component: ReportsPageComponent },
  { path: 'pending', component: PendingPageComponent },
  { path: '**', redirectTo: '' },
];

