param(
  [Parameter(Mandatory = $true)][string]$AppId,
  [string]$DisplayName = 'DSH Notification',
  [string]$IconPath = ''
)

# ASCII-only on purpose: Windows PowerShell 5.1 reads BOM-less scripts using
# the system ANSI code page. Unicode notification text travels as UTF-8 JSON.
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::InputEncoding = $utf8
[Console]::OutputEncoding = $utf8
$OutputEncoding = $utf8

function Send-WorkerMessage {
  param([hashtable]$Message)
  $json = $Message | ConvertTo-Json -Compress -Depth 6
  [Console]::Out.WriteLine($json)
  [Console]::Out.Flush()
}

try {
  [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
  [Windows.UI.Notifications.ToastNotification, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
  [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null
} catch {
  Send-WorkerMessage @{ type = 'fatal'; message = 'WINRT_INIT_FAILED' }
  exit 2
}

# Register the plugin's own AppUserModelID once per worker start. This is a
# per-user registry entry, not an elevation request and not a filesystem write.
$registered = $false
try {
  $key = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey("Software\Classes\AppUserModelId\$AppId")
  if ($null -ne $key) {
    $key.SetValue('DisplayName', $DisplayName, [Microsoft.Win32.RegistryValueKind]::String)
    if ($IconPath -ne '') {
      $key.SetValue('IconUri', $IconPath, [Microsoft.Win32.RegistryValueKind]::String)
    }
    $key.SetValue('IconBackgroundColor', '0', [Microsoft.Win32.RegistryValueKind]::String)
    $key.SetValue('ShowInSettings', '1', [Microsoft.Win32.RegistryValueKind]::String)
    $key.Dispose()
    $registered = $true
  }
} catch {
  $registered = $false
}

if ($registered) {
  # Give the shell a moment to notice a brand-new per-user AppUserModelID.
  Start-Sleep -Milliseconds 220
}
try {
  $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($AppId)
} catch {
  Send-WorkerMessage @{ type = 'fatal'; message = 'TOAST_NOTIFIER_INIT_FAILED' }
  exit 3
}

$lastSetting = ''
for ($attempt = 0; $attempt -lt 12; $attempt++) {
  try { $lastSetting = [string]$notifier.Setting } catch { $lastSetting = '' }
  if ($lastSetting -ne '') { break }
  Start-Sleep -Milliseconds 120
  try {
    $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($AppId)
  } catch {
    $lastSetting = ''
  }
}
if ($lastSetting -eq '') { $lastSetting = 'Unknown' }
Send-WorkerMessage @{
  type = 'ready'
  setting = $lastSetting
  registered = $registered
  initializedOnce = $true
}

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if ($line.Trim() -eq '') { continue }

  $command = $null
  try {
    $command = $line | ConvertFrom-Json
  } catch {
    Send-WorkerMessage @{ type = 'response'; id = ''; ok = $false; code = 'BAD_COMMAND_JSON' }
    continue
  }

  $id = [string]$command.id
  $name = [string]$command.cmd
  $stopRequested = $false
  try {
    if ($name -eq 'status') {
      $lastSetting = [string]$notifier.Setting
      Send-WorkerMessage @{ type = 'response'; id = $id; ok = $true; setting = $lastSetting }
    } elseif ($name -eq 'exit') {
      Send-WorkerMessage @{ type = 'response'; id = $id; ok = $true }
      $stopRequested = $true
    } elseif ($name -eq 'notify') {
      $lastSetting = [string]$notifier.Setting
      if ($lastSetting -eq '') { $lastSetting = 'Unknown' }
      $knownDisabled = @('DisabledForApplication', 'DisabledForUser', 'DisabledByGroupPolicy', 'DisabledByManifest') -contains $lastSetting
      if ($knownDisabled) {
        Send-WorkerMessage @{
          type = 'response'; id = $id; ok = $false
          code = 'SYSTEM_NOTIFICATIONS_DISABLED'; setting = $lastSetting
        }
      } else {
        $title = [string]$command.title
        $body = [string]$command.body
        if ($title.Length -gt 200) { $title = $title.Substring(0, 200) }
        if ($body.Length -gt 800) { $body = $body.Substring(0, 800) }
        $silent = [bool]$command.silent
        $showIcon = [bool]$command.showIcon
        $icon = [string]$command.iconPath
        $esc = [System.Security.SecurityElement]

        $imageXml = ''
        if ($showIcon -and $icon -ne '' -and (Test-Path -LiteralPath $icon -PathType Leaf)) {
          $uri = ([Uri]$icon).AbsoluteUri
          $imageXml = '<image placement="appLogoOverride" hint-crop="none" src="' + $esc::Escape($uri) + '"/>'
        }
        $audioXml = ''
        if ($silent) {
          $audioXml = '<audio silent="true"/>'
        }
        $xmlText = '<toast duration="short"><visual><binding template="ToastGeneric"><text>' +
          $esc::Escape($title) + '</text><text>' + $esc::Escape($body) + '</text>' +
          $imageXml + '</binding></visual>' + $audioXml + '</toast>'
        $document = New-Object Windows.Data.Xml.Dom.XmlDocument
        $document.LoadXml($xmlText)
        $toast = [Windows.UI.Notifications.ToastNotification]::new($document)
        $tag = [string]$command.tag
        if ($tag -ne '') {
          if ($tag.Length -gt 16) { $tag = $tag.Substring(0, 16) }
          $toast.Tag = $tag
          $toast.Group = 'dsh-notification'
        }
        $notifier.Show($toast)
        Send-WorkerMessage @{
          type = 'response'; id = $id; ok = $true; setting = $lastSetting
          rendered = @{
            silent = $silent
            hasIcon = ($imageXml -ne '')
            titleLength = $title.Length
            bodyLength = $body.Length
          }
        }
      }
    } else {
      Send-WorkerMessage @{ type = 'response'; id = $id; ok = $false; code = 'UNKNOWN_COMMAND' }
    }
  } catch {
    $code = 'TOAST_FAILED'
    $exceptionName = $_.Exception.GetType().Name
    if ($exceptionName -eq 'UnauthorizedAccessException') { $code = 'NOTIFICATION_DENIED' }
    Send-WorkerMessage @{
      type = 'response'; id = $id; ok = $false; code = $code
      setting = [string]$notifier.Setting
    }
  }
  if ($stopRequested) { break }
}
