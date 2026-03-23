using Eye_Care.api.DTOs.Requests;
using Eye_Care.api.DTOs.Response;
using Eye_Care.api.DTOs.Responses;
using Eye_Care.api.Models;
using Mapster;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace Eye_Care.api.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/Identity/[controller]")]

    public class ProfileController : ControllerBase
    {

        private readonly UserManager<ApplicationUser> _userManager;

        public ProfileController(UserManager<ApplicationUser> userManager)
        {
            _userManager = userManager;
        }


        [HttpGet("profile")]
        public async Task<IActionResult> GetInfo()
        {
            var user = await _userManager.GetUserAsync(User);

            if (user is null)
                return NotFound();

            
            //  mapping with Mapster
            var userVM = user.Adapt<ApplicationUserResponse>();

            return Ok(userVM);
        }

        
        [HttpPut("UpdateProfile")]
        [Consumes("multipart/form-data")]
        public async Task<IActionResult> UpdateProfile([FromForm] UpdateProfileRequest request)
        {
            var user = await _userManager.GetUserAsync(User);

            if (user == null)
                return NotFound();

            user.FirstName = request.FirstName;
            user.LastName = request.LastName;
            user.PhoneNumber = request.PhoneNumber;
            user.Address = request.Address;
            
            if (request.ProfilImage != null)
            {
                
                var fileName = Guid.NewGuid().ToString() +
                               Path.GetExtension(request.ProfilImage.FileName);
                // Save the file to wwwroot/images
                var path = Path.Combine(Directory.GetCurrentDirectory(),
                                        "wwwroot/images",
                                        fileName);
                // Ensure the directory exists
                using (var stream = new FileStream(path, FileMode.Create))
                {
                    await request.ProfilImage.CopyToAsync(stream);
                }

                user.ProfilImage = fileName;
            }
            

            await _userManager.UpdateAsync(user);

            return Ok(new
            {
                message = "Profile Updated"
            });
        }

        [HttpPut("UpdatePassword")]
        public async Task<IActionResult> UpdatePassword(UpdatePasswordRequest updatePasswordRequest)
        {
            var user = await _userManager.GetUserAsync(User);

            if (user is null)
                return NotFound();

            if (updatePasswordRequest.CurrentPassword is null || updatePasswordRequest.NewPassword is null)
            {
                return BadRequest(new ErrorModelResponse
                {
                    Code = "Matching Current Password & New Password",
                    Message = "Must have a CurrentPassword & NewPassword value"
                });
            }

            var result = await _userManager.ChangePasswordAsync(user, updatePasswordRequest.CurrentPassword, updatePasswordRequest.NewPassword);

            if (!result.Succeeded)
                return BadRequest(result.Errors);

            return Ok(new
            {
                msg = "Update Profile"
            });
        }
    }
}
