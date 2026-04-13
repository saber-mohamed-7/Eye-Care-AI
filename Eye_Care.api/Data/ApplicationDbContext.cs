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
                .WithOne(p => p.Patient)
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