using System;
using System.ComponentModel.DataAnnotations;

namespace Eye_Care.api.Models
{
    public class Article
    {
        public int Id { get; set; }

        [Required]
        [MaxLength(250)]
        public string Title { get; set; } = string.Empty;

        [Required]
        public string Content { get; set; } = string.Empty;

        // ربط المقال بالشخص الذي كتبه (الأدمن أو الطبيب)
        public string? AuthorId { get; set; }
        public ApplicationUser? Author { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}