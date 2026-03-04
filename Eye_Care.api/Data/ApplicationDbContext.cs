using Eye_Care.api.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
  using static System.Net.Mime.MediaTypeNames;

namespace Eye_Care.api.Data
{
    public class ApplicationDbContext : IdentityDbContext <ApplicationUser>
    {

        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
          : base(options)
        {
        }

        public DbSet<ApplicationUser> applicationUsers { get; set; }
        public DbSet<Disease> diseases { get; set; }
        public DbSet<Scan> Scans { get; set; }
        public DbSet<ScanResult> scanResults { get; set; }
        public DbSet<ResultDisease> resultDiseases { get; set; }
        public DbSet<UserOTP> userOTPs { get; set; }


        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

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
        }
      
    }
}
