using System.Net.Http.Headers;
using System.Text.Json;
using Eye_Care.api.Models;

namespace Eye_Care.api.Services
{
    public class SimpleScanService
    {
        private readonly HttpClient _httpClient;

        public SimpleScanService(HttpClient httpClient)
        {
            _httpClient = httpClient;
            // Pointing to your python FastAPI default address
            _httpClient.BaseAddress = new Uri("http://localhost:8000"); 
        }

        public async Task<AiApiResponse> AnalyzeImageAsync(IFormFile imageFile)
        {
            using var formData = new MultipartFormDataContent();
            
            // Read the image stream
            using var stream = imageFile.OpenReadStream();
            var streamContent = new StreamContent(stream);
            
            // Tell the FastApi we're sending an image
            streamContent.Headers.ContentType = new MediaTypeHeaderValue(imageFile.ContentType ?? "image/jpeg");

            // FastApi expects the parameter name to be "file"
            formData.Add(streamContent, "file", imageFile.FileName);

            // Send POST request to FastAPI endpoint
            var response = await _httpClient.PostAsync("/analyze", formData);
            
            // Throw exception if python API crashed
            if (!response.IsSuccessStatusCode)
            {
                throw new Exception($"AI API returned error: {response.StatusCode} - {await response.Content.ReadAsStringAsync()}");
            }

            // Read JSON and deserialize it back into our C# Model
            var responseJson = await response.Content.ReadAsStringAsync();
            var aiResult = JsonSerializer.Deserialize<AiApiResponse>(responseJson);

            return aiResult;
        }
    }
}
