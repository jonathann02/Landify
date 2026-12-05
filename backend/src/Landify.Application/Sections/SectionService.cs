using Landify.Domain.Interfaces;
using Landify.Domain.Sites;
using Landify.Application.Common;

namespace Landify.Application.Sections;

public class SectionService
{
    private readonly ISiteRepository _siteRepository;
    private readonly ISectionRepository _sectionRepository;

    public SectionService(ISiteRepository siteRepository, ISectionRepository sectionRepository)
    {
        _siteRepository = siteRepository;
        _sectionRepository = sectionRepository;
    }

    public async Task<List<Section>?> GetSectionsAsync(Guid siteId, Guid userId, CancellationToken cancellationToken)
    {
        var site = await _siteRepository.GetByIdAsync(siteId, cancellationToken);
        if (site is null || site.UserId != userId)
        {
            return null;
        }

        return await _sectionRepository.GetBySiteAsync(siteId, cancellationToken);
    }

    public async Task<Section?> AddSectionAsync(Guid siteId, Guid userId, string type, int sortOrder, string contentJson, CancellationToken cancellationToken)
    {
        var site = await _siteRepository.GetByIdAsync(siteId, cancellationToken);
        if (site is null || site.UserId != userId)
        {
            return null;
        }

        if (site.Sections.Count >= 500 || sortOrder != (site.Sections.LastOrDefault()?.SortOrder ?? -1) + 1)
            throw new WriteConflictException();

        var now = DateTimeOffset.UtcNow;
        var section = new Section
        {
            Id = Guid.NewGuid(),
            SiteId = siteId,
            Type = type,
            SortOrder = sortOrder,
            ContentJson = contentJson,
            CreatedAt = now,
            UpdatedAt = now
        };

        await _sectionRepository.AddAsync(section, cancellationToken);
        AdvanceRevision(site);
        await _sectionRepository.SaveChangesAsync(cancellationToken);
        return section;
    }

    public async Task<Section?> UpdateSectionAsync(Guid siteId, Guid sectionId, Guid userId, string type,
        string contentJson, DateTimeOffset? expectedUpdatedAt, CancellationToken cancellationToken)
    {
        var site = await _siteRepository.GetByIdAsync(siteId, cancellationToken);
        if (site is null || site.UserId != userId)
        {
            return null;
        }

        var section = await _sectionRepository.GetByIdAsync(sectionId, cancellationToken);
        if (section is null || section.SiteId != siteId)
        {
            return null;
        }

        if (section.UpdatedAt != expectedUpdatedAt)
            throw new WriteConflictException();

        section.Type = type;
        section.ContentJson = contentJson;
        AdvanceRevision(site);
        section.UpdatedAt = site.UpdatedAt;

        await _sectionRepository.SaveChangesAsync(cancellationToken);
        return section;
    }

    public async Task<bool> DeleteSectionAsync(Guid siteId, Guid sectionId, Guid userId, CancellationToken cancellationToken)
    {
        var site = await _siteRepository.GetByIdAsync(siteId, cancellationToken);
        if (site is null || site.UserId != userId)
        {
            return false;
        }

        var section = await _sectionRepository.GetByIdAsync(sectionId, cancellationToken);
        if (section is null || section.SiteId != siteId)
        {
            return false;
        }

        await _sectionRepository.DeleteAsync(section, cancellationToken);
        AdvanceRevision(site);
        await _sectionRepository.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<bool> ReorderSectionsAsync(Guid siteId, Guid userId, IDictionary<Guid, int> sortOrders,
        IDictionary<Guid, int>? expectedSortOrders, CancellationToken cancellationToken)
    {
        var site = await _siteRepository.GetByIdAsync(siteId, cancellationToken);
        if (site is null || site.UserId != userId)
        {
            return false;
        }

        var sections = await _sectionRepository.GetBySiteAsync(siteId, cancellationToken);
        if (sortOrders.Count != sections.Count || expectedSortOrders is null || expectedSortOrders.Count != sections.Count ||
            sections.Any(section => !sortOrders.ContainsKey(section.Id) ||
                !expectedSortOrders.TryGetValue(section.Id, out var expected) || expected != section.SortOrder))
            throw new WriteConflictException();

        foreach (var section in sections)
        {
            section.SortOrder = sortOrders[section.Id];
        }

        AdvanceRevision(site);
        await _sectionRepository.SaveChangesAsync(cancellationToken);
        return true;
    }

    private static void AdvanceRevision(Site site)
    {
        var now = DateTimeOffset.UtcNow;
        site.UpdatedAt = now > site.UpdatedAt ? now : site.UpdatedAt.AddTicks(1);
    }
}
