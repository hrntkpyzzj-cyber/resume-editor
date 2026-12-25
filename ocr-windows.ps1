param(
  [Parameter(Mandatory = $true)][string]$Path,
  [Parameter(Mandatory = $true)][string]$Out,
  [string]$Lang = 'zh-Hans-CN'
)

# Windows 自带 OCR：离线识别中文/英文，不上传图片。
$ErrorActionPreference = 'Stop'

function Write-Result($Object) {
  $json = $Object | ConvertTo-Json -Depth 6 -Compress
  $utf8 = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllText($Out, $json, $utf8)
}

try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
  $null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
  $null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime]
  $null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]

  $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
      $_.Name -eq 'AsTask' -and
      $_.GetParameters().Count -eq 1 -and
      $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
    })[0]

  function Await($WinRtTask, $ResultType) {
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    $netTask.Result
  }

  $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($Path)) ([Windows.Storage.StorageFile])
  $stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])

  $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new($Lang))
  if ($null -eq $engine) {
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
  }
  if ($null -eq $engine) {
    throw "系统没有可用的 OCR 语言包（需要中文 OCR，例如 zh-Hans-CN）。"
  }

  $result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
  $width = [double]$decoder.PixelWidth
  $height = [double]$decoder.PixelHeight
  $lines = New-Object System.Collections.ArrayList

  foreach ($line in $result.Lines) {
    $minX = [double]::PositiveInfinity
    $minY = [double]::PositiveInfinity
    $maxX = [double]::NegativeInfinity
    $maxY = [double]::NegativeInfinity
    $wordCount = 0

    foreach ($word in $line.Words) {
      $r = $word.BoundingRect
      if ($r.Width -le 0 -or $r.Height -le 0) { continue }
      $minX = [Math]::Min($minX, [double]$r.X)
      $minY = [Math]::Min($minY, [double]$r.Y)
      $maxX = [Math]::Max($maxX, [double]$r.X + [double]$r.Width)
      $maxY = [Math]::Max($maxY, [double]$r.Y + [double]$r.Height)
      $wordCount++
    }

    if ($wordCount -eq 0) { continue }
    $text = ([string]$line.Text).Trim()
    if (-not $text) { continue }

    [void]$lines.Add([pscustomobject]@{
        text = $text
        x    = [Math]::Round($minX, 2)
        y    = [Math]::Round($minY, 2)
        w    = [Math]::Round(($maxX - $minX), 2)
        h    = [Math]::Round(($maxY - $minY), 2)
      })
  }

  Write-Result ([pscustomobject]@{
      ok       = $true
      engine   = 'windows-ocr'
      language = $engine.RecognizerLanguage.LanguageTag
      width    = [int]$width
      height   = [int]$height
      lineCount = $lines.Count
      lines    = $lines.ToArray()
    })
}
catch {
  try {
    Write-Result ([pscustomobject]@{
        ok    = $false
        error = [string]$_.Exception.Message
      })
  }
  catch {
    # 如果连错误结果都写不出去，仍让进程返回非零退出码。
    [Console]::Error.WriteLine([string]$_.Exception.Message)
  }
  exit 1
}
