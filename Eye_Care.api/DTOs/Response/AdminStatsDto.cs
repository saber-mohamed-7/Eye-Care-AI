using System.Collections.Generic;

namespace Eye_Care.api.DTOs.Response
{
    public class AdminStatsDto
    {
        // الأرقام الأربعة العلوية
        public int TotalPatients { get; set; }
        public int PendingReviews { get; set; }
        public int TotalScans { get; set; }
        public double DiagnosisAccuracy { get; set; }

        // قوائم سريعة
        public List<UserSummaryDto> RecentUsers { get; set; } = new List<UserSummaryDto>();
    }
}