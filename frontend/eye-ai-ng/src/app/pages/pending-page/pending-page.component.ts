import { Component } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { DataService } from '../../services/data.service';

@Component({
  selector: 'app-pending-page',
  standalone: true,
  imports: [RouterModule],
  template: `
    <section class="pending-page">
      <div class="card">
        <div class="logo">
          <div class="logo-ico">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
            </svg>
          </div>
          <span class="logo-name">EyeCare AI</span>
        </div>

        <div class="icon-wrap">
          <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#854f0b" stroke-width="1.5">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
        </div>

        <h2>Account Pending Approval</h2>
        <p class="sub">Thank you for registering, <strong>Dr. {{doctorName}}</strong>!</p>

        <div class="info-box">
          <div class="info-icon">ℹ️</div>
          <div>
            <strong>What happens next?</strong>
            <p>Our admin team will review your medical license and credentials. You'll receive a notification once your account is approved.</p>
          </div>
        </div>

        <div class="steps-list">
          <div class="s-item done"><div class="s-dot"></div><span>Account created</span></div>
          <div class="s-item active"><div class="s-dot"></div><span>Admin review in progress</span></div>
          <div class="s-item"><div class="s-dot"></div><span>Account activated</span></div>
        </div>

        <div class="details">
          <div class="d-row"><span class="d-lbl">Email</span><span class="d-val">{{doctorEmail}}</span></div>
          <div class="d-row"><span class="d-lbl">Specialty</span><span class="d-val">{{specialty}}</span></div>
          <div class="d-row"><span class="d-lbl">License</span><span class="d-val">{{license}}</span></div>
          <div class="d-row"><span class="d-lbl">Status</span><span class="d-val status-pending">Pending</span></div>
        </div>

        <button class="btn-back" (click)="goLogin()">← Back to Login</button>
      </div>
    </section>
  `,
  styles: [`
    :host { display:flex; align-items:center; justify-content:center; min-height:100vh; padding:20px; }
    .card { background:var(--card); border:1px solid var(--border); border-radius:20px; padding:40px 32px; width:100%; max-width:440px; box-shadow:0 8px 32px rgba(24,95,165,.10); text-align:center; }
    .logo { display:flex; align-items:center; gap:9px; justify-content:center; margin-bottom:28px; }
    .logo-ico { width:36px; height:36px; background:var(--p); border-radius:10px; display:flex; align-items:center; justify-content:center; }
    .logo-name { font-size:16px; font-weight:700; }
    .icon-wrap { margin-bottom:18px; }
    h2 { font-size:22px; font-weight:700; margin-bottom:8px; color:var(--warn); }
    .sub { font-size:14px; color:var(--muted); margin-bottom:22px; }
    .sub strong { color:var(--text); }
    .info-box { display:flex; gap:12px; text-align:left; padding:16px; background:var(--warn-bg); border:1px solid rgba(133,79,11,.15); border-radius:var(--rsm); margin-bottom:22px; font-size:13px; color:var(--warn); line-height:1.6; }
    .info-box strong { display:block; margin-bottom:4px; color:var(--text); font-size:14px; }
    .info-box p { margin:0; }
    .info-icon { font-size:20px; flex-shrink:0; }
    .steps-list { display:flex; flex-direction:column; gap:0; margin-bottom:22px; padding:0 20px; }
    .s-item { display:flex; align-items:center; gap:12px; padding:12px 0; font-size:13px; color:var(--muted); position:relative; }
    .s-item:not(:last-child)::after { content:""; position:absolute; left:7px; top:32px; width:2px; height:20px; background:var(--border); }
    .s-item.done { color:var(--success); }
    .s-item.done::after { background:var(--success); }
    .s-item.active { color:var(--warn); font-weight:700; }
    .s-dot { width:16px; height:16px; border-radius:50%; border:2px solid var(--border); flex-shrink:0; }
    .s-item.done .s-dot { background:var(--success); border-color:var(--success); }
    .s-item.active .s-dot { background:var(--warn); border-color:var(--warn); box-shadow:0 0 0 4px var(--warn-bg); }
    .details { background:var(--bg); border:1px solid var(--border); border-radius:var(--rsm); padding:14px; margin-bottom:22px; text-align:left; }
    .d-row { display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid var(--border); font-size:13px; }
    .d-row:last-child { border-bottom:none; }
    .d-lbl { color:var(--muted); }
    .d-val { font-weight:700; }
    .status-pending { color:var(--warn); background:var(--warn-bg); padding:2px 10px; border-radius:50px; font-size:11px; }
    .btn-back { width:100%; padding:12px; background:var(--p); border:none; border-radius:var(--rsm); font-size:14px; font-weight:700; color:#fff; cursor:pointer; transition:.15s; }
    .btn-back:hover { background:var(--pd); }
    @media(max-width:480px) { .card { padding:28px 18px; } }
  `]
})
export class PendingPageComponent {
  doctorName = '';
  doctorEmail = '';
  specialty = '';
  license = '';

  constructor(private router: Router, private data: DataService) {
    const user = this.data.loadCurrentUser();
    if (user && user.role === 'doctor' && user.status === 'pending') {
      this.doctorName = `${user.fname} ${user.lname}`;
      this.doctorEmail = user.email;
      this.specialty = user.specialty || '—';
      this.license = user.licenseNo || '—';
    } else {
      this.router.navigate(['/login']);
    }
  }

  goLogin(): void {
    this.data.logout();
    this.router.navigate(['/login']);
  }
}
