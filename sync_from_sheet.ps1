$ErrorActionPreference = "Stop"
$sheetId = "1mNEMJ5JqS_lwe-43PNv1Vk2-nBReDlts57uFDbgz8u4"

$info = gsheets readonly info $sheetId --json | ConvertFrom-Json
$testTabs = @($info.sheets | Where-Object { $_.properties.title -match '^ETS-2026 - Test \d+$' } | Sort-Object { $_.properties.title })

function Find-ColIndex($headers, $patterns, $fallback) {
    for ($i = 0; $i -lt $headers.Count; $i++) {
        $h = "$($headers[$i])".Trim().ToLower()
        foreach ($p in $patterns) {
            if ($h -like "*$p*") { return $i }
        }
    }
    return $fallback
}

foreach ($sh in $testTabs) {
    $title = $sh.properties.title
    if ($title -match 'Test (\d+)$') {
        $num = [int]$matches[1]
    } else { continue }

    $raw = gsheets readonly read $sheetId "'$title'!A1:J1000" --json | ConvertFrom-Json
    $rows = if ($raw -is [array]) { $raw } elseif ($raw.data) { $raw.data } elseif ($raw.rows) { $raw.rows } else { $raw.values }
    if (-not $rows -or $rows.Count -lt 2) { continue }

    $headers = $rows[0]
    $iCheck = 0
    $iStt = Find-ColIndex $headers @("stt") 1
    $iTerm = Find-ColIndex $headers @("từ vựng", "cấu trúc") 2
    $iIpa = Find-ColIndex $headers @("ipa", "phiên âm") 3
    $iPos = Find-ColIndex $headers @("loại từ") 4
    $iLevel = Find-ColIndex $headers @("level", "cefr") 5
    $iMeaning = Find-ColIndex $headers @("nghĩa") 6
    $iNotes = Find-ColIndex $headers @("ghi chú", "ví dụ") 7
    $iPart = Find-ColIndex $headers @("part") 8
    $iQuestion = Find-ColIndex $headers @("câu") 9

    $items = @()
    $totalRows = 0
    for ($rowIdx = 1; $rowIdx -lt $rows.Count; $rowIdx++) {
        $r = $rows[$rowIdx]
        $term = if ($r.Count -gt $iTerm) { "$($r[$iTerm])".Trim() } else { "" }
        if (-not $term) { continue }
        $totalRows++
        $checked = if ($r.Count -gt $iCheck) { "$($r[$iCheck])".Trim().ToUpper() } else { "" }
        if ($checked -eq "FALSE") {
            $sttRaw = if ($r.Count -gt $iStt) { "$($r[$iStt])".Trim() } else { "" }
            $sttVal = if ($sttRaw -match '^\d+$') { [int]$sttRaw } else { $totalRows }
            $items += [PSCustomObject]@{
                stt = $sttVal
                term = $term
                ipa = if ($r.Count -gt $iIpa) { "$($r[$iIpa])" } else { "" }
                pos = if ($r.Count -gt $iPos) { "$($r[$iPos])" } else { "" }
                level = if ($r.Count -gt $iLevel) { "$($r[$iLevel])" } else { "" }
                meaning_vi = if ($r.Count -gt $iMeaning) { "$($r[$iMeaning])" } else { "" }
                notes = if ($r.Count -gt $iNotes) { "$($r[$iNotes])" } else { "" }
                part = if ($r.Count -gt $iPart) { "$($r[$iPart])" } else { "" }
                question = if ($r.Count -gt $iQuestion) { "$($r[$iQuestion])" } else { "" }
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
    Write-Host "Updated src/data/ets2026-test$num.json -> $($items.Count) FALSE items (IPA=$iIpa, POS=$iPos, Level=$iLevel, Meaning=$iMeaning)"
}

$masterKnown = Join-Path (Split-Path $PSScriptRoot -Parent) "known-words.json"
if (Test-Path $masterKnown) {
    Copy-Item -Force $masterKnown (Join-Path $PSScriptRoot "src\data\known-words.json")
    Write-Host "Synced src/data/known-words.json"
}
