@echo off
REM ============================================================
REM  Dusafilms backend launcher — ALWAYS uses the project venv.
REM  Fixes: "ModuleNotFoundError: No module named 'django_bootstrap5'"
REM  (caused by running manage.py with the GLOBAL Python instead
REM   of the project's virtualenv)
REM ============================================================
cd /d "%~dp0"

if not exist "venv\Scripts\python.exe" (
    echo [ERROR] venv not found. Create it first:
    echo     py -3.14 -m venv venv
    echo     venv\Scripts\pip install -r requirements.txt
    pause
    exit /b 1
)

call venv\Scripts\activate.bat
echo [OK] Using venv: %VIRTUAL_ENV%
python manage.py runserver
