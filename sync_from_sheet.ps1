$ErrorActionPreference = "Stop"
$sheetId = "1mNEMJ5JqS_lwe-43PNv1Vk2-nBReDlts57uFDbgz8u4"
$range = "'ETS-2026 - Test 01'!A2:J1000"

$raw = gsheets readonly read $sheetId $range --json | ConvertFrom-Json
$rows = if ($raw -is [array]) { $raw } elseif ($raw.data) { $raw.data } elseif ($raw.rows) { $raw.rows } else { $raw.values }

$items = @()
foreach ($r in $rows) {
    $checked = if ($r.Count -gt 0) { "$($r[0])".Trim().ToUpper() } else { "" }
    if ($checked -eq "FALSE") {
        $items += [PSCustomObject]@{
            stt = if ($r.Count -gt 1) { [int]$r[1] } else { 0 }
            term = if ($r.Count -gt 2) { "$($r[2])" } else { "" }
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
        sheet = "ETS-2026 - Test 01"
        totalInSheet = $rows.Count
        quizCount = $items.Count
        updatedAt = (Get-Date -Format "yyyy-MM-dd HH:mm")
    }
    items = $items
}

$outPath = Join-Path $PSScriptRoot "src\data\ets2026-test1.json"
[System.IO.File]::WriteAllText($outPath, ($payload | ConvertTo-Json -Depth 6), [System.Text.UTF8Encoding]::new($false))
Write-Host "Updated src/data/ets2026-test1.json with $($items.Count) FALSE items (out of $($rows.Count) total)."
