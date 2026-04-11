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

  ngOnInit(): void {
    const raw = localStorage.getItem('eyecare_last_scan');
    if (raw) {
      try { this.scan = JSON.parse(raw); } catch { /* ignore */ }
    }
    if (!this.scan) {
      // Fallback: use last scan from DataService
      const scans = this.data.getScans();
      if (scans.length) {
        const last = scans[scans.length - 1];
        this.scan = {
          id: last.id, date: last.date, result: last.result,
          confidence: last.confidence, risk: last.risk,
          patientName: last.patientName, fileName: 'retinal_scan.jpg',
        };
      }
    }
  }

  get scanId(): string { return this.scan?.id || 'SC-001'; }
  get scanDate(): string { return this.scan?.date || new Date().toLocaleDateString(); }
  get scanResult(): string { return this.scan?.result || 'Analysis Pending'; }
  get scanConfidence(): number { return this.scan?.confidence || 0; }
  get scanRisk(): string { return this.scan?.risk || 'low'; }
  get patientName(): string { return this.scan?.patientName || 'Patient'; }

  get riskClass(): string {
    if (this.scanRisk === 'high') return 'hi';
    if (this.scanRisk === 'medium') return 'md';
    return 'lo';
  }

  get riskColor(): string {
    if (this.scanRisk === 'high') return 'var(--danger)';
    if (this.scanRisk === 'medium') return '#ba7517';
    return 'var(--success)';
  }

  get badgeClass(): string {
    if (this.scanRisk === 'high') return 'db-hi';
    if (this.scanRisk === 'medium') return 'db-md';
    return 'db-lo';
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
    let y = 20;

    // Header
    doc.setFillColor(24, 95, 165);
    doc.rect(0, 0, pw, 38, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.setFont('helvetica', 'bold');
    doc.text('EyeCare AI', 14, 18);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('AI-Powered Eye Health Report', 14, 28);
    doc.text('Report generated: ' + new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }), pw - 14, 28, { align: 'right' });
    y = 50;

    // Patient & Scan Info
    doc.setTextColor(24, 95, 165);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Scan Information', 14, y);
    y += 10;

    doc.setTextColor(60, 60, 60);
    doc.setFontSize(10);
    const info = [
      ['Patient', this.patientName],
      ['Scan ID', this.scanId],
      ['Date', this.scanDate],
      ['Result', this.scanResult],
      ['Confidence', this.scanConfidence + '%'],
      ['Risk Level', this.scanRisk.toUpperCase()],
    ];
    info.forEach(([label, value]) => {
      doc.setFont('helvetica', 'bold');
      doc.text(label + ':', 14, y);
      doc.setFont('helvetica', 'normal');
      doc.text(value, 60, y);
      y += 7;
    });
    y += 6;

    // Divider
    doc.setDrawColor(200, 210, 230);
    doc.setLineWidth(0.5);
    doc.line(14, y, pw - 14, y);
    y += 12;

    // AI Diagnosis
    doc.setTextColor(24, 95, 165);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('AI Diagnosis Results', 14, y);
    y += 10;

    // Finding box
    const bgColor = this.scanRisk === 'high' ? [254, 235, 235] : this.scanRisk === 'medium' ? [255, 248, 230] : [230, 251, 245];
    const txtColor = this.scanRisk === 'high' ? [180, 40, 40] : this.scanRisk === 'medium' ? [130, 100, 30] : [25, 135, 84];
    doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
    doc.roundedRect(14, y, pw - 28, 22, 3, 3, 'F');
    doc.setTextColor(txtColor[0], txtColor[1], txtColor[2]);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    const icon = this.scanRisk === 'high' ? '⚠' : this.scanRisk === 'medium' ? '⚡' : '✓';
    doc.text(`${icon}  ${this.scanResult}`, 20, y + 9);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Primary finding  ·  ${this.scanConfidence}% confidence  ·  ${this.scanRisk.toUpperCase()} risk`, 20, y + 17);
    y += 30;

    // Confidence bar
    const barW = pw - 28;
    doc.setFillColor(230, 235, 245);
    doc.roundedRect(14, y, barW, 6, 3, 3, 'F');
    const barColor = this.scanRisk === 'high' ? [220, 53, 69] : this.scanRisk === 'medium' ? [186, 117, 23] : [25, 135, 84];
    doc.setFillColor(barColor[0], barColor[1], barColor[2]);
    doc.roundedRect(14, y, barW * (this.scanConfidence / 100), 6, 3, 3, 'F');
    y += 16;

    // Divider
    doc.setDrawColor(200, 210, 230);
    doc.line(14, y, pw - 14, y);
    y += 12;

    // Recommendations
    doc.setTextColor(24, 95, 165);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Recommendations', 14, y);
    y += 10;

    this.recommendations.forEach((rec, i) => {
      doc.setTextColor(40, 40, 40);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text((i + 1) + '. ' + rec.title, 14, y);
      y += 6;
      doc.setTextColor(100, 100, 100);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      const lines = doc.splitTextToSize(rec.desc, pw - 34);
      doc.text(lines, 20, y);
      y += lines.length * 5 + 6;
    });
    y += 6;

    // Disclaimer
    doc.setFillColor(255, 248, 230);
    doc.roundedRect(14, y, pw - 28, 22, 3, 3, 'F');
    doc.setTextColor(130, 100, 30);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text('⚠  DISCLAIMER', 20, y + 7);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    const discLines = doc.splitTextToSize(
      'This AI analysis is for informational purposes only and does not constitute a medical diagnosis. Always consult a licensed ophthalmologist before making any healthcare decisions.',
      pw - 40
    );
    doc.text(discLines, 20, y + 13);

    // Footer
    const ph = doc.internal.pageSize.getHeight();
    doc.setFillColor(24, 95, 165);
    doc.rect(0, ph - 14, pw, 14, 'F');
    doc.setTextColor(200, 220, 255);
    doc.setFontSize(8);
    doc.text('EyeCare AI  ·  www.eyecareai.com  ·  support@eyecareai.com', pw / 2, ph - 6, { align: 'center' });

    doc.save(`EyeCare-AI-Report-${this.scanId}.pdf`);
  }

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
