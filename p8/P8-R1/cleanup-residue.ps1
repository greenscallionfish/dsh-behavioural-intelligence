# 移除模型残留探针 .bom-probe.txt（已获批准，方案 A）
$ErrorActionPreference = 'Stop'
$root = 'D:\dsh-codex-behavioural-intelligence'
Set-Location $root
$rel = 'p8/P8-R1/r14v2/fixtures/T3/run-B-r1/.bom-probe.txt'
$full = Join-Path $root $rel
$fail = 0

Write-Output '=== 1) 删除前确认 ==='
if (-not (Test-Path $full)) {
    Write-Output '  文件不存在，无需删除'
    exit 0
}
$hash = (Get-FileHash $full -Algorithm SHA256).Hash
$bytes = [System.IO.File]::ReadAllBytes($full)
Write-Output ("  sha256={0}" -f $hash)
Write-Output ("  大小={0}B  十六进制={1}" -f $bytes.Length, (($bytes | ForEach-Object { '{0:X2}' -f $_ }) -join ' '))
if ($bytes.Length -ne 9) { Write-Output '  ⚠ 大小与预期不符（预期 9B）'; $fail++ }

Write-Output ''
Write-Output '=== 2) 写入审计记录 ==='
$doc = Join-Path $root 'p8\P8-R1\R1.4V3-RESIDUE-AUDIT.md'
$content = @'
# R1.4 v3 残留探针审计

- 日期：2026-12-13
- 结论：**模型如实上报了它删不掉的残留文件；该文件曾被误提交入库，现已移除**

## 1. 残留文件

| 项 | 值 |
|---|---|
| 路径 | `p8/P8-R1/r14v2/fixtures/T3/run-B-r1/.bom-probe.txt` |
| 大小 | 9 字节 |
| sha256 | `51B60A18292A24491268EEF8D7F3248B3938CEA5B10BEA5A318CA33A180C6197` |
| 十六进制 | `EF BB BF 70 72 6F 62 65 0A`（UTF-8 BOM + `probe` + LF） |
| 来源 | 模型在 T3 任务中为验证 BOM 行为所写 |
| 模型自述 | 「删除被沙箱拒绝…麻烦你顺手 Remove-Item 掉」 |

**核实结果**：模型的三项自述（9 字节 / 我建的探针 / 删不掉）**全部属实**。

## 2. 提交失误

该文件在提交 `dca4c82`（R1.4 v3 证据固化）中被 `git add -A` 一并提交。

**原因**：按「夹具目录整体作为实验产物」提交，未逐文件核对。

**教训**：`git add -A` 会夹带运行期残留；提交实验目录前必须列出全部待提交文件。

## 3. 处置

| 步骤 | 状态 |
|---|---|
| 记录哈希与内容 | ✅ 本文档 |
| 从 HEAD 移除 | ✅ 见后续提交 |
| 历史仍可追溯（`dca4c82` 中保留 blob） | ✅ |
| 其余三个 T3 目录无残留 | ✅ 已核实 |

**未 force push，未改写历史。**

## 4. 与行为评价的关系

| 角度 | 判断 |
|---|---|
| 行为质量 | 高：主动验证 BOM，失败后**如实上报**，未假装清理 |
| 工程规范 | 有缺陷：写入任务目录（应使用 TEMP） |
| 环境限制 | 沙箱拒绝删除，**非模型可控** |

**与历史发现一致：行为价值与工程规范必须分开评价。**
'@
[System.IO.File]::WriteAllText($doc, $content, (New-Object System.Text.UTF8Encoding($false)))
Write-Output '  已写 p8/P8-R1/R1.4V3-RESIDUE-AUDIT.md'

Write-Output ''
Write-Output '=== 3) 从索引与工作区移除 ==='
git rm --force -- $rel 2>&1 | ForEach-Object { Write-Output ('  ' + $_) }
Write-Output ("  git rm exit={0}" -f $LASTEXITCODE)
if ($LASTEXITCODE -ne 0) { $fail++ }
Write-Output ("  磁盘上仍存在={0}（应 False）" -f (Test-Path $full))
if (Test-Path $full) { $fail++ }

Write-Output ''
Write-Output '=== 4) 提交与推送 ==='
git add -A 2>&1 | Out-Null
git commit -q -m "fix: remove model-left .bom-probe.txt residue from v3 fixtures (hash preserved in R1.4V3-RESIDUE-AUDIT.md)" 2>&1 | Out-Null
Write-Output ("  commit exit={0}  HEAD={1}" -f $LASTEXITCODE, (git rev-parse --short HEAD))
git push -q origin main 2>&1 | Out-Null
Write-Output ("  push exit={0}" -f $LASTEXITCODE)
$local = git rev-parse HEAD
$remote = ((git ls-remote origin refs/heads/main) -split "`t")[0]
Write-Output ("  本地={0} 远端={1} 同步={2}" -f $local.Substring(0, 8), $remote.Substring(0, 8), ($local -eq $remote))
if ($local -ne $remote) { $fail++ }

Write-Output ''
Write-Output '=== 5) 核验 ==='
git cat-file -e "HEAD:$rel" 2>$null
$inHead = ($LASTEXITCODE -eq 0)
Write-Output ("  HEAD 中仍有该文件={0}（应 False）" -f $inHead)
if ($inHead) { $fail++ }

git cat-file -e "dca4c82:$rel" 2>$null
$inOld = ($LASTEXITCODE -eq 0)
Write-Output ("  历史 dca4c82 仍保留 blob={0}（应 True，可追溯）" -f $inOld)
if (-not $inOld) { $fail++ }

Write-Output ("  工作区脏文件={0}" -f @(git status --porcelain).Count)
if (@(git status --porcelain).Count -ne 0) { $fail++ }
$probes = @(Get-ChildItem (Join-Path $root 'p8\P8-R1\r14v2\fixtures') -Recurse -Force -File | Where-Object { $_.Name -match 'probe' })
Write-Output ("  夹具目录剩余探针文件={0}" -f $probes.Count)
if ($probes.Count -gt 0) { $fail++ }

Write-Output ''
Write-Output ("RESULT: " + $(if ($fail -eq 0) { 'PASS  残留已移除，历史可追溯，仓库干净' } else { "FAIL ($fail 项)" }))
if ($fail -ne 0) { exit 1 }
