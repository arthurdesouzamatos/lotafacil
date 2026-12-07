@echo off
title LotaFacil - avisos
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ver-notificacoes.ps1"
pause
