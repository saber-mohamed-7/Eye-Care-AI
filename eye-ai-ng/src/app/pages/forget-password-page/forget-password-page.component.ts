import { Component , NgZone} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { DataService } from '../../services/data.service';
import { ApiService } from '../../services/api.service';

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

 // 1. ضيف NgZone في الـ Constructor
 constructor(
    private router: Router, 
    private data: DataService, 
    private apiService: ApiService,
    private ngZone: NgZone // الـ NgZone محقون صح هنا
  ) {}

  // الميثود اللي كانت ناقصة وعاملة خطأ أحمر:
  clearErr(): void {
    this.identifierErr = false;
    this.notFoundErr = false;
  }

  submit(): void {
    this.clearErr();

    if (!this.identifier.trim()) {
      this.identifierErr = true;
      return;
    }

    this.loading = true;

   this.apiService.forgotPassword(this.identifier).subscribe({
  next: (res: any) => {
    this.loading = false;
    
    // أهم سطر: السيرفر باعت الـ Id في res.userId
    const userId = res.userId; 

    this.ngZone.run(() => {
      this.router.navigate(['/otp'], { 
        queryParams: { 
          identifier: userId, // ابعت الـ Id اللي راجع من السيرفر
          username: this.identifier // وابعت الـ email/username عشان تعرضه للمستخدم
        } 
      }).then(navigated => {
        if (!navigated) {
          // لو منقلش، جرب ريفرش إجباري كحل أخير
          window.location.href = `/otp?identifier=${userId}`;
        }
      });
    });
  },
  error: (err) => {
    this.loading = false;
    this.notFoundErr = true;
  }
});
  }
}
