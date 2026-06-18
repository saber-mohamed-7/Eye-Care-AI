using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace Eye_Care.api.Models
{
    public class ResultDisease
    {
        [Key]
        public int Id { get; set; } // المعرف الخاص بجدول الربط نفسه

        // تأكد أن هذا الحقل Guid ليتوافق مع جدول التشخيص الجديد
        public Guid ScanResultId { get; set; }

        [ForeignKey(nameof(ScanResultId))]
        public virtual DiagnosisResult DiagnosisResult { get; set; }

        public int DiseaseId { get; set; }

        [ForeignKey(nameof(DiseaseId))]
        public virtual Disease Disease { get; set; }

        public decimal ConfidencePercentage { get; set; }
    }
}
