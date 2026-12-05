using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Landify.Tests;

public class AuthRateLimitTests
{
    [Fact]
    public async Task RepeatedAuthenticationRequestsReturn429AndRetryAfter()
    {
        await using var application = new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder.UseEnvironment("Testing"));
        using var client = application.CreateClient();
        var invalid = new { email = "not-an-email", password = "irrelevant" };
        for (var attempt = 0; attempt < 60; attempt++)
        {
            using var response = await client.PostAsJsonAsync("/api/auth/login", invalid);
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }

        using var limited = await client.PostAsJsonAsync("/api/auth/login", invalid);
        Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
        Assert.True(limited.Headers.RetryAfter?.Delta > TimeSpan.Zero);
        Assert.Equal("application/problem+json", limited.Content.Headers.ContentType?.MediaType);
    }
}
