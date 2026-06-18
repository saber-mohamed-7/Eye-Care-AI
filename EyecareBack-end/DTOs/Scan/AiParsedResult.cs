namespace Eye_Care.api.DTOs.Scan
{
    /// <summary>
    /// Internal result from parsing the AI response — holds a list of predictions.
    /// This class is only used inside ScanService, not exposed to the controller.
    /// </summary>
    internal class AiParsedResult
    {
        public bool IsSuccess { get; set; }
        public string ErrorMessage { get; set; } = string.Empty;
        public List<DiseasePrediction> Predictions { get; set; } = new();

        // Factory: create a success result
        public static AiParsedResult Ok(List<DiseasePrediction> predictions) =>
            new() { IsSuccess = true, Predictions = predictions };

        // Factory: create a failure result
        public static AiParsedResult Failed(string error) =>
            new() { IsSuccess = false, ErrorMessage = error };
        public string HeatmapBase64 { get; set; } = string.Empty;
    }

    /// <summary>
    /// Internal — one disease prediction from the AI model
    /// </summary>
    internal class DiseasePrediction
    {
        public string DiseaseName { get; set; } = string.Empty;
        public decimal Confidence { get; set; }
    }
}
