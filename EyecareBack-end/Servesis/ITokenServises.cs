using System.Security.Claims;

namespace Eye_Care.api.Servesis
{
    public interface ITokenServises
    {
        // This interface defines methods for generating access tokens, refresh tokens, and extracting claims from expired tokens.
        string generaeteaccessToken(IEnumerable<Claim> claims);
            string generaterefreshToken();
        ClaimsPrincipal getPrincipalFromExpiredToken(string token);
    }
}
