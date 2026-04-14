import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { DataService } from '../../services/data.service';

@Component({
  selector: 'app-resend-verify-page',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './resend-verify-page.html',
  styleUrls: ['./resend-verify-page.css'],
})
export class ResendVerifyPageComponent {
  identifier = '';
  identifierErr = false;
  notFoundErr = false;
  sending = false;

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

    const user = this.data.findUserByIdentifier(this.identifier);
    if (!user) {
      this.notFoundErr = true;
      return;
    }

    this.sending = true;

    setTimeout(() => {
      this.sending = false;
      localStorage.setItem('eyecare_pending_email', user.email);
      this.router.navigate(['/verify-email']);
    }, 1000);
  }
}
