using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Landify.Domain.Sites;
using Landify.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Landify.Tests;

[CollectionDefinition("SQL API")]
public class ApiCollection : ICollectionFixture<ApiFixture>;

public sealed class ApiFixture : IAsyncLifetime
{
    private readonly TestApplication _application = new();

    public async Task InitializeAsync()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("ConnectionStrings__TestingConnection")))
            throw new InvalidOperationException("Run scripts/test.ps1 -Suite backend for an isolated SQL Server.");

        await using var scope = _application.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<LandifyDbContext>().Database.MigrateAsync();
    }

    public Task DisposeAsync() => _application.DisposeAsync().AsTask();

    public HttpClient Anonymous() => _application.CreateClient(new() { AllowAutoRedirect = false });

    public async Task<HttpClient> Register(string name)
    {
        var client = Anonymous();
        using var response = await client.PostAsJsonAsync("/api/auth/register", new { email = $"{name}@example.test", password = Password });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var token = await response.Content.ReadFromJsonAsync<TokenResponse>();
        Assert.False(string.IsNullOrWhiteSpace(token?.Token));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token!.Token);
        return client;
    }

    public static async Task<Site> CreateSite(HttpClient client, string name)
    {
        using var response = await client.PostAsJsonAsync("/api/sites", new { name });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return Assert.IsType<Site>(await response.Content.ReadFromJsonAsync<Site>());
    }

    public static async Task<Section> AddSection(HttpClient client, Guid siteId, int sortOrder = 0)
    {
        using var response = await client.PostAsJsonAsync($"/api/sites/{siteId}/sections", SectionInput(sortOrder));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return Assert.IsType<Section>(await response.Content.ReadFromJsonAsync<Section>());
    }

    public static object SectionInput(int sortOrder, string contentJson = """{"heading":"Original"}""",
        DateTimeOffset? expectedUpdatedAt = null)
        => new { type = "hero", sortOrder, contentJson, expectedUpdatedAt };

    public const string Password = "LocalOnly9!test";
    public sealed record TokenResponse(string Token);

    private sealed class TestApplication : WebApplicationFactory<Program>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder) => builder.UseEnvironment("Testing");
    }
}
