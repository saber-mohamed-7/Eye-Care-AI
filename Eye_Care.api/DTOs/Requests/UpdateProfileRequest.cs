using Microsoft.AspNetCore.Mvc;

namespace Eye_Care.api.DTOs.Requests
{
    public class UpdateProfileRequest
    {

        public string FirstName { get; set; }

        public string LastName { get; set; }

        public string PhoneNumber { get; set; }

        public string Address { get; set; }

        [FromForm(Name = "file")]
        public IFormFile? ProfilImage { get; set; }
        
    }
}
