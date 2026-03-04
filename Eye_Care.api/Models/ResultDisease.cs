using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace Eye_Care.api.Models
{
    public class ResultDisease
    {
        [Required]
        public int ScanResultId { get; set; }
        public ScanResult scanResult { get; set; }
        [Required]
        public int DiseaseId { get; set; }
        public Disease disease { get; set; }

        [Required]
        [Range(0, 100)]
        [Precision(5, 2)]
        public decimal ConfidencePercentage { get; set; }
    }
}
