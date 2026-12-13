@echo off
title CatatKas - Server Lokal
cd /d "%~dp0backend"

if not exist "venv\Scripts\python.exe" (
    echo [ERROR] Virtual environment backend\venv tidak ditemukan.
    echo Jalankan setup di TUTORIAL_MENJALANKAN.md terlebih dahulu.
    pause
    exit /b 1
)

if not exist ".env" (
    if exist ".env.example" (
        copy /Y ".env.example" ".env" >nul
    )
)

echo ==================================================
echo   Menjalankan CatatKas (Frontend + Backend Django)
echo ==================================================
echo   Aplikasi Utama : http://127.0.0.1:8000/
echo   Halaman Login  : http://127.0.0.1:8000/login/
echo   Mode Demo      : http://127.0.0.1:8000/demo/
echo   Admin Django   : http://127.0.0.1:8000/admin/
echo   Akun Demo      : raka_pratama / catatkas123
echo ==================================================
echo   Tekan Ctrl+C untuk menghentikan server.
echo.

"venv\Scripts\python.exe" manage.py migrate --noinput
"venv\Scripts\python.exe" manage.py runserver 127.0.0.1:8000
pause
