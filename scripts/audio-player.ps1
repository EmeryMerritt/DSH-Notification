param(
  [Parameter(Mandatory = $true)][string]$Path,
  [ValidateRange(0, 100)][int]$Volume = 70
)

# ASCII-only helper. The Host supplies the user's own licensed MP3/WAV path as
# one argument; this process only decodes and plays locally, never downloads.
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = $utf8

function Send-PlayerEvent {
  param([hashtable]$Message)
  $json = $Message | ConvertTo-Json -Compress -Depth 4
  [Console]::Out.WriteLine($json)
  [Console]::Out.Flush()
}

try {
  Add-Type -AssemblyName PresentationCore
  $player = New-Object System.Windows.Media.MediaPlayer
} catch {
  Send-PlayerEvent @{ event = 'error'; code = 'INIT_FAILED' }
  exit 2
}

$script:dshOpened = $false
$script:dshEnded = $false
$script:dshFailed = $null
$script:dshDurationMs = $null

$player.add_MediaOpened({
  $script:dshOpened = $true
  if ($player.NaturalDuration.HasTimeSpan) {
    $script:dshDurationMs = [int]$player.NaturalDuration.TimeSpan.TotalMilliseconds
  }
})
$player.add_MediaEnded({ $script:dshEnded = $true })
$player.add_MediaFailed({ param($sender, $args) $script:dshFailed = 'DECODE_FAILED' })

try {
  $v = [double]$Volume / 100.0
  if ($v -lt 0.0) { $v = 0.0 }
  if ($v -gt 1.0) { $v = 1.0 }
  $player.Volume = [double]$v
  $player.Open([Uri]$Path)
  $player.Play()
} catch {
  Send-PlayerEvent @{ event = 'error'; code = 'OPEN_FAILED' }
  exit 2
}

$announced = $false
$startedAt = [DateTime]::UtcNow
$openWindow = [TimeSpan]::FromMilliseconds(3500)
$hardDeadline = [DateTime]::UtcNow.AddHours(4)
$openTimedOut = $false

while (-not $script:dshEnded -and -not $script:dshFailed -and -not $openTimedOut -and [DateTime]::UtcNow -lt $hardDeadline) {
  $frame = New-Object System.Windows.Threading.DispatcherFrame
  $timer = New-Object System.Windows.Threading.DispatcherTimer
  $timer.Interval = [TimeSpan]::FromMilliseconds(40)
  $timer.add_Tick({ $frame.Continue = $false; $timer.Stop() })
  $timer.Start()
  [System.Windows.Threading.Dispatcher]::PushFrame($frame)

  if ($script:dshOpened -and -not $announced) {
    $announced = $true
    $durationValue = $null
    if ($null -ne $script:dshDurationMs) { $durationValue = [int]$script:dshDurationMs }
    Send-PlayerEvent @{
      event = 'opened'
      format = [IO.Path]::GetExtension($Path).TrimStart('.').ToLowerInvariant()
      volume = [double]$player.Volume
      durationMs = $durationValue
    }
  }
  if (-not $script:dshOpened -and -not $script:dshEnded -and -not $script:dshFailed -and ([DateTime]::UtcNow - $startedAt) -gt $openWindow) {
    $openTimedOut = $true
  }
}

$exitCode = 0
try {
  if ($script:dshFailed) {
    Send-PlayerEvent @{ event = 'error'; code = [string]$script:dshFailed }
    $exitCode = 2
  } elseif ($openTimedOut) {
    Send-PlayerEvent @{ event = 'error'; code = 'OPEN_TIMEOUT' }
    $exitCode = 2
  } elseif ($script:dshEnded) {
    if (-not $announced -and $script:dshOpened) {
      Send-PlayerEvent @{ event = 'opened'; format = [IO.Path]::GetExtension($Path).TrimStart('.').ToLowerInvariant(); volume = [double]$player.Volume; durationMs = $null }
    }
    Send-PlayerEvent @{ event = 'ended' }
  } else {
    Send-PlayerEvent @{ event = 'error'; code = 'PLAYBACK_TIMEOUT' }
    $exitCode = 2
  }
} finally {
  try { $player.Stop() } catch { }
  try { $player.Close() } catch { }
}
exit $exitCode
