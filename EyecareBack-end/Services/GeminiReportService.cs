using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Eye_Care.api.Services
{
    public class GeminiReportService
    {
        private readonly HttpClient _httpClient;
        private readonly IConfiguration _config;
        private readonly ILogger<GeminiReportService> _logger;

        public GeminiReportService(HttpClient httpClient, IConfiguration config, ILogger<GeminiReportService> logger)
        {
            _httpClient = httpClient;
            _config = config;
            _logger = logger;
        }

        public async Task<string> GenerateArabicReportAsync(string prediction, double confidence, string notes)
        {
            var apiKey = _config["Gemini:ApiKey"]?.Trim();
            if (string.IsNullOrEmpty(apiKey) || apiKey == "YOUR_GEMINI_API_KEY_HERE")
            {
                _logger.LogWarning("Gemini API key is missing or not configured.");
                return "<p>عذراً، لم يتم إعداد مفتاح واجهة برمجة التطبيقات (API Key) الخاص بـ Gemini في الخادم. يرجى إضافته في ملف الإعدادات.</p>";
            }

            var prompt = $@"
You are a medical assistant AI specialized in generating simple and clear eye scan reports for patients.

Input:

* Patient Name: {{name}}
* Date of Birth: {{dob}}
* Gender: {{gender}}
* Model Prediction: {prediction}
* Confidence Score: {confidence}%
* Optional Notes: {notes}

Your task:
Generate a clean, highly professional medical report in Arabic using ONLY HTML elements (no markdown). Do not include any ```html wrappers, just the raw HTML code.
CRITICAL: You MUST write the actual medical explanations in the HTML. DO NOT output templates, brackets, or placeholders. You must write a real paragraph explaining the '{prediction}' to the patient.

Rules:

* Use simple Arabic لغة سهلة جدا
* Avoid complex medical terms, or explain them ببساطة
* Use semantic HTML tags: <h3>, <p>, <ul>, <li>, <strong>, <div>.
* Output MUST be Arabic only.
* Make tone calm, friendly, and reassuring.
* DO NOT USE markdown symbols (no ** or ##).

Structure the HTML exactly like this example, but replace the content with YOUR ACTUAL generated Arabic text based on the prediction:

<div class='ai-report'>
    <h3 style='color: #185fa5; margin-bottom: 12px; font-size: 18px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px;'>نتيجة الفحص</h3>
    <p style='margin-bottom: 20px;'>اكتب هنا شرحاً للنتيجة ونسبة الثقة بأسلوب طبي مبسط يسهل على المريض فهمه.</p>
    
    <h3 style='color: #185fa5; margin-bottom: 12px; font-size: 18px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px;'>شرح مبسط للحالة</h3>
    <p style='margin-bottom: 20px;'>اكتب هنا تفاصيل عن الحالة التي تم اكتشافها وماذا تعني بشكل عام.</p>

    <h3 style='color: #185fa5; margin-bottom: 12px; font-size: 18px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px;'>نصائح طبية</h3>
    <ul style='padding-right: 24px; margin-bottom: 20px; list-style-type: disc;'>
        <li style='margin-bottom: 6px;'>اكتب هنا نصيحة طبية فعلية تناسب الحالة.</li>
        <li style='margin-bottom: 6px;'>اكتب هنا نصيحة أخرى.</li>
    </ul>
</div>
";

            var requestBody = new
            {
                contents = new[]
                {
                    new
                    {
                        parts = new[]
                        {
                            new { text = prompt }
                        }
                    }
                }
            };

            var jsonContent = new StringContent(JsonSerializer.Serialize(requestBody), Encoding.UTF8, "application/json");
            var url = $"https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key={apiKey}";

            try
            {
                var response = await _httpClient.PostAsync(url, jsonContent);

                if (!response.IsSuccessStatusCode)
                {
                    var errorResponse = await response.Content.ReadAsStringAsync();
                    _logger.LogError("Error from Gemini API: {StatusCode} {Error}", response.StatusCode, errorResponse);
                    
                    try {
                        var modelsResp = await _httpClient.GetAsync($"https://generativelanguage.googleapis.com/v1beta/models?key={apiKey}");
                        var modelsStr = await modelsResp.Content.ReadAsStringAsync();
                        _logger.LogError("Available models for this API Key: {Models}", modelsStr);
                    } catch {}

                    return $"<p>حدث خطأ أثناء الاتصال بخدمة الذكاء الاصطناعي: {response.StatusCode}</p><pre style='direction:ltr;text-align:left;'>{errorResponse}</pre>";
                }

                var responseString = await response.Content.ReadAsStringAsync();
                
                using var jsonDoc = JsonDocument.Parse(responseString);
                var root = jsonDoc.RootElement;

                if (root.TryGetProperty("candidates", out var candidates) && candidates.GetArrayLength() > 0)
                {
                    var firstCandidate = candidates[0];
                    if (firstCandidate.TryGetProperty("content", out var content) && 
                        content.TryGetProperty("parts", out var parts) && parts.GetArrayLength() > 0)
                    {
                        var text = parts[0].GetProperty("text").GetString();
                        
                        if (!string.IsNullOrEmpty(text))
                        {
                            text = text.Replace("```html", "").Replace("```", "");
                            return text.Trim();
                        }
                    }
                }

                return "<p>عذراً، لم يتمكن الذكاء الاصطناعي من توليد التقرير بشكل صحيح.</p>";
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Exception while calling Gemini API");
                return "<p>حدث خطأ غير متوقع أثناء توليد التقرير.</p>";
            }
        }
    }
}
