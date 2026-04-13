using System;

namespace Eye_Care.api.DTOs.Response
{
    public class RecentDiagnosisDto
    {
        public int DiagnosisId { get; set; }
        public string PatientName { get; set; }
        public string Status { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}