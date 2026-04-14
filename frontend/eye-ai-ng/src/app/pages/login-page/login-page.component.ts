import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { DataService } from '../../services/data.service';

type Role = 'patient' | 'doctor' | 'admin';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './login-page.component.html',
  styleUrls: ['./login-page.component.css'],
})
export class LoginPageComponent {
  currentRole: Role = 'patient';
  identifier = '';
  password = '';
  remember = false;
  showPwd = false;
  loginLoading = false;

  identifierErr = false;
  pwdErr = false;
  loginError = '';

  constructor(private router: Router, private data: DataService) {}

  setRole(role: Role): void {
    this.currentRole = role;
    this.loginError = '';
  }

  togglePwd(): void {
    this.showPwd = !this.showPwd;
  }

  clearErr(field: 'identifier' | 'pwd'): void {
    if (field === 'identifier') this.identifierErr = false;
    if (field === 'pwd') this.pwdErr = false;
    this.loginError = '';
  }

  doLogin(): void {
    let valid = true;

    if (!this.identifier.trim()) {
      this.identifierErr = true;
      valid = false;
    }

    if (!this.password) {
      this.pwdErr = true;
      valid = false;
    }

    if (!valid) return;

    this.loginLoading = true;
    this.loginError = '';

    setTimeout(() => {
      const result = this.data.login(this.identifier, this.password, this.currentRole);

      if (!result.success) {
        this.loginLoading = false;

        if (result.error === 'PENDING') {
          this.router.navigate(['/pending']);
          return;
        }

        if (result.error === 'EMAIL_NOT_VERIFIED') {
          this.loginError = 'Please verify your email first. Check your inbox for the confirmation link.';
          return;
        }

        this.loginError = result.error || 'Login failed';
        return;
      }

      const routes: Record<Role, string> = {
        patient: '/dashboard',
        doctor: '/doctor-dashboard',
        admin: '/admin-dashboard',
      };

      this.router.navigate([routes[this.currentRole] || '/dashboard']);
    }, 800);
  }
}
