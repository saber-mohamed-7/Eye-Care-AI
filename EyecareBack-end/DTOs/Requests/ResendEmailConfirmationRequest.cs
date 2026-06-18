using System.ComponentModel.DataAnnotations;

namespace Eye_Care.api.DTOs.Requests
{
    public class ResendEmailConfirmationRequest
    {
        [Required]
        public string EmailORUserName { get; set; } = string.Empty;
    }
}
