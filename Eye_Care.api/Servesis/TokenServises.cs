using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;

namespace Eye_Care.api.Servesis
{
    public class TokenServises : ITokenServises
    {
        public string generaeteaccessToken(IEnumerable<Claim>claims)
        {

            

            var signingCredentials = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes("g4SSlDMc97PI19UVTGUDfwNHEFnP8H2f ")), SecurityAlgorithms.HmacSha256);

            var token = new JwtSecurityToken(
                issuer: "https://localhost:7077;http://localhost:5168",
                audience: "https://localhost:7077;http://localhost:5168;http://localhost:5000;http://localhost:4200",
                claims: claims,
                expires: DateTime.UtcNow.AddMinutes(5),
                signingCredentials: signingCredentials
            );

            return new JwtSecurityTokenHandler().WriteToken(token);
           
        }

        public string generaterefreshToken()
        {
            var randomNumber = new byte[32];
            // use using to damage the opject after use and prevent memory leaks
            using (var rng = RandomNumberGenerator.Create())
            {
                rng.GetBytes(randomNumber);
                return Convert.ToBase64String(randomNumber);
            }

        }
        // this method to get the claims from the expired token to generate new access token and refresh token
        public ClaimsPrincipal getPrincipalFromExpiredToken(string token)
        {
            
            var tokenValidationParameters = new TokenValidationParameters
            {
                ValidateAudience = false,
                ValidateIssuer = false,
               ClockSkew = TimeSpan.Zero,
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes("g4SSlDMc97PI19UVTGUDfwNHEFnP8H2f ")),
                ValidateLifetime = false // we want to get claims from expired token
            };
            var tokenHandler = new JwtSecurityTokenHandler();
            SecurityToken securityToken;
            var principal = tokenHandler.ValidateToken(token, tokenValidationParameters, out securityToken);
            var jwtSecurityToken = securityToken as JwtSecurityToken;
            if (jwtSecurityToken == null || !jwtSecurityToken.Header.Alg.Equals(SecurityAlgorithms.HmacSha256, StringComparison.InvariantCultureIgnoreCase))
                throw new SecurityTokenException("Invalid token");
            return principal;
        }
    }
}
