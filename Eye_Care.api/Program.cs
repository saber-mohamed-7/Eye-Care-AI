using System.Text;
using System.Threading.Tasks; // تمت إضافتها لدعم الـ async Task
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
        // 🌟 التعديل الأول: تحويل void إلى async Task لكي يدعم الأوامر غير المتزامنة (await)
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

            // 🌟 السطر الذي تمت إضافته لتعريف خدمة الداشبورد الخاصة بك
            builder.Services.AddScoped<IAdminService, AdminService>();

            // ── Scan feature services ──
            builder.Services.AddScoped<IScanRepository, ScanRepository>();
            builder.Services.AddScoped<ScanService>();
            builder.Services.AddHttpClient<ScanService>();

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
            // 🌟 التعديل الثاني: Seeding Roles (تغذية الأدوار في الداتابيز أوتوماتيكياً)
            // ==========================================
            using (var scope = app.Services.CreateScope())
            {
                var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();

                // أسماء الأدوار التي نحتاجها في النظام
                var roles = new[] { "Admin", "Doctor", "PATIENT" };

                foreach (var role in roles)
                {
                    // لو الدور مش موجود، قم بإنشائه
                    if (!await roleManager.RoleExistsAsync(role))
                    {
                        await roleManager.CreateAsync(new IdentityRole(role));
                    }
                }
            }

            app.Run();
        }
    }
}