using Eye_Care.api.Data;
using Eye_Care.api.Models;
using Eye_Care.api.Repositories.IRepositories;
using Microsoft.EntityFrameworkCore;

namespace Eye_Care.api.Repositories.Scan
{
    // ScanRepository inherits from the generic Repository<Scan>
    // This gives us Create, Edit, Delete, GetAsync, GetOneAsync, CommitAsync for free
    // Separated from auth/identity repositories for clean organization
    public class ScanRepository : Repository<Models.Scan>, IScanRepository
    {
        private readonly ApplicationDbContext _context;

        public ScanRepository(ApplicationDbContext context) : base(context)
        {
            _context = context;
        }

        // Get all scans for a user, including the related ScanResult and diseases
        public async Task<IEnumerable<Models.Scan>> GetUserScansAsync(string userId)
        {
            return await _context.Scans
                .Where(s => s.UserId == userId)          // filter by user
                .Include(s => s.scanResult)               // include ScanResult
                    .ThenInclude(sr => sr.resultDiseases)  // include ResultDiseases
                        .ThenInclude(rd => rd.Disease)     // include Disease names
                .OrderByDescending(s => s.CreatedAt)       // newest first
                .AsNoTracking()                            // read-only = better performance
                .ToListAsync();
        }
    }
}
