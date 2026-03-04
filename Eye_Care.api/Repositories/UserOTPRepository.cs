
using Eye_Care.api.Repositories.IRepositories;
using Eye_Care.api.Models;
namespace Eye_Care.api.Repositories
{
    public class UserOTPRepository : Repository<UserOTP>, IUserOTPRepository
    {
        private readonly ApplicationDbContext _context;

        public UserOTPRepository(ApplicationDbContext context) : base(context)
        {
            _context = context;
        }

      
    }
}
