using Landify.Api.Extensions;
using Landify.Application.Sections;
using Landify.Api.Validation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.ComponentModel.DataAnnotations;

namespace Landify.Api.Controllers;

[ApiController]
[Route("api/sites/{siteId:guid}/[controller]")]
[Authorize]
public class SectionsController : ControllerBase
{
    private readonly SectionService _sectionService;

    public SectionsController(SectionService sectionService)
    {
        _sectionService = sectionService;
    }

    [HttpGet]
    public async Task<IActionResult> Get(Guid siteId, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        if (userId is null)
        {
            return Unauthorized();
        }

        var sections = await _sectionService.GetSectionsAsync(siteId, userId.Value, cancellationToken);
        return sections is null ? NotFound() : Ok(sections);
    }

    [HttpPost]
    [RequestSizeLimit(128 * 1024)]
    public async Task<IActionResult> Create(Guid siteId, [FromBody] UpsertSectionRequest request, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        if (userId is null)
        {
            return Unauthorized();
        }

        var section = await _sectionService.AddSectionAsync(siteId, userId.Value, request.Type, request.SortOrder, request.ContentJson, cancellationToken);
        return section is null ? NotFound() : Ok(section);
    }

    [HttpPut("{sectionId:guid}")]
    [RequestSizeLimit(128 * 1024)]
    public async Task<IActionResult> Update(Guid siteId, Guid sectionId, [FromBody] UpsertSectionRequest request, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        if (userId is null)
        {
            return Unauthorized();
        }

        var section = await _sectionService.UpdateSectionAsync(siteId, sectionId, userId.Value,
            request.Type, request.ContentJson, request.ExpectedUpdatedAt, cancellationToken);
        return section is null ? NotFound() : Ok(section);
    }

    [HttpDelete("{sectionId:guid}")]
    public async Task<IActionResult> Delete(Guid siteId, Guid sectionId, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        if (userId is null)
        {
            return Unauthorized();
        }

        var deleted = await _sectionService.DeleteSectionAsync(siteId, sectionId, userId.Value, cancellationToken);
        return deleted ? NoContent() : NotFound();
    }

    [HttpPut("reorder")]
    [RequestSizeLimit(128 * 1024)]
    public async Task<IActionResult> Reorder(Guid siteId, [FromBody] ReorderSectionsRequest request, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        if (userId is null)
        {
            return Unauthorized();
        }

        if (request.SortOrders.Count > 500 || !request.SortOrders.Values.Order().SequenceEqual(Enumerable.Range(0, request.SortOrders.Count)) ||
            request.ExpectedSortOrders?.Count > 500)
            return Problem(statusCode: 400, title: "Positions must form a continuous sequence.");

        var success = await _sectionService.ReorderSectionsAsync(siteId, userId.Value, request.SortOrders,
            request.ExpectedSortOrders, cancellationToken);
        return success ? NoContent() : NotFound();
    }
}

public record UpsertSectionRequest(
    [Required, RegularExpression("^(hero|features|cta)$")] string Type,
    [Range(0, 1000000)] int SortOrder,
    [Required, SectionContent] string ContentJson,
    DateTimeOffset? ExpectedUpdatedAt = null);

public record ReorderSectionsRequest(
    [Required] Dictionary<Guid, int> SortOrders,
    Dictionary<Guid, int>? ExpectedSortOrders = null);
