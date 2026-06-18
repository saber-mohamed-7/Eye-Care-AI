namespace Eye_Care.api.DTOs.Scan
{
    public class AiReportRequestDto
    {
        public string Prediction { get; set; } = string.Empty;
        public double Confidence { get; set; }
        public string Notes { get; set; } = string.Empty;
    }
}
