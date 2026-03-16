using System;

namespace Eye_Care.api.DTOs.Response
{
    public class RecentDiagnosisDto
    {
        public Guid DiagnosisId { get; set; } // Using Guid to match DiagnosisResult.Id
        public string PatientName { get; set; } = string.Empty;
        public string DoctorName { get; set; } = string.Empty;
        public string EyeSide { get; set; } = string.Empty;
        public float DRProbability { get; set; }
        public float GlaucomaProbability { get; set; }
        public float AMDProbability { get; set; }
        public string OverallSeverity { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
    }
}