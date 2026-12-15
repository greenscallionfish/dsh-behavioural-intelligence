$ErrorActionPreference = 'Continue'
$root = 'D:\dsh-codex-behavioural-intelligence'
$fail = 0

# 1) BASELINE.md 追加最终采用小节
$bp = Join-Path $root 'BASELINE.md'
$bt = Get-Content -Raw -Encoding UTF8 $bp
$add = @'

## 9. 最终采用（2026-12-15）

- 最终产品：`p8-r18`（`843F37AE2AFD`）= `p8-persona-v1`（`D2CDC4A39B54`）+ b3 基线规则 + plan-first 插件
- 语言层：R1.5 FUSION，owner 体验确认达到预期
- 行为层：H7 门禁 100%、H3 写前基线 75%（7 项中 6 项达标）
- 收尾文档：`p8/P8-R1/PROJECT-CLOSEOUT-2026-12-15.md`
- 回退：使用 `p8-persona-v1`（`D2CDC4A39B54`），原配置未改动
'@
if (-not $bt.Contains('最终采用（2026-12-15）')) { $bt = $bt.TrimEnd() + $add }
[System.IO.File]::WriteAllText($bp, $bt, (New-Object System.Text.UTF8Encoding($false)))

# 2) 移除探针残留
$residue = Join-Path $root '_writeprobe.tmp'
if (Test-Path $residue) {
    Remove-Item -LiteralPath $residue -Force
    Write-Output '已删除 _writeprobe.tmp'
} else {
    Write-Output '_writeprobe.tmp 不存在'
}

# 3) 校验
$c = Get-Content -Raw -Encoding UTF8 $bp
Write-Output ('BASELINE 含最终采用=' + $c.Contains('最终采用（2026-12-15）'))
Write-Output ('PROJECT-CLOSEOUT 存在=' + (Test-Path (Join-Path $root 'p8\P8-R1\PROJECT-CLOSEOUT-2026-12-15.md')))
Write-Output ('_writeprobe.tmp 已删=' + (-not (Test-Path $residue)))
