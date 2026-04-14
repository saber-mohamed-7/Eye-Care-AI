import { Component, OnInit } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { DataService, User } from '../../services/data.service';

@Component({
  selector: 'app-upload-page',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './upload-page.component.html',
  styleUrls: ['./upload-page.component.css'],
})
export class UploadPageComponent implements OnInit {
  hasFile = false;
  fileName = '—';
  fileMeta = '—';
  isDzOver = false;
  isDzLoaded = false;
  filePreviewVisible = false;
  analyzeDisabled = true;
  analyzeTxt = 'Upload an image to analyze';
  isRunning = false;

  currentUser: User | null = null;

  private analyzeInterval: ReturnType<typeof setInterval> | null = null;

  constructor(private router: Router, private data: DataService) {}

  ngOnInit(): void {
    this.currentUser = this.data.loadCurrentUser();
    if (!this.currentUser || this.currentUser.role !== 'patient') {
      this.router.navigate(['/login']);
    }
  }

  get patientName(): string {
    return this.currentUser ? `${this.currentUser.fname} ${this.currentUser.lname}` : '';
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDzOver = true;
  }

  onDragLeave(): void {
    this.isDzOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDzOver = false;
    if (event.dataTransfer?.files[0]) {
      this.loadFile(event.dataTransfer.files[0]);
    }
  }

  onSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.[0]) {
      this.loadFile(input.files[0]);
    }
  }

  private loadFile(f: File): void {
    if (f.size > 10 * 1024 * 1024) {
      alert('File too large — max 10 MB');
      return;
    }
    this.hasFile = true;
    this.fileName = f.name;
    this.fileMeta = (f.size / 1048576).toFixed(1) + ' MB · Ready to analyze';
    this.filePreviewVisible = true;
    this.isDzLoaded = true;
    this.analyzeDisabled = false;
    this.analyzeTxt = 'Analyze image';
  }

  removeFile(): void {
    this.hasFile = false;
    this.fileName = '—';
    this.fileMeta = '—';
    this.filePreviewVisible = false;
    this.isDzLoaded = false;
    this.isRunning = false;
    this.analyzeDisabled = true;
    this.analyzeTxt = 'Upload an image to analyze';
  }

  runAnalysis(): void {
    if (!this.hasFile || !this.currentUser) return;
    this.isRunning = true;
    this.analyzeDisabled = true;
    let d = 0;
    this.analyzeInterval = setInterval(() => {
      d = (d + 1) % 4;
      this.analyzeTxt = 'Analyzing' + '.'.repeat(d);
    }, 400);

    setTimeout(() => {
      if (this.analyzeInterval) clearInterval(this.analyzeInterval);

      // Generate realistic AI scan result
      const results = [
        { result: 'Normal — No Abnormalities', risk: 'low' as const, confidence: 92 + Math.round(Math.random() * 7) },
        { result: 'Diabetic Retinopathy Detected', risk: 'high' as const, confidence: 80 + Math.round(Math.random() * 14) },
        { result: 'Macular Degeneration Signs', risk: 'medium' as const, confidence: 75 + Math.round(Math.random() * 18) },
        { result: 'Glaucoma Suspect', risk: 'medium' as const, confidence: 70 + Math.round(Math.random() * 20) },
        { result: 'Mild Cataracts Detected', risk: 'medium' as const, confidence: 78 + Math.round(Math.random() * 15) },
        { result: 'Normal — No Abnormalities', risk: 'low' as const, confidence: 95 + Math.round(Math.random() * 4) },
      ];
      const pick = results[Math.floor(Math.random() * results.length)];

      const scanId = `SC-${1000 + this.data.getScans().length + 1}`;
      const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

      // Create real scan in DataService
      this.data.scans.push({
        id: scanId,
        patientId: this.currentUser!.id,
        patientName: this.patientName,
        date: today,
        result: pick.result,
        confidence: pick.confidence,
        risk: pick.risk,
        status: 'pending',
      });

      // Notifications
      this.data.notifications.push({
        userId: this.currentUser!.id,
        text: `Your scan ${scanId} has been analyzed: ${pick.result}`,
        time: 'Just now',
        read: false,
      });
      this.data.notifications.push({
        userId: 'admin-1',
        text: `New scan ${scanId} from ${this.patientName} requires review`,
        time: 'Just now',
        read: false,
      });

      this.data.addLog(`Scan ${scanId} uploaded by ${this.patientName}`, 'System', 'system');

      // Store last scan info for results page
      localStorage.setItem('eyecare_last_scan', JSON.stringify({
        id: scanId, date: today, result: pick.result,
        confidence: pick.confidence, risk: pick.risk,
        patientName: this.patientName, fileName: this.fileName,
      }));

      this.router.navigate(['/results']);
    }, 2600);
  }
}
