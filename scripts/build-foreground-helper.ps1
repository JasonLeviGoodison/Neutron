param(
    [switch]$Publish,
    [string]$Configuration = "Release",
    [string]$Runtime = "win-x64"
)

# Set error action preference to stop on any error
$ErrorActionPreference = "Stop"

# Get the script directory and project paths
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir
$ForegroundAppProject = Join-Path $ProjectRoot "subprocess\ForegroundAppInfo\ForegroundAppInfo.csproj"

Write-Host "Building ForegroundAppInfo helper..." -ForegroundColor Green
Write-Host "Project: $ForegroundAppProject" -ForegroundColor Cyan
Write-Host "Configuration: $Configuration" -ForegroundColor Cyan
Write-Host "Runtime: $Runtime" -ForegroundColor Cyan

# Verify project file exists
if (-not (Test-Path $ForegroundAppProject)) {
    Write-Error "Project file not found: $ForegroundAppProject"
    exit 1
}

try {
    # Change to project directory
    Push-Location (Split-Path -Parent $ForegroundAppProject)
    
    if ($Publish) {
        Write-Host "Publishing project..." -ForegroundColor Yellow
        dotnet publish $ForegroundAppProject `
            --configuration $Configuration `
            --runtime $Runtime `
            --self-contained true `
            --output "bin\$Configuration\net8.0-windows\$Runtime\publish" `
            --verbosity minimal
        
        if ($LASTEXITCODE -eq 0) {
            $PublishPath = "bin\$Configuration\net8.0-windows\$Runtime\publish\ForegroundAppInfo.exe"
            Write-Host "Publish succeeded: $PublishPath" -ForegroundColor Green
        } else {
            Write-Error "Publish failed with exit code $LASTEXITCODE"
            exit $LASTEXITCODE
        }
    } else {
        Write-Host "Building project..." -ForegroundColor Yellow
        dotnet build $ForegroundAppProject `
            --configuration $Configuration `
            --runtime $Runtime `
            --verbosity minimal
        
        if ($LASTEXITCODE -eq 0) {
            $BuildPath = "bin\$Configuration\net8.0-windows\$Runtime\ForegroundAppInfo.exe"
            Write-Host "Build succeeded: $BuildPath" -ForegroundColor Green
        } else {
            Write-Error "Build failed with exit code $LASTEXITCODE"
            exit $LASTEXITCODE
        }
    }
} catch {
    Write-Error "Build process failed: $_"
    exit 1
} finally {
    # Return to original directory
    Pop-Location
}

Write-Host "ForegroundAppInfo helper build completed successfully!" -ForegroundColor Green
