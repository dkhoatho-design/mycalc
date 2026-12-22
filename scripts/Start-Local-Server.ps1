param(
  [int]$Port = 8765,
  [switch]$OpenBrowser
)

$ErrorActionPreference = 'Stop'
$wwwRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\www')).Path

$mimeTypes = @{
  '.html'        = 'text/html; charset=utf-8'
  '.css'         = 'text/css; charset=utf-8'
  '.js'          = 'application/javascript; charset=utf-8'
  '.json'        = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.svg'         = 'image/svg+xml'
  '.png'         = 'image/png'
  '.ico'         = 'image/x-icon'
}

$listener = $null
$boundPort = $Port
for ($try = 0; $try -lt 20; $try++) {
  $candidate = $Port + $try
  $l = New-Object System.Net.HttpListener
  $l.Prefixes.Add("http://127.0.0.1:$candidate/")
  try {
    $l.Start()
    $listener = $l
    $boundPort = $candidate
    break
  } catch {
    try { $l.Close() } catch {}
  }
}

if (-not $listener) {
  throw "Khong the mo cong tu $Port den $($Port + 19)."
}

if ($boundPort -ne $Port) {
  Write-Host "Cong $Port dang duoc su dung, da tu dong chuyen sang cong $boundPort." -ForegroundColor Yellow
}
$url = "http://127.0.0.1:$boundPort/"
Write-Host "MYCALC server dang chay tai: $url" -ForegroundColor Green
Write-Host "Nhan Ctrl+C de dung."

if ($OpenBrowser) {
  Start-Process $url
}

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $reqPath = $ctx.Request.Url.AbsolutePath
    if ($reqPath -eq '/' -or [string]::IsNullOrWhiteSpace($reqPath)) {
      $reqPath = '/index.html'
    }
    $rel = $reqPath.TrimStart('/').Replace('/', '\')
    $fullPath = [System.IO.Path]::GetFullPath((Join-Path $wwwRoot $rel))

    if (-not $fullPath.StartsWith($wwwRoot, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $fullPath -PathType Leaf)) {
      $ctx.Response.StatusCode = 404
      $bytes = [System.Text.Encoding]::UTF8.GetBytes('Not Found')
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      $ctx.Response.Close()
      continue
    }

    $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
    $ctx.Response.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }
    $ctx.Response.Headers.Add('Cache-Control', 'no-cache')
    $data = [System.IO.File]::ReadAllBytes($fullPath)
    $ctx.Response.ContentLength64 = $data.Length
    $ctx.Response.OutputStream.Write($data, 0, $data.Length)
    $ctx.Response.Close()
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
