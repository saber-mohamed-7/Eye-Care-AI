using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Eye_Care.api.Controllers
{
    // ✅ شيلنا [Authorize] من هنا
    [Route("api/Chat")]
    [ApiController]
    public class ChatController : ControllerBase
    {
        private readonly HttpClient _httpClient;
        private readonly IConfiguration _config;

        public ChatController(IHttpClientFactory httpClientFactory, IConfiguration config)
        {
            _httpClient = httpClientFactory.CreateClient();
            _config = config;
        }

        // ✅ أضفنا [AllowAnonymous] هنا
        [AllowAnonymous]
        [HttpPost("ask")]
        public async Task<IActionResult> AskAi([FromBody] ChatRequest request)
        {
            // التحقق من النص
            if (string.IsNullOrWhiteSpace(request.Text))
                return BadRequest(new { message = "الطلب فارغ" });

            // استخراج Groq API Key
            string apiKey = _config["Groq:ApiKey"];
            if (string.IsNullOrEmpty(apiKey))
                return StatusCode(500, new { reply = "خطأ: لم يتم العثور على مفتاح Groq!" });

            string endpoint = "https://api.groq.com/openai/v1/chat/completions";

            // بناء الـ JSON Payload بالاسم الجديد للموديل
            var payload = new
            {
                model = "llama-3.1-8b-instant",
                messages = new[]
     {
        new {
            role = "system",
            content = "أنت مساعد طبي لمشروع Eye-Care AI. عند تحليل التقارير، التزم بالتنسيق التالي:\n1. لكل نتيجة استخدم النقاط (Bullet points).\n2. اجعل المصطلحات الإنجليزية بين أقواس.\n3. افصل بين الفقرات بسطر فارغ.\n4. كن مختصراً ومباشراً."
        },
        new {
            role = "user",
            content = request.Text
        }
    },
                temperature = 0.7
            };

            string jsonPayload = JsonSerializer.Serialize(payload);

            try
            {
                // إنشاء HTTP Request
                var requestMessage = new HttpRequestMessage(HttpMethod.Post, endpoint);
                requestMessage.Content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
                requestMessage.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", apiKey);

                // إرسال الطلب لـ Groq
                var response = await _httpClient.SendAsync(requestMessage);
                var jsonString = await response.Content.ReadAsStringAsync();

                // معالجة الأخطاء
                if (!response.IsSuccessStatusCode)
                {
                    return StatusCode((int)response.StatusCode, new { reply = $"Groq رفضت الطلب: {jsonString}" });
                }

                // استخراج الرد
                using var doc = JsonDocument.Parse(jsonString);

                if (doc.RootElement.TryGetProperty("choices", out var choices) && choices.GetArrayLength() > 0)
                {
                    var reply = choices[0].GetProperty("message").GetProperty("content").GetString();
                    return Ok(new { reply = reply?.Trim() });
                }

                return Ok(new { reply = "تم استلام الطلب ولكن لم أستطع صياغة رد حالياً." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { reply = $"حدث خطأ في السيرفر الداخلي: {ex.Message}" });
            }
        }
    }

    public class ChatRequest
    {
        [JsonPropertyName("text")]
        public string? Text { get; set; }

        [JsonPropertyName("pdfBase64")]
        public string? PdfBase64 { get; set; }
    }
}