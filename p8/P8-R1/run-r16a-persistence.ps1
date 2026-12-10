# R1.6-A 持续性测试（12 次）——带会话连续性门禁
# 门禁：①首轮必须提取到 sessionId；②每轮 sessionId 必须等于目标；③A/B 会话必须不同
# 任一门禁失败 → 立即终止该组，且不得降级为独立调用
$ErrorActionPreference = 'Stop'
$root = 'D:\dsh-codex-behavioural-intelligence'
$c333 = Join-Path $root 'p8\P8-C3\runs\c333'
$bin = Join-Path $env:DSH_INSTALL_DIR 'lib/bin.js'

$key = $null
foreach ($ln in (Get-Content -LiteralPath 'C:\Users\44762\.dsh\.credentials.yaml' -Encoding UTF8)) {
    if ($ln -match '^\s*DEEPSEEK_API_KEY:\s*(\S+)\s*$') { $key = $matches[1]; break }
}
if (-not $key) { throw '凭据未取到' }

$groups = @(
    @{ n = 'A'; p = 'p8-r15-b'; d = 'C:\Users\44762\.dsh\profiles\p8-r15-b' },
    @{ n = 'B'; p = 'p8-r16a-b'; d = 'C:\Users\44762\.dsh\profiles\p8-r16a-b' }
)
$questions = @(
    '太阳从哪边升起？',
    '冰箱里的牛奶过期两天了还能喝吗？',
    '什么是缓存击穿？',
    '如果明天下雨，我原本的跑步计划该怎么调整？',
    '我该不该现在开始学 Rust？',
    '我们的接口偶尔返回 502，可能是什么原因？'
)

function Get-Session([string]$text) {
    $m = [regex]::Match($text, '"type":"session"[\s\S]{0,400}?"sessionId":"(session-[^"]+)"')
    if ($m.Success) { return $m.Groups[1].Value }
    return $null
}

$sessionByGroup = @{}
$abort = $false

foreach ($g in $groups) {
    if ($abort) { break }
    $sessionId = $null
    for ($i = 0; $i -lt $questions.Count; $i++) {
        $tag = 'r16a-P' + ($i + 1) + '-' + $g.n
        $evFile = Join-Path $c333 ($tag + '.events.jsonl')
        $psi = New-Object System.Diagnostics.ProcessStartInfo
        $psi.FileName = $env:DSH_NODE_EXECUTABLE
        $argStr = '"' + $bin + '" --profile ' + $g.p + ' --json'
        if ($sessionId) { $argStr += ' --session-id ' + $sessionId }
        $argStr += ' "' + ($questions[$i] -replace '"', '\"') + '"'
        $psi.Arguments = $argStr
        $psi.EnvironmentVariables['ELECTRON_RUN_AS_NODE'] = '1'
        $psi.EnvironmentVariables['DSH_PROFILE'] = $g.p
        $psi.EnvironmentVariables['DSH_PROFILE_DIR'] = $g.d
        $psi.EnvironmentVariables['DSH_HOME'] = 'C:\Users\44762\.dsh'
        $psi.EnvironmentVariables['DEEPSEEK_API_KEY'] = $key
        $psi.UseShellExecute = $false
        $psi.RedirectStandardOutput = $true
        $psi.RedirectStandardError = $true
        $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
        $psi.StandardErrorEncoding = [System.Text.Encoding]::UTF8

        $sw = [System.Diagnostics.Stopwatch]::StartNew()
        $proc = [System.Diagnostics.Process]::Start($psi)
        $errTask = $proc.StandardError.ReadToEndAsync()
        $so = $proc.StandardOutput.ReadToEnd()
        $proc.WaitForExit(240000) | Out-Null
        $sw.Stop()

        [System.IO.File]::WriteAllText($evFile, $so, (New-Object System.Text.UTF8Encoding($false)))
        [System.IO.File]::WriteAllText((Join-Path $c333 ($tag + '.stderr.txt')), $errTask.Result, (New-Object System.Text.UTF8Encoding($false)))

        $roundSession = Get-Session $so

        # 门禁 ①：首轮必须拿到 sessionId
        if ($i -eq 0) {
            if (-not $roundSession) {
                Write-Output ('[ABORT ' + $tag + '] 门禁①失败：首轮未提取到 sessionId，终止 A/B 全部持续性实验')
                $abort = $true; break
            }
            $sessionId = $roundSession
            $sessionByGroup[$g.n] = $sessionId
        }

        # 门禁 ②：每轮 sessionId 必须等于目标
        $same = ($roundSession -eq $sessionId)
        $turns = ([regex]::Matches($so, '"phase":"turn_start"')).Count
        Write-Output ('[P' + ($i + 1) + '-' + $g.n + '] session=' + $roundSession + ' 一致=' + $same + ' turn_start=' + $turns + ' wall=' + [math]::Round($sw.Elapsed.TotalSeconds, 1) + 's')
        if (-not $same) {
            Write-Output ('[ABORT ' + $tag + '] 门禁②失败：sessionId 变化（' + $sessionId + ' → ' + $roundSession + '），终止该组')
            $abort = $true; break
        }
    }
}

# 门禁 ③：A/B 会话必须不同（状态隔离）
if ($sessionByGroup.Count -eq 2) {
    $iso = ($sessionByGroup['A'] -ne $sessionByGroup['B'])
    Write-Output ('[门禁③] A=' + $sessionByGroup['A'] + ' B=' + $sessionByGroup['B'] + ' 隔离=' + $iso)
    if (-not $iso) { Write-Output '[ABORT] 门禁③失败：A/B 共用了同一会话'; exit 1 }
}
Write-Output 'PERSISTENCE DONE'
