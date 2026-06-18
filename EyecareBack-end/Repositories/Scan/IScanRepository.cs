using Eye_Care.api.Models;
using Eye_Care.api.Repositories.IRepositories;

namespace Eye_Care.api.Repositories.Scan
{
    // A specific repository interface for Scan entity
    // Separated from auth/identity repositories for clean organization
    public interface IScanRepository : IRepository<Models.Scan>
    {
        // Get all scans for a specific user, ordered by newest first
        Task<IEnumerable<Models.Scan>> GetUserScansAsync(string userId);
    }
}
