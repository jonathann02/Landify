using System.Net;
using System.Net.Http.Json;
using Landify.Domain.Sites;

namespace Landify.Tests;

[Collection("SQL API")]
public class PublishingTests(ApiFixture api)
{
    [Fact]
    public async Task SectionChangesAndOrderingPersistThroughPublicationAndDeletion()
    {
        using var owner = await api.Register("publishing-owner");
        using var visitor = api.Anonymous();
        var site = await ApiFixture.CreateSite(owner, "Persisted campaign");
        Assert.False(site.IsPublished);
        Assert.Equal("launch", site.Theme);
        using var hidden = await visitor.GetAsync("/api/public/sites/persisted-campaign");
        Assert.Equal(HttpStatusCode.NotFound, hidden.StatusCode);

        var first = await ApiFixture.AddSection(owner, site.Id);
        var second = await ApiFixture.AddSection(owner, site.Id, 1);
        var path = $"/api/sites/{site.Id}/sections";
        const string edited = """{"heading":"Persisted heading"}""";
        using var update = await owner.PutAsJsonAsync($"{path}/{second.Id}", ApiFixture.SectionInput(1, edited, second.UpdatedAt));
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);

        var sortOrders = new Dictionary<Guid, int> { [first.Id] = 1, [second.Id] = 0 };
        var expectedSortOrders = new Dictionary<Guid, int> { [first.Id] = 0, [second.Id] = 1 };
        using var reorder = await owner.PutAsJsonAsync($"{path}/reorder", new { sortOrders, expectedSortOrders });
        Assert.Equal(HttpStatusCode.NoContent, reorder.StatusCode);
        var reloaded = Assert.IsType<Section[]>(await owner.GetFromJsonAsync<Section[]>(path));
        Assert.Equal(new[] { second.Id, first.Id }, reloaded.Select(section => section.Id));
        Assert.Equal(edited, reloaded[0].ContentJson);

        using var publication = await owner.PostAsync($"/api/sites/{site.Id}/publish", null);
        Assert.Equal(HttpStatusCode.OK, publication.StatusCode);
        var published = Assert.IsType<PublicSite>(await visitor.GetFromJsonAsync<PublicSite>("/api/public/sites/persisted-campaign"));
        Assert.Equal(site.Name, published.Name);
        Assert.Equal(edited, Assert.Single(published.Sections, section => section.SortOrder == 0).ContentJson);

        using var deleteSection = await owner.DeleteAsync($"{path}/{first.Id}");
        Assert.Equal(HttpStatusCode.NoContent, deleteSection.StatusCode);
        Assert.Equal(second.Id, Assert.Single(await owner.GetFromJsonAsync<Section[]>(path) ?? []).Id);
        using var deleteSite = await owner.DeleteAsync($"/api/sites/{site.Id}");
        Assert.Equal(HttpStatusCode.NoContent, deleteSite.StatusCode);
        using var removed = await visitor.GetAsync("/api/public/sites/persisted-campaign");
        Assert.Equal(HttpStatusCode.NotFound, removed.StatusCode);
    }

    public sealed record PublicSite(string Name, Section[] Sections);

    [Fact]
    public async Task PublishingSameNameAllocatesDistinctSlugsAndRepublishingKeepsTheOriginal()
    {
        using var owner = await api.Register("publishing-slugs");
        var first = await ApiFixture.CreateSite(owner, "Repeated Campaign");
        var second = await ApiFixture.CreateSite(owner, "Repeated Campaign");

        async Task<string?> Publish(Guid id)
        {
            using var response = await owner.PostAsync($"/api/sites/{id}/publish", null);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            return (await response.Content.ReadFromJsonAsync<Site>())?.Slug;
        }

        Assert.Equal("repeated-campaign", await Publish(first.Id));
        Assert.Equal("repeated-campaign-1", await Publish(second.Id));
        using var update = await owner.PutAsJsonAsync($"/api/sites/{first.Id}", new { name = "Renamed", theme = "custom" });
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        Assert.Equal("custom", (await update.Content.ReadFromJsonAsync<Site>())?.Theme);
        Assert.Equal("repeated-campaign", await Publish(first.Id));
    }
}
