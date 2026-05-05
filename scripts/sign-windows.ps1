# Windows signing script using DigiCert KSS
# This script can be used locally or in CI/CD

param(
    [Parameter(Mandatory=$true)]
    [string]$FilePath,
    
    [string]$ApiKey = $env:DIGICERT_API_KEY,
    [string]$CredentialId = $env:DIGICERT_CRED_ID,
    [string]$CertThumbprint = $env:DIGICERT_CERT_THUMBPRINT
)

# Check if file exists
if (-not (Test-Path $FilePath)) {
    Write-Error "File not found: $FilePath"
    exit 1
}

# Check for required environment variables
if (-not $ApiKey) {
    Write-Error "DIGICERT_API_KEY environment variable is not set"
    exit 1
}

if (-not $CredentialId) {
    Write-Error "DIGICERT_CRED_ID environment variable is not set"
    exit 1
}

# Find signtool.exe
$signtool = ""
$windowsKits = @(
    "C:\Program Files (x86)\Windows Kits\10\bin\10.0.22621.0\x64\signtool.exe",
    "C:\Program Files (x86)\Windows Kits\10\bin\10.0.19041.0\x64\signtool.exe",
    "C:\Program Files (x86)\Windows Kits\10\bin\x64\signtool.exe"
)

foreach ($path in $windowsKits) {
    if (Test-Path $path) {
        $signtool = $path
        break
    }
}

if (-not $signtool) {
    Write-Error "signtool.exe not found. Please install Windows SDK."
    exit 1
}

Write-Host "Using signtool: $signtool"
Write-Host "Signing file: $FilePath"

# Sign the file using DigiCert KSS
try {
    if ($CertThumbprint) {
        # Use thumbprint if available
        & $signtool sign `
            /fd SHA256 `
            /tr http://timestamp.digicert.com `
            /td SHA256 `
            /sha1 $CertThumbprint `
            /csp "DigiCert Signing Manager KSP" `
            /kc $CredentialId `
            $FilePath
    } else {
        # Alternative: Use certificate selection. Set $env:WIN_CERT_SUBJECT_NAME
        # to the certificate subject name to use without a thumbprint.
        $subjectName = if ($env:WIN_CERT_SUBJECT_NAME) { $env:WIN_CERT_SUBJECT_NAME } else { "" }
        if (-not $subjectName) {
            Write-Error "Either DIGICERT_CERT_THUMBPRINT or WIN_CERT_SUBJECT_NAME must be set."
            exit 1
        }
        & $signtool sign `
            /fd SHA256 `
            /tr http://timestamp.digicert.com `
            /td SHA256 `
            /n $subjectName `
            /csp "DigiCert Signing Manager KSP" `
            /kc $CredentialId `
            $FilePath
    }
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Successfully signed: $FilePath" -ForegroundColor Green
    } else {
        Write-Error "Failed to sign file. Exit code: $LASTEXITCODE"
        exit $LASTEXITCODE
    }
} catch {
    Write-Error "Error during signing: $_"
    exit 1
}

# Verify the signature
Write-Host "Verifying signature..."
& $signtool verify /pa $FilePath

if ($LASTEXITCODE -eq 0) {
    Write-Host "Signature verified successfully!" -ForegroundColor Green
} else {
    Write-Warning "Signature verification failed. Exit code: $LASTEXITCODE"
}