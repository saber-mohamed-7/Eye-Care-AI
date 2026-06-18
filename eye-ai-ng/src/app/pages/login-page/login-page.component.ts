import { Component, NgZone } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { DataService } from '../../services/data.service';
import { ApiService } from '../../services/api.service';



type Role = 'patient' | 'doctor' | 'admin';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './login-page.component.html',
  styleUrls: ['./login-page.component.css'],
})
export class LoginPageComponent {

 constructor(
  private apiService: ApiService,
  private router: Router,
  private data: DataService,
  private ngZone:NgZone
) {}

  currentRole: Role = 'patient';
  identifier = '';
  password = '';
  remember = false;
  showPwd = false;
  loginLoading = false;

  identifierErr = false;
  pwdErr = false;
  loginError = '';

  //constructor(private router: Router, private data: DataService) {}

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
  this.loginLoading = true;
  this.apiService.login(this.identifier, this.password, this.currentRole)
    .subscribe({
      next: (res: any) => {
        if (res?.token) {
          const payload = JSON.parse(atob(res.token.split('.')[1]));
          const roleFromToken = (
            payload.role || 
            payload.Role || 
            payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role']
          )?.toLowerCase();

          console.log('Role extracted:', roleFromToken);
          
          // تخزين البيانات
          localStorage.setItem('token', res.token);
          localStorage.setItem('role', roleFromToken);
          // تخزين البيانات بالاسم اللي السيرفيس بتدور عليه (eyecare_current_user)
const userObj = { role: roleFromToken, token: res.token };
localStorage.setItem('eyecare_current_user', JSON.stringify(userObj));

          // تحديد المسار يدوياً للتجربة
          let targetPath = '';
          if (roleFromToken === 'patient') targetPath = 'dashboard';
          else if (roleFromToken === 'doctor') targetPath = 'doctor-dashboard';
          else if (roleFromToken === 'admin') targetPath = 'admin-dashboard';

          if (targetPath) {
            console.log('Navigating to:', targetPath);
            // تنبيه للتأكد إن الكود وصل هنا
          //  alert('تم استخراج الـ Role بنجاح: ' + roleFromToken + ' وجاري التحويل...');
            
            this.ngZone.run(() => {
             this.router.navigate([targetPath]).then(success => {
    if (success) {
        console.log('Navigation Success!');
    } else {
        console.error('Navigation Failed - Guard or Route issue');
    }
});
            });
          } else {
            alert('لم يتم التعرف على الـ Role: ' + roleFromToken);
          }
        }
        this.loginLoading = false;
      },
      error: (err) => {
        this.loginLoading = false;
        alert('خطأ في الاتصال بالسيرفر');
      }
    });
}
 
}