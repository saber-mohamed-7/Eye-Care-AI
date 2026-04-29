using Microsoft.AspNetCore.Mvc;
using Eye_Care.api.Services;

namespace Eye_Care.api.Controllers
{
    [ApiController]
    // باستخدام route مختلف عشان ما يحصلش تعارض مع ملف ScanController.cs القديم اللي عندك
    [Route("api/simple-scan")] 
    public class SimpleScanController : ControllerBase
    {
        private readonly SimpleScanService _scanService;

        public SimpleScanController(SimpleScanService scanService)
        {
            _scanService = scanService;
        }

        [HttpPost]
        public async Task<IActionResult> ScanImage(IFormFile file)
        {
            if (file == null || file.Length == 0)
            {
                return BadRequest(new { message = "Please upload a valid image file." });
            }

            try
            {
                // Send the image to the python service and grab the result
                var aiResult = await _scanService.AnalyzeImageAsync(file);
                
                // Return result directly to the frontend
                return Ok(aiResult);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Error communicating with AI API.", error = ex.Message });
            }
        }
    }
}
