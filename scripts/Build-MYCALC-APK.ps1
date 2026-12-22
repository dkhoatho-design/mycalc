$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$wwwDir = Join-Path $root 'www'
$androidDir = Join-Path $root 'android-native'
$distDir = Join-Path $root 'dist'
$workDir = Join-Path $androidDir 'build-tmp'
$sdkRoot = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }

# Locate newest installed build-tools & platform
$btDir = Get-ChildItem (Join-Path $sdkRoot 'build-tools') -Directory -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
$plDir = Get-ChildItem (Join-Path $sdkRoot 'platforms') -Directory -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
if (-not $btDir -or -not $plDir) {
  throw "Khong tim thay Android SDK tai $sdkRoot (can build-tools va platforms)."
}

$aapt2 = Join-Path $btDir.FullName 'aapt2.exe'
$d8 = Join-Path $btDir.FullName 'd8.bat'
$zipalign = Join-Path $btDir.FullName 'zipalign.exe'
$apksigner = Join-Path $btDir.FullName 'apksigner.bat'
$androidJar = Join-Path $plDir.FullName 'android.jar'

function Find-JdkBin {
  $candidates = @()
  if ($env:JAVA_HOME) { $candidates += (Join-Path $env:JAVA_HOME 'bin') }
  $candidates += @(
    'C:\Program Files\Android\Android Studio\jbr\bin',
    'C:\Program Files\Android\Android Studio\jre\bin'
  )
  foreach ($base in @('C:\Program Files\Microsoft', 'C:\Program Files\Eclipse Adoptium', 'C:\Program Files\Java', "$env:USERPROFILE\.jdks")) {
    if (Test-Path $base) {
      Get-ChildItem $base -Directory -ErrorAction SilentlyContinue | ForEach-Object {
        $candidates += (Join-Path $_.FullName 'bin')
      }
    }
  }
  $cmd = Get-Command javac -ErrorAction SilentlyContinue
  if ($cmd) { $candidates = @(Split-Path $cmd.Source) + $candidates }
  foreach ($c in $candidates) {
    if ($c -and (Test-Path (Join-Path $c 'javac.exe')) -and (Test-Path (Join-Path $c 'keytool.exe'))) {
      return $c
    }
  }
  return $null
}

$jdkBin = Find-JdkBin
if (-not $jdkBin) {
  Write-Host "Chua tim thay JDK (javac.exe / keytool.exe) tren may." -ForegroundColor Yellow
  Write-Host "Cai nhanh OpenJDK 17 bang PowerShell: winget install Microsoft.OpenJDK.17" -ForegroundColor Cyan
  exit 2
}

$env:JAVA_HOME = Split-Path $jdkBin
$env:PATH = "$jdkBin;$env:PATH"
$javac = Join-Path $jdkBin 'javac.exe'
$keytool = Join-Path $jdkBin 'keytool.exe'

Write-Host "Using JDK: $jdkBin"
Write-Host "Using Android SDK: $($btDir.Name) / $($plDir.Name)"

New-Item -ItemType Directory -Force -Path $distDir | Out-Null
if (Test-Path $workDir) { Remove-Item $workDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $workDir | Out-Null

# Prepare launcher icons across all common Android densities
$resDir = Join-Path $workDir 'res'
Copy-Item (Join-Path $androidDir 'res') $resDir -Recurse -Force
foreach ($d in @('mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi')) {
  $p = Join-Path $resDir $d
  New-Item -ItemType Directory -Force -Path $p | Out-Null
  Copy-Item (Join-Path $wwwDir 'icons\icon-192.png') (Join-Path $p 'ic_launcher.png') -Force
}
foreach ($d in @('mipmap-xxhdpi', 'mipmap-xxxhdpi')) {
  $p = Join-Path $resDir $d
  New-Item -ItemType Directory -Force -Path $p | Out-Null
  Copy-Item (Join-Path $wwwDir 'icons\icon-512.png') (Join-Path $p 'ic_launcher.png') -Force
}

# 1. Compile resources with aapt2
$resZip = Join-Path $workDir 'res.zip'
& $aapt2 compile --dir $resDir -o $resZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile that bai" }

# 2. Link resources + manifest into base APK (DO NOT pass -A here because Windows aapt2 writes '\' separators!)
$genDir = Join-Path $workDir 'gen'
New-Item -ItemType Directory -Force -Path $genDir | Out-Null
$unalignedApk = Join-Path $workDir 'mycalc-unaligned.apk'
& $aapt2 link $resZip `
  -I $androidJar `
  --manifest (Join-Path $androidDir 'AndroidManifest.xml') `
  --java $genDir `
  -o $unalignedApk
if ($LASTEXITCODE -ne 0) { throw "aapt2 link that bai" }

# 3. Compile Java sources
$classesDir = Join-Path $workDir 'classes'
New-Item -ItemType Directory -Force -Path $classesDir | Out-Null
$javaFiles = @(
  (Join-Path $androidDir 'src\edu\mycalc\app\MainActivity.java')
) + (Get-ChildItem $genDir -Recurse -Filter '*.java' | ForEach-Object { $_.FullName })

& $javac --release 11 -classpath $androidJar -d $classesDir $javaFiles
if ($LASTEXITCODE -ne 0) { throw "javac bien dich that bai" }

# 4. Convert .class -> classes.dex with d8
$dexDir = Join-Path $workDir 'dex'
New-Item -ItemType Directory -Force -Path $dexDir | Out-Null
$classFiles = Get-ChildItem $classesDir -Recurse -Filter '*.class' | ForEach-Object { $_.FullName }
& $d8 --lib $androidJar --output $dexDir $classFiles
if ($LASTEXITCODE -ne 0) { throw "d8 tao classes.dex that bai" }

# 5. Add classes.dex AND assets/www/* using STRICT POSIX forward slashes ('/')
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($unalignedApk, [System.IO.Compression.ZipArchiveMode]::Update)
try {
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
    $zip,
    (Join-Path $dexDir 'classes.dex'),
    'classes.dex',
    [System.IO.Compression.CompressionLevel]::Optimal
  ) | Out-Null

  $wwwFull = (Resolve-Path $wwwDir).Path
  $wwwFiles = Get-ChildItem $wwwFull -Recurse -File
  foreach ($f in $wwwFiles) {
    $rel = $f.FullName.Substring($wwwFull.Length).TrimStart('\', '/').Replace('\', '/')
    $entryName = "assets/www/$rel"
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
      $zip,
      $f.FullName,
      $entryName,
      [System.IO.Compression.CompressionLevel]::Optimal
    ) | Out-Null
  }
} finally {
  $zip.Dispose()
}

# 6. Zipalign
$alignedApk = Join-Path $workDir 'mycalc-aligned.apk'
& $zipalign -f -p 4 $unalignedApk $alignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign that bai" }

# 7. Sign APK with debug keystore
$keystore = Join-Path $androidDir 'mycalc-debug.jks'
if (-not (Test-Path $keystore)) {
  & $keytool -genkeypair -v -keystore $keystore -storepass mycalc123 -keypass mycalc123 -alias mycalc -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=MYCALC EDU, O=MYCALC, C=VN"
  if ($LASTEXITCODE -ne 0) { throw "keytool tao keystore that bai" }
}

$finalApk = Join-Path $distDir 'MYCALC.apk'
& $apksigner sign --ks $keystore --ks-pass pass:mycalc123 --key-pass pass:mycalc123 --ks-key-alias mycalc --out $finalApk $alignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner ky APK that bai" }

# 8. Assert zero backslashes exist in final APK entries
$checkZip = [System.IO.Compression.ZipFile]::OpenRead($finalApk)
try {
  $bad = $checkZip.Entries | Where-Object { $_.FullName.Contains('\') }
  if ($bad) {
    throw ("APK chua ky tu '\' khong hop le: " + (($bad | Select-Object -First 3 | ForEach-Object { $_.FullName }) -join ', '))
  }
  $hasIndex = $checkZip.Entries | Where-Object { $_.FullName -eq 'assets/www/index.html' }
  if (-not $hasIndex) {
    throw "Thieu entry assets/www/index.html trong APK!"
  }
} finally {
  $checkZip.Dispose()
}

$info = Get-Item $finalApk
Write-Host ("Thanh cong! Da tao: {0} ({1:N1} KB) — da xac thuc duong dan POSIX chuan!" -f $info.FullName, ($info.Length / 1KB)) -ForegroundColor Green
