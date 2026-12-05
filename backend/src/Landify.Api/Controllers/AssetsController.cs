using Landify.Application.Assets;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Landify.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class AssetsController : ControllerBase
{
    private readonly AssetSearchService _assetSearchService;

    public AssetsController(AssetSearchService assetSearchService)
    {
        _assetSearchService = assetSearchService;
    }

    [HttpGet("search")]
    public async Task<IActionResult> Search([FromQuery] string query, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(query) || query.Length > 200)
        {
            return Problem(statusCode: 400, title: "Enter a search term of up to 200 characters.");
        }

        var results = await _assetSearchService.SearchAsync(query, cancellationToken);
        return Ok(results);
    }
}
