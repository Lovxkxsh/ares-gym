$ProjectRoot = $PSScriptRoot
$PidDir = Join-Path $ProjectRoot ".ares-run"
$BackendPidFile = Join-Path $PidDir "backend.pid"
$FrontendPidFile = Join-Path $PidDir "frontend.pid"

function Write-Step {
  param([string]$Message)
  Write-Host "==> $Message" -ForegroundColor Cyan
}

function Write-Ok {
  param([string]$Message)
  Write-Host "OK: $Message" -ForegroundColor Green
}

function Write-Warn {
  param([string]$Message)
  Write-Host "WARNING: $Message" -ForegroundColor Yellow
}

function Get-DescendantPids {
  param([int]$RootPid)
  $all = Get-CimInstance Win32_Process
  $tree = New-Object System.Collections.Generic.List[int]
  $queue = New-Object System.Collections.Generic.Queue[int]
  $queue.Enqueue($RootPid)
  while ($queue.Count -gt 0) {
    $current = $queue.Dequeue()
    if ($tree.Contains($current)) {
      continue
    }
    $tree.Add($current)
    $all | Where-Object { $_.ParentProcessId -eq $current } | ForEach-Object {
      $queue.Enqueue([int]$_.ProcessId)
    }
  }
  return $tree
}

function Stop-AresProcessTree {
  param(
    [string]$Label,
    [string]$PidFile
  )
  if (-not (Test-Path -LiteralPath $PidFile)) {
    Write-Host "${Label}: no PID file found (not started by start-ares.ps1); skipping."
    return
  }
  $raw = (Get-Content -LiteralPath $PidFile -Raw).Trim()
  $rootPid = 0
  if (-not [int]::TryParse($raw, [ref]$rootPid)) {
    Write-Warn "${Label}: invalid PID file content; skipping and clearing the record."
    Remove-Item -LiteralPath $PidFile -Force
    return
  }
  $root = Get-CimInstance Win32_Process -Filter "ProcessId=$rootPid" -ErrorAction SilentlyContinue
  if (-not $root) {
    Write-Host "${Label}: recorded PID $rootPid is no longer running; clearing the record."
    Remove-Item -LiteralPath $PidFile -Force
    return
  }
  if ($root.CommandLine -notlike "*npm*" -or ($root.CommandLine -notlike "*start*" -and $root.CommandLine -notlike "*run dev*")) {
    Write-Warn "${Label}: PID $rootPid no longer looks like the Ares script launcher (command line: $($root.CommandLine)); refusing to stop it and clearing the record."
    Remove-Item -LiteralPath $PidFile -Force
    return
  }
  $tree = Get-DescendantPids $rootPid
  Write-Step "Stopping $Label process tree started by start-ares.ps1: $($tree -join ', ')"
  $reversed = @($tree)
  [array]::Reverse($reversed)
  foreach ($pidToStop in $reversed) {
    Stop-Process -Id $pidToStop -Force -ErrorAction SilentlyContinue
  }
  Write-Ok "$Label stopped"
  Remove-Item -LiteralPath $PidFile -Force
}

Write-Step "Stopping only Ares frontend/backend processes started by start-ares.ps1 (MongoDB is NOT touched)"
Stop-AresProcessTree "Backend" $BackendPidFile
Stop-AresProcessTree "Frontend" $FrontendPidFile

if ((Test-Path -LiteralPath $PidDir) -and -not (Get-ChildItem -LiteralPath $PidDir -Force)) {
  Remove-Item -LiteralPath $PidDir -Force
}

Write-Ok "Done. The MongoDB container, volumes, database records, and uploaded images were left untouched."
exit 0
