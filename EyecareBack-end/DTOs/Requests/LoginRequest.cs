using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Eye_Care.api.DTOs.Requests
{
    public class LoginRequest
    {
        [Required]
        [JsonPropertyName("emailOrUsername")]

        public string EmailORUserName { get; set; } = string.Empty;
        [Required, DataType(DataType.Password)]
        [JsonPropertyName("password")]

        public string Password { get; set; } = string.Empty;

        [JsonPropertyName("role")]
        public string role { get; set; } = string.Empty;
        public bool RememberMe { get; set; }
    }
}
