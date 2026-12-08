# ================================================================================
# GProA - Sistema_Humpty - Levantar Entorno de Desarrollo (PowerShell)
# Proyecto: GProA (Sistema de Punto de Venta Distribuidor IA)
# Ubicacion: C:\Users\X1\OneDrive\Documentos\Python_VS Code\GProA\Sistema_Humpty
# ================================================================================

$ErrorActionPreference = 'Continue'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
$rootDir = Split-Path -Parent $scriptDir
Set-Location -LiteralPath $rootDir

# Colores
$colorHeader  = "Cyan"
$colorOption  = "White"
$colorSuccess = "Green"
$colorWarning = "Yellow"
$colorError   = "Red"
$colorInfo    = "Gray"

# Variable global para rastrear el proceso del backend
$global:backendProcess = $null

# ================================================================================
# Funcion: Write-Header
# ================================================================================
function Write-Header {
    Write-Host ""
    Write-Host "========================================================================" -ForegroundColor $colorHeader
    Write-Host "  GProA - Sistema de Punto de Venta Distribuidor IA" -ForegroundColor $colorHeader
    Write-Host "  Sistema Humpty - Entorno de Desarrollo Local" -ForegroundColor $colorHeader
    Write-Host "  Node.js + MongoDB + Docker" -ForegroundColor $colorHeader
    Write-Host "========================================================================" -ForegroundColor $colorHeader
    Write-Host ""
}

# ================================================================================
# Funcion: Show-Menu
# ================================================================================
function Show-Menu {
    Write-Host "Selecciona una opcion:" -ForegroundColor $colorOption
    Write-Host "  [1] Verificar prerrequisitos (Node, npm, Docker)" -ForegroundColor $colorOption
    Write-Host "  [2] Instalar dependencias (npm install)" -ForegroundColor $colorOption
    Write-Host "  [3] Configurar variables de entorno (.env)" -ForegroundColor $colorOption
    Write-Host "  [4] Levantar solo MongoDB (Docker)" -ForegroundColor $colorOption
    Write-Host "  [5] Ejecutar seed de datos (requiere MongoDB)" -ForegroundColor $colorOption
    Write-Host "  [6] Levantar Backend (npm run dev)" -ForegroundColor $colorOption
    Write-Host "  [7] LEVANTAR TODO (Desarrollo completo) <== RECOMENDADO" -ForegroundColor $colorOption
    Write-Host "  [8] Ver estado de contenedores" -ForegroundColor $colorOption
    Write-Host "  [9] Ver logs en tiempo real" -ForegroundColor $colorOption
    Write-Host " [10] Verificar salud del sistema (health check)" -ForegroundColor $colorOption
    Write-Host " [11] Detener todos los servicios" -ForegroundColor $colorOption
    Write-Host " [12] Limpiar y reiniciar todo (con confirmacion)" -ForegroundColor $colorOption
    Write-Host "  [0] Salir" -ForegroundColor $colorOption
    Write-Host ""
}

# ================================================================================
# Funcion: Invoke-CmdWithStatus
# ================================================================================
function Invoke-CmdWithStatus {
    param(
        [string]$Title,
        [string]$Command,
        [switch]$NoPause
    )
    Write-Host ""
    Write-Host ">>> $Title" -ForegroundColor $colorHeader
    Write-Host "Ejecutando: $Command" -ForegroundColor $colorWarning
    try {
        Invoke-Expression -Command $Command
        if ($LASTEXITCODE -eq 0) {
            Write-Host ">>> COMPLETADO EXITOSAMENTE" -ForegroundColor $colorSuccess
        } else {
            Write-Host ">>> FALLO (codigo: $LASTEXITCODE)" -ForegroundColor $colorError
        }
    } catch {
        Write-Host ">>> ERROR: $($_.Exception.Message)" -ForegroundColor $colorError
    }
    Write-Host ""
    if (-not $NoPause) {
        Write-Host "Presiona cualquier tecla para continuar..." -ForegroundColor $colorInfo
        $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
    }
}

# ================================================================================
# Funcion: Test-Prerrequisitos
# ================================================================================
function Test-Prerrequisitos {
    Write-Host ""
    Write-Host "=== Verificando prerrequisitos ===" -ForegroundColor $colorHeader
    $allOk = $true

    $tools = @(
        @{ Name = "node";   Cmd = "node -v" },
        @{ Name = "npm";    Cmd = "npm -v" },
        @{ Name = "docker"; Cmd = "docker --version" },
        @{ Name = "docker-compose"; Cmd = "docker-compose version" }
    )

    foreach ($tool in $tools) {
        try {
            $output = Invoke-Expression -Command $tool.Cmd 2>&1 | Out-String
            $output = $output.Trim()
            if ($LASTEXITCODE -eq 0 -and $output) {
                Write-Host "  [OK] $($tool.Name): $output" -ForegroundColor $colorSuccess
            } else {
                Write-Host "  [FALTA] $($tool.Name) no esta instalado o no responde" -ForegroundColor $colorError
                $allOk = $false
            }
        } catch {
            Write-Host "  [FALTA] $($tool.Name) no encontrado" -ForegroundColor $colorError
            $allOk = $false
        }
    }

    Write-Host ""
    if ($allOk) {
        Write-Host "Todos los prerrequisitos estan instalados." -ForegroundColor $colorSuccess
    } else {
        Write-Host "Faltan prerrequisitos. Instalalos antes de continuar." -ForegroundColor $colorError
    }
    return $allOk
}

# ================================================================================
# Funcion: Instalar-Dependencias
# ================================================================================
function Instalar-Dependencias {
    $pkgPath = Join-Path -Path $rootDir -ChildPath "package.json"
    if (!(Test-Path -LiteralPath $pkgPath)) {
        Write-Host "No se encontro package.json en $rootDir" -ForegroundColor $colorError
        return
    }
    Invoke-CmdWithStatus -Title "Instalando dependencias npm" -Command "npm install"
}

# ================================================================================
# Funcion: Configurar-Env
# ================================================================================
function Configurar-Env {
    $envExample = Join-Path -Path $rootDir -ChildPath ".env.example"
    $envFile    = Join-Path -Path $rootDir -ChildPath ".env"

    if (!(Test-Path -LiteralPath $envExample)) {
        Write-Host "No se encontro .env.example" -ForegroundColor $colorError
        return
    }

    if (Test-Path -LiteralPath $envFile) {
        Write-Host "El archivo .env ya existe." -ForegroundColor $colorWarning
        $resp = Read-Host "¿Deseas sobrescribirlo? (s/n)"
        if ($resp -ne "s" -and $resp -ne "S") {
            Write-Host "Se mantuvo el .env existente." -ForegroundColor $colorInfo
            return
        }
    }

    try {
        Copy-Item -LiteralPath $envExample -Destination $envFile -Force
        Write-Host ".env configurado correctamente desde .env.example" -ForegroundColor $colorSuccess
    } catch {
        Write-Host "Error al copiar .env.example: $($_.Exception.Message)" -ForegroundColor $colorError
    }
}

# ================================================================================
# Funcion: Test-MongoDBDisponible
# ================================================================================
function Test-MongoDBDisponible {
    try {
        $result = docker ps --format "{{.Names}}" | Where-Object { $_ -eq "gproa-mongodb-dev" }
        if ($result) {
            $inspect = docker inspect --format "{{.State.Health.Status}}" gproa-mongodb-dev 2>$null
            if ($inspect -eq "healthy") {
                return $true
            }
        }
    } catch {}
    return $false
}

# ================================================================================
# Funcion: Levantar-MongoDB
# ================================================================================
function Levantar-MongoDB {
    $dcFile = Join-Path -Path $rootDir -ChildPath "docker-compose.dev.yml"
    if (!(Test-Path -LiteralPath $dcFile)) {
        Write-Host "No se encontro docker-compose.dev.yml" -ForegroundColor $colorError
        return
    }

    if (Test-MongoDBDisponible) {
        Write-Host "MongoDB ya esta corriendo y saludable." -ForegroundColor $colorSuccess
        return
    }

    Invoke-CmdWithStatus -Title "Levantando MongoDB (docker-compose.dev.yml)" -Command "docker-compose -f `"$dcFile`" up -d mongodb"

    Write-Host "Esperando a que MongoDB esté saludable..." -ForegroundColor $colorInfo
    $maxIntentos = 30
    $intento = 0
    while ($intento -lt $maxIntentos) {
        if (Test-MongoDBDisponible) {
            Write-Host "MongoDB está saludable y listo." -ForegroundColor $colorSuccess
            return
        }
        $intento++
        Start-Sleep -Seconds 2
    }
    Write-Host "Tiempo de espera agotado. MongoDB podría no estar listo todavía." -ForegroundColor $colorWarning
}

# ================================================================================
# Funcion: Ejecutar-Seed
# ================================================================================
function Ejecutar-Seed {
    if (-not (Test-MongoDBDisponible)) {
        Write-Host "MongoDB no está corriendo. Levanta MongoDB primero (opción 4)." -ForegroundColor $colorError
        return
    }
    $seedPath = Join-Path -Path $rootDir -ChildPath "backend\seed.js"
    if (!(Test-Path -LiteralPath $seedPath)) {
        Write-Host "No se encontro backend/seed.js" -ForegroundColor $colorError
        return
    }
    Invoke-CmdWithStatus -Title "Ejecutando seed de datos" -Command "node `"$seedPath`""
}

# ================================================================================
# Funcion: Levantar-Backend
# ================================================================================
function Levantar-Backend {
    if (-not (Test-MongoDBDisponible)) {
        Write-Host "Advertencia: MongoDB no parece estar corriendo. El backend podría fallar al conectar." -ForegroundColor $colorWarning
        $resp = Read-Host "¿Continuar de todas formas? (s/n)"
        if ($resp -ne "s" -and $resp -ne "S") { return }
    }

    Write-Host ""
    Write-Host "Selecciona modo de backend:" -ForegroundColor $colorOption
    Write-Host "  [1] Desarrollo (nodemon - recarga automática)" -ForegroundColor $colorOption
    Write-Host "  [2] Producción (node - estable)" -ForegroundColor $colorOption
    $modo = Read-Host "Ingresa el número de opción"

    if ($global:backendProcess -ne $null) {
        Write-Host "Ya hay un backend corriendo. Deteniéndolo primero..." -ForegroundColor $colorWarning
        try { $global:backendProcess.Kill() } catch {}
        $global:backendProcess = $null
    }

    if ($modo -eq "2") {
        $cmd = "npm start"
        $titulo = "Levantando Backend (producción)"
    } else {
        $cmd = "npm run dev"
        $titulo = "Levantando Backend (desarrollo)"
    }

    Write-Host ""
    Write-Host ">>> $titulo" -ForegroundColor $colorHeader
    Write-Host "Ejecutando: $cmd" -ForegroundColor $colorWarning
    Write-Host "El backend se ejecuta en una consola separada. Cierra esa consola para detenerlo." -ForegroundColor $colorInfo
    Write-Host ""

    try {
        $global:backendProcess = Start-Process -FilePath "powershell.exe" -ArgumentList "-NoExit", "-Command", "Set-Location -LiteralPath `"$rootDir`"; $cmd" -PassThru
        Write-Host "Backend iniciado (PID: $($global:backendProcess.Id))" -ForegroundColor $colorSuccess
    } catch {
        Write-Host "Error al iniciar el backend: $($_.Exception.Message)" -ForegroundColor $colorError
    }
}

# ================================================================================
# Funcion: Levantar-Todo
# ================================================================================
function Levantar-Todo {
    Write-Host ""
    Write-Host "=== LEVANTANDO TODO EL ENTORNO (Desarrollo completo) ===" -ForegroundColor $colorHeader
    $pasosOk = $true

    # Paso 1: Prerrequisitos
    Write-Host "[1/6] Verificando prerrequisitos..." -ForegroundColor $colorInfo
    if (-not (Test-Prerrequisitos)) {
        Write-Host "Faltan prerrequisitos. No se puede continuar." -ForegroundColor $colorError
        return
    }

    # Paso 2: Dependencias
    Write-Host "[2/6] Instalando dependencias..." -ForegroundColor $colorInfo
    Instalar-Dependencias
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Error instalando dependencias." -ForegroundColor $colorError
        $pasosOk = $false
    }

    # Paso 3: .env
    Write-Host "[3/6] Configurando variables de entorno..." -ForegroundColor $colorInfo
    Configurar-Env

    # Paso 4: MongoDB
    Write-Host "[4/6] Levantando MongoDB..." -ForegroundColor $colorInfo
    Levantar-MongoDB
    if (-not (Test-MongoDBDisponible)) {
        Write-Host "MongoDB no está disponible. Saltando seed y backend." -ForegroundColor $colorError
        $pasosOk = $false
    }

    # Paso 5: Seed
    if ($pasosOk) {
        Write-Host "[5/6] Ejecutando seed de datos..." -ForegroundColor $colorInfo
        Ejecutar-Seed
    }

    # Paso 6: Backend
    if ($pasosOk) {
        Write-Host "[6/6] Levantando Backend..." -ForegroundColor $colorInfo
        Levantar-Backend
    }

    # Resumen final
    Write-Host ""
    Write-Host "========================================================" -ForegroundColor $colorHeader
    Write-Host "RESUMEN DEL LEVANTAMIENTO" -ForegroundColor $colorHeader
    Write-Host "========================================================" -ForegroundColor $colorHeader
    Write-Host "  Directorio raíz: $rootDir" -ForegroundColor $colorInfo
    Write-Host "  MongoDB:         $(if (Test-MongoDBDisponible) { 'OK (puerto 27017)' } else { 'NO DISPONIBLE' })" -ForegroundColor $colorInfo
    Write-Host "  Backend:         $(if ($global:backendProcess) { 'OK (PID: ' + $global:backendProcess.Id + ')' } else { 'NO INICIADO' })" -ForegroundColor $colorInfo
    Write-Host "  URL API:         http://localhost:3000" -ForegroundColor $colorInfo
    Write-Host "  Health Check:    http://localhost:3000/api/health" -ForegroundColor $colorInfo
    Write-Host "========================================================" -ForegroundColor $colorHeader
    Write-Host ""
    Write-Host "Presiona cualquier tecla para continuar..." -ForegroundColor $colorInfo
    $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
}

# ================================================================================
# Funcion: Ver-Estado
# ================================================================================
function Ver-Estado {
    $dcFile = Join-Path -Path $rootDir -ChildPath "docker-compose.dev.yml"
    if (Test-Path -LiteralPath $dcFile) {
        Invoke-CmdWithStatus -Title "Estado de contenedores (docker-compose.dev.yml)" -Command "docker-compose -f `"$dcFile`" ps"
    }
    Write-Host ""
    Invoke-CmdWithStatus -Title "Contenedores Docker activos" -Command "docker ps"
}

# ================================================================================
# Funcion: Ver-Logs
# ================================================================================
function Ver-Logs {
    $dcFile = Join-Path -Path $rootDir -ChildPath "docker-compose.dev.yml"
    if (Test-Path -LiteralPath $dcFile) {
        Write-Host ""
        Write-Host ">>> Ver logs de MongoDB (Ctrl+C para salir)" -ForegroundColor $colorHeader
        docker-compose -f `"$dcFile`" logs -f mongodb
    } else {
        Write-Host "No se encontro docker-compose.dev.yml" -ForegroundColor $colorError
    }
}

# ================================================================================
# Funcion: Detener-Servicios
# ================================================================================
function Detener-Servicios {
    $dcFile = Join-Path -Path $rootDir -ChildPath "docker-compose.dev.yml"
    if (Test-Path -LiteralPath $dcFile) {
        Invoke-CmdWithStatus -Title "Deteniendo servicios Docker" -Command "docker-compose -f `"$dcFile`" down"
    }

    if ($global:backendProcess -ne $null) {
        try {
            Write-Host "Deteniendo proceso del backend (PID: $($global:backendProcess.Id))..." -ForegroundColor $colorWarning
            $global:backendProcess.Kill()
            $global:backendProcess = $null
            Write-Host "Backend detenido." -ForegroundColor $colorSuccess
        } catch {
            Write-Host "Error al detener el backend: $($_.Exception.Message)" -ForegroundColor $colorError
        }
    }
}

# ================================================================================
# Funcion: Salud-Sistema
# ================================================================================
function Salud-Sistema {
    $uri = "http://localhost:3000/api/health"
    Write-Host ""
    Write-Host "Consultando salud del sistema: $uri" -ForegroundColor $colorHeader
    try {
        $response = Invoke-RestMethod -Uri $uri -Method Get -TimeoutSec 10
        Write-Host "Respuesta recibida:" -ForegroundColor $colorSuccess
        $response | ConvertTo-Json -Depth 5
    } catch {
        Write-Host "No se pudo conectar al health check." -ForegroundColor $colorError
        Write-Host "Asegúrate de que el backend esté corriendo en http://localhost:3000" -ForegroundColor $colorInfo
        Write-Host "Detalle: $($_.Exception.Message)" -ForegroundColor $colorWarning
    }
    Write-Host ""
    Write-Host "Presiona cualquier tecla para continuar..." -ForegroundColor $colorInfo
    $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
}

# ================================================================================
# Funcion: Limpiar-Todo
# ================================================================================
function Limpiar-Todo {
    Write-Host ""
    Write-Host "=== LIMPIAR Y REINICIAR TODO ===" -ForegroundColor $colorWarning
    Write-Host "Esto detendrá servicios, borrará contenedores y volúmenes de Docker," -ForegroundColor $colorWarning
    Write-Host "y opcionalmente eliminará node_modules." -ForegroundColor $colorWarning
    Write-Host ""

    $confirm1 = Read-Host "¿Estás seguro de que deseas continuar? (s/n)"
    if ($confirm1 -ne "s" -and $confirm1 -ne "S") {
        Write-Host "Operación cancelada." -ForegroundColor $colorInfo
        return
    }

    # Detener servicios
    $dcFile = Join-Path -Path $rootDir -ChildPath "docker-compose.dev.yml"
    if (Test-Path -LiteralPath $dcFile) {
        Write-Host "Deteniendo y eliminando contenedores Docker..." -ForegroundColor $colorInfo
        docker-compose -f `"$dcFile`" down -v 2>$null
    }

    # Detener backend
    if ($global:backendProcess -ne $null) {
        try { $global:backendProcess.Kill() } catch {}
        $global:backendProcess = $null
    }

    # Confirmar borrado de node_modules
    $nodeModules = Join-Path -Path $rootDir -ChildPath "node_modules"
    if (Test-Path -LiteralPath $nodeModules) {
        $confirm2 = Read-Host "¿También eliminar node_modules? (s/n)"
        if ($confirm2 -eq "s" -or $confirm2 -eq "S") {
            try {
                Remove-Item -LiteralPath $nodeModules -Recurse -Force
                Write-Host "node_modules eliminado." -ForegroundColor $colorSuccess
            } catch {
                Write-Host "Error al eliminar node_modules: $($_.Exception.Message)" -ForegroundColor $colorError
            }
        }
    }

    Write-Host "Limpieza completada." -ForegroundColor $colorSuccess
    Write-Host ""
    Write-Host "Presiona cualquier tecla para continuar..." -ForegroundColor $colorInfo
    $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
}

# ================================================================================
# Bucle principal
# ================================================================================
while ($true) {
    Clear-Host
    Write-Header
    Show-Menu
    $opcion = Read-Host "Ingresa el número de opción"
    Clear-Host
    Write-Header

    switch ($opcion) {
        "1"  { Test-Prerrequisitos;  Write-Host ""; Write-Host "Presiona cualquier tecla para continuar..." -ForegroundColor $colorInfo; $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown") }
        "2"  { Instalar-Dependencias }
        "3"  { Configurar-Env;         Write-Host ""; Write-Host "Presiona cualquier tecla para continuar..." -ForegroundColor $colorInfo; $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown") }
        "4"  { Levantar-MongoDB }
        "5"  { Ejecutar-Seed }
        "6"  { Levantar-Backend }
        "7"  { Levantar-Todo }
        "8"  { Ver-Estado }
        "9"  { Ver-Logs }
        "10" { Salud-Sistema }
        "11" { Detener-Servicios;    Write-Host ""; Write-Host "Presiona cualquier tecla para continuar..." -ForegroundColor $colorInfo; $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown") }
        "12" { Limpiar-Todo }
        "0"  {
            Write-Host "Gracias por usar el entorno de desarrollo de GProA. ¡Hasta pronto!" -ForegroundColor $colorSuccess
            break
        }
        default {
            Write-Host "Opción no válida. Intenta de nuevo." -ForegroundColor $colorError
            Start-Sleep -Seconds 1
        }
    }
}
