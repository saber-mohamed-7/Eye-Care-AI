import { Component, OnInit } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TitleCasePipe } from '@angular/common';
import { DataService, User, Scan, AuditLog, Notification } from '../../services/data.service';
import jsPDF from 'jspdf';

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

  // Settings
  maintenanceMode = false;
  emailNotifications = true;
  twoFactorAuth = true;
  autoBackup = true;
  darkMode = false;
  apiRateLimit = '1000';
  sessionTimeout = '30';

  constructor(private router: Router, public data: DataService) { }

  ngOnInit(): void {
    const user = this.data.loadCurrentUser();
    if (!user || user.role !== 'admin') {
      this.router.navigate(['/login']);
    }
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
  get allUsers(): User[] {
    return this.data.getUsers().filter(u => u.role !== 'admin');
  }

  get filteredUsers() {
    if (!this.userSearch) return this.allUsers;
    const q = this.userSearch.toLowerCase();
    return this.allUsers.filter(u =>
      `${u.fname} ${u.lname}`.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  }

  getInitials(u: User): string {
    return (u.fname[0] + u.lname[0]).toUpperCase();
  }

  getUserColor(u: User): string {
    const colors = ['#185fa5', '#2d7a3a', '#854f0b', '#6c3483', '#c0392b'];
    let hash = 0;
    for (const c of u.id) hash = c.charCodeAt(0) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
  }

  toggleUserStatus(user: User): void {
    this.data.toggleUserStatus(user.id);
  }

  deleteUser(user: User): void {
    if (confirm(`Delete ${user.fname} ${user.lname}?`)) {
      this.data.deleteUser(user.id);
    }
  }

  get activeUsersCount(): number { return this.allUsers.filter(u => u.status === 'active').length; }
  get pendingUsersCount(): number { return this.allUsers.filter(u => u.status === 'pending').length; }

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
  get allScans(): Scan[] {
    return this.data.getScans();
  }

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
  get allLogs(): AuditLog[] {
    return this.data.getLogs();
  }

  get filteredLogs() {
    if (!this.logSearch) return this.allLogs;
    const q = this.logSearch.toLowerCase();
    return this.allLogs.filter(l => l.action.toLowerCase().includes(q) || l.user.toLowerCase().includes(q));
  }

  // ═══ STATS ═══
  get totalUsers(): number { return this.data.totalUsers; }
  get totalDoctors(): number { return this.data.activeDoctors; }
  get totalScans(): number { return this.data.totalScans; }
  get pendingDoctorsCount(): number { return this.data.pendingDoctorsCount; }
  get reviewedScansCount(): number { return this.data.getReviewedScans().length; }
  get pendingScansCount(): number { return this.data.pendingScansCount; }

  get avgConfidence(): number {
    const scans = this.allScans;
    if (!scans.length) return 0;
    return Math.round(scans.reduce((s, sc) => s + sc.confidence, 0) / scans.length * 10) / 10;
  }

  get reviewRate(): number {
    const total = this.allScans.length;
    if (!total) return 0;
    return Math.round((this.reviewedScansCount / total) * 100);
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

  get totalActivePatients(): number { return this.data.getPatients().length; }
  get highRiskScans(): number { return this.allScans.filter(s => s.risk === 'high').length; }
  get recentMessages(): number { return this.data.messages.length; }

  // Chart: scan confidence trend (oldest left → newest right)
  get chartScans(): Scan[] { return [...this.allScans].reverse(); }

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
