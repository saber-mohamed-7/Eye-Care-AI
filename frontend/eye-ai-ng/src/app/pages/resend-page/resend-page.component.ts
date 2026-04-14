import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { DataService } from '../../services/data.service';

@Component({
  selector: 'app-resend-page',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './resend-page.component.html',
  styleUrls: ['./resend-page.component.css'],
})
export class ResendPageComponent implements OnInit, OnDestroy {
  identifier = '';
  identifierMasked = '';
  identifierErr = false;
  notFoundErr = false;

  // States
  sent = false;
  sending = false;
  resendCount = 0;

  // Cooldown timer
  cooldownActive = false;
  cooldownDisplay = '';
  private cooldownInterval: ReturnType<typeof setInterval> | null = null;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private data: DataService
  ) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      if (params['identifier']) {
        this.identifier = params['identifier'];
        this.maskIdentifier();
        // Auto-send code when coming from forget-password
        this.sendCode();
      }
    });
  }

  clearErr(): void {
    this.identifierErr = false;
    this.notFoundErr = false;
  }

  private maskIdentifier(): void {
    if (this.identifier.includes('@')) {
      this.identifierMasked = this.identifier.replace(/(.{2}).+(@.+)/, '$1***$2');
    } else {
      const id = this.identifier;
      this.identifierMasked = id.substring(0, 2) + '***' + (id.length > 2 ? id.substring(id.length - 1) : '');
    }
  }

  sendCode(): void {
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
    this.maskIdentifier();

    setTimeout(() => {
      this.sending = false;
      this.sent = true;
      this.resendCount++;
      // Navigate to OTP page after sending code
      setTimeout(() => {
        this.router.navigate(['/otp'], {
          queryParams: { identifier: this.identifier },
        });
      }, 1500);
    }, 1200);
  }

  resendCode(): void {
    if (this.cooldownActive || this.sending) return;

    this.sending = true;
    setTimeout(() => {
      this.sending = false;
      this.resendCount++;
      this.startCooldown();
    }, 1200);
  }

  private startCooldown(): void {
    this.cooldownActive = true;
    let seconds = 60;
    this.cooldownDisplay = '60';

    this.stopCooldown();
    this.cooldownInterval = setInterval(() => {
      seconds--;
      this.cooldownDisplay = String(seconds);
      if (seconds <= 0) {
        this.stopCooldown();
        this.cooldownActive = false;
      }
    }, 1000);
  }

  private stopCooldown(): void {
    if (this.cooldownInterval) {
      clearInterval(this.cooldownInterval);
      this.cooldownInterval = null;
    }
  }

  goToOtp(): void {
    this.router.navigate(['/otp'], {
      queryParams: { identifier: this.identifier },
    });
  }

  goBack(): void {
    this.router.navigate(['/forget-password']);
  }

  ngOnDestroy(): void {
    this.stopCooldown();
  }
}
