using System.Text.Json.Serialization;

namespace Eye_Care.api.Models
{
    public class AiDiseaseDetail
    {
        [JsonPropertyName("disease")]
        public string Disease { get; set; }

        [JsonPropertyName("status")]
        public string Status { get; set; }

        [JsonPropertyName("probability_percent")]
        public double ProbabilityPercent { get; set; }
        public string HeatmapBase64 { get; set; } = string.Empty;
    }

    public class AiMedicalReport
    {
        [JsonPropertyName("confidence")]
        public string Confidence { get; set; }

        [JsonPropertyName("highest_score")]
        public double HighestScore { get; set; }

        [JsonPropertyName("detected_issues")]
        public List<string> DetectedIssues { get; set; }

        [JsonPropertyName("details")]
        public List<AiDiseaseDetail> Details { get; set; }
    }

    public class AiApiResponse
    {
        [JsonPropertyName("status")]
        public string Status { get; set; }

        [JsonPropertyName("medical_report")]
        public AiMedicalReport MedicalReport { get; set; }

        [JsonPropertyName("grad_cam")]
        public string GradCam { get; set; }
        public string HeatmapBase64 { get; set; } = string.Empty;


    }
}
