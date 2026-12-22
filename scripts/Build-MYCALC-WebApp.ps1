$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$wwwDir = Join-Path $root 'www'
$distDir = Join-Path $root 'dist'
New-Item -ItemType Directory -Force -Path $distDir | Out-Null

# 1. Create cross-platform WebApp / PWA ZIP bundle (Cloudflare Pages / Netlify Drop / GitHub Pages)
$zipOut = Join-Path $distDir 'MYCALC-WebApp.zip'
if (Test-Path $zipOut) { Remove-Item $zipOut -Force }

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($zipOut, [System.IO.Compression.ZipArchiveMode]::Create)
try {
  $wwwFull = (Resolve-Path $wwwDir).Path
  $files = Get-ChildItem $wwwFull -Recurse -File
  foreach ($f in $files) {
    $rel = $f.FullName.Substring($wwwFull.Length).TrimStart('\', '/').Replace('\', '/')
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
      $zip,
      $f.FullName,
      $rel,
      [System.IO.Compression.CompressionLevel]::Optimal
    ) | Out-Null
  }
} finally {
  $zip.Dispose()
}

# 2. Create 100% self-contained single-file HTML (runs offline on any OS without server)
$singleOut = Join-Path $distDir 'MYCALC-SingleFile.html'
$html = [System.IO.File]::ReadAllText((Join-Path $wwwDir 'index.html'), [System.Text.Encoding]::UTF8)
$css = [System.IO.File]::ReadAllText((Join-Path $wwwDir 'css\style.css'), [System.Text.Encoding]::UTF8)

$svgBytes = [System.IO.File]::ReadAllBytes((Join-Path $wwwDir 'icons\icon.svg'))
$svgB64 = [Convert]::ToBase64String($svgBytes)
$appleBytes = [System.IO.File]::ReadAllBytes((Join-Path $wwwDir 'icons\apple-touch-icon.png'))
$appleB64 = [Convert]::ToBase64String($appleBytes)

$html = $html -replace '<link rel="manifest" href="\./manifest\.webmanifest" />', ''
$html = $html -replace '<link rel="icon" type="image/svg\+xml" href="\./icons/icon\.svg" />', "<link rel=`"icon`" type=`"image/svg+xml`" href=`"data:image/svg+xml;base64,$svgB64`" />"
$html = $html -replace '<link rel="apple-touch-icon" sizes="180x180" href="\./icons/apple-touch-icon\.png" />', "<link rel=`"apple-touch-icon`" sizes=`"180x180`" href=`"data:image/png;base64,$appleB64`" />"
$html = $html.Replace('<link rel="stylesheet" href="./css/style.css" />', "<style>`n$css`n</style>")

$scripts = @(
  'js/math-core.js',
  'js/expr-tree.js',
  'js/formulas-data.js',
  'js/guides-data.js',
  'js/solvers.js',
  'js/sound-and-export.js',
  'js/app.js'
)
foreach ($sc in $scripts) {
  $code = [System.IO.File]::ReadAllText((Join-Path $wwwDir ($sc.Replace('/', '\'))), [System.Text.Encoding]::UTF8)
  $tag = "<script src=`"./$sc`"></script>"
  $html = $html.Replace($tag, "<script>`n$code`n</script>")
}

[System.IO.File]::WriteAllText($singleOut, $html, (New-Object System.Text.UTF8Encoding($false)))

$zInfo = Get-Item $zipOut
$sInfo = Get-Item $singleOut
Write-Host ("Thanh cong! Da tao WebApp ZIP: {0} ({1:N1} KB)" -f $zInfo.FullName, ($zInfo.Length / 1KB)) -ForegroundColor Green
Write-Host ("Thanh cong! Da tao SingleFile HTML: {0} ({1:N1} KB)" -f $sInfo.FullName, ($sInfo.Length / 1KB)) -ForegroundColor Green
