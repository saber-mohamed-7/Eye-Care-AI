import { Component, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

@Component({
  selector: 'app-otp-page',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './otp-page.component.html',
  styleUrls: ['./otp-page.component.css'],
})
export class OtpPageComponent implements OnDestroy {
  currentStep = 1;

  // Step 1
  fpEmail = '';

  // Step 2 — OTP
  otpDigits: string[] = ['', '', '', '', '', ''];
  otpIndices = [0, 1, 2, 3, 4, 5];
  emailMasked = '—';
  timerDisplay = '04:59';
  resendEnabled = false;
  private timerInterval: ReturnType<typeof setInterval> | null = null;

  // Step 3 — New password
  newPwd = '';
  confirmPwd = '';
  showNp = false;
  showNp2 = false;
  pwdScore = 0;
  pwdScoreClass = '';
  pwdHint = 'Enter a password to check strength';

  // Errors
  errors: Record<string, boolean> = {};

  constructor(private router: Router) {}

  get otpComplete(): boolean {
    return this.otpDigits.every(d => d !== '');
  }

  setStep(step: number): void {
    this.currentStep = step;
  }

  clearErr(field: string): void {
    this.errors[field] = false;
  }

  // ── Step 1 → 2 ──
  goStep2(): void {
    if (!this.fpEmail.includes('@')) {
      this.errors['fpEmail'] = true;
      return;
    }
    this.emailMasked = this.fpEmail.replace(/(.{2}).+(@.+)/, '$1***$2');
    this.setStep(2);
    this.startTimer();
  }

  // ── Timer ──
  private startTimer(): void {
    let seconds = 299;
    this.resendEnabled = false;
    this.stopTimer();

    this.timerInterval = setInterval(() => {
      seconds--;
      const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
      const secs = String(seconds % 60).padStart(2, '0');
      this.timerDisplay = `${mins}:${secs}`;

      if (seconds <= 0) {
        this.stopTimer();
        this.timerDisplay = 'Expired';
        this.resendEnabled = true;
      }
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  // ── OTP Input handling ──
  onOtpInput(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    input.value = input.value.replace(/\D/, '');
    this.otpDigits[index] = input.value;

    if (input.value && index < 5) {
      const next = document.getElementById('r' + (index + 1)) as HTMLInputElement;
      next?.focus();
    }

    if (this.otpComplete) {
      setTimeout(() => this.goStep3(), 500);
    }
  }

  onOtpKey(event: KeyboardEvent, index: number): void {
    if (event.key === 'Backspace' && !this.otpDigits[index] && index > 0) {
      const prev = document.getElementById('r' + (index - 1)) as HTMLInputElement;
      prev?.focus();
    }
  }

  // ── Step 2 → 3 ──
  goStep3(): void {
    this.stopTimer();
    this.setStep(3);
  }

  resendReset(): void {
    this.otpDigits = ['', '', '', '', '', ''];
    const first = document.getElementById('r0') as HTMLInputElement;
    first?.focus();
    this.startTimer();
  }

  // ── Password strength ──
  checkPwd(): void {
    const v = this.newPwd;
    let score = 0;
    if (v.length >= 8) score++;
    if (/[A-Z]/.test(v)) score++;
    if (/[0-9]/.test(v)) score++;
    if (/[^A-Za-z0-9]/.test(v)) score++;

    this.pwdScore = score;
    this.pwdScoreClass = score <= 1 ? 'w' : score <= 2 ? 'f' : 'g';
    this.pwdHint = !v.length
      ? 'Enter a password to check strength'
      : ['', 'Weak', 'Fair', 'Good', 'Strong'][score];
    this.clearErr('np');
  }

  // ── Final reset ──
  doReset(): void {
    let ok = true;

    if (this.newPwd.length < 8) {
      this.errors['np'] = true;
      ok = false;
    }
    if (this.newPwd !== this.confirmPwd) {
      this.errors['np2'] = true;
      ok = false;
    }

    if (!ok) return;
    this.setStep(4);
  }

  goToLogin(): void {
    this.router.navigate(['/login']);
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }
}
