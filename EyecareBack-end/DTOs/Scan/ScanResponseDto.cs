using System.Text.Json.Serialization;

namespace Eye_Care.api.DTOs.Scan
{
    /// <summary>
    /// Response sent back to the frontend after a scan
    /// </summary>
    public class ScanResponseDto
    {
        public Guid ScanId { get; set; }
        public string ImagePath { get; set; } = string.Empty;
        public string Result { get; set; } = string.Empty;

        // شيلنا الـ JsonPropertyName عشان الفرونت إند يقدر يقرأها باسم confidence
        public decimal Confidence { get; set; }

        public DateTime CreatedAt { get; set; }
        public string Status { get; set; } = string.Empty;

        // شيلنا الـ JsonPropertyName عشان الفرونت إند يقدر يقرأها
        public List<PredictionDto> AllPredictions { get; set; } = new();

        // 💡 التعديل هنا: مسحنا First و Last وحطينا حقل واحد بس يطابق الفرونت إند
        public string PatientName { get; set; } = string.Empty;
        public string HeatmapBase64 { get; set; } = string.Empty;
        [JsonPropertyName("description")]
        public string Description { get; set; } = string.Empty;
    }

    /// <summary>
    /// A single disease prediction
    /// </summary>
    public class PredictionDto
    {
        // شيلنا الـ JsonPropertyName
        public string DiseaseName { get; set; } = string.Empty;

        // شيلنا الـ JsonPropertyName
        public decimal Confidence { get; set; }

        public string DetectionStatus { get; set; } = string.Empty;
    }
}