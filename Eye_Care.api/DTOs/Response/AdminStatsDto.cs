using System.Collections.Generic;

namespace Eye_Care.api.DTOs.Response
{
    public class AdminStatsDto
    {
        // الإحصائيات العلوية (Cards) كما في التصميم
        public int TotalScans { get; set; }        // 120 Total scans
        public int TotalPatients { get; set; }     // 80 Patients
        public int DiseasesDetected { get; set; }  // 50 Diseases detected
        public double DetectionRate { get; set; }  // 41.7% detection rate

        // قسم Recent Scans (الجدول الصغير في منتصف التصميم)
        public List<RecentScanDto> RecentScans { get; set; } = new();

        // قسم Disease Breakdown (الرسم البياني على اليمين)
        public List<DiseaseDistributionDto> DiseaseBreakdown { get; set; } = new();
    }

    public class RecentScanDto
    {
        public string PatientName { get; set; }    // مثل: Sara Ahmed
        public string Time { get; set; }           // مثل: Today, 10:32 AM
        public string Status { get; set; }         // مثل: Normal, DR Risk, Cataracts
        public string Initials { get; set; }       // مثل: SA (لعرضها داخل الدائرة الملونة)
    }

    public class DiseaseDistributionDto
    {
        public string DiseaseName { get; set; }    // مثل: Glaucoma
        public double Percentage { get; set; }     // مثل: 18%
    }

    // كلاس الـ Pagination العام يظل كما هو لخدمة جداول المستخدمين والتقارير الطويلة
    public class PaginatedResponse<T>
    {
        public int TotalRecords { get; set; }
        public IEnumerable<T> Data { get; set; } = new List<T>();
    }
}