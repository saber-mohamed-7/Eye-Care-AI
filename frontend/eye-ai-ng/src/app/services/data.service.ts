import { inject, Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { map, tap, catchError } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { ApiService } from './api.service';

// ═══════════════════════════════════════════════════════════
//  Interfaces
// ═══════════════════════════════════════════════════════════

export interface User {
  id: string;
  username: string;
  fname: string;
  lname: string;
  email: string;
  password: string;
  role: 'patient' | 'doctor' | 'admin';
  status: 'active' | 'pending' | 'inactive';
  joinedDate: string;
  phone?: string;
  profileImage?: string;
  emailVerified?: boolean;
  // Patient fields
  dob?: string;
  gender?: string;
  bloodType?: string;
  // Doctor fields
  specialty?: string;
  licenseNo?: string;
  hospital?: string;
  experience?: string;
}

export interface Scan {
  id: string;
  patientId: string;
  patientName: string;
  date: string;
  result: string;
  confidence: number;
  risk: 'low' | 'medium' | 'high';
  status: 'pending' | 'reviewed';
  doctorNotes?: string;
  reviewedBy?: string;
}

export interface Message {
  id: string;
  fromId: string;
  toId: string;
  fromName: string;
  text: string;
  time: string;
  fromRole: 'patient' | 'doctor';
}

export interface AuditLog {
  action: string;
  user: string;
  time: string;
  type: 'user' | 'system' | 'security';
}

export interface Notification {
  userId: string;
  text: string;
  time: string;
  read: boolean;
}

const STORAGE_KEY = 'eyecare_data';

// ═══════════════════════════════════════════════════════════
//  DataService — Unified data layer
//
//  ┌──────────────┐     useApi = true      ┌────────────┐
//  │  Components   │ ────────────────────► │ ApiService  │ ──► Backend
//  │               │                       └────────────┘
//  │               │     useApi = false     ┌────────────┐
//  │               │ ────────────────────► │ localStorage│
//  └──────────────┘                       └────────────┘
//
//  Toggle:  environment.useApi  (in environments/environment.ts)
// ═══════════════════════════════════════════════════════════

@Injectable({ providedIn: 'root' })
export class DataService {
  users: User[] = [];
  scans: Scan[] = [];
  messages: Message[] = [];
  auditLogs: AuditLog[] = [];
  notifications: Notification[] = [];

  currentUser: User | null = null;

  /** Check if we should use real API */
  get useApi(): boolean {
    return environment.useApi;
  }

  private api = inject(ApiService);

  private static readonly SEED_VERSION = '4';

  constructor() {
    if (!this.useApi) {
      // Offline mode — load from localStorage
      this.load();
      const storedVersion = localStorage.getItem('eyecare_seed_version');
      if (this.users.length === 0 || storedVersion !== DataService.SEED_VERSION) {
        this.seed();
        this.save();
        localStorage.setItem('eyecare_seed_version', DataService.SEED_VERSION);
        localStorage.removeItem('eyecare_current_user');
      }
    }
  }

  // ════════════════════════════════════════════
  //  PERSISTENCE (localStorage — offline mode)
  // ════════════════════════════════════════════
  private save(): void {
    const data = {
      users: this.users,
      scans: this.scans,
      messages: this.messages,
      auditLogs: this.auditLogs,
      notifications: this.notifications,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  private load(): void {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const data = JSON.parse(raw);
        this.users = data.users || [];
        this.scans = data.scans || [];
        this.messages = data.messages || [];
        this.auditLogs = data.auditLogs || [];
        this.notifications = data.notifications || [];
      } catch { this.seed(); }
    }
  }

  // ════════════════════════════════════════════
  //  SEED DATA (offline mode only)
  // ════════════════════════════════════════════
  private seed(): void {
    const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    this.users = [
      { id: 'admin-1', username: 'admin', fname: 'Mahmoud', lname: 'Kamal', email: 'admin@eyecare.ai', password: 'admin123', role: 'admin', status: 'active', joinedDate: 'Jan 1, 2025', emailVerified: true },
      { id: 'doc-1', username: 'dr.eman', fname: 'Eman', lname: 'Hosny', email: 'eman@eyecare.ai', password: 'doctor123', role: 'doctor', status: 'active', joinedDate: 'Feb 10, 2025', specialty: 'Ophthalmologist', licenseNo: 'MD-78451', hospital: 'Cairo Eye Hospital', experience: '12', emailVerified: true },
      { id: 'doc-2', username: 'dr.omar', fname: 'Omar', lname: 'Tarek', email: 'omar.t@eyecare.ai', password: 'doctor123', role: 'doctor', status: 'active', joinedDate: 'Mar 5, 2025', specialty: 'Retina Specialist', licenseNo: 'MD-55210', hospital: 'Nile Medical Center', experience: '8', emailVerified: true },
      { id: 'doc-3', username: 'dr.hana', fname: 'Hana', lname: 'Samir', email: 'hana.s@eyecare.ai', password: 'doctor123', role: 'doctor', status: 'active', joinedDate: 'Apr 20, 2025', specialty: 'Glaucoma Specialist', licenseNo: 'MD-33098', hospital: 'Alexandria Eye Clinic', experience: '10', emailVerified: true },
      { id: 'pat-1', username: 'ahmed_h', fname: 'Ahmed', lname: 'Hassan', email: 'ahmed@email.com', password: 'patient123', role: 'patient', status: 'active', joinedDate: 'May 12, 2025', dob: '1985-03-22', gender: 'Male', bloodType: 'A+', emailVerified: true },
      { id: 'pat-2', username: 'sara_a', fname: 'Sara', lname: 'Ahmed', email: 'sara@email.com', password: 'patient123', role: 'patient', status: 'active', joinedDate: 'Jun 3, 2025', dob: '1990-08-15', gender: 'Female', bloodType: 'O+', emailVerified: true },
      { id: 'pat-3', username: 'laila_m', fname: 'Laila', lname: 'Mansour', email: 'laila@email.com', password: 'patient123', role: 'patient', status: 'active', joinedDate: 'Jul 18, 2025', dob: '1978-11-05', gender: 'Female', bloodType: 'B+', emailVerified: true },
      { id: 'pat-4', username: 'mohamed_k', fname: 'Mohamed', lname: 'Khaled', email: 'mohamed@email.com', password: 'patient123', role: 'patient', status: 'active', joinedDate: 'Aug 1, 2025', dob: '1992-01-30', gender: 'Male', bloodType: 'AB+', emailVerified: true },
      { id: 'pat-5', username: 'nour_d', fname: 'Nour', lname: 'El-Din', email: 'nour@email.com', password: 'patient123', role: 'patient', status: 'active', joinedDate: 'Sep 14, 2025', dob: '1988-06-10', gender: 'Female', bloodType: 'A-', emailVerified: true },
      { id: 'pat-6', username: 'fatima_y', fname: 'Fatima', lname: 'Youssef', email: 'fatima@email.com', password: 'patient123', role: 'patient', status: 'active', joinedDate: 'Oct 22, 2025', dob: '1995-04-18', gender: 'Female', bloodType: 'O-', emailVerified: true },
    ];

    this.scans = [
      { id: 'SC-1001', patientId: 'pat-1', patientName: 'Ahmed Hassan', date: 'Mar 20, 2026', result: 'Diabetic Retinopathy Detected', confidence: 94, risk: 'high', status: 'pending' },
      { id: 'SC-1002', patientId: 'pat-2', patientName: 'Sara Ahmed', date: 'Mar 19, 2026', result: 'Normal — No Abnormalities', confidence: 97, risk: 'low', status: 'reviewed', doctorNotes: 'All clear. Schedule follow-up in 6 months.', reviewedBy: 'doc-1' },
      { id: 'SC-1003', patientId: 'pat-3', patientName: 'Laila Mansour', date: 'Mar 18, 2026', result: 'Macular Degeneration Signs', confidence: 88, risk: 'medium', status: 'pending' },
      { id: 'SC-1004', patientId: 'pat-4', patientName: 'Mohamed Khaled', date: 'Mar 17, 2026', result: 'Normal — No Abnormalities', confidence: 96, risk: 'low', status: 'reviewed', doctorNotes: 'Healthy retina. No concerns.', reviewedBy: 'doc-2' },
      { id: 'SC-1005', patientId: 'pat-1', patientName: 'Ahmed Hassan', date: 'Mar 15, 2026', result: 'Glaucoma Suspect', confidence: 78, risk: 'medium', status: 'pending' },
      { id: 'SC-1006', patientId: 'pat-5', patientName: 'Nour El-Din', date: 'Mar 14, 2026', result: 'Normal — No Abnormalities', confidence: 95, risk: 'low', status: 'reviewed', doctorNotes: 'Looks good.', reviewedBy: 'doc-1' },
      { id: 'SC-1007', patientId: 'pat-6', patientName: 'Fatima Youssef', date: 'Mar 12, 2026', result: 'Mild Cataracts Detected', confidence: 82, risk: 'medium', status: 'pending' },
      { id: 'SC-1008', patientId: 'pat-2', patientName: 'Sara Ahmed', date: 'Mar 10, 2026', result: 'Normal — No Abnormalities', confidence: 93, risk: 'low', status: 'reviewed', doctorNotes: 'Continue monitoring.', reviewedBy: 'doc-3' },
    ];

    this.messages = [
      { id: 'm1', fromId: 'pat-1', toId: 'doc-1', fromName: 'Ahmed Hassan', text: 'Dr. Eman, I have a question about my latest scan results.', time: '10 min ago', fromRole: 'patient' },
      { id: 'm2', fromId: 'doc-1', toId: 'pat-1', fromName: 'Dr. Eman Hosny', text: 'Hi Ahmed, your latest scan shows mild signs. We should discuss this during your follow-up.', time: '8 min ago', fromRole: 'doctor' },
      { id: 'm3', fromId: 'pat-1', toId: 'doc-1', fromName: 'Ahmed Hassan', text: 'Thank you. Should I be worried?', time: '5 min ago', fromRole: 'patient' },
      { id: 'm4', fromId: 'pat-2', toId: 'doc-1', fromName: 'Sara Ahmed', text: 'Can I get a copy of my latest report?', time: '1 hr ago', fromRole: 'patient' },
      { id: 'm5', fromId: 'pat-3', toId: 'doc-2', fromName: 'Laila Mansour', text: 'Dr. Omar, when will my scan results be ready?', time: '2 hrs ago', fromRole: 'patient' },
    ];

    this.auditLogs = [
      { action: 'System initialized with seed data', user: 'System', time: today, type: 'system' },
      { action: 'Admin account created', user: 'Admin User', time: today, type: 'user' },
      { action: 'Dr. Eman Hosny registered and approved', user: 'Admin User', time: 'Feb 10, 2025', type: 'user' },
      { action: 'Dr. Omar Tarek registered and approved', user: 'Admin User', time: 'Mar 5, 2025', type: 'user' },
    ];

    this.notifications = [
      { userId: 'admin-1', text: 'New scan SC-1001 requires review', time: '2 hrs ago', read: false },
      { userId: 'admin-1', text: 'System backup completed successfully', time: '1 day ago', read: false },
      { userId: 'doc-1', text: 'New scan from Ahmed Hassan awaiting review', time: '2 hrs ago', read: false },
      { userId: 'doc-1', text: 'Sara Ahmed requested a report copy', time: '1 hr ago', read: false },
      { userId: 'pat-1', text: 'Your scan SC-1001 results are ready', time: '2 hrs ago', read: false },
      { userId: 'pat-2', text: 'Your scan SC-1002 has been reviewed', time: '1 day ago', read: false },
    ];
  }

  // ════════════════════════════════════════════════════════
  //  AUTH
  //  When useApi=true, returns Observable. Components can
  //  subscribe; when useApi=false, returns sync result
  //  wrapped in Observable for consistent API.
  // ════════════════════════════════════════════════════════

  login(identifier: string, password: string, role: 'patient' | 'doctor' | 'admin'): { success: boolean; user?: User; error?: string } {
    // ── Offline mode (localStorage) ──
    // Support login by email OR username
    const user = this.users.find(u =>
      (u.email === identifier || u.username === identifier) && u.role === role
    );

    if (!user) {
      return { success: false, error: 'No account found with this email/username and role.' };
    }
    if (user.password !== password) {
      return { success: false, error: 'Incorrect password. Please try again.' };
    }
    if (user.status === 'pending') {
      this.currentUser = user;
      return { success: false, error: 'PENDING' };
    }
    if (user.status === 'inactive') {
      return { success: false, error: 'Your account has been deactivated. Contact admin.' };
    }
    if (user.role === 'patient' && user.emailVerified === false) {
      return { success: false, error: 'EMAIL_NOT_VERIFIED' };
    }

    this.currentUser = user;
    localStorage.setItem('eyecare_current_user', JSON.stringify(user));
    this.addLog(`${user.fname} ${user.lname} logged in`, `${user.fname} ${user.lname}`, 'security');
    return { success: true, user };
  }

  /**
   * Login via API — use this when useApi is true.
   * Returns Observable<{ success, user?, error? }>
   */
  loginApi(email: string, password: string, role: string): Observable<{ success: boolean; user?: User; error?: string }> {
    return this.api.login(email, password, role).pipe(
      tap(res => {
        if (res.success && res.user) {
          this.currentUser = res.user;
          localStorage.setItem('eyecare_current_user', JSON.stringify(res.user));
        }
      }),
      catchError(err => of({ success: false, error: err.message }))
    );
  }

  register(userData: Partial<User>): User {
    const id = userData.role === 'doctor' ? `doc-${Date.now()}` : `pat-${Date.now()}`;
    const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    const newUser: User = {
      id,
      username: userData.username || '',
      fname: userData.fname || '',
      lname: userData.lname || '',
      email: userData.email || '',
      password: userData.password || '',
      role: userData.role || 'patient',
      status: userData.role === 'doctor' ? 'pending' : 'active',
      emailVerified: userData.role === 'doctor' ? true : false,
      joinedDate: today,
      phone: userData.phone,
      dob: userData.dob,
      gender: userData.gender,
      bloodType: userData.bloodType,
      specialty: userData.specialty,
      licenseNo: userData.licenseNo,
      hospital: userData.hospital,
      experience: userData.experience,
    };

    this.users.push(newUser);

    // Only set currentUser for doctors (they go to /pending)
    // Patients must verify email first — don't auto-login
    if (newUser.role === 'doctor') {
      this.currentUser = newUser;
      localStorage.setItem('eyecare_current_user', JSON.stringify(newUser));
    }

    if (newUser.role === 'doctor') {
      this.notifications.push({
        userId: 'admin-1',
        text: `New doctor registration: Dr. ${newUser.fname} ${newUser.lname} — awaiting approval`,
        time: 'Just now',
        read: false,
      });
      this.addLog(`Dr. ${newUser.fname} ${newUser.lname} registered (pending approval)`, 'System', 'user');
    } else {
      this.addLog(`${newUser.fname} ${newUser.lname} registered`, 'System', 'user');
    }

    this.save();
    return newUser;
  }

  /** Find user by email or username */
  findUserByIdentifier(identifier: string): User | undefined {
    return this.users.find(u => u.email === identifier || u.username === identifier);
  }

  /** Update user profile (editable fields only) */
  updateProfile(userId: string, data: Partial<User>): User | null {
    const user = this.users.find(u => u.id === userId);
    if (!user) return null;

    // Only allow updating safe fields
    if (data.username !== undefined) user.username = data.username;
    if (data.fname !== undefined) user.fname = data.fname;
    if (data.lname !== undefined) user.lname = data.lname;
    if (data.phone !== undefined) user.phone = data.phone;
    if (data.dob !== undefined) user.dob = data.dob;
    if (data.gender !== undefined) user.gender = data.gender;
    if (data.bloodType !== undefined) user.bloodType = data.bloodType;
    if (data.profileImage !== undefined) user.profileImage = data.profileImage;

    this.currentUser = user;
    localStorage.setItem('eyecare_current_user', JSON.stringify(user));
    this.addLog(`${user.fname} ${user.lname} updated profile`, `${user.fname} ${user.lname}`, 'user');
    this.save();
    return user;
  }

  /** Reset user password by email or username */
  resetPassword(identifier: string, newPassword: string): boolean {
    const user = this.findUserByIdentifier(identifier);
    if (!user) return false;
    user.password = newPassword;
    this.addLog(`Password reset for ${user.fname} ${user.lname}`, 'System', 'security');
    this.save();
    return true;
  }

  /**
   * Register via API — use this when useApi is true.
   */
  registerApi(userData: Partial<User>): Observable<{ success: boolean; user?: User; error?: string }> {
    return this.api.register(userData).pipe(
      tap(res => {
        if (res.success && res.user) {
          this.currentUser = res.user;
          localStorage.setItem('eyecare_current_user', JSON.stringify(res.user));
        }
      }),
      catchError(err => of({ success: false, error: err.message }))
    );
  }

  loadCurrentUser(): User | null {
    if (this.currentUser) return this.currentUser;
    const raw = localStorage.getItem('eyecare_current_user');
    if (raw) {
      try {
        this.currentUser = JSON.parse(raw);
        return this.currentUser;
      } catch { return null; }
    }
    return null;
  }

  logout(): void {
    if (this.useApi) {
      this.api.logout().subscribe();
    }
    this.currentUser = null;
    localStorage.removeItem('eyecare_current_user');
  }

  // ════════════════════════════════════════════
  //  DOCTOR APPROVAL
  // ════════════════════════════════════════════
  getPendingDoctors(): User[] {
    return this.users.filter(u => u.role === 'doctor' && u.status === 'pending');
  }

  /** API version — returns Observable */
  getPendingDoctorsApi(): Observable<User[]> {
    return this.api.getPendingDoctors().pipe(
      map(res => res.data || []),
      catchError(() => of([]))
    );
  }

  approveDoctor(doctorId: string): void {
    const doc = this.users.find(u => u.id === doctorId);
    if (doc) {
      doc.status = 'active';
      this.notifications.push({
        userId: doctorId,
        text: 'Your account has been approved! You can now access your dashboard.',
        time: 'Just now',
        read: false,
      });
      this.addLog(`Approved Dr. ${doc.fname} ${doc.lname}`, 'Admin User', 'user');
      this.save();
    }
  }

  /** API version */
  approveDoctorApi(doctorId: string): Observable<boolean> {
    return this.api.approveDoctor(doctorId).pipe(
      map(res => res.success),
      catchError(() => of(false))
    );
  }

  rejectDoctor(doctorId: string): void {
    const doc = this.users.find(u => u.id === doctorId);
    if (doc) {
      this.addLog(`Rejected Dr. ${doc.fname} ${doc.lname}`, 'Admin User', 'user');
      this.users = this.users.filter(u => u.id !== doctorId);
      this.save();
    }
  }

  /** API version */
  rejectDoctorApi(doctorId: string): Observable<boolean> {
    return this.api.rejectDoctor(doctorId).pipe(
      map(res => res.success),
      catchError(() => of(false))
    );
  }

  // ════════════════════════════════════════════
  //  USERS
  // ════════════════════════════════════════════
  getUsers(): User[] { return this.users; }
  getPatients(): User[] { return this.users.filter(u => u.role === 'patient' && u.status === 'active'); }
  getDoctors(): User[] { return this.users.filter(u => u.role === 'doctor' && u.status === 'active'); }
  getUserById(id: string): User | undefined { return this.users.find(u => u.id === id); }

  /** API versions */
  getUsersApi(): Observable<User[]> {
    return this.api.getUsers().pipe(map(res => res.data), catchError(() => of([])));
  }
  getPatientsApi(): Observable<User[]> {
    return this.api.getPatients().pipe(map(res => res.data || []), catchError(() => of([])));
  }
  getDoctorsApi(): Observable<User[]> {
    return this.api.getDoctors().pipe(map(res => res.data || []), catchError(() => of([])));
  }
  getUserByIdApi(id: string): Observable<User | undefined> {
    return this.api.getUserById(id).pipe(map(res => res.data), catchError(() => of(undefined)));
  }

  toggleUserStatus(userId: string): void {
    const user = this.users.find(u => u.id === userId);
    if (user) {
      user.status = user.status === 'active' ? 'inactive' : 'active';
      this.addLog(`${user.status === 'active' ? 'Activated' : 'Deactivated'} ${user.fname} ${user.lname}`, 'Admin User', 'user');
      this.save();
    }
  }

  /** API version */
  toggleUserStatusApi(userId: string): Observable<boolean> {
    return this.api.toggleUserStatus(userId).pipe(
      map(res => res.success),
      catchError(() => of(false))
    );
  }

  deleteUser(userId: string): void {
    const user = this.users.find(u => u.id === userId);
    if (user) {
      this.addLog(`Deleted user ${user.fname} ${user.lname}`, 'Admin User', 'user');
      this.users = this.users.filter(u => u.id !== userId);
      this.save();
    }
  }

  /** API version */
  deleteUserApi(userId: string): Observable<boolean> {
    return this.api.deleteUser(userId).pipe(
      map(res => res.success),
      catchError(() => of(false))
    );
  }

  // ════════════════════════════════════════════
  //  SCANS
  // ════════════════════════════════════════════
  getScans(): Scan[] { return this.scans; }
  getScansForPatient(patientId: string): Scan[] { return this.scans.filter(s => s.patientId === patientId); }
  getPendingScans(): Scan[] { return this.scans.filter(s => s.status === 'pending'); }
  getReviewedScans(): Scan[] { return this.scans.filter(s => s.status === 'reviewed'); }

  /** API versions */
  getScansApi(): Observable<Scan[]> {
    return this.api.getScans().pipe(map(res => res.data || []), catchError(() => of([])));
  }
  getScansForPatientApi(patientId: string): Observable<Scan[]> {
    return this.api.getScansForPatient(patientId).pipe(map(res => res.data || []), catchError(() => of([])));
  }
  getPendingScansApi(): Observable<Scan[]> {
    return this.api.getPendingScans().pipe(map(res => res.data || []), catchError(() => of([])));
  }
  getReviewedScansApi(): Observable<Scan[]> {
    return this.api.getReviewedScans().pipe(map(res => res.data || []), catchError(() => of([])));
  }

  /** Upload a scan image for AI analysis (API only) */
  uploadScan(imageFile: File, patientId: string): Observable<Scan | null> {
    return this.api.uploadScan(imageFile, patientId).pipe(
      map(res => res.scan || null),
      catchError(() => of(null))
    );
  }

  reviewScan(scanId: string, notes: string, doctorId: string): void {
    const scan = this.scans.find(s => s.id === scanId);
    if (scan) {
      scan.status = 'reviewed';
      scan.doctorNotes = notes;
      scan.reviewedBy = doctorId;
      this.notifications.push({
        userId: scan.patientId,
        text: `Your scan ${scan.id} has been reviewed by a doctor`,
        time: 'Just now',
        read: false,
      });
      this.addLog(`Scan ${scanId} reviewed`, `Doctor`, 'system');
      this.save();
    }
  }

  /** API version */
  reviewScanApi(scanId: string, notes: string, doctorId: string): Observable<boolean> {
    return this.api.reviewScan(scanId, notes, doctorId).pipe(
      map(res => res.success),
      catchError(() => of(false))
    );
  }

  // ════════════════════════════════════════════
  //  MESSAGES
  // ════════════════════════════════════════════
  getMessagesForUser(userId: string): Message[] {
    return this.messages.filter(m => m.fromId === userId || m.toId === userId);
  }

  getConversation(userId1: string, userId2: string): Message[] {
    return this.messages.filter(m =>
      (m.fromId === userId1 && m.toId === userId2) || (m.fromId === userId2 && m.toId === userId1)
    );
  }

  getConversationPartners(userId: string): { user: User; lastMessage: Message }[] {
    const msgs = this.getMessagesForUser(userId);
    const partnerIds = new Set<string>();
    msgs.forEach(m => {
      if (m.fromId === userId) partnerIds.add(m.toId);
      else partnerIds.add(m.fromId);
    });
    return Array.from(partnerIds).map(pid => {
      const user = this.getUserById(pid)!;
      const conv = this.getConversation(userId, pid);
      return { user, lastMessage: conv[conv.length - 1] };
    }).filter(p => p.user);
  }

  /** API versions */
  getMessagesForUserApi(userId: string): Observable<Message[]> {
    return this.api.getMessagesForUser(userId).pipe(map(res => res.data || []), catchError(() => of([])));
  }
  getConversationApi(userId1: string, userId2: string): Observable<Message[]> {
    return this.api.getConversation(userId1, userId2).pipe(map(res => res.data || []), catchError(() => of([])));
  }
  getConversationPartnersApi(userId: string): Observable<{ user: User; lastMessage: Message }[]> {
    return this.api.getConversationPartners(userId).pipe(map(res => res.data || []), catchError(() => of([])));
  }

  sendMessage(fromId: string, toId: string, fromName: string, text: string, fromRole: 'patient' | 'doctor'): void {
    this.messages.push({
      id: `m${Date.now()}`,
      fromId, toId, fromName, text,
      time: 'Just now',
      fromRole,
    });
    this.save();
  }

  /** API version */
  sendMessageApi(fromId: string, toId: string, fromName: string, text: string, fromRole: 'patient' | 'doctor'): Observable<boolean> {
    return this.api.sendMessage(fromId, toId, fromName, text, fromRole).pipe(
      map(res => res.success),
      catchError(() => of(false))
    );
  }

  // ════════════════════════════════════════════
  //  NOTIFICATIONS
  // ════════════════════════════════════════════
  getNotificationsForUser(userId: string): Notification[] {
    return this.notifications.filter(n => n.userId === userId);
  }

  /** API version */
  getNotificationsForUserApi(userId: string): Observable<Notification[]> {
    return this.api.getNotifications(userId).pipe(map(res => res.data || []), catchError(() => of([])));
  }

  markNotifRead(userId: string, index: number): void {
    const notifs = this.getNotificationsForUser(userId);
    if (notifs[index]) {
      notifs[index].read = true;
      this.save();
    }
  }

  markAllRead(userId: string): void {
    this.notifications.filter(n => n.userId === userId).forEach(n => n.read = true);
    this.save();
  }

  /** API version */
  markAllReadApi(userId: string): Observable<boolean> {
    return this.api.markAllNotificationsRead(userId).pipe(
      map(res => res.success),
      catchError(() => of(false))
    );
  }

  // ════════════════════════════════════════════
  //  AUDIT LOGS
  // ════════════════════════════════════════════
  getLogs(): AuditLog[] { return this.auditLogs; }

  /** API version */
  getLogsApi(page = 1, limit = 50): Observable<AuditLog[]> {
    return this.api.getAuditLogs(page, limit).pipe(map(res => res.data), catchError(() => of([])));
  }

  addLog(action: string, user: string, type: 'user' | 'system' | 'security'): void {
    const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    this.auditLogs.unshift({ action, user, time: today, type });
    this.save();
  }

  // ════════════════════════════════════════════
  //  DASHBOARD STATS
  // ════════════════════════════════════════════
  get totalUsers(): number { return this.users.filter(u => u.role !== 'admin').length; }
  get activeDoctors(): number { return this.getDoctors().length; }
  get totalScans(): number { return this.scans.length; }
  get pendingScansCount(): number { return this.getPendingScans().length; }
  get pendingDoctorsCount(): number { return this.getPendingDoctors().length; }

  /** API version — get all stats in one call */
  getDashboardStatsApi(): Observable<{
    totalUsers: number;
    activeDoctors: number;
    totalScans: number;
    pendingScans: number;
    pendingDoctors: number;
  }> {
    return this.api.getDashboardStats().pipe(
      map(res => res.data || {
        totalUsers: 0, activeDoctors: 0, totalScans: 0,
        pendingScans: 0, pendingDoctors: 0
      }),
      catchError(() => of({
        totalUsers: 0, activeDoctors: 0, totalScans: 0,
        pendingScans: 0, pendingDoctors: 0
      }))
    );
  }

  // ════════════════════════════════════════════
  //  REPORTS (API only)
  // ════════════════════════════════════════════
  downloadReportApi(scanId: string): Observable<Blob> {
    return this.api.downloadReport(scanId);
  }

  // ════════════════════════════════════════════
  //  RESET
  // ════════════════════════════════════════════
  resetData(): void {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('eyecare_current_user');
    this.seed();
    this.save();
  }
}
