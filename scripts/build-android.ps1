param(
  [switch]$Release,
  [switch]$Install
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path "$PSScriptRoot\.."
Set-Location $RepoRoot

$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:NDK_HOME = "$env:ANDROID_HOME\ndk\28.0.13004108"
$NdkBin = "$env:NDK_HOME\toolchains\llvm\prebuilt\windows-x86_64\bin"

# Configurar linker y cc para aarch64-linux-android
$env:CARGO_TARGET_AARCH64_LINUX_ANDROID_LINKER = "$NdkBin\aarch64-linux-android24-clang.cmd"
$env:CC_aarch64_linux_android = "$NdkBin\aarch64-linux-android24-clang.cmd"
$env:AR_aarch64_linux_android = "$NdkBin\llvm-ar.exe"

Write-Host "[1/4] Compilando frontend Vite..." -ForegroundColor Cyan
node node_modules/vite/bin/vite.js build src/renderer

Write-Host "[2/4] Compilando nucleo Rust (aarch64-linux-android)..." -ForegroundColor Cyan
$cargoArgs = @(
  "build",
  "--manifest-path", "src-tauri/Cargo.toml",
  "--target", "aarch64-linux-android",
  "--features", "tauri/custom-protocol",
  "--lib"
)
if ($Release) { $cargoArgs += "--release" }
cargo @cargoArgs

$profile = if ($Release) { "release" } else { "debug" }
$soSrc = Join-Path $RepoRoot "target\aarch64-linux-android\$profile\libnotees_lib.so"
$jniDir = Join-Path $RepoRoot "src-tauri\gen\android\app\src\main\jniLibs\arm64-v8a"
New-Item -ItemType Directory -Force $jniDir | Out-Null
Copy-Item -Force $soSrc (Join-Path $jniDir "libnotees_lib.so")

Write-Host "[3/4] Ensamblando APK firmado con la llave propia de Notees..." -ForegroundColor Cyan
Push-Location (Join-Path $RepoRoot "src-tauri\gen\android")
try {
  $gradleTask = if ($Release) { "assembleArm64Release" } else { "assembleArm64Debug" }
  $skipRust   = if ($Release) { "rustBuildArm64Release" } else { "rustBuildArm64Debug" }
  .\gradlew.bat $gradleTask -x $skipRust
} finally {
  Pop-Location
}

$apkName = if ($Release) { "app-arm64-release.apk" } else { "app-arm64-debug.apk" }
$apkPath = Join-Path $RepoRoot "src-tauri\gen\android\app\build\outputs\apk\arm64\$profile\$apkName"
Write-Host "[OK] APK generado: $apkPath" -ForegroundColor Green

if ($Install) {
  Write-Host "[4/4] Instalando encima sin desinstalar (adb install -r)..." -ForegroundColor Cyan
  $adb = "$env:ANDROID_HOME\platform-tools\adb.exe"
  & $adb install -r $apkPath
  & $adb shell am start -n com.notees.app/.MainActivity
}
