<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Administrador · Tiendas Yolo®</title>
  
  <meta name="robots" content="noindex, nofollow">
  <meta name="theme-color" content="#9e3c71">
  <meta name="application-name" content="Administrador">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="apple-mobile-web-app-title" content="Administrador">
  <link rel="icon" type="image/png" href="favicon.png?v=37">
  <link rel="apple-touch-icon" href="icon-192.png?v=37">
  <link rel="manifest" href="manifest-admin.webmanifest?v=37">

  <!-- Google Fonts: Playfair Display & Plus Jakarta Sans -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com">
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">

  <link rel="stylesheet" href="styles.css?v=20261223_v37">
  <style>
    /* Estilos Luxury Backoffice Tiendas Yolo */
    :root {
      --admin-topbar-h: 70px;
    }
    .admin-luxury-header {
      background: linear-gradient(135deg, #9e3c71 0%, #cb5b95 55%, #d585ac 100%);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      color: #fff;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      position: sticky;
      top: 0;
      z-index: 1000;
      box-shadow: 0 4px 20px rgba(203, 91, 149, 0.28);
      border-bottom: 2px solid var(--ty-pastel-light);
    }
    .admin-brand-wrap {
      display: flex;
      align-items: center;
      gap: 12px;
      text-decoration: none;
      color: inherit;
    }
    .admin-brand-logo {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: 2px solid #e7c2d3;
      box-shadow: 0 0 12px rgba(231, 194, 211, 0.55);
      object-fit: cover;
    }
    .admin-brand-title {
      font-family: var(--font-serif);
      font-size: 1.25rem;
      font-weight: 700;
      letter-spacing: -0.02em;
      line-height: 1.1;
      color: #ffffff;
    }
    .admin-badge-pro {
      background: linear-gradient(135deg, #FFF9D2, #FFE57F);
      color: #7c144e;
      font-size: 0.7rem;
      font-weight: 800;
      padding: 2px 9px;
      border-radius: var(--radius-pill);
      letter-spacing: 0.05em;
      text-transform: uppercase;
      box-shadow: 0 2px 8px rgba(255, 229, 127, 0.45);
      border: 1px solid rgba(229, 190, 78, 0.6);
      display: inline-block;
      margin-left: 6px;
    }
    .admin-brand-subtitle {
      font-size: 0.74rem;
      color: rgba(255, 255, 255, 0.88);
    }

    .admin-controls-group {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .admin-profile-pill {
      background: rgba(255, 255, 255, 0.18);
      border: 1px solid rgba(255, 255, 255, 0.35);
      color: #ffffff;
      padding: 6px 12px;
      border-radius: var(--radius-pill);
      font-size: 0.76rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 2px 6px rgba(0,0,0,0.1);
    }

    @media (max-width: 820px) {
      .admin-luxury-header {
        position: relative;
        flex-direction: column;
        align-items: stretch;
        gap: 12px;
        padding: 12px 14px;
      }
      .admin-brand-wrap {
        justify-content: flex-start;
      }
      .admin-controls-group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-start;
        width: 100%;
        gap: 8px;
      }
      .bcv-admin-pill, .cloud-admin-pill, .admin-profile-pill {
        font-size: 0.72rem;
        padding: 5px 10px;
      }
      .admin-circle-btn {
        width: 36px;
        height: 36px;
        font-size: 0.95rem;
      }
      .admin-subnav-bar {
        position: sticky;
        top: 0;
        z-index: 800;
        overflow-x: auto;
        flex-wrap: nowrap;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
        padding: 8px 10px;
        gap: 6px;
        background: var(--bg-surface);
      }
      .admin-subnav-bar::-webkit-scrollbar {
        display: none;
      }
      .admin-tab-btn {
        flex-shrink: 0;
        white-space: nowrap;
        font-size: 0.8rem;
        padding: 7px 12px;
      }
    }
    .admin-circle-btn {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.1);
      color: #ffffff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1rem;
      cursor: pointer;
      transition: all var(--transition-fast);
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
    }
    .admin-circle-btn:hover {
      background: rgba(255, 255, 255, 0.25);
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
      border-color: var(--ty-rose-gold);
    }
    .admin-circle-btn.btn-fast-order {
      background: linear-gradient(135deg, #f59e0b, #d97706);
      border-color: #f59e0b;
      color: #1a0815;
      font-weight: 800;
      box-shadow: 0 0 14px rgba(245, 158, 11, 0.5);
    }
    .admin-circle-btn.btn-fast-order:hover {
      background: linear-gradient(135deg, #fbbf24, #f59e0b);
      transform: scale(1.06);
    }

    .bcv-admin-pill {
      background: #e0f2fe;
      border: 1px solid rgba(3, 105, 161, 0.25);
      color: #0369a1;
      padding: 6px 14px;
      border-radius: var(--radius-pill);
      font-size: 0.78rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      transition: all var(--transition-fast);
    }
    .bcv-admin-pill:hover {
      background: #bae6fd;
      border-color: #0284c7;
      transform: translateY(-1px);
    }
    .bcv-pulse-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #0284c7;
      box-shadow: 0 0 8px #0284c7;
      animation: pulse-glow 2s infinite;
    }
    @keyframes pulse-glow {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.4; transform: scale(0.85); }
    }

    .cloud-admin-pill {
      background: #e0f2fe;
      border: 1px solid rgba(3, 105, 161, 0.25);
      color: #0369a1;
      padding: 6px 14px;
      border-radius: var(--radius-pill);
      font-size: 0.78rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      transition: all var(--transition-fast);
    }
    .cloud-admin-pill:hover {
      background: #bae6fd;
      border-color: #0284c7;
    }
    .cloud-admin-pill.online {
      background: #e0f2fe;
      border-color: rgba(3, 105, 161, 0.25);
      color: #0369a1;
    }

    /* Sub-nav Administrativo */
    .admin-subnav-bar {
      display: flex;
      gap: 6px;
      overflow-x: auto;
      padding: 12px 20px;
      background: var(--bg-surface);
      border-bottom: 1px solid var(--border-light);
      position: sticky;
      top: var(--admin-topbar-h);
      z-index: 900;
      box-shadow: var(--shadow-sm);
    }
    .admin-tab-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 9px 18px;
      border-radius: var(--radius-pill);
      border: 1px solid var(--border-light);
      background: var(--bg-subtle);
      color: var(--text-secondary);
      font-weight: 600;
      font-size: 0.86rem;
      cursor: pointer;
      white-space: nowrap;
      transition: all var(--transition-fast);
    }
    .admin-tab-btn:hover {
      background: var(--ty-pink-soft);
      color: var(--ty-primary);
      border-color: var(--border-rose);
    }
    .admin-tab-btn.active {
      background: linear-gradient(135deg, #e7c2d3, #d585ac);
      color: #471431;
      border-color: #cb5b95;
      font-weight: 700;
      box-shadow: 0 4px 12px rgba(213, 133, 172, 0.38);
    }
    .tab-badge {
      background: #ef4444;
      color: #ffffff;
      font-size: 0.72rem;
      font-weight: 800;
      padding: 1px 7px;
      border-radius: var(--radius-pill);
    }
    .tab-badge.tab-badge-soft {
      background: #cb5b95;
      color: #ffffff;
    }
    .admin-tab-btn.active .tab-badge.tab-badge-soft {
      background: #471431;
      color: #fdf6f9;
    }

    /* PIN Lock */
    .pin-lock-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 4, 10, 0.96);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      z-index: 99999;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .pin-box {
      background: var(--bg-surface);
      border: 1px solid var(--border-rose);
      border-radius: var(--radius-lg);
      padding: 36px 30px;
      max-width: 380px;
      width: 100%;
      text-align: center;
      box-shadow: var(--shadow-lg), 0 0 30px rgba(112, 26, 73, 0.25);
    }
    .pin-logo {
      width: 72px;
      height: 72px;
      border-radius: 50%;
      margin: 0 auto 14px;
      border: 3px solid var(--ty-rose-gold);
      box-shadow: 0 4px 16px rgba(212, 122, 148, 0.4);
    }
    .pin-input {
      font-size: 2rem;
      letter-spacing: 0.35em;
      text-align: center;
      width: 100%;
      padding: 12px;
      margin: 18px 0;
      background: var(--bg-subtle);
      border: 2px solid var(--border-rose);
      border-radius: var(--radius-md);
      color: var(--text-primary);
      font-weight: 800;
    }
    .pin-input:focus {
      outline: none;
      border-color: var(--ty-primary);
      box-shadow: 0 0 0 4px rgba(112, 26, 73, 0.2);
    }

    /* Finanzas Multi-Divisa Cards */
    .finance-currencies-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 14px;
      margin-bottom: 20px;
    }
    .currency-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-light);
      border-radius: var(--radius-md);
      padding: 16px;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 6px;
      position: relative;
      overflow: hidden;
      transition: all var(--transition-fast);
    }
    .currency-card:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-md);
    }
    .currency-card::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      bottom: 0;
      width: 4px;
    }
    .currency-card.pm-card::before { background: #10b981; }
    .currency-card.cash-card::before { background: #059669; }
    .currency-card.binance-card::before { background: #f59e0b; }
    .currency-card.zelle-card::before { background: #7c3aed; }

    .currency-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .currency-name {
      font-size: 0.8rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
    }
    .currency-val-main {
      font-size: 1.5rem;
      font-weight: 800;
      color: var(--text-primary);
      line-height: 1.1;
    }
    .currency-val-sub {
      font-size: 0.82rem;
      color: var(--text-secondary);
      font-weight: 600;
    }

    /* Desglose de Gastos Cards */
    .expense-cat-progress-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-bottom: 12px;
    }
    .expense-cat-header {
      display: flex;
      justify-content: space-between;
      font-size: 0.82rem;
      font-weight: 700;
      color: var(--text-primary);
    }
    .expense-progress-bar-bg {
      background: var(--bg-subtle);
      border-radius: var(--radius-pill);
      height: 8px;
      overflow: hidden;
      width: 100%;
    }
    .expense-progress-bar-fill {
      height: 100%;
      border-radius: var(--radius-pill);
      background: linear-gradient(90deg, #f59e0b, #ef4444);
      transition: width 0.5s ease;
    }

    /* Manicuristas CRM Cards */
    .crm-banner-info {
      background: linear-gradient(135deg, rgba(112, 26, 73, 0.08), rgba(212, 122, 148, 0.12));
      border: 1px solid var(--border-rose);
      border-radius: var(--radius-md);
      padding: 16px 20px;
      margin-bottom: 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }

    /* Reporte Z Cierre de Caja Modal */
    .report-z-sheet {
      background: #ffffff;
      color: #111827;
      padding: 24px;
      border-radius: var(--radius-md);
      font-family: 'Courier New', Courier, monospace;
      border: 1px dashed #9ca3af;
      margin: 16px 0;
      line-height: 1.4;
    }
    .report-z-sheet h3 {
      text-align: center;
      font-size: 1.2rem;
      margin-bottom: 4px;
    }
    .report-z-sheet .center-text { text-align: center; font-size: 0.85rem; }
    .report-z-sheet .divider-line { border-top: 1px dashed #6b7280; margin: 10px 0; }
    .report-z-sheet .row-item { display: flex; justify-content: space-between; font-size: 0.9rem; }
    .report-z-sheet .row-item.bold-row { font-weight: bold; font-size: 1rem; }

    /* Guía de Operaciones Cards */
    .admin-guide-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 20px;
      margin-top: 16px;
    }
    .admin-guide-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-light);
      border-radius: var(--radius-lg);
      padding: 24px;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 12px;
      transition: all var(--transition-fast);
      position: relative;
    }
    .admin-guide-card:hover {
      transform: translateY(-3px);
      box-shadow: var(--shadow-md);
      border-color: var(--border-rose);
    }
    .guide-step-badge {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: var(--ty-primary);
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 0.9rem;
    }
    .guide-card-title {
      font-family: var(--font-serif);
      font-size: 1.15rem;
      color: var(--ty-primary);
      font-weight: 700;
    }
    .guide-card-text {
      font-size: 0.88rem;
      color: var(--text-secondary);
      line-height: 1.5;
    }
  </style>
</head>
<body class="theme-light">

  <!-- =================================================================== -->
  <!-- PANTALLA DE SEGURIDAD / PIN DE ACCESO AL BACKOFFICE -->
  <!-- =================================================================== -->
  <div id="pin-lock-modal" class="pin-lock-overlay" style="display:none;">
    <div class="pin-box">
      <img src="logo-yolo.png?v=16" alt="Tiendas Yolo" class="pin-logo" onerror="this.onerror=null; this.src='assets/logo-yolo.png'">
      <h3 style="font-family:var(--font-serif); font-size:1.4rem; color:var(--ty-primary); margin-bottom:4px;">Tiendas Yolo®</h3>
      <p style="font-size:0.86rem; color:var(--text-secondary); margin-bottom:14px;">
        Acceso Seguro al Panel de Gestión & Finanzas.<br>
        Selecciona tu usuario e ingresa tu PIN:
      </p>

      <!-- SELECTOR DE USUARIO -->
      <div style="margin-bottom:14px; text-align:left;">
        <label for="select-admin-user" style="font-size:0.78rem; font-weight:700; color:var(--text-main); display:block; margin-bottom:5px;">
          👤 Usuario:
        </label>
        <select id="select-admin-user" class="form-select" style="width:100%; padding:10px 12px; font-size:0.9rem; font-weight:600; border-radius:var(--radius-md);">
          <option value="carlos" selected>👑 Carlos Morillo (Dueño / Fundador)</option>
          <option value="iyasely">👑 Iyasely Beltran (Dueña / Fundadora)</option>
          <option value="moises">👤 Moisés González (Soporte Técnico & Dev)</option>
        </select>
      </div>
      
      <div style="margin-bottom:16px;">
        <label for="input-admin-pin" style="font-size:0.78rem; font-weight:700; color:var(--text-main); display:block; text-align:left; margin-bottom:5px;">
          🔑 PIN Personal de Seguridad:
        </label>
        <input type="password" id="input-admin-pin" class="pin-input" inputmode="numeric" maxlength="10" placeholder="••••" autocomplete="off" autofocus>
      </div>
      
      <button class="btn-primary" id="btn-unlock-pin" style="width:100%; justify-content:center; padding:14px; font-weight:800; font-size:1rem; border-radius:var(--radius-pill);">
        🔓 Ingresar al Sistema
      </button>

      <p style="font-size:0.74rem; color:var(--text-muted); margin-top:14px; line-height:1.4;">
        🔒 Acceso privado con PIN individual por usuario. Puedes personalizar tu clave en <strong>Config &amp; Nube</strong>.
      </p>
      <div style="margin-top:12px;">
        <a href="https://moigon2408xp-pixel.github.io/Tiendas-Yolo/" style="font-size:0.85rem; color:var(--ty-rose-gold); text-decoration:none; font-weight:600;">
          ← Volver a la Tienda Pública
        </a>
      </div>
    </div>
  </div>

  <!-- =================================================================== -->
  <!-- HEADER LUXURY DE TIENDAS YOLO (CONTROLES ADMINISTRATIVOS) -->
  <!-- =================================================================== -->
  <header class="admin-luxury-header">
    <a href="#admin-dashboard" class="admin-brand-wrap" title="Ir al Dashboard General">
      <img src="logo-yolo.png?v=16" alt="Tiendas Yolo" class="admin-brand-logo" onerror="this.onerror=null; this.src='assets/logo-yolo.png'">
      <div>
        <div class="admin-brand-title">
          Tiendas Yolo®
        </div>
        <div class="admin-brand-subtitle">Backoffice · Finanzas · Tienda Online Maracaibo</div>
      </div>
    </a>

    <!-- CONTROLES CIRCULARES & STATUS EN VIVO -->
    <div class="admin-controls-group">

      <!-- Botón Volver a la Tienda Web Pública -->
      <a href="https://moigon2408xp-pixel.github.io/Tiendas-Yolo/" class="admin-pill-btn" style="text-decoration:none; display:inline-flex; align-items:center; gap:6px; background:linear-gradient(135deg, #e7c2d3, #d585ac); color:#471431; padding:6px 12px; border-radius:var(--radius-pill); font-weight:700; font-size:0.8rem; box-shadow:0 2px 8px rgba(0,0,0,0.15);" title="Ver Tienda Web Pública">
        🛍️ Tienda
      </a>

      <!-- Botón Modo Edición Web (Solo accesible estando autenticado aquí) -->
      <a href="https://moigon2408xp-pixel.github.io/Tiendas-Yolo/?mode=edit" id="btn-open-live-editor" class="admin-pill-btn" style="text-decoration:none; display:inline-flex; align-items:center; gap:6px; background:rgba(255,255,255,0.2); color:#fff; border:1px solid rgba(255,255,255,0.4); padding:6px 12px; border-radius:var(--radius-pill); font-weight:700; font-size:0.8rem;" title="Abrir Tienda en Modo Edición en Vivo">
        ✏️ Editar Web
      </a>

      <!-- Botón Instalar Acceso Directo "Administrador" en el Teléfono -->
      <button type="button" class="admin-circle-btn" id="btn-install-admin-pwa" title="📲 Instalar ícono 'Administrador' en tu teléfono">
        📲
      </button>

      <!-- Botón Compartir Enlace Público de la Tienda -->
      <button type="button" class="admin-pill-btn" id="btn-share-store-top" style="border:1px solid rgba(255,255,255,0.45); cursor:pointer; display:inline-flex; align-items:center; gap:5px; background:rgba(255,255,255,0.92); color:#471431; padding:6px 12px; border-radius:var(--radius-pill); font-weight:800; font-size:0.8rem; box-shadow:0 2px 8px rgba(0,0,0,0.12);" title="Compartir enlace público y descargar Código QR de la tienda">
        📤 Compartir / QR
      </button>

      <!-- Tasa Activa de la Tienda (Click para configurar en Config & Nube) -->
      <div class="bcv-admin-pill" id="topbar-bcv-pill" title="Tasa activa de la tienda (Bs./$). Clic para cambiarla en Config & Nube">
        <span class="bcv-pulse-dot"></span>
        <span>Tasa Tienda: <strong id="topbar-bcv-rate">Bs. 1.100,00</strong> / $</span>
      </div>

      <!-- Estado Google Sheets en vivo -->
      <div class="cloud-admin-pill online" id="topbar-cloud-pill" title="Respaldo y base de datos Google Sheets permanente">
        <span>☁️</span>
        <span id="topbar-cloud-text">Sheets Online</span>
      </div>

      <!-- Botón Cierre de Caja Diario (Reporte Z) -->
      <button type="button" class="admin-circle-btn" id="btn-topbar-report-z" title="🧾 Cierre de Caja Diario (Reporte Z)">
        🧾
      </button>

      <!-- Botón Manual & Guía de Gestión -->
      <button type="button" class="admin-circle-btn" id="btn-topbar-guide" title="🎓 Manual de Gestión y Enseñanza de Uso">
        🎓
      </button>

      <!-- Perfil de Usuario Autenticado -->
      <div class="admin-profile-pill" id="admin-profile-badge" title="Toca aquí para cambiar de usuario o bloquear sesión" style="cursor:pointer;">
        <span class="bcv-pulse-dot" style="background:#e7c2d3; box-shadow:0 0 8px #e7c2d3;"></span>
        <span id="admin-profile-name">👤 Moisés González (Admin)</span>
      </div>

      <!-- Forzar Actualización en Dispositivos PWA -->
      <button type="button" class="admin-circle-btn" id="btn-topbar-force-refresh" title="🔄 Forzar Actualización y Limpiar Caché en Clientes">
        🔄
      </button>

      <!-- Modo Oscuro / Claro -->
      <button type="button" class="admin-circle-btn" id="btn-toggle-theme" title="Cambiar Tema (Claro / Oscuro)">
        🌓
      </button>

      <!-- Bloquear Sesión PIN -->
      <button type="button" class="admin-circle-btn" id="btn-lock-session" title="🔒 Bloquear Sesión con PIN">
        🔒
      </button>

    </div>
  </header>

  <!-- =================================================================== -->
  <!-- BARRA DE SUB-MÓDULOS ADMINISTRATIVOS -->
  <!-- =================================================================== -->
  <nav class="admin-subnav-bar">
    <button type="button" class="admin-tab-btn active" data-tab="admin-dashboard">
      <span>📊</span>
      <span>Dashboard</span>
    </button>
    <button type="button" class="admin-tab-btn" data-tab="admin-sales">
      <span>🧾</span>
      <span>Registro de Ventas</span>
      <span class="tab-badge tab-badge-soft" id="admin-sales-today-count">0</span>
    </button>
    <button type="button" class="admin-tab-btn" data-tab="admin-orders">
      <span>📦</span>
      <span>Pedidos</span>
      <span class="tab-badge" id="admin-orders-pending-count">0</span>
    </button>
    <button type="button" class="admin-tab-btn" data-tab="admin-quotes">
      <span>📝</span>
      <span>Cotizaciones Pro</span>
    </button>
    <button type="button" class="admin-tab-btn" data-tab="admin-finances">
      <span>💰</span>
      <span>Finanzas & Flujo de Caja</span>
    </button>
    <button type="button" class="admin-tab-btn" data-tab="admin-inventory">
      <span>🗃️</span>
      <span>Inventario (SKU Único)</span>
    </button>
    <button type="button" class="admin-tab-btn" data-tab="admin-clients">
      <span>👥</span>
      <span>Manicuristas (CRM)</span>
    </button>
    <button type="button" class="admin-tab-btn" data-tab="admin-guide">
      <span>🎓</span>
      <span>Manual de Operación</span>
    </button>
    <button type="button" class="admin-tab-btn" data-tab="admin-settings">
      <span>⚙️</span>
      <span>Config & Nube</span>
    </button>
  </nav>

  <!-- =================================================================== -->
  <!-- CONTENIDO PRINCIPAL DE MÓDULOS -->
  <!-- =================================================================== -->
  <main class="main-content" style="padding:20px;">

    <!-- SUB-VISTA 1: DASHBOARD EJECUTIVO -->
    <div id="subtab-admin-dashboard" class="admin-subtab-content active">

      <!-- ACCESOS RÁPIDOS DE OPERACIÓN DIARIA -->
      <div class="dash-quick-bar">
        <button type="button" class="btn-primary dash-quick-primary" id="btn-dash-new-sale">
          🧾 + Registrar Venta Directa
        </button>
        <button type="button" class="btn-secondary" id="btn-dash-go-sales">
          📋 Ver Registro de Ventas
        </button>
        <button type="button" class="btn-secondary" id="btn-dash-quick-movement">
          💰 + Movimiento de Caja
        </button>
      </div>

      <!-- BANDA DE TASA ACTIVA DE TIENDA + REFERENCIAS INFORMATIVAS (SOLO BACKOFFICE) -->
      <div class="rates-strip-card">
        <div class="rates-strip-items">
          <div class="rate-ref-chip chip-fixed-active">
            <span class="rate-chip-lbl" id="dash-active-rate-label">🏷️ Tasa de la Tienda (Activa)</span>
            <strong id="dash-active-rate-val">Bs. 1.100,00</strong>
            <span class="rate-chip-sub" id="dash-active-rate-spread">Activa en Tienda, POS y Cotizaciones</span>
          </div>
          <div class="rate-ref-chip chip-bcv-usd">
            <span class="rate-chip-lbl">💵 BCV Dólar (Solo ref.)</span>
            <strong id="dash-ref-bcv-usd">Bs. 947,40</strong>
          </div>
          <div class="rate-ref-chip chip-bcv-eur">
            <span class="rate-chip-lbl">💶 BCV Euro (Solo ref.)</span>
            <strong id="dash-ref-bcv-eur">Bs. 1.011,45</strong>
          </div>
          <div class="rate-ref-chip chip-binance">
            <span class="rate-chip-lbl">🟡 Binance / P2P (Solo ref.)</span>
            <strong id="dash-ref-binance">Bs. 1.061,26</strong>
          </div>
        </div>
        <div class="rates-strip-actions">
          <button type="button" class="btn-micro" id="btn-dash-refresh-rates" title="Actualizar referencias informativas (no altera tus precios)">🔄 Referencias</button>
          <button type="button" class="btn-primary" id="btn-dash-config-rates" style="padding:7px 14px; font-size:0.8rem;">⚙️ Cambiar Tasa Tienda</button>
        </div>
      </div>
      
      <!-- TARJETAS KPI -->
      <div class="kpi-grid">
        <div class="kpi-card card-revenue">
          <div class="kpi-icon-wrap">💵</div>
          <div class="kpi-info">
            <span class="kpi-title">Ventas Totales</span>
            <h3 class="kpi-value" id="kpi-total-sales-usd">$0.00</h3>
            <span class="kpi-sub" id="kpi-total-sales-bs">Bs. 0.00</span>
          </div>
        </div>
        <div class="kpi-card card-net-profit">
          <div class="kpi-icon-wrap">📈</div>
          <div class="kpi-info">
            <span class="kpi-title">Ganancia Neta</span>
            <h3 class="kpi-value highlight-profit" id="kpi-net-profit-usd">$0.00</h3>
            <span class="kpi-sub" id="kpi-profit-margin">Margen neto: 0%</span>
          </div>
        </div>
        <div class="kpi-card card-orders">
          <div class="kpi-icon-wrap">📦</div>
          <div class="kpi-info">
            <span class="kpi-title">Pedidos Activos</span>
            <h3 class="kpi-value" id="kpi-active-orders-count">0</h3>
            <span class="kpi-sub" id="kpi-orders-delivered-count">0 entregados</span>
          </div>
        </div>
        <div class="kpi-card card-inventory-alert">
          <div class="kpi-icon-wrap">⚠️</div>
          <div class="kpi-info">
            <span class="kpi-title">Stock Crítico</span>
            <h3 class="kpi-value" id="kpi-low-stock-count">0</h3>
            <span class="kpi-sub">Insumos por reponer</span>
          </div>
        </div>
      </div>

      <!-- DOS COLUMNAS: CUENTAS Y PEDIDOS RECIENTES -->
      <div class="dashboard-two-cols">
        <div class="panel-box">
          <div class="panel-header">
            <h4 class="panel-title">👛 Balance de Cajas y Cuentas</h4>
            <button class="btn-micro" id="btn-dash-new-movement">+ Movimiento</button>
          </div>
          <div class="accounts-grid" id="dashboard-accounts-container"></div>
        </div>

        <div class="panel-box">
          <div class="panel-header">
            <h4 class="panel-title">🚚 Pedidos Recientes por Despachar</h4>
            <button class="btn-micro" id="btn-dash-see-all-orders">Ver Todos</button>
          </div>
          <div class="recent-orders-list" id="dashboard-recent-orders-container"></div>
        </div>
      </div>

      <!-- DESGLOSE FINANCIERO -->
      <div class="panel-box full-width-panel">
        <div class="panel-header">
          <h4 class="panel-title">📊 Desglose Financiero (Ingresos vs Costos vs Gastos)</h4>
          <span class="panel-tag">Tiempo Real</span>
        </div>
        <div class="finance-bars-summary" id="dashboard-finance-bars"></div>
      </div>

    </div>

    <!-- SUB-VISTA 1B: REGISTRO DE VENTAS EFECTIVAS (CUADERNO DIGITAL) -->
    <div id="subtab-admin-sales" class="admin-subtab-content" style="display:none;">
      
      <!-- BANNER PRINCIPAL DEL MÓDULO -->
      <div class="sales-hero-banner">
        <div class="sales-hero-text">
          <h3 class="sales-hero-title">🧾 Registro de Ventas Efectivas</h3>
          <p class="sales-hero-desc">
            Anota aquí las ventas que concretes por WhatsApp, teléfono, Instagram o en persona (fuera de la tienda web).
            Al guardar una venta, el sistema <strong>descuenta el stock automáticamente</strong>, registra el ingreso en tu <strong>Caja / Libro Diario</strong> y actualiza el historial de la clienta.
          </p>
        </div>
        <div class="sales-hero-actions">
          <button type="button" class="btn-primary sales-cta-btn" id="btn-open-direct-sale">
            ➕ Registrar Venta Directa
          </button>
          <button type="button" class="btn-secondary" id="btn-export-sales-csv">
            📥 Exportar CSV
          </button>
        </div>
      </div>

      <!-- FILTROS DE PERÍODO CONTABLE (DIARIO, SEMANAL, MENSUAL, PERSONALIZADO) -->
      <div class="finance-date-filter-bar sales-period-bar">
        <span style="font-weight:700; font-size:0.86rem; color:var(--text-main);">📅 Período:</span>
        <button type="button" class="btn-filter-date btn-sales-period active" data-sales-period="today">Hoy (Diario)</button>
        <button type="button" class="btn-filter-date btn-sales-period" data-sales-period="week">Esta Semana</button>
        <button type="button" class="btn-filter-date btn-sales-period" data-sales-period="month">Este Mes</button>
        <button type="button" class="btn-filter-date btn-sales-period" data-sales-period="all">Todo el Historial</button>
        <button type="button" class="btn-filter-date btn-sales-period" data-sales-period="custom" id="btn-sales-period-custom">📆 Personalizado</button>

        <div id="sales-custom-range-inputs" class="sales-custom-range-box" style="display:none;">
          <span style="font-size:0.8rem; font-weight:700; color:var(--text-main);">Desde:</span>
          <input type="date" id="sales-range-from" class="form-input" style="padding:5px 9px; font-size:0.82rem; width:auto;">
          <span style="font-size:0.8rem; font-weight:700; color:var(--text-main);">Hasta:</span>
          <input type="date" id="sales-range-to" class="form-input" style="padding:5px 9px; font-size:0.82rem; width:auto;">
          <button type="button" class="btn-primary" id="btn-apply-sales-custom-range" style="padding:5px 14px; font-size:0.82rem; border-radius:var(--radius-pill);">
            🔍 Filtrar
          </button>
        </div>
      </div>

      <!-- TARJETAS KPI DE VENTAS DEL PERÍODO -->
      <div class="kpi-grid" style="margin-bottom:18px;">
        <div class="kpi-card">
          <div class="kpi-icon-wrap" style="background:rgba(213,133,172,0.22); color:#9e3c71;">💵</div>
          <div class="kpi-info">
            <span class="kpi-title">Ventas Efectivas</span>
            <h3 class="kpi-value" id="sales-kpi-total-usd">$0.00</h3>
            <span class="kpi-sub" id="sales-kpi-total-bs">Bs. 0,00 · 0 ventas</span>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-wrap" style="background:#fdf2f8; color:#cb5b95;">🛍️</div>
          <div class="kpi-info">
            <span class="kpi-title">Unidades Vendidas</span>
            <h3 class="kpi-value" id="sales-kpi-units">0</h3>
            <span class="kpi-sub" id="sales-kpi-avg-ticket">Ticket prom: $0.00</span>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-wrap" style="background:#dcfce7; color:#15803d;">📈</div>
          <div class="kpi-info">
            <span class="kpi-title">Ganancia Estimada</span>
            <h3 class="kpi-value highlight-profit" id="sales-kpi-profit-usd">$0.00</h3>
            <span class="kpi-sub" id="sales-kpi-margin">Margen: 0%</span>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-wrap" style="background:#fef3c7; color:#b45309;">🛵</div>
          <div class="kpi-info">
            <span class="kpi-title">Deliveries Cobrados</span>
            <h3 class="kpi-value" id="sales-kpi-deliveries-usd">$0.00</h3>
            <span class="kpi-sub" id="sales-kpi-deliveries-sub">Bs. 0,00 · 0 deliveries</span>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-wrap" style="background:#e0f2fe; color:#0369a1;">💳</div>
          <div class="kpi-info" style="min-width:0; flex:1;">
            <span class="kpi-title">Por Método de Pago</span>
            <div id="sales-kpi-methods" class="sales-methods-mini-list">Sin cobros en el período</div>
          </div>
        </div>
      </div>

      <!-- FILTRO POR CANAL Y BUSCADOR -->
      <div class="module-action-bar" style="margin-bottom:14px;">
        <div class="filters-row">
          <button type="button" class="filter-pill active" data-sales-channel="all">Todas (<span id="sales-count-all">0</span>)</button>
          <button type="button" class="filter-pill" data-sales-channel="directa">📱 Directas / Tlf (<span id="sales-count-direct">0</span>)</button>
          <button type="button" class="filter-pill" data-sales-channel="web">🌐 Tienda Web (<span id="sales-count-web">0</span>)</button>
          <label class="sales-show-void-toggle">
            <input type="checkbox" id="sales-toggle-voided">
            <span>Ver anuladas</span>
          </label>
        </div>
        <div class="search-micro-box wide-search">
          <input type="text" id="sales-search-input" placeholder="Buscar por clienta, producto, pago o folio...">
        </div>
      </div>

      <!-- LISTADO DE VENTAS EFECTIVAS (TABLA EN PC + TARJETAS EN CELULAR) -->
      <div class="panel-box full-width-panel">
        <div class="panel-header">
          <h4 class="panel-title">📒 Historial de Ventas Efectivas</h4>
          <span class="panel-tag" id="sales-period-badge">Hoy</span>
        </div>

        <!-- Vista Tabla (Computadora) -->
        <div class="table-responsive sales-desktop-view">
          <table class="styled-table" id="sales-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Folio / Canal</th>
                <th>Clienta</th>
                <th>Productos Vendidos</th>
                <th>Pago</th>
                <th>Total Venta</th>
                <th>Ganancia Est.</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="sales-table-body"></tbody>
          </table>
        </div>

        <!-- Vista Tarjetas (Celular) -->
        <div class="sales-mobile-view" id="sales-mobile-cards"></div>
      </div>

    </div>

    <!-- SUB-VISTA 2: GESTIÓN DE PEDIDOS -->
    <div id="subtab-admin-orders" class="admin-subtab-content" style="display:none;">
      <div class="module-action-bar">
        <div class="filters-row">
          <button class="filter-pill active" data-order-filter="all">Todos (<span id="count-filter-all">0</span>)</button>
          <button class="filter-pill" data-order-filter="Pendiente">Pendientes (<span id="count-filter-pending">0</span>)</button>
          <button class="filter-pill" data-order-filter="Confirmado">Confirmados (<span id="count-filter-confirmed">0</span>)</button>
          <button class="filter-pill" data-order-filter="En Preparación">En Preparación (<span id="count-filter-prep">0</span>)</button>
          <button class="filter-pill" data-order-filter="En Delivery">En Delivery (<span id="count-filter-delivery">0</span>)</button>
          <button class="filter-pill" data-order-filter="Entregado">Entregados (<span id="count-filter-delivered">0</span>)</button>
        </div>
        <div class="action-buttons">
          <button type="button" class="btn-primary" id="btn-orders-new-manual">➕ Nuevo Pedido Manual / WhatsApp</button>
          <button class="btn-secondary" id="btn-export-orders-csv">📥 Exportar Pedidos (CSV)</button>
        </div>
      </div>

      <div class="orders-admin-list" id="admin-orders-container"></div>
    </div>

    <!-- SUB-VISTA 3: COTIZACIONES PRO -->
    <div id="subtab-admin-quotes" class="admin-subtab-content" style="display:none;">
      <div class="module-action-bar">
        <div class="search-micro-box wide-search">
          <input type="text" id="quotes-search-input" placeholder="Buscar cotización por cliente o nro...">
        </div>
        <div class="action-buttons">
          <button class="btn-primary" id="btn-open-quote-builder">+ Nueva Cotización Formal</button>
        </div>
      </div>

      <div class="panel-box full-width-panel">
        <div class="table-responsive">
          <table class="styled-table" id="quotes-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Fecha</th>
                <th>Manicurista / Salón</th>
                <th>Teléfono</th>
                <th>Insumos</th>
                <th>Total Bs.</th>
                <th>Ref. USD</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="quotes-table-body"></tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- SUB-VISTA 4: FINANZAS COMPLETAS & FLUJO MULTI-DIVISA -->
    <div id="subtab-admin-finances" class="admin-subtab-content" style="display:none;">
      
      <!-- BARRA DE FILTRO POR FECHAS CONTABLES -->
      <!-- BARRA DE FILTRO POR FECHAS CONTABLES -->
      <div class="finance-date-filter-bar">
        <span style="font-weight:700; font-size:0.88rem; color:var(--text-main);">📅 Período Contable:</span>
        <button type="button" class="btn-filter-date active" data-period="today">Hoy</button>
        <button type="button" class="btn-filter-date" data-period="week">Esta Semana</button>
        <button type="button" class="btn-filter-date" data-period="month">Este Mes</button>
        <button type="button" class="btn-filter-date" data-period="year">Este Año</button>
        <button type="button" class="btn-filter-date" data-period="all">Histórico Completo</button>
        <button type="button" class="btn-filter-date" data-period="custom" id="btn-period-custom">📆 Rango Personalizado</button>

        <div id="finance-custom-range-inputs" style="display:none; align-items:center; gap:8px; margin-top:8px; width:100%; flex-wrap:wrap; background:rgba(234,111,191,0.08); padding:8px 12px; border-radius:var(--radius-md); border:1px dashed var(--border-rose);">
          <span style="font-size:0.8rem; font-weight:700; color:var(--text-main);">Desde:</span>
          <input type="date" id="fin-range-from" class="form-input" style="padding:5px 9px; font-size:0.82rem; width:auto; border-radius:var(--radius-sm);">
          <span style="font-size:0.8rem; font-weight:700; color:var(--text-main);">Hasta:</span>
          <input type="date" id="fin-range-to" class="form-input" style="padding:5px 9px; font-size:0.82rem; width:auto; border-radius:var(--radius-sm);">
          <button type="button" class="btn-primary" id="btn-apply-custom-range" style="padding:5px 14px; font-size:0.82rem; border-radius:var(--radius-pill);">
            🔍 Filtrar Rango
          </button>
        </div>
      </div>

      <!-- CUADRÍCULA MULTI-DIVISA -->
      <div class="finance-currencies-grid">
        <div class="currency-card pm-card">
          <div class="currency-card-header">
            <span class="currency-name" style="display:inline-flex; align-items:center; gap:6px;">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#00796B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="3" ry="3"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line><path d="M9 6h6"></path></svg>
              Pago Móvil Banesco
            </span>
            <span style="font-size:0.8rem; font-weight:700; color:#00796B; background:rgba(0,121,107,0.1); padding:2px 8px; border-radius:10px;">VES</span>
          </div>
          <div class="currency-val-main" id="cur-pm-usd">$0.00</div>
          <div class="currency-val-sub" id="cur-pm-bs">Bs. 0.00</div>
        </div>

        <div class="currency-card cash-card">
          <div class="currency-card-header">
            <span class="currency-name" style="display:inline-flex; align-items:center; gap:6px;">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#15803d" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"></rect><circle cx="12" cy="12" r="2"></circle><path d="M6 12h.01M18 12h.01"></path></svg>
              Efectivo Dólares ($)
            </span>
            <span style="font-size:0.8rem; font-weight:700; color:#15803d; background:rgba(21,128,61,0.1); padding:2px 8px; border-radius:10px;">USD</span>
          </div>
          <div class="currency-val-main" id="cur-cash-usd">$0.00</div>
          <div class="currency-val-sub">Caja Fuerte Tienda</div>
        </div>

        <div class="currency-card binance-card">
          <div class="currency-card-header">
            <span class="currency-name" style="display:inline-flex; align-items:center; gap:6px;">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="#F0B90B"><path d="M12 2.5L7.7 6.8l2.6 2.6L12 7.7l1.7 1.7 2.6-2.6L12 2.5zm0 14.3l-1.7 1.7-2.6-2.6L12 20.2l4.3-4.3-2.6-2.6-1.7 1.7zm-6.2-6.2l-2.6 2.6 2.6 2.6 2.6-2.6-2.6-2.6zm12.4 0l-2.6 2.6 2.6 2.6 2.6-2.6-2.6-2.6zM12 9.4L9.4 12l2.6 2.6 2.6-2.6-2.6-2.6z"/></svg>
              Binance Pay ($)
            </span>
            <span style="font-size:0.8rem; font-weight:700; color:#B78103; background:rgba(240,185,11,0.15); padding:2px 8px; border-radius:10px;">USDT</span>
          </div>
          <div class="currency-val-main" id="cur-binance-usd">$0.00</div>
          <div class="currency-val-sub">Cripto & Dólares Digitales</div>
        </div>

        <div class="currency-card zelle-card">
          <div class="currency-card-header">
            <span class="currency-name" style="display:inline-flex; align-items:center; gap:6px;">
              <span style="font-size:1.1rem;">🏦</span>
              Zelle ($)
            </span>
            <span style="font-size:0.8rem; font-weight:700; color:#6d28d9; background:rgba(124,58,237,0.12); padding:2px 8px; border-radius:10px;">USD</span>
          </div>
          <div class="currency-val-main" id="cur-zelle-usd">$0.00</div>
          <div class="currency-val-sub">Transferencia Internacional</div>
        </div>
      </div>

      <!-- TARJETAS DE RESULTADOS FINANCIEROS -->
      <div class="kpi-grid" style="margin-bottom:20px;">
        <div class="kpi-card">
          <div class="kpi-icon-wrap" style="background:#d1fae5; color:#065f46;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"></path></svg>
          </div>
          <div class="kpi-info">
            <span class="kpi-title">Ingresos Totales</span>
            <h3 class="kpi-value" id="fin-pill-in-val">$0.00</h3>
            <span class="kpi-sub" id="fin-pill-deliveries-sub">Ventas &amp; mostrador</span>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-wrap" style="background:#fee2e2; color:#991b1b;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
          </div>
          <div class="kpi-info">
            <span class="kpi-title">Costo de Mercancía</span>
            <h3 class="kpi-value" id="fin-pill-cogs-val" style="color:#ef4444;">$0.00</h3>
            <span class="kpi-sub">Reposición de insumos</span>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-wrap" style="background:#fef3c7; color:#92400e;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V9m0 0l-4 4m4-4l4 4M4 7V5a2 2 0 012-2h12a2 2 0 012 2v2"></path></svg>
          </div>
          <div class="kpi-info">
            <span class="kpi-title">Gastos Operativos</span>
            <h3 class="kpi-value" id="fin-pill-out-val" style="color:#f59e0b;">$0.00</h3>
            <span class="kpi-sub">Local, delivery, bolsas</span>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-wrap" style="background:#dcfce7; color:#15803d;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"></path></svg>
          </div>
          <div class="kpi-info">
            <span class="kpi-title">Utilidad Neta Real</span>
            <h3 class="kpi-value highlight-profit" id="fin-pill-net-val">$0.00</h3>
            <span class="kpi-sub" id="fin-pill-net-pct">Margen: 0%</span>
          </div>
        </div>
      </div>

      <!-- GRÁFICO VISUAL COMPARATIVO DE INGRESOS, COSTOS Y UTILIDAD -->
      <div class="fin-chart-box" id="fin-visual-chart-box">
        <div class="fin-chart-title">
          <span>📊 Balance & Flujo Operativo en Tiempo Real</span>
          <span style="font-size:0.75rem; color:var(--text-muted); font-family:var(--font-sans);">Inspirado en Planillas Contables Oficiales</span>
        </div>
        <div class="fin-bar-chart" id="fin-bar-chart-bars">
          <!-- Generado dinámicamente en admin.js -->
        </div>
      </div>

      <!-- DESGLOSE DE GASTOS POR CATEGORÍA -->
      <div class="panel-box full-width-panel" style="margin-bottom:20px;">
        <div class="panel-header">
          <h4 class="panel-title">🏷️ Desglose de Egresos por Categoría</h4>
          <span class="panel-tag">Control de Costos</span>
        </div>
        <div id="fin-expenses-category-breakdown" style="padding:10px 0;"></div>
      </div>

      <!-- BARRA DE ACCIÓN FINANCIERA -->
      <div class="module-action-bar">
        <div class="action-buttons">
          <button class="btn-primary" id="btn-new-finance-entry">+ Registrar Movimiento</button>
          <button class="btn-whatsapp-outline" id="btn-open-report-z">🧾 Cierre de Caja Diario (Reporte Z)</button>
          <button class="btn-secondary" id="btn-export-finances-csv">📥 Exportar Libro Contable (CSV)</button>
        </div>
      </div>

      <!-- LIBRO DIARIO DE MOVIMIENTOS -->
      <div class="panel-box full-width-panel">
        <div class="panel-header">
          <h4 class="panel-title">📖 Libro Diario de Movimientos</h4>
          <div class="search-micro-box">
            <input type="text" id="finances-search-input" placeholder="Buscar concepto, cuenta o pedido...">
          </div>
        </div>
        <div class="table-responsive">
          <table class="styled-table" id="finances-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>ID</th>
                <th>Tipo</th>
                <th>Categoría</th>
                <th>Descripción</th>
                <th>Cuenta / Método</th>
                <th>Monto USD</th>
                <th>Monto Bs</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody id="finances-table-body"></tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- SUB-VISTA 5: INVENTARIO & STOCK CON SKU ÚNICO -->
    <div id="subtab-admin-inventory" class="admin-subtab-content" style="display:none;">
      <div class="module-action-bar">
        <div class="search-micro-box wide-search">
          <input type="text" id="inv-search-input" placeholder="Filtrar insumo por nombre, categoría o SKU único...">
        </div>
        <div class="action-buttons">
          <button class="btn-primary" id="btn-new-product">+ Nuevo Insumo</button>
          <button class="btn-secondary" id="btn-manage-categories">🏷️ Rubros / Categorías</button>
          <button class="btn-secondary" id="btn-export-inventory-csv">📥 Exportar Stock (CSV)</button>
        </div>
      </div>

      <div class="panel-box full-width-panel">
        <div class="table-responsive">
          <table class="styled-table" id="inventory-table">
            <thead>
              <tr>
                <th>Insumo</th>
                <th>Categoría</th>
                <th>SKU Único</th>
                <th>Precio Ref. ($)</th>
                <th>Precio Tienda (Bs.)</th>
                <th>Costo Compra ($)</th>
                <th>Margen Real</th>
                <th>Stock Actual</th>
                <th>Estado Stock</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="inventory-table-body"></tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- SUB-VISTA 6: CLIENTES Y MANICURISTAS (CRM) -->
    <div id="subtab-admin-clients" class="admin-subtab-content" style="display:none;">
      
      <!-- BANNER EXPLICATIVO DEL CRM -->
      <div class="crm-banner-info">
        <div>
          <h4 style="font-family:var(--font-serif); font-size:1.15rem; color:var(--ty-primary); margin-bottom:4px;">
            💎 Club VIP de Manicuristas & Salones de Belleza
          </h4>
          <p style="font-size:0.86rem; color:var(--text-secondary); max-width:680px;">
            Este CRM registra automáticamente a las clientas que abren cuenta en la tienda web y a las manicuristas de mostrador. Puedes consultar su historial de compras, asignarles niveles de descuento preferencial (5%, 10%, 15%) y contactarlas directo a su WhatsApp con un solo clic.
          </p>
        </div>
        <button class="btn-primary" id="btn-new-client-crm">+ Registrar Manicurista</button>
      </div>

      <div class="module-action-bar">
        <div class="filters-row" id="crm-filters-container">
          <button class="filter-pill active" data-crm-filter="all">🌸 Todas (<span id="crm-count-all">0</span>)</button>
          <button class="filter-pill" data-crm-filter="active">⚡ Con Pedido Activo (<span id="crm-count-active">0</span>)</button>
          <button class="filter-pill" data-crm-filter="vip">💎 Manicuristas VIP (<span id="crm-count-vip">0</span>)</button>
          <button class="filter-pill" data-crm-filter="history">📜 Con Historial (<span id="crm-count-history">0</span>)</button>
        </div>
        <div class="search-micro-box wide-search">
          <input type="text" id="clients-search-input" placeholder="Buscar manicurista por nombre, salón, WhatsApp o zona...">
        </div>
      </div>

      <div class="clients-cards-grid" id="admin-clients-container"></div>
    </div>

    <!-- SUB-VISTA 7: MANUAL DE OPERACIÓN Y GUÍA DE GESTIÓN -->
    <div id="subtab-admin-guide" class="admin-subtab-content" style="display:none;">
      <div class="panel-box full-width-panel">
        <div class="panel-header">
          <h3 class="panel-title" style="font-size:1.3rem;">🎓 Manual de Operación y Procedimientos de Tiendas Yolo</h3>
          <span class="panel-tag">Guía Oficial</span>
        </div>
        <p style="font-size:0.9rem; color:var(--text-secondary); margin-bottom:20px;">
          Aprende el flujo diario para atender clientes en mostrador, validar transferencias bancarias, realizar cierres contables y gestionar el stock sin errores.
        </p>

        <div class="admin-guide-grid">
          
          <div class="admin-guide-card">
            <div class="guide-step-badge">1</div>
            <h4 class="guide-card-title">🧾 Registro de Ventas (WhatsApp / Tlf / Presencial)</h4>
            <p class="guide-card-text">
              Abre la pestaña <strong>🧾 Registro de Ventas</strong> y pulsa <strong>➕ Registrar Venta Directa</strong>. Elige a la clienta (o escribe su nombre para guardarla), agrega los insumos que llevó, selecciona el método de pago y guarda. El sistema <strong>descuenta el stock automáticamente</strong>, registra el cobro en tu Caja y te deja filtrar tus ventas por día, semana, mes o rango personalizado.
            </p>
          </div>

          <div class="admin-guide-card">
            <div class="guide-step-badge">2</div>
            <h4 class="guide-card-title">📦 Validación de Pagos Web</h4>
            <p class="guide-card-text">
              En la pestaña <strong>Pedidos</strong> verás las órdenes entrantes. Revisa el Nro. de Referencia y el banco del cliente. Al confirmar el depósito en tu banco, cambia el estado a <em>"Confirmado"</em> y usa el botón <em>"Notificar"</em> para enviarle su comprobante por WhatsApp automáticamente.
            </p>
          </div>

          <div class="admin-guide-card">
            <div class="guide-step-badge">3</div>
            <h4 class="guide-card-title">🧾 Cierre de Caja Diario (Reporte Z)</h4>
            <p class="guide-card-text">
              Al finalizar la jornada laboral, pulsa <strong>🧾 Cierre de Caja</strong>. La app totalizará cuánto dinero exacto debe haber en Efectivo Dólares, cuánto en Pago Móvil Bs. y cuánto en Binance Pay (USDT), restando los gastos del día. Puedes imprimir el ticket térmico en 1 sola página o enviártelo a tu WhatsApp de gerencia.
            </p>
          </div>

          <div class="admin-guide-card">
            <div class="guide-step-badge">4</div>
            <h4 class="guide-card-title">🗃️ Códigos SKU Automáticos</h4>
            <p class="guide-card-text">
              Al agregar cualquier producto en <strong>Inventario</strong>, el sistema le asigna un código único e irrepetible (ej: <code>ESM-001</code>, <code>GEL-002</code>, <code>KIT-003</code>). Esto evita duplicidades y permite un rastreo exacto tanto en la tienda como en los reportes de Google Sheets.
            </p>
          </div>

          <div class="admin-guide-card">
            <div class="guide-step-badge">5</div>
            <h4 class="guide-card-title">☁️ Sincronización Google Sheets</h4>
            <p class="guide-card-text">
              La aplicación interna está permanentemente vinculada a tu URL de Google Apps Script. Cada pedido, cliente o movimiento financiero se respalda en la nube. Si trabajas sin internet, el sistema almacena todo de forma local y lo sincroniza tan pronto regrese la conexión.
            </p>
          </div>

          <div class="admin-guide-card">
            <div class="guide-step-badge">6</div>
            <h4 class="guide-card-title">💎 Fidelización de Manicuristas</h4>
            <p class="guide-card-text">
              En <strong>Manicuristas (CRM)</strong> mantén el contacto con los salones de belleza y academias de Maracaibo. Cuando acumulan más de 5 pedidos, puedes otorgarles categoría VIP para que disfruten de precios especiales en lote.
            </p>
          </div>

        </div>
      </div>
    </div>

    <!-- SUB-VISTA 8: CONFIGURACIÓN & NUBE -->
    <div id="subtab-admin-settings" class="admin-subtab-content" style="display:none;">
      <div class="settings-grid">

        <!-- CONTROL DE TASA ACTIVA DE LA TIENDA (Bs./$) Y REFERENCIAS INFORMATIVAS -->
        <div class="settings-card rates-control-card" id="card-rates-control" style="grid-column: 1 / -1;">
          <div class="rates-card-top-row">
            <div class="card-icon-title" style="margin-bottom:0;">
              <span class="card-icon">🏷️</span>
              <div>
                <h4 class="card-heading">Tasa de la Tienda (Bs./$) &amp; Referencias de Mercado</h4>
                <p class="card-subheading">
                  Todos los precios de la tienda pública se muestran primero en <strong>Bolívares (Bs.)</strong> multiplicando tu <strong>Precio Ref. ($) × Tasa de la Tienda</strong> (ej. $3.00 × 1.100 = <strong>Bs. 3.300,00</strong>) y debajo el precio exacto <strong>Ref. $3.00</strong> (sin mostrar BCV ni alterar dólares).
                </p>
              </div>
            </div>
          </div>

          <!-- CONFIGURACIÓN PRINCIPAL: TASA DE LA TIENDA -->
          <div class="rates-policy-box" style="margin-top:12px;">
            <div style="display:flex; gap:14px; align-items:flex-end; flex-wrap:wrap;">
              <div class="form-group" style="margin-bottom:0; flex:1; min-width:220px;">
                <label for="cfg-fixed-rate-bs" class="form-label" style="font-weight:800; color:var(--ty-primary-dark);">🏷️ Tasa de la Tienda Activa (Bs. / $): *</label>
                <input type="number" step="0.01" min="1" id="cfg-fixed-rate-bs" class="form-input" placeholder="Ej: 1100.00" style="font-size:1.15rem; font-weight:800;">
                <div class="rates-quick-copy-row" style="margin-top:6px;">
                  <button type="button" class="btn-micro" id="btn-copy-binance-to-fixed">Copiar Binance</button>
                  <button type="button" class="btn-micro" id="btn-copy-eur-to-fixed">Copiar BCV €</button>
                  <button type="button" class="btn-micro" id="btn-copy-usd-to-fixed">Copiar BCV $</button>
                </div>
              </div>
              <div style="display:none;">
                <select id="cfg-pricing-mode"><option value="manual" selected>manual</option></select>
                <select id="cfg-price-rounding"><option value="exact" selected>exact</option></select>
              </div>
              <div class="buttons-row" style="margin-bottom:2px;">
                <button type="button" class="btn-primary" id="btn-save-rates-policy" style="padding:11px 22px; font-weight:800;">
                  💾 Guardar Tasa de la Tienda en la Nube
                </button>
              </div>
            </div>

            <!-- VISTA PREVIA EN VIVO CON PRODUCTOS REALES -->
            <div class="rates-preview-panel" style="margin-top:14px;">
              <div class="rates-preview-header">
                <strong>👀 Vista previa en vivo (exactamente como lo verán tus clientes en la tienda):</strong>
                <span class="panel-tag" id="cfg-rates-factor-badge">Tasa Tienda: Bs. 1.100,00 / $</span>
              </div>
              <div class="table-responsive">
                <table class="styled-table" style="font-size:0.82rem; margin:0;">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Precio Ref. ($)</th>
                      <th>Línea 1 en Tienda (Bs.)</th>
                      <th>Línea 2 en Tienda</th>
                    </tr>
                  </thead>
                  <tbody id="rates-live-preview-tbody"></tbody>
                </table>
              </div>
            </div>

            <!-- BLOQUE SECUNDARIO: REFERENCIAS DE MERCADO (SOLO INFORMATIVO · NO ALTERA PRECIOS) -->
            <div style="margin-top:16px; padding-top:14px; border-top:1px dashed var(--border-light);">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:10px;">
                <div>
                  <strong style="font-size:0.86rem; color:var(--text-main);">📊 Tasas de Referencia del Mercado <span style="font-weight:600; color:var(--text-muted);">(Solo informativas · nunca alteran los precios de tus productos)</span></strong>
                  <div id="cfg-rates-updated-at" style="font-size:0.72rem; color:var(--text-muted);">Solo consulta interna · tu Tasa de la Tienda manda siempre</div>
                </div>
                <button type="button" class="btn-secondary" id="btn-cfg-refresh-rates" style="padding:6px 12px; font-size:0.78rem;">
                  🔄 Actualizar Referencias
                </button>
              </div>

              <div class="rates-ref-grid">
                <div class="rate-ref-card ref-usd">
                  <div class="rate-ref-card-head">
                    <span>💵 BCV Dólar (Ref.)</span>
                    <span class="rate-ref-pill">INFO</span>
                  </div>
                  <div class="rate-ref-card-val" id="cfg-ref-bcv-usd">Bs. 947,40</div>
                  <div class="rate-ref-card-foot" id="cfg-ref-bcv-foot">Solo referencia informativa</div>
                </div>
                <div class="rate-ref-card ref-eur">
                  <div class="rate-ref-card-head">
                    <span>💶 BCV Euro (Ref.)</span>
                    <span class="rate-ref-pill">INFO</span>
                  </div>
                  <div class="rate-ref-card-val" id="cfg-ref-bcv-eur">Bs. 1.011,45</div>
                  <div class="rate-ref-card-foot">Solo referencia informativa</div>
                </div>
                <div class="rate-ref-card ref-bin">
                  <div class="rate-ref-card-head">
                    <span>🟡 Binance / Paralelo (Ref.)</span>
                    <span class="rate-ref-pill">INFO</span>
                  </div>
                  <div class="rate-ref-card-val" id="cfg-ref-binance">Bs. 1.061,26</div>
                  <div class="rate-ref-card-foot">Solo referencia de mercado</div>
                </div>
              </div>

              <div class="form-group" style="margin:10px 0 0; padding:8px 12px; background:var(--bg-subtle); border:1px solid var(--border-light); border-radius:var(--radius-md);">
                <label for="cfg-bcv-sync-mode" class="form-label" style="margin-bottom:4px; font-size:0.78rem; color:var(--text-secondary);">Consulta opcional de referencia BCV (solo informativa):</label>
                <select id="cfg-bcv-sync-mode" class="select-styled" style="font-size:0.8rem;">
                  <option value="bcv_direct">⚡ Al publicar BCV (incluye próxima fecha valor para fds)</option>
                  <option value="fecha_valor">📅 Solo fecha valor vigente del día</option>
                </select>
              </div>
            </div>
          </div>
        </div>
        
        <!-- CONEXIÓN CON GOOGLE SHEETS -->
        <div class="settings-card highlight-card">
          <div class="card-icon-title">
            <span class="card-icon">☁️</span>
            <div>
              <h4 class="card-heading">Respaldo Permanente en Google Sheets</h4>
              <p class="card-subheading">Sincronización permanente con tu Google Drive sin re-introducir la URL.</p>
            </div>
          </div>

          <div class="form-group">
            <label for="cfg-sheets-api-url" class="form-label">URL del Web App de Google Apps Script:</label>
            <input type="url" id="cfg-sheets-api-url" class="form-input" placeholder="https://script.google.com/macros/s/.../exec">
            <span class="form-hint">Conexión permanente configurada por defecto a tu cuenta oficial.</span>
          </div>

          <div class="buttons-row">
            <button class="btn-primary" id="btn-save-sheets-config">💾 Guardar URL</button>
            <button class="btn-secondary" id="btn-test-sheets-connection">🔄 Probar Conexión</button>
            <button class="btn-whatsapp-outline" id="btn-force-cloud-sync">⬇️ Traer de la Nube</button>
            <button class="btn-secondary" id="btn-push-inventory-cloud">⬆️ Subir Inventario Local a la Nube</button>
          </div>

          <div class="sync-logs-box" id="cloud-sync-logs">
            <span class="log-line">🟢 Conectado permanentemente a tu Web App de Google Sheets.</span>
          </div>
        </div>

        <!-- AJUSTES COMERCIALES -->
        <div class="settings-card">
          <div class="card-icon-title">
            <span class="card-icon">⚙️</span>
            <div>
              <h4 class="card-heading">Parámetros de Tiendas Yolo</h4>
              <p class="card-subheading">Tasa del día, números oficiales y PIN de seguridad.</p>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label for="cfg-rate-bcv" class="form-label">Tasa BCV (Solo referencia informativa):</label>
              <input type="number" step="0.01" id="cfg-rate-bcv" class="form-input" value="947.40" readonly style="background:var(--bg-subtle); color:var(--text-secondary);" title="Solo informativa · Para cambiar los precios edita la Tasa de la Tienda arriba">
            </div>
            <div class="form-group">
              <label for="cfg-whatsapp" class="form-label">WhatsApp de Pedidos:</label>
              <input type="text" id="cfg-whatsapp" class="form-input" value="584146553430">
            </div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label for="cfg-delivery-per-km" class="form-label">Tarifa Delivery por Km ($):</label>
              <input type="number" step="0.10" id="cfg-delivery-per-km" class="form-input" value="0.50" readonly title="Tarifa oficial: $0.50 por km de recorrido">
            </div>
            <div class="form-group" style="display:none;">
              <label for="cfg-cash-discount" class="form-label" style="color:var(--ty-primary); font-weight:700;">💵 % Ahorro Divisas / Binance:</label>
              <input type="number" step="0.5" min="0" max="40" id="cfg-cash-discount" class="form-input" value="0" title="Descuento desactivado">
            </div>
            <div class="form-group">
              <label for="cfg-store-gps" class="form-label">Coordenadas Sede Origen (GPS):</label>
              <input type="text" id="cfg-store-gps" class="form-input" value="10.605420, -71.659259" readonly>
            </div>
          </div>

          <!-- IMAGEN DE FONDO DEL BANNER HERO -->
          <div style="margin-top:16px; padding-top:14px; border-top:1px dashed var(--border-light);">
            <h5 style="font-size:0.88rem; font-weight:700; margin-bottom:8px; color:var(--text-main);">🖼️ Imagen de Fondo del Banner Hero (Estante de Esmaltes)</h5>
            <div class="form-grid-2">
              <div class="form-group">
                <label for="cfg-hero-bg-img" class="form-label">Ruta o URL de la Foto:</label>
                <input type="text" id="cfg-hero-bg-img" class="form-input" value="hero-banner-shelf.jpg" placeholder="hero-banner-shelf.jpg">
              </div>
              <div class="form-group">
                <label for="cfg-hero-bg-opacity" class="form-label">Opacidad / Intensidad (%):</label>
                <input type="number" min="0" max="100" step="5" id="cfg-hero-bg-opacity" class="form-input" value="35" title="Opacidad recomendada: 30% a 40%">
              </div>
            </div>
            <span class="form-hint">Permite colocar la foto del estante físico de la tienda con fusión editorial degradada para no restar legibilidad al texto.</span>
          </div>

          <button class="btn-primary" id="btn-save-commercial-config" style="margin-top:14px;">💾 Guardar Parámetros</button>
        </div>

        <!-- SEGURIDAD: PINS INDIVIDUALES POR USUARIO (SINCRONIZADOS EN GOOGLE SHEETS) -->
        <div class="settings-card" style="border: 2px solid var(--border-rose);">
          <div class="card-icon-title">
            <span class="card-icon">🔐</span>
            <div>
              <h4 class="card-heading">Seguridad: PINs Individuales por Usuario</h4>
              <p class="card-subheading">Cada usuario tiene su propia clave independiente (Modo Edición y App Interna). Al cambiar un PIN, la clave anterior queda desactivada en todos los dispositivos.</p>
            </div>
          </div>

          <div class="user-pins-grid">
            <div class="user-pin-card">
              <div class="user-pin-card-head">
                <span>👑 Iyasely Beltran</span>
                <span class="pin-status-badge initial" id="pin-status-iyasely">PIN inicial</span>
              </div>
              <input type="password" id="cfg-pin-iyasely" class="form-input" inputmode="numeric" maxlength="10" placeholder="Nuevo PIN (4-10 dígitos)" autocomplete="new-password">
            </div>

            <div class="user-pin-card">
              <div class="user-pin-card-head">
                <span>👑 Carlos Morillo</span>
                <span class="pin-status-badge initial" id="pin-status-carlos">PIN inicial</span>
              </div>
              <input type="password" id="cfg-pin-carlos" class="form-input" inputmode="numeric" maxlength="10" placeholder="Nuevo PIN (4-10 dígitos)" autocomplete="new-password">
            </div>

            <div class="user-pin-card">
              <div class="user-pin-card-head">
                <span>👤 Moisés González</span>
                <span class="pin-status-badge initial" id="pin-status-moises">PIN inicial</span>
              </div>
              <input type="password" id="cfg-pin-moises" class="form-input" inputmode="numeric" maxlength="10" placeholder="Nuevo PIN (4-10 dígitos)" autocomplete="new-password">
            </div>
          </div>

          <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-top:12px;">
            <label style="display:inline-flex; align-items:center; gap:6px; font-size:0.8rem; color:var(--text-secondary); cursor:pointer;">
              <input type="checkbox" id="cfg-toggle-show-pins"> 👁️ Mostrar PINs al escribir
            </label>
            <button type="button" class="btn-primary" id="btn-save-user-pins">🔐 Guardar PINs en la Nube</button>
          </div>
          <span class="form-hint" style="display:block; margin-top:8px;">
            Deja vacío cualquier campo que no quieras cambiar. Los PINs se guardan cifrados (SHA-256) en Google Sheets.
          </span>
        </div>

        <!-- FOTO DE NUESTRO ESPACIO ("SOBRE NOSOTROS") -->
        <div class="settings-card">
          <div class="card-icon-title">
            <span class="card-icon">📸</span>
            <div>
              <h4 class="card-heading">Foto de Nuestro Espacio ("Sobre Nosotros")</h4>
              <p class="card-subheading">Sube una foto de tu espacio de trabajo o mostrador para humanizar la sección <strong>Sobre Nosotros</strong> en la tienda pública y generar mayor confianza.</p>
            </div>
          </div>
          <div style="display:flex; gap:14px; align-items:center; flex-wrap:wrap; margin-top:8px;">
            <img id="cfg-about-photo-preview" src="logo-yolo.png" alt="Espacio Tiendas Yolo" referrerpolicy="no-referrer" style="width:92px; height:92px; border-radius:14px; object-fit:cover; border:2px solid var(--border-rose); background:#fff;" onerror="this.onerror=null; this.src='logo-yolo.png'">
            <div style="flex:1; min-width:210px; display:flex; flex-direction:column; gap:8px;">
              <input type="text" id="cfg-about-photo-caption" class="form-input" placeholder="Pie de foto opcional (ej: Nuestro espacio en Av. C2, Maracaibo)" maxlength="90">
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                <label class="btn-primary" style="cursor:pointer; display:inline-flex; align-items:center; gap:6px; font-size:0.8rem; padding:7px 14px;">
                  📷 Subir y Encuadrar Foto (1080×1080)
                  <input type="file" id="cfg-about-photo-upload" accept="image/*" style="display:none;">
                </label>
                <button type="button" class="btn-secondary" id="btn-cfg-about-photo-clear" style="font-size:0.78rem; padding:7px 12px;">🗑️ Quitar foto</button>
                <span id="cfg-about-photo-status" style="font-size:0.74rem; color:var(--text-muted);">Sin foto cargada aún</span>
              </div>
            </div>
          </div>
        </div>

        <!-- RUBROS / CATEGORÍAS PERSONALIZABLES DEL CATÁLOGO -->
        <div class="settings-card">
          <div class="card-icon-title">
            <span class="card-icon">🏷️</span>
            <div>
              <h4 class="card-heading">Rubros / Categorías del Catálogo</h4>
              <p class="card-subheading">Agrega nuevos rubros (como Cejas y Pestañas, Maquillaje, Skincare, etc.) de forma segura y sincronizada en la nube, sin afectar el funcionamiento de la app.</p>
            </div>
          </div>
          <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
            <button type="button" class="btn-primary" id="btn-open-categories-from-cfg">🏷️ Gestionar Rubros del Catálogo</button>
            <button type="button" class="btn-secondary" id="btn-share-store-from-cfg">📤 Compartir Tienda &amp; Descargar QR</button>
          </div>
        </div>

        <!-- REGLAS DEL CLUB MANICURISTA VIP (CONFIGURACIÓN PROPIETARIOS) -->
        <div class="settings-card" style="border: 2px solid var(--border-rose); background: linear-gradient(to bottom right, var(--bg-surface), var(--bg-subtle));">
          <div class="card-icon-title">
            <span class="card-icon">👑</span>
            <div>
              <h4 class="card-heading" style="color:var(--ty-primary);">Reglas del Club Manicurista VIP</h4>
              <p class="card-subheading">Control exclusivo para los dueños: define los requisitos de lealtad y el porcentaje de descuento automático.</p>
            </div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label for="cfg-vip-active" class="form-label">Estado del Club VIP:</label>
              <select id="cfg-vip-active" class="form-select">
                <option value="true" selected>✅ Activo (Aplicar beneficios)</option>
                <option value="false">⏸️ Pausado</option>
              </select>
            </div>
            <div class="form-group">
              <label for="cfg-vip-min-orders" class="form-label">Pedidos Mínimos para ser VIP:</label>
              <input type="number" id="cfg-vip-min-orders" class="form-input" value="5" min="1" step="1">
              <small style="color:var(--text-muted); font-size:0.75rem;">Clientas con esta cantidad de pedidos acceden al estatus VIP.</small>
            </div>
            <div class="form-group">
              <label for="cfg-vip-discount-percent" class="form-label">% Descuento VIP en Compras:</label>
              <input type="number" id="cfg-vip-discount-percent" class="form-input" value="10" min="1" max="50" step="1">
              <small style="color:var(--text-muted); font-size:0.75rem;">Porcentaje de descuento automático aplicado en su carrito.</small>
            </div>
          </div>

          <button class="btn-primary" id="btn-save-vip-config" style="background:var(--ty-primary);">👑 Guardar Reglas VIP</button>
        </div>

        <!-- CONFIGURACIÓN DE CUENTAS & MÉTODOS DE PAGO -->
        <div class="settings-card">
          <div class="card-icon-title">
            <span class="card-icon">💳</span>
            <div>
              <h4 class="card-heading">Cuentas & Métodos de Pago Oficiales</h4>
              <p class="card-subheading">Configura los datos bancarios y billeteras digitales que verán las clientas al pagar.</p>
            </div>
          </div>

          <div style="background:var(--bg-subtle); padding:16px; border-radius:var(--radius-md); border:1px solid var(--border-rose); margin-bottom:16px;">
            <h5 style="font-size:0.9rem; font-weight:700; color:var(--ty-primary-dark); margin-bottom:10px;">📲 Datos para Pago Móvil (Bolívares Bs.)</h5>
            <div class="form-grid-3">
              <div class="form-group">
                <label for="cfg-pm-bank" class="form-label">Banco Oficial:</label>
                <select id="cfg-pm-bank" class="form-select">
                  <option value="Banesco (0134)" selected>0134 - Banesco Banco Universal</option>
                  <option value="Banco de Venezuela (0102)">0102 - Banco de Venezuela (BDV)</option>
                  <option value="Banco Mercantil (0105)">0105 - Banco Mercantil</option>
                  <option value="Banco Provincial (0108)">0108 - Banco Provincial (BBVA)</option>
                  <option value="BNC Banco Nacional de Crédito (0151)">0151 - BNC Banco Nacional de Crédito</option>
                  <option value="Bancamiga (0172)">0172 - Bancamiga Banco Universal</option>
                  <option value="Bancaribe (0114)">0114 - Bancaribe Banco Universal</option>
                  <option value="Banco Exterior (0115)">0115 - Banco Exterior</option>
                  <option value="Banco Venezolano de Crédito (0104)">0104 - Banco Venezolano de Crédito</option>
                  <option value="Banco Bicentenario (0175)">0175 - Banco Bicentenario del Pueblo</option>
                  <option value="Banco del Tesoro (0163)">0163 - Banco del Tesoro</option>
                  <option value="Banplus (0174)">0174 - Banplus Banco Universal</option>
                  <option value="Banco Plaza (0138)">0138 - Banco Plaza</option>
                  <option value="Banco Caroní (0128)">0128 - Banco Caroní</option>
                  <option value="100% Banco (0156)">0156 - 100% Banco</option>
                  <option value="Bancrecer (0168)">0168 - Bancrecer</option>
                  <option value="Banco Activo (0171)">0171 - Banco Activo</option>
                  <option value="BANFANB (0177)">0177 - BANFANB</option>
                  <option value="Banco Sofitasa (0137)">0137 - Banco Sofitasa</option>
                  <option value="DelSur Banco Universal (0157)">0157 - DelSur Banco Universal</option>
                  <option value="Banco Agrícola de Venezuela (0166)">0166 - Banco Agrícola de Venezuela</option>
                  <option value="Mi Banco (0169)">0169 - Mi Banco Microfinanciero</option>
                  <option value="N58 Banco Digital (0191)">0191 - N58 Banco Digital</option>
                </select>
              </div>
              <div class="form-group">
                <label for="cfg-pm-id" class="form-label">Cédula / RIF:</label>
                <input type="text" id="cfg-pm-id" class="form-input" value="V-28123456" placeholder="V-12345678">
              </div>
              <div class="form-group">
                <label for="cfg-pm-phone" class="form-label">Teléfono Pago Móvil:</label>
                <input type="text" id="cfg-pm-phone" class="form-input" value="0414-6553430" placeholder="0414-6553430">
              </div>
            </div>
          </div>

          <div style="background:var(--bg-subtle); padding:16px; border-radius:var(--radius-md); border:1px solid var(--border-rose); margin-bottom:16px;">
            <h5 style="font-size:0.9rem; font-weight:700; color:var(--ty-primary-dark); margin-bottom:10px;">🟡 Binance Pay (Dólares Digitales USDT)</h5>
            <div class="form-grid-2">
              <div class="form-group">
                <label for="cfg-binance-id" class="form-label">Binance Pay ID (Numérico):</label>
                <input type="text" id="cfg-binance-id" class="form-input" value="829140291" placeholder="Ej: 829140291">
              </div>
              <div class="form-group">
                <label for="cfg-binance-email" class="form-label">Correo Vinculado Binance:</label>
                <input type="email" id="cfg-binance-email" class="form-input" value="pagos@tiendasyolo.com" placeholder="correo@ejemplo.com">
              </div>
            </div>
          </div>

          <div style="background:var(--bg-subtle); padding:16px; border-radius:var(--radius-md); border:1px solid var(--border-rose); margin-bottom:16px;">
            <h5 style="font-size:0.9rem; font-weight:700; color:var(--ty-primary-dark); margin-bottom:10px;">💵 Zelle & Efectivo Dólares</h5>
            <div class="form-grid-2">
              <div class="form-group">
                <label for="cfg-zelle-email" class="form-label">Correo Zelle / Titular:</label>
                <input type="text" id="cfg-zelle-email" class="form-input" value="tiendasyolove@gmail.com (Tiendas Yolo C.A.)" placeholder="zelle@correo.com">
              </div>
              <div class="form-group">
                <label for="cfg-cash-notes" class="form-label">Políticas de Efectivo:</label>
                <input type="text" id="cfg-cash-notes" class="form-input" value="Solo billetes en buen estado sin roturas ni manchas." placeholder="Notas de efectivo">
              </div>
            </div>
          </div>

          <button class="btn-primary" id="btn-save-payments-config">💾 Guardar Cuentas de Pago</button>
        </div>

        <!-- PERSONALIZACIÓN DE BANNERS & ANUNCIOS DE LA TIENDA -->
        <div class="settings-card">
          <div class="card-icon-title">
            <span class="card-icon">🎨</span>
            <div>
              <h4 class="card-heading">Personalización de Banners & Anuncios de la Tienda</h4>
              <p class="card-subheading">Edita los textos, promociones y mensajes del catálogo público en tiempo real.</p>
            </div>
          </div>

          <div class="form-group">
            <label for="cfg-banner-title" class="form-label">Título Principal del Banner:</label>
            <input type="text" id="cfg-banner-title" class="form-input" value="Insumos Profesionales para Manicuristas de Alto Nivel">
          </div>

          <div class="form-group">
            <label for="cfg-banner-desc" class="form-label">Subtítulo / Descripción del Banner:</label>
            <textarea id="cfg-banner-desc" class="form-textarea" rows="2">Todo para tu mesa de trabajo: Esmaltes M&Y, Base Rubber, Geles Constructores, Spider Gel, Pinceles Liner y Kits para Principiantes con entrega inmediata en Maracaibo y envíos a toda Venezuela.</textarea>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label for="cfg-banner-quote" class="form-label">Frase / Filosofía:</label>
              <input type="text" id="cfg-banner-quote" class="form-input" value="Tiendas Yolo® — Maracaibo">
            </div>
            <div class="form-group">
              <label for="cfg-top-announcement" class="form-label">Barra Superior de Anuncio:</label>
              <input type="text" id="cfg-top-announcement" class="form-input" value="Maracaibo: Delivery en Vehículo con Tarifa por GPS">
            </div>
          </div>

          <button class="btn-primary" id="btn-save-banners-config">💾 Guardar Textos de la Tienda</button>
        </div>

        <!-- GESTIÓN DE ACTUALIZACIONES & CACHÉ PWA -->
        <div class="settings-card" style="border-color:var(--ty-magenta-fuchsia);">
          <div class="card-icon-title">
            <span class="card-icon">🔄</span>
            <div>
              <h4 class="card-heading">Forzar Actualización en Dispositivos de Clientes</h4>
              <p class="card-subheading">Invalida la caché del Service Worker en teléfonos y computadoras para que todos vean los cambios de inmediato.</p>
            </div>
          </div>
          <div class="buttons-row">
            <button class="btn-primary" id="btn-force-cache-clear-global" style="background:linear-gradient(135deg, #e7c2d3, #d585ac); color:#471431; border:1px solid rgba(203, 91, 149, 0.38);">
              🔄 Forzar Limpieza de Caché y Actualización Inmediata
            </button>
            <span id="lbl-system-version-active" style="font-size:0.8rem; font-weight:700; color:var(--ty-primary-dark); align-self:center;">
              Versión: v3.2 Oficial
            </span>
          </div>
        </div>

        <!-- COPIA DE SEGURIDAD -->
        <div class="settings-card">
          <div class="card-icon-title">
            <span class="card-icon">💾</span>
            <div>
              <h4 class="card-heading">Copia de Seguridad y Restauración</h4>
              <p class="card-subheading">Descarga un respaldo en JSON con todos los datos contables y productos.</p>
            </div>
          </div>
          <div class="buttons-row">
            <button class="btn-secondary" id="btn-download-backup-json">📥 Descargar Respaldo JSON</button>
            <label class="btn-secondary file-upload-label">
              📤 Restaurar desde JSON
              <input type="file" id="input-restore-backup-json" accept=".json" style="display:none;">
            </label>
          </div>
        </div>

      </div>
    </div>

  </main>

  <!-- =================================================================== -->
  <!-- MODALES DE OPERACIÓN: MOSTRADOR, CIERRE Z, PRODUCTO, FINANZAS -->
  <!-- =================================================================== -->

  <!-- MODAL: CREADOR INTERACTIVO DE COTIZACIONES PRO & MÁRGENES -->
  <div class="modal-overlay" id="modal-quote-builder" style="display:none;">
    <div class="modal-window" style="max-width:820px;">
      <div class="modal-header">
        <h3 class="modal-title">📝 Generar Cotización Pro & Simular Ganancia</h3>
        <button class="close-modal-btn" data-close-modal="modal-quote-builder">✕</button>
      </div>
      <div class="modal-body">
        <form id="form-create-quote">
          <div class="form-grid-2">
            <div class="form-group">
              <label for="qb-client-name" class="form-label">Nombre de la Clienta / Salón: *</label>
              <input type="text" id="qb-client-name" class="form-input" placeholder="Ej: Nails Studio Glow" required>
            </div>
            <div class="form-group">
              <label for="qb-client-phone" class="form-label">Teléfono WhatsApp: *</label>
              <input type="text" id="qb-client-phone" class="form-input" placeholder="0414-1234567" required>
            </div>
          </div>
          <div class="form-grid-2">
            <div class="form-group">
              <label for="qb-client-zone" class="form-label">Zona en Maracaibo / Ubicación:</label>
              <input type="text" id="qb-client-zone" class="form-input" placeholder="Ej: Bella Vista">
            </div>
            <div class="form-group">
              <label for="qb-discount-pct" class="form-label">Descuento Especial (%):</label>
              <input type="number" id="qb-discount-pct" class="form-input" value="0" min="0" max="50">
            </div>
          </div>

          <hr style="border:none; border-top:1px solid var(--border-light); margin:14px 0;">

          <!-- Selector de Insumos -->
          <div style="background:var(--bg-subtle); padding:14px; border-radius:var(--radius-md); border:1px solid var(--border-rose); margin-bottom:14px;">
            <div style="font-weight:700; font-size:0.85rem; color:var(--ty-primary-dark); margin-bottom:8px;">
              ➕ Agregar Insumo a la Cotización
            </div>
            <div class="form-grid-3">
              <div class="form-group" style="grid-column: span 2;">
                <label class="form-label">Seleccionar Insumo del Inventario:</label>
                <select id="qb-select-product" class="select-styled" style="width:100%;"></select>
              </div>
              <div class="form-group">
                <label class="form-label">Cantidad:</label>
                <div style="display:flex; gap:6px;">
                  <input type="number" id="qb-add-qty" class="form-input" value="1" min="1" style="width:70px;">
                  <button type="button" class="btn-primary" id="btn-qb-add-item" style="padding:8px 14px;">+ Añadir</button>
                </div>
              </div>
            </div>
          </div>

          <!-- Tabla de Insumos Cotizados -->
          <div class="table-responsive" style="max-height:220px; overflow-y:auto; margin-bottom:14px;">
            <table class="styled-table" style="font-size:0.82rem;">
              <thead>
                <tr>
                  <th>Insumo</th>
                  <th>Cant.</th>
                  <th>Costo U. ($)</th>
                  <th>Precio Venta ($)</th>
                  <th>Subtotal ($)</th>
                  <th>Ganancia ($)</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody id="qb-items-tbody">
                <tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:14px;">No hay insumos añadidos a la cotización aún.</td></tr>
              </tbody>
            </table>
          </div>

          <!-- RESUMEN FINANCIERO Y MARGEN EN VIVO -->
          <div style="background:linear-gradient(135deg, rgba(234, 111, 191, 0.12), rgba(255, 241, 168, 0.2)); border:1px solid var(--ty-magenta-fuchsia); border-radius:var(--radius-md); padding:14px 18px; margin-bottom:16px;">
            <div class="form-grid-4" style="text-align:center;">
              <div>
                <span style="font-size:0.75rem; text-transform:uppercase; font-weight:700; color:var(--text-muted);">Total Cotización:</span>
                <div style="font-size:1.4rem; font-weight:800; color:var(--ty-primary-dark);" id="qb-total-usd">$0.00</div>
                <div style="font-size:0.78rem; font-weight:600; color:var(--text-secondary);" id="qb-total-bs">Bs. 0.00</div>
              </div>
              <div>
                <span style="font-size:0.75rem; text-transform:uppercase; font-weight:700; color:var(--text-muted);">Costo Mercancía:</span>
                <div style="font-size:1.4rem; font-weight:800; color:#ef4444;" id="qb-cost-usd">$0.00</div>
                <div style="font-size:0.78rem; color:var(--text-muted);">Inversión base</div>
              </div>
              <div>
                <span style="font-size:0.75rem; text-transform:uppercase; font-weight:700; color:var(--text-muted);">Ganancia Neta:</span>
                <div style="font-size:1.4rem; font-weight:800; color:#10b981;" id="qb-profit-usd">+$0.00</div>
                <div style="font-size:0.78rem; font-weight:700; color:#10b981;" id="qb-profit-bs">Bs. 0.00</div>
              </div>
              <div>
                <span style="font-size:0.75rem; text-transform:uppercase; font-weight:700; color:var(--text-muted);">Margen Bruto:</span>
                <div style="font-size:1.4rem; font-weight:800; color:var(--ty-primary);" id="qb-margin-pct">0%</div>
                <div style="font-size:0.78rem; color:var(--text-muted);">Rentabilidad</div>
              </div>
            </div>
          </div>

          <div class="modal-footer-buttons">
            <button type="button" class="btn-secondary" data-close-modal="modal-quote-builder">Cancelar</button>
            <button type="submit" class="btn-primary">📄 Guardar y Ver Cotización Formal</button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- MODAL 1: REGISTRAR / EDITAR VENTA O PEDIDO MANUAL (PICKUP / DELIVERY GPS + CAJA + STOCK) -->
  <div class="modal-overlay" id="modal-direct-sale" style="display:none;">
    <div class="modal-window" style="max-width:790px;">
      <div class="modal-header">
        <h3 class="modal-title" id="ds-modal-title">🧾 Registrar Venta / Pedido Manual</h3>
        <button type="button" class="close-modal-btn" data-close-modal="modal-direct-sale">✕</button>
      </div>
      <div class="modal-body">
        <form id="form-direct-sale">
          <input type="hidden" id="ds-edit-order-id" value="">

          <!-- PASO 1: CLIENTA Y CANAL -->
          <div class="ds-section-card">
            <div class="ds-section-heading">
              <span class="ds-step-num">1</span>
              <span>Datos de la Clienta y Canal</span>
            </div>

            <div class="form-grid-2">
              <div class="form-group" style="margin-bottom:10px;">
                <label for="ds-client-select" class="form-label">Clienta registrada (opcional):</label>
                <select id="ds-client-select" class="select-styled">
                  <option value="">-- Nueva clienta / Escribir abajo --</option>
                </select>
              </div>
              <div class="form-group" style="margin-bottom:10px;">
                <label for="ds-date" class="form-label">Fecha de la Venta / Pedido: *</label>
                <input type="date" id="ds-date" class="form-input" required>
              </div>
            </div>

            <div class="form-grid-3">
              <div class="form-group" style="margin-bottom:8px;">
                <label for="ds-client-name" class="form-label">Nombre de la Clienta: *</label>
                <input type="text" id="ds-client-name" class="form-input" placeholder="Ej: María Pérez" required>
              </div>
              <div class="form-group" style="margin-bottom:8px;">
                <label for="ds-client-phone" class="form-label">WhatsApp / Teléfono:</label>
                <input type="tel" id="ds-client-phone" class="form-input" placeholder="Ej: 0414-1234567">
              </div>
              <div class="form-group" style="margin-bottom:8px;">
                <label for="ds-channel" class="form-label">¿Por dónde compró?: *</label>
                <select id="ds-channel" class="select-styled" required>
                  <option value="WhatsApp" selected>📱 WhatsApp</option>
                  <option value="Teléfono">📞 Llamada / Teléfono</option>
                  <option value="Instagram">📸 Instagram</option>
                  <option value="Presencial">🏪 Presencial / Retiro</option>
                  <option value="Tienda Web">🌐 Tienda Web</option>
                  <option value="Otro">🛍️ Otro canal</option>
                </select>
              </div>
            </div>

            <div class="form-group" style="margin-bottom:0;">
              <label for="ds-client-salon" class="form-label" style="font-size:0.78rem;">Salón / Zona (opcional — se guarda automáticamente en tu directorio de clientas):</label>
              <input type="text" id="ds-client-salon" class="form-input" placeholder="Ej: Studio Bella Vista · Maracaibo">
            </div>
          </div>

          <!-- PASO 2: MODALIDAD DE ENTREGA (PICKUP vs DELIVERY ESTILO YUMMY) -->
          <div class="ds-section-card">
            <div class="ds-section-heading">
              <span class="ds-step-num">2</span>
              <span>Entrega: Pickup o Delivery en Maracaibo</span>
            </div>

            <input type="hidden" id="ds-delivery-mode" value="pickup">
            <input type="hidden" id="ds-delivery-km" value="">

            <div class="delivery-mode-toggle">
              <button type="button" class="delivery-mode-btn active" id="btn-ds-mode-pickup" data-delivery-mode="pickup">
                🏪 Pickup / Retiro en Tienda ($0)
              </button>
              <button type="button" class="delivery-mode-btn" id="btn-ds-mode-delivery" data-delivery-mode="delivery-maracaibo">
                🛵 Delivery en Maracaibo (Ruta GPS)
              </button>
            </div>

            <div id="ds-delivery-details-box" class="ds-delivery-box" style="display:none;">
              <div class="form-grid-2">
                <div class="form-group" style="margin-bottom:0;">
                  <label for="ds-delivery-zone" class="form-label" style="font-size:0.78rem;">Zona / Parroquia rápida (Maracaibo):</label>
                  <select id="ds-delivery-zone" class="select-styled" style="font-size:0.82rem;">
                    <option value="">-- Seleccionar zona o usar GPS/Mapa --</option>
                    <option value="10.6054,-71.6593" data-name="Urb. El Trébol / C-2 Sur" data-km="0.5">Urb. El Trébol / C-2 Sur (~0.5 km)</option>
                    <option value="10.6150,-71.6420" data-name="Sabaneta / Metrosol" data-km="2.6">Sabaneta / Metrosol (~2.6 km)</option>
                    <option value="10.5850,-71.6450" data-name="San Francisco / Coromoto / Sierra Maestra" data-km="3.4">San Francisco / Coromoto (~3.4 km)</option>
                    <option value="10.6350,-71.6600" data-name="Circunvalación 2 / Amparo" data-km="4.0">Circunvalación 2 / Amparo (~4.0 km)</option>
                    <option value="10.6480,-71.6350" data-name="Delicias / Paraíso" data-km="6.6">Delicias / Paraíso (~6.6 km)</option>
                    <option value="10.6600,-71.6650" data-name="La Limpia / Curva de Molina" data-km="7.4">La Limpia / Curva de Molina (~7.4 km)</option>
                    <option value="10.6550,-71.6250" data-name="5 de Julio / Indio Mara" data-km="8.1">5 de Julio / Indio Mara (~8.1 km)</option>
                    <option value="10.6450,-71.6080" data-name="El Milagro / Santa Lucía" data-km="8.7">El Milagro / Santa Lucía (~8.7 km)</option>
                    <option value="10.6750,-71.6550" data-name="Los Olivos / La Victoria" data-km="9.5">Los Olivos / La Victoria (~9.5 km)</option>
                    <option value="10.6650,-71.6150" data-name="Bella Vista / Cecilio Acosta" data-km="10.0">Bella Vista / Cecilio Acosta (~10.0 km)</option>
                    <option value="10.6950,-71.6250" data-name="Zona Norte / Fuerzas Armadas" data-km="13.0">Zona Norte / Fuerzas Armadas (~13.0 km)</option>
                  </select>
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label for="ds-delivery-fee-usd" class="form-label" style="font-size:0.78rem; color:var(--ty-primary-dark); font-weight:800;">🛵 Costo Delivery (Ref. $ — editable):</label>
                  <div style="display:flex; align-items:center; gap:8px;">
                    <input type="number" id="ds-delivery-fee-usd" class="form-input" step="0.10" min="0" value="0.00" placeholder="Ej: 2.50" style="font-weight:800;">
                    <span id="ds-delivery-fee-bs" style="font-size:0.78rem; font-weight:700; color:var(--ty-primary); white-space:nowrap;">Bs. 0,00</span>
                  </div>
                </div>
              </div>

              <div class="form-group" style="margin-bottom:0;">
                <label for="ds-delivery-address" class="form-label" style="font-size:0.78rem;">Dirección escrita / Sector / Punto de referencia:</label>
                <input type="text" id="ds-delivery-address" class="form-input" placeholder="Ej: Calle 72 con Av. 15, Edif. Las Palmas, PB">
              </div>

              <div class="form-group" style="margin-bottom:0;">
                <label for="ds-delivery-coords" class="form-label" style="font-size:0.78rem;">📍 Enlace de Google Maps (WhatsApp) o Coordenadas GPS:</label>
                <div class="ds-gps-row">
                  <input type="text" id="ds-delivery-coords" class="form-input" placeholder="Pega link de Maps (maps.app.goo.gl / google.com/maps) o Lat, Lng">
                  <button type="button" class="btn-primary" id="btn-ds-calc-gps" style="padding:8px 12px; font-size:0.8rem; white-space:nowrap;">📍 Calcular</button>
                  <button type="button" class="btn-secondary" id="btn-ds-my-gps" style="padding:8px 10px; font-size:0.8rem; white-space:nowrap;" title="Usar GPS del dispositivo">🛰️ GPS</button>
                </div>
              </div>

              <div class="ds-gps-badge" id="ds-gps-badge">
                <span id="ds-gps-badge-text">📍 Toca el mapa, selecciona una zona o pega el link de WhatsApp para calcular la ruta.</span>
              </div>

              <!-- MAPA INTERACTIVO ESTILO YUMMY (ORIGEN TIENDAS YOLO -> DESTINO CLIENTA) -->
              <div id="ds-yummy-map" class="ds-yummy-map">
                <div class="ds-map-offline-fallback">
                  <span>🗺️ Cargando mapa interactivo de Maracaibo...</span>
                  <small>Pin rosa: Tiendas Yolo® (Urb. El Trébol) · Pin verde: Destino (arrastrable)</small>
                </div>
              </div>
              <div style="font-size:0.72rem; color:var(--text-muted); margin-top:-4px;">
                💡 Toca en el mapa o arrastra el pin verde para ubicar la entrega exacta; el costo de delivery siempre puedes ajustarlo manualmente arriba.
              </div>
            </div>
          </div>

          <!-- PASO 3: PRODUCTOS DEL INVENTARIO -->
          <div class="ds-section-card">
            <div class="ds-section-heading" style="justify-content:space-between;">
              <div style="display:flex; align-items:center; gap:8px;">
                <span class="ds-step-num">3</span>
                <span>Productos Vendidos <small style="font-weight:500; opacity:0.8;">(ajusta stock automáticamente)</small></span>
              </div>
              <button type="button" id="btn-toggle-ds-custom" class="ds-link-btn">+ Artículo fuera de catálogo</button>
            </div>

            <div class="form-group" style="margin-bottom:8px;">
              <input type="text" id="ds-prod-filter" class="form-input" placeholder="🔎 Filtrar producto por nombre o SKU..." autocomplete="off">
            </div>

            <div class="ds-add-product-grid">
              <div class="form-group" style="margin-bottom:0; grid-column: 1 / -1;">
                <label for="ds-prod-select" class="form-label">Producto del Inventario:</label>
                <select id="ds-prod-select" class="select-styled" style="width:100%;"></select>
              </div>

              <div class="form-group" id="ds-tone-wrap" style="margin-bottom:0; display:none; grid-column: 1 / -1;">
                <label for="ds-tone-select" class="form-label">Tono / Variante:</label>
                <select id="ds-tone-select" class="select-styled" style="width:100%;"></select>
              </div>

              <div class="form-group" style="margin-bottom:0;">
                <label for="ds-prod-qty" class="form-label">Cantidad:</label>
                <input type="number" id="ds-prod-qty" class="form-input" value="1" min="1" step="1">
              </div>

              <div class="form-group" style="margin-bottom:0;">
                <label for="ds-prod-price" class="form-label">Precio Unit. (Ref. $):</label>
                <input type="number" id="ds-prod-price" class="form-input" step="0.01" min="0" placeholder="0.00">
              </div>

              <div class="form-group" style="margin-bottom:0; display:flex; align-items:flex-end;">
                <button type="button" class="btn-primary" id="btn-ds-add-item" style="width:100%; justify-content:center; padding:10px 14px;">
                  ➕ Añadir
                </button>
              </div>
            </div>

            <!-- SUB-BLOQUE OPCIONAL: ARTÍCULO FUERA DE CATÁLOGO -->
            <div id="ds-custom-item-box" class="ds-custom-box" style="display:none;">
              <div style="font-size:0.78rem; font-weight:700; color:var(--ty-primary); margin-bottom:8px;">
                ✏️ Agregar producto manual (aún no cargado en el inventario — no descuenta stock):
              </div>
              <div class="form-grid-3">
                <div class="form-group" style="margin-bottom:6px;">
                  <label class="form-label" style="font-size:0.74rem;">Nombre del artículo:</label>
                  <input type="text" id="ds-custom-name" class="form-input" placeholder="Ej: Lima 100/180">
                </div>
                <div class="form-group" style="margin-bottom:6px;">
                  <label class="form-label" style="font-size:0.74rem;">Cant. / Precio ($):</label>
                  <div style="display:flex; gap:6px;">
                    <input type="number" id="ds-custom-qty" class="form-input" value="1" min="1" style="width:62px;">
                    <input type="number" id="ds-custom-price" class="form-input" step="0.01" min="0" placeholder="$ Venta">
                  </div>
                </div>
                <div class="form-group" style="margin-bottom:6px; display:flex; align-items:flex-end;">
                  <button type="button" class="btn-secondary" id="btn-ds-add-custom" style="width:100%; justify-content:center;">+ Añadir manual</button>
                </div>
              </div>
            </div>

            <!-- CARRITO INTERNO DE LA VENTA (CON EDICIÓN EN LÍNEA DE CANTIDAD Y PRECIO) -->
            <div id="ds-items-list" class="ds-items-list">
              <div class="ds-empty-items">Aún no has añadido productos a esta venta. Selecciona uno arriba y pulsa <strong>➕ Añadir</strong>.</div>
            </div>
          </div>

          <!-- PASO 4: COBRO, REFERENCIA, ESTADO Y RESUMEN TOTAL DE FACTURA -->
          <div class="ds-section-card">
            <div class="ds-section-heading">
              <span class="ds-step-num">4</span>
              <span>Cobro, Estado y Cuadre de Factura</span>
            </div>

            <div class="form-grid-3">
              <div class="form-group" style="margin-bottom:8px;">
                <label for="ds-payment-method" class="form-label">Método de Pago / Caja: *</label>
                <select id="ds-payment-method" class="select-styled" required>
                  <option value="Pago Móvil" selected>📲 Pago Móvil (Bs)</option>
                  <option value="Efectivo $">💵 Efectivo Dólares ($)</option>
                  <option value="Binance">🟡 Binance Pay (USDT)</option>
                  <option value="Zelle">🏦 Zelle ($)</option>
                </select>
              </div>
              <div class="form-group" style="margin-bottom:8px;">
                <label for="ds-payment-ref" class="form-label">Referencia Bancaria:</label>
                <input type="text" id="ds-payment-ref" class="form-input" placeholder="Ej: Ref #4821">
              </div>
              <div class="form-group" style="margin-bottom:8px;">
                <label for="ds-order-status" class="form-label">Estado del Pedido: *</label>
                <select id="ds-order-status" class="select-styled" required>
                  <option value="Entregado" selected>🎉 Entregado (ya despachado)</option>
                  <option value="Confirmado">✅ Confirmado (listo para preparar)</option>
                  <option value="En Preparación">📦 En Preparación</option>
                  <option value="En Delivery">🚚 En Delivery</option>
                  <option value="Pendiente">⏳ Pendiente de pago</option>
                  <option value="Cancelado">❌ Cancelado / Anulado</option>
                </select>
              </div>
            </div>

            <div class="form-grid-2">
              <div class="form-group" style="margin-bottom:8px;">
                <label for="ds-discount-usd" class="form-label">Descuento (Ref. $, opcional):</label>
                <input type="number" id="ds-discount-usd" class="form-input" step="0.01" min="0" value="0" placeholder="0.00">
              </div>
              <div class="form-group" style="margin-bottom:8px;">
                <label for="ds-notes" class="form-label">Nota / Detalle de Entrega:</label>
                <input type="text" id="ds-notes" class="form-input" placeholder="Ej: Retiró en Av. C2 / Entregar después de las 3pm">
              </div>
            </div>

            <!-- RESUMEN TOTAL EN VIVO (PRODUCTOS + DELIVERY = TOTAL REFERENCIA) -->
            <div class="ds-summary-box" style="flex-direction:column; align-items:stretch;">
              <div class="ds-invoice-breakdown">
                <div class="ds-breakdown-row">
                  <span>🛍️ Subtotal Productos:</span>
                  <span id="ds-summary-subtotal">Bs. 0,00 (Ref. $0.00)</span>
                </div>
                <div class="ds-breakdown-row" id="ds-summary-discount-row" style="display:none; color:#059669;">
                  <span>🏷️ Descuento aplicado:</span>
                  <span id="ds-summary-discount">-Bs. 0,00 (-$0.00)</span>
                </div>
                <div class="ds-breakdown-row" id="ds-summary-delivery-row" style="display:none;">
                  <span id="ds-summary-delivery-label">🛵 Delivery Maracaibo:</span>
                  <span id="ds-summary-delivery">Bs. 0,00 (Ref. $0.00)</span>
                </div>
              </div>

              <div style="display:flex; justify-content:space-between; align-items:center; gap:14px; flex-wrap:wrap;">
                <div class="ds-summary-main">
                  <span class="ds-summary-label">Total Factura (Productos + Delivery)</span>
                  <div class="ds-summary-usd-row">
                    <strong id="ds-summary-bs">Bs. 0,00</strong>
                  </div>
                  <div class="ds-summary-bs" id="ds-summary-usd">Ref. $0.00</div>
                  <div class="ds-ref-cuadre-pill">🔗 Monto exacto asociado a la Referencia Bancaria / Caja</div>
                </div>
                <div class="ds-summary-meta">
                  <div>📦 <span id="ds-summary-units">0</span> unidades</div>
                  <div>💸 Costo mercancía: <strong id="ds-summary-cost">$0.00</strong></div>
                  <div style="color:#15803d; font-weight:700;">📈 Ganancia mercancía: <strong id="ds-summary-profit">+$0.00</strong></div>
                </div>
              </div>
            </div>

            <p class="ds-auto-sync-note" id="ds-auto-sync-note">
              ✅ Al guardar: ajusta stock del inventario, cuadra el monto exacto en tu Caja/Libro Diario, guarda ruta/delivery y respalda en Google Sheets.
            </p>
          </div>

          <div class="modal-footer-buttons">
            <button type="button" class="btn-secondary" data-close-modal="modal-direct-sale">Cancelar</button>
            <button type="submit" class="btn-primary" id="btn-submit-direct-sale" style="padding:11px 22px; font-weight:800;">
              ✅ Confirmar y Guardar Venta
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- MODAL 2: CIERRE DE CAJA DIARIO (REPORTE Z) -->
  <div class="modal-overlay" id="modal-daily-close-report" style="display:none;">
    <div class="modal-window quote-modal-window" style="max-width:540px;">
      <div class="modal-header no-print">
        <h3 class="modal-title">🧾 Cierre de Caja Diario (Reporte Z)</h3>
        <div class="modal-header-actions">
          <button class="btn-primary" id="btn-print-report-z">🖨️ Imprimir Cierre</button>
          <button class="btn-whatsapp-outline" id="btn-send-report-z-wa">📲 Enviar a WhatsApp</button>
          <button class="close-modal-btn" data-close-modal="modal-daily-close-report">✕</button>
        </div>
      </div>

      <div class="report-z-sheet" id="printable-report-z">
        <h3>TIENDAS YOLO®</h3>
        <p class="center-text">Insumos para uñas y todo para la manicurista</p>
        <p class="center-text">CIERRE DE CAJA DIARIO — REPORTE Z</p>
        <p class="center-text">Maracaibo, Zulia</p>
        <div class="divider-line"></div>
        
        <div class="row-item">
          <span>Fecha:</span>
          <span id="rz-date">21/10/2026</span>
        </div>
        <div class="row-item">
          <span>Hora Cierre:</span>
          <span id="rz-time">18:00</span>
        </div>
        <div class="row-item">
          <span>Tasa de la Tienda:</span>
          <span id="rz-rate">Bs. 1.100,00 / $</span>
        </div>

        <div class="divider-line"></div>
        <p><strong>DESGLOSE POR MÉTODO DE PAGO:</strong></p>
        <div class="row-item">
          <span>💵 Efectivo en Dólares ($):</span>
          <strong id="rz-cash-usd">$0.00</strong>
        </div>
        <div class="row-item">
          <span>📲 Pago Móvil (Bs):</span>
          <strong id="rz-pm-bs">Bs. 0.00</strong>
        </div>
        <div class="row-item">
          <span>📲 Pago Móvil Equiv. ($):</span>
          <strong id="rz-pm-usd">$0.00</strong>
        </div>
        <div class="row-item">
          <span>🟡 Binance Pay ($):</span>
          <strong id="rz-binance-usd">$0.00</strong>
        </div>
        <div class="row-item">
          <span>🏦 Zelle ($):</span>
          <strong id="rz-zelle-usd">$0.00</strong>
        </div>

        <div class="divider-line"></div>
        <div class="row-item">
          <span>( + ) Total Ventas Cobradas:</span>
          <strong id="rz-total-sales">$0.00</strong>
        </div>
        <div class="row-item">
          <span>🛵 Deliveries Cobrados (incl.):</span>
          <strong id="rz-deliveries-summary">0 · $0.00 (Bs. 0,00)</strong>
        </div>
        <div class="row-item">
          <span>( - ) Gastos / Salidas:</span>
          <strong id="rz-total-expenses" style="color:#b91c1c;">$0.00</strong>
        </div>
        <div class="divider-line"></div>
        <div class="row-item bold-row">
          <span>SALDO NETO EN CAJA:</span>
          <span id="rz-net-balance">$0.00</span>
        </div>
        <div class="row-item bold-row">
          <span>EQUIVALENTE EN BS:</span>
          <span id="rz-net-bs">Bs. 0.00</span>
        </div>

        <div class="divider-line"></div>
        <p class="center-text" style="font-size:0.75rem;">
          Cierre verificado conforme.<br>
          <em>Tiendas Yolo® — Maracaibo, Zulia.</em>
        </p>
      </div>

    </div>
  </div>

  <!-- MODAL 3: REGISTRAR MOVIMIENTO FINANCIERO -->
  <div class="modal-overlay" id="modal-finance-entry" style="display:none;">
    <div class="modal-window">
      <div class="modal-header">
        <h3 class="modal-title">💰 Registrar Movimiento Financiero</h3>
        <button class="close-modal-btn" data-close-modal="modal-finance-entry">✕</button>
      </div>
      <div class="modal-body">
        <div class="fin-sales-bridge-banner">
          <span>💡 ¿Vas a anotar una <strong>venta de productos</strong>? Regístrala en <strong>Registro de Ventas</strong> para descontar el stock automáticamente.</span>
          <button type="button" class="btn-secondary" id="btn-fin-bridge-to-sale" style="padding:5px 12px; font-size:0.78rem; white-space:nowrap;">
            🧾 Ir a Registro de Ventas
          </button>
        </div>
        <form id="form-finance-entry">
          <div class="form-grid-2">
            <div class="form-group">
              <label for="fin-type" class="form-label">Tipo de Movimiento: *</label>
              <select id="fin-type" class="select-styled" required>
                <option value="Ingreso">🟢 Ingreso (Venta de Insumos)</option>
                <option value="Costo">🔴 Costo de Mercancía / Reposición</option>
                <option value="Gasto">🟠 Gasto Operativo (Delivery, Bolsas, Redes)</option>
                <option value="Fiscal">🟣 Gasto Fiscal / Impuestos (SENIAT, Patente, IGTF)</option>
                <option value="Retiro">🔵 Retiro de Utilidad</option>
              </select>
            </div>
            <div class="form-group">
              <label for="fin-category" class="form-label">Categoría: *</label>
              <select id="fin-category" class="select-styled" required>
                <option value="Venta Insumos">Venta de Insumos</option>
                <option value="Compra Mercancía">Compra de Mercancía / Stock</option>
                <option value="Impuestos y Fiscal">Impuestos / SENIAT / Patente / IGTF</option>
                <option value="Delivery y Traslados">Delivery y Traslados</option>
                <option value="Empaques y Bolsas">Empaques y Bolsas</option>
                <option value="Publicidad e Instagram">Publicidad e Instagram</option>
                <option value="Servicios y Alquiler">Servicios y Local</option>
                <option value="Retiro Personal">Retiro Personal</option>
                <option value="Otro">Otro Concepto</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label for="fin-description" class="form-label">Descripción: *</label>
            <input type="text" id="fin-description" class="form-input" placeholder="Ej: Venta de lote de geles y bases rubber a clienta" required>
          </div>

          <!-- ADJUDICACIÓN DE VENTA INTERNA A CLIENTA (CRM / WHATSAPP) -->
          <div class="form-group" id="fin-client-section" style="background:var(--bg-subtle); padding:12px; border-radius:var(--radius-sm); border:1px solid var(--border-color); margin-bottom:14px;">
            <label for="fin-client-select" class="form-label" style="display:flex; justify-content:space-between; align-items:center;">
              <span>👤 Adjudicar Venta a Clienta / Manicurista (CRM):</span>
              <button type="button" id="btn-toggle-quick-client" style="font-size:0.75rem; color:var(--ty-primary); cursor:pointer; background:none; border:none; text-decoration:underline; font-weight:700;">
                + Registrar Nueva Clienta
              </button>
            </label>
            <select id="fin-client-select" class="select-styled">
              <option value="">-- Venta General / Mostrador (Sin adjudicar) --</option>
            </select>
            <p style="font-size:0.72rem; color:var(--text-muted); margin-top:4px; margin-bottom:0;">
              Al vincular la venta a una manicurista, se suma a su historial de compras y puntos VIP en el sistema y en Google Sheets.
            </p>

            <!-- SUB-FORMULARIO RÁPIDO PARA CREAR CLIENTA EN EL MOMENTO -->
            <div id="fin-quick-client-form" style="display:none; margin-top:10px; padding-top:10px; border-top:1px dashed var(--border-rose);">
              <div class="form-grid-2">
                <div class="form-group" style="margin-bottom:8px;">
                  <label class="form-label" style="font-size:0.75rem;">Nombre Completo: *</label>
                  <input type="text" id="fin-quick-name" class="form-input" placeholder="Ej: Patricia Bermúdez" style="font-size:0.82rem;">
                </div>
                <div class="form-group" style="margin-bottom:8px;">
                  <label class="form-label" style="font-size:0.75rem;">Teléfono / WhatsApp: *</label>
                  <input type="tel" id="fin-quick-phone" class="form-input" placeholder="0414-XXXXXXX" style="font-size:0.82rem;">
                </div>
              </div>
              <div class="form-grid-2">
                <div class="form-group" style="margin-bottom:4px;">
                  <label class="form-label" style="font-size:0.75rem;">Salón / Estudio (Opcional):</label>
                  <input type="text" id="fin-quick-salon" class="form-input" placeholder="Ej: Studio Uñas Chic" style="font-size:0.82rem;">
                </div>
                <div class="form-group" style="margin-bottom:4px;">
                  <label class="form-label" style="font-size:0.75rem;">Zona / Dirección en Maracaibo:</label>
                  <input type="text" id="fin-quick-zone" class="form-input" placeholder="Ej: San Francisco / La Coromoto" style="font-size:0.82rem;">
                </div>
              </div>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label for="fin-account" class="form-label">Cuenta / Caja: *</label>
              <select id="fin-account" class="select-styled" required>
                <option value="Efectivo $">💵 Efectivo Dólares ($)</option>
                <option value="Pago Móvil">📲 Banesco Pago Móvil (Bs)</option>
                <option value="Binance">🟡 Binance Pay ($ USDT)</option>
                <option value="Zelle">🏦 Zelle ($)</option>
              </select>
            </div>
            <div class="form-group">
              <label for="fin-date" class="form-label">Fecha: *</label>
              <input type="date" id="fin-date" class="form-input" required>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label for="fin-amount-usd" class="form-label">Monto en Dólares ($): *</label>
              <input type="number" step="0.01" id="fin-amount-usd" class="form-input" placeholder="0.00" required>
            </div>
            <div class="form-group">
              <label for="fin-amount-bs" class="form-label">Equivalente en Bs:</label>
              <input type="number" step="0.01" id="fin-amount-bs" class="form-input" placeholder="0.00">
            </div>
          </div>

          <div class="form-group">
            <label for="fin-ref" class="form-label">Nro. de Referencia (opcional):</label>
            <input type="text" id="fin-ref" class="form-input" placeholder="Ej: Ref #981245">
          </div>

          <div class="modal-footer-buttons">
            <button type="button" class="btn-secondary" data-close-modal="modal-finance-entry">Cancelar</button>
            <button type="submit" class="btn-primary">Guardar Movimiento</button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- MODAL 4: INSUMO / PRODUCTO CON SKU ÚNICO AUTOMÁTICO -->
  <div class="modal-overlay" id="modal-product-entry" style="display:none;">
    <div class="modal-window">
      <div class="modal-header">
        <h3 class="modal-title" id="modal-product-title">🗃️ Insumo de Uñas</h3>
        <button class="close-modal-btn" data-close-modal="modal-product-entry">✕</button>
      </div>
      <div class="modal-body">
        <form id="form-product-entry">
          <input type="hidden" id="prod-id">

          <div class="form-group">
            <label for="prod-name" class="form-label">Nombre del Insumo: *</label>
            <input type="text" id="prod-name" class="form-input" placeholder="Ej: Base Rubber Tiendas Yolo" required>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px; flex-wrap:wrap;">
                <label for="prod-category" class="form-label" style="margin-bottom:0;">Categoría / Rubro: *</label>
                <button type="button" id="btn-inline-add-category"
                  style="background:var(--ty-pastel-light); color:var(--ty-primary-dark); border:1px solid var(--border-rose); border-radius:var(--radius-pill); padding:2px 9px; font-size:0.72rem; font-weight:800; cursor:pointer; line-height:1.3;">
                  + Nuevo rubro
                </button>
              </div>
              <select id="prod-category" class="select-styled" required>
                <option value="Esmaltes Semipermanentes">Esmaltes Semipermanentes</option>
                <option value="Geles">Geles</option>
                <option value="Herramientas">Herramientas</option>
                <option value="Preparadores">Preparadores</option>
                <option value="Cejas y Pestañas">Cejas y Pestañas</option>
                <option value="Pinceles">Pinceles</option>
                <option value="Limas">Limas</option>
                <option value="Tips Uñas Jelly y Softgel">Tips Uñas Jelly y Softgel</option>
                <option value="Press ON">Press ON</option>
                <option value="Uñas Postizas Decoradas">Uñas Postizas Decoradas</option>
                <option value="Decoraciones">Decoraciones</option>
                <option value="Kits">Kits</option>
                <option value="Otros">Otros</option>
              </select>
            </div>
            <div class="form-group">
              <label for="prod-sku" class="form-label">
                Código SKU Único:
                <span style="font-size:0.7rem; color:var(--ty-primary); font-weight:700;">(🔒 Generado por el Sistema)</span>
              </label>
              <input type="text" id="prod-sku" class="form-input" readonly style="background:var(--bg-subtle); font-family:monospace; font-weight:700; color:var(--ty-primary);" placeholder="Generando...">
            </div>
          </div>

          <div class="form-group">
            <label for="prod-desc" class="form-label">Descripción del Insumo:</label>
            <textarea id="prod-desc" class="form-textarea" rows="2"></textarea>
          </div>

          <div class="form-group">
            <label for="prod-image-url" class="form-label">Foto Principal del Insumo (1080×1080 · Google Drive):</label>
            <div style="display:flex; gap:10px; align-items:center;">
              <input type="text" id="prod-image-url" class="form-input" placeholder="logo-yolo.png o URL de Google Drive" value="logo-yolo.png">
              <img id="prod-image-preview" src="logo-yolo.png?v=17" style="width:46px; height:46px; border-radius:8px; object-fit:cover; border:1px solid var(--border-rose); flex-shrink:0;" onerror="this.src='logo-yolo.png?v=17'">
            </div>
            <div style="margin-top:8px; display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
              <label class="btn-secondary" style="cursor:pointer; display:inline-flex; align-items:center; gap:6px; font-size:0.8rem; padding:6px 14px;">
                📷 Subir y Encuadrar (1080×1080)
                <input type="file" id="prod-file-upload-admin" accept="image/*" style="display:none;">
              </label>
              <span id="prod-upload-status" style="font-size:0.76rem; color:var(--text-muted);"></span>
            </div>
          </div>

          <!-- GALERÍA MULTI-FOTO ADICIONAL (INDEPENDIENTE DE TONOS) -->
          <div class="pe-gallery-section">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <label class="form-label" style="margin-bottom:0; font-weight:700;">📸 Galería de Fotos Adicionales:</label>
              <label class="btn-micro" style="background:var(--ty-primary); color:#fff; font-weight:700; padding:5px 12px; border-radius:var(--radius-pill); cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                + Añadir Foto
                <input type="file" id="admin-gallery-upload-input" accept="image/*" style="display:none;">
              </label>
            </div>
            <p style="font-size:0.74rem; color:var(--text-muted); margin-top:4px; margin-bottom:6px;">
              Sube más fotos del mismo producto (sin necesidad de tener tonos). Toca ⭐ para volverla foto principal.
            </p>
            <div id="admin-gallery-container" class="pe-gallery-grid"></div>
          </div>

          <!-- GESTOR DE TONOS / COLORES PARA TODOS LOS RUBROS -->
          <div class="form-group" style="margin-top:14px; border-top:1px dashed var(--border-light); padding-top:14px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; gap:8px; flex-wrap:wrap;">
              <label class="form-label" style="margin-bottom:0; font-weight:700;">🎨 Tonos / Colores (con foto individual):</label>
              <button type="button" class="btn-micro" id="btn-admin-add-tone" style="background:var(--ty-primary-dark); color:#fff; font-weight:700; padding:5px 12px; border-radius:var(--radius-pill); cursor:pointer;">+ Añadir Tono</button>
            </div>
            <p style="font-size:0.74rem; color:var(--text-muted); margin-bottom:8px;">
              Funciona para <strong>cualquier categoría</strong> (Lámparas, Geles, Esmaltes, Kits, etc.). Se sincroniza automáticamente con <em>Filtrar por Tono</em> en la tienda pública.
            </p>
            <div id="admin-tones-container" style="display:flex; flex-direction:column; gap:10px;"></div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label for="prod-price-usd" class="form-label">Precio Ref. ($): *</label>
              <input type="number" step="0.01" id="prod-price-usd" class="form-input" placeholder="25.00" required>
            </div>
            <div class="form-group">
              <label for="prod-cost-usd" class="form-label">Costo Compra ($ Proveedor): *</label>
              <input type="number" step="0.01" id="prod-cost-usd" class="form-input" placeholder="20.00" required>
            </div>
            <div class="form-group">
              <label for="prod-stock" class="form-label">Stock Actual: *</label>
              <input type="number" id="prod-stock" class="form-input" placeholder="20" required>
            </div>
          </div>

          <div id="prod-bcv-live-preview" class="prod-bcv-preview-bar">
            💡 En tienda pública se verá: <strong>Bs. 0,00</strong> · Ref. $0.00
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label for="prod-stock-min" class="form-label">Alerta Stock Mínimo:</label>
              <input type="number" id="prod-stock-min" class="form-input" value="5">
            </div>
            <div class="form-group">
              <label for="prod-featured" class="form-label">¿Destacado en Tienda?</label>
              <select id="prod-featured" class="select-styled">
                <option value="SI">Sí, mostrar en destacados</option>
                <option value="NO">No, catálogo estándar</option>
              </select>
            </div>
          </div>

          <div class="modal-footer-buttons" style="display:flex; justify-content:space-between; align-items:center; width:100%;">
            <button type="button" class="btn-danger" id="btn-delete-product-admin" style="display:none; background:#ef4444; color:#fff; border:none; padding:8px 14px; border-radius:var(--radius-pill); font-weight:700; cursor:pointer;">🗑️ Eliminar Insumo</button>
            <div style="display:flex; gap:10px; margin-left:auto;">
              <button type="button" class="btn-secondary" data-close-modal="modal-product-entry">Cancelar</button>
              <button type="submit" class="btn-primary">Guardar Insumo</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- MODAL 5: REGISTRAR NUEVA CLIENTA / MANICURISTA EN CRM -->
  <div class="modal-overlay" id="modal-client-entry" style="display:none;">
    <div class="modal-window" style="max-width:500px;">
      <div class="modal-header">
        <h3 class="modal-title">👥 Registrar Manicurista / Salón</h3>
        <button class="close-modal-btn" data-close-modal="modal-client-entry">✕</button>
      </div>
      <div class="modal-body">
        <form id="form-client-entry">
          <div class="form-group">
            <label for="crm-name" class="form-label">Nombre y Apellido: *</label>
            <input type="text" id="crm-name" class="form-input" placeholder="Ej: Andrea Gómez" required>
          </div>
          <div class="form-group">
            <label for="crm-phone" class="form-label">Teléfono WhatsApp: *</label>
            <input type="text" id="crm-phone" class="form-input" placeholder="0414-6123456" required>
          </div>
          <div class="form-grid-2">
            <div class="form-group">
              <label for="crm-salon" class="form-label">Estudio / Salón:</label>
              <input type="text" id="crm-salon" class="form-input" placeholder="Ej: Glow Nails Studio">
            </div>
            <div class="form-group">
              <label for="crm-zone" class="form-label">Zona en Maracaibo:</label>
              <input type="text" id="crm-zone" class="form-input" placeholder="Ej: Bella Vista">
            </div>
          </div>
          <div class="form-group">
            <label for="crm-tier" class="form-label">Nivel de Fidelidad / Descuento:</label>
            <select id="crm-tier" class="select-styled">
              <option value="Manicurista Frecuente (5%)">Manicurista Frecuente (5% desc.)</option>
              <option value="VIP Plata (10%)">VIP Plata (10% desc.)</option>
              <option value="VIP Oro (15%)">VIP Oro (15% desc.)</option>
              <option value="Academia / Distribuidor">Academia / Mayorista (15% desc.)</option>
            </select>
          </div>

          <div class="modal-footer-buttons">
            <button type="button" class="btn-secondary" data-close-modal="modal-client-entry">Cancelar</button>
            <button type="submit" class="btn-primary">Guardar en Club VIP</button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- MODAL 6: COTIZACIÓN FORMAL IMPRIMIBLE -->
  <div class="modal-overlay" id="modal-quote-viewer" style="display:none;">
    <div class="modal-window quote-modal-window">
      <div class="modal-header no-print">
        <h3 class="modal-title">📄 Cotización Formal — Tiendas Yolo</h3>
        <div class="modal-header-actions">
          <button class="btn-primary" id="btn-print-quote">🖨️ Imprimir / Guardar en PDF</button>
          <button class="btn-whatsapp-outline" id="btn-quote-send-wa">📲 Enviar por WhatsApp</button>
          <button class="close-modal-btn" data-close-modal="modal-quote-viewer">✕</button>
        </div>
      </div>
      
      <div class="printable-quote-document" id="printable-quote-area">
        <div class="quote-header">
          <div class="quote-brand">
            <img src="assets/logo-yolo.png" alt="Tiendas Yolo" class="quote-logo" onerror="this.onerror=null; this.src='logo-yolo.png'">
            <div class="quote-company-info">
              <h2 class="quote-company-name">TIENDAS YOLO®</h2>
              <p class="quote-company-tagline">Insumos para uñas y todo para la manicurista</p>
              <p class="quote-company-sub">Maracaibo, Zulia — Venezuela | WhatsApp: 0414-6553430</p>
            </div>
          </div>
          <div class="quote-meta-box">
            <div class="quote-pill-id" id="print-quote-id">COT-2026-0001</div>
            <p><strong>Fecha:</strong> <span id="print-quote-date">21/10/2026</span></p>
            <p><strong>Validez:</strong> <span id="print-quote-validity">7 días hábiles</span></p>
            <p><strong>Moneda:</strong> <span id="print-quote-rate">Bolívares (Bs.) y Ref. $</span></p>
          </div>
        </div>

        <div class="quote-client-info-box">
          <h4 class="quote-box-title">DATOS DE LA CLIENTA / SALÓN:</h4>
          <div class="quote-client-grid">
            <p><strong>Manicurista / Contacto:</strong> <span id="print-client-name">-</span></p>
            <p><strong>Teléfono WhatsApp:</strong> <span id="print-client-phone">-</span></p>
            <p><strong>Estudio / Salón:</strong> <span id="print-client-salon">-</span></p>
            <p><strong>Ubicación:</strong> <span id="print-client-address">Maracaibo</span></p>
          </div>
        </div>

        <table class="quote-items-table">
          <thead>
            <tr>
              <th>Cant.</th>
              <th>Descripción del Insumo</th>
              <th>Precio Unit. (Bs.)</th>
              <th>Total (Bs.)</th>
              <th>Ref. ($)</th>
            </tr>
          </thead>
          <tbody id="print-quote-items-body"></tbody>
          <tfoot>
            <tr>
              <td colspan="3" class="text-right font-bold">Subtotal Productos:</td>
              <td class="font-bold" id="print-quote-subtotal-bs">Bs. 0,00</td>
              <td class="font-bold" id="print-quote-subtotal-usd">Ref. $0.00</td>
            </tr>
            <tr id="print-quote-discount-row" style="display:none; color:#059669;">
              <td colspan="3" class="text-right font-bold">Descuento aplicado:</td>
              <td class="font-bold" id="print-quote-discount-bs">-Bs. 0,00</td>
              <td class="font-bold" id="print-quote-discount-usd">-$0.00</td>
            </tr>
            <tr id="print-quote-delivery-row" style="display:none;">
              <td colspan="3" class="text-right font-bold" id="print-quote-delivery-label">🛵 Delivery Maracaibo:</td>
              <td class="font-bold" id="print-quote-delivery-bs">Bs. 0,00</td>
              <td class="font-bold" id="print-quote-delivery-usd">Ref. $0.00</td>
            </tr>
            <tr class="grand-total-quote-row">
              <td colspan="3" class="text-right font-bold">TOTAL COBRADO / GENERAL:</td>
              <td class="font-bold highlight-val" id="print-quote-grand-bs">Bs. 0,00</td>
              <td class="font-bold highlight-val" id="print-quote-grand-usd">Ref. $0.00</td>
            </tr>
          </tfoot>
        </table>

        <div id="print-quote-payment-meta" style="display:none; margin-top:10px; padding:9px 12px; border-radius:8px; background:#fdf6f9; border:1px solid #e7c2d3; font-size:0.82rem; color:#471431;"></div>

        <div class="quote-terms-box">
          <p><strong>Condiciones Comerciales:</strong> Precios vigentes en Bolívares y Ref. USD calculados a la tasa de la tienda. Delivery en Maracaibo calculado según la dirección de entrega.</p>
          <p class="quote-signature-note"><em>Gracias por preferir a Tiendas Yolo®.</em></p>
        </div>
      </div>

    </div>
  </div>

  <!-- MODAL VISOR DE COMPROBANTE DE PAGO -->
  <div id="modal-voucher-viewer" class="admin-modal" style="display:none; position:fixed; inset:0; background:rgba(0,0,0,0.8); z-index:99999; align-items:center; justify-content:center; padding:16px;">
    <div style="background:var(--bg-surface); max-width:550px; width:100%; border-radius:var(--radius-lg); overflow:hidden; box-shadow:var(--shadow-xl); border:1px solid var(--border-light); animation:scaleIn 0.2s ease-out;">
      <div style="padding:14px 18px; display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border-light); background:var(--bg-subtle);">
        <strong id="voucher-viewer-title" style="font-size:1rem; color:var(--text-main);">📸 Comprobante de Pago</strong>
        <button type="button" id="btn-close-voucher-viewer" style="background:none; border:none; font-size:1.5rem; cursor:pointer; color:var(--text-muted); line-height:1;">&times;</button>
      </div>
      <div style="padding:16px; text-align:center; max-height:75vh; overflow-y:auto; background:#18181b;">
        <img id="voucher-viewer-img" src="" alt="Comprobante" style="max-width:100%; max-height:65vh; border-radius:6px; object-fit:contain; box-shadow:0 4px 16px rgba(0,0,0,0.6);">
      </div>
      <div style="padding:12px 18px; display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--border-light); background:var(--bg-subtle);">
        <span id="voucher-viewer-ref" style="font-size:0.82rem; color:var(--text-secondary); font-weight:600;">Ref: -</span>
        <button type="button" class="btn-secondary" id="btn-close-voucher-modal" style="padding:6px 14px; font-size:0.85rem;">Cerrar</button>
      </div>
    </div>
  </div>

  <!-- MODAL: GESTOR SEGURO DE RUBROS / CATEGORÍAS (SINCRONIZADO EN LA NUBE) -->
  <div class="modal-overlay" id="modal-manage-categories" style="display:none; z-index:105000;">
    <div class="modal-window" style="max-width:540px; width:94%;">
      <div class="modal-header">
        <h3 class="modal-title">🏷️ Gestionar Rubros del Catálogo</h3>
        <button type="button" class="close-modal-btn" data-close-modal="modal-manage-categories">✕</button>
      </div>
      <div class="modal-body">
        <p style="font-size:0.82rem; color:var(--text-secondary); margin-bottom:12px; line-height:1.45;">
          Crea nuevos rubros (ej. <strong>Cejas y Pestañas</strong>, <strong>Maquillaje</strong>, <strong>Skincare</strong>). Quedan disponibles al instante para cargar insumos y aparecen en la tienda pública en cuanto tengan al menos 1 producto activo.
        </p>

        <form id="form-add-category" class="cat-manager-add-row">
          <input type="text" id="input-new-category-name" class="form-input" maxlength="40" placeholder="Ej: Maquillaje, Skincare, Acrílicos..." autocomplete="off" required>
          <button type="submit" class="btn-primary" id="btn-submit-new-category" style="white-space:nowrap;">➕ Agregar</button>
        </form>

        <div id="cat-manager-list" class="cat-manager-list"></div>

        <p style="font-size:0.74rem; color:var(--text-muted); margin-top:12px;">
          🛡️ Protección activa: los rubros base y los rubros con productos asignados no pueden eliminarse por error para mantener tu catálogo intacto.
        </p>
      </div>
    </div>
  </div>

  <!-- MODAL: COMPARTIR ENLACE PÚBLICO Y CÓDIGO QR DE LA TIENDA -->
  <div class="modal-overlay" id="modal-share-store" style="display:none; z-index:105000;">
    <div class="modal-window" style="max-width:480px; width:94%;">
      <div class="modal-header">
        <h3 class="modal-title">📤 Compartir Tienda &amp; Código QR</h3>
        <button type="button" class="close-modal-btn" data-close-modal="modal-share-store">✕</button>
      </div>
      <div class="modal-body">
        <p style="font-size:0.84rem; color:var(--text-secondary); line-height:1.45; margin-top:0;">
          Comparte el enlace o descarga el <strong>Código QR oficial</strong> para imprimir en el mostrador, incluir en bolsas de entrega o publicar en estados e Instagram.
        </p>

        <!-- VISTA PREVIA DEL CÓDIGO QR OFICIAL -->
        <div class="share-qr-card-box" style="background:linear-gradient(145deg, #fff5fa, #ffffff); border:1.5px solid var(--border-rose); border-radius:16px; padding:16px; text-align:center; margin:12px 0;">
          <div style="display:inline-flex; align-items:center; gap:6px; background:rgba(158,60,113,0.1); color:var(--ty-primary-dark); font-size:0.74rem; font-weight:800; padding:3px 12px; border-radius:999px; margin-bottom:10px;">
            📲 Escanea con la cámara para entrar al catálogo
          </div>
          <div style="display:flex; justify-content:center; align-items:center;">
            <canvas id="share-store-qr-canvas" width="220" height="220" style="width:200px; height:200px; border-radius:12px; background:#ffffff; padding:8px; box-shadow:0 6px 20px rgba(158,60,113,0.16); border:1px solid rgba(213,133,172,0.45);"></canvas>
          </div>
          <div style="font-size:0.74rem; color:var(--text-muted); margin-top:8px; font-weight:600;">
            Tiendas Yolo® · Catálogo Oficial Público
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:12px;">
            <button type="button" class="btn-primary" id="btn-download-qr-poster" style="justify-content:center; font-size:0.78rem; padding:9px 10px;">
              ⬇️ Tarjeta QR (Imprimir)
            </button>
            <button type="button" class="btn-secondary" id="btn-download-qr-clean" style="justify-content:center; font-size:0.78rem; padding:9px 10px;">
              🖼️ Solo QR (PNG)
            </button>
          </div>
        </div>

        <div class="share-link-box">
          <input type="text" id="share-store-url-input" readonly value="">
          <button type="button" class="btn-micro" id="btn-share-copy-inline" style="padding:6px 10px; font-weight:700;">📋 Copiar</button>
        </div>

        <div class="share-actions-grid">
          <button type="button" class="btn-primary" id="btn-share-native" style="justify-content:center;">📱 Compartir desde Teléfono</button>
          <button type="button" class="btn-secondary" id="btn-share-whatsapp" style="justify-content:center;">💬 Enviar por WhatsApp</button>
        </div>

        <div class="share-privacy-note">
          🔒 <strong>Privacidad garantizada:</strong> tanto este enlace como el Código QR apuntan únicamente a la tienda pública para clientas. Nunca exponen tu App Administrador ni tu información financiera.
        </div>
      </div>
    </div>
  </div>

  <!-- MODAL: ENCUADRADOR & ZOOM DE FOTOS 1080×1080 (BACKOFFICE) -->
  <div class="modal-overlay cropper-modal-overlay" id="modal-photo-cropper" style="display:none;">
    <div class="modal-window cropper-modal-window">
      <div class="modal-header">
        <h3 class="modal-title">✂️ Encuadrar Foto (1080×1080)</h3>
        <button type="button" class="close-modal-btn" id="btn-cropper-close">✕</button>
      </div>
      <div class="modal-body">
        <div class="cropper-hint-bar">
          Arrastra con el dedo o mouse para centrar el producto · Ajusta el zoom para que no se corte.
        </div>
        <div class="cropper-stage-wrap" id="cropper-stage-wrap">
          <canvas id="cropper-canvas" class="cropper-canvas" width="600" height="600"></canvas>
          <div class="cropper-grid-overlay"></div>
        </div>

        <div class="cropper-zoom-row">
          <button type="button" class="btn-micro" id="btn-cropper-zoom-out" style="padding:6px 10px; font-weight:800;">−</button>
          <input type="range" id="cropper-zoom-slider" min="0.45" max="3" step="0.01" value="1">
          <button type="button" class="btn-micro" id="btn-cropper-zoom-in" style="padding:6px 10px; font-weight:800;">+</button>
          <span class="cropper-zoom-val" id="cropper-zoom-label">100%</span>
        </div>

        <div class="cropper-quick-btns">
          <button type="button" class="btn-secondary" id="btn-cropper-fit" style="font-size:0.76rem; padding:6px 11px;">⬜ Encajar completo</button>
          <button type="button" class="btn-secondary" id="btn-cropper-fill" style="font-size:0.76rem; padding:6px 11px;">🖼️ Llenar cuadro</button>
          <button type="button" class="btn-secondary" id="btn-cropper-rotate" style="font-size:0.76rem; padding:6px 11px;">↻ Rotar 90°</button>
        </div>

        <div class="cropper-bg-row">
          <span>Fondo:</span>
          <button type="button" class="cropper-bg-dot active" data-crop-bg="#ffffff" style="background:#ffffff;" title="Blanco puro"></button>
          <button type="button" class="cropper-bg-dot" data-crop-bg="#fdf6f9" style="background:#fdf6f9;" title="Rosa pastel Yolo"></button>
          <button type="button" class="cropper-bg-dot" data-crop-bg="#fff9f0" style="background:#fff9f0;" title="Crema suave"></button>
          <button type="button" class="cropper-bg-dot" data-crop-bg="#18181b" style="background:#18181b;" title="Negro elegante"></button>
        </div>

        <div class="modal-footer-buttons" style="display:flex; gap:10px; justify-content:flex-end;">
          <button type="button" class="btn-secondary" id="btn-cropper-cancel">Cancelar</button>
          <button type="button" class="btn-primary" id="btn-cropper-confirm">✅ Usar Foto 1080×1080</button>
        </div>
      </div>
    </div>
  </div>

  <div id="toast-notification-container" class="toast-container"></div>

  <!-- MODAL: VISOR DE RUTA DE DELIVERY (ESTILO YUMMY) -->
  <div class="modal-overlay" id="modal-route-viewer" style="display:none; z-index:106000;">
    <div class="modal-window" style="max-width:600px; width:94%;">
      <div class="modal-header">
        <h3 class="modal-title" id="rv-modal-title">🗺️ Ruta de Delivery — Tiendas Yolo®</h3>
        <button type="button" class="close-modal-btn" data-close-modal="modal-route-viewer">✕</button>
      </div>
      <div class="modal-body" style="display:flex; flex-direction:column; gap:12px;">
        <div id="rv-info-summary" style="background:var(--bg-subtle); border:1px solid var(--border-rose); border-radius:var(--radius-md); padding:12px; font-size:0.84rem; line-height:1.45;"></div>
        <div id="route-viewer-map" class="route-viewer-map"></div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <a id="btn-rv-open-maps" href="#" target="_blank" rel="noopener noreferrer" class="btn-primary" style="flex:1; justify-content:center; text-decoration:none; background:#0f9d58;">
            🚗 Abrir Ruta en Google Maps
          </a>
          <button type="button" id="btn-rv-send-motorizado" class="btn-motorizado" style="flex:1; justify-content:center; padding:10px 14px;">
            🛵 Enviar al Motorizado (WhatsApp)
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- SCRIPT PRIVADO DEL PANEL DE GESTIÓN -->
  <script src="admin.js?v=20261223_v37"></script>
</body>
</html>
