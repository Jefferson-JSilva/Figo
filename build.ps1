$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
function Invoke-BuildStep {
 $program=$args[0]
 $params=$args[1..($args.Length-1)]
 & $program @params
 if ($LASTEXITCODE -ne 0) {throw "Falha em $program"}
}
New-Item -ItemType Directory -Force .tools,out,out/classes | Out-Null
$bt='.tools/android-15'
$api='.tools/android-35/android.jar'
function Get-AndroidTool($name,$checksum){
 Invoke-BuildStep curl.exe -fsSL "https://dl.google.com/android/repository/$name.zip" -o ".tools/$name.zip"
 if((Get-FileHash ".tools/$name.zip").Hash -ne $checksum){throw "Falha de integridade do pacote $name"}
 Invoke-BuildStep tar.exe -xf ".tools/$name.zip" -C .tools
}
if(!(Test-Path $api)){Get-AndroidTool platform-35_r02 '0988CACAD01B38A18A47BAC14A0695F246BC76C1B06C0EEB8EB0DC825AB0C8E0'}
if(!(Test-Path "$bt/aapt2.exe")){Get-AndroidTool build-tools_r35_windows '5753C679A1B90BCF6FBC9945A2CE39DFB9E74F1DF0831A1E1866AE5B594326F0'}
Invoke-BuildStep npm.cmd run build
Invoke-BuildStep "$bt/aapt2.exe" compile --dir android/res -o out/res.zip
Invoke-BuildStep "$bt/aapt2.exe" link -o out/app.apk -I $api --manifest android/AndroidManifest.xml -A dist out/res.zip
Invoke-BuildStep javac -encoding UTF-8 --release 8 -classpath $api -d out/classes android/Main.java android/Packs.java android/Version.java
Invoke-BuildStep jar cf out/code.jar -C out/classes .
Invoke-BuildStep "$bt/d8.bat" --lib $api --min-api 28 --output out out/code.jar
Invoke-BuildStep jar uf out/app.apk -C out classes.dex
Invoke-BuildStep "$bt/zipalign.exe" -f 4 out/app.apk out/aligned.apk
if(!(Test-Path .tools/debug.jks)){
 Invoke-BuildStep keytool -genkeypair -keystore .tools/debug.jks -storepass android -keypass android -alias debug -keyalg RSA -validity 10000 -dname CN=Debug
}
Invoke-BuildStep "$bt/apksigner.bat" sign --ks .tools/debug.jks --ks-pass pass:android --out out/Figo.apk out/aligned.apk
Invoke-BuildStep "$bt/apksigner.bat" verify --verbose out/Figo.apk
