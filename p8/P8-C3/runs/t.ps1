param([int]$TimeoutSec = 5)
Write-Output "BEGIN timeout=$TimeoutSec"
Write-Error "deliberate-stderr"
Write-Output "END"
exit 7
