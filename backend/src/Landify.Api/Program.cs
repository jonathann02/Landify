using Landify.Application;
using Landify.Api.Extensions;
using Landify.Infrastructure;
using Landify.Infrastructure.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using System.Threading.RateLimiting;

var builder = WebApplication.CreateBuilder(args);
var isDevelopment = builder.Environment.IsDevelopment();
var isTesting = builder.Environment.IsEnvironment("Testing");
if (!isDevelopment && !isTesting)
{
    // Provider error logs can include database values. The request handler logs only a trace ID and exception type.
    builder.Logging.AddFilter("Microsoft.EntityFrameworkCore", LogLevel.None);
}
var connectionName = isTesting ? "TestingConnection" : isDevelopment ? "DevelopmentConnection" : "DefaultConnection";
var jwtSettings = builder.Configuration.GetSection(isTesting ? "TestingJwt" : isDevelopment ? "DevelopmentJwt" : "Jwt");
var signingKey = jwtSettings["Secret"];
if (string.IsNullOrWhiteSpace(signingKey) || Encoding.UTF8.GetByteCount(signingKey) < 32 ||
    string.IsNullOrWhiteSpace(jwtSettings["Issuer"]) || string.IsNullOrWhiteSpace(jwtSettings["Audience"]))
{
    throw new InvalidOperationException($"Configure {jwtSettings.Path} with an issuer, audience and a signing secret of at least 32 bytes.");
}

if (isDevelopment || isTesting)
{
    var localConnection = new SqlConnectionStringBuilder(
        builder.Configuration.GetConnectionString(connectionName));
    var address = localConnection.DataSource.Split(',', 2);
    var validDatabase = isTesting
        ? localConnection.InitialCatalog.StartsWith("LandifyTest_", StringComparison.Ordinal)
            && Guid.TryParseExact(localConnection.InitialCatalog["LandifyTest_".Length..], "N", out _)
        : localConnection.InitialCatalog == "LandifyDevelopment";

    if (address.Length != 2 || address[0] != "tcp:127.0.0.1" ||
        !int.TryParse(address[1], out var port) || port is < 1 or > 65535 ||
        !validDatabase ||
        !string.IsNullOrEmpty(localConnection.FailoverPartner) ||
        !string.IsNullOrEmpty(localConnection.AttachDBFilename))
    {
        throw new InvalidOperationException(
            $"Set ConnectionStrings:{connectionName} to a loopback SQL Server and a dedicated {(isTesting ? "LandifyTest_<GUID>" : "LandifyDevelopment")} database. See README.md.");
    }
}

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration, connectionName, jwtSettings);

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.IncludeErrorDetails = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
            ClockSkew = TimeSpan.Zero,
            ValidIssuer = jwtSettings.GetValue<string>("Issuer"),
            ValidAudience = jwtSettings.GetValue<string>("Audience"),
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey))
        };
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var userId = context.Principal?.GetUserId();
                var version = context.Principal?.FindFirst(IdentityService.SessionClaim)?.Value;
                var sessions = context.HttpContext.RequestServices.GetRequiredService<IdentityService>();
                if (userId is null || version is null || !await sessions.IsCurrentSessionAsync(userId.Value, version))
                    context.Fail("Session is no longer valid.");
            }
        };
    });

builder.Services.AddAuthorization();
builder.Services.AddControllers().AddJsonOptions(options => options.AllowInputFormatterExceptionMessages = false);
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddCors(options =>
{
    options.AddPolicy("frontend", policy =>
    {
        var origins = isTesting
            ? new[] { "http://127.0.0.1:5274" }
            : isDevelopment
            ? new[] { "http://localhost:5174", "http://127.0.0.1:5174" }
            : new[] { "https://lively-sea-0fa190a03.1.azurestaticapps.net" };
        policy.WithOrigins(origins)
            .WithHeaders("Authorization", "Content-Type")
            .WithMethods("GET", "POST", "PUT", "DELETE");
    });
});
builder.Services.AddProblemDetails(options =>
    options.CustomizeProblemDetails = context => context.ProblemDetails.Extensions["traceId"] = context.HttpContext.TraceIdentifier);
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = (context, _) =>
    {
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retry))
            context.HttpContext.Response.Headers.RetryAfter = Math.Ceiling(retry.TotalSeconds).ToString(System.Globalization.CultureInfo.InvariantCulture);
        return ValueTask.CompletedTask;
    };
    options.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 60,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        }));
});

var app = builder.Build();

if (isDevelopment)
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["Referrer-Policy"] = "no-referrer";
    if (context.Request.Path.StartsWithSegments("/api") &&
        !context.Request.Path.StartsWithSegments("/api/public"))
        context.Response.Headers.CacheControl = "no-store";
    try
    {
        await next(context);
    }
    catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
    {
        context.Abort();
    }
    catch (Exception error) when (!context.Response.HasStarted)
    {
        var status = error switch
        {
            Landify.Application.Common.WriteConflictException => StatusCodes.Status409Conflict,
            DbUpdateConcurrencyException => StatusCodes.Status409Conflict,
            DbUpdateException { InnerException: SqlException { Number: 1205 or 2601 or 2627 } } => StatusCodes.Status409Conflict,
            BadHttpRequestException requestError => requestError.StatusCode,
            _ => StatusCodes.Status500InternalServerError
        };
        if (status == StatusCodes.Status500InternalServerError)
            app.Logger.LogError("Request {TraceId} failed with {ExceptionType}", context.TraceIdentifier, error.GetType().Name);
        await Results.Problem(statusCode: status,
            title: status switch
            {
                StatusCodes.Status409Conflict => "Changes conflict with the current version.",
                StatusCodes.Status500InternalServerError => "An unexpected error occurred.",
                _ => ReasonPhrases.GetReasonPhrase(status)
            })
            .ExecuteAsync(context);
    }
});
app.UseStatusCodePages();
if (!isDevelopment && !isTesting)
{
    app.UseHsts();
    app.UseHttpsRedirection();
}
app.UseCors("frontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();

public partial class Program { }
