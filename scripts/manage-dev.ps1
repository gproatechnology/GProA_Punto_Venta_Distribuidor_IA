# ================================================================================
# Sistema_Humpty - GProA Punto Venta Distribuidor IA
# Script de gesti\u00f3n de desarrollo local (PowerShell)
# ================================================================================

$ErrorActionPreference = 'Continue'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
Set-Location -LiteralPath $scriptDir

# Colores
$colorHeader = "Cyan"
$colorOption = "White"
$colorSuccess = "Green"
$colorWarning = "Yellow"
$colorError = "Red"

function Write-Header {
    Write-Host ""
    Write-Host "================================================" -ForegroundColor $colorHeader
    Write-Host "  GProA Punto Venta Distribuidor IA" -ForegroundColor $colorHeader
    Write-Host "  Sistema Humpty - Gesti\u00f3n de Desarrollo Local" -ForegroundColor $colorHeader
    Write-Host "================================================" -ForegroundColor $colorHeader
    Write-Host ""
}

function Show-Menu {
    Write-Host "Selecciona una opci\u00f3n:" -ForegroundColor $colorOption
    Write-Host "  [1] Levantar servicios (docker-compose up -d)" -ForegroundColor $colorOption
    Write-Host "  [2] Detener servicios (docker-compose down)" -ForegroundColor $colorOption
    Write-Host "  [3] Ver estado de contenedores" -ForegroundColor $colorOption
    Write-Host "  [4] Ver logs en tiempo real" -ForegroundColor $colorOption
    Write-Host "  [5] Instalar dependencias (npm install)" -ForegroundColor $colorOption
    Write-Host "  [6] Ejecutar pruebas (npm test)" -ForegroundColor $colorOption
    Write-Host "  [7] Build de imagen Docker" -ForegroundColor $colorOption
    Write-Host "  [8] Backup de MongoDB (mongodump)" -ForegroundColor $colorOption
    Write-Host "  [9] Restaurar MongoDB (mongorestore)" -ForegroundColor $colorOption
    Write-Host "  [0] Salir" -ForegroundColor $colorOption
    Write-Host ""
}

function Invoke-CommandWithStatus {
    param(
        [string]$Title,
        [string]$Command
    )
    Write-Host ""
    Write-Host ">>> $Title" -ForegroundColor $colorHeader
    Write-Host "Ejecutando: $Command" -ForegroundColor $colorWarning
    Invoke-Expression -Command $Command
    if ($LASTEXITCODE -eq 0) {
        Write-Host ">>> COMPLETADO EXITOSAMENTE" -ForegroundColor $colorSuccess
    } else {
        Write-Host ">>> FALL\u00d3 (c\u00f3digo: $LASTEXITCODE)" -ForegroundColor $colorError
    }
    Write-Host ""
    Write-Host "Presiona cualquier tecla para continuar..." -ForegroundColor $colorGray
    $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
}

function Menu-LevantarServicios {
    if (!(Test-Path "docker-compose.yml")) {
        Write-Host "No se encontr\u00f3 docker-compose.yml" -ForegroundColor $colorError
        return
    }
    Invoke-CommandWithStatus -Title "Levantando servicios Docker" -Command "docker-compose up -d"
}

function Menu-DetenerServicios {
    if (!(Test-Path "docker-compose.yml")) {
        Write-Host "No se encontr\u00f3 docker-compose.yml" -ForegroundColor $colorError
        return
    }
    Invoke-CommandWithStatus -Title "Deteniendo servicios Docker" -Command "docker-compose down"
}

function Menu-EstadoContenedores {
    if (!(Test-Path "docker-compose.yml")) {
        Write-Host "No se encontr\u00f3 docker-compose.yml" -ForegroundColor $colorError
        return
    }
    Invoke-CommandWithStatus -Title "Estado de contenedores" -Command "docker-compose ps"
}

function Menu-LogsTiempoReal {
    if (!(Test-Path "docker-compose.yml")) {
        Write-Host "No se encontr\u00f3 docker-compose.yml" -ForegroundColor $colorError
        return
    }
    Write-Host ""
    Write-Host ">>> Ver logs (Ctrl+C para salir)" -ForegroundColor $colorHeader
    docker-compose logs -f
}

function Menu-InstalarDependencias {
    if (!(Test-Path "package.json")) {
        Write-Host "No se encontr\u00f3 package.json" -ForegroundColor $colorError
        return
    }
    Invoke-CommandWithStatus -Title "Instalando dependencias npm" -Command "npm install"
}

function Menu-EjecutarPruebas {
    if (!(Test-Path "package.json")) {
        Write-Host "No se encontr\u00f3 package.json" -ForegroundColor $colorError
        return
    }
    Invoke-CommandWithStatus -Title "Ejecutando pruebas" -Command "npm test"
}

function Menu-BuildDocker {
    if (!(Test-Path "Dockerfile")) {
        Write-Host "No se encontr\u00f3 Dockerfile" -ForegroundColor $colorError
        return
    }
    Invoke-CommandWithStatus -Title "Construyendo imagen Docker" -Command "docker build -t gproa-punto-venta:latest ."
}

function Menu-BackupMongoDB {
    $backupDir = Join-Path -Path $scriptDir -ChildPath "backups"
    if (!(Test-Path $backupDir)) {
        New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    }
    $timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
    $backupFile = Join-Path -Path $backupDir -ChildPath "mongodump_$timestamp"
    Invoke-CommandWithStatus -Title "Backup de MongoDB" -Command "mongodump --out `"$backupFile`""
}

function Menu-RestaurarMongoDB {
    $backupDir = Join-Path -Path $scriptDir -ChildPath "backups"
    if (!(Test-Path $backupDir)) {
        Write-Host "No hay carpeta de backups" -ForegroundColor $colorError
        return
    }
    $backups = Get-ChildItem -Path $backupDir -Directory | Sort-Object -Property LastWriteTime -Descending
    if ($backups.Count -eq 0) {
        Write-Host "No hay backups disponibles" -ForegroundColor $colorWarning
        return
    }
    Write-Host ""
    Write-Host "Backups disponibles:" -ForegroundColor $colorOption
    $i = 1
    foreach ($b in $backups) {
        Write-Host "  [$i] $($b.Name)" -ForegroundColor $colorOption
        $i++
    }
    Write-Host "  [0] Cancelar" -ForegroundColor $colorOption
    $sel = Read-Host "Selecciona el backup a restaurar"
    if ($sel -eq "0") { return }
    $idx = [int]$sel - 1
    if ($idx -lt 0 -or $idx -ge $backups.Count) {
        Write-Host "Selecci\u00f3n inv\u00e1lida" -ForegroundColor $colorError
        return
    }
    $selected = $backups[$idx].FullName
    Invoke-CommandWithStatus -Title "Restaurando MongoDB" -Command "mongorestore `"$selected`""
}

# ================================================================================
# Bucle principal
# ================================================================================
while ($true) {
    Clear-Host
    Write-Header
    Show-Menu
    $opcion = Read-Host "Ingresa el n\u00famero de opci\u00f3n"
    Clear-Host
    Write-Header

    switch ($opcion) {
        "1" { Menu-LevantarServicios }
        "2" { Menu-DetenerServicios }
        "3" { Menu-EstadoContenedores }
        "4" { Menu-LogsTiempoReal }
        "5" { Menu-InstalarDependencias }
        "6" { Menu-EjecutarPruebas }
        "7" { Menu-BuildDocker }
        "8" { Menu-BackupMongoDB }
        "9" { Menu-RestaurarMongoDB }
        "0" {
            Write-Host "Saliendo..." -ForegroundColor $colorSuccess
            break
        }
        default {
            Write-Host "Opción no válida. Intenta de nuevo." -ForegroundColor $colorError
            Start-Sleep -Seconds 1
        }
    }
}
