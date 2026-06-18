import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { DataService } from '../../services/data.service';
import { ApiService } from '../../services/api.service'; // تأكد من المسار الصح عندك

@Component({
  selector: 'app-otp-page',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './otp-page.component.html',
  styleUrls: ['./otp-page.component.css'],
})
export class OtpPageComponent implements OnInit, OnDestroy {
  currentStep = 1;
  loading = false;
  newPassword:string ="";
  otpCode:string = "";
  userId: string ="";
  userEmailInput:string ='';

  // Step 1
  fpIdentifier = '';

  // Step 2 — OTP
  otpDigits: string[] = ['', '', '', ''];
  otpIndices = [0, 1, 2, 3];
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
    private data: DataService,
    private apiService:ApiService
  ) {}

 ngOnInit(): void {
  this.route.queryParams.subscribe(params => {
    const id = params['identifier'];
    
    if (id) {
      this.fpIdentifier = id;
      this.currentStep = 2; // انقله فوراً لخطوة الكود
      this.startTimer();
    } else {
      // لو مفيش ID (يعني داخل الصفحة لأول مرة)
      this.currentStep = 1;
      this.fpIdentifier = '';
      this.userEmailInput = ''; // المتغير الجديد اللي اتفقنا عليه
    }
  });
}
  get otpComplete(): boolean {
    return this.otpDigits.every(d => d !== '');
  }

  get allPwdRequirementsMet(): boolean {
    return this.hasMinLength && this.hasUppercase && this.hasLowercase && this.hasNumber && this.hasSymbol;
  }

 setStep(step: number) {
  this.currentStep = step;
  
  if (step === 1) {
    // أهم سطر: بيمسح الـ ID من الرابط ويرجع الصفحة لحالتها الأولى
    this.router.navigate(['/otp'], { queryParams: {} }); 
    
    // صفر كل المتغيرات عشان ميبقاش فيه داتا قديمة
    this.fpIdentifier = ''; 
    this.userEmailInput = '';
    this.otpDigits = ['', '', '', ''];
  }
}

  clearErr(field: string): void {
    this.errors[field] = false;
    this.notFoundErr = false;
  }

  // ── Step 1 → 2 ──
  goStep2(): void {
  // 1. صفر الأخطاء القديمة فوراً
  this.notFoundErr = false; 
  this.errors['fpIdentifier'] = false;

  // 2. التحقق من المدخلات
  if (!this.userEmailInput.trim()) {
    this.errors['fpIdentifier'] = true;
    return;
  }

  // 3. ابعت الطلب للسيرفر (أو للـ Data Service عندك)
  this.apiService.forgotPassword(this.userEmailInput).subscribe({
    next: (res) => {
      // لو نجح، الـ notFoundErr خلاص بـ false من الخطوة الأولى
      this.setStep(2);
      this.startTimer();
    },
    error: (err) => {
      // فقط لو فشل فعلاً، اظهر الرسالة
      this.notFoundErr = true;
    }
  });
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
 doReset() {
  // 1. تجميع الـ OTP من الخانات
  const otp = this.otpDigits.join(''); 

  // 2. استخدام الأسماء اللي أنت معرفها ومخزن فيها القيم
  const userId = this.fpIdentifier; // أنت مخزن الـ ID هنا في سطر 65
  const password = this.newPwd;     // ده الاسم المربوط بالـ HTML (ngModel)

  // سطر للتأكد في الكونسول
  console.log('Sending to Server:', { userId, password, otp });

  // 3. الفحص قبل الإرسال
  if (!userId || !password || otp.length < 4) {
    alert('يرجى التأكد من إدخال كافة البيانات (الباسورد وكود الـ OTP)');
    return;
  }

  // 4. نداء السيرفيس بالأسماء الصح
  this.apiService.resetPassword(userId, password, otp).subscribe({
    next: (res) => {
      alert('تم تغيير كلمة المرور بنجاح');
      this.router.navigate(['/login'], { replaceUrl: true });
    },
    error: (err) => {
      console.error('Server Error:', err);
      const msg = err.error?.message || err.error?.Message || 'كود الـ OTP غير صحيح';
      alert(msg);
    }
  });
}

  goToLogin(): void {
    this.router.navigate(['/login']);
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }
}
