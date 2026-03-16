using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Eye_Care.api.Models
{
    public class FundusImage
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();

        public string ImageUrl { get; set; } = string.Empty;
        public string EyeSide { get; set; } = string.Empty; // "Left", "Right"
        public long FileSize { get; set; } // in bytes
        public DateTime UploadedAt { get; set; } = DateTime.UtcNow;

        // Foreign Key to PatientHistory
        public Guid PatientHistoryId { get; set; }

        [ForeignKey(nameof(PatientHistoryId))]
        public virtual PatientHistory PatientHistory { get; set; }

        // Navigation Property: One FundusImage -> One DiagnosisResult
        public virtual DiagnosisResult DiagnosisResult { get; set; }
    }
}