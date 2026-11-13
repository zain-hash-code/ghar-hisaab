# Draws the Ghar Hisaab app icon and writes scripts\ghar-hisaab.ico (16-256 px).
# Run:  powershell -ExecutionPolicy Bypass -File scripts\make-icon.ps1
Add-Type -AssemblyName System.Drawing
$out = Join-Path $PSScriptRoot "ghar-hisaab.ico"

function RoundRect([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  $p
}

function Draw([int]$s) {
  $bmp = New-Object System.Drawing.Bitmap $s, $s
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = "AntiAlias"
  $g.TextRenderingHint = "AntiAliasGridFit"
  $g.Clear([System.Drawing.Color]::Transparent)
  $u = $s / 256.0

  # Tile: app accent blue
  $blue = [System.Drawing.ColorTranslator]::FromHtml("#2a78d6")
  $g.FillPath((New-Object System.Drawing.SolidBrush $blue), (RoundRect (8*$u) (8*$u) (240*$u) (240*$u) (52*$u)))

  # House: white roof + body, door cut out in blue
  $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
  $roof = [System.Drawing.PointF[]]@(
    (New-Object System.Drawing.PointF (36*$u), (122*$u)),
    (New-Object System.Drawing.PointF (128*$u), (44*$u)),
    (New-Object System.Drawing.PointF (220*$u), (122*$u)))
  $g.FillPolygon($white, $roof)
  $g.FillRectangle($white, (62*$u), (112*$u), (132*$u), (96*$u))
  $g.FillPath((New-Object System.Drawing.SolidBrush $blue), (RoundRect (82*$u) (146*$u) (40*$u) (62*$u) (8*$u)))

  # Coin badge: orange with "Rs" (text only where it can be read)
  $orange = [System.Drawing.ColorTranslator]::FromHtml("#eb6834")
  $cx = 186*$u; $cy = 186*$u; $cr = 54*$u
  $g.FillEllipse($white, ($cx - $cr - 8*$u), ($cy - $cr - 8*$u), (2*($cr + 8*$u)), (2*($cr + 8*$u)))
  $g.FillEllipse((New-Object System.Drawing.SolidBrush $orange), ($cx - $cr), ($cy - $cr), (2*$cr), (2*$cr))
  if ($s -ge 32) {
    $font = New-Object System.Drawing.Font "Segoe UI", ([float](40*$u)), ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
    $fmt = New-Object System.Drawing.StringFormat
    $fmt.Alignment = "Center"; $fmt.LineAlignment = "Center"
    $g.DrawString("Rs", $font, $white, (New-Object System.Drawing.RectangleF ($cx - $cr), ($cy - $cr + 2*$u), (2*$cr), (2*$cr)), $fmt)
  }
  $g.Dispose()
  $bmp
}

# Pack PNG-encoded frames into a single .ico
$sizes = 16, 24, 32, 48, 64, 128, 256
$pngs = foreach ($s in $sizes) {
  $b = Draw $s
  $ms = New-Object System.IO.MemoryStream
  $b.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $b.Dispose()
  , $ms.ToArray()
}
$fs = [System.IO.File]::Create($out)
$w = New-Object System.IO.BinaryWriter $fs
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $dim = if ($sizes[$i] -ge 256) { 0 } else { $sizes[$i] }
  $w.Write([byte]$dim); $w.Write([byte]$dim); $w.Write([byte]0); $w.Write([byte]0)
  $w.Write([UInt16]1); $w.Write([UInt16]32)
  $w.Write([UInt32]$pngs[$i].Length); $w.Write([UInt32]$offset)
  $offset += $pngs[$i].Length
}
foreach ($p in $pngs) { $w.Write($p) }
$w.Close()

# Preview for a quick look
$prev = Draw 256
$prev.Save((Join-Path $PSScriptRoot "ghar-hisaab-preview.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$prev.Dispose()
Write-Host "Icon written: $out"
