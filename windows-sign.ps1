
# Configure DigiCert Signing Manager for the current PowerShell session.
# Set SM_CLIENT_CERT_FILE to the .p12 path on your build host before running.
$env:SM_HOST = if ($env:SM_HOST) { $env:SM_HOST } else { "https://clientauth.one.digicert.com" }
if (-not $env:SM_CLIENT_CERT_FILE) {
    Write-Warning "SM_CLIENT_CERT_FILE is not set. Set it to the path of your DigiCert .p12 file."
}

Write-Host "DigiCert Signing Manager configured"
smctl healthcheck
