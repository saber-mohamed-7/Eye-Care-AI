using System.ComponentModel.DataAnnotations;

namespace Eye_Care.api.DTOs.Requests
{
    public class ArticleDto
    {
        public int Id { get; set; }

        [Required]
        public string Title { get; set; }

        [Required]
        public string Content { get; set; }
    }
}