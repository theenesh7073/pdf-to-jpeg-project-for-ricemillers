@echo off
echo Starting PDF to JPEG Converter...
echo.
echo Checking if Node.js is available...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo Node.js is required but not found.
    echo Please download and install Node.js from https://nodejs.org
    echo.
    pause
    exit
)

echo Node.js found, starting application...
npm start