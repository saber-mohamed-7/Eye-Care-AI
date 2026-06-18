using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Eye_Care.api.Models
{
    public class DiagnosisResult
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();

        // AI Probabilities
        public double DRProbability { get; set; }
        public double GlaucomaProbability { get; set; }
        public double AMDProbability { get; set; }
        public double FinalConfidence { get; set; }
        public double CataractProbability { get; set; } = 0;

        // Interpreted Status
        public string OverallSeverity { get; set; } = string.Empty; // "Early", "Moderate", "Advanced"

        public string ReportText { get; set; } = string.Empty; // From OpenAI interpretation
        public string PdfUrl { get; set; } = string.Empty;

        public string Status { get; set; } = "Pending"; // E.g., Pending, Completed, Failed
        public DateTime Timestamp { get; set; } = DateTime.UtcNow;

        // Foreign Key to FundusImage
        public Guid FundusImageId { get; set; }

        [ForeignKey(nameof(FundusImageId))]
        public virtual FundusImage FundusImage { get; set; }

        public bool IsSuccessful { get; set; } = true;
    }
}