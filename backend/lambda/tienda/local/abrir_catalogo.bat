@echo off
rem Panel de catalogo de CUCO ARTS. Solo en esta computadora; no publica nada en internet.
chcp 65001 >nul
title Panel de catalogo CUCO ARTS - no cierres esta ventana
cd /d "%~dp0"
set PORT=4394
if not defined TIENDA_PANEL_DATOS set "TIENDA_PANEL_DATOS=G:\Claude AI\TIENDA_PROPIA\panel_datos"
set "FOTOS="
if exist "G:\Claude AI\TIENDA_PROPIA\fotos_web\w360" set "FOTOS=--fotos=G:\Claude AI\TIENDA_PROPIA\fotos_web"
node server.js ..\..\..\..\frontend\public\tienda "--catalogo=%TIENDA_PANEL_DATOS%" "%FOTOS%" --abrir
pause
