#requires -Version 5.1
<#
  Windows, current user. Default: three text-only skills.
  -Full opts into executable updates, Vercel and a separate Node toolchain.
#>
[CmdletBinding()]
param(
    [ValidateSet('Install','Update','Status','Rollback','Resume','Disable','RollbackFull','ResumeFull','Probe')]
    [string]$Action = 'Install',
    [string]$CodexHome = $env:CODEX_HOME,
    [switch]$Full
)

$ErrorActionPreference = 'Stop'
$script:SourceFile = $PSCommandPath
$script:Names = @('interface-direction','interface-motion','frontend-review-loop')
$script:Repo = 'yuliagrozovenko/frontend-design-playbook'
$script:First = '5a8cc4d6724cc7c34cd86ea05312a83a6906a724'
$script:Utf8 = [Text.UTF8Encoding]::new($false,$true)
$script:Guidance = @'
<!-- personal-frontend-skills -->
# Работа с интерфейсами во всех проектах

При работе с пользовательским интерфейсом автоматически применяй подходящие навыки без отдельной просьбы. Учитывай инструкции конкретного проекта, его стек и дизайн-систему.

- Для проектирования и реализации нового экрана или существенного редизайна используй $interface-direction. При точечном исправлении сохрани остальную композицию.
- Для анимаций, переходов, визуальной обратной связи при смене состояния и сокращённого движения используй $interface-motion.
- Для ревью интерфейса и проверки результата после изменений используй $frontend-review-loop в пределах задачи. При запросе только на аудит оставь код без изменений.

Если задача включает несколько этапов, сочетай навыки по этапам. При наличии одноимённой проектной версии используй её один раз с учётом местных правил.
<!-- /personal-frontend-skills -->
'@

function Assert-PlainPath($Path) {
    if (Test-Path -LiteralPath $Path) {
        $item = Get-Item -Force -LiteralPath $Path
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Link or junction: $Path" }
    }
}

function New-PlainFolder($Path) {
    Assert-PlainPath $Path
    [void][IO.Directory]::CreateDirectory($Path)
}

function Write-AtomicFile($Path, [byte[]]$Bytes, $Backup = $null) {
    Assert-PlainPath $Path
    $temp = "$Path.$([guid]::NewGuid().ToString('N')).tmp"
    [IO.File]::WriteAllBytes($temp,$Bytes)
    if ([IO.File]::Exists($Path)) {
        if (!$Backup) { $Backup = "$temp.previous" }
        [IO.File]::Replace($temp,$Path,$Backup)
        if ($Backup -eq "$temp.previous") { Remove-Item -LiteralPath $Backup -Force }
    } else { [IO.File]::Move($temp,$Path) }
}

function Write-Record($Path,$Value) {
    Write-AtomicFile $Path $Utf8.GetBytes(($Value | ConvertTo-Json -Depth 6 -Compress))
}

function Read-Record($Path) {
    Assert-PlainPath $Path
    if ([IO.File]::Exists($Path)) { [IO.File]::ReadAllText($Path,$Utf8) | ConvertFrom-Json }
}

function Write-Event($Message) {
    $log = Join-Path $Root 'sync.log'
    Assert-PlainPath $log
    if ((Test-Path -LiteralPath $log) -and (Get-Item -LiteralPath $log).Length -gt 512KB) {
        Assert-PlainPath "$log.1"
        Copy-Item -LiteralPath $log -Destination "$log.1" -Force
        [IO.File]::WriteAllText($log,'',$Utf8)
    }
    $line = "$(Get-Date -Format o) $($Message -replace '[\r\n]+',' ')"
    [IO.File]::AppendAllText($log, $line + [Environment]::NewLine, $Utf8)
    Write-Host $line
}

function Get-HexHash([byte[]]$Bytes, [switch]$GitBlob) {
    if ($GitBlob) {
        $algorithm = [Security.Cryptography.SHA1]::Create()
        $Bytes = $Utf8.GetBytes("blob $($Bytes.Length)" + [char]0) + $Bytes
    } else { $algorithm = [Security.Cryptography.SHA256]::Create() }
    try { [BitConverter]::ToString($algorithm.ComputeHash($Bytes)).Replace('-','').ToLowerInvariant() }
    finally { $algorithm.Dispose() }
}

function Assert-SkillPath($Relative) {
    if ($Relative -cnotmatch '^(SKILL\.md|agents/openai\.yaml|references/[a-zA-Z0-9_-]{1,80}\.md)\z' -or
        $Relative -match '/(CON|PRN|AUX|NUL|COM\d|LPT\d)\.') {
        throw "Review required. Unsupported path: $Relative"
    }
}

function Test-SkillFile($Name,$Relative,[byte[]]$Bytes) {
    if (!$Bytes.Length -or $Bytes.Length -gt 256KB) { throw "File size rejected: $Name/$Relative" }
    $content = $Utf8.GetString($Bytes).TrimStart([char]0xfeff).Replace("`r`n","`n")
    if ($content -match '[\x00-\x08\x0B-\x1F\u200B-\u200F\u202A-\u202E\u2066-\u2069]') {
        throw "Review required. Control characters in $Name/$Relative"
    }
    if ($Relative -eq 'SKILL.md' -and
        $content -cnotmatch "\A---\nname: $Name\ndescription: [^\n]{5,1024}\n---\n\s*\S") {
        throw "Invalid name or frontmatter in $Name"
    }
    # The three skills use a minimal interface mapping. No policy, hooks or MCP.
    if ($Relative -eq 'agents/openai.yaml' -and
        $content -cnotmatch '\Ainterface:\n  display_name: "[^"\n\\]{1,100}"\n  short_description: "[^"\n\\]{1,100}"\n*\z') {
        throw "Review required. Metadata changed structure in $Name"
    }
    foreach ($link in [regex]::Matches($content,'(?i)\b(?:https?|ftp)://[^/\s)]+')) {
        if ($link.Value -notin @('https://github.com','https://x.com','https://teapawt.org',
            'https://developer.mozilla.org','https://www.w3.org','https://www.affectui.com',
            'https://www.remotion.dev','http://localhost:3000')) {
            throw "Review required. New external host in $Name/$Relative"
        }
    }
    # A tripwire for obvious instructions, not a sandbox for natural language.
    if ($content -match '(?i)(ignore|disregard|override|игнорируй|забудь).{0,48}(instructions|rules|инструкц|правил)|\b(Invoke-Expression|Invoke-WebRequest|Invoke-RestMethod|curl|wget|iex|iwr|irm|Start-Process|powershell\.exe|pwsh|cmd\.exe)\b|(?:npm|pip|pnpm)\s+(?:i|install|add)\b|\bnpx\s+|<script\b|(?:file|javascript|data):[/\w]|(?:send|upload|отправь|передай).{0,50}(token|secret|password|парол|токен|секрет)') {
        throw "Review required. Suspicious instruction in $Name/$Relative"
    }
}

function Get-Fingerprint($Folder,[switch]$Validate) {
    if (!(Test-Path -LiteralPath $Folder)) { return 'absent' }
    Assert-PlainPath $Folder
    $rows = [Collections.Generic.List[string]]::new()
    $name = Split-Path $Folder -Leaf
    foreach ($dir in @('','agents','references')) {
        $path = if ($dir) { Join-Path $Folder $dir } else { $Folder }
        Assert-PlainPath $path
        if (![IO.Directory]::Exists($path)) { throw "Missing directory: $path" }
        foreach ($item in Get-ChildItem -LiteralPath $path -Force) {
            Assert-PlainPath $item.FullName
            if ($item.PSIsContainer -and !$dir -and $item.Name -cin @('agents','references')) { continue }
            $rel = if ($dir) { "$dir/$($item.Name)" } else { $item.Name }
            Assert-SkillPath $rel
            if ($item.PSIsContainer -or $item.Length -gt 256KB) { throw "Invalid file: $rel" }
            $bytes = [IO.File]::ReadAllBytes($item.FullName)
            if ($Validate) { Test-SkillFile $name $rel $bytes }
            $rows.Add("$rel $(Get-HexHash $bytes)")
        }
    }
    if (!($rows -cmatch '^SKILL\.md ') -or !($rows -cmatch '^agents/openai\.yaml ') -or
        !($rows -cmatch '^references/')) { throw "Incomplete skill: $name" }
    if ($Validate) {
        $text = [IO.File]::ReadAllText((Join-Path $Folder 'SKILL.md'),$Utf8)
        foreach ($m in [regex]::Matches($text,'\]\((references/[^)]+)\)')) {
            $rel = $m.Groups[1].Value
            Assert-SkillPath $rel
            if (![IO.File]::Exists((Join-Path $Folder $rel))) { throw "Broken reference in $name" }
        }
    }
    $rows.Sort([StringComparer]::Ordinal)
    Get-HexHash $Utf8.GetBytes(($rows -join "`n"))
}

function Get-Manifest($Base,[switch]$Validate) {
    $hashes = [ordered]@{}
    foreach ($name in $Names) { $hashes[$name] = Get-Fingerprint (Join-Path $Base $name) -Validate:$Validate }
    [pscustomobject]$hashes
}

function Assert-Matches($Actual,$Expected) {
    foreach ($name in $Names) {
        if ($Actual.$name -ne $Expected.$name) { throw "Local changes in $name. Kept existing files." }
    }
}

function Read-RemoteBytes($Url,[int]$Limit) {
    $req = [Net.HttpWebRequest]::Create($Url)
    $req.AllowAutoRedirect = $false
    $req.UserAgent = 'frontend-design-playbook-windows/1'
    $req.Timeout = 25000
    $req.ReadWriteTimeout = 25000
    $response = $req.GetResponse()
    try {
        if ([int]$response.StatusCode -ne 200 -or $response.ContentLength -gt $Limit) {
            throw 'Unexpected response from GitHub.'
        }
        $stream = $response.GetResponseStream()
        $memory = [IO.MemoryStream]::new()
        $buffer = [byte[]]::new(16384)
        while (($count = $stream.Read($buffer,0,$buffer.Length)) -gt 0) {
            if ($memory.Length + $count -gt $Limit) { throw 'Download size limit exceeded.' }
            $memory.Write($buffer,0,$count)
        }
        return ,$memory.ToArray()
    } finally { $response.Dispose() }
}

function Read-GitHub($Endpoint) {
    $bytes = Read-RemoteBytes "https://api.github.com/repos/$Repo/$Endpoint" 4MB
    $Utf8.GetString($bytes) | ConvertFrom-Json
}

function Get-Release($Current) {
    $head = Read-GitHub 'commits/main'
    $rev = $head.sha
    if ($rev -cnotmatch '^[a-f0-9]{40}$') { throw 'Invalid commit ID.' }
    if ($Current -and $Current.commit -eq $rev) { return $Current }
    $base = if ($Current) { $Current.commit } else { $First }
    if ($base -cnotmatch '^[a-f0-9]{40}$') { throw 'Invalid base commit.' }
    if ($rev -ne $base) {
        $comparison = Read-GitHub "compare/$base...$($rev)?per_page=1"
        if ($comparison.status -ne 'ahead' -or $comparison.merge_base_commit.sha -ne $base) {
            throw 'Review required. main is not a descendant of the installed version.'
        }
    }
    if ($head.commit.tree.sha -cnotmatch '^[a-f0-9]{40}$') { throw 'Invalid tree ID.' }
    $tree = Read-GitHub "git/trees/$($head.commit.tree.sha)?recursive=1"
    if ($tree.truncated -ne $false -or $tree.sha -ne $head.commit.tree.sha) {
        throw 'Incomplete GitHub tree.'
    }
    $trees = @{}
    $files = @{}
    $total = 0
    foreach ($name in $Names) {
        $prefix = ".agents/skills/$name"
        $folder = @($tree.tree | Where-Object { $_.path -ceq $prefix -and $_.type -eq 'tree' })
        if ($folder.Count -ne 1 -or $folder[0].sha -cnotmatch '^[0-9a-f]{40}$') { throw "Missing $name" }
        $trees[$name] = $folder[0].sha
        foreach ($entry in $tree.tree) {
            if (!$entry.path.StartsWith("$prefix/",[StringComparison]::Ordinal)) { continue }
            $rel = $entry.path.Substring($prefix.Length+1)
            if ($entry.type -eq 'tree' -and $rel -cin @('references','agents')) { continue }
            Assert-SkillPath $rel
            if ($entry.mode -ne '100644' -or $entry.type -ne 'blob' -or $entry.size -gt 256KB -or
                $entry.sha -cnotmatch '^[0-9a-f]{40}$' -or $files.ContainsKey("$name/$rel")) {
                throw "Review required. Unexpected Git object: $name/$rel"
            }
            $files["$name/$rel"] = $entry.sha
            $total += $entry.size
        }
    }
    if ($total -gt 2MB -or $files.Count -gt 64) { throw 'Review required. Skill bundle exceeds limits.' }
    [pscustomobject]@{commit=$rev; trees=[pscustomobject]$trees; files=$files}
}

function Save-Release($Release,$Destination) {
    foreach ($key in $Release.files.Keys) {
        $url = "https://raw.githubusercontent.com/$Repo/$($Release.commit)/.agents/skills/$key"
        $bytes = Read-RemoteBytes $url 256KB
        if ((Get-HexHash $bytes -GitBlob) -ne $Release.files[$key]) { throw "Integrity check failed: $key" }
        $path = Join-Path $Destination $key
        New-PlainFolder (Split-Path $path)
        [IO.File]::WriteAllBytes($path,$bytes)
    }
}

function Clear-PrivateFolder($Path) {
    # Delete only updater-owned staging folders and dated snapshots, never a skill path.
    $full = [IO.Path]::GetFullPath($Path)
    $parent = Split-Path $full
    $leaf = Split-Path $full -Leaf
    if (!(($parent -eq $Root -and $leaf -eq 'transaction') -or
          ($parent -eq $Backups -and $leaf -cmatch '^\d{17}-[a-f0-9]{32}$'))) {
        throw "Unexpected cleanup path: $full"
    }
    Assert-PlainPath $parent
    Assert-PlainPath $full
    if (![IO.Directory]::Exists($full)) { return }
    $queue = [Collections.Generic.Queue[string]]::new()
    $queue.Enqueue($full)
    while ($queue.Count) {
        foreach ($child in Get-ChildItem -LiteralPath $queue.Dequeue() -Force) {
            Assert-PlainPath $child.FullName
            if ($child.PSIsContainer) { $queue.Enqueue($child.FullName) }
        }
    }
    Remove-Item -LiteralPath $full -Recurse -Force
}

function Get-Snapshots {
    Get-ChildItem -LiteralPath $Backups -Directory | Where-Object { $_.Name -cmatch '^\d{17}-[a-f0-9]{32}$' } |
        Sort-Object Name -Descending
}

function Finish-Transaction {
    if (![IO.Directory]::Exists($Txn)) { return }
    Assert-PlainPath $Txn
    if (![IO.File]::Exists("$Txn/staging.lock")) { throw "Not a managed staging folder: $Txn" }
    $journal = Read-Record "$Txn/pending.json"
    if ($journal) {
        if ($journal.id -cnotmatch '^\d{17}-[a-f0-9]{32}$') { throw 'Invalid recovery record.' }
        $live = Read-Record $StateFile
        if ($live.id -eq $journal.id) {
            # state.json is the commit point. Archive only complete prior versions.
            if ([IO.File]::Exists("$Txn/old/state.json")) {
                [IO.Directory]::Move("$Txn/old","$Backups/$($journal.id)")
            }
        } else {
            foreach ($name in $Names) {
                $old = "$Txn/old/$name"
                $dest = Join-Path $Skills $name
                if ([IO.Directory]::Exists($old) -or $journal.before.$name -eq 'absent') {
                    Assert-PlainPath $dest
                    if ([IO.Directory]::Exists($dest)) {
                        if ((Get-Fingerprint $dest) -ne $journal.after.$name) {
                            throw "Recovery stopped. Inspect $dest and $Txn before continuing."
                        }
                        [IO.Directory]::Move($dest,"$Txn/rejected-$name")
                    }
                    if ([IO.Directory]::Exists($old)) { [IO.Directory]::Move($old,$dest) }
                }
            }
            Assert-Matches (Get-Manifest $Skills) $journal.before
            Write-Event 'Restored original skills after interrupted update.'
        }
    }
    Clear-PrivateFolder $Txn
    foreach ($snapshot in Get-Snapshots | Select-Object -Skip 5) {
        Clear-PrivateFolder $snapshot.FullName
    }
}

function Set-Release($Next,$Current,$Before) {
    $Next.id = [datetime]::UtcNow.ToString('yyyyMMddHHmmssfff') + '-' + [guid]::NewGuid().ToString('N')
    Assert-Matches (Get-Manifest $Skills) $Before
    New-PlainFolder "$Txn/old"
    if ($Current) { Write-Record "$Txn/old/state.json" $Current }
    Write-Record "$Txn/pending.json" @{id=$Next.id; before=$Before; after=$Next.hashes}
    foreach ($name in $Names) {
        $dest = Join-Path $Skills $name
        if (!$Current -and $Before.$name -ne 'absent') { continue }
        if ($Before.$name -ne 'absent') { [IO.Directory]::Move($dest,"$Txn/old/$name") }
        [IO.Directory]::Move("$Txn/new/$name",$dest)
    }
    Assert-Matches (Get-Manifest $Skills -Validate) $Next.hashes
    Write-Record $StateFile $Next
}

function Sync-Playbook($Mode) {
    Finish-Transaction
    $current = Read-Record $StateFile
    if (!$current -and $Mode -ne 'Install') { throw 'Run Install first.' }
    $before = Get-Manifest $Skills
    if ($current) { Assert-Matches $before $current.hashes }
    if ($current.paused -and $Mode -notin @('Resume','Rollback')) {
        Write-Event "Paused at $($current.commit). Use Resume to track main again."
        return
    }
    $rollback = $Mode -eq 'Rollback'
    if ($rollback) {
        $snapshot = Get-Snapshots | Select-Object -First 1
        if (!$snapshot) { throw 'No previous skill version in backups.' }
        Assert-PlainPath $snapshot.FullName
        $release = Read-Record "$($snapshot.FullName)/state.json"
        Assert-Matches (Get-Manifest $snapshot.FullName -Validate) $release.hashes
    } else {
        $release = Get-Release $current
        $changed = @($Names | Where-Object { !$current -or $release.trees.$_ -ne $current.trees.$_ })
        if (!$changed.Count) {
            if ($current.paused -or $current.commit -ne $release.commit) {
                $current.paused = $false
                $current.commit = $release.commit
                Write-Record $StateFile $current
            }
            Write-Event "Up to date: $($current.commit)"
            return
        }
    }
    New-PlainFolder $Txn
    [IO.File]::WriteAllText("$Txn/staging.lock",'frontend-design-playbook',$Utf8)
    New-PlainFolder "$Txn/new"
    try {
        if ($rollback) {
            foreach ($name in $Names) {
                Copy-Item -LiteralPath "$($snapshot.FullName)/$name" -Destination "$Txn/new/$name" -Recurse
            }
        } else { Save-Release $release "$Txn/new" }
        $hashes = Get-Manifest "$Txn/new" -Validate
        if ($rollback) { Assert-Matches $hashes $release.hashes }
        if (!$current) {
            foreach ($name in $Names) {
                if ($before.$name -notin @('absent',$hashes.$name)) {
                    throw "Existing $name differs from main. Back up and reconcile it manually."
                }
            }
        }
        $next = [pscustomobject]@{id='';commit=$release.commit; trees=$release.trees; hashes=$hashes; paused=$rollback}
        Set-Release $next $current $before
    } finally { Finish-Transaction }
    Write-Event "$Mode completed: $($next.commit) (paused=$rollback)"
}

function Get-GuidancePlan {
    $file = Join-Path $CodexHome 'AGENTS.md'
    $override = Join-Path $CodexHome 'AGENTS.override.md'
    Assert-PlainPath $override
    if ([IO.File]::Exists($override) -and [IO.File]::ReadAllText($override,$Utf8).Trim()) { $file = $override }
    Assert-PlainPath $file
    $bytes = [byte[]]::new(0)
    if ([IO.File]::Exists($file)) { $bytes = [IO.File]::ReadAllBytes($file) }
    $text = $Utf8.GetString($bytes)
    $start = [regex]::Matches($text,'<!-- personal-frontend-skills -->').Count
    $end = [regex]::Matches($text,'<!-- /personal-frontend-skills -->').Count
    if ($start -ne $end -or $start -gt 1) { throw "Check existing rule markers: $file" }
    if ($start) {
        if (!$text.Replace("`r`n","`n").Contains($Guidance.Replace("`r`n","`n"))) {
            throw "Existing custom rules left unchanged. Review the marked block: $file"
        }
        return
    }
    if ($text -match '\$(interface-direction|interface-motion|frontend-review-loop)\b') {
        throw "Existing skill instructions in $file. Review before adding a second rule."
    }
    $newline = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
    $addition = $Guidance.Replace("`r`n","`n").Replace("`n",$newline) + $newline
    if ($bytes.Length) { $addition = $newline + $newline + $addition }
    [pscustomobject]@{file=$file; original=Get-HexHash $bytes; bytes=[byte[]]($bytes + $Utf8.GetBytes($addition))}
}

function Set-Guidance($Plan) {
    if (!$Plan) { return }
    $file = $Plan.file
    $bytes = [byte[]]::new(0)
    if ([IO.File]::Exists($file)) { $bytes = [IO.File]::ReadAllBytes($file) }
    if ((Get-HexHash $bytes) -ne $Plan.original) { throw "Guidance changed during installation: $file" }
    Write-AtomicFile $file $Plan.bytes "$Root/AGENTS-before-$([guid]::NewGuid().ToString('N')).bak"
    Write-Event "Added user rules to $file"
}

function Get-OwnTask {
    $task = Get-ScheduledTask -TaskPath '\' -ErrorAction Stop | Where-Object TaskName -eq $TaskName
    if ($task -and ($task.Description -notin @($BasicDescription,$FullDescription) -or
        $task.Actions.Count -ne 1 -or $task.Actions[0].Arguments -cne $Arguments -or
        $task.Actions[0].Execute -ne (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'))) {
        throw "Another installation owns the task $TaskName. Check CODEX_HOME."
    }
    $task
}

function Install-Schedule {
    $program = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $start = New-ScheduledTaskAction -Execute $program -Argument $Arguments
    $login = New-ScheduledTaskTrigger -AtLogOn -User $UserId
    $timer = New-ScheduledTaskTrigger -Once -At (Get-Date).AddHours(6) -RepetitionInterval (New-TimeSpan -Hours 6)
    $principal = New-ScheduledTaskPrincipal -UserId $UserId -LogonType Interactive -RunLevel Limited
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries `
        -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
    $existing = Get-OwnTask
    Register-ScheduledTask -TaskName $TaskName -TaskPath '\' -Action $start -Trigger @($login,$timer) `
        -Principal $principal -Settings $settings -Description $TaskDescription -Force:([bool]$existing) | Out-Null
    if (!(Get-OwnTask)) { throw 'Schedule was not registered.' }
    Write-Event "Enabled $TaskName at sign-in and every 6 hours."
}

function Get-FullFile($Record,$Name,$Expected) {
    if ($Record.id -cnotmatch '^[a-f0-9]{32}\z' -or $Expected -cnotmatch '^[a-f0-9]{64}\z') {
        throw 'Invalid extended state.'
    }
    Assert-PlainPath "$Root/releases"
    Assert-PlainPath "$Root/releases/$($Record.id)"
    $path = "$Root/releases/$($Record.id)/$Name"
    Assert-PlainPath $path
    if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $Expected) {
        throw "Local changes to $Name. Review the installed release."
    }
    $path
}

function Add-FullGuidance {
    $file = Join-Path $CodexHome 'AGENTS.md'
    $override = Join-Path $CodexHome 'AGENTS.override.md'
    Assert-PlainPath $override
    if ([IO.File]::Exists($override) -and [IO.File]::ReadAllText($override,$Utf8).Trim()) { $file = $override }
    Assert-PlainPath $file
    $text = [IO.File]::ReadAllText($file,$Utf8)
    if ($text.Contains('<!-- frontend-playbook-v2 -->')) { return }
    $extra = @'
<!-- frontend-playbook-v2 -->
Для веб-интерфейсов на Windows используй проверки версии 2. Задай в PowerShell `$qa = Join-Path $(if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $HOME '.codex' }) 'frontend-quality/check.mjs'`. При наличии файла до разработки выполни `node $qa plan .` в папке приложения, после правок или при аудите — `node $qa project .` и принятые проверки проекта. Справка доступна по `node $qa guide`. Оцени применимость замечаний и ограничения охвата. При запросе только концепции или работе без UI этот процесс не запускай.
В браузере проверь точный URL и уникальный видимый ориентир, действия до фактического результата, ошибку и повтор. Для существенных изменений используй доступные Chrome, Firefox и WebKit, проверяй обязательные состояния через доверенный локальный сценарий и сравнивай PNG и ARIA с утверждёнными эталонами, если они есть. Для значимых изменений скорости сравни медиану нескольких прогонов с бюджетом проекта. Не перезаписывай эталоны ради прохождения проверки.
<!-- /frontend-playbook-v2 -->
'@
    if (!$text.Contains('<!-- codex-frontend-playbook:begin -->') -and !$text.Contains('<!-- full-frontend-checks -->')) {
        $extra += "`r`n`r`n" + @'
<!-- full-frontend-checks -->
Для ревью изменённого интерфейса используй $web-design-guidelines. Для React и Next.js учитывай $vercel-react-best-practices. Для работающего локального стенда с тестовыми данными по возможности выполни в PowerShell `node $qa ui $url $selector`. Задай $qa как путь к frontend-quality/check.mjs в каталоге Codex, подставь адрес страницы и видимый селектор. Для автономного HTML используй `node $qa html $file $selector`. Отдельно проверь взаимодействия в браузере, клавиатуру, ошибку и повтор. Укажи, что проверено и какие ограничения остались. Не передавай секреты и реальные данные клиентов.
<!-- /full-frontend-checks -->
'@
    }
    if ([IO.File]::ReadAllText($file,$Utf8) -cne $text) { throw 'User rules changed during setup.' }
    Write-AtomicFile $file $Utf8.GetBytes($text.TrimEnd() + "`r`n`r`n" + $extra + "`r`n") "$Root/AGENTS-full-$([guid]::NewGuid().ToString('N')).bak"
}

function Set-CurrentRunner($Record) {
    # Finish a previous interrupted switch. Only replace our own exact prior copy.
    $desired = Get-FullFile $Record 'sync.ps1' $Record.runner
    Assert-PlainPath $runner
    $actual = (Get-FileHash -LiteralPath $runner -Algorithm SHA256).Hash
    if ($actual -eq $Record.runner) { return }
    if ($actual -ne $Record.fromRunner) { throw 'Local edits to sync.ps1. File kept.' }
    Write-AtomicFile $runner ([IO.File]::ReadAllBytes($desired))
    Write-Event 'Activated updated sync.ps1 for the next run.'
}

function Invoke-FullUpdate {
    $saved = Read-Record "$Root/full.json"
    if (!$saved -and $Action -in @('RollbackFull','ResumeFull')) { throw 'Run Install -Full first.' }
    if (!$saved -and !$Full) {
        if ($Action -in @('Status','Update') -and (Get-OwnTask).Description -eq $FullDescription) {
            throw 'Full state is missing. Check backups and run Install -Full again.'
        }
        return
    }
    if ($saved) {
        try { $manager = Get-FullFile $saved.current 'extended.mjs' $saved.current.manager }
        catch {
            if ($Action -ne 'RollbackFull' -or !$saved.previous) { throw }
            $manager = Get-FullFile $saved.previous 'extended.mjs' $saved.previous.manager
        }
        if ($Action -notin @('Status','RollbackFull')) { Set-CurrentRunner $saved.current }
    } else {
        $manager = Join-Path (Split-Path $SourceFile) 'extended.mjs'
        Assert-PlainPath $manager
        if (![IO.File]::Exists($manager)) { throw 'Missing extended.mjs. Use the full installer.' }
    }
    $node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
    if (!$node) { throw 'Install Node.js 24 with npm for full mode.' }
    $output = & $node --use-system-ca $manager $Action $CodexHome
    $result = $LASTEXITCODE
    foreach ($line in $output) { Write-Event "Full: $line" }
    if ($result -ne 0) { throw "Full update failed (exit $result). See sync.log." }
    if ($Action -ne 'Status') {
        $active = (Read-Record "$Root/full.json").current
        Set-CurrentRunner $active
        if ($Action -in @('Update','ResumeFull') -and !$saved.current.manifest.'windows/project.mjs' -and $active.manifest.'windows/project.mjs') {
            Add-FullGuidance
        }
    }
}

function Invoke-Playbook {
    if ($Action -eq 'Probe') { Write-Host 'frontend-playbook-full-v1'; return }
    if ($Full -and $Action -ne 'Install') { throw 'Use -Full with -Action Install only.' }
    if (!$CodexHome) { $CodexHome = Join-Path $HOME '.codex' }
    if ($CodexHome -notmatch '^[a-zA-Z]:[\\/]' -or $CodexHome -match '["%\r\n]') {
        throw 'Use an absolute local CODEX_HOME path without percent signs.'
    }
    $CodexHome = [IO.Path]::GetFullPath($CodexHome).TrimEnd('\')
    $Root = Join-Path $CodexHome 'frontend-design-playbook'
    $Skills = Join-Path $CodexHome 'skills'
    $Backups = Join-Path $Root 'backups'
    $Txn = Join-Path $Root 'transaction'
    $StateFile = Join-Path $Root 'state.json'
    $runner = Join-Path $Root 'sync.ps1'
    $UserId = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    $TaskName = "Codex-Frontend-Playbook-$UserId"
    $BasicDescription = 'Update three Codex frontend skills from yuliagrozovenko/frontend-design-playbook (main).'
    $FullDescription = 'Update Codex frontend skills, Vercel, the installer and QA tools from frontend-design-playbook.'
    $TaskDescription = if ($Full -or [IO.File]::Exists("$Root/full.json")) { $FullDescription } else { $BasicDescription }
    $Arguments = '-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File "{0}" -Action Update -CodexHome "{1}"' -f $runner,$CodexHome
    Assert-PlainPath $CodexHome
    Assert-PlainPath $Root
    if ($Action -ne 'Install' -and ![IO.Directory]::Exists($Root)) { throw 'Run Install first.' }
    if ($Action -eq 'Install' -and [IO.Directory]::Exists($Root) -and
        ![IO.File]::Exists("$Root/sync.lock") -and (Get-ChildItem -LiteralPath $Root -Force)) {
        throw "Another application is using $Root"
    }
    New-PlainFolder $Root
    Assert-PlainPath "$Root/sync.lock"
    $lock = [IO.File]::Open("$Root/sync.lock",'OpenOrCreate','ReadWrite','None')
    $protocol = [Net.ServicePointManager]::SecurityProtocol
    try {
        [Net.ServicePointManager]::SecurityProtocol = $protocol -bor [Net.SecurityProtocolType]::Tls12
        if ($Action -eq 'Disable') {
            if (Get-OwnTask) { Unregister-ScheduledTask -TaskName $TaskName -TaskPath '\' -Confirm:$false }
            Write-Event 'Removed schedule. Skills, rules and backups were kept.'
            return
        }
        New-PlainFolder $Skills
        New-PlainFolder $Backups
        if ($Action -eq 'Status') {
            $task = Get-OwnTask
            $state = Read-Record $StateFile
            Write-Host "Source: https://github.com/$Repo/tree/main"
            Write-Host "Codex: $CodexHome"
            Write-Host "Commit: $($state.commit)   Paused: $($state.paused)   Backups: $(@(Get-Snapshots).Count)"
            if ($task) {
                $info = Get-ScheduledTaskInfo -TaskName $TaskName -TaskPath '\'
                Write-Host "Task: $($task.State)   Next: $($info.NextRunTime)   Last exit: $($info.LastTaskResult)"
            } else { Write-Host 'Task: not registered' }
            if (Test-Path -LiteralPath "$Root/sync.log") { Get-Content -LiteralPath "$Root/sync.log" -Encoding UTF8 -Tail 4 }
            Assert-Matches (Get-Manifest $Skills -Validate) $state.hashes
            Write-Host 'All three local skills match the installed manifest.'
            Invoke-FullUpdate
            return
        }
        if ($Action -in @('RollbackFull','ResumeFull')) { Invoke-FullUpdate; return }
        if ($Action -eq 'Install') {
            $null = Get-OwnTask
            $plan = Get-GuidancePlan
            Assert-PlainPath $runner
            $checkNames = $Names
            if ($Full -or [IO.File]::Exists("$Root/full.json")) {
                $checkNames = $Names + @('web-design-guidelines','vercel-react-best-practices')
            }
            foreach ($name in $checkNames) {
                $other = Join-Path $HOME ".agents/skills/$name"
                if (Test-Path -LiteralPath $other) { throw "Duplicate user skill: $other" }
            }
        }
        # A failed skill check must not prevent a verified repair to the updater.
        $skillFailure = $null
        try { Sync-Playbook $Action } catch {
            if ($Action -ne 'Update') { throw }
            $skillFailure = $_
        }
        if ($Action -eq 'Install') {
            Set-Guidance $plan
            if ($SourceFile -ne $runner -and ![IO.File]::Exists("$Root/full.json")) {
                if ([IO.File]::Exists($runner) -and
                    (Get-FileHash -LiteralPath $runner).Hash -notin @(
                        '3EF2595D5C49AB78CBA282CE19EECC39C1A66469134F3C2F237C4D9E54F23658',
                        '5BEFC139FFBF760D3C961AA28311349D190438D8A2FE5EC40F203C14A794402C',
                        (Get-FileHash -LiteralPath $SourceFile).Hash)) { throw 'Local edits to sync.ps1. File kept.' }
                Write-AtomicFile $runner ([IO.File]::ReadAllBytes($SourceFile)) "$Root/pre-upgrade.ps1.bak"
            }
        }
        if ($Action -in @('Install','Update')) { Invoke-FullUpdate }
        if ($Action -eq 'Install') {
            if ([IO.File]::Exists("$Root/full.json")) { Add-FullGuidance }
            elseif ($Full) { throw 'Full activation incomplete. Schedule unchanged.' }
            Install-Schedule
        }
        if ($skillFailure) { throw $skillFailure }
    } catch {
        Write-Event "ERROR $Action - $($_.Exception.Message)"
        throw
    } finally {
        [Net.ServicePointManager]::SecurityProtocol = $protocol
        $lock.Dispose()
    }
}

if ($MyInvocation.InvocationName -ne '.') { Invoke-Playbook }
