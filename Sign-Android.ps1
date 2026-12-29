param([switch]$Initialize)
$ErrorActionPreference="Stop"
Set-Location -LiteralPath $PSScriptRoot
$vault=Join-Path $env:LOCALAPPDATA "YeshivaOps-Signing"
$key=Join-Path $vault "release.p12"
$secret=Join-Path $vault "release.xml"
$tools=Join-Path $env:ANDROID_HOME "build-tools/35.0.0"
if($Initialize){
    if((Test-Path $key) -or (Test-Path $secret)){throw "Signing identity already exists"}
    New-Item -ItemType Directory -Force -Path $vault | Out-Null
    $bytes=New-Object byte[] 32
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force | Export-Clixml $secret
}
$env:OPS_RELEASE_PASS=[Net.NetworkCredential]::new("",(Import-Clixml $secret)).Password
try{
    if($Initialize){
        & "$env:JAVA_HOME/bin/keytool.exe" -genkeypair -storetype PKCS12 -keystore $key -storepass:env OPS_RELEASE_PASS -keypass:env OPS_RELEASE_PASS -alias ops -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=Yeshiva Ops"
        if($LASTEXITCODE){throw "Signing identity creation failed"}
        return
    }
    $out=Join-Path $PSScriptRoot "../android"
    New-Item -ItemType Directory -Force $out | Out-Null
    $apk=Join-Path $out "Yeshiva-Ops.apk"
    $unsigned="android/app/build/outputs/apk/release/app-release-unsigned.apk"
    & "$tools/apksigner.bat" sign --ks $key --ks-key-alias ops --ks-pass env:OPS_RELEASE_PASS --out $apk $unsigned
    if($LASTEXITCODE){throw "Signing failed"}
    & "$tools/apksigner.bat" verify --verbose --print-certs $apk
    if($LASTEXITCODE){throw "APK verification failed"}
    $meta=Get-Content "android/app/build/outputs/apk/release/output-metadata.json" -Raw|ConvertFrom-Json
    if($meta.applicationId -ne "org.yeshiva.ops"){throw "Unexpected application ID"}
    $release=@{versionCode=$meta.elements[0].versionCode;versionName=$meta.elements[0].versionName;sha256=(Get-FileHash $apk).Hash.ToLowerInvariant()}
    [IO.File]::WriteAllText((Join-Path $out "release.json"),($release|ConvertTo-Json),[Text.UTF8Encoding]::new($false))
}finally{
    Remove-Item Env:OPS_RELEASE_PASS -ErrorAction SilentlyContinue
}
