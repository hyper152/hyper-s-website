@echo off
setlocal
chcp 65001 >nul

rem 始终以脚本所在目录为工作目录，换盘符/换机器都不用改路径
cd /d "%~dp0"

rem 模型存放位置（按机器调整；与 ollama serve 的 OLLAMA_MODELS 保持一致）
set "OLLAMA_MODELS=E:\PC\ollama\models"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"

echo Starting Ollama...
if exist "%LOCALAPPDATA%\Programs\Ollama\ollama.exe" (
    start "" /min "%LOCALAPPDATA%\Programs\Ollama\ollama.exe" serve
) else (
    start "" /min ollama serve
)

echo Waiting for Ollama to initialize...
timeout /t 5 /nobreak >nul

echo Starting HTTP website...
if not exist "main.py" (
    echo [ERROR] main.py not found in %CD%
    pause
    exit /b 1
)

rem 优先用 Web 专用 conda 环境，找不到时退回 PATH 里的 python
set "PYTHON=%USERPROFILE%\.conda\envs\web_env\python.exe"
if not exist "%PYTHON%" set "PYTHON=python"

"%PYTHON%" -u main.py ^
  -H 127.0.0.1 ^
  -p 8000

pause
