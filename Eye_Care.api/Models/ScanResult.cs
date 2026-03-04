using System.ComponentModel.DataAnnotations;

namespace Eye_Care.api.Models
{
    public class ScanResult
    {
       
        public int Id { get; set; }
        public int ScanId { get; set; }
        public Scan scan { get; set; }

        public DateTime CreateAt { get; set; }= DateTime.UtcNow;

       public ICollection<ResultDisease> resultDiseases { get; set; }
         



    }
}
