# JCGG Attendance: helpers, set-up questions, firewall for this Wi-Fi only, start with Windows
param([string]$what = 'setup')
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
function Find-Py {
  $c = @()
  $p = Get-Command py.exe -ErrorAction SilentlyContinue; if ($p) { try { $c += (& py.exe -3 -c 'import sys;print(sys.executable)' 2>$null) } catch {} }
  $c += Get-ChildItem "$env:LOCALAPPDATA\Programs\Python\Python3*\python.exe", "$env:ProgramFiles\Python3*\python.exe" -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | ForEach-Object { $_.FullName }
  $c | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
}
$py = Find-Py
if (-not $py) {
  Write-Host 'Installing Python (free, from Microsoft''s own installer list). This takes 1-2 minutes...'
  winget install --id Python.Python.3.13 -e --scope user --silent --accept-package-agreements --accept-source-agreements
  $py = Find-Py
}
if (-not $py) { Write-Host 'Python could not be installed by itself. Install it from https://www.python.org/downloads/ and open Setup.bat again.'; exit 1 }
$app = Join-Path $here 'jcgg_attendance.py'
if ($what -eq 'check') { & $py $app check; exit }
& $py -m pip install --quiet --disable-pip-version-check segno
& $py $app setup
# phones may reach this PC on one port, from the same network only (Windows asks for a Yes)
Write-Host "`n3. WINDOWS WILL ASK FOR PERMISSION: press Yes (lets the staff phones open the attendance page)"
$fw = "netsh advfirewall firewall delete rule name=`"JCGG Attendance`" >nul & netsh advfirewall firewall add rule name=`"JCGG Attendance`" dir=in action=allow protocol=TCP localport=8788 remoteip=localsubnet profile=any"
try { Start-Process cmd.exe -ArgumentList "/c $fw" -Verb RunAs -Wait -WindowStyle Hidden; netsh advfirewall firewall show rule name="JCGG Attendance" | Out-Null; if ($LASTEXITCODE -eq 0) { Write-Host '   OK' } else { Write-Host '   NOT DONE: open Setup.bat again and press Yes' } } catch { Write-Host '   NOT DONE: open Setup.bat again and press Yes' }
$pyw = Join-Path (Split-Path $py) 'pythonw.exe'; if (-not (Test-Path $pyw)) { $pyw = $py }
$user = "$env:USERDOMAIN\$env:USERNAME"
$act = New-ScheduledTaskAction -Execute $pyw -Argument ('"' + $app + '"') -WorkingDirectory $here
$t1 = New-ScheduledTaskTrigger -AtLogOn -User $user
$t2 = New-ScheduledTaskTrigger -Once -At (Get-Date).Date -RepetitionInterval (New-TimeSpan -Minutes 5)
$set = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
$who = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive
Stop-ScheduledTask -TaskName 'JCGG Attendance' -ErrorAction SilentlyContinue
Get-CimInstance Win32_Process -Filter "Name like 'python%'" | Where-Object { $_.CommandLine -match 'jcgg_attendance\.py"?\s*$' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
$ok = $true
try { Register-ScheduledTask -TaskName 'JCGG Attendance' -Action $act -Trigger @($t1, $t2) -Settings $set -Principal $who -Force -ErrorAction Stop | Out-Null }
catch { try { Register-ScheduledTask -TaskName 'JCGG Attendance' -Action $act -Trigger $t2 -Settings $set -Principal $who -Force -ErrorAction Stop | Out-Null } catch { $ok = $false; Write-Host ('NOT INSTALLED: ' + $_.Exception.Message) } }
if ($ok) { Start-ScheduledTask -TaskName 'JCGG Attendance'; Write-Host "`n4. RUNNING. It starts by itself with Windows. Keep this folder where it is.`n" ; & $py $app check }
