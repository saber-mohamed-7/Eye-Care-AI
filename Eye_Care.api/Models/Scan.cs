using System.ComponentModel.DataAnnotations;

namespace Eye_Care.api.Models
{
    public class Scan
    {
        public int Id { get; set; }

        [Required]
        [MaxLength(500)]
        public string ImageUrl { get; set; }
          
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [Required]
        public string UserId { get; set; }
        public ApplicationUser user { get; set; }
        public ScanResult scanResult { get; set; }
       



    }
}
