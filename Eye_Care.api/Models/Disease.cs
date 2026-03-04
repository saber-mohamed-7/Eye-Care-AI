using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace Eye_Care.api.Models
{
    [Index(nameof(Code), IsUnique = true)]
    public class Disease
    {

        public int Id { get; set; }

        [Required]
        [MaxLength(30)]
        public string Name { get; set; }

        [Required]
        [MaxLength(20)]
        public string Code { get; set; }

        [Required]
        [MaxLength(500)]
        public string Description { get; set; }

        public ICollection<ResultDisease> resultDiseases { get; set; }

    }
}
