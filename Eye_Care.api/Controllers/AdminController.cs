using System;
using System.Security.Claims;
using System.Threading.Tasks;
using Eye_Care.api.DTOs.Requests;
using Eye_Care.api.DTOs.Response;
using Eye_Care.api.Servesis;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Eye_Care.api.Controllers
{
    [ApiController]
    [Route("api/v1/admin")]
    [Authorize(Roles = "Admin")] // حماية كاملة للمسارات
    public class AdminController : ControllerBase
    {
        private readonly IAdminService _adminService;

        public AdminController(IAdminService adminService)
        {
            _adminService = adminService;
        }

        // ==========================================
        // 1. الإحصائيات (Dashboard)
        // ==========================================

        [HttpGet("stats")]
        public async Task<IActionResult> GetDashboardStats()
        {
            try
            {
                var stats = await _adminService.GetAdminStatsAsync();
                return Ok(new { success = true, data = stats });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "حدث خطأ أثناء جلب الإحصائيات.", error = ex.Message });
            }
        }

        // ==========================================
        // 2. إدارة المستخدمين (User Management)
        // ==========================================

        [HttpPost("users")]
        public async Task<IActionResult> CreateUser([FromBody] AdminUserCreateDto dto)
        {
            try
            {
                var result = await _adminService.CreateUserAsync(dto);
                if (!result) return BadRequest(new { success = false, message = "فشل إنشاء المستخدم، تأكد من صحة البيانات أو أن الإيميل غير مكرر." });

                return Ok(new { success = true, message = "تم إنشاء المستخدم بنجاح." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "حدث خطأ أثناء الإنشاء.", error = ex.Message });
            }
        }

        [HttpGet("users")]
        public async Task<IActionResult> GetAllUsers()
        {
            try
            {
                // بننادي السيرفس (المطبخ) يجهز الداتا
                var users = await _adminService.GetAllUsersAsync();
                return Ok(new { success = true, data = users });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "حدث خطأ أثناء جلب المستخدمين.", error = ex.Message });
            }
        }

        [HttpGet("all-scans")]
        public async Task<IActionResult> GetAllScans()
        {
            try
            {
                // 💡 بننادي السيرفيس.. هي اللي عندها صلاحية الوصول للداتابيز
                var scans = await _adminService.GetAllScansAsync();
                return Ok(new { success = true, data = scans });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "حدث خطأ أثناء جلب الفحوصات.", error = ex.Message });
            }
        }

        [HttpPut("users/{id}")]
        public async Task<IActionResult> UpdateUser(string id, [FromBody] AdminUserUpdateDto dto)
        {
            try
            {
                var result = await _adminService.UpdateUserAsync(id, dto);
                if (!result) return NotFound(new { success = false, message = "المستخدم غير موجود." });

                return Ok(new { success = true, message = "تم تحديث بيانات المستخدم بنجاح." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "حدث خطأ أثناء التحديث.", error = ex.Message });
            }
        }

        [HttpDelete("users/{id}")]
        public async Task<IActionResult> DeleteUser(string id)
        {
            try
            {
                var result = await _adminService.DeleteUserAsync(id);
                if (!result) return NotFound(new { success = false, message = "المستخدم غير موجود." });

                return Ok(new { success = true, message = "تم حذف المستخدم نهائياً." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "حدث خطأ أثناء الحذف.", error = ex.Message });
            }
        }

        [HttpPut("users/{id}/block")]
        public async Task<IActionResult> ToggleBlockUser(string id, [FromBody] bool isBlocked)
        {
            try
            {
                var result = await _adminService.ToggleUserBlockAsync(id, isBlocked);
                if (!result) return NotFound(new { success = false, message = "المستخدم غير موجود." });

                string statusMessage = isBlocked ? "تم حظر المستخدم." : "تم فك الحظر عن المستخدم.";
                return Ok(new { success = true, message = statusMessage });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "حدث خطأ أثناء تغيير حالة الحظر.", error = ex.Message });
            }
        }

        // ==========================================
        // 3. إدارة المحتوى (Articles CRUD)
        // ==========================================

        [HttpGet("articles")]
        public async Task<IActionResult> GetAllArticles()
        {
            try
            {
                var articles = await _adminService.GetAllArticlesAsync();
                return Ok(new { success = true, data = articles });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "حدث خطأ أثناء جلب المقالات." });
            }
        }

        [HttpPost("articles")]
        public async Task<IActionResult> CreateArticle([FromBody] ArticleDto dto)
        {
            try
            {
                // استخراج معرف الأدمن الحالي من التوكن (JWT)
                var adminId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

                var result = await _adminService.CreateArticleAsync(dto, adminId);
                return Ok(new { success = true, message = "تم نشر المقال بنجاح.", data = result });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "حدث خطأ أثناء نشر المقال." });
            }
        }

        [HttpPut("articles/{id}")]
        public async Task<IActionResult> UpdateArticle(int id, [FromBody] ArticleDto dto)
        {
            try
            {
                var result = await _adminService.UpdateArticleAsync(id, dto);
                if (!result) return NotFound(new { success = false, message = "المقال غير موجود." });

                return Ok(new { success = true, message = "تم تعديل المقال بنجاح." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "حدث خطأ أثناء التعديل." });
            }
        }

        [HttpDelete("articles/{id}")]
        public async Task<IActionResult> DeleteArticle(int id)
        {
            try
            {
                var result = await _adminService.DeleteArticleAsync(id);
                if (!result) return NotFound(new { success = false, message = "المقال غير موجود." });

                return Ok(new { success = true, message = "تم حذف المقال بنجاح." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "حدث خطأ أثناء الحذف." });
            }
        }

        // ==========================================
        // 4. إعدادات النظام (System Settings)
        // ==========================================

        [HttpPut("settings/maintenance")]
        public async Task<IActionResult> ToggleMaintenanceMode([FromBody] bool isEnabled)
        {
            try
            {
                await _adminService.ToggleSystemMaintenanceAsync(isEnabled);
                string statusMessage = isEnabled ? "تم تفعيل وضع الصيانة، الموقع مغلق الآن." : "تم إلغاء وضع الصيانة، الموقع يعمل.";
                return Ok(new { success = true, message = statusMessage });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "حدث خطأ أثناء تغيير الإعدادات." });
            }
        }
    }
}