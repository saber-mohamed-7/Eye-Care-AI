import { Component, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-verify-email-page',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './verify-email-page.html',
  styleUrls: ['./verify-email-page.css'],
})
export class VerifyEmailPageComponent implements OnInit {
  email = '';

  ngOnInit(): void {
    const stored = localStorage.getItem('eyecare_pending_email');
    this.email = stored || 'your email';
  }
}
