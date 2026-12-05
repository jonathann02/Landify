using Landify.Application;
using Landify.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Data.SqlClient;
using Microsoft.IdentityModel.Tokens;
using System.Text;

var builder = WebApplication.CreateBuilder(args);
var isDevelopment = builder.Environment.IsDevelopment();
var isTesting = builder.Environment.IsEnvironment("Testing");
var connectionName = isTesting ? "TestingConnection" : isDevelopment ? "DevelopmentConnection" : "DefaultConnection";
var jwtSettings = builder.Configuration.GetSection(isTesting ? "TestingJwt" : isDevelopment ? "DevelopmentJwt" : "Jwt");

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

    var jwtSecret = jwtSettings["Secret"];
    if (string.IsNullOrWhiteSpace(jwtSecret) || Encoding.UTF8.GetByteCount(jwtSecret) < 32)
    {
        throw new InvalidOperationException($"Set a local {jwtSettings.Path}:Secret of at least 32 bytes. See README.md.");
    }
}

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration, connectionName, jwtSettings);

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        var signingKey = jwtSettings.GetValue<string>("Secret")
            ?? throw new InvalidOperationException($"{jwtSettings.Path}:Secret must be configured.");

        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtSettings.GetValue<string>("Issuer"),
            ValidAudience = jwtSettings.GetValue<string>("Audience"),
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey))
        };
    });

builder.Services.AddAuthorization();
builder.Services.AddControllers();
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
        policy.WithOrigins(origins).AllowAnyHeader()
            .AllowAnyMethod();
    });
});
builder.Services.AddProblemDetails();

var app = builder.Build();

if (isDevelopment)
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseExceptionHandler(errorApp =>
{
    errorApp.Run(async context =>
    {
        var problem = Results.Problem(statusCode: StatusCodes.Status500InternalServerError, title: "An unexpected error occurred.");
        await problem.ExecuteAsync(context);
    });
});
app.UseStatusCodePages();
if (!isDevelopment && !isTesting)
{
    app.UseHttpsRedirection();
}
app.UseCors("frontend");
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();

public partial class Program { }
