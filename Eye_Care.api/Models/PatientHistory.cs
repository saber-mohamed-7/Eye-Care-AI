using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Eye_Care.api.Models
{
    public class PatientHistory
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();

        // Medical form data
        public int Age { get; set; }
        public string Gender { get; set; } = string.Empty;
        public string EyeSide { get; set; } = string.Empty;
        public int DiabetesDuration { get; set; }
        public bool Hypertension { get; set; }
        public bool FamilyHistory { get; set; }
        public string Symptoms { get; set; } = string.Empty;

        // ⚠️ تم التعديل هنا: أصبح من نوع string بدلاً من Guid ليتطابق مع IdentityUser
        public string PatientId { get; set; } = string.Empty;

        [ForeignKey(nameof(PatientId))]
        public virtual ApplicationUser Patient { get; set; }

        // Navigation Property: One PatientHistory -> Many FundusImages
        public virtual ICollection<FundusImage> FundusImages { get; set; } = new List<FundusImage>();
    }
}