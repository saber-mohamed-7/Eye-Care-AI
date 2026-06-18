using System.Collections.Generic;
using System.Threading.Tasks;
using Eye_Care.api.DTOs.Requests;
using Eye_Care.api.DTOs.Response;

namespace Eye_Care.api.Servesis
{
    public interface IAdminService
    {
        // === 1. الإحصائيات (Dashboard) ===
        Task<AdminStatsDto> GetAdminStatsAsync();
        Task<PaginatedResponse<RecentDiagnosisDto>> GetDiagnosesAsync(PaginationFilter filter);
        Task<PaginatedResponse<UserSummaryDto>> GetUsersAsync(PaginationFilter filter);

        // === 2. إدارة المستخدمين (User Management) ===
        Task<bool> CreateUserAsync(AdminUserCreateDto dto);
        Task<bool> UpdateUserAsync(string userId, AdminUserUpdateDto dto);
        Task<bool> DeleteUserAsync(string userId);
        Task<bool> ToggleUserBlockAsync(string userId, bool isBlocked);
        Task<object> GetAllUsersAsync();
        Task<object> GetAllScansAsync();
        // === 3. إدارة المحتوى (Content Management) ===
        Task<List<ArticleDto>> GetAllArticlesAsync();
        Task<ArticleDto> CreateArticleAsync(ArticleDto dto, string authorId);
        Task<bool> UpdateArticleAsync(int id, ArticleDto dto);
        Task<bool> DeleteArticleAsync(int id);

        // === 4. إعدادات النظام (System Settings) ===
        Task<bool> ToggleSystemMaintenanceAsync(bool isEnabled);
    }
}