@echo off
setlocal

if not exist ".env" (
  echo Missing .env file.
  echo Copy .env.example to .env and fill in your GITHUB_PAT first.
  pause
  exit /b 1
)

for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
  if /I not "%%A"=="" set "%%A=%%B"
)

node server.js
