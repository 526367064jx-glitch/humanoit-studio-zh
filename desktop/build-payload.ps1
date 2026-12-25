# 人偶工坊 · 打包桌面版载荷 payload.zip
# 把桌面壳运行所需的全部文件（本地服务、静态工作台、角色读取中间件依赖、node.exe）收进一个 zip，
# 由 C# 壳作为内嵌资源编进单个 exe。用法：pwsh -File desktop/build-payload.ps1
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$stage = Join-Path $PSScriptRoot '.payload'
$out = Join-Path $PSScriptRoot 'HumanoitStudio\payload.zip'
$node = 'C:\Users\002\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
if (-not (Test-Path $node)) { $node = (Get-Command node -ErrorAction Stop).Source }

Set-Location $repo
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force -Path $stage | Out-Null

Copy-Item dist "$stage\dist" -Recurse
Copy-Item public "$stage\public" -Recurse
Copy-Item services "$stage\services" -Recurse
Copy-Item src "$stage\src" -Recurse
Copy-Item companion "$stage\companion" -Recurse
Copy-Item scripts "$stage\scripts" -Recurse
New-Item -ItemType Directory -Force -Path "$stage\deploy", "$stage\desktop", "$stage\node_modules", "$stage\node" | Out-Null
Copy-Item deploy\ai-assistant.mjs "$stage\deploy\ai-assistant.mjs"
Copy-Item desktop\server.mjs "$stage\desktop\server.mjs"
Copy-Item package.json "$stage\package.json"
foreach ($pkg in 'acorn', 'fflate', 'pako', 'meshoptimizer') {
  Copy-Item "node_modules\$pkg" "$stage\node_modules\$pkg" -Recurse
}
Copy-Item $node "$stage\node\node.exe"

if (Test-Path $out) { Remove-Item $out -Force }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($stage, $out, [System.IO.Compression.CompressionLevel]::Optimal, $false)
$mb = [math]::Round((Get-Item $out).Length / 1MB, 1)
Remove-Item $stage -Recurse -Force
Write-Host "payload.zip 已生成：$out（$mb MB）"
