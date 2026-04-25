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
        public decimal Confidence { get; set; }
        public DateTime CreatedAt { get; set; }
        public string Status { get; set; } = string.Empty;

        // All predictions from the AI model (e.g., top 3 diseases)
        public List<PredictionDto> AllPredictions { get; set; } = new();
    }

    /// <summary>
    /// A single disease prediction
    /// </summary>
    public class PredictionDto
    {
        public string DiseaseName { get; set; } = string.Empty;
        public decimal Confidence { get; set; }
    }
}
