using System;

namespace Eye_Care.api.DTOs.Response
{
    public class UserSummaryDto
    {
        // تم تغيير النوع إلى string ليتوافق مع IdentityUser.Id
        public string UserId { get; set; } = string.Empty;

        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
    }
}