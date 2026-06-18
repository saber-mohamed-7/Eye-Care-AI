using System.Security.Claims;
using Eye_Care.api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Eye_Care.api.Controllers
{
    // This controller handles all scan-related endpoints:

    [Route("api/[controller]")]
    [ApiController]
    [Authorize]  // User must be logged in to use these endpoints
    public class ScanController : ControllerBase
    {
        private readonly ScanService _scanService;

        // Constructor — ASP.NET injects the ScanService automatically
        public ScanController(ScanService scanService)
        {
            _scanService = scanService;
        }

        // ─────────────────────────────────────────────────
        // POST /api/scan/upload
        // Accepts an image file, processes it, returns the AI result
        // ─────────────────────────────────────────────────
        [HttpPost("upload")]
        [Consumes("multipart/form-data")]
        public async Task<IActionResult> Upload(IFormFile file)
        {
            // 1. Check if a file was provided
            if (file == null || file.Length == 0)
                return BadRequest(new { success = false, message = "Please upload an image file." });

            // 2. Get the logged-in user's ID from the JWT token
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized(new { success = false, message = "User not authenticated." });

            try
            {
                // 3. Call the service to process the scan
                var result = await _scanService.ProcessScanAsync(file, userId);

                // 4. Return the result
                return Ok(new
                {
                    success = true,
                    message = "Scan processed successfully.",
                    data = result
                });
            }
            catch (Exception ex)
            {
                // Return error (invalid file type, file too big, etc.)
                return BadRequest(new { success = false, message = ex.Message });
            }
        }

        // ─────────────────────────────────────────────────
        // GET /api/scan/history
        // Returns all past scans for the logged-in user
        // ─────────────────────────────────────────────────
        [HttpGet("history")]
        public async Task<IActionResult> GetHistory()
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized(new { success = false, message = "User not authenticated." });

            var scans = await _scanService.GetUserScansAsync(userId);

            return Ok(new
            {
                success = true,
                count = scans.Count,
                data = scans
            });
        }

        // ─────────────────────────────────────────────────
        // GET /api/scan/{id}
        // Returns a specific scan result by its ID
        // ─────────────────────────────────────────────────
        [HttpGet("{id:guid}")]
        public async Task<IActionResult> GetById(Guid id)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized(new { success = false, message = "User not authenticated." });

            var scan = await _scanService.GetScanByIdAsync(id, userId);

            if (scan == null)
                return NotFound(new { success = false, message = "Scan not found." });

            return Ok(new
            {
                success = true,
                data = scan
            });
        }

        // ─────────────────────────────────────────────────
        // DELETE /api/scan/{id}
        // Deletes a scan and its image file
        // ─────────────────────────────────────────────────
        [HttpDelete("{id:guid}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized(new { success = false, message = "User not authenticated." });

            var deleted = await _scanService.DeleteScanAsync(id, userId);

            if (!deleted)
                return NotFound(new { success = false, message = "Scan not found." });

            return Ok(new { success = true, message = "Scan deleted successfully." });
        }
        // ─────────────────────────────────────────────────
        // POST /api/scan/generate-report
        // Generates an Arabic medical report using Gemini AI
        // ─────────────────────────────────────────────────
        [HttpPost("generate-report")]
        public async Task<IActionResult> GenerateReport([FromBody] Eye_Care.api.DTOs.Scan.AiReportRequestDto request, [FromServices] GeminiReportService geminiService)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized(new { success = false, message = "User not authenticated." });

            var arabicReport = await geminiService.GenerateArabicReportAsync(request.Prediction, request.Confidence, request.Notes);

            return Ok(new
            {
                success = true,
                data = arabicReport
            });
        }
    }
}
