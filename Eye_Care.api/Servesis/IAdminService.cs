using System.Threading.Tasks;

// مسارات الفريق للحصول على الـ DTOs والـ PaginationFilter
using Eye_Care.api.DTOs.Response;
using Eye_Care.api.DTOs.Requests;

namespace Eye_Care.api.Servesis
{
    public interface IAdminService
    {
        Task<AdminStatsDto> GetAdminStatsAsync();
        Task<PaginatedResponse<RecentDiagnosisDto>> GetDiagnosesAsync(PaginationFilter filter);
        Task<PaginatedResponse<UserSummaryDto>> GetUsersAsync(PaginationFilter filter);
    }
}