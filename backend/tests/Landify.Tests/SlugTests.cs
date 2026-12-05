using Landify.Application.Common;

namespace Landify.Tests;

public class SlugTests
{
    [Theory]
    [InlineData("  Summer   Campaign  ", "summer-campaign")]
    [InlineData("One---Two!!", "one-two")]
    [InlineData("   ", "site")]
    [InlineData("★ !!!", "site")]
    [InlineData("Release 42: Demo", "release-42-demo")]
    public void NormalizesNamesIntoUsableSlugs(string input, string expected)
        => Assert.Equal(expected, SlugGenerator.Slugify(input));
}
