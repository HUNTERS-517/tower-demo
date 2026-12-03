# Builds deploy/dist: the game files (tracked + new, not git-ignored, as they are on disk now)
# plus deploy/_worker.js at its root. Upload that folder to Cloudflare Pages:
#   drag deploy/dist into the dashboard, or: npx wrangler pages deploy deploy/dist --project-name <name>
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$out = Join-Path $PSScriptRoot 'dist'

if (Test-Path $out) { Remove-Item $out -Recurse -Force }
New-Item -ItemType Directory $out | Out-Null

# Repo-only files that the site does not need.
$skip = '^(deploy/|README\.md$|\.gitignore$|\.gitattributes$)'

$files = git -C $root -c core.quotepath=off ls-files --cached --others --exclude-standard
if ($LASTEXITCODE -ne 0) { throw 'git ls-files failed' }

$count = 0
foreach ($f in $files) {
  if ($f -match $skip) { continue }
  $src = Join-Path $root $f
  if (-not (Test-Path -LiteralPath $src -PathType Leaf)) { continue }  # deleted but still tracked
  $dst = Join-Path $out $f
  New-Item -ItemType Directory (Split-Path $dst -Parent) -Force | Out-Null
  Copy-Item -LiteralPath $src -Destination $dst
  $count++
}
Copy-Item (Join-Path $PSScriptRoot '_worker.js') (Join-Path $out '_worker.js')

Write-Host "deploy/dist ready: $count game files + _worker.js"
