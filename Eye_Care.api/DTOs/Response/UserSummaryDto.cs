using System;

namespace Eye_Care.api.DTOs.Response
{
    public class UserSummaryDto
    {
        public string UserId { get; set; }
        public string FullName { get; set; }
        public string Email { get; set; }
        public string Role { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}