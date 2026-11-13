# Creates a "Ghar Hisaab" shortcut on the desktop that runs start.bat.
# Run once:  powershell -ExecutionPolicy Bypass -File scripts\create-shortcut.ps1
$root = Split-Path -Parent $PSScriptRoot
$desktop = [Environment]::GetFolderPath("Desktop")
$shell = New-Object -ComObject WScript.Shell
$lnk = $shell.CreateShortcut((Join-Path $desktop "Ghar Hisaab.lnk"))
$lnk.TargetPath = Join-Path $root "start.bat"
$lnk.WorkingDirectory = $root
$lnk.WindowStyle = 7
$lnk.Description = "Home construction expense tracker"
$icon = Join-Path $PSScriptRoot "ghar-hisaab.ico"
if (-not (Test-Path $icon)) { & (Join-Path $PSScriptRoot "make-icon.ps1") }
$lnk.IconLocation = "$icon,0"
$lnk.Save()
Write-Host "Shortcut created on the desktop: Ghar Hisaab"
