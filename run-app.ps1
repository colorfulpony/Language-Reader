$ErrorActionPreference = "Stop"
$appRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location -LiteralPath $appRoot
$python = Get-Command py -ErrorAction SilentlyContinue
if (-not $python) { $python = Get-Command python -ErrorAction SilentlyContinue }
if (-not $python) {
  Write-Host "Python is required to serve the bundled dictionary locally." -ForegroundColor Yellow
  Write-Host "Alternatively, run: python -m http.server 8765" -ForegroundColor Yellow
  exit 1
}
Write-Host "Open http://127.0.0.1:8765/index.html in your browser." -ForegroundColor Cyan
& $python.Source -m http.server 8765 --bind 127.0.0.1 --directory $appRoot
