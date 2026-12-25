# 将当前项目提交并推送到 GitHub 仓库 resume-editor
# 前置条件：安装 GitHub CLI (gh) 并执行一次 `gh auth login`（选择 HTTPS + 勾选 repo 权限）

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
  Write-Host '未找到 GitHub CLI，请先安装：https://cli.github.com/' -ForegroundColor Red
  exit 1
}

$auth = gh auth status 2>&1
if ($LASTEXITCODE -ne 0) {
  Write-Host '尚未登录 GitHub CLI，请先运行：gh auth login' -ForegroundColor Red
  Write-Host '（选择 HTTPS -> 浏览器登录 -> 勾选 repo 权限）'
  exit 1
}

if (-not (Test-Path .git)) {
  git init -b main
}

$name = (gh api user --jq .login).Trim()
if (-not $name) { $name = 'Eisen' }
git config user.name $name
git config user.email "$name@users.noreply.github.com"

git add .
git commit -m "chore: 更新简历编辑项目"
if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne 1) { exit $LASTEXITCODE }

$exists = gh repo view "$name/resume-editor" 2>$null
if ($LASTEXITCODE -eq 0) {
  Write-Host '仓库已存在，直接推送更新...'
  if (-not (git remote get-url origin 2>$null)) {
    git remote add origin "https://github.com/$name/resume-editor.git"
  }
  git push -u origin main
} else {
  Write-Host '创建私有仓库并推送...'
  gh repo create resume-editor --private --source=. --remote=origin --push
}

Write-Host '完成：https://github.com/'$name'/resume-editor' -ForegroundColor Green
