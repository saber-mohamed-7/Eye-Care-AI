using System.ComponentModel.DataAnnotations;

namespace Eye_Care.api.DTOs.Requests
{
    public class AdminUserUpdateDto
    {
        public string FirstName { get; set; }
        public string LastName { get; set; }
        public string Role { get; set; }
        public bool IsBlocked { get; set; }
    }
}