param(
  [string]$OutName = 'MYCALC.exe'
)
$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$wwwDir = Join-Path $root 'www'
$distDir = Join-Path $root 'dist'
$buildTmp = Join-Path $root 'windows-native\build-tmp'
$csFile = Join-Path $root 'windows-native\MyCalcLauncher.cs'
$icoFile = Join-Path $buildTmp 'mycalc.ico'
$zipFile = Join-Path $buildTmp 'mycalc_www.zip'
$outExe = Join-Path $distDir $OutName

New-Item -ItemType Directory -Force -Path $distDir | Out-Null
New-Item -ItemType Directory -Force -Path $buildTmp | Out-Null

# 1. Generate real Windows .ico from www/icons/icon-192.png (PNG-in-ICO format, Vista/10/11 native)
$pngPath = Join-Path $wwwDir 'icons\icon-192.png'
$pngBytes = [System.IO.File]::ReadAllBytes($pngPath)
$ms = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter($ms)
$bw.Write([UInt16]0)   # Reserved
$bw.Write([UInt16]1)   # Type: Icon
$bw.Write([UInt16]1)   # Count: 1 image
$bw.Write([Byte]192)   # Width
$bw.Write([Byte]192)   # Height
$bw.Write([Byte]0)     # Color palette
$bw.Write([Byte]0)     # Reserved
$bw.Write([UInt16]1)   # Color planes
$bw.Write([UInt16]32)  # Bits per pixel
$bw.Write([UInt32]$pngBytes.Length) # Image data size
$bw.Write([UInt32]22)  # Offset (6 + 16)
$bw.Write($pngBytes)
$bw.Flush()
[System.IO.File]::WriteAllBytes($icoFile, $ms.ToArray())
$bw.Dispose()
$ms.Dispose()

# 2. Pack www/ into embedded zip resource
if (Test-Path $zipFile) { Remove-Item $zipFile -Force }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($wwwDir, $zipFile, [System.IO.Compression.CompressionLevel]::Optimal, $false)

# 3. Compile standalone MYCALC.exe with Windows built-in C# compiler
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) {
  throw "Khong tim thay trinh bien dich C# ($csc)"
}

& $csc /nologo /target:winexe /optimize+ `
  "/out:$outExe" `
  "/win32icon:$icoFile" `
  "/resource:$zipFile,mycalc_www.zip" `
  /r:System.dll `
  /r:System.Windows.Forms.dll `
  /r:System.IO.Compression.dll `
  /r:System.IO.Compression.FileSystem.dll `
  "$csFile"

if ($LASTEXITCODE -ne 0) {
  throw "Bien dich MYCALC.exe that bai (exit code $LASTEXITCODE)"
}

$info = Get-Item $outExe
Write-Host ("Thanh cong! Da tao: {0} ({1:N1} KB)" -f $info.FullName, ($info.Length / 1KB)) -ForegroundColor Green
