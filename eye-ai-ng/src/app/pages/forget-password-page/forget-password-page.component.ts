import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { DataService } from '../../services/data.service';

@Component({
  selector: 'app-forget-password-page',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './forget-password-page.component.html',
  styleUrls: ['./forget-password-page.component.css'],
})
export class ForgetPasswordPageComponent {
  identifier = '';
  identifierErr = false;
  notFoundErr = false;
  loading = false;

  constructor(private router: Router, private data: DataService) {}

  clearErr(): void {
    this.identifierErr = false;
    this.notFoundErr = false;
  }

  submit(): void {
    if (!this.identifier.trim()) {
      this.identifierErr = true;
      return;
    }

    // Find user by email or username
    const user = this.data.findUserByIdentifier(this.identifier);
    if (!user) {
      this.notFoundErr = true;
      return;
    }

    this.loading = true;

    // Navigate to OTP page for code verification
    setTimeout(() => {
      this.router.navigate(['/otp'], {
        queryParams: { identifier: this.identifier },
      });
    }, 800);
  }
}
