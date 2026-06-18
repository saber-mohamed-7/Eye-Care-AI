using System.Text.Json;
using Eye_Care.api.Data;
using Eye_Care.api.DTOs.Scan;
using Eye_Care.api.Models;
using Eye_Care.api.Repositories.Scan;
using Microsoft.EntityFrameworkCore;
using static System.Net.Mime.MediaTypeNames;

namespace Eye_Care.api.Services
{
    // =====================================================
    // ScanService — The main business logic for eye scans
    // =====================================================
    // This service handles:
    //   1. Validating the uploaded image
    //   2. Saving the image to a local folder
    //   3. Sending the image to the AI model
    //   4. Handling the AI response & saving results to DB
    //   5. Returning a clean response to the controller
    // =====================================================

    public class ScanService
    {
        private readonly ApplicationDbContext _context;
        private readonly IWebHostEnvironment _env;
        private readonly HttpClient _httpClient;
        private readonly IConfiguration _config;
        private readonly ILogger<ScanService> _logger;
        private ScanResult scanResult;

        public ScanService(
            ApplicationDbContext context,
            IWebHostEnvironment env,
            HttpClient httpClient,
            IConfiguration config,
            ILogger<ScanService> logger)
        {
            _context = context;
            _env = env;
            _httpClient = httpClient;
            _config = config;
            _logger = logger;
        }

        // ─────────────────────────────────────────────────────
        // Upload and process an eye scan image
        // ─────────────────────────────────────────────────────
        public async Task<ScanResponseDto> ProcessScanAsync(IFormFile imageFile, string userId)
        {
            // 1. التحقق وحفظ الصورة
            ValidateImage(imageFile);
            var imagePath = await SaveImageAsync(imageFile);

            // 2. استدعاء موديل الذكاء الاصطناعي
            var aiResult = await CallAiModelAsync(imagePath);

            // 3. جلب بيانات المستخدم لربط الفحص
            var user = await _context.Users.FindAsync(userId);
            var patientHistory = await _context.PatientHistories
                .FirstOrDefaultAsync(p => p.PatientId == userId);

            if (patientHistory == null)
            {
                patientHistory = new PatientHistory { PatientId = userId };
                _context.PatientHistories.Add(patientHistory);
                await _context.SaveChangesAsync();
            }

            // 4. حفظ بيانات الصورة
            var fundusImage = new FundusImage
            {
                Id = Guid.NewGuid(),
                ImageUrl = imagePath,
                EyeSide = "Unknown",
                FileSize = imageFile.Length,
                UploadedAt = DateTime.UtcNow,
                PatientHistoryId = patientHistory.Id
            };

            _context.FundusImages.Add(fundusImage);
            await _context.SaveChangesAsync();

            // 5. استخراج النتيجة وجلب الوصف من جدول الـ diseases
            // 5. استخراج النتيجة وجلب الوصف من جدول الـ diseases
            // 5. استخراج أعلى نتيجة وتنظيف النص
            // ... كود استدعاء الـ AI ...
            // 1. استخراج أعلى نتيجة أولاً
            // 1. استخراج أعلى نتيجة من الـ AI
            var topPred = aiResult.Predictions?.OrderByDescending(p => p.Confidence).FirstOrDefault();
            string targetDisease = (topPred?.DiseaseName ?? "Normal").Trim().ToLower();

            // 2. البحث عن معلومات المرض (تأكد أن السطر ده قبل تعريف الـ diagnosisResult)
            var diseaseInfo = await _context.diseases
                .FirstOrDefaultAsync(d => EF.Functions.Like(d.Name, $"%{targetDisease}%"));

            // 3. بناء كائن التشخيص (الموديل دلوقتي هيقبل كل الحقول)
            var diagnosisResult = new DiagnosisResult
            {
                Id = Guid.NewGuid(),
                FundusImageId = fundusImage.Id,
                Timestamp = DateTime.UtcNow,
                Status = aiResult.IsSuccess ? "Completed" : "Failed",
                IsSuccessful = aiResult.IsSuccess,
                OverallSeverity = targetDisease == "normal" ? "Normal" : (topPred?.DiseaseName ?? "Unknown"),

                // ✅ الحل هنا: استخدمنا targetDisease اللي حروفه كلها سمول ومفيش فيه مسافات
                FinalConfidence = (targetDisease == "normal") ? (double)(topPred?.Confidence ?? 0) : 0,
                // توزيع الاحتمالات على الحقول الموجودة في الموديل الجديد
                DRProbability = (double)(aiResult.Predictions?.FirstOrDefault(p => p.DiseaseName.ToLower().Contains("diabetes"))?.Confidence ?? 0),
                GlaucomaProbability = (double)(aiResult.Predictions?.FirstOrDefault(p => p.DiseaseName.ToLower().Contains("glaucoma"))?.Confidence ?? 0),
                AMDProbability = (double)(aiResult.Predictions?.FirstOrDefault(p => p.DiseaseName.ToLower().Contains("amd"))?.Confidence ?? 0),
                CataractProbability = (double)(aiResult.Predictions?.FirstOrDefault(p => p.DiseaseName.ToLower().Contains("cataract"))?.Confidence ?? 0), // 👈 السطر ده هيشتغل الآن

                ReportText = diseaseInfo != null ? diseaseInfo.Description : $"AI Analysis Successful. Finding: {topPred?.DiseaseName}"
            };

            // حفظ النتيجة في قاعدة البيانات

            try
            {
                _context.DiagnosisResults.Add(diagnosisResult);
                await _context.SaveChangesAsync();

                // 6. حفظ التوقعات التفصيلية في جدول الربط
                if (aiResult.IsSuccess && aiResult.Predictions != null)
                {
                    foreach (var prediction in aiResult.Predictions)
                    {
                        var disease = await _context.diseases
                            .FirstOrDefaultAsync(d => d.Name.ToLower() == prediction.DiseaseName.ToLower());

                        if (disease != null)
                        {
                            _context.resultDiseases.Add(new ResultDisease
                            {
                                ScanResultId = diagnosisResult.Id,
                                DiseaseId = disease.Id,
                                ConfidencePercentage = prediction.Confidence
                            });
                        }
                    }
                    await _context.SaveChangesAsync();
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "فشل حفظ نتائج التشخيص في قاعدة البيانات");
                // لا نوقف العملية لكي يرى المستخدم النتيجة "الطائرة"، ولكن يفضل معالجة الخطأ
            }

            // 7. إرجاع النتيجة النهائية (تم حذف الـ return المكرر)
            // في نهاية ميثود ProcessScanAsync
            // ... بعد ما تخلص حفظ الـ diagnosisResult في الـ DB ...

            return new ScanResponseDto
            {
                ScanId = fundusImage.Id,
                ImagePath = imagePath,
                Result = topPred?.DiseaseName ?? "Unknown",
                Confidence = topPred?.Confidence ?? 0,
                CreatedAt = fundusImage.UploadedAt,
                Status = diagnosisResult.Status,
                PatientName = $"{user?.FirstName} {user?.LastName}".Trim(),

                // 💡 السطر ده هو اللي هيخلي الـ undefined تختفي والوصف يظهر
                Description = diagnosisResult.ReportText,

                HeatmapBase64 = aiResult.HeatmapBase64,
                AllPredictions = aiResult.Predictions?.Select(p => new PredictionDto {
                   DiseaseName = p.DiseaseName,
                    Confidence = p.Confidence
                }).ToList()
            };
        }
        //---------------------------------------------
        // ─────────────────────────────────────────────────────
        // Get all scans for a specific user
        // ─────────────────────────────────────────────────────
        public async Task<List<ScanResponseDto>> GetUserScansAsync(string userId)
        {
            // 🚀 التعديل هنا: إضافة الـ Includes اللازمة لسحب الاسم والبيانات كاملة
            var images = await _context.FundusImages
                .Include(f => f.DiagnosisResult) // عشان نسحب الاحتمالات (Glaucoma, AMD...)
                .Include(f => f.PatientHistory)  // عشان نوصل لبيانات المريض
                    .ThenInclude(p => p.User)    // 👈 السطر ده هو اللي هيخلي الاسم يظهر بدل Unknown
                .Where(f => f.PatientHistory.PatientId == userId)
                .OrderByDescending(f => f.UploadedAt)
                .AsNoTracking()
                .ToListAsync();

            // هنا الـ MapToDto اللي صلحناه هيشتغل على بيانات حقيقية
            return images.Select(f => MapToDto(f)).ToList();
        }

        // ─────────────────────────────────────────────────────
        // Get a single scan by its ID (must belong to the user)
        // ─────────────────────────────────────────────────────
        public async Task<ScanResponseDto?> GetScanByIdAsync(Guid scanId, string userId)
        {
            var image = await _context.FundusImages
                .Include(f => f.DiagnosisResult)
                .AsNoTracking()
                .FirstOrDefaultAsync(f => f.Id == scanId && f.PatientHistory.PatientId == userId);

            if (image == null) return null;
            return MapToDto(image);
        }

        // ─────────────────────────────────────────────────────
        // Delete a scan by its ID (must belong to the user)
        // ─────────────────────────────────────────────────────
        public async Task<bool> DeleteScanAsync(Guid scanId, string userId)
        {
            var image = await _context.FundusImages
                .Include(f => f.DiagnosisResult)
                .FirstOrDefaultAsync(f => f.Id == scanId && f.PatientHistory.PatientId == userId);

            if (image == null) return false;

            // Delete the image file from disk
            try
            {
                var fullPath = Path.Combine(_env.WebRootPath, image.ImageUrl.TrimStart('/'));
                if (System.IO.File.Exists(fullPath))
                    System.IO.File.Delete(fullPath);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Could not delete image file: {Path}", image.ImageUrl);
            }

            if (image.DiagnosisResult != null)
                _context.DiagnosisResults.Remove(image.DiagnosisResult);

            _context.FundusImages.Remove(image);
            await _context.SaveChangesAsync();
            return true;
        }

        // =============================================================
        //  PRIVATE HELPER METHODS
        // =============================================================

        // ── Map a FundusImage entity to the response DTO ────────────
        // ── Map a FundusImage entity to the response DTO ────────────
        private static ScanResponseDto MapToDto(FundusImage image)
        {
            var dto = new ScanResponseDto
            {
                ScanId = image.Id,
                ImagePath = image.ImageUrl ?? "",
                PatientName = image.PatientHistory?.User != null
                    ? $"{image.PatientHistory.User.FirstName} {image.PatientHistory.User.LastName}".Trim()
                    : "Unknown Patient",
                CreatedAt = image.UploadedAt,
                Result = image.DiagnosisResult?.OverallSeverity ?? "Unknown",
                Status = image.DiagnosisResult?.Status ?? "Completed",
                Description = image.DiagnosisResult?.ReportText ?? "",
                HeatmapBase64 = "", // لو مفيش هيتبعت فاضي عشان الفرونت ميزعلش
                AllPredictions = new List<PredictionDto>()
            };

            if (image.DiagnosisResult != null)
            {
                var res = image.DiagnosisResult;

                // 🔥 تحديد النسبة بدقة متناهية
                if (dto.Result.ToLower().Contains("normal"))
                {
                    dto.Confidence = (decimal)res.FinalConfidence;
                }
                else
                {
                    dto.Confidence = (decimal)new[] {
                res.GlaucomaProbability,
                res.AMDProbability,
                res.DRProbability,
                res.CataractProbability
            }.Max();
                }

                // إرسال التفاصيل كاملة للأنجولار عشان لو حبيت تعرض شريط لكل مرض
                dto.AllPredictions.Add(new PredictionDto { DiseaseName = "Normal", Confidence = (decimal)res.FinalConfidence }); // 👈 ضيف السطر ده هنا في الأول
                dto.AllPredictions.Add(new PredictionDto { DiseaseName = "Glaucoma", Confidence = (decimal)res.GlaucomaProbability });
                dto.AllPredictions.Add(new PredictionDto { DiseaseName = "AMD", Confidence = (decimal)res.AMDProbability });
                dto.AllPredictions.Add(new PredictionDto { DiseaseName = "Diabetic Retinopathy", Confidence = (decimal)res.DRProbability });
                dto.AllPredictions.Add(new PredictionDto { DiseaseName = "Cataract", Confidence = (decimal)res.CataractProbability });
            }

            return dto;
        }
        // ── Validate the uploaded image ──────────────────────
        private void ValidateImage(IFormFile file)
        {
            var allowedTypes = new[] { ".jpg", ".jpeg", ".png" };
            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

            if (!allowedTypes.Contains(extension))
                throw new Exception($"Invalid file type '{extension}'. Only .jpg, .jpeg, .png are allowed.");

            const long maxSize = 5 * 1024 * 1024;
            if (file.Length > maxSize)
                throw new Exception("File size exceeds the maximum limit of 5 MB.");

            if (file.Length == 0)
                throw new Exception("Uploaded file is empty.");
        }

        // ── Save image to wwwroot/images ─────────────────────
        private async Task<string> SaveImageAsync(IFormFile file)
        {
            var fileName = Guid.NewGuid() + Path.GetExtension(file.FileName);
            var folderPath = Path.Combine(_env.WebRootPath, "images");

            if (!Directory.Exists(folderPath))
                Directory.CreateDirectory(folderPath);

            var filePath = Path.Combine(folderPath, fileName);

            using var stream = new FileStream(filePath, FileMode.Create);
            await file.CopyToAsync(stream);

            var relativePath = $"/images/{fileName}";
            _logger.LogInformation("Image saved at: {Path}", relativePath);
            return relativePath;
        }

        // ── Call the external AI model & handle the response ──
        private async Task<AiParsedResult> CallAiModelAsync(string imagePath)
        {
            try
            {
                var aiBaseUrl = _config["AiModelSettings:BaseUrl"] ?? "http://localhost:8000";
                var aiEndpoint = _config["AiModelSettings:PredictEndpoint"] ?? "/predict";

                var fullPath = Path.Combine(_env.WebRootPath, imagePath.TrimStart('/'));

                using var content = new MultipartFormDataContent();
                var fileBytes = await System.IO.File.ReadAllBytesAsync(fullPath);
                var fileContent = new ByteArrayContent(fileBytes);
                content.Add(fileContent, "file", Path.GetFileName(fullPath));

                _logger.LogInformation("Calling AI model at {Url}", aiBaseUrl + aiEndpoint);
                var response = await _httpClient.PostAsync(aiBaseUrl + aiEndpoint, content);

                if (!response.IsSuccessStatusCode)
                {
                    var errorBody = await response.Content.ReadAsStringAsync();
                    _logger.LogWarning("AI model returned {StatusCode}: {Body}",
                        response.StatusCode, errorBody);
                    return AiParsedResult.Failed("AI model returned an error.");
                }

                var json = await response.Content.ReadAsStringAsync();
                _logger.LogInformation("AI raw response: {Json}", json);
                return ParseAiResponse(json);
            }
            catch (TaskCanceledException)
            {
                _logger.LogError("AI model request timed out.");
                return AiParsedResult.Failed("AI model request timed out.");
            }
            catch (HttpRequestException ex)
            {
                _logger.LogError(ex, "Cannot reach the AI model.");
                return AiParsedResult.Failed("Cannot reach the AI model.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Unexpected error calling AI model.");
                return AiParsedResult.Failed("Unexpected error during prediction.");
            }
        }

        // ── Parse the AI JSON response ───────────────────────
        // Supports these common AI response formats:
        //
        // Format 1 — Single prediction:
        //   { "prediction": "Glaucoma", "confidence": 92.5 }
        //
        // Format 2 — Multiple predictions:
        //   { "predictions": [ { "disease": "Glaucoma", "confidence": 92.5 }, ... ] }
        //
        // Format 3 — Class + Probability:
        //   { "class": "Glaucoma", "probability": 0.925 }
        //
        private AiParsedResult ParseAiResponse(string json)
        {
            try
            {
                using var doc = JsonDocument.Parse(json);
                var root = doc.RootElement;
                var predictions = new List<DiseasePrediction>();

                // 1. التأكد من الوصول لـ medical_report -> details
                if (root.TryGetProperty("medical_report", out var report) &&
                    report.TryGetProperty("details", out var detailsArray))
                {
                    foreach (var item in detailsArray.EnumerateArray())
                    {
                        // الـ AI بيبعت الحقل باسم "disease"
                        var name = item.GetProperty("disease").GetString() ?? "Unknown";
                        // والنسبة في "probability_percent"
                        var conf = item.GetProperty("probability_percent").GetDecimal();

                        predictions.Add(new DiseasePrediction
                        {
                            DiseaseName = name,
                            Confidence = Math.Round(conf, 2)
                        });
                    }

                    // 2. سحب الـ Grad-CAM عشان الرسمة تظهر
                    string gradCam = root.TryGetProperty("grad_cam", out var gcElement)
                                     ? gcElement.GetString() ?? "" : "";

                    var result = AiParsedResult.Ok(predictions);
                    result.HeatmapBase64 = gradCam;
                    return result;
                }
                return AiParsedResult.Failed("Unknown JSON Format");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "فشل تحليل رد الـ AI");
                return AiParsedResult.Failed("Parse Error");
            }
        }
    }
}
