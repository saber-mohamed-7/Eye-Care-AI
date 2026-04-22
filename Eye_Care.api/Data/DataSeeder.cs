// استدعاءات مسارات الفريق
using Eye_Care.api.Models;
using Eye_Care.api.Models.Enums;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Eye_Care.api.Data
{
    public static class DataSeeder
    {
        // تم تغيير IdentityRole<Guid> إلى IdentityRole ليتوافق مع نوع الـ string الافتراضي
        public static async Task SeedDataAsync(ApplicationDbContext context, UserManager<ApplicationUser> userManager, RoleManager<IdentityRole> roleManager)
        {
            // Seed roles
            if (!await roleManager.Roles.AnyAsync())
            {
                await roleManager.CreateAsync(new IdentityRole("Admin"));
                await roleManager.CreateAsync(new IdentityRole("Doctor"));
                await roleManager.CreateAsync(new IdentityRole("Patient"));
            }

            if (!context.Users.Any())
            {
                // Seed 1 Admin
                var admin = new ApplicationUser
                {
                    UserName = "admin@eyediag.com",
                    Email = "admin@eyediag.com",
                    // تم فصل الاسم إلى مقطعين
                    FirstName = "System",
                    LastName = "Admin",
                    Role = UserRole.Admin,
                    CreatedAt = DateTime.UtcNow
                };
                await userManager.CreateAsync(admin, "Password123!");
                await userManager.AddToRoleAsync(admin, "Admin");

                // Seed 2 Doctors
                var doctors = new List<ApplicationUser>();
                for (int i = 1; i <= 2; i++)
                {
                    var doctor = new ApplicationUser
                    {
                        UserName = $"doctor{i}@eyediag.com",
                        Email = $"doctor{i}@eyediag.com",
                        FirstName = "John",
                        LastName = $"Doe {i}",
                        Role = UserRole.Doctor,
                        CreatedAt = DateTime.UtcNow
                    };
                    await userManager.CreateAsync(doctor, "Password123!");
                    await userManager.AddToRoleAsync(doctor, "Doctor");
                    doctors.Add(doctor);
                }

                // Seed 5 Patients
                var patients = new List<ApplicationUser>();
                for (int i = 1; i <= 5; i++)
                {
                    var patient = new ApplicationUser
                    {
                        UserName = $"patient{i}@eyediag.com",
                        Email = $"patient{i}@eyediag.com",
                        FirstName = "Patient",
                        LastName = $"Name {i}",
                        Role = UserRole.Patient,
                        CreatedAt = DateTime.UtcNow
                    };
                    await userManager.CreateAsync(patient, "Password123!");
                    await userManager.AddToRoleAsync(patient, "Patient");
                    patients.Add(patient);
                }

                var random = new Random();

                // Seed 10 PatientHistory linked to the patients (2 per patient)
                var patientHistories = new List<PatientHistory>();
                foreach (var patient in patients)
                {
                    for (int i = 0; i < 2; i++)
                    {
                        var history = new PatientHistory
                        {
                            PatientId = patient.Id, // هذا المتغير الآن string وهو متوافق تماماً
                            Age = random.Next(20, 80),
                            Gender = random.Next(2) == 0 ? "Male" : "Female",
                            EyeSide = random.Next(2) == 0 ? "Left" : "Right",
                            DiabetesDuration = random.Next(0, 20),
                            Hypertension = random.Next(2) == 0,
                            FamilyHistory = random.Next(2) == 0,
                            Symptoms = "Blurry vision"
                        };
                        patientHistories.Add(history);
                    }
                }
                context.PatientHistories.AddRange(patientHistories);
                await context.SaveChangesAsync();

                // Seed 10 FundusImage (1 per history)
                var fundusImages = new List<FundusImage>();
                foreach (var history in patientHistories)
                {
                    var image = new FundusImage
                    {
                        PatientHistoryId = history.Id,
                        ImageUrl = $"https://example.com/images/{Guid.NewGuid()}.jpg",
                        EyeSide = history.EyeSide,
                        FileSize = random.Next(1024, 50000),
                        UploadedAt = DateTime.UtcNow.AddDays(-random.Next(1, 30))
                    };
                    fundusImages.Add(image);
                }
                context.FundusImages.AddRange(fundusImages);
                await context.SaveChangesAsync();

                // Seed 10 DiagnosisResult (1 per image)
                var severities = new[] { "Early", "Moderate", "Advanced" };

                var diagnosisResults = new List<DiagnosisResult>();
                for (int i = 0; i < fundusImages.Count; i++)
                {
                    var result = new DiagnosisResult
                    {
                        FundusImageId = fundusImages[i].Id,
                        DRProbability = random.NextDouble() * (0.95 - 0.1) + 0.1,
                        GlaucomaProbability = random.NextDouble() * (0.95 - 0.1) + 0.1,
                        AMDProbability = random.NextDouble() * (0.95 - 0.1) + 0.1,
                        OverallSeverity = severities[i % 3], // Evenly distributed
                        ReportText = "AI generated report...",
                        PdfUrl = $"https://example.com/reports/{Guid.NewGuid()}.pdf",
                        Status = "Completed",
                        IsSuccessful = true,
                        Timestamp = DateTime.UtcNow.AddDays(-random.Next(1, 30))
                    };
                    diagnosisResults.Add(result);
                }
                context.DiagnosisResults.AddRange(diagnosisResults);
                await context.SaveChangesAsync();
            }
        }
    }
}