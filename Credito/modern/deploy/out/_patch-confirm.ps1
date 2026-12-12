$ErrorActionPreference = 'Stop'
$root = 'D:\Ebers\GitHub\Credito\modern\Credito.Modern.Web\src'
$files = @(
  'pages\credito\CreditoAprobarPage.tsx',
  'pages\caja\CobroBloquePage.tsx',
  'pages\caja\VerificarPagosPage.tsx',
  'pages\credito\CreditoCondonacionesPage.tsx',
  'pages\credito\TareasPage.tsx',
  'pages\ventas\ListaPreciosPage.tsx',
  'pages\clientes\ClienteMantenerForm.tsx',
  'pages\tesoreria\bovedaoperacionespanel.tsx',
  'pages\informes\CierreGerencialPage.tsx',
  'pages\intranet\AgendaPage.tsx',
  'pages\intranet\AdminComunicadosPage.tsx'
)

foreach ($rel in $files) {
  $path = Join-Path $root $rel
  $c = [IO.File]::ReadAllText($path)
  if ($c -notmatch 'Modal\.confirm\(') {
    Write-Output "SKIP (no confirm) $rel"
    continue
  }
  $c2 = $c.Replace('Modal.confirm(', 'credixConfirm(')
  if ($c2 -notmatch "credixConfirm") { throw "replace failed $rel" }

  if ($c2 -match "from '../../components/credix'") {
    if ($c2 -notmatch "credixConfirm") { }
    if ($c2 -notmatch "\{\s*[^}]*credixConfirm") {
      $c2 = [regex]::Replace(
        $c2,
        "from '(\.\./)+components/credix'",
        {
          param($m)
          # handled below
          $m.Value
        },
        1
      )
      # Insert into existing named import from components/credix
      $c2 = [regex]::Replace(
        $c2,
        "(import\s*\{)([^}]*)(\}\s*from\s*'(\.\./)+components/credix')",
        {
          param($m)
          $head = $m.Groups[1].Value
          $body = $m.Groups[2].Value
          $tail = $m.Groups[3].Value
          if ($body -match 'credixConfirm') { return $m.Value }
          $bodyTrim = $body.TrimEnd()
          if ($bodyTrim -and -not $bodyTrim.EndsWith(',')) { $bodyTrim += ',' }
          return "$head$bodyTrim`n  credixConfirm,$tail"
        },
        1
      )
    }
  } elseif ($c2 -match "from `"../../components/credix`"") {
    # unlikely
  } else {
    # No existing credix import — add one after first import block from antd or react-query
    $importLine = "import { credixConfirm } from '../../components/credix'`r`n"
    if ($rel -like 'pages\clientes\*') {
      $importLine = "import { credixConfirm } from '../../components/credix'`r`n"
    }
    if ($rel -like 'pages\tesoreria\*') {
      $importLine = "import { credixConfirm } from '../../components/credix'`r`n"
    }
    # Detect relative depth — all listed are under pages/* so ../../ is correct
    if ($c2 -notmatch "from '../../components/credix'") {
      $idx = $c2.IndexOf("from 'antd'")
      if ($idx -lt 0) { $idx = $c2.IndexOf('from "antd"') }
      if ($idx -lt 0) { throw "no antd import $rel" }
      # find end of that import statement
      $end = $c2.IndexOf("`n", $idx)
      while ($end -gt 0 -and $c2[$end-1] -ne ';') {
        # multiline import — find closing
        $semi = $c2.IndexOf("`n", $end + 1)
        if ($semi -lt 0) { break }
        $line = $c2.Substring($end + 1, [Math]::Min(120, $c2.Length - $end - 1))
        $end = $semi
        if ($c2.Substring(0, $end).TrimEnd().EndsWith('} from ''antd''') -or $c2.Substring(0, $end) -match "\} from 'antd'") { break }
      }
      # Simpler: insert after first blank line following imports
      if ($c2 -match "(?s)(import .+?\n)(\r?\n)") {
        $c2 = $c2 -replace "(?s)((?:import .+?\r?\n)+)", "`$1$importLine", 1
      } else {
        throw "cannot insert import $rel"
      }
    }
  }

  [IO.File]::WriteAllText($path, $c2)
  Write-Output "OK $rel"
}
