param(
  [int]$Port = 8080
)

$Root = [System.IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$Listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $Port)
$Listener.Start()

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".ico"  = "image/x-icon"
}

Write-Host "Server running on all network interfaces:" -ForegroundColor Green
Write-Host "  PC:    http://localhost:$Port/" -ForegroundColor Cyan

$lanIps = [System.Net.Dns]::GetHostAddresses([System.Net.Dns]::GetHostName()) |
  Where-Object { $_.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and $_.ToString() -ne "127.0.0.1" -and -not $_.ToString().StartsWith("169.254.") }
foreach ($ip in $lanIps) {
  Write-Host "  Phone: http://$($ip.ToString()):$Port/" -ForegroundColor Yellow
}

function Send-HttpResponse($Stream, [int]$StatusCode, [string]$StatusText, [string]$ContentType, [byte[]]$Body) {
  $header = "HTTP/1.1 $StatusCode $StatusText`r`nContent-Type: $ContentType`r`nContent-Length: $($Body.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
  $Stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($Body.Length -gt 0) {
    $Stream.Write($Body, 0, $Body.Length)
  }
}

try {
  while ($true) {
    $Client = $Listener.AcceptTcpClient()
    try {
      $Stream = $Client.GetStream()
      $Stream.ReadTimeout = 3000
      $Reader = New-Object System.IO.StreamReader($Stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $RequestLine = $Reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($RequestLine)) {
        $Client.Close()
        continue
      }
      # Drain remaining headers
      while ($true) {
        $line = $Reader.ReadLine()
        if ([string]::IsNullOrEmpty($line)) { break }
      }

      $parts = $RequestLine.Split(' ')
      $rawPath = if ($parts.Length -ge 2) { $parts[1] } else { "/" }
      $cleanPath = ($rawPath -split '\?')[0].TrimStart('/')
      $cleanPath = [System.Uri]::UnescapeDataString($cleanPath)
      if ([string]::IsNullOrWhiteSpace($cleanPath)) { $cleanPath = "index.html" }

      $candidate = Join-Path $Root ($cleanPath -replace '/', '\')
      $fullTarget = [System.IO.Path]::GetFullPath($candidate)

      if (-not $fullTarget.StartsWith($Root) -or -not (Test-Path $fullTarget -PathType Leaf)) {
        $notFound = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
        Send-HttpResponse $Stream 404 "Not Found" "text/plain; charset=utf-8" $notFound
      } else {
        $ext = [System.IO.Path]::GetExtension($fullTarget).ToLowerInvariant()
        $mime = if ($MimeTypes.ContainsKey($ext)) { $MimeTypes[$ext] } else { "application/octet-stream" }
        $bytes = [System.IO.File]::ReadAllBytes($fullTarget)
        Send-HttpResponse $Stream 200 "OK" $mime $bytes
      }
    } catch {
      # Ignore transient socket errors
    } finally {
      $Client.Close()
    }
  }
} finally {
  $Listener.Stop()
}
