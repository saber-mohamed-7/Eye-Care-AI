using System;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

// مسارات مجلدات مشروع الفريق
using Eye_Care.api.DTOs.Requests;
using Eye_Care.api.DTOs.Response;
using Eye_Care.api.Servesis;

namespace Eye_Care.api.Controllers
{
    [ApiController]
    [Route("api/v1/admin")]
    [Authorize(Roles = "Admin")]
    public class AdminController : ControllerBase
    {
        private readonly IAdminService _adminService;

        public AdminController(IAdminService adminService)
        {
            _adminService = adminService;
        }

        [HttpGet("stats")]
        public async Task<IActionResult> GetStats()
        {
            try
            {
                var stats = await _adminService.GetAdminStatsAsync();

                // تغليف البيانات بشكل احترافي للفرونت إند
                return Ok(new { success = true, data = stats });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "An error occurred while retrieving admin statistics.", error = ex.Message });
            }
        }

        [HttpGet("diagnoses")]
        public async Task<IActionResult> GetDiagnoses([FromQuery] PaginationFilter filter)
        {
            try
            {
                var diagnoses = await _adminService.GetDiagnosesAsync(filter);
                return Ok(new { success = true, data = diagnoses });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "An error occurred while retrieving recent diagnoses.", error = ex.Message });
            }
        }

        [HttpGet("users")]
        public async Task<IActionResult> GetUsers([FromQuery] PaginationFilter filter)
        {
            try
            {
                var users = await _adminService.GetUsersAsync(filter);
                return Ok(new { success = true, data = users });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "An error occurred while retrieving users.", error = ex.Message });
            }
        }
    }
}