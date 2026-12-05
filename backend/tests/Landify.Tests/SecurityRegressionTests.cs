using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Landify.Domain.Sites;

namespace Landify.Tests;

[Collection("SQL API")]
public class SecurityRegressionTests(ApiFixture api)
{
    [Theory]
    [InlineData("hero", "{")]
    [InlineData("hero", """{"ctaUrl":"javascript:void(0)"}""")]
    [InlineData("hero", """{"ctaUrl":"//outside.example.test/"}""")]
    [InlineData("hero", """{"heading":{"text":"invalid"}}""")]
    [InlineData("unknown", "{}")]
    public async Task InvalidSectionDataReturnsValidationProblemWithoutWriting(string type, string contentJson)
    {
        using var owner = await api.Register($"invalid-content-{Guid.NewGuid():N}");
        var site = await ApiFixture.CreateSite(owner, "Invalid content");
        var path = $"/api/sites/{site.Id}/sections";
        using var response = await owner.PostAsJsonAsync(path, new { type, sortOrder = 0, contentJson });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Empty(await owner.GetFromJsonAsync<Section[]>(path) ?? []);
    }

    [Fact]
    public async Task ConcurrentSavesPreserveOnlyTheWinningRevision()
    {
        using var owner = await api.Register("concurrent-section-owner");
        var site = await ApiFixture.CreateSite(owner, "Concurrent saves");
        var section = await ApiFixture.AddSection(owner, site.Id);
        var path = $"/api/sites/{site.Id}/sections";
        var target = $"{path}/{section.Id}";
        const string firstContent = """{"heading":"First draft"}""";
        const string secondContent = """{"heading":"Second draft"}""";
        var requests = await Task.WhenAll(
            owner.PutAsJsonAsync(target, ApiFixture.SectionInput(0, firstContent, section.UpdatedAt)),
            owner.PutAsJsonAsync(target, ApiFixture.SectionInput(0, secondContent, section.UpdatedAt)));
        using var first = requests[0];
        using var second = requests[1];
        Assert.Equal(new[] { HttpStatusCode.OK, HttpStatusCode.Conflict }, requests.Select(response => response.StatusCode).Order());
        var stored = Assert.Single(await owner.GetFromJsonAsync<Section[]>(path) ?? []);
        Assert.Equal(first.IsSuccessStatusCode ? firstContent : secondContent, stored.ContentJson);
    }

    [Fact]
    public async Task StaleOrIncompleteReorderDoesNotWriteAndSavingDoesNotResetOrder()
    {
        using var owner = await api.Register("concurrent-reorder-owner");
        var site = await ApiFixture.CreateSite(owner, "Concurrent ordering");
        var first = await ApiFixture.AddSection(owner, site.Id);
        var second = await ApiFixture.AddSection(owner, site.Id, 1);
        var path = $"/api/sites/{site.Id}/sections";
        var initial = new Dictionary<Guid, int> { [first.Id] = 0, [second.Id] = 1 };
        var changed = new Dictionary<Guid, int> { [first.Id] = 1, [second.Id] = 0 };
        using var moved = await owner.PutAsJsonAsync(path + "/reorder", new { sortOrders = changed, expectedSortOrders = initial });
        Assert.Equal(HttpStatusCode.NoContent, moved.StatusCode);
        using var stale = await owner.PutAsJsonAsync(path + "/reorder", new { sortOrders = initial, expectedSortOrders = initial });
        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        using var incomplete = await owner.PutAsJsonAsync(path + "/reorder",
            new { sortOrders = new Dictionary<Guid, int> { [second.Id] = 0 }, expectedSortOrders = changed });
        Assert.Equal(HttpStatusCode.Conflict, incomplete.StatusCode);
        using var duplicate = await owner.PutAsJsonAsync(path + "/reorder",
            new { sortOrders = new Dictionary<Guid, int> { [first.Id] = 0, [second.Id] = 0 }, expectedSortOrders = changed });
        Assert.Equal(HttpStatusCode.BadRequest, duplicate.StatusCode);
        using var save = await owner.PutAsJsonAsync($"{path}/{second.Id}", ApiFixture.SectionInput(1, """{"heading":"Saved"}""", second.UpdatedAt));
        Assert.Equal(HttpStatusCode.OK, save.StatusCode);
        var stored = Assert.IsType<Section[]>(await owner.GetFromJsonAsync<Section[]>(path));
        Assert.Equal(new[] { second.Id, first.Id }, stored.Select(section => section.Id));
    }

    [Fact]
    public async Task PublishedResponseOmitsOwnerAndInternalSectionMetadata()
    {
        using var owner = await api.Register("public-fields-owner");
        var site = await ApiFixture.CreateSite(owner, "Public fields");
        await ApiFixture.AddSection(owner, site.Id);
        using var published = await owner.PostAsync($"/api/sites/{site.Id}/publish", null);
        Assert.Equal(HttpStatusCode.OK, published.StatusCode);
        using var visitor = api.Anonymous();
        using var response = await visitor.GetAsync("/api/public/sites/public-fields");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("nosniff", Assert.Single(response.Headers.GetValues("X-Content-Type-Options")));
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(new[] { "name", "sections" }, body.EnumerateObject().Select(property => property.Name).Order());
        var section = Assert.Single(body.GetProperty("sections").EnumerateArray());
        Assert.Equal(new[] { "contentJson", "id", "sortOrder", "type" }, section.EnumerateObject().Select(property => property.Name).Order());
    }

    [Theory]
    [InlineData("http://127.0.0.1:5274", true)]
    [InlineData("https://outside.example.test", false)]
    public async Task CorsOnlyAllowsTheConfiguredBrowserOrigin(string origin, bool allowed)
    {
        using var visitor = api.Anonymous();
        using var request = new HttpRequestMessage(HttpMethod.Options, "/api/sites");
        request.Headers.Add("Origin", origin);
        request.Headers.Add("Access-Control-Request-Method", "POST");
        request.Headers.Add("Access-Control-Request-Headers", "authorization,content-type");
        using var response = await visitor.SendAsync(request);
        Assert.Equal(allowed, response.Headers.Contains("Access-Control-Allow-Origin"));
        Assert.False(response.Headers.Contains("Access-Control-Allow-Credentials"));
    }
}
