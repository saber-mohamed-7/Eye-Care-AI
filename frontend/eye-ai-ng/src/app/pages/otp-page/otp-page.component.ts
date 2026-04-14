import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { DataService } from '../../services/data.service';

@Component({
  selector: 'app-otp-page',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './otp-page.component.html',
  styleUrls: ['./otp-page.component.css'],
})
export class OtpPageComponent implements OnInit, OnDestroy {
  currentStep = 1;

  // Step 1
  fpIdentifier = '';

  // Step 2 — OTP
  otpDigits: string[] = ['', '', '', '', '', ''];
  otpIndices = [0, 1, 2, 3, 4, 5];
  identifierMasked = '—';
  timerDisplay = '59:59';
  resendEnabled = false;
  resendCooldown = false;
  private timerInterval: ReturnType<typeof setInterval> | null = null;

  // Step 3 — New password
  newPwd = '';
  confirmPwd = '';
  showNp = false;
  showNp2 = false;
  pwdScore = 0;
  pwdScoreClass = '';
  pwdHint = 'Enter a password to check strength';

  // Password requirements
  hasMinLength = false;
  hasUppercase = false;
  hasLowercase = false;
  hasNumber = false;
  hasSymbol = false;

  // Errors
  errors: Record<string, boolean> = {};
  notFoundErr = false;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private data: DataService
  ) {}

  ngOnInit(): void {
    // Check if we came from forget-password page
    this.route.queryParams.subscribe(params => {
      if (params['identifier']) {
        this.fpIdentifier = params['identifier'];
        this.goStep2();
      }
    });
  }

  get otpComplete(): boolean {
    return this.otpDigits.every(d => d !== '');
  }

  get allPwdRequirementsMet(): boolean {
    return this.hasMinLength && this.hasUppercase && this.hasLowercase && this.hasNumber && this.hasSymbol;
  }

  setStep(step: number): void {
    this.currentStep = step;
  }

  clearErr(field: string): void {
    this.errors[field] = false;
    this.notFoundErr = false;
  }

  // ── Step 1 → 2 ──
  goStep2(): void {
    if (!this.fpIdentifier.trim()) {
      this.errors['fpIdentifier'] = true;
      return;
    }

    // Verify user exists
    const user = this.data.findUserByIdentifier(this.fpIdentifier);
    if (!user) {
      this.notFoundErr = true;
      return;
    }

    // Mask the identifier for display
    if (this.fpIdentifier.includes('@')) {
      this.identifierMasked = this.fpIdentifier.replace(/(.{2}).+(@.+)/, '$1***$2');
    } else {
      this.identifierMasked = this.fpIdentifier.substring(0, 2) + '***';
    }

    this.setStep(2);
    this.startTimer();
  }

  // ── Timer (1 hour = 3600 seconds) ──
  private startTimer(): void {
    let seconds = 3599; // 59:59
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
    this.resendCooldown = true;
    setTimeout(() => { this.resendCooldown = false; }, 30000); // 30s cooldown
    this.startTimer();
  }

  // ── Password strength ──
  checkPwd(): void {
    const v = this.newPwd;

    this.hasMinLength = v.length >= 8;
    this.hasUppercase = /[A-Z]/.test(v);
    this.hasLowercase = /[a-z]/.test(v);
    this.hasNumber = /[0-9]/.test(v);
    this.hasSymbol = /[^A-Za-z0-9]/.test(v);

    let score = 0;
    if (this.hasMinLength) score++;
    if (this.hasUppercase) score++;
    if (this.hasNumber) score++;
    if (this.hasSymbol) score++;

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

    if (!this.allPwdRequirementsMet) {
      this.errors['np'] = true;
      ok = false;
    }
    if (this.newPwd !== this.confirmPwd) {
      this.errors['np2'] = true;
      ok = false;
    }

    if (!ok) return;

    // Actually reset the password
    const success = this.data.resetPassword(this.fpIdentifier, this.newPwd);
    if (success) {
      this.setStep(4);
    }
  }

  goToLogin(): void {
    this.router.navigate(['/login']);
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }
}
