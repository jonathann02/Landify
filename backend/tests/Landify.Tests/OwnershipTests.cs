using System.Net;
using System.Net.Http.Json;
using Landify.Domain.Sites;

namespace Landify.Tests;

[Collection("SQL API")]
public class OwnershipTests(ApiFixture api)
{
    [Theory]
    [InlineData("GET", "")]
    [InlineData("GET", "/sections")]
    [InlineData("PUT", "")]
    [InlineData("DELETE", "")]
    [InlineData("POST", "/publish")]
    [InlineData("POST", "/sections")]
    [InlineData("PUT", "/sections/reorder")]
    [InlineData("PUT", "/sections/{section}")]
    [InlineData("DELETE", "/sections/{section}")]
    public async Task AnotherUserCannotReadOrChangeAnOwnedResource(string method, string route)
    {
        var scenario = method + route.Replace("/", "").Replace("{", "").Replace("}", "");
        using var owner = await api.Register($"owner-{scenario}");
        using var other = await api.Register($"other-{scenario}");
        var site = await ApiFixture.CreateSite(owner, "Private site");
        var section = await ApiFixture.AddSection(owner, site.Id);
        var path = $"/api/sites/{site.Id}" + route.Replace("{section}", section.Id.ToString());

        using var request = new HttpRequestMessage(new HttpMethod(method), path);
        if (route == "/sections/reorder")
            request.Content = JsonContent.Create(new { sortOrders = new Dictionary<Guid, int> { [section.Id] = 0 } });
        else if (route.StartsWith("/sections") && method is "POST" or "PUT")
            request.Content = JsonContent.Create(ApiFixture.SectionInput(99));
        else if (method == "PUT")
            request.Content = JsonContent.Create(new { name = "Forbidden" });

        using var blocked = await other.SendAsync(request);
        Assert.Equal(HttpStatusCode.NotFound, blocked.StatusCode);
        Assert.Empty(await other.GetFromJsonAsync<Site[]>("/api/sites") ?? []);
        using var blockedSections = await other.GetAsync($"/api/sites/{site.Id}/sections");
        Assert.Equal(HttpStatusCode.NotFound, blockedSections.StatusCode);
        var unchanged = Assert.IsType<Site>(await owner.GetFromJsonAsync<Site>($"/api/sites/{site.Id}"));
        Assert.Equal("Private site", unchanged.Name);
        Assert.False(unchanged.IsPublished);
        Assert.Equal(0, Assert.Single(unchanged.Sections).SortOrder);
    }

    [Fact]
    public async Task SectionIdCannotBeUsedWithAnotherSiteEvenByItsOwner()
    {
        using var owner = await api.Register("cross-site-owner");
        var first = await ApiFixture.CreateSite(owner, "First site");
        var second = await ApiFixture.CreateSite(owner, "Second site");
        var section = await ApiFixture.AddSection(owner, first.Id);
        using var mismatched = await owner.PutAsJsonAsync($"/api/sites/{second.Id}/sections/{section.Id}", ApiFixture.SectionInput(3));
        Assert.Equal(HttpStatusCode.NotFound, mismatched.StatusCode);
        Assert.Equal(0, Assert.Single(await owner.GetFromJsonAsync<Section[]>($"/api/sites/{first.Id}/sections") ?? []).SortOrder);
    }

    [Fact]
    public async Task RequiredApiFieldsAreValidatedBeforeWritingToSql()
    {
        using var owner = await api.Register("required-fields");
        var site = await ApiFixture.CreateSite(owner, "Validation fixture");
        using var invalid = await owner.PostAsJsonAsync($"/api/sites/{site.Id}/sections", new { type = "hero", sortOrder = 0 });
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        Assert.Empty(await owner.GetFromJsonAsync<Section[]>($"/api/sites/{site.Id}/sections") ?? []);
    }
}
