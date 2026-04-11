import { Component, OnInit } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TitleCasePipe } from '@angular/common';
import { DataService, User, Scan, Message } from '../../services/data.service';

@Component({
  selector: 'app-doctor-dashboard',
  standalone: true,
  imports: [RouterModule, FormsModule, TitleCasePipe],
  templateUrl: './doctor-dashboard.component.html',
  styleUrls: ['./doctor-dashboard.component.css'],
})
export class DoctorDashboardComponent implements OnInit {
  activeLink = 'dashboard';
  showNotifDropdown = false;

  currentDoctor: User | null = null;

  // Messages
  selectedChatUserId = '';
  newMessage = '';

  // Scan review notes
  reviewNotes: Record<string, string> = {};

  // Profile editing
  editingProfile = false;

  // Settings
  emailNotifs = true;
  smsNotifs = false;
  scanAlerts = true;

  constructor(private router: Router, public data: DataService) {}

  ngOnInit(): void {
    const user = this.data.loadCurrentUser();
    if (!user || user.role !== 'doctor') {
      this.router.navigate(['/login']);
      return;
    }
    this.currentDoctor = user;

    // Select first chat partner if available
    const partners = this.chatPartners;
    if (partners.length > 0) {
      this.selectedChatUserId = partners[0].user.id;
    }
  }

  get doctorName(): string { return this.currentDoctor ? `${this.currentDoctor.fname} ${this.currentDoctor.lname}` : ''; }
  get doctorId(): string { return this.currentDoctor?.id || ''; }

  // Notifications
  get notifications() { return this.data.getNotificationsForUser(this.doctorId); }
  get unreadCount() { return this.notifications.filter(n => !n.read).length; }
  markNotifRead(i: number) { this.data.markNotifRead(this.doctorId, i); }
  markAllRead() { this.data.markAllRead(this.doctorId); }

  // Patients
  get myPatients(): User[] { return this.data.getPatients(); }

  // Scans
  get pendingScans(): Scan[] { return this.data.getPendingScans(); }
  get reviewedScans(): Scan[] { return this.data.getReviewedScans(); }
  get allScans(): Scan[] { return this.data.getScans(); }

  approveScan(scan: Scan): void {
    const notes = this.reviewNotes[scan.id] || '';
    this.data.reviewScan(scan.id, notes, this.doctorId);
  }

  // Messages
  get chatPartners() { return this.data.getConversationPartners(this.doctorId); }

  getConversation() {
    return this.data.getConversation(this.doctorId, this.selectedChatUserId);
  }

  get selectedPartner(): User | undefined {
    return this.data.getUserById(this.selectedChatUserId);
  }

  selectChat(userId: string) { this.selectedChatUserId = userId; }

  sendMsg(): void {
    if (!this.newMessage.trim()) return;
    this.data.sendMessage(this.doctorId, this.selectedChatUserId, `Dr. ${this.doctorName}`, this.newMessage, 'doctor');
    this.newMessage = '';
  }

  // Reports
  get patientReports() {
    return this.myPatients.map(p => ({
      patient: p,
      scans: this.data.getScansForPatient(p.id),
    }));
  }

  // Stats
  get totalPatients() { return this.myPatients.length; }
  get pendingCount() { return this.pendingScans.length; }
  get diagnosisAccuracy() {
    const scans = this.allScans;
    if (!scans.length) return 0;
    return Math.round(scans.reduce((s, sc) => s + sc.confidence, 0) / scans.length * 10) / 10;
  }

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
  }

  toggleNotifications(): void { this.showNotifDropdown = !this.showNotifDropdown; }

  // Chart: confidence trend from all scans (oldest left → newest right)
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
}
