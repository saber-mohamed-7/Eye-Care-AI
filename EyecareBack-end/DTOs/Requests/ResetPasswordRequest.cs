using System.ComponentModel.DataAnnotations;

namespace Eye_Care.api.DTOs.Requests
{
    public class ResetPasswordRequest
    {
        [Required]
        public string OTP { get; set; } = string.Empty;
        public string UserId { get; set; }
    }
}
