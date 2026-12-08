/**
 * GProA - Sistema de Punto de Venta Distribuidor IA
 * Script.js - LÃƒÆ’³gica principal de la aplicaciÃƒÆ’³n
 */

// ============ DOM ELEMENTS ============
const navItems = document.querySelectorAll('.nav-item');
const sections = document.querySelectorAll('.section');
const sidebarToggle = document.getElementById('sidebarToggle');
const sidebar = document.getElementById('sidebar');
const mainContainer = document.querySelector('.main-container');
const sectionTitle = document.getElementById('section-title');
const sectionSubtitle = document.getElementById('section-subtitle');
const modalOverlay = document.getElementById('modalOverlay');
const newSaleBtn = document.getElementById('new-sale-btn');
const modalClose = document.querySelector('.modal-close');
const tabButtons = document.querySelectorAll('.tab-btn');

// ============ SECCIÃƒÆ’ââ‚¬Å“N TITLES ============
const sectionTitles = {
    'dashboard': { title: 'Dashboard', subtitle: 'Bienvenido a GProA Sistema de Punto de Venta' },
    'sales': { title: 'Punto de Venta', subtitle: 'GestiÃƒÆ’³n de ventas y transacciones' },
    'inventory': { title: 'Inventario', subtitle: 'Control de productos y stock' },
    'warehouse': { title: 'Bodega', subtitle: 'GestiÃƒÆ’³n de almacenamiento y movimientos' },
    'traceability': { title: 'Trazabilidad', subtitle: 'Rastreo completo de productos' },
    'employees': { title: 'Trabajadores', subtitle: 'GestiÃƒÆ’³n de personal y roles' },
    'permissions': { title: 'Roles y Permisos', subtitle: 'Control de acceso y autorizaciÃƒÆ’³n' },
    'reports': { title: 'Reportes', subtitle: 'AnÃƒÆ’¡lisis e informes del negocio' },
    'ai-analytics': { title: 'AI Analytics', subtitle: 'Inteligencia artificial para tu negocio' }
};

// ============ DOM ELEMENTS AUTH ============
const loginOverlay = document.getElementById('loginOverlay');
const registerOverlay = document.getElementById('registerOverlay');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const logoutBtn = document.getElementById('logoutBtn');
const showRegisterBtn = document.getElementById('showRegisterBtn');
const showLoginBtn = document.getElementById('showLoginBtn');
const btnDemoLogin = document.getElementById('btn-demo-login');

// ============ AUTENTICACIÃƒÆ’ââ‚¬Å“N ============
function getToken() {
    return localStorage.getItem('gproa_token') || null;
}

function setToken(token) {
    if (token) {
        localStorage.setItem('gproa_token', token);
    }
}

function removeToken() {
    localStorage.removeItem('gproa_token');
}

function getUser() {
    try {
        const raw = localStorage.getItem('gproa_user');
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        return null;
    }
}

function setUser(user) {
    if (user) {
        localStorage.setItem('gproa_user', JSON.stringify(user));
    }
}

function isAuthenticated() {
    return !!getToken();
}

function showLoginOverlay() {
    if (loginOverlay) {
        loginOverlay.classList.remove('hidden');
    }
}

function hideLoginOverlay() {
    if (loginOverlay) {
        loginOverlay.classList.add('hidden');
    }
}

function showRegisterOverlay() {
    if (registerOverlay) {
        registerOverlay.classList.remove('hidden');
    }
    if (loginOverlay) {
        loginOverlay.classList.add('hidden');
    }
}

function hideRegisterOverlay() {
    if (registerOverlay) {
        registerOverlay.classList.add('hidden');
    }
}

async function handleLogin(email, password, tenantId) {
    const data = await apiClient.login(email, password, tenantId);
    const token = data && (data.token || data.accessToken || (data.data && data.data.token));
    const user = data && (data.user || (data.data && data.data.user) || data);
    if (token) {
        setToken(token);
    }
    if (user) {
        setUser(user);
    }
    updateUIAfterLogin(user);
    initializeNavigation();
    initializeEventListeners();
    initializeAPIData();
    return data;
}

async function handleRegister(data) {
    return await apiClient.register(data);
}

function logout() {
    removeToken();
    localStorage.removeItem('gproa_user');
    if (logoutBtn) { logoutBtn.style.display = 'none'; }
    if (userInfo) { userInfo.style.display = 'none'; }
    hideLoginOverlay();
    hideRegisterOverlay();
    showLoginOverlay();
    updateUIAfterLogin(null);
}

function updateUIAfterLogin(user) {
    if (user) {
        hideLoginOverlay();
        hideRegisterOverlay();
        if (logoutBtn) { logoutBtn.style.display = 'inline-block'; }
        if (userInfo) { userInfo.style.display = 'flex'; }
        const userNameEl = document.getElementById('userName');
        const userRoleEl = document.getElementById('userRole');
        if (userNameEl) { userNameEl.textContent = user.name || user.email || 'Usuario'; userNameEl.style.display = ''; }
        if (userRoleEl) { userRoleEl.textContent = user.role || user.rol || 'Rol'; userRoleEl.style.display = ''; }
    } else {
        showLoginOverlay();
        if (logoutBtn) { logoutBtn.style.display = 'none'; }
        if (userInfo) { userInfo.style.display = 'none'; }
        const userNameEl = document.getElementById('userName');
        const userRoleEl = document.getElementById('userRole');
        if (userNameEl) { userNameEl.style.display = 'none'; }
        if (userRoleEl) { userRoleEl.style.display = 'none'; }
    }
}

function requireAuth() {
    if (!isAuthenticated()) {
        showLoginOverlay();
        return false;
    }
    return true;
}

function initializeAuthListeners() {
    if (loginForm) {
        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const email = document.getElementById("loginEmail").value;
            const password = document.getElementById("loginPassword").value;
            const tenantId = document.getElementById("loginTenantId").value || null;
            try {
                await handleLogin(email, password, tenantId);
            } catch (err) {
                showNotification(err.message || "Error al iniciar sesiÃƒÆ’³n", "error");
            }
        });
    }

    if (registerForm) {
        registerForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const data = {
                email: document.getElementById("regEmail").value,
                password: document.getElementById("regPassword").value,
                firstName: document.getElementById("regFirstName").value,
                lastName: document.getElementById("regLastName").value,
                role: document.getElementById("regRole").value
            };
            try {
                await handleRegister(data);
            } catch (err) {
                showNotification(err.message || "Error al registrar", "error");
            }
        });
    }

    if (logoutBtn) {
        logoutBtn.addEventListener("click", logout);
    }

    if (showRegisterBtn) {
        showRegisterBtn.addEventListener("click", (e) => {
            e.preventDefault();
            showRegisterOverlay();
        });
    }

    if (showLoginBtn) {
        showLoginBtn.addEventListener("click", (e) => {
            e.preventDefault();
            showLoginOverlay();
        });
    }

    if (btnDemoLogin) {
        btnDemoLogin.addEventListener("click", () => {
            const emailInput = document.getElementById('loginEmail');
            const passwordInput = document.getElementById('loginPassword');
            if (emailInput) emailInput.value = 'admin@gproa.com';
            if (passwordInput) passwordInput.value = 'admin123';
            showNotification('Credenciales de demo cargadas', 'info');
        });
    }

    [loginOverlay, registerOverlay].forEach(overlay => {
        if (overlay) {
            overlay.addEventListener("click", (e) => {
                if (e.target === overlay) {
                    overlay.classList.add("hidden");
                }
            });
        }
    });
}
// ============ INICIALIZACIÃƒÆ’ââ‚¬Å“N ============
document.addEventListener('DOMContentLoaded', async function() {
    if (!isAuthenticated()) {
        showLoginOverlay();
        initializeAuthListeners();
        return;
    }

    initializeNavigation();
    initializeEventListeners();
    initializeAnimations();

    try {
        await initializeAPIData();
        simulateLiveData();
        updateUIAfterLogin(getUser());
    } catch (error) {
        // initializeAPIData ya maneja 401 internamente (limpia token, muestra login)
        // Pero por si acaso, aseguramos el estado correcto
        if (error && /401|403|expirada|no autorizada/i.test(error.message)) {
            showLoginOverlay();
        }
        console.error('Error inicializando app:', error);
    }
});

// ============ NAVEGACIÃƒÆ’ââ‚¬Å“N ============
function initializeNavigation() {
    navItems.forEach(item => {
        item.addEventListener("click", function() {
            if (!requireAuth()) return;
            const sectionId = this.getAttribute("data-section");
            navigateToSection(sectionId);
        });
    });

    if (isAuthenticated()) {
        navigateToSection("dashboard");
    }
}

function navigateToSection(sectionId) {
    if (!requireAuth() && sectionId !== "login") return;

    navItems.forEach(item => item.classList.remove("active"));
    sections.forEach(section => section.classList.remove("active"));

    const selectedItem = document.querySelector(`[data-section="${sectionId}"]`);
    if (selectedItem) {
        selectedItem.classList.add("active");
    }

    const sectionElement = document.getElementById(`${sectionId}-section`);
    if (sectionElement) {
        sectionElement.classList.add("active");

        if (sectionTitles[sectionId]) {
            sectionTitle.textContent = sectionTitles[sectionId].title;
            sectionSubtitle.textContent = sectionTitles[sectionId].subtitle;
        }

        window.scrollTo(0, 0);
    }
}

// ============ EVENT LISTENERS ============
function initializeEventListeners() {
    // Sidebar toggle
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', toggleSidebar);
    }

    // Modal de nueva venta
    if (newSaleBtn) {
        newSaleBtn.addEventListener('click', openModal);
    }

    if (modalClose) {
        modalClose.addEventListener('click', closeModal);
    }

    if (modalOverlay) {
        modalOverlay.addEventListener('click', function(e) {
            if (e.target === this) {
                closeModal();
            }
        });
    }

    // Tabs
    tabButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const tab = this.getAttribute('data-tab');
            switchTab(tab);
        });
    });

    // Botones de acciÃƒÆ’³n
    addActionButtonListeners();

    // BÃƒÆ’ºsqueda en tiempo real
    initializeSearch();
}

function toggleSidebar() {
    sidebar.classList.toggle('collapsed');
    mainContainer.classList.toggle('sidebar-closed');
}

function openModal() {
    modalOverlay.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    modalOverlay.style.display = 'none';
    document.body.style.overflow = 'auto';
}

function switchTab(tabName) {
    const tabBtns = document.querySelectorAll('[data-tab]');
    tabBtns.forEach(btn => btn.classList.remove('active'));
    
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
    
    // AquÃƒÆ’­ puedes agregar lÃƒÆ’³gica para cambiar contenido
    console.log(`CambiÃƒÆ’³ a tab: ${tabName}`);
}

function addActionButtonListeners() {
    const actionBtns = document.querySelectorAll('.action-btn, .action-btn-full');
    actionBtns.forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            showNotification('AcciÃƒÆ’³n ejecutada correctamente', 'success');
        });
    });
}

function initializeSearch() {
    const searchInputs = document.querySelectorAll('.search-input');
    searchInputs.forEach(input => {
        input.addEventListener('keyup', function(e) {
            const query = this.value.toLowerCase();
            if (query.length > 0) {
                console.log(`Buscando: ${query}`);
            }
        });
    });
}

// ============ ANIMACIONES ============
function initializeAnimations() {
    // Observador de intersecciÃƒÆ’³n para animaciones al scroll
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.animation = 'fadeIn 0.5s ease-in forwards';
            }
        });
    }, { threshold: 0.1 });

    document.querySelectorAll('.kpi-card, .chart-card, .activity-card').forEach(el => {
        observer.observe(el);
    });

    // AnimaciÃƒÆ’³n de contadores
    animateCounters();
}

function animateCounters() {
    const countElements = document.querySelectorAll('.kpi-value');
    countElements.forEach(el => {
        const text = el.textContent;
        const isPrice = text.includes('$');
        const isBigNumber = text.includes(',');
        
        // Animar nÃƒÆ’ºmeros
        if (isPrice || isBigNumber) {
            el.addEventListener('mouseenter', function() {
                this.style.transform = 'scale(1.05)';
                this.style.transition = 'all 0.3s ease';
            });
            
            el.addEventListener('mouseleave', function() {
                this.style.transform = 'scale(1)';
            });
        }
    });
}

// ============ DATOS EN VIVO (SIMULADOS) ============
function simulateLiveData() {
    setInterval(() => {
        updateSalesMetrics();
        updateActivityFeed();
        updateStockAlerts();
    }, 5000); // Actualizar cada 5 segundos
}

function updateSalesMetrics() {
    const salesElement = document.querySelector('.kpi-card.sales .kpi-value');
    if (salesElement) {
        const current = parseFloat(salesElement.textContent.replace('$', '').replace(',', ''));
        const variation = (Math.random() - 0.4) * 500; // VariaciÃƒÆ’³n aleatoria
        const newValue = (current + variation).toFixed(2);
        
        // Efecto de cambio
        salesElement.style.color = variation > 0 ? '#10b981' : '#ef4444';
        setTimeout(() => {
            salesElement.style.color = 'var(--text-primary)';
        }, 500);
    }
}

function updateActivityFeed() {
    // Simular nuevas actividades
    const activities = [
        { icon: 'fa-cash-register', title: 'Venta registrada', desc: 'Nueva transacciÃƒÆ’³n completada', type: 'sale' },
        { icon: 'fa-cube', title: 'Entrada de inventario', desc: 'Nuevos productos recibidos', type: 'stock' },
        { icon: 'fa-user-plus', title: 'Nuevo movimiento', desc: 'Registro de actividad', type: 'user' },
        { icon: 'fa-exchange-alt', title: 'Transferencia registrada', desc: 'Movimiento entre bodegas', type: 'transfer' }
    ];
    
    if (Math.random() > 0.7) {
        const activity = activities[Math.floor(Math.random() * activities.length)];
        console.log(`Nueva actividad: ${activity.title}`);
    }
}

function updateStockAlerts() {
    // Simular alertas de stock
    const stockItems = document.querySelectorAll('.stock-item');
    if (stockItems.length > 0) {
        const randomItem = stockItems[Math.floor(Math.random() * stockItems.length)];
        if (randomItem) {
            randomItem.style.backgroundColor = 'rgba(239, 68, 68, 0.2)';
            setTimeout(() => {
                randomItem.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
            }, 1000);
        }
    }
}

// ============ NOTIFICACIONES ============
function showNotification(message, type = 'info') {
    // Crear elemento de notificaciÃƒÆ’³n
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-${getIconForType(type)}"></i>
            <span>${message}</span>
        </div>
    `;
    
    // Estilos inline
    notification.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: var(--bg-secondary);
        border: 1px solid var(--border-color);
        border-radius: 8px;
        padding: 16px 20px;
        display: flex;
        align-items: center;
        gap: 12px;
        z-index: 3000;
        animation: slideIn 0.3s ease;
        box-shadow: var(--shadow);
    `;
    
    // Agregar estilos de color segÃƒÆ’ºn tipo
    if (type === 'success') {
        notification.style.borderLeftColor = 'var(--color-success)';
        notification.style.borderLeftWidth = '3px';
    } else if (type === 'error') {
        notification.style.borderLeftColor = 'var(--color-danger)';
        notification.style.borderLeftWidth = '3px';
    } else if (type === 'warning') {
        notification.style.borderLeftColor = 'var(--color-warning)';
        notification.style.borderLeftWidth = '3px';
    }
    
    document.body.appendChild(notification);
    
    // Remover despuÃƒÆ’©s de 3 segundos
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease forwards';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

function getIconForType(type) {
    const icons = {
        success: 'check-circle',
        error: 'exclamation-circle',
        warning: 'exclamation-triangle',
        info: 'info-circle'
    };
    return icons[type] || 'info-circle';
}

// ============ UTILIDADES ============
function formatCurrency(value) {
    return new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: 'USD'
    }).format(value);
}

function formatNumber(value) {
    return new Intl.NumberFormat('es-ES').format(value);
}

function formatDate(date) {
    return new Intl.DateTimeFormat('es-ES', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    }).format(new Date(date));
}

// ============ ESTADÃƒÆ’STICAS DINÃƒÆ’MICAS ============
function generateRandomMetrics() {
    return {
        sales: Math.floor(Math.random() * 100000),
        products: Math.floor(Math.random() * 5000),
        transactions: Math.floor(Math.random() * 100),
        employees: Math.floor(Math.random() * 20)
    };
}

// ============ EXPORTAR DATOS ============
function exportToCSV() {
    showNotification('Exportando datos a CSV...', 'info');
    // AquÃƒÆ’­ irÃƒÆ’­a la lÃƒÆ’³gica real de exportaciÃƒÆ’³n
    setTimeout(() => {
        showNotification('Archivo descargado correctamente', 'success');
    }, 2000);
}

function exportToPDF() {
    showNotification('Generando PDF...', 'info');
    // AquÃƒÆ’­ irÃƒÆ’­a la lÃƒÆ’³gica real de exportaciÃƒÆ’³n
    setTimeout(() => {
        showNotification('PDF generado correctamente', 'success');
    }, 2000);
}

// ============ FILTROS Y BÃƒÆ’Ã…¡SQUEDA ============
function filterTable(table, query) {
    const rows = table.querySelectorAll('tbody tr');
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(query.toLowerCase()) ? '' : 'none';
    });
}

// ============ VALIDACIONES DE FORMULARIOS ============
function validateEmail(email) {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
}

function validatePhone(phone) {
    const regex = /^[\d\s\-\+\(\)]{7,}$/;
    return regex.test(phone);
}

// ============ TEMAS Y PERSONALIZACIÃƒÆ’ââ‚¬Å“N ============
function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
}

function loadThemePreference() {
    const theme = localStorage.getItem('theme') || 'dark';
    if (theme === 'dark') {
        document.body.classList.add('dark-mode');
    }
}

// ============ KEYBOARD SHORTCUTS ============
document.addEventListener('keydown', function(e) {
    // Ctrl/Cmd + K para bÃƒÆ’ºsqueda
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        document.querySelector('.search-box input').focus();
    }
    
    // ESC para cerrar modal
    if (e.key === 'Escape') {
        closeModal();
    }
    
    // Ctrl/Cmd + E para exportar
    if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault();
        exportToCSV();
    }
});

// ============ CÃƒÆ’LCULOS Y MÃƒÆ’ââ‚¬°TRICAS ============
function calculateTotalSales() {
    // FunciÃƒÆ’³n para calcular total de ventas
    return 45230.50;
}

function calculateAverageSalesPerTransaction() {
    // FunciÃƒÆ’³n para calcular promedio por transacciÃƒÆ’³n
    return 1616.09;
}

function getTopSellingProducts() {
    // FunciÃƒÆ’³n para obtener productos mÃƒÆ’¡s vendidos
    return [
        { name: 'Leche Integral 1L', units: 500 },
        { name: 'Pan Integral 600g', units: 450 },
        { name: 'Cereal Premium 500g', units: 320 },
        { name: 'Queso Fresco 200g', units: 280 }
    ];
}

// ============ API CLIENT REAL ============
class APIClient {
    constructor(baseURL = '/api') {
        this.baseURL = baseURL;
    }

    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const token = getToken();
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
                ...options.headers
            },
            ...options
        };

        try {
            const response = await fetch(url, config);

            if (response.status === 401 || response.status === 403) {
                removeToken();
                showLoginOverlay();
                throw new Error('SesiÃƒÆ’³n expirada o no autorizada');
            }

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Error en la solicitud');
            }

            return data;
        } catch (error) {
            console.error(`Error en ${endpoint}:`, error);
            throw error;
        }
    }

    async login(email, password, tenantId = null) {
        const body = { email, password };
        if (tenantId) body.tenantId = tenantId;
        return this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify(body)
        });
    }

    async register(data) {
        return this.request('/auth/register', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async getProfile() {
        return this.request('/auth/me');
    }

    async getDashboardMetrics() {
        return this.request('/dashboard/metrics');
    }

    async getSystemStatus() {
        return this.request('/status');
    }

    async getProducts(params = {}) {
        const query = new URLSearchParams(params).toString();
        return this.request(`/inventory/products${query ? '?' + query : ''}`);
    }

    async createProduct(product) {
        return this.request('/inventory/products', {
            method: 'POST',
            body: JSON.stringify(product)
        });
    }

    async updateProduct(id, product) {
        return this.request(`/inventory/products/${id}`, {
            method: 'PUT',
            body: JSON.stringify(product)
        });
    }

    async deleteProduct(id) {
        return this.request(`/inventory/products/${id}`, {
            method: 'DELETE'
        });
    }

    async getSales(params = {}) {
        const query = new URLSearchParams(params).toString();
        return this.request(`/sales${query ? '?' + query : ''}`);
    }

    async createSale(sale) {
        return this.request('/sales', {
            method: 'POST',
            body: JSON.stringify(sale)
        });
    }

    async getMovements(params = {}) {
        const query = new URLSearchParams(params).toString();
        return this.request(`/warehouse/movements/list${query ? '?' + query : ''}`);
    }

    async createMovement(movement) {
        return this.request('/warehouse/movements', {
            method: 'POST',
            body: JSON.stringify(movement)
        });
    }

    async getReports(type) {
        return this.request(`/reports/${type}`);
    }

    async exportReport(type, format) {
        return this.request(`/reports/export?type=${type}&format=${format}`);
    }

    async getHealth() {
        return this.request('/health');
    }
}// Instancia del cliente API
const apiClient = new APIClient();

// ============ INICIALIZACIÃƒÆ’ââ‚¬Å“N DE API ============
async function initializeAPIData() {
    try {
        // Cargar datos reales del dashboard
        const [metrics, health] = await Promise.all([
            apiClient.getDashboardMetrics(),
            apiClient.getHealth()
        ]);

        console.log('Datos cargados:', { metrics, health });
        
        // Actualizar UI con datos reales
        updateDashboardWithRealData(metrics);
    } catch (error) {
        const message = (error && error.message) || '';
        const isAuthError = /401|403|expirada|no autorizada|unauthorized|forbidden/i.test(message);
        if (isAuthError) {
            removeToken();
            showLoginOverlay();
            showNotification('Sesión expirada o no autorizada', 'error');
            return;
        }
        console.error('Error al cargar datos:', error);
        showNotification('Error al cargar datos - usando datos offline', 'warning');
    }
}

// Actualizar dashboard con datos reales
function updateDashboardWithRealData(metrics) {
    if (!metrics || !metrics.data) return;
    
    const data = metrics.data;
    
    // Actualizar KPIs
    const salesElement = document.querySelector('.kpi-card.sales .kpi-value');
    if (salesElement && data.totalSales !== undefined) {
        salesElement.textContent = formatCurrency(data.totalSales);
    }
    
    const transactionsElement = document.querySelector('.kpi-card.transactions .kpi-value');
    if (transactionsElement && data.totalTransactions !== undefined) {
        transactionsElement.textContent = formatNumber(data.totalTransactions);
    }
    
    const productsElement = document.querySelector('.kpi-card.products .kpi-value');
    if (productsElement && data.totalProducts !== undefined) {
        productsElement.textContent = formatNumber(data.totalProducts);
    }
}

// ============ GRÃƒÆ’FICOS (PLACEHOLDER PARA FUTURAS LIBRERÃƒÆ’AS) ============
function initializeCharts() {
    // Este es un placeholder para futuras integraciones con Chart.js o similar
    console.log('GrÃƒÆ’¡ficos inicializados');
    
    // AquÃƒÆ’­ se pueden integrar librerÃƒÆ’­as como:
    // - Chart.js para grÃƒÆ’¡ficos
    // - D3.js para visualizaciones avanzadas
    // - ApexCharts para grÃƒÆ’¡ficos interactivos
}

// ============ SOPORTE OFFLINE ============
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {
        console.log('Service Worker no disponible');
    });
}

// ============ MONITOREO DE PERFORMANCE ============
function logPerformanceMetrics() {
    if (window.performance) {
        const perfData = window.performance.timing;
        const navigationStart = perfData.navigationStart || 0;
        const loadEventEnd = perfData.loadEventEnd || 0;
        const pageLoadTime = loadEventEnd > navigationStart 
            ? loadEventEnd - navigationStart 
            : 0;
        console.log(`Tiempo de carga: ${pageLoadTime}ms`);
    }
}

// Ejecutar al cargar la pÃƒÆ’¡gina
window.addEventListener('load', logPerformanceMetrics);

// ============ ATAJOS DE NAVEGACIÃƒÆ’ââ‚¬Å“N ============
window.gproaApp = {
    navigate: navigateToSection,
    openModal: openModal,
    closeModal: closeModal,
    notify: showNotification,
    api: apiClient,
    formatCurrency: formatCurrency,
    formatNumber: formatNumber
};

console.log('%c GProA Sistema de Punto de Venta', 'color: #3b82f6; font-size: 16px; font-weight: bold;');
console.log('%c VersiÃƒÆ’³n 1.0.0 - Modo Demo', 'color: #8b5cf6; font-size: 12px;');
console.log('Disponible: window.gproaApp');







