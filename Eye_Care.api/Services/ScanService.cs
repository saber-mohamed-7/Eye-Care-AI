using Eye_Care.api.Data;
using Eye_Care.api.DTOs.Scan;
using Eye_Care.api.Models;
using Eye_Care.api.Repositories.Scan;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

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
            // Step 1: Validate the image file
            ValidateImage(imageFile);

            // Step 2: Save the image to wwwroot/images
            // يتم حفظ الصورة هنا مادياً على السيرفر لكي يكون لها مسار (Path) يمكن حفظه في الداتابيز.
            var imagePath = await SaveImageAsync(imageFile);

            // Step 3: Call the AI model to get prediction
            var aiResult = await CallAiModelAsync(imagePath);

            // Step 4: Ensure PatientHistory exists for the user
            var patientHistory = await _context.PatientHistories
                .FirstOrDefaultAsync(p => p.PatientId == userId);
                
            if (patientHistory == null)
            {
                patientHistory = new PatientHistory { PatientId = userId };
                _context.PatientHistories.Add(patientHistory);
                await _context.SaveChangesAsync();
            }

            // Step 5: Save the image path ONLY in FundusImages table
            // كما طلبت.. يتم حفظ المسار فقط في جدول الـ FundusImages بدون بيانات الصورة كنص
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

            // Step 6: Save the AI results in DiagnosisResult table
            var diagnosisResult = new DiagnosisResult
            {
                FundusImageId = fundusImage.Id,
                Timestamp = DateTime.UtcNow,
                Status = aiResult.IsSuccess ? "Completed" : "AI Unavailable",
                IsSuccessful = aiResult.IsSuccess,
                ReportText = aiResult.IsSuccess ? "AI scan completed successfully." : "AI scan failed."
            };

            if (aiResult.IsSuccess && aiResult.Predictions.Count > 0)
            {
                foreach (var prediction in aiResult.Predictions)
                {
                    // Find the disease in the database by name (or code)
                    var disease = await _context.diseases
                        .FirstOrDefaultAsync(d => d.Name == prediction.DiseaseName
                                               || d.Code == prediction.DiseaseName);

                    if (disease != null)
                    {
                        // Save the prediction result
                        var resultDisease = new ResultDisease
                        {
                            ScanResultId = scanResult.Id,
                            DiseaseId = disease.Id,
                            ConfidencePercentage = prediction.Confidence
                        };

                        _context.resultDiseases.Add(resultDisease);
                    }
                    else
                    {
                        _logger.LogWarning(
                            "Disease '{DiseaseName}' returned by AI is not in the database. Skipping.",
                            prediction.DiseaseName);
                    }
                }

            _context.DiagnosisResults.Add(diagnosisResult);
            await _context.SaveChangesAsync();

            var topPredResult = aiResult.Predictions.OrderByDescending(p => p.Confidence).FirstOrDefault();

            return new ScanResponseDto
            {
                ScanId = fundusImage.Id,
                ImagePath = imagePath,
                Result = topPredResult?.DiseaseName ?? "Unknown",
                Confidence = topPredResult?.Confidence ?? 0,
                CreatedAt = fundusImage.UploadedAt,
                Status = diagnosisResult.Status,
                AllPredictions = aiResult.Predictions.Select(p => new PredictionDto
                {
                    DiseaseName = p.DiseaseName,
                    Confidence = p.Confidence
                }).ToList()
            };
        }

        // ─────────────────────────────────────────────────────
        // Get all scans for a specific user
        // ─────────────────────────────────────────────────────
        public async Task<List<ScanResponseDto>> GetUserScansAsync(string userId)
        {
            var images = await _context.FundusImages
                .Include(f => f.DiagnosisResult)
                .Where(f => f.PatientHistory.PatientId == userId)
                .OrderByDescending(f => f.UploadedAt)
                .AsNoTracking()
                .ToListAsync();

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
        private static ScanResponseDto MapToDto(FundusImage image)
        {
            var predictions = new List<PredictionDto>();
            if (image.DiagnosisResult != null)
            {
                if (image.DiagnosisResult.DRProbability > 0)
                    predictions.Add(new PredictionDto { DiseaseName = "Diabetic Retinopathy", Confidence = (decimal)image.DiagnosisResult.DRProbability });
                if (image.DiagnosisResult.GlaucomaProbability > 0)
                    predictions.Add(new PredictionDto { DiseaseName = "Glaucoma", Confidence = (decimal)image.DiagnosisResult.GlaucomaProbability });
                if (image.DiagnosisResult.AMDProbability > 0)
                    predictions.Add(new PredictionDto { DiseaseName = "AMD", Confidence = (decimal)image.DiagnosisResult.AMDProbability });
            }

            var topPred = predictions.OrderByDescending(p => p.Confidence).FirstOrDefault();

            return new ScanResponseDto
            {
                ScanId = image.Id,
                ImagePath = image.ImageUrl,
                Result = image.DiagnosisResult?.OverallSeverity ?? (topPred?.DiseaseName ?? "Pending"),
                Confidence = topPred?.Confidence ?? 0m,
                CreatedAt = image.UploadedAt,
                Status = image.DiagnosisResult?.Status ?? "Pending",
                AllPredictions = predictions
            };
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

                // ── Format 2: Array of predictions ──
                if (root.TryGetProperty("predictions", out var predictionsArray)
                    && predictionsArray.ValueKind == JsonValueKind.Array)
                {
                    foreach (var item in predictionsArray.EnumerateArray())
                    {
                        var name = item.TryGetProperty("disease", out var d) ? d.GetString()
                                 : item.TryGetProperty("name", out var n) ? n.GetString()
                                 : item.TryGetProperty("label", out var l) ? l.GetString()
                                 : "Unknown";

                        var conf = item.TryGetProperty("confidence", out var c) ? c.GetDecimal()
                                 : item.TryGetProperty("probability", out var p) ? p.GetDecimal() * 100
                                 : 0;

                        predictions.Add(new DiseasePrediction { DiseaseName = name ?? "Unknown", Confidence = Math.Round(conf, 2) });
                    }

                    _logger.LogInformation("Parsed {Count} predictions from AI.", predictions.Count);
                    return AiParsedResult.Ok(predictions);
                }

                // ── Format 1: Single prediction ──
                if (root.TryGetProperty("prediction", out var pred))
                {
                    var name = pred.GetString() ?? "Unknown";
                    var conf = root.TryGetProperty("confidence", out var c) ? c.GetDecimal() : 0;
                    if (conf > 0 && conf <= 1) conf *= 100; // convert 0-1 → percentage

                    predictions.Add(new DiseasePrediction { DiseaseName = name, Confidence = Math.Round(conf, 2) });
                    _logger.LogInformation("AI predicted: {Name} ({Conf}%)", name, conf);
                    return AiParsedResult.Ok(predictions);
                }

                // ── Format 3: class + probability ──
                if (root.TryGetProperty("class", out var cls))
                {
                    var name = cls.GetString() ?? "Unknown";
                    var conf = root.TryGetProperty("probability", out var p) ? p.GetDecimal() * 100
                             : root.TryGetProperty("confidence", out var c2) ? c2.GetDecimal()
                             : 0;

                    predictions.Add(new DiseasePrediction { DiseaseName = name, Confidence = Math.Round(conf, 2) });
                    _logger.LogInformation("AI predicted: {Name} ({Conf}%)", name, conf);
                    return AiParsedResult.Ok(predictions);
                }

                _logger.LogWarning("AI returned an unknown response format: {Json}", json);
                return AiParsedResult.Failed("AI returned an unknown response format.");
            }
            catch (JsonException ex)
            {
                _logger.LogError(ex, "Failed to parse AI JSON response.");
                return AiParsedResult.Failed("Failed to parse AI response.");
            }
        }
    }
}
