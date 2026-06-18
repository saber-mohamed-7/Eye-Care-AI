import { Component, OnInit } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { UpperCasePipe } from '@angular/common';
import { jsPDF } from 'jspdf';
import { DataService } from '../../services/data.service';

@Component({
  selector: 'app-results-page',
  standalone: true,
  imports: [RouterModule, UpperCasePipe],
  templateUrl: './results-page.component.html',
  styleUrls: ['./results-page.component.css'],
})
export class ResultsPageComponent implements OnInit {
  scan: any = null;

  constructor(private router: Router, private data: DataService) {}

 // ngOnInit في results-page.component.ts
ngOnInit(): void {
  const raw = localStorage.getItem('eyecare_last_scan');
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      this.scan = {
        ...parsed,
        // إجبار الأنجولار على قراءة الوصف من أي حقل محتمل راجع من السيرفر
        description: parsed.description || parsed.reportText || parsed.Description
      };
      console.log("FINAL DATA CHECK:", this.scan.description);
    } catch (e) { /* ignore */ }
  }
}
get scanDescription(): string {
  return this.scan?.description || 'No medical description available.';
}
  // Getters للبيانات لسهولة الوصول إليها
  // لجعل الكلاسات في HTML تتعرف على الحالة (lo, md, hi)
// تأكد من تحديث هذه القيم في ملف الـ TS الخاص بك

get riskClass(): string {
  const risk = (this.scanRisk || '').toLowerCase();
  if (risk === 'high') return 'hi';
  if (risk === 'medium') return 'md';
  return 'lo';
}

get riskColor(): string {
  const risk = (this.scanRisk || '').toLowerCase();
  if (risk === 'high') return 'var(--danger)';
  if (risk === 'medium') return '#ba7517'; // اللون البرتقالي الظاهر في صورتك
  return 'var(--success)';
}

get badgeClass(): string {
  const risk = (this.scanRisk || '').toLowerCase();
  if (risk === 'high') return 'badge-danger';
  if (risk === 'medium') return 'badge-warn';
  return 'badge-success';
}
  get scanId(): string { return this.scan?.id || 'SC-001'; }
  get scanDate(): string { return this.scan?.date || new Date().toLocaleDateString(); }
  get scanResult(): string { return this.scan?.result || 'Analysis Pending'; }
get scanConfidence(): number   { return this.scan?.confidence || 0; }
//get scanDescription(): string {
  // هيقرأ القيمة اللي السيرفر بعتها (The eye appears healthy...)
 // return this.scan?.description || this.scan?.reportText || 'No medical description available.';
//}

  get scanRisk(): string { return this.scan?.risk || 'low'; }
  get patientName(): string { 
    if (this.scan?.patientFirstName || this.scan?.patientLastName) {
      return `${this.scan?.patientFirstName || ''} ${this.scan?.patientLastName || ''}`.trim();
    }
    if (this.scan?.patientName && this.scan.patientName !== 'undefined undefined') {
      return this.scan.patientName;
    }
    return 'Patient'; 
  }

  get recommendations(): { title: string; desc: string }[] {
    if (this.scanRisk === 'high') {
      return [
        { title: 'Consult a retinal specialist', desc: 'High-confidence finding. In-person evaluation is strongly recommended within 2 weeks.' },
        { title: 'Monitor blood sugar levels', desc: 'Keeping HbA1c below 7% significantly slows retinopathy progression.' },
      ];
    } else if (this.scanRisk === 'medium') {
      return [
        { title: 'Schedule a follow-up scan', desc: 'A follow-up scan in 3 months is recommended to monitor progression.' },
        { title: 'Consult your ophthalmologist', desc: 'Share these results with your eye doctor for a comprehensive evaluation.' },
      ];
    }
    return [
      { title: 'Continue regular check-ups', desc: 'Your scan shows normal results. Schedule your next annual eye exam.' },
      { title: 'Maintain healthy habits', desc: 'Regular exercise, balanced diet, and UV protection help maintain eye health.' },
    ];
  }

downloadPdf(): void {
  const doc = new jsPDF();
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  let y = 0;

  // 1. جلب البيانات الأساسية
  const pName = this.patientName || this.scan?.patientName || 'Patient';
  const sId = this.scanId || this.scan?.id || 'SC-1001';
  const sDate = this.scanDate || this.scan?.date || new Date().toLocaleDateString();
  const sResult = this.scanResult || this.scan?.result || 'Analysis Result';
  const sConf = this.scanConfidence || this.scan?.confidence || 0;
  const sRisk = (this.scanRisk || this.scan?.risk || 'low').toLowerCase();
  const sDesc = this.scanDescription; // التأكد من جلب الوصف

  // --- 2. الخلفية ---
  doc.setFillColor(248, 248, 246); 
  doc.rect(0, 0, pw, ph, 'F');

  // --- 3. Header (تكبير العناوين) ---
  doc.setFillColor(34, 47, 62); 
  doc.rect(0, 0, pw, 35, 'F'); // زودنا الارتفاع لـ 35
  
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22); // كبرنا العنوان لـ 22
  doc.text('EyeCare AI', 15, 16);
  
  doc.setFontSize(10); // كبرنا النص الفرعي لـ 10
  doc.setFont('helvetica', 'normal');
  doc.text('Confidential Medical Diagnostic Report', 15, 25);
  
  doc.setFontSize(9);
  doc.text(`Patient: ${pName} | ID: ${sId}`, pw - 15, 16, { align: 'right' });
  doc.text(`Generated: ${sDate}`, pw - 15, 25, { align: 'right' });
  
  y = 43;

// --- 4. كارت ملخص البيانات الأساسية (Container 1) ---
doc.setFillColor(255, 255, 255);
// ارتفاع ثابت للبيانات الأساسية فقط
doc.roundedRect(10, y, pw - 20, 42, 3, 3, 'F'); 

doc.setTextColor(34, 47, 62);
doc.setFontSize(14);
doc.setFont('helvetica', 'bold');
doc.text('Clinical Summary', 15, y + 10);

doc.setTextColor(60, 60, 60);
doc.setFontSize(11);
doc.setFont('helvetica', 'normal');

// توزيع البيانات في صفين
doc.text(`Patient Name: ${pName}`, 15, y + 20);
doc.text(`Analysis Result: ${sResult}`, 15, y + 28);
doc.text(`Risk Category: ${sRisk.toUpperCase()}`, 110, y + 20);
doc.text(`AI Confidence: ${sConf}%`, 110, y + 28);

// شريط الحالة في نهاية كونتينر البيانات
const barW = pw - 30;
doc.setFillColor(240, 240, 240);
doc.roundedRect(15, y + 35, barW, 2.5, 1, 1, 'F');
const barColor = sRisk === 'high' ? [231, 76, 60] : sRisk === 'medium' ? [243, 156, 18] : [46, 204, 113];
doc.setFillColor(barColor[0], barColor[1], barColor[2]);
doc.roundedRect(15, y + 35, barW * (sConf / 100), 2.5, 1, 1, 'F');

y += 47; // مسافة بين الكونتينر الأول والتاني

// --- 5. كارت الوصف الطبي المنفصل (Container 2) ---
doc.setFillColor(255, 255, 255);

// 1. تقسيم النص بالكامل لحساب ارتفاع الصندوق
const fullNoteText = `Note: ${sDesc}`;
const splitDesc = doc.splitTextToSize(fullNoteText, pw - 40);
const descBoxHeight = 20 + (splitDesc.length * 6); 

doc.roundedRect(10, y, pw - 20, descBoxHeight, 3, 3, 'F');

doc.setTextColor(34, 47, 62);
doc.setFontSize(12);
doc.setFont('helvetica', 'bold');
doc.text('Medical Analysis Note', 15, y + 10);

// 💡 2. رسم كلمة "Note:" باللون الأحمر
doc.setFontSize(11);
doc.setFont('helvetica', 'bold');
doc.setTextColor(220, 53, 69); // 🔴 اللون الأحمر
doc.text("Note: ", 15, y + 18);

// 3. حساب عرض كلمة "Note: " لتبدأ باقي الجملة بعدها مباشرة
const noteWidth = doc.getTextWidth("Note: ");

// 💡 4. رسم باقي النص باللون الرمادي المعتاد
doc.setTextColor(80, 80, 80);
doc.setFont('helvetica', 'normal');

// معالجة السطر الأول (إزالة "Note: " منه ورسمه بجانب الكلمة الحمراء)
let firstLine = splitDesc[0].replace("Note: ", "");
doc.text(firstLine, 15 + noteWidth, y + 18);

// رسم باقي السطور (إن وجدت) تحت السطر الأول
if (splitDesc.length > 1) {
    const remainingLines = splitDesc.slice(1);
    doc.text(remainingLines, 15, y + 18 + 6);
}

// تحديث الـ y للقسم اللي بعده بناءً على الارتفاع الحقيقي للوصف
y += descBoxHeight + 8;
  // --- 5. كارت الخريطة الحرارية (Heatmap) ---
  const heatmapImg = this.scan?.heatmapBase64;
  if (heatmapImg) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(10, y, pw - 20, 105, 3, 3, 'F');
    doc.setTextColor(34, 47, 62);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('AI Diagnostic Visualization', 15, y + 10);
    try {
      doc.addImage(heatmapImg, 'JPEG', 15, y + 15, pw - 30, 80);
      y += 110;
    } catch (e) { y += 15; }
  }

  // --- 6. كارت التوصيات ---
  doc.setFillColor(255, 255, 255);
  const recBoxH = 20 + (this.recommendations.length * 8);
  doc.roundedRect(10, y, pw - 20, recBoxH, 3, 3, 'F');
  
  doc.setTextColor(34, 47, 62);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Clinical Recommendations', 15, y + 10);
  
  y += 18;
  this.recommendations.forEach((rec) => {
    doc.setTextColor(70, 70, 70);
    doc.setFontSize(10); // كبرنا التوصيات لـ 10
    doc.text(`• ${rec.title}: ${rec.desc}`, 15, y);
    y += 8;
  });

  // --- 7. Footer ---
  y = ph - 8.5;
  doc.setDrawColor(200, 200, 200);
  doc.line(10, y, pw - 10, y);
  
  doc.setFontSize(8);
  doc.setTextColor(150, 150, 150);
  doc.text('Generated by EyeCare AI Engine · Confidential Medical Report', pw / 2, y + 7, { align: 'center' });

  doc.save(`EyeCare_Report_${sId}.pdf`);
}


//-----------------------------------------------------------
  shareWithDoctor(): void {
    alert('Your report has been shared with your registered ophthalmologist.');
  }

  goToDashboard(): void {
    this.router.navigate(['/dashboard']);
  }

  uploadAnother(): void {
    this.router.navigate(['/upload']);
  }
}