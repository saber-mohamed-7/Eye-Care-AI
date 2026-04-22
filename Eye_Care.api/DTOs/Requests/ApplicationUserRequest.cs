using System.ComponentModel.DataAnnotations;

namespace Eye_Care.api.DTOs.Responses
{
    public class ApplicationUserRequest
    {
        
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string? Address { get; set; }
        public string? PhoneNumber { get; set; }
        public string UserName { get; set; }
        public string Email { get; set; }
        public string gender { get; set; }
        public DateTime BirthDate { get; set; }
        public string? profileImage { get; set; }



    }
}
