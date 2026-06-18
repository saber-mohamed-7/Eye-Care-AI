import { Component, OnInit } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { DataService, User } from '../../services/data.service';
import { HttpClient, HttpHeaders } from '@angular/common/http'; // 👈 استيراد الـ HttpClient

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
  selectedFile: File | null = null; // 👈 متغير جديد عشان يحفظ الملف الحقيقي اللي هيتبعت

  private analyzeInterval: ReturnType<typeof setInterval> | null = null;

  // 👈 ضفنا الـ HttpClient هنا في الـ constructor
  constructor(private router: Router, private data: DataService, private http: HttpClient) {}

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
    this.selectedFile = f; // 👈 حفظ الملف هنا عشان نبعته في الـ API
    this.hasFile = true;
    this.fileName = f.name;
    this.fileMeta = (f.size / 1048576).toFixed(1) + ' MB · Ready to analyze';
    this.filePreviewVisible = true;
    this.isDzLoaded = true;
    this.analyzeDisabled = false;
    this.analyzeTxt = 'Analyze image';
  }

  removeFile(): void {
    this.selectedFile = null; // 👈 تفريغ الملف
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
    // 👈 التأكد إن الملف موجود قبل التحليل
    if (!this.hasFile || !this.currentUser || !this.selectedFile) return;
    
    this.isRunning = true;
    this.analyzeDisabled = true;
    let d = 0;
    this.analyzeInterval = setInterval(() => {
      d = (d + 1) % 4;
      this.analyzeTxt = 'Analyzing' + '.'.repeat(d);
    }, 400);

    // 1. تجهيز الصورة عشان تتبعت للباك إند
    const formData = new FormData();
    formData.append('file', this.selectedFile);

    // 2. الحصول على التوكن (لو عامل نظام Login)
    const token = localStorage.getItem('token') || ''; 
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);

    // 3. إرسال الطلب للـ C# Backend// 3. إرسال الطلب للـ C# Backend
this.http.post<any>('https://localhost:7077/api/Scan/upload', formData, { headers }).subscribe({
  next: (apiResponse) => {
    if (this.analyzeInterval) clearInterval(this.analyzeInterval);

    // 4. استخراج النتيجة من الـ API
    // 💡 لاحظ: لو السيرفر بيبعت الداتا مباشرة بدون "data"، شيل ".data" من السطر الجاي
    const responseData = apiResponse.data ? apiResponse.data : apiResponse; 

    const scanId = `SC-${1000 + this.data.getScans().length + 1}`;
    const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    let riskLevel: 'low' | 'medium' | 'high' = 'medium';
    if (responseData.result.toLowerCase().includes('normal')) riskLevel = 'low';
    else if (responseData.confidence >= 85) riskLevel = 'high';

    // 5. حفظ النتيجة الحقيقية في الـ DataService
    this.data.scans.push({
      id: scanId,
      patientId: this.currentUser!.id,
      patientName: responseData.patientName || this.patientName, 
      date: today,
      result: responseData.result, 
      confidence: responseData.confidence, 
      risk: riskLevel,
      status: 'reviewed', 
      heatmapBase64: responseData.heatmapBase64,
      // 💡 السطر ده كان ناقص عندك!
      description: responseData.description || responseData.reportText || 'No description from API' 
    });

    // ... (أكواد الإشعارات زي ما هي) ...

    // 6. 💡 التعديل الأهم: نخزن في المتصفح الداتا شاملة الوصف!
    localStorage.setItem('eyecare_last_scan', JSON.stringify({
      id: scanId, 
      date: today, 
      result: responseData.result,
      confidence: responseData.confidence, 
      risk: riskLevel,
      patientName: responseData.patientName || this.patientName, 
      fileName: this.fileName,
      heatmapBase64: responseData.heatmapBase64,
      // 💡 السطر ده كان ناقص وهو اللي عامل المشكلة كلها!
      description: responseData.description || responseData.reportText 
    }));

    this.router.navigate(['/results']);
  },
  error: (err) => {
    // ... كود الإيرور زي ما هو
  }
});
  }
}