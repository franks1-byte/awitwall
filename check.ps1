Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type 'using System;using System.Runtime.InteropServices;using System.Text;public class U{public delegate bool P(IntPtr h,IntPtr l);[DllImport("user32.dll")]public static extern bool EnumWindows(P p,IntPtr l);[DllImport("user32.dll")]public static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);[DllImport("user32.dll")]public static extern bool ShowWindow(IntPtr h,int n);[DllImport("user32.dll")]public static extern bool IsWindowVisible(IntPtr h);public static int Hide(uint pid){int n=0;EnumWindows((h,l)=>{uint p;GetWindowThreadProcessId(h,out p);if(p==pid&&IsWindowVisible(h)){ShowWindow(h,0);n++;}return true;},IntPtr.Zero);return n;}}'
$ErrorActionPreference = 'Continue'
New-Item -ItemType Directory -Force test | Out-Null
$b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
function Clear-Desk { (New-Object -ComObject Shell.Application).MinimizeAll(); Start-Sleep 1 }
function Shot($n) { $i = New-Object Drawing.Bitmap $b.Width, $b.Height; $g = [Drawing.Graphics]::FromImage($i); $g.CopyFromScreen($b.Location, [Drawing.Point]::Empty, $b.Size); $i.Save("$pwd\test\$n.png"); $g.Dispose(); $i.Dispose() }
function Procs { (Get-Process AwitWall* | ForEach-Object { "$($_.Id):$($_.MainModule.FileVersionInfo.FileVersion)" }) -join ' ' }

Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime] | Out-Null
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0].MakeGenericMethod([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
function Probe($n) { $k = $asTask.Invoke($null, @([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync())); $k.Wait(5000) | Out-Null; "$(Get-Date -Format HH:mm:ss) $n sees: " + (($k.Result.GetSessions() | ForEach-Object { "$($_.SourceAppUserModelId) $($_.GetPlaybackInfo().PlaybackStatus)" }) -join ', ') }
Clear-Desk
New-Item -ItemType Directory -Force old | Out-Null
Invoke-WebRequest https://github.com/franks1-byte/awitwall/releases/download/v1.1.1/AwitWall.exe -OutFile old\AwitWall.exe
Start-Process old\AwitWall.exe; Start-Sleep 10; "old running: $(Procs)"
Start-Process out\AwitWall.exe; Start-Sleep 12; "after new opened: $(Procs)"; Shot '1-opened'
$app = Get-Process AwitWall | Select-Object -First 1
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
function Press($name) { $w = [Windows.Automation.AutomationElement]::RootElement.FindFirst('Children', (New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::NameProperty, 'AwitWall'))); if (-not $w) { "no window for $name"; return }; $e = $w.FindFirst('Descendants', (New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::NameProperty, $name))); if (-not $e) { "no button $name"; return }; $e.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke(); "pressed $name" }
Press 'Show a preview on my desktop'; Start-Sleep 3; Shot '2-preview3s'; Start-Sleep 7; Shot '3-preview10s'; Start-Sleep 10; Shot '4-after-preview'
Start-Process out\AwitWall.exe; Start-Sleep 5; "after second open: $(Procs)"; Shot '5-opened-again'
Press 'Close window'; Start-Sleep 2; "after close: $(Procs)"
"hidden from outside: $([U]::Hide($app.Id))"
Stop-Process -Name AwitWall -Force; Start-Sleep 1
$f = "$env:APPDATA\AwitWall\settings.json"; $j = Get-Content $f | ConvertFrom-Json; $j.AnyPlayer = $true; $j | ConvertTo-Json | Set-Content $f
"run key: $((Get-ItemProperty HKCU:\Software\Microsoft\Windows\CurrentVersion\Run).AwitWall)"
Start-Process out\AwitWall.exe -ArgumentList '--startup'; Start-Sleep 10
$app = Get-Process AwitWall | Select-Object -First 1; "hidden from outside: $([U]::Hide($app.Id))"; Clear-Desk; Shot '6-quiet-start'
[Windows.Media.Playback.MediaPlayer,Windows.Media,ContentType=WindowsRuntime] | Out-Null
$mp = New-Object Windows.Media.Playback.MediaPlayer; $mp.CommandManager.IsEnabled = $false
$c = $mp.SystemMediaTransportControls; $c.IsEnabled = $true; $c.IsPlayEnabled = $true; $c.IsPauseEnabled = $true
$c.DisplayUpdater.Type = [Windows.Media.MediaPlaybackType,Windows.Media,ContentType=WindowsRuntime]::Music
$c.DisplayUpdater.MusicProperties.Title = 'Yellow'; $c.DisplayUpdater.MusicProperties.Artist = 'Coldplay'; $c.DisplayUpdater.MusicProperties.AlbumTitle = 'Parachutes'; $c.DisplayUpdater.Update()
$t = New-Object Windows.Media.SystemMediaTransportControlsTimelineProperties
$t.StartTime = 0; $t.EndTime = [TimeSpan]::FromSeconds(267); $t.Position = [TimeSpan]::FromSeconds(33)
$c.PlaybackStatus = 'Playing'; $c.UpdateTimelineProperties($t); Start-Sleep 5; Shot '6b-play5s'; Probe 'playing'; "status: $($c.PlaybackStatus) enabled: $($c.IsEnabled)"; Get-Content "$env:LOCALAPPDATA\AwitWall\log.txt" -Tail 4; $c.DisplayUpdater.Update(); Start-Sleep 9; Shot '7-playing'; Probe 'playing2'
$c.PlaybackStatus = 'Paused'; Start-Sleep 7; Shot '8-paused'; Probe 'paused'
Start-Process out\AwitWall.exe; Start-Sleep 3; Press 'Exit AwitWall'; Start-Sleep 3; "after exit: [$(Procs)]"
Get-Content "$env:LOCALAPPDATA\AwitWall\log.txt"
$files = Get-ChildItem test\*.png | Sort-Object Name
$sheet = New-Object Drawing.Bitmap 1800, 1040; $g = [Drawing.Graphics]::FromImage($sheet); $n = 0
foreach ($x in $files) { $i = [Drawing.Image]::FromFile($x.FullName); $g.DrawImage($i, ($n % 4) * 450, [math]::Floor($n / 4) * 345, 445, 334); $i.Dispose(); $n++ }
$sheet.Save("$pwd\sheet.jpg", [Drawing.Imaging.ImageFormat]::Jpeg)
$s = [Convert]::ToBase64String([IO.File]::ReadAllBytes("$pwd\sheet.jpg"))
for ($k = 0; $k -lt $s.Length; $k += 2000) { 'IMG:' + $s.Substring($k, [math]::Min(2000, $s.Length - $k)) }
