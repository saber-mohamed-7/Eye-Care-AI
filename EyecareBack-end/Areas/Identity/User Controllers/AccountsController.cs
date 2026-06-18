// Newtonsoft.Json.Linq;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Eye_Care.api.DTOs.Response;
using Eye_Care.api.DTOs.Requests;
using Eye_Care.api.Models;
using Eye_Care.api.Repositories;
using Eye_Care.api.Repositories.IRepositories;
using Eye_Care.api.Requests;
using Eye_Care.api.Servesis;
using Eye_Care.api.Utility;
using Mapster;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.UI.Services;
using Microsoft.AspNetCore.Identity.UI.V4.Pages.Internal;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using Microsoft.Extensions.WebEncoders;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.AspNetCore.Authorization;

namespace Eye_Care.api.Areas.Identity.Controllers
{
    [Route("api/[area]/[controller]")]
    [Area("Identity")]
    [ApiController]
    public class AccountsController : ControllerBase
    {
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly SignInManager<ApplicationUser> _signInManager;
        private readonly IEmailSender _emailSender;
        private readonly IUserOTPRepository _userOTPRepository;
        private readonly ITokenServises _tokenService;
        private readonly IWebHostEnvironment _webHostEnvironment;

        public AccountsController(UserManager<ApplicationUser> userManager, SignInManager<ApplicationUser> signInManager, IEmailSender emailSender, IUserOTPRepository userOTPRepository, ITokenServises tokenServises, IWebHostEnvironment webHostEnvironment)
        {
            _userManager = userManager;
            _signInManager = signInManager;
            _emailSender = emailSender;
            _userOTPRepository = userOTPRepository;
            _tokenService = tokenServises;
            _webHostEnvironment = webHostEnvironment;
        }

        [HttpPost("Register")]
        public async Task<IActionResult> Register(RegisterRequest registerRequest)
        {
            ApplicationUser applicationUser = registerRequest.Adapt<ApplicationUser>();

            // Handle default/nullable values for gender and BirthDate (crucial for doctor registration and empty patient DOB)
            if (string.IsNullOrEmpty(applicationUser.gender))
            {
                applicationUser.gender = "Male";
            }
            if (applicationUser.BirthDate == default)
            {
                applicationUser.BirthDate = new DateTime(2000, 1, 1);
            }

            // Auto-confirm email so that users can log in immediately even if SMTP server has configuration issues
            applicationUser.EmailConfirmed = true;

            // Dynamically assign role and map it to user profile
            string assignedRole = SD.Patient;
            if (string.Equals(registerRequest.Role, "doctor", StringComparison.OrdinalIgnoreCase))
            {
                assignedRole = SD.Doctor;
                applicationUser.Role = Models.Enums.UserRole.Doctor;
            }
            else
            {
                applicationUser.Role = Models.Enums.UserRole.Patient;
            }

            var result = await _userManager.CreateAsync(applicationUser, registerRequest.Password);

            if (result.Succeeded)
            {
                try
                {
                    // Send Email
                    var token = await _userManager.GenerateEmailConfirmationTokenAsync(applicationUser);
                    var encodedToken = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(token));
                    Console.WriteLine(encodedToken);
                    var link = Url.Action(nameof(ConfirmEmail), "Accounts", new { area = "Identity", token = encodedToken, userId = applicationUser.Id }, Request.Scheme);

                    var templatePath = Path.Combine(
                               Directory.GetCurrentDirectory(),
                                     "EmailSenderTemplet",
                                 "ConfirmEmail.html"
                            );

                    var emailBody = await System.IO.File.ReadAllTextAsync(templatePath);

                    emailBody = emailBody.Replace("{{UserName}}", applicationUser.UserName);
                    emailBody = emailBody.Replace("{{Link}}", link);

                    await _emailSender.SendEmailAsync(registerRequest.Email, "Confirm Your Account", emailBody);
                }
                catch (Exception ex)
                {
                    // Log the error, but do not crash/block the user's registration
                    Console.WriteLine($"[Email Sender Error] Failed to send registration email: {ex.Message}");
                }

                await _userManager.AddToRoleAsync(applicationUser, assignedRole);

                return Created();
            }

            // Map Identity errors to clean error response
            var errors = result.Errors.Select(e => e.Description).ToList();

            return BadRequest(new
            {
                success = false,
                message = "Registration failed.",
                errors = errors
            });
        }


        [HttpGet("ConfirmEmail")]
        public async Task<IActionResult> ConfirmEmail(string userId, string token)
        {
            var user = await _userManager.FindByIdAsync(userId);

            if (user is not null)
            {
                var decodedToken = Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(token));
                var result = await _userManager.ConfirmEmailAsync(user, decodedToken);

                if (result.Succeeded)
                    return Ok("Email Confirmition Successfully");

                return BadRequest(result.Errors);
            }

            return NotFound();
        }

        [HttpPost("Login")]
        public async Task<IActionResult> Login(LoginRequest loginRequest)
        {
            var user = await _userManager.FindByEmailAsync(loginRequest.EmailORUserName) ?? await _userManager.FindByNameAsync(loginRequest.EmailORUserName);

            if (user is not null)
            {

                var result = await _signInManager.PasswordSignInAsync(user.UserName, loginRequest.Password, loginRequest.RememberMe, lockoutOnFailure: true);



                if (result.IsLockedOut)
                {
                    return BadRequest("Too Many Attempts");
                }

                if (result.Succeeded)
                {
                    if (!user.EmailConfirmed)
                    {
                        return BadRequest("Confirm Your Account!");
                    }

                    if (!user.LockoutEnabled)
                    {
                        return BadRequest($"You have a block till {user.LockoutEnd}");
                    }
                    // Get User Roles

                    var userRoles = await _userManager.GetRolesAsync(user);

                    var claims = new List<Claim>
                     {
                     new Claim(ClaimTypes.NameIdentifier, user.Id),
                      new Claim(ClaimTypes.Email, user.Email),
                        new Claim(ClaimTypes.Name, user.UserName)
                     };

                    foreach (var role in userRoles)
                    {
                        claims.Add(new Claim(ClaimTypes.Role, role));
                    }
                    // Generate Access Token مهم
                    var accesstoken = _tokenService.generaeteaccessToken(claims);
                    // Generate Refresh Token مهم

                    var refreshtoken = _tokenService.generaterefreshToken();
                    // Save Refresh Token In Database
                    user.refreshToken = refreshtoken;
                    user.refreshTokenExpiryTime = DateTime.UtcNow.AddDays(7);
                    await _userManager.UpdateAsync(user);
                    // Return Token
                    return Ok(new
                    {
                        Token = accesstoken,
                        RefreshToken = refreshtoken,
                        ValidTo = "5 Minutes",
                        RefreshTokenExpiration = "7 day"

                    });

                }
            }

            return BadRequest("Invalid User Name Or Password");
        }

        [HttpPost("Logout")]
        public async Task<IActionResult> Logout()
        {
            await _signInManager.SignOutAsync();
            return Ok("Logout Successfully");
        }

        [HttpPost("ResendEmailConfirmation")]
        public async Task<IActionResult> ResendEmailConfirmation(ResendEmailConfirmationRequest resendEmailConfirmationRequest)
        {
            var user = await _userManager.FindByEmailAsync(resendEmailConfirmationRequest.EmailORUserName) ?? await _userManager.FindByNameAsync(resendEmailConfirmationRequest.EmailORUserName);

            if (user is not null)
            {
                var token = await _userManager.GenerateEmailConfirmationTokenAsync(user);
                var link = Url.Action(nameof(ConfirmEmail), "Account", new { area = "Identity", token = token, userId = user.Id }, Request.Scheme);
                await _emailSender.SendEmailAsync(user.Email!, "Confirm Your Account", $"<h1>Confirm Your Account By Clicking <a href='{link}'>Here</a></h1>");

                return Ok("Confirm Your Account Again!");
            }

            return NotFound();
        }


        [HttpPost("ForgetPassword")]
        public async Task<IActionResult> ForgetPassword(ForgetPasswordRequest forgetPasswordRequest)
        {
            var user = await _userManager.FindByNameAsync(forgetPasswordRequest.EmailORUserName) ?? await _userManager.FindByEmailAsync(forgetPasswordRequest.EmailORUserName);

            if (user is null)
            {
                return NotFound(new ErrorModelResponse
                {
                    Code = "Invalid Cred.",
                    Message = "Invalid User Name / Email OR Password"
                });
            }

            var userOTPs = await _userOTPRepository.GetAsync(e => e.ApplicationUserId == user.Id);

            var totalOTPs = userOTPs.Count(e => (DateTime.UtcNow - e.Date).TotalHours < 24);

            if (totalOTPs > 3)
            {
                return BadRequest(new ErrorModelResponse
                {
                    Code = "Too many attemps",
                    Message = "Too many attemps, try again later"
                });
            }

            var otp = new Random().Next(1000, 9999).ToString(); // 1000 - 9999

            await _userOTPRepository.CreateAsync(new()
            {
                Id = Guid.NewGuid().ToString(),
                ApplicationUserId = user.Id,
                Date = DateTime.UtcNow,
                Status = true,
                OTP = otp,
                ExpirationDate = DateTime.UtcNow.AddDays(1),
            });
            await _userOTPRepository.CommitAsync();

            var templatePath = Path.Combine(
                        _webHostEnvironment.ContentRootPath,
                      "EmailSenderTemplet",
                     "OTPVerificationEmail.html"
                     );

            var emailBody = await System.IO.File.ReadAllTextAsync(templatePath);

            
            emailBody = emailBody.Replace("{{UserName}}",user.UserName);
            emailBody = emailBody.Replace("{{OtpCode}}",otp);

            await _emailSender.SendEmailAsync(user.Email!, "Eye_Ceare -  Verification OTP"
                , emailBody);

            return CreatedAtAction("ValidateOTP", new { userId = user.Id });
        }

      

        [HttpPost("ValidateOTP")]
        public async Task<IActionResult> ValidateOTP(ValidateOTPRequest validateOTPRequest)
        {
            var result = await _userOTPRepository.GetOneAsync(e => e.ApplicationUserId == validateOTPRequest.ApplicationUserId && e.OTP == validateOTPRequest.OTP && e.Status);

            if (result is null)
            {
               // return CreatedAtAction("ValidateOTP", new { userId = validateOTPRequest.ApplicationUserId });
               return BadRequest();
            }

            return CreatedAtAction("ValidateOTP", new { userId = validateOTPRequest.ApplicationUserId });
        }

       [HttpPost("ResetPassword")]
public async Task<IActionResult> ChangePassword(NewPasswordRequest newPasswordRequest)
{
    // 1. الحارس الشخصي: نتأكد إن الـ OTP اللي اليوزر بعته هو اللي في الداتا بيز
    var otpResult = await _userOTPRepository.GetOneAsync(e => 
        e.ApplicationUserId == newPasswordRequest.ApplicationUserId && 
        e.OTP == newPasswordRequest.OTP && 
        e.Status == true);

    // لو الـ OTP غلط أو مش موجود
    if (otpResult == null)
    {
        return BadRequest(new { Message = "الرمز المدخل غير صحيح أو انتهت صلاحيته" });
    }

    // 2. لو الرمز صح، نبدأ إجراءات تغيير الباسورد
    var user = await _userManager.FindByIdAsync(newPasswordRequest.ApplicationUserId);
    if (user is null)
    {
        return NotFound(new ErrorModelResponse {
            Code = "Invalid User",
            Message = "المستخدم غير موجود"
        });
    }

    // توليد التوكن وتغيير الباسورد
    var token = await _userManager.GeneratePasswordResetTokenAsync(user);
    var result = await _userManager.ResetPasswordAsync(user, token, newPasswordRequest.Password);

    if (!result.Succeeded)
    {
        return BadRequest(result.Errors);
    }

    // 3. حركة المحترفين: عطل الـ OTP ده عشان ميتستخدمش تاني
    otpResult.Status = false;
    _userOTPRepository.Edit(otpResult);
            await _userOTPRepository.CommitAsync();

    return Ok(new { Message = "تم تغيير كلمة المرور بنجاح" });
}


        //[HttpPost("NewPassword")]
        //public async Task<IActionResult> ResetPassword(ResetPasswordRequest resetPasswordRequest)
        //{

        //    var userOTP = (await _userOTPRepository.GetAsync(e => e.ApplicationUserId == resetPasswordRequest.UserId)).OrderBy(e => e.Id).LastOrDefault();

        //    if (userOTP is not null)
        //    {
        //        if (DateTime.UtcNow < userOTP.ExpirationDate && !userOTP.Status && userOTP.OTP == resetPasswordRequest.OTP)
        //        {
        //            return CreatedAtAction(nameof(ChangePassword), "Accounts", new { area = "Identity", userId = userOTP.ApplicationUserId! }, string.Empty);
        //        }
        //    }

        //    return BadRequest("Invalid Code");
        //}


        [HttpPost("refresh")]
        public async Task<IActionResult> Refresh(TokenRequest tokenRequest)
        {

            string accessToken = tokenRequest.ExpiredToken;
            string refreshToken = tokenRequest.RefreshToken;

            var principal = _tokenService.getPrincipalFromExpiredToken(accessToken);
            var username = principal.Identity!.Name;

            if (username == null) return BadRequest("Invalid User");

            var user = await _userManager.FindByNameAsync(username);

            if (user is not null || user.refreshToken != refreshToken || user.refreshTokenExpiryTime <= DateTime.Now)
            {


                return BadRequest(new ErrorModelResponse()
                {
                    Code = "invalid claint request",
                    Message = "Invalid Refresh Token"

                });

            }

            var newAccessToken = _tokenService.generaeteaccessToken(principal.Claims);
            var newRefreshToken = _tokenService.generaterefreshToken();

            user.refreshToken = newRefreshToken;
            await _userManager.UpdateAsync(user);

           
            return Ok(
                new
                {
                    Token = newAccessToken,
                    RefreshToken = newRefreshToken,
                    ValidTo = "1 day",
                    RefreshTokenExpiration = "7 day"
                }
            );



        }


        [HttpDelete("DeleteAccount")]
        [Microsoft.AspNetCore.Authorization.Authorize(Roles = SD.Patient)]
        public async Task<IActionResult> DeleteAccount()
        {
            // Get the currently logged-in user
            var user = await _userManager.GetUserAsync(User);

            if (user is null)
                return NotFound(new { success = false, message = "User not found." });

            // Delete profile image if it exists
            if (!string.IsNullOrEmpty(user.ProfilImage))
            {
                var imagePath = Path.Combine(
                    Directory.GetCurrentDirectory(),
                    "wwwroot/images",
                    user.ProfilImage);

                if (System.IO.File.Exists(imagePath))
                    System.IO.File.Delete(imagePath);
            }

            // Remove user from the SD.Patient role (matching the Register logic)
            var roles = await _userManager.GetRolesAsync(user);
            if (roles.Contains(SD.Patient))
            {
                await _userManager.RemoveFromRoleAsync(user, SD.Patient);
            }

            // Sign the user out first
            await _signInManager.SignOutAsync();

            // Delete the user account
            var result = await _userManager.DeleteAsync(user);

            if (!result.Succeeded)
            {
                var errors = result.Errors.Select(e => e.Description).ToList();
                return BadRequest(new
                {
                    success = false,
                    message = "Failed to delete account.",
                    errors = errors
                });
            }

            return Ok(new { success = true, message = "Account deleted successfully." });
        }

        [HttpGet("GetProfile")]
        [Authorize] // لازم يكون مسجل دخول
        public async Task<IActionResult> GetProfile()
        {
            // بجيب الـ ID بتاع اليوزر من الـ Token اللي مبعوت في الـ Header
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

            var user = await _userManager.FindByIdAsync(userId);

            if (user == null) return NotFound();

            // برجع البيانات اللي محتاجها للبروفايل
            return Ok(new
            {
               username= user.UserName,
              email=  user.Email,
              fname=  user.FirstName,
               lname= user.LastName,
              phone=  user.PhoneNumber,
              dob=  user.BirthDate,
              gender=  user.gender,
              profileImage = user.ProfilImage,
              address = user.Address
                // وأي داتا تانية عندك في جدول الـ Users
            });
        }


        [HttpPost("UploadImage")]
        [Authorize] // مهم جداً عشان نعرف مين اليوزر
        public async Task<IActionResult> UploadImage([FromForm] ImageUploadRequest model)
        {
            // 1. الحصول على اليوزر الحالي من الـ Token
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var user = await _userManager.FindByIdAsync(userId);

            if (user == null) return Unauthorized();

            // 2. التأكد من وجود ملف
            if (model.file == null || model.file.Length == 0)
                return BadRequest("No file uploaded.");

            // 3. مسار الحفظ في wwwroot/images
            var imagesFolder = Path.Combine(_webHostEnvironment.WebRootPath, "images");
            if (!Directory.Exists(imagesFolder)) Directory.CreateDirectory(imagesFolder);

            var fileName = Guid.NewGuid().ToString() + Path.GetExtension(model.file.FileName);
            var filePath = Path.Combine(imagesFolder, fileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await model.file.CopyToAsync(stream);
            }

            // 4. مسح الصورة القديمة من الـ wwwroot (اختياري لتوفير مساحة)
            if (!string.IsNullOrEmpty(user.ProfilImage))
            {
                var oldImagePath = Path.Combine(imagesFolder, user.ProfilImage);
                if (System.IO.File.Exists(oldImagePath)) System.IO.File.Delete(oldImagePath);
            }

            // 5. التحديث في قاعدة البيانات
            user.ProfilImage = fileName; // تأكد إن اسم الحقل في الـ Model هو ProfilImage
            var result = await _userManager.UpdateAsync(user);

            if (result.Succeeded)
            {
                return Ok(new { profileImage = fileName });
            }

            return BadRequest("Failed to update user profile image.");
        }
    }
}
