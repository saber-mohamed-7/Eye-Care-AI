using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Identity;

namespace Eye_Care.api.Models
{
    public class ApplicationUser : IdentityUser
    {
        [Required]
        [MaxLength(20)]
        public string FirstName { get; set; } = string.Empty;
        [Required]
        [MaxLength(20)]
        public string LastName { get; set; } = string.Empty;
        [MaxLength(150)]
        public string? Address { get; set; }
        [Required]
        [MaxLength(10)]
        public string gender { get; set; }
        [Required]
        public DateTime BirthDate { get; set; }

        public string ? refreshToken { get; set; }
        public DateTime refreshTokenExpiryTime { get; set; }
        public string? ProfilImage { get; set; }

        public ICollection<Scan> Scans { get; set; } = new List<Scan>();
     
    public ICollection<UserOTP> userOTPs { get; set; } = new List<UserOTP>();

    }
}
