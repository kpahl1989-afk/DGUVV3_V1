<#
.SYNOPSIS
    Raeumt den Download-Ordner auf: sortiert Dateien nach Typ in Unterordner
    und verschiebt alte Dateien in den Papierkorb.

.PARAMETER DryRun
    Zeigt nur an, was passieren wuerde, ohne etwas zu veraendern.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File DownloadsAufraeumen.ps1 -DryRun
#>
[CmdletBinding()]
param(
    [switch]$DryRun
)

# ======================= EINSTELLUNGEN =======================

# Dateien, die aelter als so viele Tage sind (letzte Aenderung), kommen in den
# Papierkorb. 0 = nie etwas loeschen, nur sortieren.
$TageBisPapierkorb = 30

# Dateien, die juenger als so viele Minuten sind, werden nicht angefasst
# (z. B. gerade erst heruntergeladen / noch in Benutzung).
$MindestAlterMinuten = 60

# Kategorien: Unterordner-Name => Dateiendungen
$Kategorien = [ordered]@{
    'Bilder'     = @('.jpg','.jpeg','.png','.gif','.bmp','.webp','.svg','.heic','.tif','.tiff','.ico','.raw')
    'Dokumente'  = @('.pdf','.doc','.docx','.odt','.rtf','.txt','.md','.xls','.xlsx','.xlsm','.ods','.csv','.ppt','.pptx','.odp','.epub')
    'Archive'    = @('.zip','.rar','.7z','.tar','.gz','.bz2','.xz','.tgz')
    'Programme'  = @('.exe','.msi','.msix','.appx','.bat','.cmd','.ps1','.iso','.img','.jar')
    'Musik'      = @('.mp3','.wav','.flac','.aac','.ogg','.m4a','.wma')
    'Videos'     = @('.mp4','.mkv','.avi','.mov','.wmv','.webm','.flv','.m4v')
    'Code'       = @('.json','.xml','.html','.htm','.css','.js','.py','.java','.c','.cpp','.cs','.sql','.yml','.yaml')
}
$SonstigesOrdner = 'Sonstiges'

# Unfertige Downloads niemals anfassen
$IgnorierteEndungen = @('.crdownload','.part','.partial','.download','.opdownload','.tmp','.!ut','.aria2')
$IgnorierteNamen    = @('desktop.ini','thumbs.db')

# ==============================================================

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName Microsoft.VisualBasic

function Get-DownloadsOrdner {
    # Beruecksichtigt einen verschobenen Download-Ordner (z. B. auf D:\)
    try {
        $pfad = (Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders' `
                 -Name '{374DE290-123F-4565-9164-39C4925E467B}' -ErrorAction Stop).'{374DE290-123F-4565-9164-39C4925E467B}'
        $pfad = [Environment]::ExpandEnvironmentVariables($pfad)
        if (Test-Path -LiteralPath $pfad) { return $pfad }
    } catch { }
    return (Join-Path $env:USERPROFILE 'Downloads')
}

$logOrdner = Join-Path $env:LOCALAPPDATA 'DownloadsAufraeumer'
New-Item -ItemType Directory -Path $logOrdner -Force | Out-Null
$logDatei = Join-Path $logOrdner 'protokoll.log'

function Write-Log([string]$text) {
    $zeile = '{0}  {1}{2}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $(if ($DryRun) { '[TEST] ' } else { '' }), $text
    Write-Host $zeile
    if (-not $DryRun) { Add-Content -LiteralPath $logDatei -Value $zeile -Encoding UTF8 }
}

function Get-FreierZielpfad([string]$ordner, [string]$name) {
    $ziel = Join-Path $ordner $name
    if (-not (Test-Path -LiteralPath $ziel)) { return $ziel }
    $basis = [IO.Path]::GetFileNameWithoutExtension($name)
    $endung = [IO.Path]::GetExtension($name)
    $i = 2
    do {
        $ziel = Join-Path $ordner ('{0} ({1}){2}' -f $basis, $i, $endung)
        $i++
    } while (Test-Path -LiteralPath $ziel)
    return $ziel
}

function Test-Ignoriert([IO.FileInfo]$datei) {
    if ($IgnorierteNamen -contains $datei.Name.ToLower()) { return $true }
    if ($IgnorierteEndungen -contains $datei.Extension.ToLower()) { return $true }
    if ($datei.Attributes -band [IO.FileAttributes]::Hidden) { return $true }
    # Zugehoerige unfertige Download-Datei vorhanden? (z. B. datei.zip.crdownload)
    foreach ($e in $IgnorierteEndungen) {
        if (Test-Path -LiteralPath ($datei.FullName + $e)) { return $true }
    }
    return $false
}

$downloads = Get-DownloadsOrdner
$jetzt = Get-Date
$verschoben = 0; $geloescht = 0; $fehler = 0

Write-Log "=== Start: $downloads ==="

# ---------- 1) Alte Dateien in den Papierkorb ----------
if ($TageBisPapierkorb -gt 0) {
    $grenze = $jetzt.AddDays(-$TageBisPapierkorb)
    $ordnerZumPruefen = @($downloads) + (@($Kategorien.Keys) + $SonstigesOrdner | ForEach-Object { Join-Path $downloads $_ })

    foreach ($ordner in $ordnerZumPruefen) {
        if (-not (Test-Path -LiteralPath $ordner)) { continue }
        Get-ChildItem -LiteralPath $ordner -File -Force | Where-Object {
            $_.LastWriteTime -lt $grenze -and -not (Test-Ignoriert $_)
        } | ForEach-Object {
            $alt = $_
            try {
                if (-not $DryRun) {
                    [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile(
                        $alt.FullName,
                        [Microsoft.VisualBasic.FileIO.UIOption]::OnlyErrorDialogs,
                        [Microsoft.VisualBasic.FileIO.RecycleOption]::SendToRecycleBin)
                }
                Write-Log "Papierkorb: $($alt.FullName)"
                $geloescht++
            } catch {
                Write-Log "FEHLER beim Loeschen von $($alt.FullName): $($_.Exception.Message)"
                $fehler++
            }
        }
    }
}

# ---------- 2) Neue Dateien sortieren ----------
$mindestZeit = $jetzt.AddMinutes(-$MindestAlterMinuten)

Get-ChildItem -LiteralPath $downloads -File -Force | ForEach-Object {
    $datei = $_
    if (-not (Test-Path -LiteralPath $datei.FullName)) { return }   # schon im Papierkorb
    if (Test-Ignoriert $datei) { return }
    if ($datei.LastWriteTime -gt $mindestZeit) { return }

    $endung = $datei.Extension.ToLower()
    $zielName = $SonstigesOrdner
    foreach ($k in $Kategorien.Keys) {
        if ($Kategorien[$k] -contains $endung) { $zielName = $k; break }
    }
    $zielOrdner = Join-Path $downloads $zielName

    try {
        if (-not $DryRun) {
            New-Item -ItemType Directory -Path $zielOrdner -Force | Out-Null
            $zielPfad = Get-FreierZielpfad $zielOrdner $datei.Name
            Move-Item -LiteralPath $datei.FullName -Destination $zielPfad
        }
        Write-Log "Verschoben: $($datei.Name) -> $zielName\"
        $verschoben++
    } catch {
        # Typisch: Datei ist gerade geoeffnet -> naechstes Mal erneut versuchen
        Write-Log "Uebersprungen (in Benutzung?): $($datei.Name) - $($_.Exception.Message)"
        $fehler++
    }
}

Write-Log "=== Fertig: $verschoben verschoben, $geloescht in Papierkorb, $fehler Probleme ==="

# Protokoll klein halten (letzte 2000 Zeilen)
if (-not $DryRun -and (Test-Path -LiteralPath $logDatei)) {
    $zeilen = Get-Content -LiteralPath $logDatei -Encoding UTF8
    if ($zeilen.Count -gt 2000) {
        $zeilen | Select-Object -Last 2000 | Set-Content -LiteralPath $logDatei -Encoding UTF8
    }
}
