using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Eye_Care.api.DTOs.Requests
{
    public class RegisterRequest
    {
        [Required]
        [JsonPropertyName("fname")]
        public string FirstName { get; set; } = string.Empty;
        [Required]
        [JsonPropertyName("lname")]

        public string LastName { get; set; } = string.Empty;
        [Required, DataType(DataType.EmailAddress)]
        [JsonPropertyName("email")]

        public string Email { get; set; } = string.Empty;
        [Required]
        [JsonPropertyName("username")]

        public string UserName { get; set; } = string.Empty;
        [Required, DataType(DataType.Password)]
        [JsonPropertyName("password")]

        public string Password { get; set; } = string.Empty;
        [Required, DataType(DataType.Password), Compare(nameof(Password))]
        [JsonPropertyName("confirmPassword")]
        public string ConfirmPassword { get; set; } = string.Empty;
        
        [JsonPropertyName("gender")]
        public string? gender { get; set; }
        
        [JsonPropertyName("dob")]
        public DateTime? BirthDate { get; set; }
        
        public string? Address { get; set; }
        [JsonPropertyName("phone")]
        public string? PhoneNumber { get; set; }

        [JsonPropertyName("role")]
        public string? Role { get; set; }
    }
}
