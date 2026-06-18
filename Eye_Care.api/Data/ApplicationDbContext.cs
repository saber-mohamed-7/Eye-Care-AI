using Eye_Care.api.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Eye_Care.api.Data
{
    public class ApplicationDbContext : IdentityDbContext<ApplicationUser>
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
            : base(options)
        {
        }

        // ==========================================
        // جداول الفريق (تم الحفاظ عليها كما هي)
        // ==========================================
        public DbSet<ApplicationUser> applicationUsers { get; set; }
        public DbSet<Disease> diseases { get; set; }
        public DbSet<Scan> Scans { get; set; }
        public DbSet<ScanResult> scanResults { get; set; }
        public DbSet<ResultDisease> resultDiseases { get; set; }
        public DbSet<UserOTP> userOTPs { get; set; }

        // ==========================================
        // جداولك الخاصة (الداشبورد والتشخيص)
        // ==========================================
        public DbSet<PatientHistory> PatientHistories { get; set; }
        public DbSet<FundusImage> FundusImages { get; set; }
        public DbSet<DiagnosisResult> DiagnosisResults { get; set; }

        // ==========================================
        // 🌟 جداول الإدارة (CMS Admin Dashboard)
        // ==========================================
        public DbSet<Article> Articles { get; set; }
        public DbSet<SystemSetting> SystemSettings { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // Seeding Diseases Data with integer IDs
            modelBuilder.Entity<Disease>().HasData(
                new Disease
                {
                    Id = 1,
                    Name = "Glaucoma",
                    Code = "GLC",
                    Description = "Glaucoma is a group of eye conditions that damage the optic nerve, often caused by abnormally high pressure in your eye. Prompt medical evaluation is required to monitor intraocular pressure and prevent vision loss."
                },
                new Disease
                {
                    Id = 2,
                    Name = "Diabetes",
                    Code = "DR",
                    Description = "Diabetic Retinopathy is a diabetes complication that affects eyes by damaging the light-sensitive tissue at the back of the eye. Maintaining blood sugar levels and regular retinal screenings are essential."
                },
                new Disease
                {
                    Id = 3,
                    Name = "Cataract",
                    Code = "CAT",
                    Description = "A cataract is a clouding of the normally clear lens of your eye. This condition typically progresses slowly and can eventually be treated with a simple surgical procedure to replace the lens and restore clarity."
                },
                new Disease
                {
                    Id = 4,
                    Name = "AMD",
                    Code = "AMD",
                    Description = "Age-Related Macular Degeneration (AMD) affects the sharp, central vision needed for activities like reading. Nutritional supplements and a diet rich in leafy greens are often recommended for retinal protection."
                },
                new Disease
                {
                    Id = 5,
                    Name = "Hypertension",
                    Code = "HTN",
                    Description = "Hypertensive Retinopathy occurs when high blood pressure causes damage to the retinal blood vessels. Managing systemic blood pressure is the primary key to preventing further vascular damage in the eye."
                },
                new Disease
                {
                    Id = 6,
                    Name = "Myopia",
                    Code = "MYP",
                    Description = "High Myopia (nearsightedness) can increase the risk of retinal detachment or tears. Regular eye exams are necessary to ensure the peripheral retina remains intact and to update corrective lens prescriptions."
                },
                new Disease
                {
                    Id = 7,
                    Name = "Normal",
                    Code = "NRM",
                    Description = "The eye appears healthy with no visible signs of major retinal diseases in this scan. Continue maintaining healthy eye habits and schedule an annual comprehensive eye exam for ongoing monitoring."
                }
            );

            // ==========================================
            // علاقات جداول الفريق (لا تقم بتعديلها)
            // ==========================================

            // Composite Key
            modelBuilder.Entity<ResultDisease>()
                .HasKey(rd => new { rd.ScanResultId, rd.DiseaseId });

            // One To One Scan -> ScanResult
            modelBuilder.Entity<Scan>()
                .HasOne(s => s.scanResult)
                .WithOne(r => r.scan)
                .HasForeignKey<ScanResult>(r => r.ScanId);

            // Unique Disease Name
            modelBuilder.Entity<Disease>()
                .HasIndex(d => d.Name)
                .IsUnique();

            // OTP and User Relationship
            modelBuilder.Entity<UserOTP>()
                .HasOne(e => e.ApplicationUser)
                .WithMany(u => u.userOTPs)
                .HasForeignKey(e => e.ApplicationUserId);

            // ==========================================
            // علاقات الجداول الخاصة بك (بشكل آمن ومستقل)
            // ==========================================

            // 1. One User (Patient) -> Many PatientHistories
            modelBuilder.Entity<ApplicationUser>()
                .HasMany(u => u.PatientHistories)
                .WithOne(p => p.User)
                .HasForeignKey(p => p.PatientId)
                .OnDelete(DeleteBehavior.Restrict);

            // 2. One PatientHistory -> Many FundusImages
            modelBuilder.Entity<PatientHistory>()
                .HasMany(ph => ph.FundusImages)
                .WithOne(fi => fi.PatientHistory)
                .HasForeignKey(fi => fi.PatientHistoryId)
                .OnDelete(DeleteBehavior.Restrict);

            // 3. One FundusImage -> One DiagnosisResult
            modelBuilder.Entity<FundusImage>()
                .HasOne(fi => fi.DiagnosisResult)
                .WithOne(dr => dr.FundusImage)
                .HasForeignKey<DiagnosisResult>(dr => dr.FundusImageId)
                .OnDelete(DeleteBehavior.Restrict);

            // 4. One User (Author) -> Many Articles (إضافة جديدة آمنة)
            modelBuilder.Entity<Article>()
                .HasOne(a => a.Author)
                .WithMany()
                .HasForeignKey(a => a.AuthorId)
                .OnDelete(DeleteBehavior.SetNull); // إذا تم حذف الأدمن، يبقى المقال ولكن بدون كاتب
        }
    }
}