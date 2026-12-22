# Watches backend/ and fills every new, empty .py file with the default class
# from .claude/rules/naming-convention.md ("new python file default class").
#   seoul_service.py -> class SeoulService: / def __init__(self): / pass
# *_router.py gets the /mu-clean router skeleton (APIRouter) instead of a class.
# Skipped: __init__.py (stays empty),
# __pycache__, files that already have content, names that are not snake_case.
# Started automatically by the VS Code task "fill-py-skeleton" (.vscode/tasks.json).
param([string]$Root = (Join-Path $PSScriptRoot "..\backend"))

$Root = (Resolve-Path $Root).Path
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
# Same text as ROUTER_SOURCE in .claude/skills/mu-clean/scripts/scaffold.py (UTF-8, base64 so this file stays ASCII).
$routerSource = $utf8NoBom.GetString([Convert]::FromBase64String("ZnJvbSBmYXN0YXBpIGltcG9ydCBBUElSb3V0ZXIKCiMg7JqU7LKt7J2EIOuwm+yVhCDsnKDsiqTsvIDsnbTsiqTrpbwg7Zi47Lac7ZWY6rOgIOydkeuLteydhCDrj4zroKTspIDri6QuIOyjvOyGjOuKlCDslYTsp4Eg66eM65Ok7KeAIOyViuyVmOuLpC4Kcm91dGVyID0gQVBJUm91dGVyKCkK"))

function Write-Skeleton([string]$path) {
    $name = [IO.Path]::GetFileName($path)
    $stem = [IO.Path]::GetFileNameWithoutExtension($path)
    if ([IO.Path]::GetExtension($path) -ne ".py") { return }
    if ($path -match "[\\/]__pycache__[\\/]") { return }
    if ($name -eq "__init__.py") { return }
    if ($stem -cnotmatch "^[a-z][a-z0-9_]*$") { return }

    for ($try = 0; $try -lt 5; $try++) {
        try {
            if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { return }
            if ((Get-Item -LiteralPath $path).Length -gt 0) { return }
            if ($stem.EndsWith("_router")) {
                [IO.File]::WriteAllText($path, $routerSource, $utf8NoBom)
                Write-Host "filled $name -> router skeleton"
                return
            }
            $className = -join ($stem.Split("_") | Where-Object { $_ } | ForEach-Object { $_.Substring(0, 1).ToUpper() + $_.Substring(1) })
            $text = "class $className`:`n`n    def __init__(self):`n        pass`n"
            [IO.File]::WriteAllText($path, $text, $utf8NoBom)
            Write-Host "filled $name -> $className"
            return
        } catch {
            Start-Sleep -Milliseconds 200
        }
    }
}

# Fill files that were created while the watcher was not running.
Get-ChildItem -LiteralPath $Root -Recurse -File -Filter *.py | ForEach-Object { Write-Skeleton $_.FullName }

$watcher = New-Object IO.FileSystemWatcher $Root, "*.py"
$watcher.IncludeSubdirectories = $true
Register-ObjectEvent $watcher Created -SourceIdentifier PyCreated | Out-Null
Register-ObjectEvent $watcher Renamed -SourceIdentifier PyRenamed | Out-Null
$watcher.EnableRaisingEvents = $true
Write-Host "watching $Root for new .py files"

while ($true) {
    $event = Wait-Event
    $path = $event.SourceEventArgs.FullPath
    Remove-Event -EventIdentifier $event.EventIdentifier
    Start-Sleep -Milliseconds 300
    Write-Skeleton $path
}
