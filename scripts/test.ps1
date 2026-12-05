param(
    [ValidateSet('all', 'backend', 'e2e')]
    [string] $Suite = 'all'
)

$ErrorActionPreference = 'Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
$compose = 'backend/compose.test.yaml'
$runId = [guid]::NewGuid().ToString('N')
$project = "landify-tests-$runId"
$npm = if ($env:OS -eq 'Windows_NT') { 'npm.cmd' } else { 'npm' }

function Invoke-TestCommand {
    param([string] $Command, [string[]] $Arguments)
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Command exited with code $LASTEXITCODE." }
}

$previousEnvironment = @{}
foreach ($key in @('LANDIFY_TEST_SQL_PASSWORD', 'ConnectionStrings__TestingConnection', 'TestingJwt__Secret', 'TestingJwt__Issuer', 'TestingJwt__Audience', 'ASPNETCORE_ENVIRONMENT', 'DOTNET_ENVIRONMENT')) {
    $previousEnvironment[$key] = [Environment]::GetEnvironmentVariable($key)
}

try {
    if ($Suite -eq 'all') {
        Invoke-TestCommand $npm @('--prefix', 'frontend', 'run', 'test:coverage')
    }
    $env:LANDIFY_TEST_SQL_PASSWORD = "LocalAa1!$runId"
    $env:TestingJwt__Secret = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
    $env:TestingJwt__Issuer = 'Landify.Testing'
    $env:TestingJwt__Audience = 'Landify.Testing'
    $env:ASPNETCORE_ENVIRONMENT = 'Testing'
    $env:DOTNET_ENVIRONMENT = 'Testing'

    Invoke-TestCommand docker @('compose', '-p', $project, '-f', $compose, 'up', '-d', '--wait', '--wait-timeout', '120')
    $binding = & docker compose -p $project -f $compose port sql 1433
    if ($LASTEXITCODE -ne 0 -or "$binding" -notmatch '^127\.0\.0\.1:(\d+)$') {
        throw 'Docker did not publish the isolated SQL Server on loopback.'
    }
    $port = $Matches[1]

    function Set-TestDatabase {
        $database = 'LandifyTest_' + [guid]::NewGuid().ToString('N')
        $env:ConnectionStrings__TestingConnection = "Server=tcp:127.0.0.1,$port;Database=$database;User ID=sa;Password=$env:LANDIFY_TEST_SQL_PASSWORD;TrustServerCertificate=True"
    }

    if ($Suite -in @('all', 'backend')) {
        Set-TestDatabase
        Invoke-TestCommand dotnet @('test', 'backend/Landify.sln', '-c', 'Release', '--collect', 'XPlat Code Coverage', '--settings', 'backend/tests/coverlet.runsettings', '--logger', 'trx', '--results-directory', 'backend/TestResults')
    }
    if ($Suite -in @('all', 'e2e')) {
        Set-TestDatabase
        Invoke-TestCommand dotnet @('tool', 'restore')
        Invoke-TestCommand dotnet @('build', 'backend/src/Landify.Api', '-c', 'Release')
        Invoke-TestCommand dotnet @('ef', 'database', 'update', '--project', 'backend/src/Landify.Infrastructure', '--startup-project', 'backend/src/Landify.Api', '--configuration', 'Release', '--no-build', '--', '--environment', 'Testing')
        Invoke-TestCommand $npm @('--prefix', 'frontend', 'run', 'test:e2e')
    }
} finally {
    if ($env:LANDIFY_TEST_SQL_PASSWORD -eq "LocalAa1!$runId") {
        & docker compose -p $project -f $compose down --volumes
        if ($LASTEXITCODE -ne 0) { Write-Warning "Could not remove the test-only Docker project $project." }
    }
    foreach ($key in $previousEnvironment.Keys) {
        [Environment]::SetEnvironmentVariable($key, $previousEnvironment[$key])
    }
    Pop-Location
}
