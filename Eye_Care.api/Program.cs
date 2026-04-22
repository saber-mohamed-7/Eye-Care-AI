using System.Text;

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
using Scalar;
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

            builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection")
    ));
            // For Identity
     builder.Services.AddIdentity<ApplicationUser, IdentityRole>(
          options =>
               {
                  options.Password.RequireNonAlphanumeric = false;
                    //options.SignIn.RequireConfirmedEmail = true;
                    //options.SignIn.RequireConfirmedEmail = true;
                })
                .AddEntityFrameworkStores<ApplicationDbContext>()
                .AddDefaultTokenProviders();

            // For Email Settings
            // Bind the EmailSettings section from appsettings.json to the EmailSettings class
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

            // ── Auth & Identity services ──
            builder.Services.AddScoped<IEmailSender, EmailSender>();
            builder.Services.AddScoped<IUserOTPRepository, UserOTPRepository>();
            builder.Services.AddScoped<ITokenServises, TokenServises>();

            // ── Scan feature services ──
            builder.Services.AddScoped<IScanRepository, ScanRepository>();
            builder.Services.AddScoped<ScanService>();
            builder.Services.AddHttpClient<ScanService>();

          
            var app = builder.Build();


            using (var scope = app.Services.CreateScope())
            {
                var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();

                string[] roles = { "ADMIN", "PATIENT", "DOCTOR" };

                foreach (var role in roles)
                {
                    if (!await roleManager.RoleExistsAsync(role))
                    {
                        await roleManager.CreateAsync(new IdentityRole(role));
                    }
                }
            }

            // Configure the HTTP request pipeline.
            if (app.Environment.IsDevelopment())
            {
                app.MapOpenApi();
                app.MapScalarApiReference();
            }

            app.UseHttpsRedirection();
            //apply the CORS policy
            app.UseCors("AllowAll");
            app.UseRouting();
            app.UseAuthentication();
            app.UseAuthorization();
            app.UseStaticFiles();
            app.MapControllers();

            app.Run();
        }
    }
}
