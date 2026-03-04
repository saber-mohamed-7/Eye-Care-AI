using System.ComponentModel.DataAnnotations;
using Eye_Care.api.Models;

namespace Eye_Care.api.Models
{
    public class UserOTP 
    {
        public String Id { get; set; }
        [Required]
        public string OTP { get; set; } = string.Empty;
        public DateTime Date { get; set; } = DateTime.UtcNow;
        public bool Status { get; set; }
        public DateTime ExpirationDate { get; set; }= DateTime.UtcNow.AddMinutes(30);

        [Required]
        public string ApplicationUserId { get; set; } = string.Empty;
        public ApplicationUser ApplicationUser { get; set; } = null!;
    }
}
