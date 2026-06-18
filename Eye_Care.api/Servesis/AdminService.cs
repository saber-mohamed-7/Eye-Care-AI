using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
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
        private readonly UserManager<ApplicationUser> _userManager;

        // تم حقن UserManager للتعامل مع الحسابات بأمان (تشفير الباسوردات)
        public AdminService(ApplicationDbContext context, UserManager<ApplicationUser> userManager)
        {
            _context = context;
            _userManager = userManager;
        }

        // ==========================================
        // 1. إدارة المستخدمين (Full CRUD)
        // ==========================================

        public async Task<bool> CreateUserAsync(AdminUserCreateDto dto)
        {
            // تحويل النص القادم من الفرونت إند إلى Enum (مثال: "Doctor" -> UserRole.Doctor)
            if (!Enum.TryParse<UserRole>(dto.Role, true, out var parsedRole)) return false;

            var user = new ApplicationUser
            {
                UserName = dto.Email, // استخدام الإيميل كـ يوزر نيم
                Email = dto.Email,
                FirstName = dto.FirstName,
                LastName = dto.LastName,
                Role = parsedRole,
                CreatedAt = DateTime.UtcNow
            };

            // الـ UserManager سيقوم بإنشاء المستخدم وتشفير الـ Password أوتوماتيكياً!
            var result = await _userManager.CreateAsync(user, dto.Password);
            return result.Succeeded;
        }

        public async Task<bool> UpdateUserAsync(string userId, AdminUserUpdateDto dto)
        {
            var user = await _userManager.FindByIdAsync(userId);
            if (user == null) return false;

            if (Enum.TryParse<UserRole>(dto.Role, true, out var parsedRole))
            {
                user.Role = parsedRole;
            }

            user.FirstName = dto.FirstName;
            user.LastName = dto.LastName;
            user.IsBlocked = dto.IsBlocked;

            var result = await _userManager.UpdateAsync(user);
            return result.Succeeded;
        }

        public async Task<bool> DeleteUserAsync(string userId)
        {
            var user = await _userManager.FindByIdAsync(userId);
            if (user == null) return false;

            var result = await _userManager.DeleteAsync(user);
            return result.Succeeded;
        }

        public async Task<bool> ToggleUserBlockAsync(string userId, bool isBlocked)
        {
            var user = await _userManager.FindByIdAsync(userId);
            if (user == null) return false;

            user.IsBlocked = isBlocked;
            var result = await _userManager.UpdateAsync(user);
            return result.Succeeded;
        }
        public async Task<object> GetAllUsersAsync()
        {
            // هنا المكان الوحيد اللي مسموح فيه نستخدم _context
            var users = await _context.Users
                .Select(u => new
                {
                    id = u.Id,
                    firstName = u.FirstName,
                    lastName = u.LastName,
                    email = u.Email,
                    role = "patient",
                    status = u.EmailConfirmed ? "active" : "pending"
                })
                .ToListAsync();

            return users;
        }

        // ==========================================
        // 2. إدارة المحتوى (Articles CRUD)
        // ==========================================

        public async Task<List<ArticleDto>> GetAllArticlesAsync()
        {
            return await _context.Articles
                .Select(a => new ArticleDto { Id = a.Id, Title = a.Title, Content = a.Content })
                .ToListAsync();
        }

        //scans
        public async Task<object> GetAllScansAsync()
        {
            // 1. هنجيب الداتا الأول من الداتابيز
            var scans = await _context.FundusImages
                .Include(f => f.DiagnosisResult)
                .Include(f => f.PatientHistory)
                    .ThenInclude(p => p.User)
                .OrderByDescending(f => f.UploadedAt)
                .AsNoTracking()
                .ToListAsync(); // 👈 لازم ToList هنا عشان نقدر نستخدم Max بدون أخطاء SQL

            // 2. نعمل المابينج بالمنطق الذكي
            return scans.Select(f => new {
                scanId = f.Id,
                patientName = f.PatientHistory?.User != null
                    ? $"{f.PatientHistory.User.FirstName} {f.PatientHistory.User.LastName}".Trim()
                    : "Unknown Patient",
                date = f.UploadedAt,
                result = f.DiagnosisResult?.OverallSeverity ?? "Pending",

                // 🔥 الديناميت اللي هيحل مشكلة الأصفار في لوحة الأدمن:
                confidence = f.DiagnosisResult == null ? 0 :
                    (f.DiagnosisResult.OverallSeverity.ToLower().Contains("normal")
                        ? f.DiagnosisResult.FinalConfidence
                        : new[] {
                    f.DiagnosisResult.GlaucomaProbability,
                    f.DiagnosisResult.AMDProbability,
                    f.DiagnosisResult.DRProbability,
                    f.DiagnosisResult.CataractProbability
                          }.Max()),

                status = f.DiagnosisResult?.Status ?? "Completed"
            }).ToList();
        }

        public async Task<ArticleDto> CreateArticleAsync(ArticleDto dto, string authorId)
        {
            var article = new Article
            {
                Title = dto.Title,
                Content = dto.Content,
                AuthorId = authorId,
                CreatedAt = DateTime.UtcNow
            };

            _context.Articles.Add(article);
            await _context.SaveChangesAsync();

            dto.Id = article.Id;
            return dto;
        }

        public async Task<bool> UpdateArticleAsync(int id, ArticleDto dto)
        {
            var article = await _context.Articles.FindAsync(id);
            if (article == null) return false;

            article.Title = dto.Title;
            article.Content = dto.Content;

            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> DeleteArticleAsync(int id)
        {
            var article = await _context.Articles.FindAsync(id);
            if (article == null) return false;

            _context.Articles.Remove(article);
            await _context.SaveChangesAsync();
            return true;
        }

        // ==========================================
        // 3. إعدادات النظام (System Settings)
        // ==========================================

        public async Task<bool> ToggleSystemMaintenanceAsync(bool isEnabled)
        {
            var setting = await _context.SystemSettings.FirstOrDefaultAsync(s => s.Key == "MaintenanceMode");
            if (setting == null)
            {
                _context.SystemSettings.Add(new SystemSetting { Key = "MaintenanceMode", Value = isEnabled.ToString() });
            }
            else
            {
                setting.Value = isEnabled.ToString();
                setting.UpdatedAt = DateTime.UtcNow;
            }

            await _context.SaveChangesAsync();
            return true;
        }

        // ==========================================
        // 4. الإحصائيات والجداول (القديمة - كما هي)
        // ==========================================

        public async Task<AdminStatsDto> GetAdminStatsAsync()
        {
            var totalScans = await _context.DiagnosisResults.CountAsync();
            var totalPatients = await _context.applicationUsers.CountAsync(u => u.Role == UserRole.Patient);
            var pendingReviews = await _context.DiagnosisResults.CountAsync(d => d.Status == "Pending"); // بفرض وجود حالة Pending

            // جلب أحدث 4 مستخدمين للعرض في الداشبورد
            var recentUsers = await _context.applicationUsers
                .OrderByDescending(u => u.CreatedAt)
                .Take(4)
                .Select(u => new UserSummaryDto
                {
                    UserId = u.Id,
                    FullName = u.FirstName + " " + u.LastName,
                    Email = u.Email,
                    Role = u.Role.ToString(),
                    CreatedAt = u.CreatedAt
                }).ToListAsync();

            return new AdminStatsDto
            {
                TotalPatients = totalPatients,
                PendingReviews = pendingReviews,
                TotalScans = totalScans,
                DiagnosisAccuracy = 90.5, // قيمة ثابتة مؤقتاً للتصميم
                RecentUsers = recentUsers
            };
        }

        public async Task<PaginatedResponse<RecentDiagnosisDto>> GetDiagnosesAsync(PaginationFilter filter)
        {
            // كود جلب الفحوصات الخاص بك (نتركه كما هو أو يمكننا إضافته لاحقاً إذا احتجته)
            return new PaginatedResponse<RecentDiagnosisDto>();
        }

        public async Task<PaginatedResponse<UserSummaryDto>> GetUsersAsync(PaginationFilter filter)
        {
            // كود جلب المستخدمين بالصفحات الخاص بك
            return new PaginatedResponse<UserSummaryDto>();
        }
    }
}