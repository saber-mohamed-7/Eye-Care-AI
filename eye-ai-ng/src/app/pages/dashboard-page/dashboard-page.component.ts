import { Component, input, OnInit , ViewChild, ElementRef} from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ChangeDetectorRef,inject } from '@angular/core'; // 👈 1. استورد دي فوق
import { TitleCasePipe, DatePipe,CommonModule } from '@angular/common';
import { DataService, User, Scan } from '../../services/data.service';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [RouterModule, FormsModule, TitleCasePipe, DatePipe,CommonModule],
  templateUrl: './dashboard-page.component.html',
  styleUrls: ['./dashboard-page.component.css'],
})
export class DashboardPageComponent implements OnInit {
  activeLink = 'dashboard';
  showNotifDropdown = false;
  private cdr = inject(ChangeDetectorRef);
@ViewChild('fileInput') fileInputRef!: ElementRef<HTMLInputElement>;
  currentPatient: User | null = null;
 
  // Profile editing
  editingProfile = false;
  profileSaved = false;
  profileForm = {
    username: '',
    fname: '',
    lname: '',
    phone: '',
    dob: '',
    gender: '',
    address: '',
    profileImage: '',
  };

  //chat 
  isChatOpen = false;
chatMessage = '';
isChatLoading = false;
chatHistory: { sender: 'user' | 'ai', text: string }[] = [
  { sender: 'ai', text: 'مرحباً بك في EyeCare AI. أنا مساعدك الطبي الذكي، كيف يمكنني مساعدتك اليوم بخصوص فحوصاتك؟' }
];

  // Settings
  emailNotifs = true;
  smsNotifs = false;
  appointmentReminders = true;
  resultAlerts = true;

  constructor(private router: Router, public data: DataService) { }

  // المتغيرات اللي الـ HTML بيقرأ منها
stats = { 
    total: 0, 
    pending: 0, 
    highRisk: 0, 
    healthScore: 100 
  };
  
  recentScans: any[] = [];
  allScans: any[] = []
ngOnInit() {
  // 1. تصفير الفورم لضمان النظافة
  this.profileForm = { username: '', fname: 'جاري التحميل...', lname: '', phone: '', dob: '', gender: '', address: '', profileImage: '' };

  // 2. نداء البروفايل (بناءً على صورة الـ Network tab اللي إنت بعتها)
  this.data.getProfile().subscribe({
    next: (res: any) => {
      // 💡 التعديل الجوهري: الصورة بتقول إن الرد بييجي كائن مباشر
      if (res && res.username) {
        this.currentPatient = res;
        
        // المابنج المباشر بناءً على أسماء الحقول في الصورة
        this.profileForm = {
          username: res.username,
          fname: res.fname,      // مطابق لـ "fname" في الصورة
          lname: res.lname,      // مطابق لـ "lname" في الصورة
          phone: res.phone,      // مطابق لـ "phone" في الصورة
          dob: res.dob ? new Date(res.dob).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '---',
          gender: res.gender,
          address: res.address,  // مطابق لـ "address" في الصورة
          profileImage: res.profileImage || ''
        };
        console.log("تم تحميل بيانات صابر بنجاح ✅");
      }
    },
    error: (err) => console.error("فشل تحميل البروفايل:", err)
  });

  // 3. نداء التاريخ (History) لتحديث الأرقام (الـ 61 فحص)
// ngOnInit inside dashboard-page.component.ts
this.data.getUserHistoryApi().subscribe({
  next: (res: any) => {
    const rawData = res.success ? res.data : (Array.isArray(res) ? res : []);
    
    if (rawData && rawData.length > 0) {
     this.allScans = rawData.map((s: any) => {
  // 1. استخراج النتيجة المباشرة من السيرفر (بعد ما تم تصحيح الباك إند)
  let trueResult = s.result || 'Unknown';
  let finalConfidence = s.confidence || 0;

  return {
    id: s.scanId,
    date: s.createdAt ? new Date(s.createdAt).toLocaleDateString('en-GB') : '---',
    result: trueResult, 
    confidence: parseFloat(finalConfidence.toFixed(2)),
    // التأكد من حالة الأحرف عند تحديد مستوى الخطر
    risk: trueResult.toLowerCase() === 'normal' ? 'low' : (finalConfidence > 85 ? 'high' : 'medium'),
    status: s.status || 'Completed'
  };
});

      // 💡 3. حساب الهيلث سكور (دلوقتي هيلاقي حالات Normal ويحسب صح)
      const normalCount = this.allScans.filter(s => s.result === 'Normal').length;
      
      this.stats.total = this.allScans.length;
      this.stats.healthScore = this.stats.total > 0 
        ? Math.round((normalCount / this.stats.total) * 100) 
        : 100;

      this.stats.highRisk = this.allScans.filter(s => s.risk === 'high').length;
      this.stats.pending = rawData.filter((s: any) => (s.status || '').toLowerCase() === 'pending').length;
      
      this.recentScans = this.allScans.slice(0, 5);
    }
  },
  error: (err) => console.error("Dashboard Sync Error:", err)
});
}
// 💡 ميثود مساعدة لملء حقول الـ Profile Form (تأكد إنها موجودة)
fillProfileForm(user: any) {
  this.profileForm = {
    username: user.userName || user.username || '',
    fname: user.firstName || user.fname || '',
    lname: user.lastName || user.lname || '',
    phone: user.phoneNumber || user.phone || '---',
    dob: user.dateOfBirth || user.dob || '',
    gender: user.gender || '',
    address: user.address || '---',
    profileImage: user.profileImage || ''
  };
}

  get patientName(): string { return this.currentPatient ? this.currentPatient.fname : ''; }
  get patientId(): string { return this.currentPatient?.id || ''; }

  // Notifications
  get notifications() { return this.data.getNotificationsForUser(this.patientId); }
  get unreadCount() { return this.notifications.filter(n => !n.read).length; }
  markNotifRead(i: number) { this.data.markNotifRead(this.patientId, i); }
  markAllRead() { this.data.markAllRead(this.patientId); }

  // Scans
get myScans(): any[] { 
    return this.allScans.length > 0 ? this.allScans : []; 
  }  
  get completedScans() { return this.myScans.filter(s => s.status === 'reviewed').length; }
  get pendingScans() { return this.myScans.filter(s => s.status === 'pending').length; }
  get totalScans() { return this.myScans.length; }

  // Health score (computed from scan results)
  get healthScore(): number {
    const scans = this.myScans;
    if (!scans.length) return 100;
    const normalCount = scans.filter(s => s.result.toLowerCase().includes('normal')).length;
    return Math.round((normalCount / scans.length) * 100);
  }

  // Doctors
  get myDoctors(): User[] { return this.data.getDoctors(); }

  getInitials(u: User): string { return (u.fname[0] + u.lname[0]).toUpperCase(); }

  getUserColor(u: User): string {
    const colors = ['#185fa5', '#2d7a3a', '#854f0b', '#6c3483', '#c0392b'];
    let hash = 0;
    for (const c of u.id) hash = c.charCodeAt(0) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
  }

  setActive(link: string): void {
    this.activeLink = link;
    this.showNotifDropdown = false;
    this.editingProfile = false;
    this.profileSaved = false;
  }

  toggleNotifications(): void { this.showNotifDropdown = !this.showNotifDropdown; }

  // Chart: confidence trend from scans (newest → oldest reversed so oldest is left)
  get chartScans(): Scan[] {
    return [...this.myScans].reverse();
  }

 get chartLine(): string {
    const pts = this.chartPoints;
    if (pts.length === 0) return '0,100 400,100'; // الـ polyline مش بيحتاج حروف
    return pts.map(p => `${p.x},${p.y}`).join(' ');
  }

  // 💡 رسم الـ Area (التدرج اللي تحت الخط) بالأوامر الصحيحة M و L
  get chartArea(): string {
    const pts = this.chartPoints;
    if (pts.length === 0) return 'M 0,130 L 400,130 Z';
    
    // بنبدأ من أسفل يسار الرسمة (Move To)
    let d = `M ${pts[0].x},130 `;
    
    // بنرسم خط لكل نقطة (Line To)
    pts.forEach(p => {
      d += `L ${p.x},${p.y} `;
    });
    
    // بننزل بخط لأسفل يمين الرسمة ونقفل الشكل (Z) عشان التلوين
    d += `L ${pts[pts.length - 1].x},130 Z`;
    
    return d;
  }

  get chartLastX(): number {
    const scans = this.chartScans;
    if (scans.length <= 1) return 200;
    return 400;
  }

  get chartLastY(): number {
    const scans = this.chartScans;
    if (scans.length === 0) return 65;
    const last = scans[scans.length - 1];
    return Math.round(130 - (last.confidence / 100) * 120);
  }

  //chat
  toggleChat() {
  this.isChatOpen = !this.isChatOpen;
}

// دالة إرسال الرسالة
sendMessage() {
    if (!this.chatMessage.trim()) return;

    const userText = this.chatMessage;
    this.chatHistory.push({ sender: 'user', text: userText });
    this.chatMessage = '';
    this.isChatLoading = true;

    this.data.sendChatMessage(userText).subscribe({
      next: (res: any) => {
        this.isChatLoading = false;
        
        if (res && res.reply) {
          this.chatHistory.push({ sender: 'ai', text: res.reply });
          
          // 👈 3. السطر السحري هنا: اجبر الأنجولار يحدّث الشاشة حالاً
          this.cdr.detectChanges(); 
          
          // حتة إضافية: لو عايز الشات ينزل لتحت لوحده (Scroll to bottom)
          setTimeout(() => this.scrollToBottom(), 100);
        }
      },
      error: (err) => {
        this.isChatLoading = false;
        this.chatHistory.push({ sender: 'ai', text: 'حدث خطأ في الاتصال.' });
        this.cdr.detectChanges(); // برضه حدّث الشاشة لو حصل خطأ
      }
    });
  }

  // دالة اختيارية تخلي الشات ينزل لآخر رسالة لوحده
  scrollToBottom() {
    const chatBody = document.querySelector('.chat-body');
    if (chatBody) {
      chatBody.scrollTop = chatBody.scrollHeight;
    }
  }

  isListening = false;

startVoiceRecognition() {
  // التأكد إن المتصفح يدعم خاصية الكلام
  const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  
  if (!SpeechRecognition) {
    alert("عذراً، متصفحك لا يدعم خاصية التعرف على الصوت.");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = 'ar-EG'; // تحديد اللغة العربية (لهجة مصرية)
  recognition.continuous = false; // يقفل المايك لوحده لما المريض يسكت

  recognition.onstart = () => {
    this.isListening = true;
    this.cdr.detectChanges();
  };

  recognition.onresult = (event: any) => {
    const transcript = event.results[0][0].transcript;
    this.chatMessage = transcript; // حط الكلام اللي اتقال في خانة الكتابة
    this.cdr.detectChanges();
  };

  recognition.onend = () => {
    this.isListening = false;
    this.cdr.detectChanges();
    // اختياري: لو عايزه يبعت الرسالة لوحده أول ما المريض يخلص كلام
    // this.sendMessage(); 
  };

  recognition.onerror = (event: any) => {
    console.error("Voice Error:", event.error);
    this.isListening = false;
    this.cdr.detectChanges();
  };

  recognition.start();
}

// دالة التعامل مع الملف المختار
// 1. دالة خاصة برفع ملفات الـ PDF للشات وتحليلها بالذكاء الاصطناعي
onChatFileSelected(event: any) {
  const file = event.target.files[0];
  if (file && file.type === "application/pdf") {
    const reader = new FileReader();
    reader.onload = () => {
const base64File = (reader.result as string).split(',')[1];      
      this.chatHistory.push({ sender: 'user', text: `تم رفع تقرير: ${file.name}` });
      this.isChatLoading = true;
      this.cdr.detectChanges(); 

      this.sendPdfToAI(base64File);
    };
    reader.readAsDataURL(file);
  } else {
    alert("برجاء اختيار ملف PDF فقط للشات.");
  }
}

// 2. دالة خاصة برفع صورة البروفايل الشخصية (موجودة أصلاً في كودك)
onProfileImageSelected(event: any): void {
  const file: File = event.target.files[0];
  if (file) {
    const formData = new FormData();
    formData.append('file', file);

    this.data.uploadImage(formData).subscribe({
      next: (res: any) => {
        if (this.currentPatient) {
          this.currentPatient.profileImage = res.profileImage;
          alert('تم تحديث صورة البروفايل بنجاح ✅');
        }
      },
      error: (err: any) => alert('خطأ في رفع الصورة')
    });
  }
}

sendPdfToAI(base64Data: string) {
  // هنا بننادي الخدمة اللي بتبعت للـ API بتاعك
  this.data.sendPdfReport(base64Data).subscribe({
    next: (res: any) => {
      this.isChatLoading = false;
      this.chatHistory.push({ sender: 'ai', text: res.reply });
      this.cdr.detectChanges();
    },
    error: (err) => {
      this.isChatLoading = false;
      this.chatHistory.push({ sender: 'ai', text: "عذراً، فشل تحليل التقرير." });
      this.cdr.detectChanges();
    }
  });
}
  // Profile editing
  startEditProfile(): void {
    if (this.currentPatient) {
      this.profileForm = {
        username: this.currentPatient.username || '',
        fname: this.currentPatient.fname || '',
        lname: this.currentPatient.lname || '',
        phone: this.currentPatient.phone || '',
        dob: this.currentPatient.dob || '',
        gender: this.currentPatient.gender || '',
        address: (this.currentPatient as any).address || '',
        profileImage: this.currentPatient.profileImage || ''
      };
      this.editingProfile = true;
      this.profileSaved = false;
    }
  }

  cancelEditProfile(): void {
    this.editingProfile = false;
  }

  saveProfile(): void {
  if (!this.currentPatient) return;

  const formData = new FormData();

  // التعديل الجوهري: اسحب البيانات من profileForm وليس currentPatient
  formData.append('FirstName', this.profileForm.fname || '');
  formData.append('LastName', this.profileForm.lname || '');
  formData.append('PhoneNumber', this.profileForm.phone || '');
  
  // هنا بنبعت القيمة اللي اليوزر كتبها في خانة "sohage"
  formData.append('Address', this.profileForm.address || '');

  this.data.updateProfile(this.currentPatient.id, formData).subscribe({
    next: (res) => {
      // تحديث البيانات في الواجهة بعد النجاح
      if (this.currentPatient) {
        Object.assign(this.currentPatient, this.profileForm);
      }
      
      this.editingProfile = false;
      this.profileSaved = true;
      setTimeout(() => { this.profileSaved = false; }, 3000);
      alert('تم تحديث البيانات بنجاح! ✅');
    },
    error: (err) => {
      console.error('Validation Errors:', err.error?.errors);
      alert('فشل التحديث: ' + (err.error?.errors?.Address?.[0] || 'تأكد من البيانات'));
    }
  });
}
  signOut(): void {
    this.data.logout();
    this.router.navigate(['/login']);
  }


triggerFileInput(): void {
    console.log('جاري فتح النافذة برمجياً...');
    // بننادي الـ nativeElement ونعمله كليك
    if (this.fileInputRef) {
      this.fileInputRef.nativeElement.click();
    }
  }

  
  testClick(input: HTMLInputElement) {
  console.log("button clicked");
  input.click();
}
// 1. المتغير المسؤول عن بيانات النقطة لما تقف عليها بالماوس (Tooltip)
  hoveredPoint: any = null;

  setHoveredPoint(p: any) { 
    this.hoveredPoint = p; 
  }

  clearHoveredPoint() { 
    this.hoveredPoint = null; 
  }

  // 2. حساب نقط الرسم البياني وتجهيزها للتفاعل
  get chartPoints() {
    const scans = [...this.allScans].reverse(); // من الأقدم للأحدث
    if (scans.length === 0) return [];
    
    const w = 400, h = 130;
    const step = scans.length > 1 ? w / (scans.length - 1) : w;

    return scans.map((s, i) => ({
      x: Math.round(scans.length > 1 ? i * step : w / 2),
      y: Math.round(h - (s.confidence / 100) * (h - 10)),
      date: s.date, // 💡 مهم عشان يظهر في الهوفر
      confidence: s.confidence, // 💡 مهم عشان يظهر في الهوفر
      showDot: scans.length < 20 || i === 0 || i === scans.length - 1
    }));
  }

  // 3. عرض 3 تواريخ فقط تحت الرسم البياني عشان الزحمة تختفي
  get chartLabels(): string[] {
    const scans = [...this.allScans].reverse();
    if (scans.length === 0) return ['', '', ''];
    
    // بنعرض أول تاريخ، تاريخ في النص، وآخر تاريخ فحص
    return [
      scans[0].date,
      scans[Math.floor(scans.length / 2)].date,
      scans[scans.length - 1].date
    ];
  }
}


