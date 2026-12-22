$ErrorActionPreference = "Stop"
$sheetId = "1mNEMJ5JqS_lwe-43PNv1Vk2-nBReDlts57uFDbgz8u4"

$info = gsheets readonly info $sheetId --json | ConvertFrom-Json
$testTabs = @($info.sheets | Where-Object { $_.properties.title -match '^ETS-2026 - Test \d+$' } | Sort-Object { $_.properties.title })

foreach ($sh in $testTabs) {
    $title = $sh.properties.title
    if ($title -match 'Test (\d+)$') {
        $num = [int]$matches[1]
    } else { continue }

    $raw = gsheets readonly read $sheetId "'$title'!A2:J1000" --json | ConvertFrom-Json
    $rows = if ($raw -is [array]) { $raw } elseif ($raw.data) { $raw.data } elseif ($raw.rows) { $raw.rows } else { $raw.values }

    $items = @()
    $totalRows = 0
    foreach ($r in $rows) {
        $term = if ($r.Count -gt 2) { "$($r[2])".Trim() } else { "" }
        if (-not $term) { continue }
        $totalRows++
        $checked = if ($r.Count -gt 0) { "$($r[0])".Trim().ToUpper() } else { "" }
        if ($checked -eq "FALSE") {
            $sttVal = if ($r.Count -gt 1 -and "$($r[1])" -match '^\d+$') { [int]$r[1] } else { $totalRows }
            $items += [PSCustomObject]@{
                stt = $sttVal
                term = $term
                ipa = if ($r.Count -gt 3) { "$($r[3])" } else { "" }
                pos = if ($r.Count -gt 4) { "$($r[4])" } else { "" }
                level = if ($r.Count -gt 5) { "$($r[5])" } else { "" }
                meaning_vi = if ($r.Count -gt 6) { "$($r[6])" } else { "" }
                notes = if ($r.Count -gt 7) { "$($r[7])" } else { "" }
                part = if ($r.Count -gt 8) { "$($r[8])" } else { "" }
                question = if ($r.Count -gt 9) { "$($r[9])" } else { "" }
            }
        }
    }

    $payload = [PSCustomObject]@{
        meta = [PSCustomObject]@{
            sheet = $title
            totalInSheet = $totalRows
            quizCount = $items.Count
            updatedAt = (Get-Date -Format "yyyy-MM-dd HH:mm")
        }
        items = $items
    }

    $outPath = Join-Path $PSScriptRoot ("src\data\ets2026-test{0}.json" -f $num)
    [System.IO.File]::WriteAllText($outPath, ($payload | ConvertTo-Json -Depth 6), [System.Text.UTF8Encoding]::new($false))
    Write-Host "Updated src/data/ets2026-test$num.json -> $($items.Count) FALSE items (out of $totalRows)"
}
