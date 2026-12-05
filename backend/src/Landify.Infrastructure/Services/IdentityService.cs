using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Landify.Application.Auth;
using Landify.Infrastructure.Identity;
using Landify.Infrastructure.Options;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Landify.Infrastructure.Services;

public class IdentityService : IIdentityService
{
    private static readonly AppUser UnknownUser = new();
    private static readonly PasswordHasher<AppUser> DummyHasher = new();
    private static readonly string DummyHash = DummyHasher.HashPassword(UnknownUser, Guid.NewGuid().ToString("N"));
    private readonly UserManager<AppUser> _userManager;
    private readonly JwtOptions _jwtOptions;
    public const string SessionClaim = "session_version";

    public IdentityService(
        UserManager<AppUser> userManager,
        IOptions<JwtOptions> jwtOptions)
    {
        _userManager = userManager;
        _jwtOptions = jwtOptions.Value;
    }

    public async Task<AuthResult> RegisterAsync(string email, string password, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var user = new AppUser
        {
            UserName = email,
            Email = email
        };

        var result = await _userManager.CreateAsync(user, password);
        if (!result.Succeeded)
        {
            return new AuthResult(Token: null);
        }

        var token = await GenerateTokenAsync(user);
        return new AuthResult(token);
    }

    public async Task<AuthResult> LoginAsync(string email, string password, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var user = await _userManager.FindByEmailAsync(email);
        if (user is null || await _userManager.IsLockedOutAsync(user))
        {
            DummyHasher.VerifyHashedPassword(UnknownUser, DummyHash, password);
            return new AuthResult(Token: null);
        }

        var valid = await _userManager.CheckPasswordAsync(user, password);
        if (!valid)
        {
            await _userManager.AccessFailedAsync(user);
            return new AuthResult(Token: null);
        }
        await _userManager.ResetAccessFailedCountAsync(user);

        var token = await GenerateTokenAsync(user);
        return new AuthResult(token);
    }

    public async Task<bool> LogoutAsync(Guid userId, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var user = await _userManager.FindByIdAsync(userId.ToString());
        return user is not null && (await _userManager.UpdateSecurityStampAsync(user)).Succeeded;
    }

    public async Task<bool> IsCurrentSessionAsync(Guid userId, string sessionVersion)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString());
        return user is not null && sessionVersion == await GetSessionVersionAsync(user);
    }

    public async Task<UserInfo?> GetUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString());
        return user is null ? null : new UserInfo(user.Id, user.Email ?? string.Empty);
    }

    private async Task<string> GetSessionVersionAsync(AppUser user)
    {
        var stamp = await _userManager.GetSecurityStampAsync(user);
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(stamp)));
    }

    private async Task<string> GenerateTokenAsync(AppUser user)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new("uid", user.Id.ToString()),
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(SessionClaim, await GetSessionVersionAsync(user))
        };

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwtOptions.Secret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer: _jwtOptions.Issuer,
            audience: _jwtOptions.Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(30),
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
