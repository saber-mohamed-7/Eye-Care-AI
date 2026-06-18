import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { DataService } from '../../services/data.service'; // تأكد من المسار الصحيح للخدمة عندك
import jsPDF from 'jspdf';

interface ReportRow {
  id: string;
  date: string;
  disease: string;
  type: string;
  severity: any; // 💡 تغيير النوع لـ any سيلغي الخطأ فوراً
  conf: number;
  doctor: string;
  color: string;
  heatmapBase64?: string;
}

@Component({
  selector: 'app-reports-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './reports-page.component.html',
  styleUrls: ['./reports-page.component.css'],
})
export class ReportsPageComponent implements OnInit {
  data: ReportRow[] = [
    { id: 'SC-001', date: '2026-03-02', disease: 'Normal',      type: 'Routine checkup',  severity: 'Low',    conf: 94, doctor: 'Dr. Sarah Williams',   color: '#1d9e75' },
    { id: 'SC-002', date: '2026-02-20', disease: 'Retinopathy', type: 'Diabetic DR',       severity: 'High',   conf: 92, doctor: 'Dr. James Rodriguez', color: '#e24b4a' },
    { id: 'SC-003', date: '2026-02-10', disease: 'Glaucoma',    type: 'Open-angle',        severity: 'High',   conf: 88, doctor: 'Dr. Sarah Williams',   color: '#534ab7' },
    { id: 'SC-004', date: '2026-01-28', disease: 'Cataracts',   type: 'Stage 2',           severity: 'Medium', conf: 85, doctor: 'Dr. Lee Chen',          color: '#ba7517' },
    { id: 'SC-005', date: '2026-01-15', disease: 'Normal',      type: 'Annual exam',       severity: 'Low',    conf: 96, doctor: 'Dr. James Rodriguez', color: '#1d9e75' },
    { id: 'SC-006', date: '2025-12-20', disease: 'Retinopathy', type: 'Early stage',       severity: 'Medium', conf: 78, doctor: 'Dr. Sarah Williams',   color: '#e24b4a' },
  ];

  filteredRows: ReportRow[] = [];

  // Filter state
  searchQuery = '';
  filterDisease = '';
  filterSeverity = '';
  sortBy = 'date-desc';

  constructor(private router: Router, private dataService: DataService) {}

// ngOnInit inside reports-page.component.ts
ngOnInit(): void {
  this.dataService.getUserHistoryApi().subscribe({
    next: (res: any) => {
      const rawData = res.success ? res.data : (Array.isArray(res) ? res : []);
      if (rawData) {
        this.data = rawData.map((s: any) => {
          const resultText = s.result || 'Unknown';
          const conf = s.confidence || 0;
          
          return {
            id: s.scanId,
            // 💡 حفظ التاريخ الخام للترتيب الصحيح
            rawDate: s.createdAt, 
            date: new Date(s.createdAt).toLocaleDateString('en-GB'),
            disease: resultText,
            severity: resultText.toLowerCase().includes('normal') ? 'Low' : (conf > 85 ? 'High' : 'Medium'),
            conf: parseFloat(conf.toFixed(2)),
            doctor: "AI System",
            heatmapBase64: s.heatmapBase64
          };
        });

        // 💡 إجبار الترتيب: الأحدث يظهر فوق أول ما الصفحة تفتح
        this.sortBy = 'date-desc';
        this.filterTable();
      }
    }
  });
}

// تعديل ميثود الترتيب
filterTable(): void {
  let rows = [...this.data]; // نسخة من البيانات

  // الفلترة (كما هي عندك)
  const q = this.searchQuery.toLowerCase();
  rows = rows.filter(r => {
    const text = (r.disease + r.id + r.date).toLowerCase();
    return (!q || text.includes(q))
      && (!this.filterDisease || r.disease === this.filterDisease)
      && (!this.filterSeverity || r.severity === this.filterSeverity);
  });

  // 💡 الترتيب الزمني الصحيح (بناءً على الوقت الفعلي مش النص)
  if (this.sortBy === 'date-desc') {
    rows.sort((a: any, b: any) => new Date(b.rawDate).getTime() - new Date(a.rawDate).getTime());
  } else if (this.sortBy === 'date-asc') {
    rows.sort((a: any, b: any) => new Date(a.rawDate).getTime() - new Date(b.rawDate).getTime());
  }

  this.filteredRows = rows;
}
 get diseasesDetected(): number {
  // استخدام .trim() و .toLowerCase() لضمان دقة المقارنة
  return this.data.filter(r => r.disease && r.disease.trim().toLowerCase() !== 'normal').length;
}

get avgConfidence(): number {
  if (!this.data || this.data.length === 0) return 0;
  const sum = this.data.reduce((acc, r) => acc + (r.conf || 0), 0);
  return Math.round(sum / this.data.length);
}
  sevBadgeClass(severity: string): string {
    const map: Record<string, string> = { High: 'b-high', Medium: 'b-med', Low: 'b-low' };
    return map[severity] || 'b-low';
  }

  confColor(conf: number): string {
    return conf >= 90 ? '#3b6d11' : conf >= 75 ? '#854f0b' : '#a32d2d';
  }

 
  viewReport(id: string): void {
    this.router.navigate(['/results'], { queryParams: { id } });
  }

  // ═══ PDF Generation ═══
  private buildSinglePdf(r: ReportRow): jsPDF {
    const doc = new jsPDF();
    const pw = doc.internal.pageSize.getWidth();

    // Header bar
    doc.setFillColor(24, 95, 165);
    doc.rect(0, 0, pw, 36, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text('EyeCare AI', 14, 16);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('Eye Disease Detection Report', 14, 26);
    doc.text(`Report ID: ${r.id}`, pw - 14, 16, { align: 'right' });
    doc.text(`Date: ${r.date}`, pw - 14, 26, { align: 'right' });

    // Reset colors
    doc.setTextColor(30, 30, 30);
    let y = 50;

    // Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('Scan Report Summary', 14, y);
    y += 14;

    // Divider
    doc.setDrawColor(220, 220, 220);
    doc.line(14, y, pw - 14, y);
    y += 12;

    // Info rows
    const addRow = (label: string, value: string, valueColor?: [number, number, number]) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(120, 120, 120);
      doc.text(label, 14, y);
      if (valueColor) doc.setTextColor(...valueColor);
      else doc.setTextColor(30, 30, 30);
      doc.setFont('helvetica', 'bold');
      doc.text(value, 80, y);
      y += 10;
    };

    addRow('Scan ID:', r.id);
    addRow('Date:', r.date);
    addRow('Disease:', r.disease, r.disease === 'Normal' ? [29, 158, 117] : [226, 75, 74]);
    addRow('Type:', r.type);
    addRow('Severity:', r.severity,
      r.severity === 'High' ? [226, 75, 74] :
      r.severity === 'Medium' ? [186, 117, 23] : [29, 158, 117]);
    addRow('Confidence:', `${r.conf}%`,
      r.conf >= 90 ? [59, 109, 17] : r.conf >= 75 ? [133, 79, 11] : [163, 45, 45]);
    addRow('Doctor:', r.doctor);

    y += 8;
    doc.setDrawColor(220, 220, 220);
    doc.line(14, y, pw - 14, y);
    y += 14;
// --- أضف هذا الجزء هنا (بعد آخر addRow وقبل Recommendations) ---
    
    // تأكد أن الكائن r يحتوي على خاصية heatmapBase64 (أو قم بتغيير المسمى حسب ما هو مخزن عندك)
    // --- تعديل ميثود إضافة الصورة داخل buildSinglePdf ---
const heatmapImg = (r as any).heatmapBase64; 

if (heatmapImg && heatmapImg.length > 100) { // التأكد إن النص مش فاضي
  if (y > 150) { // لو مفيش مساحة كافية للصورة في الصفحة الأولى
  doc.addPage();
  y = 20; // ابدأ من أول الصفحة الجديدة
}
  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(24, 95, 165);
  doc.text('AI Diagnostic Visualization (Heatmap)', 14, y);
  y += 8;

  try {
    // 💡 التعديل هنا: استخدام تنسيق JPEG والتأكد من البيانات
    doc.addImage(heatmapImg, 'JPEG', 14, y, 180, 110, undefined, 'FAST');
    y += 115; 
  } catch (err) {
    console.error("PDF Image Error:", err);
    // لو فشل في إضافة الصورة، نكتب رسالة تنبيه في الـ PDF عشان نعرف السبب
    doc.setFontSize(10);
    doc.setTextColor(200, 0, 0);
    doc.text('Error: Could not render heatmap image.', 14, y + 10);
    y += 15;
  }
}
    // --- نهاية الإضافة ---

    // Recommendations
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(30, 30, 30);
    doc.text('Recommendations', 14, y);
    y += 10;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(80, 80, 80);

    if (r.disease === 'Normal') {
      doc.text('• Continue regular eye check-ups every 6-12 months.', 14, y); y += 7;
      doc.text('• Maintain a healthy lifestyle to support eye health.', 14, y); y += 7;
      doc.text('• No immediate medical intervention required.', 14, y); y += 7;
    } else {
      doc.text(`• Schedule a follow-up appointment with ${r.doctor}.`, 14, y); y += 7;
      doc.text(`• ${r.disease} detected — ${r.severity.toLowerCase()}-priority follow-up recommended.`, 14, y); y += 7;
      doc.text('• Bring this report to your next ophthalmology visit.', 14, y); y += 7;
      if (r.severity === 'High') {
        doc.text('• URGENT: Seek specialist consultation within 1-2 weeks.', 14, y); y += 7;
      }
    }

    // Footer
    const fh = doc.internal.pageSize.getHeight();
    doc.setDrawColor(220, 220, 220);
    doc.line(14, fh - 20, pw - 14, fh - 20);
    doc.setFontSize(8);
    doc.setTextColor(160, 160, 160);
    doc.text('Generated by EyeCare AI — AI-Powered Eye Disease Detection Platform', 14, fh - 12);
    doc.text(`Generated on ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`, pw - 14, fh - 12, { align: 'right' });

    return doc;
  }

downloadPdf(id: string): void {
  // البحث في المصفوفة المحلية التي قمنا بتعبئتها في ngOnInit
  const r = this.data.find(row => row.id === id);
  
  console.log("--- Scanning Row Data ---");
  if (r) {
    console.log("Row Found ✅");
    // 💡 هذه هي الجملة التي يجب أن تبحث عنها في الكونسول
    console.log("Heatmap Data Exists:", !!r.heatmapBase64); 
    if (r.heatmapBase64) {
        console.log("Data Length:", r.heatmapBase64.length);
    }

    const doc = this.buildSinglePdf(r);
    doc.save(`EyeCare_Report_${r.id}.pdf`);
  } else {
    console.error("Row NOT Found ❌");
  }
}
  exportAllPdf(): void {
    const doc = new jsPDF();
    const pw = doc.internal.pageSize.getWidth();

    // Header
    doc.setFillColor(24, 95, 165);
    doc.rect(0, 0, pw, 36, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text('EyeCare AI — All Reports', 14, 16);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Total: ${this.filteredRows.length} reports`, 14, 26);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, pw - 14, 26, { align: 'right' });

    // Table header
    let y = 50;
    doc.setFillColor(240, 243, 248);
    doc.rect(14, y - 6, pw - 28, 10, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    const cols = [14, 40, 70, 110, 140, 160];
    doc.text('ID', cols[0], y);
    doc.text('Date', cols[1], y);
    doc.text('Disease', cols[2], y);
    doc.text('Severity', cols[3], y);
    doc.text('Confidence', cols[4], y);
    doc.text('Doctor', cols[5], y);
    y += 10;

    // Table rows
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    for (const r of this.filteredRows) {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      doc.setTextColor(30, 30, 30);
      doc.text(r.id, cols[0], y);
      doc.text(r.date, cols[1], y);
      doc.text(r.disease, cols[2], y);
      const sevColor: [number, number, number] = r.severity === 'High' ? [226, 75, 74] : r.severity === 'Medium' ? [186, 117, 23] : [29, 158, 117];
      doc.setTextColor(...sevColor);
      doc.text(r.severity, cols[3], y);
      doc.setTextColor(30, 30, 30);
      doc.text(`${r.conf}%`, cols[4], y);
      doc.setTextColor(100, 100, 100);
      doc.text(r.doctor, cols[5], y);
      y += 8;
      doc.setDrawColor(235, 235, 235);
      doc.line(14, y - 3, pw - 14, y - 3);
    }

    // Footer
    const fh = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(160, 160, 160);
    doc.text('Generated by EyeCare AI', 14, fh - 10);

    doc.save('EyeCare_All_Reports.pdf');
  }

  exportCsv(): void {
    const headers = ['Scan ID', 'Date', 'Disease', 'Type', 'Severity', 'Confidence', 'Doctor'];
    const rows = this.filteredRows.map(r => [r.id, r.date, r.disease, r.type, r.severity, `${r.conf}%`, r.doctor]);
    const csv = [headers.join(','), ...rows.map(r => r.map(c => `"${c}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'EyeCare_Reports.csv';
    a.click();
    URL.revokeObjectURL(url);
  }
}
