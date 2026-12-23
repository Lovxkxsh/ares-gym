param(
  [switch]$NoBrowser
)

$ProjectRoot = $PSScriptRoot
$BackendDir = Join-Path $ProjectRoot "backend"
$ComposeFile = Join-Path $BackendDir "docker-compose.yml"
$ContainerName = "backend-mongodb-1"
$PidDir = Join-Path $ProjectRoot ".ares-run"
$BackendPidFile = Join-Path $PidDir "backend.pid"
$FrontendPidFile = Join-Path $PidDir "frontend.pid"
$BackendHealthUrl = "http://127.0.0.1:4000/api/health"
$FrontendUrl = "http://localhost:5173/"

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

function Exit-WithError {
  param([string]$Message)
  Write-Host "ERROR: $Message" -ForegroundColor Red
  exit 1
}

function Test-DockerReady {
  $null = docker info 2>$null
  return ($LASTEXITCODE -eq 0)
}

function Get-ListeningPortPid {
  param([int]$Port)
  $lines = & netstat.exe -ano | Select-String -Pattern ":$Port\s"
  foreach ($line in $lines) {
    $parts = ($line.Line.Trim() -split '\s+')
    if ($parts.Count -ge 5 -and $parts[3] -eq "LISTENING") {
      return [int]$parts[4]
    }
  }
  return $null
}

function Test-HttpOk {
  param([string]$Url)
  try {
    $response = Invoke-WebRequest -Uri $Url -TimeoutSec 5 -UseBasicParsing
    return ($response.StatusCode -ge 200 -and $response.StatusCode -lt 300)
  } catch {
    return $false
  }
}

function Wait-For {
  param(
    [string]$Label,
    [scriptblock]$Condition,
    [int]$TimeoutSeconds
  )
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    if (& $Condition) {
      return $true
    }
    Start-Sleep -Seconds 2
  }
  Write-Warn "Timed out waiting for: $Label"
  return $false
}

Write-Step "Checking Docker Desktop"
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Exit-WithError "Docker CLI not found in PATH. Install Docker Desktop, then rerun this script."
}
if (-not (Test-DockerReady)) {
  $dockerExe = Join-Path $env:ProgramFiles "Docker\Docker\Docker Desktop.exe"
  if (-not (Test-Path -LiteralPath $dockerExe)) {
    Exit-WithError "Docker Desktop is not running and its executable was not found at: $dockerExe"
  }
  Write-Step "Starting Docker Desktop"
  Start-Process -FilePath $dockerExe | Out-Null
  if (-not (Wait-For "Docker Desktop readiness" { Test-DockerReady } 180)) {
    Exit-WithError "Docker Desktop did not become ready within 180 seconds."
  }
}
Write-Ok "Docker is running"

Write-Step "Checking Ares MongoDB container ($ContainerName)"
$existing = (docker ps -a --filter "name=^/$ContainerName$" --format "{{.Names}}").Trim()
if ($existing -ne $ContainerName) {
  Write-Step "Creating and starting MongoDB from docker-compose.yml"
  Push-Location $BackendDir
  try {
    docker compose up -d mongodb
  } finally {
    Pop-Location
  }
  if ($LASTEXITCODE -ne 0) {
    Exit-WithError "docker compose failed to start MongoDB. See the output above."
  }
} else {
  $running = (docker inspect --format "{{.State.Running}}" $ContainerName).Trim()
  if ($running -ne "true") {
    Write-Step "Starting existing MongoDB container"
    docker start $ContainerName | Out-Null
    if ($LASTEXITCODE -ne 0) {
      Exit-WithError "Failed to start MongoDB container $ContainerName."
    }
  } else {
    Write-Ok "MongoDB container is already running"
  }
}
Write-Step "Waiting for MongoDB to become healthy"
$mongoHealthy = Wait-For "MongoDB healthy" { (docker inspect --format "{{.State.Health.Status}}" $ContainerName 2>$null).Trim() -eq "healthy" } 120
if (-not $mongoHealthy) {
  Exit-WithError "MongoDB did not become healthy within 120 seconds. Check: docker logs $ContainerName"
}
Write-Ok "MongoDB is healthy"

if (-not (Test-Path -LiteralPath $PidDir)) {
  New-Item -ItemType Directory -Path $PidDir | Out-Null
}

Write-Step "Checking backend on port 4000"
if (Test-HttpOk $BackendHealthUrl) {
  Write-Ok "Backend already running and healthy on port 4000 (not starting a duplicate)"
} else {
  $occupant = Get-ListeningPortPid 4000
  if ($occupant) {
    Exit-WithError "Port 4000 is already in use by another process (PID $occupant) but the Ares health check failed. Stop that process manually, then rerun this script. Nothing was changed."
  }
  Write-Step "Starting backend with npm start (backend folder)"
  $backend = Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "npm", "start" -WorkingDirectory $BackendDir -PassThru
  $backend.Id | Out-File -LiteralPath $BackendPidFile -Encoding ascii
  if (-not (Wait-For "backend health endpoint $BackendHealthUrl" { Test-HttpOk $BackendHealthUrl } 90)) {
    Exit-WithError "Backend did not become healthy within 90 seconds. Check the backend terminal window for errors."
  }
  Write-Ok "Backend healthy on port 4000 (launcher PID $($backend.Id) recorded for stop-ares.ps1)"
}

Write-Step "Checking frontend on port 5173"
if (Test-HttpOk $FrontendUrl) {
  Write-Ok "Frontend already running on port 5173 (not starting a duplicate)"
} else {
  $occupant = Get-ListeningPortPid 5173
  if ($occupant) {
    Exit-WithError "Port 5173 is already in use by another process (PID $occupant) but the frontend did not respond. Stop that process manually, then rerun this script. Nothing was changed."
  }
  Write-Step "Starting frontend with npm run dev (project root)"
  $frontend = Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "npm", "run", "dev" -WorkingDirectory $ProjectRoot -PassThru
  $frontend.Id | Out-File -LiteralPath $FrontendPidFile -Encoding ascii
  if (-not (Wait-For "frontend at $FrontendUrl" { Test-HttpOk $FrontendUrl } 90)) {
    Exit-WithError "Frontend did not become reachable within 90 seconds. Check the frontend terminal window for errors."
  }
  Write-Ok "Frontend reachable on port 5173 (launcher PID $($frontend.Id) recorded for stop-ares.ps1)"
}

Write-Step "Verifying CSRF and login connectivity through the frontend proxy"
try {
  $session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
  $csrf = Invoke-RestMethod -Uri "http://localhost:5173/api/auth/csrf" -WebSession $session -TimeoutSec 10
  if (-not $csrf.csrfToken) {
    throw "CSRF token missing in response"
  }
  $loginStatus = 0
  try {
    Invoke-WebRequest -Uri "http://localhost:5173/api/owner/login" -Method Post -WebSession $session -TimeoutSec 10 -ContentType "application/json" -Headers @{ Origin = "http://localhost:5173"; "X-CSRF-Token" = $csrf.csrfToken } -Body "{}" -UseBasicParsing | Out-Null
    $loginStatus = 200
  } catch {
    if ($_.Exception.Response) {
      $loginStatus = [int]$_.Exception.Response.StatusCode
    }
  }
  if ($loginStatus -in @(400, 401, 429)) {
    Write-Ok "Login endpoint reachable (HTTP $loginStatus validation response to an empty test body)"
  } else {
    Write-Warn "Login endpoint returned unexpected HTTP $loginStatus"
  }
} catch {
  Write-Warn "CSRF/login probe failed: $($_.Exception.Message)"
}

if (-not $NoBrowser) {
  Write-Step "Opening $FrontendUrl in the browser"
  Start-Process $FrontendUrl | Out-Null
}

Write-Host "Ares Premium Fitness startup complete. Stop it anytime with stop-ares.ps1." -ForegroundColor Green
exit 0
