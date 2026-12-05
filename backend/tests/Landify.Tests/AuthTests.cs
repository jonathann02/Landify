using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.IdentityModel.Tokens.Jwt;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;

namespace Landify.Tests;

[Collection("SQL API")]
public class AuthTests(ApiFixture api)
{
    [Fact]
    public async Task RegistrationAndLoginIssueTokensForThePersistedIdentity()
    {
        using var registered = await api.Register("auth-roundtrip");
        using var client = api.Anonymous();
        using var response = await client.PostAsJsonAsync("/api/auth/login", new { email = "auth-roundtrip@example.test", password = ApiFixture.Password });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var token = Assert.IsType<ApiFixture.TokenResponse>(await response.Content.ReadFromJsonAsync<ApiFixture.TokenResponse>());
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.Token);

        var registeredUser = await registered.GetFromJsonAsync<User>("/api/auth/me");
        var loggedInUser = await client.GetFromJsonAsync<User>("/api/auth/me");
        Assert.Equal(registeredUser, loggedInUser);
        Assert.Equal("auth-roundtrip@example.test", loggedInUser?.Email);
        Assert.NotEqual(Guid.Empty, loggedInUser?.Id);
        using var logout = await client.PostAsync("/api/auth/logout", null);
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
        using var revoked = await registered.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, revoked.StatusCode);
        using var repeat = await client.PostAsync("/api/auth/logout", null);
        Assert.Equal(HttpStatusCode.Unauthorized, repeat.StatusCode);
    }

    [Theory]
    [InlineData("/api/auth/me")]
    [InlineData("/api/sites")]
    public async Task ProtectedReadsRequireAValidToken(string path)
    {
        using var client = api.Anonymous();
        using var anonymous = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "invalid-local-token");
        using var invalid = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.Unauthorized, invalid.StatusCode);
    }

    [Fact]
    public async Task RegistrationRejectsDuplicateEmailAndWrongPasswordDoesNotAuthenticate()
    {
        using var owner = await api.Register("auth-duplicate");
        using var client = api.Anonymous();
        using var duplicate = await client.PostAsJsonAsync("/api/auth/register", new { email = "auth-duplicate@example.test", password = ApiFixture.Password });
        Assert.Equal(HttpStatusCode.BadRequest, duplicate.StatusCode);
        Assert.Equal("Registration could not be completed.", (await duplicate.Content.ReadFromJsonAsync<ProblemDetails>())?.Title);

        using var wrong = await client.PostAsJsonAsync("/api/auth/login", new { email = "auth-duplicate@example.test", password = "Wrong9!password" });
        Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);
        Assert.Equal("Invalid credentials.", (await wrong.Content.ReadFromJsonAsync<ProblemDetails>())?.Title);
    }

    [Fact]
    public async Task WeakPasswordCreatesNoAccount()
    {
        using var client = api.Anonymous();
        var credentials = new { email = "auth-weak@example.test", password = "weak" };
        using var invalid = await client.PostAsJsonAsync("/api/auth/register", credentials);
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        using var login = await client.PostAsJsonAsync("/api/auth/login", credentials);
        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);
    }

    public sealed record User(Guid Id, string Email);

    [Fact]
    public async Task ExpiredSignedSessionIsRejectedWithAGenericChallenge()
    {
        using var client = await api.Register("expired-session");
        var handler = new JwtSecurityTokenHandler();
        var issued = handler.ReadJwtToken(client.DefaultRequestHeaders.Authorization!.Parameter);
        var claims = issued.Claims.Where(claim => claim.Type is not ("exp" or "nbf" or "iss" or "aud"));
        var key = Environment.GetEnvironmentVariable("TestingJwt__Secret")!;
        var expired = handler.WriteToken(new JwtSecurityToken(issued.Issuer, issued.Audiences.Single(), claims,
            DateTime.UtcNow.AddMinutes(-2), DateTime.UtcNow.AddSeconds(-5),
            new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)), SecurityAlgorithms.HmacSha256)));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", expired);
        using var response = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("Bearer", Assert.Single(response.Headers.WwwAuthenticate).ToString());
        Assert.True(response.Headers.CacheControl?.NoStore);
    }

    [Fact]
    public async Task RepeatedWrongPasswordsTemporarilyLockTheAccount()
    {
        using var owner = await api.Register("locked-session");
        using var client = api.Anonymous();
        const string email = "locked-session@example.test";
        for (var attempt = 0; attempt < 5; attempt++)
        {
            using var rejected = await client.PostAsJsonAsync("/api/auth/login", new { email, password = "Wrong9!password" });
            Assert.Equal(HttpStatusCode.Unauthorized, rejected.StatusCode);
        }

        using var locked = await client.PostAsJsonAsync("/api/auth/login", new { email, password = ApiFixture.Password });
        Assert.Equal(HttpStatusCode.Unauthorized, locked.StatusCode);
    }
}
