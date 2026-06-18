namespace Eye_Care.api.DTOs.Response
{
    public class ErrorModelResponse
    {
        public string Code { get; set; }
        public string Message { get; set; }
        public DateTime DateTime { get; set; } = DateTime.UtcNow;
    }
}
