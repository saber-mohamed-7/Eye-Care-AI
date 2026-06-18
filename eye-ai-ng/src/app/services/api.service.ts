import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, tap, timeout } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { User, Scan, Message, AuditLog, Notification , ApiResponse, DashboardStats, PaginatedResponse} from './data.service';

// ═══════════════════════════════════════════════════════════
//  API Response Interfaces
// ═══════════════════════════════════════════════════════════



export interface LoginResponse {
  success: boolean;
  token?: string;
  user?: User;
  error?: string;
}

export interface RegisterResponse {
  success: boolean;
  user?: User;
  error?: string;
}

export interface ScanUploadResponse {
  success: boolean;
  scan?: Scan;
  error?: string;
}

// ═══════════════════════════════════════════════════════════
//  API Service — Central HTTP Client
// ═══════════════════════════════════════════════════════════
//
//  Usage:
//    1. Set environment.useApi = true  when backend is ready
//    2. Update environment.apiUrl     to your backend URL
//    3. Inject ApiService in components / DataService
//
//  All methods return Observable<T>, making it easy to
//  subscribe from components or pipe into DataService.
// ═══════════════════════════════════════════════════════════

@Injectable({ providedIn: 'root' })
export class ApiService {

  private baseUrl = environment.apiUrl;
  private tokenKey = 'eyecare_auth_token';
  private baseUrll = 'https://localhost:7077/api/v1/admin';
  
 // 🟢 ميثود الحظر/الفك
  toggleBlockUser(userId: string, isBlocked: boolean) {
    // 💡 لاحظ هنا شيلنا v1/admin لأنها موجودة أصلاً في baseUrl1
    return this.http.put(`${this.baseUrll}/users/${userId}/block`, isBlocked);
  }

  // 🔴 ميثود الحذف
  deleteUser(userId: string) {
    // 💡 ونفس الكلام هنا، الرابط هيبقى baseUrl1 + /users/id
    return this.http.delete(`${this.baseUrll}/users/${userId}`);
  }

  // Auth state observable — components can subscribe
  private authTokenSubject = new BehaviorSubject<string | null>(this.getStoredToken());
  public authToken$ = this.authTokenSubject.asObservable();

  constructor(private http: HttpClient) {}

  // ════════════════════════════════════════════
  //  TOKEN MANAGEMENT
  // ════════════════════════════════════════════

  private getStoredToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  setToken(token: string): void {
    localStorage.setItem(this.tokenKey, token);
    this.authTokenSubject.next(token);
  }

  clearToken(): void {
    localStorage.removeItem(this.tokenKey);
    this.authTokenSubject.next(null);
  }

  get isAuthenticated(): boolean {
    return !!this.getStoredToken();
  }

  private get headers(): HttpHeaders {
    const token = this.getStoredToken();
    let headers = new HttpHeaders({
      'Content-Type': 'application/json',
    });
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  }

  private get multipartHeaders(): HttpHeaders {
    const token = this.getStoredToken();
    let headers = new HttpHeaders();
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    // Don't set Content-Type — browser sets it with boundary for FormData
    return headers;
  }

  // ════════════════════════════════════════════
  //  AUTH ENDPOINTS
  // ════════════════════════════════════════════

  /** Login with email or username */
setRefreshToken(token: string): void {
  localStorage.setItem('refreshToken', token);
}
  
 login(identifier: string, password: string, role: string): Observable<LoginResponse> {
  return this.http.post<LoginResponse>(
    `${this.baseUrl}/Identity/Accounts/Login`,
    {
      EmailOrUserName: identifier,
      password: password,
      role: role
    },
    { headers: this.headers }
  ).pipe(
    timeout(environment.requestTimeout),

    tap((res: any) => {
      // خزّن الـ access token
      if (res?.token) {
        this.setToken(res.token);
      }

      // خزّن الـ refresh token
      if (res?.refreshToken) {
        this.setRefreshToken(res.refreshToken);
      }
    }),

    catchError(this.handleError)
  );
}

  register(userData: any): Observable<any> {
    return this.http.post<RegisterResponse>(
      `${this.baseUrl}/Identity/Accounts/Register`,
      userData,
      { headers: this.headers }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  logout(): Observable<ApiResponse<null>> {
    return this.http.post<ApiResponse<null>>(
      `${this.baseUrl}/Identity/Accounts/Logout`,
      {},
      { headers: this.headers }
    ).pipe(
      tap(() => this.clearToken()),
      catchError(this.handleError)
    );
  }
  //  FORGOT PASSWORD / OTP / RESET ENDPOINTS
  // ════════════════════════════════════════════

  /** Step 1: Request OTP — sends code to user's email */
  // في api.service.ts
forgotPassword(identifier: string) {
  // غير اسم المفتاح لـ email (أو userName حسب المطلوب في الـ API عندك)
  const body = { 
    emailORUserName: identifier 
  };
  
  return this.http.post<ApiResponse<any>>(`${this.baseUrl}/Identity/Accounts/ForgetPassword`, body, {
    headers: this.headers
  }).pipe(
    timeout(environment.requestTimeout),
    catchError(this.handleError)
  );
}
  /** Step 2: Verify OTP code */
  verifyOtp(identifier: string, otpCode: string): Observable<ApiResponse<{ resetToken: string }>> {
    return this.http.post<ApiResponse<{ resetToken: string }>>(
      `${this.baseUrl}/Identity/Accounts/ValidateOTP`,
      { identifier, otpCode },
      { headers: this.headers }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  /** Resend OTP code */
  resendOtp(identifier: string): Observable<ApiResponse<{ maskedEmail: string; resendCount: number }>> {
    return this.http.post<ApiResponse<{ maskedEmail: string; resendCount: number }>>(
      `${this.baseUrl}/Identity/Accounts/ForgetPassword`,
      { identifier },
      { headers: this.headers }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  /** Step 3: Reset password with the reset token from OTP verification */
  // في ملف api.service.ts
// عدل الميثود دي عشان تقبل 3 برامترات
resetPassword(userId: string, newPassword: string, otpCode: string) {
  const body = {
    applicationUserId: userId,
    password: newPassword,
    confirmPassword:newPassword,
    otp: otpCode
  };
  
  return this.http.post<ApiResponse<any>>(
    `${this.baseUrl}/Identity/Accounts/ResetPassword`, 
    body, 
    { headers: this.headers }
  );
}
  /** Check if username is available */
  checkUsername(username: string): Observable<ApiResponse<{ available: boolean }>> {
    return this.http.get<ApiResponse<{ available: boolean }>>(
      `${this.baseUrl}/auth/check-username/${username}`,
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }

  /** Check if email is available */
  checkEmail(email: string): Observable<ApiResponse<{ available: boolean }>> {
    return this.http.get<ApiResponse<{ available: boolean }>>(
      `${this.baseUrl}/auth/check-email/${email}`,
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }

  getProfile(): Observable<ApiResponse<User>> {
    return this.http.get<ApiResponse<User>>(
      `${this.baseUrl}/auth/profile`,
      { headers: this.headers }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  updateProfile(data: Partial<User>): Observable<ApiResponse<User>> {
    return this.http.put<ApiResponse<User>>(
      `${this.baseUrl}/Identity/Accounts/GetProfile`,
      data,
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }

  // ════════════════════════════════════════════
  //  USER ENDPOINTS (Admin)
  // ════════════════════════════════════════════

  getUsers(page = 1, limit = 50): Observable<PaginatedResponse<User>> {
    return this.http.get<PaginatedResponse<User>>(
      `${this.baseUrll}/users?page=${page}&limit=${limit}`,
      { headers: this.headers }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  getUserById(id: string): Observable<ApiResponse<User>> {
    return this.http.get<ApiResponse<User>>(
      `${this.baseUrll}/users/${id}`,
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }

  getPatients(): Observable<ApiResponse<User[]>> {
    return this.http.get<ApiResponse<User[]>>(
      `${this.baseUrll}/users/patients`,
      { headers: this.headers }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  getDoctors(): Observable<ApiResponse<User[]>> {
    return this.http.get<ApiResponse<User[]>>(
      `${this.baseUrll}/users/doctors`,
      { headers: this.headers }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  toggleUserStatus(userId: string): Observable<ApiResponse<User>> {
    return this.http.patch<ApiResponse<User>>(
      `${this.baseUrll}/users/${userId}/toggle-status`,
      {},
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }



  

  // ════════════════════════════════════════════
  //  DOCTOR APPROVAL ENDPOINTS
  // ════════════════════════════════════════════

  getPendingDoctors(): Observable<ApiResponse<User[]>> {
    return this.http.get<ApiResponse<User[]>>(
      `${this.baseUrl}/doctors/pending`,
      { headers: this.headers }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  approveDoctor(doctorId: string): Observable<ApiResponse<User>> {
    return this.http.post<ApiResponse<User>>(
      `${this.baseUrl}/doctors/${doctorId}/approve`,
      {},
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }

  rejectDoctor(doctorId: string): Observable<ApiResponse<null>> {
    return this.http.post<ApiResponse<null>>(
      `${this.baseUrl}/doctors/${doctorId}/reject`,
      {},
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }

  // ════════════════════════════════════════════
  //  SCAN ENDPOINTS
  // ════════════════════════════════════════════

  getScans(): Observable<ApiResponse<Scan[]>> {
    return this.http.get<ApiResponse<Scan[]>>(
      `${this.baseUrl}/scans`,
      { headers: this.headers }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  getScanById(scanId: string): Observable<ApiResponse<Scan>> {
    return this.http.get<ApiResponse<Scan>>(
      `${this.baseUrl}/scans/${scanId}`,
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }

  getScansForPatient(patientId: string): Observable<ApiResponse<Scan[]>> {
    return this.http.get<ApiResponse<Scan[]>>(
      `${this.baseUrl}/scans/patient/${patientId}`,
      { headers: this.headers }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  getPendingScans(): Observable<ApiResponse<Scan[]>> {
    return this.http.get<ApiResponse<Scan[]>>(
      `${this.baseUrl}/scans/pending`,
      { headers: this.headers }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  getReviewedScans(): Observable<ApiResponse<Scan[]>> {
    return this.http.get<ApiResponse<Scan[]>>(
      `${this.baseUrl}/scans/reviewed`,
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }

  /** Upload a retinal scan image for AI analysis */
  uploadScan(imageFile: File, patientId: string): Observable<ScanUploadResponse> {
    const formData = new FormData();
    formData.append('image', imageFile);
    formData.append('patientId', patientId);

    return this.http.post<ScanUploadResponse>(
      `${this.baseUrl}/scans/upload`,
      formData,
      { headers: this.multipartHeaders }
    ).pipe(
      timeout(60000), // Longer timeout for uploads
      catchError(this.handleError)
    );
  }

  reviewScan(scanId: string, notes: string, doctorId: string): Observable<ApiResponse<Scan>> {
    return this.http.post<ApiResponse<Scan>>(
      `${this.baseUrl}/scans/${scanId}/review`,
      { notes, doctorId },
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }

  // 🟢 إضافة ميثود جلب كل الفحوصات في ملف الخدمة
  getAllSystemScans() {
    // بنبعت طلب GET للمسار اللي حددناه في الـ C# Controller
    return this.http.get(`${this.baseUrll}/all-scans`);
  }
  // ════════════════════════════════════════════
  //  MESSAGE ENDPOINTS
  // ════════════════════════════════════════════

  getMessagesForUser(userId: string): Observable<ApiResponse<Message[]>> {
    return this.http.get<ApiResponse<Message[]>>(
      `${this.baseUrl}/messages/user/${userId}`,
      { headers: this.headers }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  getConversation(userId1: string, userId2: string): Observable<ApiResponse<Message[]>> {
    return this.http.get<ApiResponse<Message[]>>(
      `${this.baseUrl}/messages/conversation/${userId1}/${userId2}`,
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }

  getConversationPartners(userId: string): Observable<ApiResponse<{ user: User; lastMessage: Message }[]>> {
    return this.http.get<ApiResponse<{ user: User; lastMessage: Message }[]>>(
      `${this.baseUrl}/messages/partners/${userId}`,
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }

  sendMessage(fromId: string, toId: string, fromName: string, text: string, fromRole: 'patient' | 'doctor'): Observable<ApiResponse<Message>> {
    return this.http.post<ApiResponse<Message>>(
      `${this.baseUrl}/messages`,
      { fromId, toId, fromName, text, fromRole },
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }

  // ════════════════════════════════════════════
  //  NOTIFICATION ENDPOINTS
  // ════════════════════════════════════════════

  getNotifications(userId: string): Observable<ApiResponse<Notification[]>> {
    return this.http.get<ApiResponse<Notification[]>>(
      `${this.baseUrl}/notifications/${userId}`,
      { headers: this.headers }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  markNotificationRead(notificationId: string): Observable<ApiResponse<null>> {
    return this.http.patch<ApiResponse<null>>(
      `${this.baseUrl}/notifications/${notificationId}/read`,
      {},
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }

  markAllNotificationsRead(userId: string): Observable<ApiResponse<null>> {
    return this.http.patch<ApiResponse<null>>(
      `${this.baseUrl}/notifications/${userId}/read-all`,
      {},
      { headers: this.headers }
    ).pipe(
      catchError(this.handleError)
    );
  }

  // ════════════════════════════════════════════
  //  AUDIT LOG ENDPOINTS
  // ════════════════════════════════════════════

  getAuditLogs(page = 1, limit = 50): Observable<PaginatedResponse<AuditLog>> {
    return this.http.get<PaginatedResponse<AuditLog>>(
      `${this.baseUrl}/audit-logs?page=${page}&limit=${limit}`,
      { headers: this.headers }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  // ════════════════════════════════════════════
  //  DASHBOARD / STATS ENDPOINTS
  // ════════════════════════════════════════════

 getDashboardStats(): Observable<ApiResponse<DashboardStats>> {
  return this.http.get<ApiResponse<DashboardStats>>(
    // شيلنا /dashboard وخليناها /stats بس عشان تطابق صورة الـ Swagger
    `${this.baseUrll}/stats`, 
    { headers: this.headers }
  ).pipe(
    timeout(environment.requestTimeout),
    catchError(this.handleError)
  );
}



  // ════════════════════════════════════════════
  //  REPORT ENDPOINTS
  // ════════════════════════════════════════════

  /** Download a report PDF for a specific scan */
  downloadReport(scanId: string): Observable<Blob> {
    const token = this.getStoredToken();
    let headers = new HttpHeaders();
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return this.http.get(
      `${this.baseUrl}/reports/${scanId}/download`,
      { headers, responseType: 'blob' }
    ).pipe(
      timeout(environment.requestTimeout),
      catchError(this.handleError)
    );
  }

  // ════════════════════════════════════════════
  //  ERROR HANDLER
  // ════════════════════════════════════════════

  private handleError(error: HttpErrorResponse): Observable<never> {
    let errorMessage = 'An unexpected error occurred';

    if (error.error instanceof ErrorEvent) {
      // Client-side / network error
      errorMessage = `Network error: ${error.error.message}`;
    } else {
      // Server-side error
      switch (error.status) {
        case 0:
          errorMessage = 'Unable to connect to server. Please check your internet connection.';
          break;
        case 400:
          errorMessage = error.error?.message || 'Bad request. Please check your input.';
          break;
        case 401:
          errorMessage = 'Session expired. Please log in again.';
          // Could auto-redirect to login here
          localStorage.removeItem('eyecare_auth_token');
          break;
        case 403:
          errorMessage = 'You do not have permission to perform this action.';
          break;
        case 404:
          errorMessage = error.error?.message || 'Resource not found.';
          break;
        case 422:
          errorMessage = error.error?.message || 'Validation error.';
          break;
        case 500:
          errorMessage = 'Internal server error. Please try again later.';
          break;
        default:
          errorMessage = error.error?.message || `Server error (${error.status})`;
      }
    }

    console.error('[ApiService]', errorMessage, error);
    return throwError(() => ({ status: error.status, message: errorMessage }));
  }
}
