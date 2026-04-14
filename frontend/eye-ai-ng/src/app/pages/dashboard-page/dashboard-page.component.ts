import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TitleCasePipe } from '@angular/common';
import { DataService, User, Scan } from '../../services/data.service';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [RouterModule, FormsModule, TitleCasePipe],
  templateUrl: './dashboard-page.component.html',
  styleUrls: ['./dashboard-page.component.css'],
})
export class DashboardPageComponent implements OnInit {
  activeLink = 'dashboard';
  showNotifDropdown = false;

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
    bloodType: '',
    profileImage: '',
  };

  // Settings
  emailNotifs = true;
  smsNotifs = false;
  appointmentReminders = true;
  resultAlerts = true;

  constructor(private router: Router, public data: DataService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    const user = this.data.loadCurrentUser();
    if (!user || user.role !== 'patient') {
      this.router.navigate(['/login']);
      return;
    }
    this.currentPatient = user;
  }

  get patientName(): string { return this.currentPatient ? this.currentPatient.fname : ''; }
  get patientId(): string { return this.currentPatient?.id || ''; }

  // Notifications
  get notifications() { return this.data.getNotificationsForUser(this.patientId); }
  get unreadCount() { return this.notifications.filter(n => !n.read).length; }
  markNotifRead(i: number) { this.data.markNotifRead(this.patientId, i); }
  markAllRead() { this.data.markAllRead(this.patientId); }

  // Scans
  get myScans(): Scan[] { return this.data.getScansForPatient(this.patientId); }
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
    const scans = this.chartScans;
    if (scans.length === 0) return '0,100 400,100';
    const w = 400, h = 130;
    const step = scans.length > 1 ? w / (scans.length - 1) : w;
    return scans.map((s, i) => {
      const x = scans.length > 1 ? i * step : w / 2;
      const y = h - (s.confidence / 100) * (h - 10);
      return `${Math.round(x)},${Math.round(y)}`;
    }).join(' ');
  }

  get chartArea(): string {
    const scans = this.chartScans;
    if (scans.length === 0) return '0,130 400,130';
    const w = 400, h = 130;
    const step = scans.length > 1 ? w / (scans.length - 1) : w;
    const pts = scans.map((s, i) => {
      const x = scans.length > 1 ? i * step : w / 2;
      const y = h - (s.confidence / 100) * (h - 10);
      return `${Math.round(x)},${Math.round(y)}`;
    });
    return `0,${h} ${pts.join(' ')} ${w},${h}`;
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

  get chartLabels(): string[] {
    const scans = this.chartScans;
    if (scans.length === 0) return ['No data'];
    if (scans.length <= 3) return scans.map(s => s.date.split(',')[0]);
    const first = scans[0].date.split(',')[0];
    const mid = scans[Math.floor(scans.length / 2)].date.split(',')[0];
    const last = scans[scans.length - 1].date.split(',')[0];
    return [first, mid, last];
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
        bloodType: this.currentPatient.bloodType || '',
        profileImage: this.currentPatient.profileImage || '',
      };
      this.editingProfile = true;
      this.profileSaved = false;
    }
  }

  cancelEditProfile(): void {
    this.editingProfile = false;
  }

  triggerFileInput(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/jpg,image/webp';
    input.onchange = (e: Event) => {
      const target = e.target as HTMLInputElement;
      if (!target.files || !target.files[0]) return;
      const file = target.files[0];
      if (file.size > 2 * 1024 * 1024) {
        alert('Image must be less than 2 MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        this.profileForm.profileImage = reader.result as string;
        this.cdr.detectChanges();
      };
      reader.readAsDataURL(file);
    };
    input.click();
  }

  saveProfile(): void {
    if (!this.currentPatient) return;
    const updated = this.data.updateProfile(this.currentPatient.id, this.profileForm);
    if (updated) {
      this.currentPatient = updated;
      this.editingProfile = false;
      this.profileSaved = true;
      setTimeout(() => { this.profileSaved = false; }, 3000);
    }
  }

  signOut(): void {
    this.data.logout();
    this.router.navigate(['/login']);
  }
}
