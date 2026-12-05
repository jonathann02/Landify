using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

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
        Assert.NotEmpty((await duplicate.Content.ReadFromJsonAsync<Errors>())?.errors ?? []);

        using var wrong = await client.PostAsJsonAsync("/api/auth/login", new { email = "auth-duplicate@example.test", password = "Wrong9!password" });
        Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);
        Assert.Contains("Invalid credentials", (await wrong.Content.ReadFromJsonAsync<Errors>())?.errors ?? []);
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
    public sealed record Errors(string[] errors);
}
