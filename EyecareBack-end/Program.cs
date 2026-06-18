using System.Text;
using System.Threading.Tasks;
using Eye_Care.api.Data;
using Eye_Care.api.Models;
using Eye_Care.api.Repositories;
using Eye_Care.api.Repositories.IRepositories;
using Eye_Care.api.Repositories.Scan;
using Eye_Care.api.Services;
using Eye_Care.api.Servesis;
using Eye_Care.api.Utility;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.UI.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Scalar.AspNetCore;

namespace Eye_Care.api
{
    public class Program
    {
        public static async Task Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);

            // Configure CORS to allow requests from any origin, method, and header
            builder.Services.AddCors(options =>
            {
                options.AddPolicy("AllowAll",
                    policy =>
                    {
                        //allow any origin like angular, react, vue, etc
                        policy.AllowAnyOrigin()
                              .AllowAnyMethod()//allow any HTTP method like GET, POST, PUT
                              .AllowAnyHeader();//for jwt token in header
                    });
            });

            // Add services to the container.
            builder.Services.AddControllers();

            // Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
            builder.Services.AddOpenApi();

            // Database Context
            builder.Services.AddDbContext<ApplicationDbContext>(options =>
                options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection"))
            );

            // For Identity
            builder.Services.AddIdentity<ApplicationUser, IdentityRole>(options =>
            {
                options.Password.RequireNonAlphanumeric = false;
                //options.SignIn.RequireConfirmedEmail = true;
            })
            .AddEntityFrameworkStores<ApplicationDbContext>()
            .AddDefaultTokenProviders();

            // For Email Settings
            builder.Services.Configure<EmailSettings>(builder.Configuration.GetSection("EmailSettings"));

            // For JWT Authentication
            builder.Services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
            }).AddJwtBearer(config => {
                config.RequireHttpsMetadata = false;
                config.SaveToken = true;
                config.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    ClockSkew = TimeSpan.Zero,
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidIssuer = "https://localhost:7077;http://localhost:5168",
                    ValidAudience = "https://localhost:7077;http://localhost:5168;http://localhost:5000;http://localhost:4200",
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes("g4SSlDMc97PI19UVTGUDfwNHEFnP8H2f")),
                    ValidateLifetime = true
                };
            });

            // ==========================================
            // Dependency Injection for application services
            // ==========================================
            builder.Services.AddScoped<IEmailSender, EmailSender>();
            builder.Services.AddScoped<IUserOTPRepository, UserOTPRepository>();
            builder.Services.AddScoped<ITokenServises, TokenServises>();
            builder.Services.AddHttpClient();

            // السطر الذي تمت إضافته لتعريف خدمة الداشبورد الخاصة بك
            builder.Services.AddScoped<IAdminService, AdminService>();

            // ── Scan feature services ──
            builder.Services.AddScoped<IScanRepository, ScanRepository>();
            builder.Services.AddScoped<ScanService>();
            builder.Services.AddHttpClient<ScanService>(client =>
            {
                // زيادة وقت الانتظار لـ 4 دقائق (240 ثانية) عشان الموديلات التقيلة تلحق تخلص
                client.Timeout = TimeSpan.FromMinutes(10);
            });

            // ── Simple AI Integration Service ──
            builder.Services.AddScoped<SimpleScanService>();
            builder.Services.AddHttpClient<SimpleScanService>();
            //chat
            // ── استبدل سطر builder.Services.AddHttpClient(); القديم بهذا الكود المطور ──
            builder.Services.AddHttpClient("GeminiClient", client =>
            {
                // إضافة الـ Headers اللي جوجل بتشترطها عشان ما تديكش 429
                client.DefaultRequestHeaders.Add("Accept", "application/json");
                client.DefaultRequestHeaders.Add("User-Agent", "EyeCare-AI-Assistant/2.0");
                client.Timeout = TimeSpan.FromMinutes(3); // وقت كافي جداً لتحليل الـ PDF
            });
            builder.Services.Configure<Microsoft.AspNetCore.Http.Features.FormOptions>(options => {
                options.MultipartBodyLengthLimit = long.MaxValue;
            });


            var app = builder.Build();

            // Configure the HTTP request pipeline.
            if (app.Environment.IsDevelopment())
            {
                app.MapOpenApi();
                app.MapScalarApiReference(); // فريقك يستخدم Scalar بدلاً من Swagger لعرض الـ APIs
            }

            app.UseHttpsRedirection();

            //apply the CORS policy
            app.UseCors("AllowAll");
            app.UseRouting();
            app.UseAuthentication();
            app.UseAuthorization();

            app.UseStaticFiles();
            app.MapControllers();

            // ==========================================
            // 🌟 التعديل الشامل: Seeding Roles & Default Admin
            // ==========================================
            using (var scope = app.Services.CreateScope())
            {
                var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
                var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
                var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

                // Fix missing AuthorId column resulting from migrations sync issues
                //try
                //{
                //    dbContext.Database.ExecuteSqlRaw("ALTER TABLE Articles ADD AuthorId nvarchar(450) NULL;");
                //}
                //catch
                //{
                //    // Ignore if column already exists
                //}

                // 1. إنشاء الأدوار الأساسية
                var roles = new[] { "Admin", "Doctor", "PATIENT" };
                foreach (var role in roles)
                {
                    if (!await roleManager.RoleExistsAsync(role))
                    {
                        await roleManager.CreateAsync(new IdentityRole(role));
                    }
                }

                // 2. إنشاء المدير الافتراضي (Super Admin)
                string adminEmail = "admin@eyecare.com";
                string adminPassword = "SuperPassword123!";

                // التأكد من عدم وجود المدير مسبقاً
                var adminUser = await userManager.FindByEmailAsync(adminEmail);
                if (adminUser == null)
                {
                    var newAdmin = new ApplicationUser
                    {
                        UserName = adminEmail,
                        Email = adminEmail,
                        FirstName = "Super",
                        LastName = "Admin",
                        Role = Eye_Care.api.Models.Enums.UserRole.Admin, // لاحظ الفاصلة هنا
                        EmailConfirmed = true, // 🌟 السطر ده اللي هيحل المشكلة جذرياً ويخلي الحساب مؤكد فوراً
                        gender = "Male"
                    };

                    // إنشاء المستخدم وتشفير الباسورد
                    var result = await userManager.CreateAsync(newAdmin, adminPassword);
                    if (result.Succeeded)
                    {
                        // ربط المستخدم بدور "Admin" في جداول الصلاحيات
                        await userManager.AddToRoleAsync(newAdmin, "Admin");
                    }
                }
            }

            app.Run();
        }
    }
}