using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;

// استدعاءات مجلدات مشروع الفريق
using Eye_Care.api.Data;
using Eye_Care.api.Models;
using Eye_Care.api.Models.Enums;
using Eye_Care.api.DTOs.Response;
using Eye_Care.api.DTOs.Requests;

namespace Eye_Care.api.Servesis
{
    public class AdminService : IAdminService
    {
        private readonly ApplicationDbContext _context;

        public AdminService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<AdminStatsDto> GetAdminStatsAsync()
        {
            // 1. الإحصائيات الأساسية (الـ Cards العلوية)
            var totalScans = await _context.DiagnosisResults.CountAsync();
            var totalPatients = await _context.Users.CountAsync(u => u.Role == UserRole.Patient);

            // نعتبر المرض "مكتشف" إذا تجاوزت احتمالية أي مرض 50%
            var diseasesDetected = await _context.DiagnosisResults
                .CountAsync(d => d.DRProbability > 0.5 || d.GlaucomaProbability > 0.5 || d.AMDProbability > 0.5);

            // 2. جلب المسوحات الأخيرة (Recent Scans) كما في منتصف التصميم
            var recentScansData = await _context.DiagnosisResults
                .Include(d => d.FundusImage)
                    .ThenInclude(f => f.PatientHistory)
                        .ThenInclude(p => p.Patient)
                .OrderByDescending(d => d.Timestamp)
                .Take(4) // نأخذ آخر 4 عمليات فحص فقط لعرضها في لوحة التحكم
                .Select(d => new RecentScanDto
                {
                    PatientName = d.FundusImage.PatientHistory.Patient.FirstName + " " + d.FundusImage.PatientHistory.Patient.LastName,
                    // حساب الوقت بشكل نصي بسيط (أو يمكن إرسال التاريخ والفرونت إند يعالجه)
                    Time = d.Timestamp.Date == DateTime.UtcNow.Date ? "Today, " + d.Timestamp.ToString("hh:mm tt") : "Yesterday",
                    Status = d.OverallSeverity, // مثل: Normal, DR Risk
                    // استخراج الحروف الأولى للاسم (Initials) للدوائر الملونة
                    Initials = (d.FundusImage.PatientHistory.Patient.FirstName.Substring(0, 1) +
                                d.FundusImage.PatientHistory.Patient.LastName.Substring(0, 1)).ToUpper()
                })
                .ToListAsync();

            // 3. توزيع الأمراض (Disease Breakdown) بالنسب المئوية كما في يمين التصميم
            // ملاحظة: قمت بحسابها بناءً على المتوسط العام للبيانات في الداتابيز
            var breakdown = new List<DiseaseDistributionDto>();
            if (totalScans > 0)
            {
                var drCount = await _context.DiagnosisResults.CountAsync(d => d.DRProbability > 0.5);
                var glaucomaCount = await _context.DiagnosisResults.CountAsync(d => d.GlaucomaProbability > 0.5);
                var amdCount = await _context.DiagnosisResults.CountAsync(d => d.AMDProbability > 0.5);

                breakdown.Add(new DiseaseDistributionDto { DiseaseName = "Diabetic retinopathy", Percentage = Math.Round((double)drCount / totalScans * 100, 1) });
                breakdown.Add(new DiseaseDistributionDto { DiseaseName = "Glaucoma", Percentage = Math.Round((double)glaucomaCount / totalScans * 100, 1) });
                breakdown.Add(new DiseaseDistributionDto { DiseaseName = "Macular degen.", Percentage = Math.Round((double)amdCount / totalScans * 100, 1) });

                double otherNormal = 100 - (breakdown.Sum(b => b.Percentage));
                breakdown.Add(new DiseaseDistributionDto { DiseaseName = "Other / Normal", Percentage = Math.Round(otherNormal, 1) });
            }

            return new AdminStatsDto
            {
                TotalScans = totalScans,
                TotalPatients = totalPatients,
                DiseasesDetected = diseasesDetected,
                DetectionRate = totalScans > 0 ? Math.Round((double)diseasesDetected / totalScans * 100, 1) : 0,
                RecentScans = recentScansData,
                DiseaseBreakdown = breakdown
            };
        }

        // --- الدوال التالية تظل كما هي لخدمة صفحات الجداول الكاملة ---

        public async Task<PaginatedResponse<RecentDiagnosisDto>> GetDiagnosesAsync(PaginationFilter filter)
        {
            var query = _context.DiagnosisResults
                .Include(d => d.FundusImage)
                    .ThenInclude(f => f.PatientHistory)
                        .ThenInclude(p => p.Patient)
                .OrderByDescending(d => d.Timestamp);

            var totalRecords = await query.CountAsync();

            var diagnoses = await query
                .Skip((filter.PageNumber - 1) * filter.PageSize)
                .Take(filter.PageSize)
                .Select(d => new RecentDiagnosisDto
                {
                    DiagnosisId = d.Id,
                    PatientName = d.FundusImage.PatientHistory.Patient.FirstName + " " + d.FundusImage.PatientHistory.Patient.LastName,
                    DoctorName = "N/A",
                    EyeSide = d.FundusImage.EyeSide,
                    DRProbability = (float)d.DRProbability,
                    GlaucomaProbability = (float)d.GlaucomaProbability,
                    AMDProbability = (float)d.AMDProbability,
                    OverallSeverity = d.OverallSeverity,
                    Status = d.Status,
                    CreatedAt = d.Timestamp
                })
                .ToListAsync();

            return new PaginatedResponse<RecentDiagnosisDto> { TotalRecords = totalRecords, Data = diagnoses };
        }

        public async Task<PaginatedResponse<UserSummaryDto>> GetUsersAsync(PaginationFilter filter)
        {
            var query = _context.Users.OrderByDescending(u => u.CreatedAt);
            var totalRecords = await query.CountAsync();

            var users = await query
                .Skip((filter.PageNumber - 1) * filter.PageSize)
                .Take(filter.PageSize)
                .Select(u => new UserSummaryDto
                {
                    UserId = u.Id,
                    FullName = u.FirstName + " " + u.LastName,
                    Email = u.Email,
                    Role = u.Role.ToString(),
                    CreatedAt = u.CreatedAt
                })
                .ToListAsync();

            return new PaginatedResponse<UserSummaryDto> { TotalRecords = totalRecords, Data = users };
        }
    }
}