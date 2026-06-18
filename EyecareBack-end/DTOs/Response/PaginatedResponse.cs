using System.Collections.Generic;

namespace Eye_Care.api.DTOs.Response
{
    public class PaginatedResponse<T>
    {
        public int TotalRecords { get; set; }
        public List<T> Data { get; set; } = new List<T>();
    }
}