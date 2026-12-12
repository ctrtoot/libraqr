param(
    [Parameter(Mandatory = $true)] [string] $ConnectionString,
    [string] $OutputDirectory = (Join-Path $PSScriptRoot '..\backups')
)

# Requires PostgreSQL client tools (pg_dump) to be available in PATH.
$null = Get-Command pg_dump -ErrorAction Stop
$null = New-Item -ItemType Directory -Force -Path $OutputDirectory
$file = Join-Path $OutputDirectory ("libraqr-{0}.dump" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
& pg_dump --format=custom --file=$file --dbname=$ConnectionString
if ($LASTEXITCODE -ne 0) { throw "Backup failed (pg_dump exit code $LASTEXITCODE)." }
Write-Host "Backup created: $file"
Write-Host "Restore example: pg_restore --clean --if-exists --dbname=<CONNECTION_STRING> `"$file`""
