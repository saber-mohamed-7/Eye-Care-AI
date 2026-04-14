import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { DataService } from '../../services/data.service';

type Role = 'patient' | 'doctor';

interface TagItem {
  name: string;
  selected: boolean;
}

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './register-page.component.html',
  styleUrls: ['./register-page.component.css'],
})
export class RegisterPageComponent {
  currentStep = 1;
  currentRole: Role = 'patient';

  // Step 1 fields
  fname = '';
  lname = '';
  username = '';
  regEmail = '';
  pwd = '';
  cpwd = '';
  phone = '';
  showPwd = false;

  // Password strength
  pwdScore = 0;
  pwdScoreClass = '';
  pwdHint = 'Enter a password to check strength';

  // Password requirements
  hasMinLength = false;
  hasUppercase = false;
  hasLowercase = false;
  hasNumber = false;
  hasSymbol = false;

  // Step 2 fields (patient)
  dob = '';
  gender = '';
  bloodType = 'Unknown';
  diabetes = 'None';
  glasses = 'No';

  eyeConditions: TagItem[] = [
    { name: 'Myopia', selected: false },
    { name: 'Hyperopia', selected: false },
    { name: 'Astigmatism', selected: false },
    { name: 'Cataracts', selected: false },
    { name: 'Glaucoma', selected: false },
    { name: 'AMD', selected: false },
    { name: 'None', selected: true },
  ];

  symptoms: TagItem[] = [
    { name: 'Blurry vision', selected: false },
    { name: 'Eye pain', selected: false },
    { name: 'Floaters', selected: false },
    { name: 'Light sensitivity', selected: false },
    { name: 'Headaches', selected: false },
    { name: 'None', selected: true },
  ];

  // Step 2 fields (doctor)
  specialty = '';
  licenseNo = '';
  hospital = '';
  experience = '';

  specialties = [
    'Ophthalmologist', 'Retina Specialist', 'Glaucoma Specialist',
    'Pediatric Ophthalmology', 'Cornea Specialist', 'Oculoplastics'
  ];

  // Step 3
  termsAccepted = false;
  newsletter = false;
  regLoading = false;

  // Step 4 — Email verification
  emailResendCooldown = false;
  emailResendTimer = 0;
  emailResendCount = 0;
  private cooldownInterval: ReturnType<typeof setInterval> | null = null;

  // Errors
  errors: Record<string, boolean> = {};
  emailTaken = false;
  usernameTaken = false;

  constructor(private router: Router, private data: DataService) {}

  get progWidth(): string {
    return (this.currentStep === 1 ? '25' : this.currentStep === 2 ? '50' : this.currentStep === 3 ? '75' : '100') + '%';
  }

  get selectedConditions(): string {
    const selected = this.eyeConditions.filter(c => c.selected).map(c => c.name).join(', ');
    return selected || 'None';
  }

  setStep(step: number): void { this.currentStep = step; window.scrollTo({ top: 0, behavior: 'smooth' }); }
  setRole(role: Role): void { this.currentRole = role; this.currentStep = 1; }
  clearErr(field: string): void { this.errors[field] = false; this.emailTaken = false; this.usernameTaken = false; }

  checkPwd(): void {
    const v = this.pwd;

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

    if (!v.length) {
      this.pwdHint = 'Enter a password to check strength';
    } else {
      this.pwdHint = ['', 'Weak — add uppercase & numbers', 'Fair — add a symbol', 'Good!', 'Strong!'][score];
    }

    this.clearErr('pwd');
  }

  get allPwdRequirementsMet(): boolean {
    return this.hasMinLength && this.hasUppercase && this.hasLowercase && this.hasNumber && this.hasSymbol;
  }

  togglePwd(): void { this.showPwd = !this.showPwd; }

  goStep2(): void {
    let ok = true;

    if (!this.fname.trim()) { this.errors['fname'] = true; ok = false; }
    if (!this.lname.trim()) { this.errors['lname'] = true; ok = false; }
    if (!this.username.trim()) { this.errors['username'] = true; ok = false; }
    if (!this.regEmail.includes('@')) { this.errors['email'] = true; ok = false; }
    if (!this.allPwdRequirementsMet) { this.errors['pwd'] = true; ok = false; }
    if (this.pwd !== this.cpwd) { this.errors['cpwd'] = true; ok = false; }

    // Check if email already exists
    if (ok) {
      const existingEmail = this.data.getUsers().find(u => u.email === this.regEmail);
      if (existingEmail) {
        this.emailTaken = true;
        ok = false;
      }
    }

    // Check if username already exists
    if (ok) {
      const existingUsername = this.data.getUsers().find(u => u.username === this.username);
      if (existingUsername) {
        this.usernameTaken = true;
        ok = false;
      }
    }

    if (ok) this.setStep(2);
  }

  goStep3(): void {
    if (this.currentRole === 'patient') {
      if (!this.gender) { this.errors['gender'] = true; return; }
      this.errors['gender'] = false;
    } else {
      if (!this.specialty) { this.errors['specialty'] = true; return; }
      if (!this.licenseNo.trim()) { this.errors['license'] = true; return; }
      this.errors['specialty'] = false;
      this.errors['license'] = false;
    }
    this.setStep(3);
  }

  doRegister(): void {
    if (!this.termsAccepted) {
      this.errors['terms'] = true;
      return;
    }

    this.regLoading = true;

    setTimeout(() => {
      try {
        console.log('=== doRegister: calling register, role=' + this.currentRole);
        this.data.register({
          fname: this.fname,
          lname: this.lname,
          username: this.username,
          email: this.regEmail,
          password: this.pwd,
          role: this.currentRole,
          phone: this.phone,
          dob: this.dob,
          gender: this.gender,
          bloodType: this.bloodType,
          specialty: this.specialty,
          licenseNo: this.licenseNo,
          hospital: this.hospital,
          experience: this.experience,
        });

        this.regLoading = false;
        console.log('=== doRegister: register done, role=' + this.currentRole);

        if (this.currentRole === 'doctor') {
          console.log('=== doRegister: navigating to /pending');
          this.router.navigate(['/pending']);
        } else {
          console.log('=== doRegister: navigating to /verify-email');
          localStorage.setItem('eyecare_pending_email', this.regEmail);
          this.router.navigate(['/verify-email']);
        }
      } catch (e) {
        console.error('=== doRegister ERROR:', e);
        this.regLoading = false;
      }
    }, 1200);
  }

  resendConfirmationEmail(): void {
    if (this.emailResendCooldown) return;
    this.emailResendCount++;
    this.emailResendCooldown = true;
    this.emailResendTimer = 60;

    if (this.cooldownInterval) clearInterval(this.cooldownInterval);
    this.cooldownInterval = setInterval(() => {
      this.emailResendTimer--;
      if (this.emailResendTimer <= 0) {
        this.emailResendCooldown = false;
        if (this.cooldownInterval) {
          clearInterval(this.cooldownInterval);
          this.cooldownInterval = null;
        }
      }
    }, 1000);
  }

  goToDashboard(): void {
    this.router.navigate(['/dashboard']);
  }
}
