import { Component, OnInit } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TitleCasePipe } from '@angular/common';
import { ApiService } from '../../services/api.service';
import { DataService, User, Scan, AuditLog, Notification , ApiResponse, DashboardStats, PaginatedResponse} from '../../services/data.service';
import jsPDF from 'jspdf';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [RouterModule, FormsModule, TitleCasePipe],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.css'],
})
export class AdminDashboardComponent implements OnInit {
  activeLink = 'dashboard';
  showNotifDropdown = false;
  userSearch = '';
  doctorSearch = '';
  scanSearch = '';
  logSearch = '';
  // أرقام الإحصائيات
totalUsersCount = 0;
activeDoctorsCount = 0;
todayScansCount = 0;
currentUser: any = null; // عشان نعرض الاسم صح
usersList: User[] = []; // دي اللي هنعرضها في الجدول
patientsCount: number = 0; 
pendingDoctorsCount: number = 0;
recentUsers: any[] = [];
allScansList: Scan[] = [];
recentActivities: any[] = [];
allLogs: any[] = [];
  // Settings
  maintenanceMode = false;
  emailNotifications = true;
  twoFactorAuth = true;
  autoBackup = true;
  darkMode = false;
  apiRateLimit = '1000';
  sessionTimeout = '30';


  constructor(private router: Router, public data: DataService,private apiService: ApiService) {}

  get allScans(): Scan[] {
  // 💡 لو المصفوفة اللي جاية من السيرفر فيها داتا، اعرضها هي
  return this.allScansList.length > 0 ? this.allScansList : []; 
}
  ngOnInit(): void {
  this.currentUser = this.data.loadCurrentUser();
  
  // تأكد إن اليوزر موجود وهو أدمن
  if (!this.currentUser || this.currentUser.role !== 'admin') {
    this.router.navigate(['/login']);
    return;
  }

  // لو كله تمام، ابدأ اسحب البيانات
  this.loadStats();
  this.loadAllUsers();
  this.loadAllScans();
}


loadStats() {
  this.apiService.getDashboardStats().subscribe({
    next: (res: ApiResponse<DashboardStats>) => {
      if (res.success && res.data) {
        this.totalUsersCount = res.data.totalPatients;
        this.todayScansCount = res.data.totalScans;
        this.recentUsers = res.data.recentUsers || [];

        // تحويل بيانات المستخدمين الجدد لشكل "Log" عشان يظهر في الـ Recent Activity
        if (res.data.recentUsers) {
          this.allLogs = res.data.recentUsers.map((u: any) => ({
            action: `New User: ${u.fullName}`,
            time: 'Just Now',
            type: 'user' // عشان الـ HTML يلونها باللون الأزرق (var(--pl))
          }));
        }
      }
    },
    error: (err) => console.error(err)
  });
}

 loadAllUsers() {
    this.apiService.getUsers(1, 50).subscribe({
      next: (res: any) => {
        // 🛑 السطر ده هو اللي هيكشف لنا الباك إند بيبعت اليوزرز إزاي 🛑
        console.log("🔥 داتا اليوزرز اللي جاية من السيرفر:", res);

        const rawUsers = res.success ? (Array.isArray(res.data) ? res.data : (res.data?.items || [])) : [];
        
        this.usersList = rawUsers.map((u: any) => ({
          id: u.id || u.userId,
          fname: u.firstName || u.fname || 'Unknown',
          lname: u.lastName || u.lname || '',
          email: u.email || 'No email',
          role: u.roles && u.roles.length > 0 ? u.roles[0].toLowerCase() : (u.role || 'patient'),
          status: u.status || (u.emailConfirmed ? 'active' : 'pending'),
          joined: u.createdAt || u.createdOn || new Date().toISOString()
        }));
      },
      error: (err) => console.error("Error loading users:", err)
    });
  }

loadAllScans() {
  this.apiService.getAllSystemScans().subscribe({
    next: (res: any) => {
      if (res && res.data) {
        // طباعة الداتا عشان نتأكد إن السيرفر بعت الـ Confidence فعلاً
        console.log("البيانات اللي واصلة من السيرفر:", res.data);

        this.allScansList = res.data.map((s: any) => {
          // 1. استقبال النسبة: تأكد من المسمى اللي في الـ DTO (سواء confidence أو Confidence)
          const confValue = s.confidence || s.Confidence || 0;
          
          // 2. معالجة النتيجة والـ Risk
          const result = s.result || s.Result || 'Unknown';
          const isNormal = result.toLowerCase().includes('normal');
          
          // 💡 تحديد الـ Risk بناءً على القيمة الحقيقية اللي جاية من السيرفر
          let riskStatus = 'low';
          if (!isNormal) {
            // أي حالة مرضية بنسبة عالية (أو حتى لو جاية 0 دلوقتي) بنخليها Medium كحد أدنى
            riskStatus = confValue >= 90 ? 'high' : 'medium';
          }

          return {
            id: s.scanId || s.ScanId || s.id,
            patientName: s.patientName || s.PatientName || 'Unknown',
            // حل مشكلة التاريخ اللي ظهرت في الـ Error بتاع السيرفر
            date: new Date(s.createdAt || s.CreatedAt || s.date).toLocaleDateString('en-GB'),
            result: result,
            confidence: parseFloat(confValue.toFixed(2)),
            risk: riskStatus,
            status: s.status || s.Status || 'Completed'
          };
        });

        // ترتيب: النسب العالية (الحالات الخطيرة) تظهر فوق
        this.allScansList.sort((a, b) => b.confidence - a.confidence);
      }
    }
  });
}
  get today(): string {
    return new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }

  get adminName(): string {
    const user = this.data.loadCurrentUser();
    return user ? `${user.fname} ${user.lname}` : 'Admin';
  }

 setActive(link: string): void {
  this.activeLink = link;
  this.showNotifDropdown = false;

  if (link === 'users') {
    this.loadAllUsers();
  } 
  // 💡 غيرنا 'allScans' لـ 'scans' عشان تطابق الـ HTML بتاعك
  else if (link === 'scans') { 
    this.loadAllScans();
  }
}
  toggleNotifications(): void {
    this.showNotifDropdown = !this.showNotifDropdown;
  }

  get notifications(): Notification[] {
    return this.data.getNotificationsForUser('admin-1');
  }

  get unreadCount(): number {
    return this.notifications.filter(n => !n.read).length;
  }

  markNotifRead(i: number): void {
    this.data.markNotifRead('admin-1', i);
  }

  markAllRead(): void {
    this.data.markAllRead('admin-1');
  }

  // ═══ USERS ═══
  // ═══ USERS ═══
  
  // 1. نجبر الكود يقرأ من الداتا الحقيقية اللي جات من الـ API
  get allUsers(): any[] {
    return this.usersList.filter(u => u.role !== 'admin');
  }

  // 2. دالة الفلترة للبحث
  get filteredUsers() {
    const source = this.allUsers; // استخدم القائمة الحقيقية دايماً
    
    if (!this.userSearch) return source;
    
    const q = this.userSearch.toLowerCase();
    return source.filter(u =>
      `${u.fname} ${u.lname}`.toLowerCase().includes(q) ||
      (u.email && u.email.toLowerCase().includes(q))
    );
  }

  // 3. تحديث الإحصائيات العلوية عشان تنور بالأرقام الصح
  get activeUsersCount(): number { 
    return this.allUsers.filter(u => u.status === 'active').length; 
  }
  
  get pendingUsersCount(): number { 
    return this.allUsers.filter(u => u.status === 'pending').length; 
  }

  getInitials(u: any): string {
  if (u.fullName) {
    const names = u.fullName.split(' ');
    return (names[0][0] + (names[1] ? names[1][0] : '')).toUpperCase();
  }
  if (u.fname && u.lname) {
    return (u.fname[0] + u.lname[0]).toUpperCase();
  }
  return '??';
}

 getUserColor(u: any): string {
  const colors = ['#185fa5', '#2d7a3a', '#854f0b', '#6c3483', '#c0392b'];
  let hash = 0;
  
  // بنستخدم الـ userId اللي جاي من الـ API، ولو مش موجود نستخدم string فاضي عشان ميتأثرش البرنامج
  const idString = u.userId || u.id || ''; 
  
  for (let i = 0; i < idString.length; i++) {
    hash = idString.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  return colors[Math.abs(hash) % colors.length];
}

 // 🟢 تفعيل أو حظر المستخدم
  toggleUserStatus(user: any): void {
    // ملحوظة: الـ API بياخذ true للحظر و false لفك الحظر
    const isCurrentlyBlocked = user.status !== 'active'; 
    const targetBlockStatus = !isCurrentlyBlocked; 

    this.apiService.toggleBlockUser(user.id, targetBlockStatus).subscribe({
      next: (res: any) => {
        if (res.success) {
          // تحديث الحالة محلياً عشان المستخدم يشوف التغيير فوراً
          user.status = targetBlockStatus ? 'pending' : 'active';
          console.log(res.message);
        }
      },
      error: (err) => {
        console.error("Error toggling status:", err);
        alert("فشل في تغيير حالة المستخدم، تأكد من صلاحيات الأدمن.");
      }
    });
  }

  // 🔴 حذف المستخدم نهائياً
  deleteUser(user: any): void {
    if (confirm(`هل أنت متأكد من حذف ${user.fname} ${user.lname} نهائياً؟`)) {
      this.apiService.deleteUser(user.id).subscribe({
        next: (res: any) => {
          if (res.success) {
            // مسح المستخدم من المصفوفة المعروضة
            this.usersList = this.usersList.filter(u => u.id !== user.id);
            alert("تم حذف المستخدم بنجاح.");
          }
        },
        error: (err) => {
          console.error("Error deleting user:", err);
          alert("حدث خطأ أثناء محاولة الحذف.");
        }
      });
    }
  }
  // ═══ DOCTORS ═══
  get activeDoctors(): User[] {
    return this.data.getDoctors();
  }

  get pendingDoctors(): User[] {
    return this.data.getPendingDoctors();
  }

  get filteredDoctors() {
    const all = [...this.pendingDoctors, ...this.activeDoctors];
    if (!this.doctorSearch) return all;
    const q = this.doctorSearch.toLowerCase();
    return all.filter(d =>
      `${d.fname} ${d.lname}`.toLowerCase().includes(q) ||
      (d.specialty || '').toLowerCase().includes(q)
    );
  }

  approveDoctor(doc: User): void {
    this.data.approveDoctor(doc.id);
  }

  rejectDoctor(doc: User): void {
    if (confirm(`Reject Dr. ${doc.fname} ${doc.lname}?`)) {
      this.data.rejectDoctor(doc.id);
    }
  }

  // ═══ SCANS ═══
  

  get filteredScans() {
    if (!this.scanSearch) return this.allScans;
    const q = this.scanSearch.toLowerCase();
    return this.allScans.filter(s =>
      s.id.toLowerCase().includes(q) ||
      s.patientName.toLowerCase().includes(q) ||
      s.result.toLowerCase().includes(q)
    );
  }

  // ═══ LOGS ═══
 

  get filteredLogs() {
    if (!this.logSearch) return this.allLogs;
    const q = this.logSearch.toLowerCase();
    return this.allLogs.filter(l => l.action.toLowerCase().includes(q) || l.user.toLowerCase().includes(q));
  }

  // ═══ STATS ═══
get totalUsers(): number { 
  return this.usersList.length; 
}
  get totalDoctors(): number { return this.data.activeDoctors; }
get totalScans(): number { return this.allScansList.length; }
get reviewedScansCount(): number {
  if (!this.allScansList) return 0;
  return this.allScansList.filter(s => s.status?.toLowerCase() === 'reviewed').length;
}
get pendingScansCount(): number {
  if (!this.allScansList) return 0;
  // أي حالة غير "reviewed" (زي completed بتاعة الـ AI) تعتبر في انتظار مراجعة الدكتور
  return this.allScansList.filter(s => s.status?.toLowerCase() !== 'reviewed').length;
}
get avgConfidence(): number {
  if (!this.allScansList.length) return 0;
  const sum = this.allScansList.reduce((acc, s) => acc + s.confidence, 0);
  return Math.round(sum / this.allScansList.length);
}
 get reviewRate(): number {
  if (!this.allScansList || this.allScansList.length === 0) return 0;
  
  // استخدمنا toLowerCase() عشان لو السيرفر بعتها "Reviewed" أو "reviewed" تتقرأ صح
  const reviewed = this.allScansList.filter(s => s.status?.toLowerCase() === 'reviewed').length;
  return Math.round((reviewed / this.allScansList.length) * 100);
}
  // Disease distribution from real scan results
  get normalCount(): number { return this.allScans.filter(s => s.result.toLowerCase().includes('normal')).length; }
  get drCount(): number { return this.allScans.filter(s => s.result.toLowerCase().includes('diabetic')).length; }
  get glaucomaCount(): number { return this.allScans.filter(s => s.result.toLowerCase().includes('glaucoma')).length; }
  get cataractCount(): number { return this.allScans.filter(s => s.result.toLowerCase().includes('cataract')).length; }
  get macularCount(): number { return this.allScans.filter(s => s.result.toLowerCase().includes('macular')).length; }

  pct(count: number): number {
    const total = this.allScans.length;
    return total ? Math.round((count / total) * 100) : 0;
  }

  // Top doctors by reviewed scans count
  get topDoctors() {
    return this.activeDoctors.map(d => ({
      user: d,
      reviews: this.allScans.filter(s => s.reviewedBy === d.id).length
    })).sort((a, b) => b.reviews - a.reviews).slice(0, 3);
  }

get totalActivePatients(): number { 
  return this.usersList.filter(u => u.role === 'patient').length; 
}
// 3. حساب تنبيهات الخطورة العالية (High Risk Alerts - الكارت الرابع)
get highRiskScans(): number {
  return this.allScansList.filter(s => s.risk === 'high').length;
}
  get recentMessages(): number { return this.data.messages.length; }

  // Chart: scan confidence trend (oldest left → newest right)
get chartScans(): Scan[] { 
  // بناخد آخر 10 فحوصات ونرتبهم من الأقدم للأحدث للرسم
  return [...this.allScansList].reverse().slice(-10); 
}
  get chartLine(): string {
    const scans = this.chartScans;
    if (!scans.length) return '0,100 400,100';
    const w = 400, h = 130, step = scans.length > 1 ? w / (scans.length - 1) : w;
    return scans.map((s, i) => {
      const x = scans.length > 1 ? i * step : w / 2;
      const y = h - (s.confidence / 100) * (h - 10);
      return `${Math.round(x)},${Math.round(y)}`;
    }).join(' ');
  }

  get chartArea(): string {
    const scans = this.chartScans;
    if (!scans.length) return '0,130 400,130';
    const w = 400, h = 130, step = scans.length > 1 ? w / (scans.length - 1) : w;
    const pts = scans.map((s, i) => {
      const x = scans.length > 1 ? i * step : w / 2;
      const y = h - (s.confidence / 100) * (h - 10);
      return `${Math.round(x)},${Math.round(y)}`;
    });
    return `0,${h} ${pts.join(' ')} ${w},${h}`;
  }

  // Reviewed scans chart (second line)
  get chartReviewedLine(): string {
    const scans = this.chartScans.filter(s => s.status === 'reviewed');
    if (!scans.length) return '0,100 400,100';
    const w = 400, h = 130, step = scans.length > 1 ? w / (scans.length - 1) : w;
    return scans.map((s, i) => {
      const x = scans.length > 1 ? i * step : w / 2;
      const y = h - (s.confidence / 100) * (h - 20) + 10;
      return `${Math.round(x)},${Math.round(y)}`;
    }).join(' ');
  }

  get chartReviewedArea(): string {
    const scans = this.chartScans.filter(s => s.status === 'reviewed');
    if (!scans.length) return '0,130 400,130';
    const w = 400, h = 130, step = scans.length > 1 ? w / (scans.length - 1) : w;
    const pts = scans.map((s, i) => {
      const x = scans.length > 1 ? i * step : w / 2;
      const y = h - (s.confidence / 100) * (h - 20) + 10;
      return `${Math.round(x)},${Math.round(y)}`;
    });
    return `0,${h} ${pts.join(' ')} ${w},${h}`;
  }

  get chartLastX(): number { return this.chartScans.length <= 1 ? 200 : 400; }
  get chartLastY(): number {
    const scans = this.chartScans;
    if (!scans.length) return 65;
    return Math.round(130 - (scans[scans.length - 1].confidence / 100) * 120);
  }

  get chartLabels(): string[] {
    const scans = this.chartScans;
    if (!scans.length) return ['No data'];
    if (scans.length <= 3) return scans.map(s => s.date.split(',')[0]);
    return [scans[0].date.split(',')[0], scans[Math.floor(scans.length / 2)].date.split(',')[0], scans[scans.length - 1].date.split(',')[0]];
  }

  signOut(): void {
    this.data.logout();
    this.router.navigate(['/login']);
  }

  downloadReport(title: string): void {
    const doc = new jsPDF();
    const pw = doc.internal.pageSize.getWidth();

    // Header
    doc.setFillColor(24, 95, 165);
    doc.rect(0, 0, pw, 36, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text('EyeCare AI — Admin Report', 14, 16);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(title, 14, 26);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, pw - 14, 26, { align: 'right' });

    let y = 50;
    doc.setTextColor(30, 30, 30);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(title, 14, y);
    y += 14;

    doc.setDrawColor(220, 220, 220);
    doc.line(14, y, pw - 14, y);
    y += 12;

    // Stats summary
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    const addStat = (label: string, value: string) => {
      doc.setTextColor(120, 120, 120);
      doc.text(label, 14, y);
      doc.setTextColor(30, 30, 30);
      doc.setFont('helvetica', 'bold');
      doc.text(value, 90, y);
      doc.setFont('helvetica', 'normal');
      y += 9;
    };

    addStat('Total Users:', `${this.totalUsers}`);
    addStat('Active Doctors:', `${this.totalDoctors}`);
    addStat('Total Scans:', `${this.totalScans}`);
    addStat('Pending Reviews:', `${this.pendingScansCount}`);
    addStat('Avg Confidence:', `${this.avgConfidence}%`);
    addStat('Review Rate:', `${this.reviewRate}%`);
    addStat('High Risk Scans:', `${this.highRiskScans}`);

    y += 10;
    doc.setDrawColor(220, 220, 220);
    doc.line(14, y, pw - 14, y);
    y += 14;

    // Scan table
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(30, 30, 30);
    doc.text('Scan Records', 14, y);
    y += 12;

    doc.setFillColor(240, 243, 248);
    doc.rect(14, y - 6, pw - 28, 10, 'F');
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    const cols = [14, 40, 80, 120, 150, 170];
    doc.text('ID', cols[0], y);
    doc.text('Patient', cols[1], y);
    doc.text('Result', cols[2], y);
    doc.text('Confidence', cols[3], y);
    doc.text('Risk', cols[4], y);
    doc.text('Status', cols[5], y);
    y += 10;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    for (const s of this.allScans) {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.setTextColor(30, 30, 30);
      doc.text(s.id, cols[0], y);
      doc.text(s.patientName, cols[1], y);
      doc.text(s.result.substring(0, 25), cols[2], y);
      doc.text(`${s.confidence}%`, cols[3], y);
      const riskColor: [number, number, number] = s.risk === 'high' ? [226, 75, 74] : s.risk === 'medium' ? [186, 117, 23] : [29, 158, 117];
      doc.setTextColor(...riskColor);
      doc.text(s.risk.charAt(0).toUpperCase() + s.risk.slice(1), cols[4], y);
      doc.setTextColor(30, 30, 30);
      doc.text(s.status.charAt(0).toUpperCase() + s.status.slice(1), cols[5], y);
      y += 8;
      doc.setDrawColor(235, 235, 235);
      doc.line(14, y - 3, pw - 14, y - 3);
    }

    const fh = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(160, 160, 160);
    doc.text('Generated by EyeCare AI — Admin Panel', 14, fh - 10);

    const safeName = title.replace(/[^a-zA-Z0-9]/g, '_');
    doc.save(`EyeCare_${safeName}.pdf`);
  }
}
