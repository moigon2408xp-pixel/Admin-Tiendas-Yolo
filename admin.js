/**
 * ============================================================================
 * TIENDAS YOLO® — BACKOFFICE & GESTIÓN ADMINISTRATIVA (admin.js v38.5)
 * Panel de Gestión, Finanzas Completas, Pedidos, Comprobantes Cloud, Alertas
 * en Tiempo Real (PC & Móvil), Login Editorial + Huella WebAuthn, Nota de
 * Entrega Ticket Fiscal + RIF, Inventario con SKU Único, CRM y Reporte Z
 * ============================================================================
 */

(function () {
  'use strict';

  const ADMIN_APP_VERSION = 'v38.5';
  const STORAGE_KEY = 'TIENDAS_YOLO_DATA_V2';
  const PIN_SESSION_KEY = 'TY_ADMIN_AUTH';
  const AUTH_TOKEN_KEY = 'TY_ADMIN_AUTH_TOKEN';
  const USER_ROLE_KEY = 'TY_ADMIN_USER_ROLE';
  const SEEN_ORDERS_KEY = 'TY_ADMIN_SEEN_ORDERS_V1';
  const ALERT_SOUND_KEY = 'TY_ADMIN_ALERT_SOUND_ON';
  const BIOMETRIC_VAULT_KEY = 'TY_BIOMETRIC_VAULT_V1';
  const BIOMETRIC_DISMISS_PREFIX = 'TY_BIOMETRIC_DISMISS_';
  const DEFAULT_SHEETS_URL = "https://script.google.com/macros/s/AKfycby7q4Lyy_RF3qFjW2jdzKVqKQHODW2tMTBEBbG4EcFXosdrzE_iOCxeodVWYis0_-1QCQ/exec";
  const PUBLIC_STORE_URL = "https://moigon2408xp-pixel.github.io/Tiendas-Yolo/";
  const BCV_API_URL = "https://ve.dolarapi.com/v1/dolares/oficial";

  let state = {
    adminTab: 'admin-dashboard',
    products: [],
    orders: [],
    quotes: [],
    finances: [],
    clients: [],
    config: {},
    isSyncing: false,
    salesPeriod: 'today',
    salesChannel: 'all',
    salesShowVoided: false,
    salesCustomFrom: '',
    salesCustomTo: '',
    salesSearch: '',
    financeDatePeriod: 'today',
    inventoryQuickStockUnlocked: false,
    inventoryCriticalOnly: false,
    dashboardCriticalExpanded: false,
    dashboardValuationCatsExpanded: false,
    lastConfigSaveTs: 0,
    configSaveSeq: 0
  };

  function markConfigSaved() {
    state.lastConfigSaveTs = Date.now();
    state.configSaveSeq = (state.configSaveSeq || 0) + 1;
  }

  // ============================================================================
  // UTILIDADES DE FECHA LOCAL (VENEZUELA UTC-4) Y NORMALIZACIÓN DE CUENTAS
  // ============================================================================
  function getLocalDateISO(d = new Date()) {
    const dt = d instanceof Date ? d : new Date(d);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseLocalDate(dateStr) {
    if (!dateStr) return null;
    if (dateStr instanceof Date && !isNaN(dateStr.getTime())) {
      return new Date(dateStr.getFullYear(), dateStr.getMonth(), dateStr.getDate());
    }
    const str = String(dateStr).trim();
    // Evitar desfase UTC-4 cuando Sheets devuelve "2026-12-23" o "2026-12-23T00:00:00.000Z"
    const isoDatePrefix = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T00:00:00)/);
    if (isoDatePrefix) {
      return new Date(Number(isoDatePrefix[1]), Number(isoDatePrefix[2]) - 1, Number(isoDatePrefix[3]));
    }
    // Formato Venezuela DD/MM/YYYY o DD/MM/YY (evita intercambio MM/DD)
    const veDate = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
    if (veDate) {
      let yr = Number(veDate[3]);
      if (yr < 100) yr += 2000;
      const dNum = Number(veDate[1]);
      const mNum = Number(veDate[2]);
      if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
        return new Date(yr, mNum - 1, dNum);
      }
    }
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) {
      return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    }
    return null;
  }

  function formatDateVE(dateStr) {
    const d = parseLocalDate(dateStr);
    if (!d) return String(dateStr || '-');
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }

  function isSheetFormulaError(val) {
    const s = String(val === undefined || val === null ? '' : val).trim().toUpperCase();
    return /^#(ERROR!|NAME\?|VALUE!|REF!|N\/A|DIV\/0!|NUM!)$/.test(s);
  }

  function cleanSheetText(val) {
    let s = String(val === undefined || val === null ? '' : val).trim();
    if (isSheetFormulaError(s)) return '';
    return s.replace(/^'+(?=[=+\-@\t\r\n])/, '');
  }

  function formatClientLevelLabel(raw, orderCount = 0) {
    const count = Number(orderCount || 0);
    if (count >= 3) return '⭐ Cliente Frecuente';
    const s = cleanSheetText(raw);
    if (!s || /\b(vip|oro|plata|manicuristas?|mayorista|distribuidor|academia|pro|desc)\b|%/i.test(s)) {
      return '⭐ Cliente Yolo';
    }
    return '⭐ Cliente Yolo';
  }

  function extractDriveFileIdAdmin(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    const m1 = s.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
    if (m1) return m1[1];
    const m2 = s.match(/\/d\/([a-zA-Z0-9_-]{15,})/);
    if (m2) return m2[1];
    return '';
  }

  function sanitizeVoucherUrlAdmin(url) {
    const s = cleanSheetText(url);
    if (!s || s.length > 2500000) return '';
    const lower = s.toLowerCase();
    if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:text/html')) {
      return '';
    }
    if (/^https:\/\/[^\s"'<>]+$/i.test(s) && s.length <= 500) {
      return s;
    }
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(s)) {
      return s;
    }
    return '';
  }

  function normalizePaymentAccount(raw) {
    const s = String(raw || '').toLowerCase().trim();
    if (!s) return 'Pago Móvil';
    // Priorizar métodos explícitos ANTES de la palabra genérica "pago" o "bs"
    if (s.includes('efectivo') || s.includes('cash') || s.includes('divisa')) {
      return 'Efectivo $';
    }
    if (s.includes('binance') || s.includes('usdt') || s.includes('cripto')) {
      return 'Binance';
    }
    if (s.includes('zelle')) {
      return 'Zelle';
    }
    if (s.includes('móvil') || s.includes('movil') || s.includes('banesco') || s.includes('transf') || s.includes('bs') || s.includes('pago')) {
      return 'Pago Móvil';
    }
    return String(raw).trim();
  }

  function formatBsVE(val) {
    return `Bs. ${Number(val || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function escapeHtmlAdmin(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatUsdAdmin(val, showPlus = false) {
    const n = Number(val || 0);
    const safe = isNaN(n) ? 0 : n;
    const sign = safe < 0 ? '-' : (showPlus && safe > 0 ? '+' : '');
    return `${sign}$${Math.abs(safe).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function sanitizeUrlAdmin(url, fallback = 'logo-yolo.png') {
    const s = String(url || '').trim();
    if (!s) return fallback;
    const lower = s.toLowerCase();
    if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:text/html')) {
      return fallback;
    }
    if (/^(https?:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,|[\w./-]+\.(png|jpe?g|webp|gif|svg)(\?.*)?$)/i.test(s)) {
      return escapeHtmlAdmin(s);
    }
    return fallback;
  }

  // ============================================================================
  // MOTOR DE DELIVERY MARACAIBO, GPS & MAPA ESTILO YUMMY (PORTADO 1:1 DE TIENDA)
  // ============================================================================
  const STORE_LOCATION = {
    name: "Tiendas Yolo® Maracaibo (Urb. El Trébol / C-2 Sur)",
    lat: 10.60542008723256,
    lng: -71.6592591041028
  };
  const URBAN_CIRCUITY_FACTOR = 1.25;

  function calculateDistanceKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const roadKm = R * c * URBAN_CIRCUITY_FACTOR;
    return Math.round(roadKm * 10) / 10;
  }

  function sanitizeMaracaiboCoords(lat, lng) {
    if (typeof lat !== 'number' || typeof lng !== 'number' || isNaN(lat) || isNaN(lng)) return null;
    if (Math.abs(lat) > 50 && Math.abs(lng) < 25) {
      const temp = lat; lat = lng; lng = temp;
    }
    lat = Math.abs(lat);
    if (lng > 0) lng = -lng;
    return { lat, lng };
  }

  function isShortGoogleMapsUrl(str) {
    if (!str || typeof str !== 'string') return false;
    return /maps\.app\.goo\.gl\/|goo\.gl\/maps\//i.test(str.trim());
  }

  function parseCoordinatesString(str) {
    if (!str || typeof str !== 'string') return null;
    const trimmed = str.trim();
    const embedMatch = trimmed.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/);
    if (embedMatch) return sanitizeMaracaiboCoords(parseFloat(embedMatch[1]), parseFloat(embedMatch[2]));
    const atMatch = trimmed.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/);
    if (atMatch) return sanitizeMaracaiboCoords(parseFloat(atMatch[1]), parseFloat(atMatch[2]));
    const searchMatch = trimmed.match(/\/maps\/search\/(-?\d{1,2}\.\d+)[,\s+]+(-?\d{1,3}\.\d+)/);
    if (searchMatch) return sanitizeMaracaiboCoords(parseFloat(searchMatch[1]), parseFloat(searchMatch[2]));
    const queryMatch = trimmed.match(/(?:[?&]|\b)(?:q|daddr|destination|ll|query)=(-?\d{1,2}\.\d+)[,\s+]+(-?\d{1,3}\.\d+)/);
    if (queryMatch) return sanitizeMaracaiboCoords(parseFloat(queryMatch[1]), parseFloat(queryMatch[2]));
    const directMatch = trimmed.match(/(-?\d{1,2}\.\d+)[,\s+]+(-?\d{1,3}\.\d+)/);
    if (directMatch) return sanitizeMaracaiboCoords(parseFloat(directMatch[1]), parseFloat(directMatch[2]));
    return null;
  }

  async function resolveShortGoogleMapsUrlAdmin(shortUrl) {
    if (!shortUrl) return null;
    try {
      const apiUrl = state.config.sheetsApiUrl || DEFAULT_SHEETS_URL;
      const sep = apiUrl.includes('?') ? '&' : '?';
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 6500);
      const res = await fetch(`${apiUrl}${sep}action=resolve_maps_url&url=${encodeURIComponent(shortUrl.trim())}`, { signal: controller.signal });
      clearTimeout(tid);
      if (res.ok) {
        const json = await res.json();
        if (json && json.success && json.data) {
          if (json.data.matchedCoords) {
            const p = parseCoordinatesString(json.data.matchedCoords);
            if (p) return p;
          }
          if (json.data.finalUrl) {
            const p = parseCoordinatesString(json.data.finalUrl);
            if (p) return p;
          }
        }
      }
    } catch (e) {}
    return null;
  }

  function getDeliveryFeeByKm(km) {
    if (km === null || km === undefined || isNaN(km)) return 1.50;
    const calculated = Math.round(Number(km) * 0.50 * 100) / 100;
    return Math.max(1.00, calculated);
  }

  function isOrderDelivery(order) {
    if (!order) return false;
    const delUsd = Number(order.costoDeliveryUSD !== undefined ? order.costoDeliveryUSD : (order.deliveryUSD || 0));
    const mod = String(order.modalidadEntrega || order.tipoEntrega || order.deliveryType || '').toLowerCase();
    if (mod.includes('pickup') || mod.includes('retiro')) return delUsd > 0;
    if (mod.includes('delivery') || mod.includes('envío') || mod.includes('envio')) return true;
    return delUsd > 0 || !!(order.deliveryCoords && parseCoordinatesString(order.deliveryCoords));
  }

  function getSafeOrderItems(order) {
    if (!order) return [];
    if (Array.isArray(order.items)) return order.items;
    if (typeof order.items === 'string' && order.items.trim()) {
      const parsed = parseItemsSummaryFromSheet(order.items);
      order.items = parsed;
      return parsed;
    }
    if (typeof order.Items_Detalle === 'string' && order.Items_Detalle.trim()) {
      const parsed = parseItemsSummaryFromSheet(order.Items_Detalle);
      order.items = parsed;
      return parsed;
    }
    if (typeof order.itemsResumen === 'string' && order.itemsResumen.trim()) {
      const parsed = parseItemsSummaryFromSheet(order.itemsResumen);
      order.items = parsed;
      return parsed;
    }
    return [];
  }

  function getOrderDeliveryUSD(order) {
    if (!order) return 0;
    return Math.max(0, Number(order.costoDeliveryUSD !== undefined ? order.costoDeliveryUSD : (order.deliveryUSD || 0)) || 0);
  }

  function buildGoogleMapsDirUrl(order) {
    if (!order) return null;
    const coords = parseCoordinatesString(order.deliveryCoords || '') ||
      parseCoordinatesString(order.direccion || order.clientAddress || '');
    if (coords) {
      return `https://www.google.com/maps/dir/?api=1&origin=${STORE_LOCATION.lat},${STORE_LOCATION.lng}&destination=${coords.lat},${coords.lng}&travelmode=driving`;
    }
    const addr = String(order.direccion || order.clientAddress || '').trim();
    if (addr && !addr.toLowerCase().includes('venta directa') && !addr.toLowerCase().includes('retiro')) {
      return `https://www.google.com/maps/dir/?api=1&origin=${STORE_LOCATION.lat},${STORE_LOCATION.lng}&destination=${encodeURIComponent(addr + ', Maracaibo, Zulia, Venezuela')}&travelmode=driving`;
    }
    return null;
  }

  // Carga lazy de Leaflet para el mapa interactivo Estilo Yummy (con fallback offline)
  let _leafletPromise = null;
  function ensureLeafletLoaded() {
    if (window.L && typeof window.L.map === 'function') return Promise.resolve(true);
    if (_leafletPromise) return _leafletPromise;
    _leafletPromise = new Promise((resolve) => {
      try {
        if (!document.getElementById('ty-leaflet-css')) {
          const link = document.createElement('link');
          link.id = 'ty-leaflet-css';
          link.rel = 'stylesheet';
          link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
          link.integrity = 'sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H';
          link.crossOrigin = 'anonymous';
          document.head.appendChild(link);
        }
        const script = document.createElement('script');
        script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
        script.integrity = 'sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH';
        script.crossOrigin = 'anonymous';
        script.async = true;
        const timer = setTimeout(() => resolve(false), 4500);
        script.onload = () => { clearTimeout(timer); resolve(!!(window.L && typeof window.L.map === 'function')); };
        script.onerror = () => { clearTimeout(timer); resolve(false); };
        document.head.appendChild(script);
      } catch (e) {
        resolve(false);
      }
    });
    return _leafletPromise;
  }

  const yummyMaps = { modal: null, viewer: null };

  function renderMapOfflineFallback(container, destCoords, km, feeUsd) {
    if (!container) return;
    const coordStr = destCoords ? `${destCoords.lat.toFixed(5)}, ${destCoords.lng.toFixed(5)}` : 'Sin fijar aún';
    const mapsHref = destCoords
      ? `https://www.google.com/maps/dir/?api=1&origin=${STORE_LOCATION.lat},${STORE_LOCATION.lng}&destination=${destCoords.lat},${destCoords.lng}&travelmode=driving`
      : '';
    container.innerHTML = `
      <div class="ds-map-offline-fallback">
        <div style="font-size:1.5rem;">🗺️</div>
        <strong style="color:var(--ty-primary-dark);">Ruta Tiendas Yolo® → Destino (Maracaibo)</strong>
        <div>🏪 Origen: Urb. El Trébol (${STORE_LOCATION.lat.toFixed(4)}, ${STORE_LOCATION.lng.toFixed(4)})</div>
        <div>📍 Destino: <strong>${coordStr}</strong>${km ? ` · <strong>${km} km</strong> (sugerido: $${Number(feeUsd || getDeliveryFeeByKm(km)).toFixed(2)})` : ''}</div>
        ${mapsHref ? `<a href="${mapsHref}" target="_blank" rel="noopener noreferrer" class="btn-micro" style="text-decoration:none; padding:4px 10px;">🚗 Ver en Google Maps</a>` : '<small>Selecciona una zona arriba o pega el link de Google Maps.</small>'}
      </div>
    `;
  }

  async function renderYummyMap(slotKey, containerId, destCoords, options = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const km = destCoords ? calculateDistanceKm(STORE_LOCATION.lat, STORE_LOCATION.lng, destCoords.lat, destCoords.lng) : null;
    const loaded = await ensureLeafletLoaded();
    if (!loaded || !window.L) {
      renderMapOfflineFallback(container, destCoords, km, options.feeUsd);
      return;
    }

    let inst = yummyMaps[slotKey];
    if (inst && inst.containerEl !== container) {
      try { inst.map.remove(); } catch (e) {}
      inst = null;
      yummyMaps[slotKey] = null;
    }

    if (!inst) {
      container.innerHTML = '';
      const map = window.L.map(container, { zoomControl: true, attributionControl: false }).setView([STORE_LOCATION.lat, STORE_LOCATION.lng], 13);
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(map);

      const storeIcon = window.L.divIcon({
        className: 'ty-map-pin-wrap',
        html: '<div class="ty-map-pin pin-store" title="Tiendas Yolo®">🏪</div>',
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });
      const storeMarker = window.L.marker([STORE_LOCATION.lat, STORE_LOCATION.lng], { icon: storeIcon }).addTo(map);
      storeMarker.bindPopup('<strong>🏪 Tiendas Yolo®</strong><br>Urb. El Trébol / C-2 Sur');

      inst = { map, containerEl: container, storeMarker, destMarker: null, routeLine: null, interactive: !!options.interactive, onPick: options.onPick || null };
      if (options.interactive) {
        map.on('click', (ev) => {
          const picked = sanitizeMaracaiboCoords(ev.latlng.lat, ev.latlng.lng);
          if (picked && inst.onPick) inst.onPick(picked);
        });
      }
      yummyMaps[slotKey] = inst;
    } else {
      inst.onPick = options.onPick || inst.onPick;
    }

    if (inst.destMarker) { inst.map.removeLayer(inst.destMarker); inst.destMarker = null; }
    if (inst.routeLine) { inst.map.removeLayer(inst.routeLine); inst.routeLine = null; }

    if (destCoords) {
      const destIcon = window.L.divIcon({
        className: 'ty-map-pin-wrap',
        html: '<div class="ty-map-pin pin-dest" title="Destino Delivery">📍</div>',
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });
      inst.destMarker = window.L.marker([destCoords.lat, destCoords.lng], { icon: destIcon, draggable: !!options.interactive }).addTo(inst.map);
      inst.destMarker.bindPopup(`<strong>📍 Destino</strong><br>${escapeHtmlAdmin(options.label || `${destCoords.lat.toFixed(4)}, ${destCoords.lng.toFixed(4)}`)}${km ? `<br>🛵 ~${km} km` : ''}`);
      if (options.interactive) {
        inst.destMarker.on('dragend', (ev) => {
          const ll = ev.target.getLatLng();
          const picked = sanitizeMaracaiboCoords(ll.lat, ll.lng);
          if (picked && inst.onPick) inst.onPick(picked);
        });
      }
      inst.routeLine = window.L.polyline(
        [[STORE_LOCATION.lat, STORE_LOCATION.lng], [destCoords.lat, destCoords.lng]],
        { color: '#cb5b95', weight: 4, opacity: 0.9, dashArray: '8 6' }
      ).addTo(inst.map);
      inst.map.fitBounds(inst.routeLine.getBounds(), { padding: [36, 36], maxZoom: 15 });
    } else {
      inst.map.setView([STORE_LOCATION.lat, STORE_LOCATION.lng], 13);
    }

    setTimeout(() => { try { inst.map.invalidateSize(); } catch (e) {} }, 160);
  }

  function openRouteViewerModal(order) {
    if (!order) return;
    const modal = document.getElementById('modal-route-viewer');
    if (!modal) return;
    const rate = getActiveStoreRate();
    const delUsd = getOrderDeliveryUSD(order);
    const delBs = delUsd * rate;
    const coords = parseCoordinatesString(order.deliveryCoords || '') || parseCoordinatesString(order.direccion || '');
    const km = Number(order.deliveryKm || order.deliveryDistanceKm || 0) ||
      (coords ? calculateDistanceKm(STORE_LOCATION.lat, STORE_LOCATION.lng, coords.lat, coords.lng) : null);

    const titleEl = document.getElementById('rv-modal-title');
    if (titleEl) titleEl.textContent = `🗺️ Ruta Delivery — Pedido #${order.id}`;

    const infoEl = document.getElementById('rv-info-summary');
    if (infoEl) {
      const phoneHtml = order.telefono
        ? escapeHtmlAdmin(order.telefono)
        : (order.telefonoError ? '<span class="phone-fix-badge">⚠️ Teléfono por corregir</span>' : 'Sin teléfono');
      infoEl.innerHTML = `
        <div><strong>👤 Clienta:</strong> ${escapeHtmlAdmin(order.cliente || 'Clienta')} · 📱 ${phoneHtml}</div>
        <div><strong>📍 Dirección:</strong> ${escapeHtmlAdmin(order.direccion || 'Maracaibo')}</div>
        <div><strong>🛵 Distancia / Flete:</strong> ${km ? `${km} km (ruta Maracaibo)` : 'Sin GPS exacto'} · <strong>${formatBsVE(delBs)}</strong> (Ref. $${delUsd.toFixed(2)})</div>
        <div><strong>💳 Pago:</strong> ${getPaymentIcon(order.metodoPago)} · <strong>${escapeHtmlAdmin(order.estado || 'Confirmado')}</strong></div>
      `;
    }

    const mapsBtn = document.getElementById('btn-rv-open-maps');
    const navUrl = buildGoogleMapsDirUrl(order);
    if (mapsBtn) {
      if (navUrl) {
        mapsBtn.href = navUrl;
        mapsBtn.style.display = 'inline-flex';
      } else {
        mapsBtn.style.display = 'none';
      }
    }

    const motoBtn = document.getElementById('btn-rv-send-motorizado');
    if (motoBtn) {
      motoBtn.onclick = () => sendOrderToMotorizadoWhatsApp(order);
    }

    modal.style.display = 'flex';
    setTimeout(() => {
      renderYummyMap('viewer', 'route-viewer-map', coords, {
        interactive: false,
        label: order.direccion || order.cliente || 'Destino',
        feeUsd: delUsd
      });
    }, 60);
  }

  function sendOrderToMotorizadoWhatsApp(order) {
    if (!order) return;
    const rate = getActiveStoreRate();
    const delUsd = getOrderDeliveryUSD(order);
    const totalUsd = Number(order.totalUSD || 0);
    const totalBs = Number(order.totalBs) > 0 ? Number(order.totalBs) : (totalUsd * rate);
    const coords = parseCoordinatesString(order.deliveryCoords || '') || parseCoordinatesString(order.direccion || '');
    const km = Number(order.deliveryKm || order.deliveryDistanceKm || 0) ||
      (coords ? calculateDistanceKm(STORE_LOCATION.lat, STORE_LOCATION.lng, coords.lat, coords.lng) : null);
    const navUrl = buildGoogleMapsDirUrl(order);
    const acc = normalizePaymentAccount(order.metodoPago);
    const isCashOnDelivery = acc === 'Efectivo $' && String(order.estado || '').toLowerCase() !== 'entregado';
    const cobroLine = isCashOnDelivery
      ? `💵 *COBRAR EN EFECTIVO AL ENTREGAR:* Ref. $${totalUsd.toFixed(2)} (${formatBsVE(totalBs)})`
      : `✅ *PEDIDO YA PAGADO* (${acc}${order.referenciaPago ? ` · Ref: ${order.referenciaPago}` : ''}) — No cobrar mercancía`;

    const msg =
      `🛵 *DESPACHO DELIVERY — TIENDAS YOLO®*\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `🔖 *Pedido:* #${order.id}\n` +
      `👤 *Recibe:* ${order.cliente || 'Clienta'}\n` +
      `📱 *Teléfono:* ${order.telefono || 'Confirmar con tienda'}\n` +
      `📍 *Dirección:* ${order.direccion || 'Maracaibo'}\n` +
      `${km ? `📏 *Distancia est.:* ${km} km desde Urb. El Trébol\n` : ''}` +
      `${delUsd > 0 ? `🛵 *Tarifa Delivery:* ${formatBsVE(delUsd * rate)} (Ref. $${delUsd.toFixed(2)})\n` : ''}` +
      `${navUrl ? `🗺️ *Ruta Google Maps:* ${navUrl}\n` : ''}` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `${cobroLine}\n` +
      `${order.notas ? `📝 *Nota:* ${order.notas}\n` : ''}` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `📦 *Paquete:* ${getSafeOrderItems(order).map(i => `${i.qty || i.quantity || 1}x ${i.nombre}${i.tono ? ' (' + i.tono + ')' : ''}`).join(', ') || 'Insumos Tiendas Yolo'}`;

    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  }

  // ============================================================================
  // MOTOR DE PRECIOS v36 — TASA DE LA TIENDA (tasaFijaTienda, def. 1100) + REF. USD
  // BCV $ / BCV € / Binance se consultan SOLO como referencia informativa y
  // JAMÁS alteran los precios de productos, POS, pedidos ni cotizaciones.
  // ============================================================================
  const DEFAULT_STORE_RATE = 1100;

  function getActiveStoreRate(overrides = null) {
    const cfg = state.config || {};
    const overrideFixed = (overrides && overrides.tasaFijaTienda !== undefined)
      ? Number(overrides.tasaFijaTienda || 0)
      : 0;
    if (overrideFixed > 0) return overrideFixed;
    const savedFixed = Number(cfg.tasaFijaTienda || 0);
    return savedFixed > 0 ? savedFixed : DEFAULT_STORE_RATE;
  }

  function getPricingContext(overrides = null) {
    const cfg = state.config || {};
    const bcvUsd = Number((overrides && overrides.rateBCV) || cfg.rateBCV || 947.40);
    const bcvEur = Number((overrides && overrides.rateBCVEuro) || cfg.rateBCVEuro || 0);
    const binance = Number((overrides && overrides.rateBinance) || cfg.rateBinance || 0);
    const storeRate = getActiveStoreRate(overrides);
    return {
      bcvUsd,
      bcvEur,
      binance,
      storeRate,
      fixedRate: storeRate,
      mode: 'manual',
      rounding: 'exact',
      activeTargetRate: storeRate,
      ratio: 1,
      spreadPct: 0
    };
  }

  function computePublicBcvPrice(baseUsd, overrides = null) {
    const base = Math.round(Math.max(0, Number(baseUsd) || 0) * 100) / 100;
    const ctx = getPricingContext(overrides);
    const bsAmount = Math.round(base * ctx.storeRate * 100) / 100;
    return {
      baseUsd: base,
      exactBcv: base,
      publishedBcv: base,
      publishedUsd: base,
      bsAmount,
      storeRate: ctx.storeRate,
      ctx
    };
  }

  function computeRealProfitFromBcvTotal(totalUsd, costoBaseUsd) {
    return Number(totalUsd || 0) - Number(costoBaseUsd || 0);
  }

  function renderRatesReferenceUI() {
    const ctx = getPricingContext();
    const fmt = (v) => v > 0 ? formatBsVE(v) : 'Consultando...';

    // Topbar pill: Tasa de la Tienda activa
    const topRateEl = document.getElementById('topbar-bcv-rate');
    if (topRateEl) topRateEl.textContent = formatBsVE(ctx.storeRate);

    // Dashboard strip
    const dUsd = document.getElementById('dash-ref-bcv-usd');
    if (dUsd) dUsd.textContent = fmt(ctx.bcvUsd);
    const dEur = document.getElementById('dash-ref-bcv-eur');
    if (dEur) dEur.textContent = fmt(ctx.bcvEur);
    const dBin = document.getElementById('dash-ref-binance');
    if (dBin) dBin.textContent = fmt(ctx.binance);

    const dActLbl = document.getElementById('dash-active-rate-label');
    const dActVal = document.getElementById('dash-active-rate-val');
    const dActSub = document.getElementById('dash-active-rate-spread');
    if (dActLbl) dActLbl.textContent = '🏷️ Tasa de la Tienda (Activa)';
    if (dActVal) dActVal.textContent = formatBsVE(ctx.storeRate);
    if (dActSub) dActSub.textContent = 'Activa en Tienda, POS y Cotizaciones';

    // Config & Nube reference cards (solo informativas)
    const cUsd = document.getElementById('cfg-ref-bcv-usd');
    if (cUsd) cUsd.textContent = fmt(ctx.bcvUsd);
    const cUsdFoot = document.getElementById('cfg-ref-bcv-foot');
    if (cUsdFoot) {
      const fv = state.config && state.config.bcvFechaValor ? formatDateVE(state.config.bcvFechaValor) : '';
      cUsdFoot.textContent = fv ? `Solo ref. informativa · Fecha valor: ${fv}` : 'Solo referencia informativa';
    }
    const dUsdChip = document.getElementById('dash-ref-bcv-usd');
    if (dUsdChip && state.config && state.config.bcvFechaValor) {
      dUsdChip.title = `Solo referencia BCV · Fecha valor: ${formatDateVE(state.config.bcvFechaValor)}`;
    }
    const cEur = document.getElementById('cfg-ref-bcv-eur');
    if (cEur) cEur.textContent = fmt(ctx.bcvEur);
    const cBin = document.getElementById('cfg-ref-binance');
    if (cBin) cBin.textContent = fmt(ctx.binance);

    const updEl = document.getElementById('cfg-rates-updated-at');
    if (updEl && state.config.ratesUpdatedLabel) {
      updEl.textContent = `Referencias consultadas: ${state.config.ratesUpdatedLabel} · nunca alteran tu Tasa de la Tienda`;
    }

    renderRatesLivePreview();
  }

  function renderRatesLivePreview() {
    const tbody = document.getElementById('rates-live-preview-tbody');
    if (!tbody) return;

    const fixedEl = document.getElementById('cfg-fixed-rate-bs');
    const overrides = {};
    if (fixedEl) {
      const parsed = parseFloat(String(fixedEl.value || '0').replace(',', '.')) || 0;
      if (parsed > 0) overrides.tasaFijaTienda = parsed;
    }

    const ctx = getPricingContext(overrides);
    const badge = document.getElementById('cfg-rates-factor-badge');
    if (badge) {
      badge.textContent = `Tasa de la Tienda: ${formatBsVE(ctx.storeRate)} / $`;
    }

    const sampleProds = (state.products || []).slice(0, 6);
    if (sampleProds.length === 0) {
      const demo = computePublicBcvPrice(3.00, overrides);
      tbody.innerHTML = `
        <tr>
          <td>Ejemplo (Base Coat MY)</td>
          <td>$${demo.baseUsd.toFixed(2)}</td>
          <td><strong style="color:var(--ty-primary); font-size:0.92rem;">${formatBsVE(demo.bsAmount)}</strong></td>
          <td style="color:var(--text-secondary);">Ref. $${demo.baseUsd.toFixed(2)}</td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = sampleProds.map(p => {
      const pr = computePublicBcvPrice(p.precioUSD, overrides);
      return `
        <tr>
          <td><strong>${escapeHtmlAdmin(p.nombre)}</strong></td>
          <td>$${pr.baseUsd.toFixed(2)}</td>
          <td><strong style="color:var(--ty-primary); font-size:0.92rem;">${formatBsVE(pr.bsAmount)}</strong></td>
          <td style="color:var(--text-secondary);">Ref. $${pr.baseUsd.toFixed(2)}</td>
        </tr>
      `;
    }).join('');
  }

  function updateProductBcvLivePreview() {
    const bar = document.getElementById('prod-bcv-live-preview');
    const inp = document.getElementById('prod-price-usd');
    if (!bar || !inp) return;
    const base = parseFloat(String(inp.value || '0').replace(',', '.')) || 0;
    const pr = computePublicBcvPrice(base);
    bar.innerHTML = `💡 En tienda pública se verá: <strong>${formatBsVE(pr.bsAmount)}</strong> · Ref. $${pr.baseUsd.toFixed(2)} <span style="opacity:0.82;">(Tasa Tienda: ${formatBsVE(pr.storeRate)})</span>`;
  }

  async function saveRatesPolicyToCloud() {
    const fixedRaw = parseFloat(String(document.getElementById('cfg-fixed-rate-bs')?.value || '0').replace(',', '.')) || 0;
    const bcvSyncMode = document.getElementById('cfg-bcv-sync-mode')?.value || 'bcv_direct';

    if (fixedRaw <= 0) {
      showToast('Escribe una Tasa de la Tienda en Bs. mayor a 0 (ej. 1100).', 'error');
      return;
    }

    const syncModeChanged = state.config.bcvSyncMode !== bcvSyncMode;
    markConfigSaved();
    state.config.pricingMode = 'manual';
    state.config.tasaFijaTienda = fixedRaw;
    state.config.priceRoundingMode = 'exact';
    state.config.bcvSyncMode = bcvSyncMode;
    saveState();
    renderAllAdminModules();

    showToast(`Tasa de la Tienda guardada (${formatBsVE(fixedRaw)} / $). Sincronizando nube...`, 'success');

    if (state.config.sheetsApiUrl) {
      const jobs = [
        syncWithSheets('update_config', { key: 'pricingMode', value: 'manual' }, true),
        syncWithSheets('update_config', { key: 'tasaFijaTienda', value: fixedRaw }, true),
        syncWithSheets('update_config', { key: 'priceRoundingMode', value: 'exact' }, true),
        syncWithSheets('update_config', { key: 'bcvSyncMode', value: bcvSyncMode }, true)
      ];
      await Promise.all(jobs).catch(() => {});
      markConfigSaved();
      if (syncModeChanged) {
        await fetchLiveBcvRateAdmin(true);
      } else {
        showToast(`☁️ Tasa de la Tienda (${formatBsVE(fixedRaw)} / $) sincronizada con la tienda pública.`, 'success');
      }
    }
  }

  // ============================================================================
  // RUBROS / CATEGORÍAS BASE + PERSONALIZADOS Y CÓDIGOS SKU ÚNICOS
  // ============================================================================
  const DEFAULT_CATEGORIES_ADMIN = [
    'Esmaltes Semipermanentes',
    'Geles',
    'Herramientas',
    'Preparadores',
    'Cejas y Pestañas',
    'Pinceles',
    'Limas',
    'Tips Uñas Jelly y Softgel',
    'Press ON',
    'Uñas Postizas Decoradas',
    'Decoraciones',
    'Kits',
    'Otros'
  ];

  const SKU_CATEGORY_PREFIXES = {
    'Esmaltes Semipermanentes': 'ESM',
    'Esmaltes y Geles': 'ESM',
    'Geles': 'GEL',
    'Herramientas': 'HER',
    'Preparadores': 'PREP',
    'Cejas y Pestañas': 'CEJ',
    'Pinceles': 'PIN',
    'Pinceles y Herramientas': 'PIN',
    'Limas': 'LIM',
    'Tips Uñas Jelly y Softgel': 'TIP',
    'Tips y Extensiones': 'TIP',
    'Press ON': 'PON',
    'Uñas Postizas Decoradas': 'UPO',
    'Decoraciones': 'DEC',
    'Decoración': 'DEC',
    'Kits': 'KIT',
    'Líquidos y Preparación': 'LIQ',
    'Pestañas y Belleza': 'PES',
    'Otros': 'YOLO'
  };

  function normalizeCategoryKeyAdmin(name) {
    return String(name || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function sanitizeCategoryNameAdmin(raw) {
    return String(raw || '')
      .replace(/[<>"'`\\]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40);
  }

  function getAllCategoriesAdmin() {
    const list = [];
    const seen = new Set();
    const pushUnique = (cat) => {
      const clean = sanitizeCategoryNameAdmin(cat);
      if (!clean) return;
      const k = normalizeCategoryKeyAdmin(clean);
      if (!seen.has(k)) {
        seen.add(k);
        list.push(clean);
      }
    };
    DEFAULT_CATEGORIES_ADMIN.forEach(pushUnique);
    if (state.config && Array.isArray(state.config.customCategories)) {
      state.config.customCategories.forEach(pushUnique);
    }
    (state.products || []).forEach(p => { if (p && p.categoria) pushUnique(p.categoria); });
    return list;
  }

  function populateAdminCategorySelect(selectedVal = '') {
    const sel = document.getElementById('prod-category');
    if (!sel) return;
    const prevVal = selectedVal || sel.value;
    const cats = getAllCategoriesAdmin();
    sel.innerHTML = cats.map(c => `<option value="${escapeHtmlAdmin(c)}">${escapeHtmlAdmin(c)}</option>`).join('');
    if (prevVal && cats.includes(prevVal)) {
      sel.value = prevVal;
    }
  }

  function getCategorySkuPrefix(category) {
    if (SKU_CATEGORY_PREFIXES[category]) return SKU_CATEGORY_PREFIXES[category];
    const ascii = String(category || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z]/g, '')
      .toUpperCase()
      .slice(0, 3);
    return ascii.length >= 2 ? ascii : 'YOLO';
  }

  function generateUniqueProductSKU(category, currentProducts = []) {
    const prefix = getCategorySkuPrefix(category);
    const regex = new RegExp(`^${prefix}-(\\d{3,})$`, 'i');

    let highestNum = 0;
    (currentProducts || []).forEach(p => {
      if (p && p.sku) {
        const match = p.sku.trim().match(regex);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > highestNum) highestNum = num;
        }
      }
    });

    let nextNum = highestNum + 1;
    let candidateSKU = `${prefix}-${String(nextNum).padStart(3, '0')}`;

    // Doble verificación para garantizar que sea 100% irrepetible
    const existingSkus = new Set((currentProducts || []).map(p => (p.sku || '').toUpperCase()));
    const existingIds = new Set((currentProducts || []).map(p => (p.id || '').toUpperCase()));
    while (existingSkus.has(candidateSKU.toUpperCase()) || existingIds.has(('TY-' + candidateSKU).toUpperCase())) {
      nextNum++;
      candidateSKU = `${prefix}-${String(nextNum).padStart(3, '0')}`;
    }

    return candidateSKU;
  }

  // Generador de IDs únicos basado en el máximo numérico existente (nunca length + 1, inmune a eliminaciones)
  function generateUniqueRecordId(prefix, records = [], padLen = 3) {
    const cleanPrefix = String(prefix || 'TY-PROD').replace(/-+$/, '');
    const regex = new RegExp(`^${cleanPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-(\\d+)$`, 'i');
    const existingIds = new Set();
    let maxNum = 0;

    (records || []).forEach(r => {
      const rid = String((r && r.id) || '').trim();
      if (!rid) return;
      existingIds.add(rid.toUpperCase());
      const m = rid.match(regex);
      if (m) {
        const n = parseInt(m[1], 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      }
    });

    let nextNum = maxNum + 1;
    let candidate = `${cleanPrefix}-${String(nextNum).padStart(padLen, '0')}`;
    while (existingIds.has(candidate.toUpperCase())) {
      nextNum++;
      candidate = `${cleanPrefix}-${String(nextNum).padStart(padLen, '0')}`;
    }
    return candidate;
  }



  // ============================================================================
  // SEGURIDAD & MULTI-USUARIO SERVER-SIDE (PBKDF2-SHA256 + TOKEN HMAC-SHA256)
  // Cero PINs default ni validación local en el navegador (v38.0 Security Hardened)
  // ============================================================================
  const ADMIN_USERS = {
    carlos: {
      id: 'carlos',
      name: '👑 Carlos Morillo (Dueño / Fundador)',
      role: 'Dirección General & Propietario'
    },
    iyasely: {
      id: 'iyasely',
      name: '👑 Iyasely Beltran (Dueña / Fundadora)',
      role: 'Dirección General & Propietaria'
    },
    moises: {
      id: 'moises',
      name: '👤 Moisés González (Soporte Técnico & Dev)',
      role: 'Administrador de Sistemas & Dev'
    }
  };
  // Compatibilidad con sesiones previas
  ADMIN_USERS.yaceli = ADMIN_USERS.iyasely;

  function normalizePinUserIdAdmin(uid) {
    const k = String(uid || 'carlos').toLowerCase().trim();
    if (k === 'yaceli') return 'iyasely';
    return (k === 'carlos' || k === 'iyasely' || k === 'moises') ? k : 'carlos';
  }

  function getAdminAuthToken() {
    try {
      return String(sessionStorage.getItem(AUTH_TOKEN_KEY) || '').trim();
    } catch (e) {
      return '';
    }
  }

  function hasValidAdminSession() {
    try {
      return sessionStorage.getItem(PIN_SESSION_KEY) === 'true' && getAdminAuthToken().length > 20;
    } catch (e) {
      return false;
    }
  }

  function setAdminAuthSession(token, userObj) {
    const uid = normalizePinUserIdAdmin(userObj && userObj.id);
    sessionStorage.setItem(AUTH_TOKEN_KEY, String(token || '').trim());
    sessionStorage.setItem(PIN_SESSION_KEY, 'true');
    sessionStorage.setItem('TY_ADMIN_ACTIVE_USER', uid);
    sessionStorage.setItem(USER_ROLE_KEY, String((userObj && userObj.role) || 'admin'));
  }

  function clearAdminAuthSession() {
    try {
      sessionStorage.removeItem(PIN_SESSION_KEY);
      sessionStorage.removeItem(AUTH_TOKEN_KEY);
      sessionStorage.removeItem(USER_ROLE_KEY);
      localStorage.removeItem('TY_ADMIN_EDIT_HANDOFF');
    } catch (e) {}
  }

  function syncGalleriesFallbackAdmin() {
    try {
      const map = {};
      (state.products || []).forEach(p => {
        if (p && p.id && Array.isArray(p.galeria) && p.galeria.length > 0) {
          map[p.id] = p.galeria.filter(Boolean);
        }
      });
      syncWithSheets('update_config', { key: 'PRODUCT_GALLERIES_JSON', value: JSON.stringify(map) }, true);
    } catch (e) {}
  }

  // ============================================================================
  // BIOMETRÍA LOCAL SEGURA (WebAuthn + AES-GCM SOBRE TOKEN FIRMADO HMAC-SHA256)
  // Cero PINs en texto plano ni en localStorage (100 % compatible 12 Controles)
  // ============================================================================
  let _biometricPlatformAvailable = null;

  function bytesToBase64(bytes) {
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let bin = '';
    for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
    return btoa(bin);
  }

  function base64ToBytes(b64) {
    const bin = atob(String(b64 || ''));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function readBiometricVault() {
    try {
      const raw = localStorage.getItem(BIOMETRIC_VAULT_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveBiometricVault(vault) {
    try {
      localStorage.setItem(BIOMETRIC_VAULT_KEY, JSON.stringify(vault || {}));
    } catch (e) {}
  }

  function getBiometricEntry(uid) {
    const k = normalizePinUserIdAdmin(uid);
    const vault = readBiometricVault();
    const entry = vault[k];
    if (entry && entry.credentialIdB64 && entry.encTokenB64 && entry.ivB64 && entry.kB64) {
      return entry;
    }
    return null;
  }

  function removeBiometricEntry(uid) {
    const k = normalizePinUserIdAdmin(uid);
    const vault = readBiometricVault();
    if (vault[k]) {
      delete vault[k];
      saveBiometricVault(vault);
    }
  }

  async function isBiometricPlatformSupported() {
    if (_biometricPlatformAvailable !== null) return _biometricPlatformAvailable;
    try {
      if (!window.isSecureContext) { _biometricPlatformAvailable = false; return false; }
      if (!window.PublicKeyCredential || !navigator.credentials) { _biometricPlatformAvailable = false; return false; }
      if (!window.crypto || !window.crypto.subtle) { _biometricPlatformAvailable = false; return false; }
      if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') {
        _biometricPlatformAvailable = false;
        return false;
      }
      _biometricPlatformAvailable = Boolean(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
      return _biometricPlatformAvailable;
    } catch (e) {
      _biometricPlatformAvailable = false;
      return false;
    }
  }

  async function encryptAuthTokenAesGcm(tokenStr) {
    const key = await window.crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(String(tokenStr || ''));
    const cipherBuf = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
    const rawKeyBuf = await window.crypto.subtle.exportKey('raw', key);
    return {
      encTokenB64: bytesToBase64(new Uint8Array(cipherBuf)),
      ivB64: bytesToBase64(iv),
      kB64: bytesToBase64(new Uint8Array(rawKeyBuf))
    };
  }

  async function decryptAuthTokenAesGcm(entry) {
    const rawKey = base64ToBytes(entry.kB64);
    const iv = base64ToBytes(entry.ivB64);
    const cipherBytes = base64ToBytes(entry.encTokenB64);
    const key = await window.crypto.subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, ['decrypt']);
    const plainBuf = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherBytes);
    return new TextDecoder().decode(plainBuf);
  }

  async function refreshBiometricTokenIfEnrolled(uid, freshToken) {
    const k = normalizePinUserIdAdmin(uid);
    const existing = getBiometricEntry(k);
    if (!existing || !freshToken || !window.crypto || !window.crypto.subtle) return;
    try {
      const enc = await encryptAuthTokenAesGcm(freshToken);
      const vault = readBiometricVault();
      vault[k] = Object.assign({}, existing, enc, { updatedAt: new Date().toISOString() });
      saveBiometricVault(vault);
    } catch (e) {}
  }

  function showLoginFeedback(message, type = 'error') {
    const box = document.getElementById('login-inline-feedback');
    if (!box) return;
    if (!message) {
      box.style.display = 'none';
      box.textContent = '';
      box.className = 'login-inline-feedback';
      return;
    }
    box.textContent = message;
    box.className = `login-inline-feedback is-${type}`;
    box.style.display = 'block';
  }

  function updateThemeToggleUI() {
    const isDark = document.body.classList.contains('theme-dark');
    const iconEl = document.getElementById('login-theme-icon');
    const lblEl = document.getElementById('login-theme-label');
    if (iconEl) iconEl.textContent = isDark ? '☀️' : '🌙';
    if (lblEl) lblEl.textContent = isDark ? 'Claro' : 'Oscuro';
  }

  function toggleAdminTheme() {
    const isDark = document.body.classList.toggle('theme-dark');
    document.documentElement.classList.toggle('theme-dark', isDark);
    try { localStorage.setItem('TY_THEME', isDark ? 'dark' : 'light'); } catch (e) {}
    updateThemeToggleUI();
  }

  async function syncLoginProfileUI(uid) {
    const cleanUid = normalizePinUserIdAdmin(uid || 'carlos');
    const selectEl = document.getElementById('select-admin-user');
    if (selectEl) selectEl.value = cleanUid;

    document.querySelectorAll('.login-profile-card[data-login-user]').forEach(card => {
      const isSelected = card.dataset.loginUser === cleanUid;
      card.classList.toggle('is-selected', isSelected);
      card.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    });

    const supported = await isBiometricPlatformSupported();
    const vault = readBiometricVault();

    document.querySelectorAll('.login-profile-bio-tag[data-bio-tag]').forEach(tag => {
      const u = tag.dataset.bioTag;
      const hasBio = supported && Boolean(vault[u] && vault[u].credentialIdB64 && vault[u].encTokenB64);
      tag.style.display = hasBio ? 'inline-flex' : 'none';
    });

    const bioBtn = document.getElementById('btn-login-biometric');
    if (bioBtn) {
      const hasForSelected = supported && Boolean(getBiometricEntry(cleanUid));
      bioBtn.style.display = hasForSelected ? 'flex' : 'none';
    }
  }

  async function refreshBiometricSecurityUI() {
    const activeUid = normalizePinUserIdAdmin(sessionStorage.getItem('TY_ADMIN_ACTIVE_USER') || 'carlos');
    const activeUser = ADMIN_USERS[activeUid] || ADMIN_USERS.carlos;
    const statusEl = document.getElementById('cfg-biometric-status');
    const enableBtn = document.getElementById('btn-enable-biometric');
    const disableBtn = document.getElementById('btn-disable-biometric');
    const banner = document.getElementById('biometric-enroll-banner');

    const supported = await isBiometricPlatformSupported();
    const entry = getBiometricEntry(activeUid);

    if (!supported) {
      if (statusEl) {
        statusEl.textContent = window.isSecureContext
          ? 'ℹ️ No disponible en este dispositivo/navegador'
          : '🔒 Requiere conexión segura HTTPS';
        statusEl.className = 'alert-perm-pill';
      }
      if (enableBtn) {
        enableBtn.disabled = true;
        enableBtn.style.opacity = '0.55';
        enableBtn.textContent = '👆 Biometría no disponible aquí';
      }
      if (disableBtn) disableBtn.style.display = 'none';
      if (banner) banner.style.display = 'none';
      return;
    }

    if (entry) {
      if (statusEl) {
        statusEl.textContent = `✅ Huella / Face ID activa (${activeUser.name.split('(')[0].trim()})`;
        statusEl.className = 'alert-perm-pill is-granted';
      }
      if (enableBtn) {
        enableBtn.disabled = false;
        enableBtn.style.opacity = '1';
        enableBtn.textContent = '🔄 Renovar Huella / Face ID';
      }
      if (disableBtn) disableBtn.style.display = 'inline-flex';
      if (banner) banner.style.display = 'none';
    } else {
      if (statusEl) {
        statusEl.textContent = '⏳ Disponible · Sin activar aún';
        statusEl.className = 'alert-perm-pill';
      }
      if (enableBtn) {
        enableBtn.disabled = false;
        enableBtn.style.opacity = '1';
        enableBtn.textContent = '👆 Activar Huella / Face ID para mi perfil';
      }
      if (disableBtn) disableBtn.style.display = 'none';
      if (banner) {
        const dismissed = localStorage.getItem(BIOMETRIC_DISMISS_PREFIX + activeUid) === '1';
        banner.style.display = (hasValidAdminSession() && !dismissed) ? 'flex' : 'none';
      }
    }
  }

  async function registerBiometricForActiveUser() {
    if (!hasValidAdminSession()) {
      showToast('Inicia sesión con tu PIN primero para activar la huella.', 'info');
      return false;
    }
    const supported = await isBiometricPlatformSupported();
    if (!supported) {
      showToast('Este dispositivo o navegador no soporta biometría WebAuthn (requiere HTTPS y sensor de huella/rostro/Windows Hello).', 'info');
      return false;
    }
    const activeUid = normalizePinUserIdAdmin(sessionStorage.getItem('TY_ADMIN_ACTIVE_USER') || 'carlos');
    const userObj = ADMIN_USERS[activeUid] || ADMIN_USERS.carlos;
    const token = getAdminAuthToken();
    if (!token) {
      showToast('No se encontró un token de sesión activo. Vuelve a iniciar sesión.', 'error');
      return false;
    }

    try {
      const challenge = window.crypto.getRandomValues(new Uint8Array(32));
      const userIdBytes = new TextEncoder().encode('ty-admin-' + activeUid);
      const rpId = (window.location.hostname && window.location.hostname !== '') ? window.location.hostname : 'localhost';
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'Tiendas Yolo Admin', id: rpId },
          user: { id: userIdBytes, name: activeUid, displayName: userObj.name },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 }
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
            residentKey: 'preferred'
          },
          timeout: 60000
        }
      });

      if (!cred || !cred.rawId) {
        showToast('No se completó el registro biométrico.', 'info');
        return false;
      }

      const enc = await encryptAuthTokenAesGcm(token);
      const vault = readBiometricVault();
      vault[activeUid] = {
        credentialIdB64: bytesToBase64(new Uint8Array(cred.rawId)),
        encTokenB64: enc.encTokenB64,
        ivB64: enc.ivB64,
        kB64: enc.kB64,
        userId: activeUid,
        userName: userObj.name,
        updatedAt: new Date().toISOString()
      };
      saveBiometricVault(vault);
      try { localStorage.removeItem(BIOMETRIC_DISMISS_PREFIX + activeUid); } catch (e) {}
      await refreshBiometricSecurityUI();
      await syncLoginProfileUI(activeUid);
      showToast(`👆 ¡Huella / Face ID activada en este dispositivo para ${userObj.name}!`, 'success');
      return true;
    } catch (err) {
      if (err && (err.name === 'NotAllowedError' || err.name === 'AbortError')) {
        showToast('Activación biométrica cancelada. Puedes intentarlo cuando quieras en Config & Nube.', 'info');
      } else {
        showToast(`⚠️ No se pudo activar la biometría: ${(err && err.message) || 'error del dispositivo'}`, 'error');
      }
      return false;
    }
  }

  async function handleBiometricLogin() {
    const userSelect = document.getElementById('select-admin-user');
    const selectedUserId = normalizePinUserIdAdmin(userSelect ? userSelect.value : 'carlos');
    const userObj = ADMIN_USERS[selectedUserId] || ADMIN_USERS.carlos;
    const entry = getBiometricEntry(selectedUserId);
    const bioBtn = document.getElementById('btn-login-biometric');

    if (!entry) {
      showLoginFeedback('Este perfil no tiene huella configurada en este dispositivo. Ingresa con tu PIN.', 'info');
      return;
    }

    const supported = await isBiometricPlatformSupported();
    if (!supported) {
      showLoginFeedback('La biometría no está disponible en este navegador.', 'info');
      return;
    }

    const prevText = bioBtn ? bioBtn.textContent : '';
    if (bioBtn) {
      bioBtn.disabled = true;
      bioBtn.textContent = '⏳ Verificando huella / rostro...';
    }
    showLoginFeedback('');

    try {
      const challenge = window.crypto.getRandomValues(new Uint8Array(32));
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [{
            id: base64ToBytes(entry.credentialIdB64),
            type: 'public-key',
            transports: ['internal']
          }],
          userVerification: 'required',
          timeout: 60000
        }
      });

      if (!assertion) {
        throw new Error('Cancelado');
      }

      const decryptedToken = await decryptAuthTokenAesGcm(entry);
      if (!decryptedToken || decryptedToken.length < 20) {
        throw new Error('TOKEN_CORRUPT');
      }

      if (bioBtn) bioBtn.textContent = '☁️ Validando sesión segura...';
      const verifyRes = await syncWithSheets('auth_verify', {}, true, decryptedToken);

      if (verifyRes && verifyRes.success && verifyRes.data && verifyRes.data.valid) {
        const serverUser = verifyRes.data.user || { id: selectedUserId, name: userObj.name, role: 'admin' };
        setAdminAuthSession(decryptedToken, serverUser);
        const profileNameEl = document.getElementById('admin-profile-name');
        if (profileNameEl) {
          profileNameEl.textContent = (ADMIN_USERS[serverUser.id] && ADMIN_USERS[serverUser.id].name) || serverUser.name || userObj.name;
        }
        document.getElementById('pin-lock-modal').style.display = 'none';
        showLoginFeedback('');
        showToast(`👆 ¡Bienvenido, ${userObj.name}!`, 'success');
        renderAllAdminModules();
        refreshBiometricSecurityUI();
        syncCatalogFromCloudAdmin(true).catch(() => {});
        return;
      }

      if (verifyRes && verifyRes.offline) {
        showLoginFeedback('📡 Sin conexión para validar tu sesión biométrica. Verifica tu internet e intenta de nuevo.', 'error');
        showToast('📡 Sin conexión con el servidor de autenticación.', 'error');
      } else {
        showLoginFeedback('Tu sesión biométrica venció; ingresa tu PIN una vez para renovarla.', 'info');
        showToast('Tu sesión biométrica venció; ingresa tu PIN una vez para renovarla.', 'info');
        const pinInput = document.getElementById('input-admin-pin');
        if (pinInput) pinInput.focus();
      }
    } catch (err) {
      if (err && (err.name === 'NotAllowedError' || err.name === 'AbortError')) {
        showLoginFeedback('Verificación biométrica cancelada. Puedes reintentar o usar tu PIN.', 'info');
      } else {
        showLoginFeedback('Tu sesión biométrica venció o no pudo validarse; ingresa tu PIN una vez para renovarla.', 'info');
      }
    } finally {
      if (bioBtn) {
        bioBtn.disabled = false;
        bioBtn.textContent = prevText || '👆 Ingresar con Huella / Face ID';
      }
    }
  }

  async function hardRefreshAdminApp() {
    try {
      if ('serviceWorker' in navigator && typeof navigator.serviceWorker.getRegistrations === 'function') {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r => r.unregister().catch(() => {})));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(
          keys.filter(k => k.startsWith('tiendas-yolo-admin-cache-')).map(k => caches.delete(k).catch(() => {}))
        );
      }
    } catch (e) {}
    window.location.reload();
  }

  function checkAuthentication() {
    const isAuth = hasValidAdminSession();
    const pinModal = document.getElementById('pin-lock-modal');
    if (!pinModal) return;

    const activeUserId = normalizePinUserIdAdmin(sessionStorage.getItem('TY_ADMIN_ACTIVE_USER') || 'carlos');
    const profileNameEl = document.getElementById('admin-profile-name');
    if (profileNameEl && ADMIN_USERS[activeUserId]) {
      profileNameEl.textContent = ADMIN_USERS[activeUserId].name;
    }

    const verBadge = document.getElementById('login-version-badge');
    if (verBadge) verBadge.textContent = ADMIN_APP_VERSION;
    const footVer = document.getElementById('login-footer-version');
    if (footVer) footVer.textContent = `Versión ${ADMIN_APP_VERSION} Oficial`;

    if (isAuth) {
      pinModal.style.display = 'none';
      refreshBiometricSecurityUI();
    } else {
      pinModal.style.display = 'flex';
      showLoginFeedback('');
      syncLoginProfileUI(activeUserId);
      const input = document.getElementById('input-admin-pin');
      if (input) {
        input.value = '';
        input.type = 'password';
        const eyeIcon = document.getElementById('login-pin-eye-icon');
        const eyeText = document.getElementById('login-pin-eye-text');
        if (eyeIcon) eyeIcon.textContent = '👁️';
        if (eyeText) eyeText.textContent = 'Ver';
        setTimeout(() => { try { input.focus(); } catch (e) {} }, 60);
      }
    }
  }

  async function handleUnlock() {
    const userSelect = document.getElementById('select-admin-user');
    const selectedUserId = normalizePinUserIdAdmin(userSelect ? userSelect.value : 'carlos');
    const userObj = ADMIN_USERS[selectedUserId] || ADMIN_USERS.carlos;

    const input = document.getElementById('input-admin-pin');
    const unlockBtn = document.getElementById('btn-unlock-pin');
    const enteredPin = input ? input.value.trim() : '';
    if (!enteredPin) {
      showLoginFeedback('Ingresa tu PIN personal para continuar.', 'error');
      showToast('Ingresa tu PIN personal.', 'error');
      if (input) input.focus();
      return;
    }

    showLoginFeedback('');
    if (unlockBtn) {
      unlockBtn.disabled = true;
      unlockBtn.textContent = '⏳ Verificando credenciales...';
    }

    const res = await syncWithSheets('auth_login', {
      userId: selectedUserId,
      pin: enteredPin
    }, true);

    if (unlockBtn) {
      unlockBtn.disabled = false;
      unlockBtn.textContent = '🔓 Ingresar al Sistema';
    }

    if (res && res.success && res.data && res.data.authToken) {
      const serverUser = res.data.user || { id: selectedUserId, name: userObj.name, role: 'admin' };
      setAdminAuthSession(res.data.authToken, serverUser);
      await refreshBiometricTokenIfEnrolled(serverUser.id || selectedUserId, res.data.authToken);
      const profileNameEl = document.getElementById('admin-profile-name');
      if (profileNameEl) profileNameEl.textContent = (ADMIN_USERS[serverUser.id] && ADMIN_USERS[serverUser.id].name) || serverUser.name || userObj.name;
      document.getElementById('pin-lock-modal').style.display = 'none';
      if (input) input.value = '';
      showLoginFeedback('');
      showToast(`¡Bienvenido, ${userObj.name}!`, "success");
      renderAllAdminModules();
      refreshBiometricSecurityUI();
      syncCatalogFromCloudAdmin(true).catch(() => {});
      return;
    }

    let errMsg = '';
    if (res && (res.code === 'RATE_LIMITED' || res.status === 429)) {
      errMsg = `🛡️ ${res.error || 'Demasiados intentos fallidos. Espera unos minutos antes de reintentar.'}`;
    } else if (res && res.offline) {
      errMsg = '📡 Sin conexión con el servidor de autenticación. Verifica tu internet e intenta de nuevo.';
    } else {
      errMsg = `❌ ${(res && res.error) || `PIN incorrecto para ${userObj.name}.`}`;
    }
    showLoginFeedback(errMsg, 'error');
    showToast(errMsg, "error");
    if (input) {
      input.value = '';
      input.focus();
    }
  }

  let _lastAuthExpiredToastAt = 0;
  function handleLockSession(showSessionNotice = false) {
    state.inventoryQuickStockUnlocked = false;
    updateInventoryLockUI();
    clearAdminAuthSession();
    checkAuthentication();
    if (showSessionNotice) {
      const now = Date.now();
      if (now - _lastAuthExpiredToastAt > 4000) {
        _lastAuthExpiredToastAt = now;
        showToast('🔒 Tu sesión requiere verificación. Ingresa tu PIN para continuar.', 'info');
      }
    }
  }

  // ============================================================================
  // CARGA, SEED DATA Y PERSISTENCIA DE DATOS
  // ============================================================================
  function loadState() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        state.products = Array.isArray(parsed.products) ? parsed.products : [];
        state.orders = (Array.isArray(parsed.orders) ? parsed.orders : [])
          .map(o => {
            try { return normalizeSheetOrder(o); } catch (_) { return null; }
          })
          .filter(Boolean);
        state.quotes = Array.isArray(parsed.quotes) ? parsed.quotes : [];
        state.finances = (Array.isArray(parsed.finances) ? parsed.finances : [])
          .map(f => {
            try { return normalizeSheetFinance(f); } catch (_) { return null; }
          })
          .filter(Boolean);
        state.clients = Array.isArray(parsed.clients) ? parsed.clients : [];
        state.config = (parsed.config && typeof parsed.config === 'object') ? parsed.config : {};
      }
    } catch (e) {
      console.error("Error al cargar datos en admin:", e);
    }

    // Configuración por defecto permanente (sin PINs hardcoded en cliente)
    if (!state.config.sheetsApiUrl || state.config.sheetsApiUrl.trim() === '') {
      state.config.sheetsApiUrl = DEFAULT_SHEETS_URL;
    }
    delete state.config.adminPin;
    delete state.config.userPinHashes;
    if (!state.config.rateBCV) {
      state.config.rateBCV = 939.56;
    }
    if (!state.config.rateBCVEuro) {
      state.config.rateBCVEuro = 1013.59;
    }
    if (!state.config.rateBinance) {
      state.config.rateBinance = 1061.26;
    }
    if (!(Number(state.config.tasaFijaTienda) > 0)) {
      state.config.tasaFijaTienda = DEFAULT_STORE_RATE;
    }
    state.config.pricingMode = 'manual';
    state.config.priceRoundingMode = 'exact';
    if (!state.config.bcvSyncMode) {
      state.config.bcvSyncMode = 'bcv_direct';
    }

    // Seed de Clientes / CRM si está vacío para dar valor inmediato (solo primera vez)
    const clientsSeeded = localStorage.getItem('TY_CLIENTS_SEEDED');
    if (!state.clients || (!clientsSeeded && state.clients.length === 0)) {
      state.clients = [
        {
          id: "CLI-001",
          nombre: "Andrea Gómez",
          telefono: "0414-6123456",
          salonNegocio: "Glow Nails Studio",
          zonaMaracaibo: "Bella Vista, Av. 4",
          nivelFidelidad: "⭐ Cliente Frecuente",
          totalPedidos: 18,
          totalCompradoUSD: 420.00,
          instagram: "@glownails.mcbo"
        },
        {
          id: "CLI-002",
          nombre: "Valentina Morales",
          telefono: "0424-7890123",
          salonNegocio: "Valentina Morales Nail Academy",
          zonaMaracaibo: "Calle 72 / 5 de Julio",
          nivelFidelidad: "⭐ Cliente Frecuente",
          totalPedidos: 24,
          totalCompradoUSD: 680.00,
          instagram: "@valentinamoralesacademy"
        },
        {
          id: "CLI-003",
          nombre: "Dayana Barboza",
          telefono: "0412-3456789",
          salonNegocio: "Dayana Nails & Spa",
          zonaMaracaibo: "Delicias Norte",
          nivelFidelidad: "⭐ Cliente Frecuente",
          totalPedidos: 12,
          totalCompradoUSD: 295.00,
          instagram: "@dayananails.spa"
        },
        {
          id: "CLI-004",
          nombre: "Karla Rincón",
          telefono: "0416-5551234",
          salonNegocio: "Karla Acrílicas Studio",
          zonaMaracaibo: "San Francisco",
          nivelFidelidad: "⭐ Cliente Frecuente",
          totalPedidos: 8,
          totalCompradoUSD: 185.00,
          instagram: "@karla.acrilicas"
        },
        {
          id: "CLI-005",
          nombre: "Sofía Martínez",
          telefono: "0414-2223344",
          salonNegocio: "Nails & Lashes By Sofi",
          zonaMaracaibo: "La Lago",
          nivelFidelidad: "⭐ Cliente Yolo",
          totalPedidos: 2,
          totalCompradoUSD: 65.00,
          instagram: "@nailsbysofi.ve"
        }
      ];
      localStorage.setItem('TY_CLIENTS_SEEDED', 'true');
      saveState();
    }

    try {
      reconcileDeliveredOrdersFinances(false);
    } catch (err) {
      console.error('Error al conciliar finanzas al iniciar:', err);
    }
    updateCloudIndicator();
  }

  function saveState() {
    try {
      const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      existing.products = state.products;
      existing.orders = state.orders;
      existing.quotes = state.quotes;
      existing.finances = state.finances;
      existing.clients = state.clients;
      existing.config = state.config;
      existing.savedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
    } catch (e) {
      console.warn("No se pudo guardar en admin:", e);
    }
  }
  const saveData = saveState;

  function updateCloudIndicator() {
    const pill = document.getElementById('topbar-cloud-pill');
    const text = document.getElementById('topbar-cloud-text');
    if (!pill || !text) return;

    if (state.config.sheetsApiUrl && state.config.sheetsApiUrl.trim() !== '') {
      pill.className = 'cloud-admin-pill online';
      text.textContent = 'Sheets Conectado';
    } else {
      pill.className = 'cloud-admin-pill';
      text.textContent = 'Almacenamiento Local';
    }
  }

  function normalizeSheetProduct(r) {
    if (!r) return null;
    if (r.id && r.nombre !== undefined) {
      if (!Array.isArray(r.galeria) && r.Galeria_JSON) {
        try {
          const pg = JSON.parse(String(r.Galeria_JSON));
          if (Array.isArray(pg) && pg.length > 0) r.galeria = pg.filter(Boolean);
        } catch (e) {}
      }
      return r;
    }
    let colores = [];
    if (r.Colores_JSON) {
      try {
        const parsed = JSON.parse(String(r.Colores_JSON));
        if (Array.isArray(parsed)) colores = parsed;
      } catch (e) {}
    }
    let galeria = [];
    if (r.Galeria_JSON) {
      try {
        const parsedG = JSON.parse(String(r.Galeria_JSON));
        if (Array.isArray(parsedG)) galeria = parsedG.map(u => String(u || '').trim()).filter(Boolean);
      } catch (e) {}
    } else if (Array.isArray(r.galeria)) {
      galeria = r.galeria.map(u => String(u || '').trim()).filter(Boolean);
    }
    let img = String(r.Imagen_URL || r.imagenURL || 'logo-yolo.png').trim();
    if (img === 'assets/logo-yolo.jpeg' || img === 'logo-yolo.jpeg') img = 'logo-yolo.png';
    const obj = {
      id: String(r.ID_Producto || r.id || ('TY-PROD-' + Date.now())).trim(),
      sku: String(r.SKU || r.sku || '').trim(),
      nombre: String(r.Nombre || r.nombre || '').trim(),
      categoria: String(r.Categoria || r.categoria || 'Otros').trim(),
      descripcion: String(r.Descripcion || r.descripcion || '').trim(),
      precioUSD: Number(r.Precio_Venta_USD !== undefined ? r.Precio_Venta_USD : (r.precioUSD || 0)),
      costoUSD: Number(r.Costo_USD !== undefined ? r.Costo_USD : (r.costoUSD || 0)),
      stockActual: Number(r.Stock_Actual !== undefined ? r.Stock_Actual : (r.stockActual || 0)),
      stockMinimo: Number(r.Stock_Minimo !== undefined ? r.Stock_Minimo : (r.stockMinimo || 5)),
      unidad: String(r.Unidad || r.unidad || 'Unidad').trim(),
      destacado: String(r.Destacado || r.destacado || 'NO').trim(),
      activo: String(r.Activo || r.activo || 'SI').trim(),
      imagenURL: img
    };
    const rawOffer = Number(
      r.Precio_Oferta_USD !== undefined ? r.Precio_Oferta_USD :
      (r.Precio_Promo_USD !== undefined ? r.Precio_Promo_USD :
      (r.precioOfertaUSD !== undefined ? r.precioOfertaUSD :
      (r.precioOferta !== undefined ? r.precioOferta : (r.precioPromo || 0))))
    );
    if (!isNaN(rawOffer) && rawOffer > 0) obj.precioOfertaUSD = rawOffer;
    if (colores.length > 0) obj.colores = colores;
    if (galeria.length > 0) obj.galeria = galeria;
    return obj;
  }

  function compressImageAdmin(file, callback) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (evt) {
      const img = new Image();
      img.onload = function () {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 900;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > MAX_DIM) { height = Math.round(height * (MAX_DIM / width)); width = MAX_DIM; }
        } else {
          if (height > MAX_DIM) { width = Math.round(width * (MAX_DIM / height)); height = MAX_DIM; }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        callback(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
  }

  function parseItemsSummaryFromSheet(itemsText) {
    if (Array.isArray(itemsText)) return itemsText;
    const raw = String(itemsText || '').trim();
    if (!raw) return [];
    return raw.split(/\s*;\s*/).map(chunk => {
      const m = chunk.match(/^(\d+)\s*x\s+(.+?)(?:\s*\(\$(\d+(?:\.\d+)?)\))?$/i);
      if (m) {
        const qty = Number(m[1]) || 1;
        const nombre = m[2].trim();
        const precio = m[3] ? Number(m[3]) : 0;
        const prodMatch = (state.products || []).find(p => p.nombre && nombre.toLowerCase().includes(p.nombre.toLowerCase()));
        const costo = prodMatch ? Number(prodMatch.costoUSD || 0) : 0;
        return {
          id: prodMatch ? prodMatch.id : null,
          nombre,
          qty,
          quantity: qty,
          precio,
          precioUSD: precio,
          costo,
          total: precio * qty
        };
      }
      return { id: null, nombre: chunk, qty: 1, quantity: 1, precio: 0, precioUSD: 0, costo: 0, total: 0 };
    }).filter(i => i.nombre);
  }

  function normalizeSheetOrder(r) {
    if (!r) return null;
    if (r.id && r.cliente !== undefined && Array.isArray(r.items)) {
      const localVoucher = sanitizeVoucherUrlAdmin(r.comprobanteURL || r.voucherImg || r.Comprobante_URL || '');
      return Object.assign({}, r, {
        cliente: cleanSheetText(r.cliente || 'Cliente') || 'Cliente',
        telefono: cleanSheetText(r.telefono || r.clientPhone || ''),
        salon: cleanSheetText(r.salon || ''),
        direccion: cleanSheetText(r.direccion || ''),
        referenciaPago: cleanSheetText(r.referenciaPago || ''),
        voucherImg: localVoucher || null,
        comprobanteURL: /^https:\/\//i.test(localVoucher) ? localVoucher : ''
      });
    }
    const id = String(r.ID_Pedido || r.id || '').trim();
    if (!id) return null;
    const modalidad = String(r.Modalidad_Entrega || r.tipoEntrega || r.modalidadEntrega || '').trim();
    const notas = String(r.Notas || r.notas || '').trim();
    const isDirect = id.startsWith('VTA-') || id.startsWith('TY-POS-') ||
      modalidad.toLowerCase().includes('venta directa') ||
      modalidad.toLowerCase().includes('mostrador') ||
      notas.toLowerCase().includes('venta directa');

    let canal = r.canalVenta || '';
    if (!canal && isDirect) {
      const mCanal = (modalidad + ' ' + notas).match(/Canal:\s*([^|\]]+)/i);
      if (mCanal) canal = mCanal[1].trim();
      else if (modalidad.toLowerCase().includes('whatsapp')) canal = 'WhatsApp';
      else if (modalidad.toLowerCase().includes('tel')) canal = 'Teléfono';
      else if (modalidad.toLowerCase().includes('instagram')) canal = 'Instagram';
      else canal = 'Presencial';
    } else if (!canal) {
      canal = 'Tienda Web';
    }

    const items = Array.isArray(r.items)
      ? r.items
      : parseItemsSummaryFromSheet(
          (typeof r.items === 'string' && r.items.trim())
            ? r.items
            : (r.Items_Detalle || r.itemsResumen || '')
        );
    const deliveryUSD = Number(r.Delivery_USD !== undefined ? r.Delivery_USD : (r.costoDeliveryUSD !== undefined ? r.costoDeliveryUSD : (r.deliveryUSD || 0)));
    const descuentoUSD = Number(r.Descuento_USD !== undefined ? r.Descuento_USD : (r.descuentoUSD || 0));
    const totalUSD = Number(r.Total_USD !== undefined ? r.Total_USD : (r.totalUSD || 0));
    const subtotalUSD = Number(r.Subtotal_USD !== undefined ? r.Subtotal_USD : (r.subtotalUSD !== undefined ? r.subtotalUSD : Math.max(0, totalUSD - deliveryUSD + descuentoUSD)));
    const totalBs = Number(r.Total_Bs !== undefined ? r.Total_Bs : (r.totalBs || (totalUSD * getActiveStoreRate())));
    const fechaRaw = r.Fecha || r.fecha || '';
    const fechaIso = parseLocalDate(fechaRaw) ? getLocalDateISO(parseLocalDate(fechaRaw)) : getLocalDateISO();
    const costoTotalUSD = items.reduce((s, it) => s + (Number(it.costo || 0) * Number(it.qty || it.quantity || 1)), 0);
    const rawTel = r.Telefono !== undefined ? r.Telefono : (r.telefono || '');
    const phoneErr = isSheetFormulaError(rawTel);
    const cleanTel = cleanSheetText(rawTel);
    const distKm = Number(r.Distancia_Km || r.deliveryKm || r.deliveryDistanceKm || 0) || null;
    const merchNetUSD = Math.max(0, subtotalUSD - descuentoUSD);
    const voucherUrl = sanitizeVoucherUrlAdmin(r.Comprobante_URL || r.comprobanteURL || r.voucherImg || '');

    return {
      id,
      fecha: fechaIso,
      cliente: cleanSheetText(r.Cliente || r.cliente || 'Cliente') || 'Cliente',
      telefono: cleanTel,
      telefonoError: phoneErr,
      salon: cleanSheetText(r.Salon_Negocio || r.Salon || r.salon || ''),
      tipoEntrega: cleanSheetText(modalidad) || (deliveryUSD > 0 ? 'Delivery en Maracaibo' : (isDirect ? `Pickup / Retiro (${canal})` : 'Delivery')),
      modalidadEntrega: cleanSheetText(modalidad) || (deliveryUSD > 0 ? 'Delivery en Maracaibo' : 'Pickup / Retiro'),
      direccion: cleanSheetText(r.Direccion || r.direccion || ''),
      deliveryCoords: cleanSheetText(r.Coordenadas_GPS || r.deliveryCoords || ''),
      deliveryKm: distKm,
      deliveryDistanceKm: distKm,
      metodoPago: normalizePaymentAccount(r.Metodo_Pago || r.metodoPago || 'Pago Móvil'),
      referenciaPago: cleanSheetText(r.Referencia_Pago || r.referenciaPago || ''),
      subtotalUSD,
      descuentoUSD,
      costoDeliveryUSD: deliveryUSD,
      deliveryUSD,
      totalUSD,
      totalBs,
      costoTotalUSD,
      gananciaEstUSD: merchNetUSD - costoTotalUSD,
      estado: String(r.Estado || r.estado || 'Confirmado').trim(),
      notas: cleanSheetText(notas),
      voucherImg: voucherUrl || null,
      comprobanteURL: /^https:\/\//i.test(voucherUrl) ? voucherUrl : '',
      origen: isDirect ? 'directa' : 'web',
      canalVenta: canal,
      items
    };
  }

  function normalizeSheetFinance(r) {
    if (!r) return null;
    if (r.id && r.cuentaMetodo !== undefined && r.montoUSD !== undefined) {
      const normAcct = normalizePaymentAccount(r.cuentaMetodo || r.cuenta);
      r.cuentaMetodo = normAcct;
      r.cuenta = normAcct;
      return r;
    }
    const id = String(r.ID_Movimiento || r.id || '').trim();
    if (!id) return null;
    const fechaRaw = r.Fecha || r.fecha || '';
    const fechaIso = parseLocalDate(fechaRaw) ? getLocalDateISO(parseLocalDate(fechaRaw)) : getLocalDateISO();
    const acct = normalizePaymentAccount(r.Cuenta || r.cuentaMetodo || r.cuenta || 'Pago Móvil');
    const montoUSD = Number(r.Monto_USD !== undefined ? r.Monto_USD : (r.montoUSD || 0));
    const rate = Number(r.Tasa_BCV || r.tasaBCV || getActiveStoreRate());
    const montoBs = Number(r.Monto_Bs !== undefined ? r.Monto_Bs : (r.montoBs || (montoUSD * rate)));
    const clienteNom = cleanSheetText(r.Cliente || r.clienteNombre || r.cliente || '');
    const desc = cleanSheetText(r.Descripcion || r.descripcion || '');
    const mSale = desc.match(/#([A-Z0-9-]+)/i);
    return {
      id,
      fecha: fechaIso,
      tipo: String(r.Tipo || r.tipo || 'Ingreso').trim(),
      categoria: String(r.Categoria || r.categoria || 'Venta Insumos').trim(),
      descripcion: desc,
      cuentaMetodo: acct,
      cuenta: acct,
      montoUSD,
      montoBs,
      tasaBCV: rate,
      saleId: r.saleId || (mSale ? mSale[1] : null),
      idReferencia: cleanSheetText(r.Referencia || r.idReferencia || r.referencia || ''),
      referencia: cleanSheetText(r.Referencia || r.idReferencia || r.referencia || ''),
      clienteNombre: clienteNom || null,
      cliente: clienteNom || ''
    };
  }

  function normalizeSheetClient(r) {
    if (!r) return null;
    if (r.id && r.nombre !== undefined && r.salonNegocio !== undefined) {
      if (isSheetFormulaError(r.telefono)) { r.telefono = ''; r.telefonoError = true; }
      r.telefono = cleanSheetText(r.telefono || '');
      r.nombre = cleanSheetText(r.nombre || 'Cliente') || 'Cliente';
      r.instagram = cleanSheetText(r.instagram || '');
      r.salonNegocio = cleanSheetText(r.salonNegocio || '');
      r.nivelFidelidad = formatClientLevelLabel(r.nivelFidelidad || '⭐ Cliente Yolo', r.totalPedidos || r.Total_Pedidos || 0);
      return r;
    }
    const nombre = cleanSheetText(r.Nombre || r.nombre || '');
    const rawTel = r.Telefono !== undefined ? r.Telefono : (r.telefono || '');
    const telefonoError = isSheetFormulaError(rawTel);
    const telefono = cleanSheetText(rawTel);
    if (!nombre && !telefono) return null;
    const totalPedidos = Number(r.Total_Pedidos || r.totalPedidos || 1);
    return {
      id: String(r.ID_Cliente || r.id || ('CLI-' + Date.now())).trim(),
      nombre: nombre || 'Cliente',
      telefono,
      telefonoError,
      instagram: cleanSheetText(r.Instagram || r.instagram || ''),
      salonNegocio: cleanSheetText(r.Salon_Negocio || r.salonNegocio || ''),
      zonaMaracaibo: cleanSheetText(r.Zona_Maracaibo || r.zonaMaracaibo || 'Maracaibo') || 'Maracaibo',
      totalPedidos,
      totalCompradoUSD: Number(r.Total_Comprado_USD || r.totalCompradoUSD || 0),
      nivelFidelidad: formatClientLevelLabel(r.Nivel_Fidelidad || r.nivelFidelidad || '⭐ Cliente Yolo', totalPedidos),
      notas: cleanSheetText(r.Notas || r.notas || '')
    };
  }

  function mergeRecordsById(localArr, cloudArr, keyFn = (x) => x.id) {
    const map = new Map();
    (localArr || []).forEach(item => {
      const k = keyFn(item);
      if (k) map.set(k, item);
    });
    (cloudArr || []).forEach(item => {
      const k = keyFn(item);
      if (!k) return;
      const existing = map.get(k);
      if (existing) {
        // Priorizar URL de comprobante en la nube (https://) sobre base64 local
        const cloudVoucher = sanitizeVoucherUrlAdmin(item.comprobanteURL || item.voucherImg || '');
        const localVoucher = sanitizeVoucherUrlAdmin(existing.comprobanteURL || existing.voucherImg || '');
        const preferredVoucher =
          (/^https:\/\//i.test(cloudVoucher) ? cloudVoucher : '') ||
          (/^https:\/\//i.test(localVoucher) ? localVoucher : '') ||
          cloudVoucher ||
          localVoucher ||
          null;
        const preferredComprobanteUrl = /^https:\/\//i.test(preferredVoucher || '') ? preferredVoucher : '';

        // Preservar campos locales enriquecidos (items con IDs/costos, deliveryKm)
        map.set(k, Object.assign({}, item, {
          items: (Array.isArray(existing.items) && existing.items.length > 0 && existing.items.some(i => i.id)) ? existing.items : item.items,
          voucherImg: preferredVoucher,
          comprobanteURL: preferredComprobanteUrl,
          costoTotalUSD: existing.costoTotalUSD !== undefined ? existing.costoTotalUSD : item.costoTotalUSD,
          gananciaEstUSD: existing.gananciaEstUSD !== undefined ? existing.gananciaEstUSD : item.gananciaEstUSD,
          origen: existing.origen || item.origen,
          canalVenta: existing.canalVenta || item.canalVenta,
          hora: existing.hora || item.hora,
          deliveryKm: item.deliveryKm || existing.deliveryKm || null,
          deliveryDistanceKm: item.deliveryDistanceKm || existing.deliveryDistanceKm || null,
          deliveryCoords: item.deliveryCoords || existing.deliveryCoords || '',
          costoDeliveryUSD: (item.costoDeliveryUSD > 0) ? item.costoDeliveryUSD : (existing.costoDeliveryUSD || existing.deliveryUSD || 0),
          deliveryUSD: (item.deliveryUSD > 0) ? item.deliveryUSD : (existing.deliveryUSD || existing.costoDeliveryUSD || 0)
        }));
      } else {
        map.set(k, item);
      }
    });
    return Array.from(map.values()).sort((a, b) => {
      const da = parseLocalDate(a.fecha)?.getTime() || 0;
      const db = parseLocalDate(b.fecha)?.getTime() || 0;
      if (db !== da) return db - da;
      return String(b.id || '').localeCompare(String(a.id || ''));
    });
  }

  // ============================================================================
  // MOTOR DE ALERTAS EN TIEMPO REAL DE NUEVOS PEDIDOS (v38.2)
  // ============================================================================
  let adminAudioCtx = null;
  let lastOrderPollAt = 0;
  let orderPollIntervalId = null;

  function unlockAdminAudioContext() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!adminAudioCtx) adminAudioCtx = new AudioCtx();
      if (adminAudioCtx.state === 'suspended') {
        adminAudioCtx.resume().catch(() => {});
      }
      return adminAudioCtx;
    } catch (e) {
      return null;
    }
  }

  function isAlertSoundEnabled() {
    try {
      const val = localStorage.getItem(ALERT_SOUND_KEY);
      return val === null ? true : val !== 'false';
    } catch (e) {
      return true;
    }
  }

  function setAlertSoundEnabled(enabled) {
    try {
      localStorage.setItem(ALERT_SOUND_KEY, enabled ? 'true' : 'false');
    } catch (e) {}
    updateAlertControlsUI();
  }

  function playNewOrderChime() {
    if (!isAlertSoundEnabled()) return false;
    try {
      const ctx = unlockAdminAudioContext();
      if (!ctx) return false;
      const now = ctx.currentTime + 0.02;
      const notes = [1046.5, 1318.51, 1567.98]; // C6 -> E6 -> G6 (timbre armónico caja)
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.11);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.11 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + 0.36);
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  function getSeenOrdersState() {
    try {
      const raw = localStorage.getItem(SEEN_ORDERS_KEY);
      if (raw === null) return { initialized: false, ids: new Set() };
      const parsed = JSON.parse(raw);
      return {
        initialized: true,
        ids: new Set(Array.isArray(parsed) ? parsed.map(String) : [])
      };
    } catch (e) {
      return { initialized: false, ids: new Set() };
    }
  }

  function saveSeenOrdersSet(idSet) {
    try {
      const arr = Array.from(idSet).slice(-600);
      localStorage.setItem(SEEN_ORDERS_KEY, JSON.stringify(arr));
    } catch (e) {}
  }

  function markOrderAsSeenAdmin(orderId) {
    const idStr = String(orderId || '').trim();
    if (!idStr) return;
    const seen = getSeenOrdersState();
    seen.ids.add(idStr);
    saveSeenOrdersSet(seen.ids);
  }

  function updateAdminAppBadge() {
    try {
      const pendingCount = (state.orders || []).filter(o => isOrderPending(o)).length;
      if (typeof navigator !== 'undefined') {
        if (pendingCount > 0 && typeof navigator.setAppBadge === 'function') {
          navigator.setAppBadge(pendingCount).catch(() => {});
        } else if (pendingCount === 0 && typeof navigator.clearAppBadge === 'function') {
          navigator.clearAppBadge().catch(() => {});
        }
      }
    } catch (e) {}
  }

  function renderAlertHelpBox(mode) {
    const box = document.getElementById('cfg-alert-help-box');
    if (!box) return;
    if (mode === 'denied') {
      box.innerHTML = '🔒 <strong>Tu navegador en este equipo bloqueó las notificaciones para este sitio.</strong> Para activarlas: haz clic en el ícono de <strong>candado / ajustes</strong> a la izquierda de la barra de dirección → <strong>Notificaciones</strong> → <strong>Permitir</strong> → recarga la página. Mientras tanto, las alertas en pantalla y el sonido siguen funcionando.';
      box.className = 'alert-help-box is-warn';
      box.style.display = 'block';
    } else if (mode === 'insecure') {
      box.innerHTML = 'ℹ️ Las notificaciones nativas del sistema operativo requieren abrir la app mediante <strong>HTTPS</strong>. Las alertas en pantalla y el sonido siguen activos.';
      box.className = 'alert-help-box is-info';
      box.style.display = 'block';
    } else if (mode === 'unsupported') {
      box.innerHTML = 'ℹ️ Este navegador no soporta notificaciones nativas del sistema operativo; seguirás recibiendo el <strong>banner visual en pantalla</strong> y el <strong>sonido</strong> al llegar pedidos.';
      box.className = 'alert-help-box is-info';
      box.style.display = 'block';
    } else {
      box.style.display = 'none';
      box.textContent = '';
    }
  }

  function updateAlertControlsUI() {
    const soundOn = isAlertSoundEnabled();
    const bellBtn = document.getElementById('btn-topbar-order-alerts');
    const bellIcon = document.getElementById('topbar-alert-bell-icon');
    const soundToggle = document.getElementById('cfg-alert-sound-toggle');
    const permBadge = document.getElementById('cfg-alert-perm-status');
    const enableBtn = document.getElementById('btn-enable-order-notifications');

    if (bellIcon) bellIcon.textContent = soundOn ? '🔔' : '🔕';
    if (bellBtn) {
      bellBtn.classList.toggle('is-muted', !soundOn);
      bellBtn.title = soundOn
        ? '🔔 Alertas de nuevos pedidos activas (Toca para configurar o probar)'
        : '🔕 Sonido de alertas silenciado (Toca para activar o configurar)';
    }
    if (soundToggle) soundToggle.checked = soundOn;

    if (permBadge) {
      if (typeof Notification === 'undefined') {
        permBadge.textContent = 'ℹ️ Banner + Sonido (Nativas no soportadas)';
        permBadge.className = 'alert-perm-pill';
        if (enableBtn) enableBtn.textContent = '🔔 Activar Notificaciones en este Dispositivo';
        renderAlertHelpBox('unsupported');
      } else if (!window.isSecureContext) {
        permBadge.textContent = 'ℹ️ Requiere HTTPS (Banner + Sonido activos)';
        permBadge.className = 'alert-perm-pill';
        if (enableBtn) enableBtn.textContent = '🔔 Activar Notificaciones en este Dispositivo';
        renderAlertHelpBox('insecure');
      } else if (Notification.permission === 'granted') {
        permBadge.textContent = '✅ Activas en este dispositivo';
        permBadge.className = 'alert-perm-pill is-granted';
        if (enableBtn) enableBtn.textContent = '✅ Notificaciones Activadas';
        renderAlertHelpBox('');
      } else if (Notification.permission === 'denied') {
        permBadge.textContent = '🚫 Bloqueadas en este navegador';
        permBadge.className = 'alert-perm-pill is-denied';
        if (enableBtn) enableBtn.textContent = '🔒 Ver cómo desbloquear en este equipo';
        renderAlertHelpBox('denied');
      } else {
        permBadge.textContent = '⏳ Pendiente de activar';
        permBadge.className = 'alert-perm-pill';
        if (enableBtn) enableBtn.textContent = '🔔 Activar Notificaciones en este Dispositivo';
        renderAlertHelpBox('');
      }
    }
  }

  function showNewOrderBanner(newOrders, isTest = false) {
    const banner = document.getElementById('admin-new-order-banner');
    const titleEl = document.getElementById('new-order-banner-title');
    const metaEl = document.getElementById('new-order-banner-meta');
    if (!banner || !Array.isArray(newOrders) || newOrders.length === 0) return;

    const latest = newOrders[0];
    const storeRate = getActiveStoreRate();
    const totalUsd = Number(latest.totalUSD || 0);
    const totalBs = Number(latest.totalBs) > 0 ? Number(latest.totalBs) : (totalUsd * storeRate);
    const clientName = cleanSheetText(latest.cliente || latest.clientName || 'Cliente') || 'Cliente';

    if (titleEl) {
      if (isTest) {
        titleEl.textContent = '🧪 Alerta de prueba — ¡Nuevo pedido recibido!';
      } else if (newOrders.length === 1) {
        titleEl.textContent = '🛍️ ¡Nuevo pedido recibido!';
      } else {
        titleEl.textContent = `🛍️ ¡${newOrders.length} nuevos pedidos recibidos!`;
      }
    }
    if (metaEl) {
      const extraCount = newOrders.length > 1 ? ` (+${newOrders.length - 1} más)` : '';
      metaEl.textContent = `#${latest.id} · ${clientName} · ${formatBsVE(totalBs)} (Ref. $${totalUsd.toFixed(2)})${extraCount}`;
    }
    banner.style.display = 'block';
  }

  function sendNativeNewOrderNotification(newOrders, isTest = false) {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
    if (!Array.isArray(newOrders) || newOrders.length === 0) return false;
    const latest = newOrders[0];
    const storeRate = getActiveStoreRate();
    const totalUsd = Number(latest.totalUSD || 0);
    const totalBs = Number(latest.totalBs) > 0 ? Number(latest.totalBs) : (totalUsd * storeRate);
    const clientName = cleanSheetText(latest.cliente || latest.clientName || 'Cliente') || 'Cliente';

    const title = isTest
      ? '🧪 Prueba Tiendas Yolo® — Nuevo Pedido'
      : (newOrders.length > 1
        ? `🛍️ ¡${newOrders.length} nuevos pedidos en Tiendas Yolo®!`
        : '🛍️ ¡Nuevo pedido en Tiendas Yolo®!');
    const body = `#${latest.id} · ${clientName} · ${formatBsVE(totalBs)} (Ref. $${totalUsd.toFixed(2)})`;
    const notifOpts = {
      body,
      icon: './icon-192.png',
      badge: './favicon.png',
      tag: isTest ? 'ty-new-order-test' : ('ty-new-order-' + latest.id),
      renotify: true,
      vibrate: [180, 80, 220],
      data: { url: './index.html#pedidos', orderId: latest.id }
    };

    const fireDirectDesktopNotification = () => {
      try {
        const n = new Notification(title, notifOpts);
        n.onclick = () => {
          try { window.focus(); } catch (e) {}
          navigateToPendingOrdersFromAlert();
          try { n.close(); } catch (e) {}
        };
        return true;
      } catch (e) {
        return false;
      }
    };

    // En PC/Escritorio disparar directamente new Notification() al instante (evita bloqueos si SW no está activo)
    const isDesktop = !/Android|iPhone|iPad|iPod|Mobile/i.test((navigator && navigator.userAgent) || '');
    if (isDesktop && fireDirectDesktopNotification()) {
      return true;
    }

    // En móvil o fallback: intentar Service Worker con timeout de 800 ms -> respaldo directo new Notification()
    try {
      if ('serviceWorker' in navigator && typeof navigator.serviceWorker.getRegistration === 'function') {
        let settled = false;
        const fallbackTimer = setTimeout(() => {
          if (settled) return;
          settled = true;
          fireDirectDesktopNotification();
        }, 800);

        navigator.serviceWorker.getRegistration().then(reg => {
          if (settled) return;
          if (reg && typeof reg.showNotification === 'function') {
            settled = true;
            clearTimeout(fallbackTimer);
            return reg.showNotification(title, notifOpts).catch(() => {
              fireDirectDesktopNotification();
            });
          }
          clearTimeout(fallbackTimer);
          settled = true;
          fireDirectDesktopNotification();
        }).catch(() => {
          clearTimeout(fallbackTimer);
          if (!settled) {
            settled = true;
            fireDirectDesktopNotification();
          }
        });
        return true;
      }
      return fireDirectDesktopNotification();
    } catch (e) {
      return fireDirectDesktopNotification();
    }
  }

  function triggerNewOrderAlert(newOrders, opts = {}) {
    if (!Array.isArray(newOrders) || newOrders.length === 0) return;
    const isTest = Boolean(opts.isTest);
    showNewOrderBanner(newOrders, isTest);
    playNewOrderChime();
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([180, 80, 220]);
      }
    } catch (e) {}
    sendNativeNewOrderNotification(newOrders, isTest);
    updateAdminAppBadge();
  }

  function processOrdersForAlerts(orders, allowAlert = true) {
    const list = Array.isArray(orders) ? orders : [];
    const seen = getSeenOrdersState();

    // Primera carga tras actualizar a v38.2: sembrar silenciosamente históricos sin falsas alarmas
    if (!seen.initialized) {
      list.forEach(o => { if (o && o.id) seen.ids.add(String(o.id)); });
      saveSeenOrdersSet(seen.ids);
      updateAdminAppBadge();
      return [];
    }

    const newlyArrived = [];
    list.forEach(o => {
      if (!o || !o.id) return;
      const oid = String(o.id);
      if (!seen.ids.has(oid)) {
        seen.ids.add(oid);
        // Priorizar pedidos web / pendientes de verificación (nunca ventas directas ya cerradas)
        if (o.origen !== 'directa' || isOrderPending(o)) {
          newlyArrived.push(o);
        }
      }
    });

    if (newlyArrived.length > 0) {
      saveSeenOrdersSet(seen.ids);
      if (allowAlert) {
        triggerNewOrderAlert(newlyArrived, { isTest: false });
      }
    }
    updateAdminAppBadge();
    return newlyArrived;
  }

  function navigateToPendingOrdersFromAlert() {
    const banner = document.getElementById('admin-new-order-banner');
    if (banner) banner.style.display = 'none';
    const ordersTab = document.querySelector('[data-tab="admin-orders"]');
    if (ordersTab) ordersTab.click();
    setTimeout(() => {
      const pendPill = document.querySelector('[data-order-filter="Pendiente"]');
      if (pendPill) pendPill.click();
      else renderAdminOrders('Pendiente');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 60);
  }

  function startAdminOrderPolling() {
    const triggerSilentOrderCheck = (forceNow = false) => {
      if (!hasValidAdminSession()) return;
      if (document.visibilityState !== 'visible') return;
      if (state.isSyncing) return;
      const now = Date.now();
      if (!forceNow && (now - lastOrderPollAt < 10000)) return;
      lastOrderPollAt = now;
      syncCatalogFromCloudAdmin(true, { fromPoll: true }).catch(() => {});
    };

    if (orderPollIntervalId) clearInterval(orderPollIntervalId);
    orderPollIntervalId = setInterval(() => {
      triggerSilentOrderCheck(false);
    }, 30000);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        triggerSilentOrderCheck(false);
      }
    });
    window.addEventListener('focus', () => {
      triggerSilentOrderCheck(false);
    });

    // Desbloquear Web Audio en la primera interacción del usuario
    const unlockOnce = () => {
      unlockAdminAudioContext();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });

    // Escuchar clics desde notificaciones del Service Worker
    if ('serviceWorker' in navigator && navigator.serviceWorker.addEventListener) {
      navigator.serviceWorker.addEventListener('message', (evt) => {
        if (evt && evt.data && evt.data.type === 'OPEN_PENDING_ORDERS') {
          navigateToPendingOrdersFromAlert();
        }
      });
    }
  }

  function isUserEditingSettingsTab() {
    const settingsContainer = document.getElementById('subtab-admin-settings') || document.getElementById('tab-config');
    const isSettingsVisible = state.adminTab === 'admin-settings' ||
      Boolean(settingsContainer && settingsContainer.style.display !== 'none' && settingsContainer.offsetParent !== null);
    const activeEl = document.activeElement;
    const isFocusedInSettings = Boolean(
      activeEl &&
      settingsContainer &&
      settingsContainer.contains(activeEl) &&
      /^(INPUT|SELECT|TEXTAREA)$/.test(activeEl.tagName)
    );
    return isSettingsVisible || isFocusedInSettings;
  }

  async function syncCatalogFromCloudAdmin(silent = true, opts = {}) {
    if (!hasValidAdminSession()) {
      return false;
    }
    const fetchStartedAt = Date.now();
    const fetchStartConfigSeq = state.configSaveSeq || 0;
    lastOrderPollAt = fetchStartedAt;
    const res = await syncWithSheets('get_all_data');
    if (res && res.success && res.data && Number(res.data.storageVersion || 0) >= 2) {
      if (Array.isArray(res.data.inventario) && res.data.inventario.length > 0) {
        state.products = res.data.inventario.map(normalizeSheetProduct).filter(Boolean);
      }
      if (Array.isArray(res.data.pedidos) && res.data.pedidos.length > 0) {
        const cloudOrders = res.data.pedidos.map(normalizeSheetOrder).filter(Boolean);
        state.orders = mergeRecordsById(state.orders, cloudOrders, o => o.id);
      }
      if (Array.isArray(res.data.finanzas) && res.data.finanzas.length > 0) {
        const cloudFin = res.data.finanzas.map(normalizeSheetFinance).filter(Boolean);
        state.finances = mergeRecordsById(state.finances, cloudFin, f => f.id);
      }
      if (Array.isArray(res.data.clientes) && res.data.clientes.length > 0) {
        const cloudClients = res.data.clientes.map(normalizeSheetClient).filter(Boolean);
        state.clients = mergeRecordsById(state.clients, cloudClients, c => (c.telefono || c.id || c.nombre).replace(/\D/g, '') || c.id);
      }
      // Race condition guard (v38.4): si el usuario guardó una configuración mientras este fetch estaba en vuelo,
      // NO sobrescribir state.config ni localStorage con datos viejos.
      const configSaveHappenedDuringFetch =
        fetchStartedAt < (state.lastConfigSaveTs || 0) ||
        fetchStartConfigSeq !== (state.configSaveSeq || 0);
      if (res.data.config && typeof res.data.config === 'object' && !configSaveHappenedDuringFetch) {
        const cc = res.data.config;
        const prevBcvSyncMode = state.config.bcvSyncMode || 'bcv_direct';
        if (cc.tasaFijaTienda !== undefined && cc.tasaFijaTienda !== '') {
          const parsedFixed = Number(cc.tasaFijaTienda) || 0;
          if (parsedFixed > 0) state.config.tasaFijaTienda = parsedFixed;
        }
        state.config.pricingMode = 'manual';
        state.config.priceRoundingMode = 'exact';
        if (cc.bcvSyncMode) state.config.bcvSyncMode = String(cc.bcvSyncMode);
        if ((state.config.bcvSyncMode || 'bcv_direct') !== prevBcvSyncMode) {
          setTimeout(() => fetchLiveBcvRateAdmin(false), 50);
        }
        if (cc.ABOUT_SPACE_PHOTO_URL !== undefined) state.config.aboutSpacePhotoUrl = String(cc.ABOUT_SPACE_PHOTO_URL || '').trim();
        if (cc.ABOUT_SPACE_PHOTO_CAPTION !== undefined) state.config.aboutSpacePhotoCaption = String(cc.ABOUT_SPACE_PHOTO_CAPTION || '').trim();
        if (cc.ORDER_ALERT_EMAILS !== undefined) state.config.orderAlertEmails = String(cc.ORDER_ALERT_EMAILS || '').trim();
        if (cc.TOP_ANNOUNCEMENT !== undefined && String(cc.TOP_ANNOUNCEMENT || '').trim()) {
          const cleanAnn = cleanSheetText(cc.TOP_ANNOUNCEMENT).trim();
          state.config.topAnnouncement = cleanAnn;
          try {
            const prevB = JSON.parse(localStorage.getItem('ty_banner_settings') || '{}');
            prevB.topAnnouncement = cleanAnn;
            localStorage.setItem('ty_banner_settings', JSON.stringify(prevB));
          } catch (e) {}
        }
        if (cc.PAYMENT_SETTINGS_JSON !== undefined && cc.PAYMENT_SETTINGS_JSON !== null && String(cc.PAYMENT_SETTINGS_JSON).trim() !== '') {
          try {
            const parsedPm = typeof cc.PAYMENT_SETTINGS_JSON === 'object'
              ? cc.PAYMENT_SETTINGS_JSON
              : JSON.parse(String(cc.PAYMENT_SETTINGS_JSON));
            if (parsedPm && typeof parsedPm === 'object' && !Array.isArray(parsedPm)) {
              state.config.paymentSettings = parsedPm;
              localStorage.setItem('ty_payment_settings', JSON.stringify(parsedPm));
            }
          } catch (e) {}
        }
        if (Number(cc.rateBCVEuro) > 0 && !state.config.rateBCVEuro) state.config.rateBCVEuro = Number(cc.rateBCVEuro);
        if (Number(cc.rateBinance) > 0 && !state.config.rateBinance) state.config.rateBinance = Number(cc.rateBinance);
        if (cc.whatsappNumber) state.config.whatsappNumber = String(cc.whatsappNumber);
        if (res.data.pinStatus && typeof res.data.pinStatus === 'object') {
          state.config.pinStatus = res.data.pinStatus;
        }
        delete state.config.adminPin;
        delete state.config.userPinHashes;
        if (cc.CUSTOM_CATEGORIES_JSON) {
          try {
            const parsedCats = JSON.parse(String(cc.CUSTOM_CATEGORIES_JSON));
            if (Array.isArray(parsedCats)) {
              state.config.customCategories = parsedCats.map(sanitizeCategoryNameAdmin).filter(Boolean);
              populateAdminCategorySelect();
            }
          } catch (e) {}
        }
        if (cc.PRODUCT_GALLERIES_JSON) {
          try {
            const galMap = JSON.parse(String(cc.PRODUCT_GALLERIES_JSON));
            if (galMap && typeof galMap === 'object') {
              state.products.forEach(p => {
                if ((!Array.isArray(p.galeria) || p.galeria.length === 0) && Array.isArray(galMap[p.id]) && galMap[p.id].length > 0) {
                  p.galeria = galMap[p.id].filter(Boolean);
                }
              });
            }
          } catch (e) {}
        }
      }
      reconcileDeliveredOrdersFinances(false);
      saveState();
      const skipSettingsInputs = Boolean(configSaveHappenedDuringFetch || (silent && isUserEditingSettingsTab()));
      renderAllAdminModules({ skipSettingsInputs });
      processOrdersForAlerts(state.orders, true);
      if (!silent) showToast('☁️ Inventario, ventas, caja y clientes sincronizados desde la nube.', 'success');
      return true;
    }
    return false;
  }

  // ============================================================================
  // SINCRONIZACIÓN PERMANENTE CON GOOGLE SHEETS
  // ============================================================================
  async function syncWithSheets(action, payload = null, silent = false, overrideAuthToken = '') {
    const apiUrl = state.config.sheetsApiUrl || DEFAULT_SHEETS_URL;
    if (!apiUrl || !apiUrl.startsWith('http')) {
      return { success: false, offline: true, message: "URL de Google Apps Script no configurada." };
    }

    state.isSyncing = true;
    if (!silent && action !== 'get_all_data') {
      showToast("Sincronizando con Google Sheets...", "info");
    }

    try {
      const reqBody = {
        action: action,
        data: payload || {}
      };
      if (action !== 'auth_login') {
        const token = overrideAuthToken || getAdminAuthToken();
        if (token) reqBody.authToken = token;
      }
      const requestOptions = {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(reqBody)
      };

      const res = await fetch(apiUrl, requestOptions);
      const json = await res.json();
      state.isSyncing = false;

      if (json && json.success) {
        if (!silent && action !== 'get_all_data' && action !== 'upload_photo' && action !== 'auth_login' && action !== 'auth_verify') {
          showToast("¡Sincronizado con la nube exitosamente!", "success");
        }
        return { success: true, data: json.data };
      }

      if (json && (json.code === 'AUTH_REQUIRED' || json.status === 401) && action !== 'auth_login' && action !== 'auth_verify') {
        handleLockSession(true);
        return { success: false, code: 'AUTH_REQUIRED', status: 401, error: json.error || 'Sesión expirada.' };
      }
      if (json && (json.code === 'RATE_LIMITED' || json.status === 429)) {
        return {
          success: false,
          code: 'RATE_LIMITED',
          status: 429,
          retryAfterSec: json.retryAfterSec,
          error: json.error || 'Demasiados intentos fallidos.'
        };
      }
      if (json && (json.code === 'FORBIDDEN' || json.status === 403)) {
        if (!silent) showToast('🚫 ' + (json.error || 'Sin permisos para esta operación.'), 'error');
        return { success: false, code: 'FORBIDDEN', status: 403, error: json.error || 'Sin permisos.' };
      }

      if (!silent && action !== 'get_all_data' && action !== 'auth_login') {
        showToast("Respuesta de Sheets: " + ((json && json.error) || "Operación procesada"), "info");
      }
      return {
        success: false,
        code: (json && json.code) || 'ERROR',
        status: (json && json.status) || 400,
        error: (json && json.error) || 'Error desconocido'
      };
    } catch (err) {
      state.isSyncing = false;
      console.warn("Sync Sheets (fallback offline):", err);
      return { success: false, offline: true, error: String(err && err.message || err) };
    }
  }

  // ============================================================================
  // RENDERIZADO DE TODOS LOS MÓDULOS
  // ============================================================================
  function renderAllAdminModules(opts = {}) {
    renderRatesReferenceUI();
    renderAdminDashboard();
    renderSalesModule();
    renderAdminOrders();
    renderAdminQuotes();
    renderFinancesTable();
    renderInventoryTable();
    renderClientsGrid();
    populateAdminCategorySelect();
    if (!(opts && opts.skipSettingsInputs)) {
      loadSettingsInputs();
    }
  }

  function isSaleVoided(o) {
    const st = String(o && o.estado || '').toLowerCase();
    return st === 'cancelado' || st === 'anulada' || st === 'anulado' || !!o.anulada;
  }

  function isOrderPending(o) {
    const st = String(o && o.estado || '').toLowerCase().trim();
    return st === 'pendiente' || st.startsWith('pendiente ');
  }

  function isSaleEffective(o) {
    if (!o || isSaleVoided(o)) return false;
    return !isOrderPending(o);
  }

  function isFinanceLinkedToOrder(f, orderId) {
    if (!f || !orderId) return false;
    const idStr = String(orderId).trim();
    if (!idStr) return false;
    return (
      String(f.saleId || '').trim() === idStr ||
      String(f.idReferencia || '').trim() === idStr ||
      String(f.referencia || '').trim() === idStr ||
      String(f.descripcion || '').includes(`#${idStr}`)
    );
  }

  /**
   * Sincroniza (crea, actualiza o elimina) el movimiento de Ingreso en `state.finances`
   * vinculado a un pedido/venta, garantizando que Dashboard, Balance de Cajas (Efectivo $,
   * Pago Móvil, Binance, Zelle), Finanzas y Reporte Z cuadren exactos al céntimo.
   */
  function syncOrderFinanceEntry(order, syncToCloud = false) {
    if (!order || !order.id) return { changed: false };
    state.finances = Array.isArray(state.finances) ? state.finances : [];
    const matching = state.finances.filter(f => isFinanceLinkedToOrder(f, order.id));
    const effective = isSaleEffective(order);

    if (!effective) {
      if (matching.length === 0) return { changed: false };
      state.finances = state.finances.filter(f => !isFinanceLinkedToOrder(f, order.id));
      if (syncToCloud && state.config.sheetsApiUrl) {
        syncWithSheets('delete_finance_movement', {
          id: matching[0].id || '',
          saleId: order.id
        }, true).catch(() => {});
      }
      return { changed: true, removed: true };
    }

    const rate = getActiveStoreRate();
    const payAccount = normalizePaymentAccount(order.metodoPago || order.paymentMethod || 'Pago Móvil');
    const totalUSD = Number(order.totalUSD || 0);
    const totalBs = Number(order.totalBs) > 0 ? Number(order.totalBs) : (totalUSD * rate);
    const delUsd = getOrderDeliveryUSD(order);
    const fechaIso = parseLocalDate(order.fecha || order.date)
      ? getLocalDateISO(parseLocalDate(order.fecha || order.date))
      : getLocalDateISO();
    const canal = order.canalVenta || (order.origen === 'directa' ? 'WhatsApp' : 'Tienda Web');
    const prefix = order.origen === 'directa' ? 'Venta Directa' : 'Pedido Web';
    const itemsShort = getSafeOrderItems(order)
      .map(i => `${i.qty || i.quantity || 1}x ${i.nombre}${i.tono ? ' (' + i.tono + ')' : ''}`)
      .join(', ') || 'Insumos Tiendas Yolo';
    const delSuffix = delUsd > 0 ? ` + Delivery ($${delUsd.toFixed(2)})` : '';
    const desc = `${prefix} #${order.id} (${canal}): ${itemsShort}${delSuffix}`;
    const refVal = String(order.referenciaPago || order.referencia || order.paymentRef || order.id).trim();
    const clientName = String(order.cliente || order.clientName || 'Clienta').trim();

    const existing = matching[0] || null;
    // Eliminar posibles duplicados previos para el mismo pedido
    if (matching.length > 1) {
      const keepId = existing.id;
      state.finances = state.finances.filter(f => !isFinanceLinkedToOrder(f, order.id) || f.id === keepId);
    }

    const finEntry = {
      id: existing ? existing.id : generateUniqueRecordId('TY-FIN', state.finances, 4),
      fecha: fechaIso,
      tipo: 'Ingreso',
      categoria: 'Venta Insumos',
      descripcion: desc,
      cuentaMetodo: payAccount,
      cuenta: payAccount,
      montoUSD: totalUSD,
      montoBs: totalBs,
      tasaBCV: rate,
      deliveryUSD: delUsd,
      idReferencia: refVal,
      referencia: refVal,
      saleId: order.id,
      clienteId: existing ? (existing.clienteId || null) : null,
      clienteNombre: clientName,
      cliente: clientName,
      clienteTelefono: order.telefono || '',
      notas: order.notas || `Cobro automático de #${order.id}`
    };

    let changed = false;
    if (existing) {
      const same =
        existing.fecha === finEntry.fecha &&
        existing.cuentaMetodo === finEntry.cuentaMetodo &&
        Math.abs(Number(existing.montoUSD || 0) - finEntry.montoUSD) < 0.005 &&
        existing.descripcion === finEntry.descripcion &&
        existing.referencia === finEntry.referencia &&
        existing.saleId === finEntry.saleId;
      Object.assign(existing, finEntry);
      changed = !same;
    } else {
      state.finances.unshift(finEntry);
      changed = true;
    }

    if (syncToCloud && state.config.sheetsApiUrl) {
      syncWithSheets('upsert_finance_movement', finEntry, true).then(res => {
        if (res && !res.success && String(res.error || '').includes('desconocida')) {
          // Retrocompatibilidad con Code.gs v2.4
          syncWithSheets('save_finance_movement', finEntry, true).catch(() => {});
        }
      }).catch(() => {});
    }
    return { changed, finEntry };
  }

  /**
   * Conciliación automática no destructiva: corrige cuentas mal clasificadas
   * (ej. "Pago en Efectivo" -> "Efectivo $") y asegura que todo pedido confirmado/entregado
   * tenga su ingreso exacto en `state.finances` sin duplicar nada.
   */
  function reconcileDeliveredOrdersFinances(syncToCloud = false) {
    let anyChanged = false;
    (state.finances || []).forEach(f => {
      if (!f) return;
      const cleanAcc = normalizePaymentAccount(f.cuentaMetodo || f.cuenta);
      if (f.cuentaMetodo !== cleanAcc || f.cuenta !== cleanAcc) {
        f.cuentaMetodo = cleanAcc;
        f.cuenta = cleanAcc;
        anyChanged = true;
      }
      if (!f.saleId && f.descripcion) {
        const m = String(f.descripcion).match(/#([A-Z0-9-]+)/i);
        if (m) f.saleId = m[1];
      }
    });
    (state.orders || []).forEach(o => {
      if (!o || !o.id) return;
      if (isSheetFormulaError(o.telefono)) {
        o.telefono = '';
        o.telefonoError = true;
        anyChanged = true;
      }
      const cleanPay = normalizePaymentAccount(o.metodoPago || o.paymentMethod);
      if (o.metodoPago !== cleanPay) {
        o.metodoPago = cleanPay;
        anyChanged = true;
      }
      const r = syncOrderFinanceEntry(o, syncToCloud);
      if (r && r.changed) anyChanged = true;
    });
    return anyChanged;
  }

  function computeSaleMerchandiseUSD(sale) {
    if (!sale) return 0;
    const delUsd = getOrderDeliveryUSD(sale);
    const descUsd = Number(sale.descuentoUSD || 0);
    if (sale.subtotalUSD !== undefined && sale.subtotalUSD !== null && Number(sale.subtotalUSD) > 0) {
      return Math.max(0, Number(sale.subtotalUSD) - descUsd);
    }
    return Math.max(0, Number(sale.totalUSD || 0) - delUsd);
  }

  function computeSaleCostUSD(sale) {
    if (typeof sale.costoTotalUSD === 'number' && !isNaN(sale.costoTotalUSD) && sale.costoTotalUSD > 0) {
      return sale.costoTotalUSD;
    }
    return getSafeOrderItems(sale).reduce((sum, it) => {
      const qty = Number(it.qty || it.quantity || 1);
      let unitCost = Number(it.costo || it.costoUSD || 0);
      if (!unitCost && it.id) {
        const prod = (state.products || []).find(p => p.id === it.id);
        if (prod) unitCost = Number(prod.costoUSD || 0);
      }
      return sum + (unitCost * qty);
    }, 0);
  }

  // DASHBOARD GENERAL
  function renderAdminDashboard() {
    const rate = getActiveStoreRate();

    const effectiveSales = (state.orders || []).filter(isSaleEffective);
    const salesFromOrdersUSD = effectiveSales.reduce((sum, o) => sum + Number(o.totalUSD || 0), 0);

    // Sumar ingresos manuales independientes en Libro Diario (no vinculados a ningún pedido/venta)
    const allOrderIds = new Set((state.orders || []).map(o => o.id).filter(Boolean));
    const standaloneIncomeUSD = (state.finances || [])
      .filter(f => {
        if (f.tipo !== 'Ingreso') return false;
        for (const oid of allOrderIds) {
          if (isFinanceLinkedToOrder(f, oid)) return false;
        }
        return true;
      })
      .reduce((sum, f) => sum + Number(f.montoUSD || 0), 0);

    const totalSalesUSD = salesFromOrdersUSD + standaloneIncomeUSD;
    const totalSalesBs = totalSalesUSD * rate;
    const totalDeliveriesUSD = effectiveSales.reduce((sum, o) => sum + getOrderDeliveryUSD(o), 0);

    const salesCogsUSD = effectiveSales.reduce((sum, o) => sum + computeSaleCostUSD(o), 0);
    const manualCostsUSD = (state.finances || [])
      .filter(f => f.tipo === 'Costo')
      .reduce((sum, f) => sum + Number(f.montoUSD || 0), 0);
    const totalCosts = Math.max(salesCogsUSD, manualCostsUSD);

    const totalExpenses = (state.finances || [])
      .filter(f => f.tipo === 'Gasto' || f.tipo === 'Fiscal')
      .reduce((sum, f) => sum + Number(f.montoUSD || 0), 0);

    // Ganancia neta de mercancía (sin inflar con deliveries cobrados para el flete)
    const netProfitUSD = (totalSalesUSD - totalDeliveriesUSD) - (totalCosts + totalExpenses);
    const profitMargin = (totalSalesUSD - totalDeliveriesUSD) > 0
      ? ((netProfitUSD / (totalSalesUSD - totalDeliveriesUSD)) * 100).toFixed(1)
      : 0;

    const activeOrders = (state.orders || []).filter(o => !isSaleVoided(o) && o.estado !== 'Entregado').length;
    const deliveredOrders = effectiveSales.length;
    const lowStockCount = getCriticalStockProducts().length;

    // Actualizar KPIs del Dashboard
    const salesUsdEl = document.getElementById('kpi-total-sales-usd');
    if (salesUsdEl) salesUsdEl.textContent = `$${totalSalesUSD.toFixed(2)}`;
    const salesBsEl = document.getElementById('kpi-total-sales-bs');
    if (salesBsEl) salesBsEl.textContent = formatBsVE(totalSalesBs);
    const profitUsdEl = document.getElementById('kpi-net-profit-usd');
    if (profitUsdEl) profitUsdEl.textContent = `$${netProfitUSD.toFixed(2)}`;
    const marginEl = document.getElementById('kpi-profit-margin');
    if (marginEl) marginEl.textContent = `Margen neto: ${profitMargin}%`;

    const activeCountEl = document.getElementById('kpi-active-orders-count');
    if (activeCountEl) activeCountEl.textContent = activeOrders;
    const deliveredCountEl = document.getElementById('kpi-orders-delivered-count');
    if (deliveredCountEl) deliveredCountEl.textContent = `${deliveredOrders} ventas efectivas`;
    const lowStockEl = document.getElementById('kpi-low-stock-count');
    if (lowStockEl) lowStockEl.textContent = lowStockCount;

    // Stock Crítico desplegable + Valoración del Inventario Existente (v38.1)
    renderDashboardInventoryInsights();

    // Balances de Cajas y Cuentas
    renderAccountsBalance();

    // Pedidos Recientes
    renderRecentOrders();

    // Barra visual de finanzas
    renderFinanceBars(totalSalesUSD, totalCosts, totalExpenses);
  }

  // ============================================================================
  // INSIGHTS DE INVENTARIO (v38.1): VALORACIÓN EXISTENTE + STOCK CRÍTICO INTERACTIVO
  // ============================================================================
  function getProductStockMin(prod) {
    const min = Number(prod && prod.stockMinimo);
    return (!isNaN(min) && min > 0) ? min : 5;
  }

  function getProductStockQty(prod) {
    const qty = Number(prod && prod.stockActual);
    return (!isNaN(qty) && qty > 0) ? qty : 0;
  }

  function isProductCriticalStock(prod) {
    if (!prod) return false;
    return getProductStockQty(prod) <= getProductStockMin(prod);
  }

  function getProductEffectiveSalePriceUSD(prod) {
    if (!prod) return { unitPriceUSD: 0, basePriceUSD: 0, isOffer: false };
    const basePrice = Math.max(0, Number(prod.precioUSD || 0) || 0);
    const rawOffer = Number(
      prod.precioOfertaUSD !== undefined ? prod.precioOfertaUSD :
      (prod.precioOferta !== undefined ? prod.precioOferta :
      (prod.precioPromoUSD !== undefined ? prod.precioPromoUSD :
      (prod.precioPromo !== undefined ? prod.precioPromo :
      (prod.Precio_Oferta_USD !== undefined ? prod.Precio_Oferta_USD :
      (prod.Precio_Promo_USD !== undefined ? prod.Precio_Promo_USD : 0)))))
    ) || 0;
    const isOffer = rawOffer > 0 && (basePrice <= 0 || rawOffer < basePrice);
    const unitPriceUSD = isOffer ? rawOffer : basePrice;
    return { unitPriceUSD, basePriceUSD: basePrice, isOffer };
  }

  function getCriticalStockProducts(productsList = state.products) {
    const list = Array.isArray(productsList) ? productsList : [];
    return list
      .filter(isProductCriticalStock)
      .sort((a, b) => {
        const sa = getProductStockQty(a);
        const sb = getProductStockQty(b);
        // Agotados (0) primero, luego menor stock ascendente
        if (sa !== sb) return sa - sb;
        // Desempate: mayor stock mínimo primero (más urgente), luego orden alfabético
        const ma = getProductStockMin(a);
        const mb = getProductStockMin(b);
        if (ma !== mb) return mb - ma;
        return String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es');
      });
  }

  function computeInventoryValuation(productsList = state.products, storeRate = getActiveStoreRate()) {
    const list = Array.isArray(productsList) ? productsList : [];
    const safeRate = Number(storeRate || 0) > 0 ? Number(storeRate) : getActiveStoreRate();
    let inStockProductsCount = 0;
    let outOfStockProductsCount = 0;
    let totalUnits = 0;
    let investedUSD = 0;
    let capitalizedUSD = 0;
    let missingCostCount = 0;
    let missingCostUnits = 0;
    let offerProductsCount = 0;
    const catMap = new Map();

    list.forEach(p => {
      if (!p) return;
      const stock = getProductStockQty(p);
      if (stock <= 0) {
        outOfStockProductsCount += 1;
        return;
      }

      const costUnit = Math.max(0, Number(p.costoUSD || 0) || 0);
      const effSale = getProductEffectiveSalePriceUSD(p);
      const lineInvested = stock * costUnit;
      const lineCapitalized = stock * effSale.unitPriceUSD;

      inStockProductsCount += 1;
      totalUnits += stock;
      investedUSD += lineInvested;
      capitalizedUSD += lineCapitalized;

      if (costUnit <= 0) {
        missingCostCount += 1;
        missingCostUnits += stock;
      }
      if (effSale.isOffer) {
        offerProductsCount += 1;
      }

      const catName = String(p.categoria || 'Otros').trim() || 'Otros';
      if (!catMap.has(catName)) {
        catMap.set(catName, {
          categoria: catName,
          units: 0,
          productsCount: 0,
          investedUSD: 0,
          capitalizedUSD: 0,
          missingCostCount: 0
        });
      }
      const bucket = catMap.get(catName);
      bucket.units += stock;
      bucket.productsCount += 1;
      bucket.investedUSD += lineInvested;
      bucket.capitalizedUSD += lineCapitalized;
      if (costUnit <= 0) bucket.missingCostCount += 1;
    });

    investedUSD = Math.round(investedUSD * 100) / 100;
    capitalizedUSD = Math.round(capitalizedUSD * 100) / 100;
    const projectedProfitUSD = Math.round((capitalizedUSD - investedUSD) * 100) / 100;
    const projectedMarginPct = capitalizedUSD > 0 ? ((projectedProfitUSD / capitalizedUSD) * 100) : 0;

    const categories = Array.from(catMap.values())
      .map(c => {
        const inv = Math.round(c.investedUSD * 100) / 100;
        const cap = Math.round(c.capitalizedUSD * 100) / 100;
        const prof = Math.round((cap - inv) * 100) / 100;
        const marginPct = cap > 0 ? ((prof / cap) * 100) : 0;
        const sharePct = capitalizedUSD > 0 ? ((cap / capitalizedUSD) * 100) : 0;
        return {
          categoria: c.categoria,
          units: c.units,
          productsCount: c.productsCount,
          investedUSD: inv,
          investedBs: Math.round(inv * safeRate * 100) / 100,
          capitalizedUSD: cap,
          capitalizedBs: Math.round(cap * safeRate * 100) / 100,
          profitUSD: prof,
          marginPct,
          sharePct,
          missingCostCount: c.missingCostCount
        };
      })
      .sort((a, b) => {
        if (b.capitalizedUSD !== a.capitalizedUSD) return b.capitalizedUSD - a.capitalizedUSD;
        return b.units - a.units;
      });

    return {
      storeRate: safeRate,
      totalProducts: list.length,
      inStockProductsCount,
      outOfStockProductsCount,
      totalUnits,
      investedUSD,
      investedBs: Math.round(investedUSD * safeRate * 100) / 100,
      capitalizedUSD,
      capitalizedBs: Math.round(capitalizedUSD * safeRate * 100) / 100,
      projectedProfitUSD,
      projectedProfitBs: Math.round(projectedProfitUSD * safeRate * 100) / 100,
      projectedMarginPct,
      missingCostCount,
      missingCostUnits,
      offerProductsCount,
      categories
    };
  }

  function renderInventoryValuationPanel() {
    const panel = document.getElementById('dashboard-inventory-valuation-panel');
    if (!panel) return;

    const val = computeInventoryValuation(state.products, getActiveStoreRate());

    const sumEl = document.getElementById('inv-val-stock-summary');
    if (sumEl) {
      const unitsLbl = val.totalUnits === 1 ? 'ud' : 'uds';
      const artLbl = val.inStockProductsCount === 1 ? 'artículo con disponibilidad' : 'artículos con disponibilidad';
      sumEl.textContent = `${val.totalUnits.toLocaleString('es-VE')} ${unitsLbl} en ${val.inStockProductsCount} ${artLbl}`;
    }

    const rateTag = document.getElementById('inv-val-rate-tag');
    if (rateTag) rateTag.textContent = `Tasa Tienda: ${formatBsVE(val.storeRate)}`;

    const invUsdEl = document.getElementById('inv-val-invested-usd');
    const invBsEl = document.getElementById('inv-val-invested-bs');
    if (invUsdEl) invUsdEl.textContent = formatUsdAdmin(val.investedUSD);
    if (invBsEl) invBsEl.textContent = formatBsVE(val.investedBs);

    const capUsdEl = document.getElementById('inv-val-capitalized-usd');
    const capBsEl = document.getElementById('inv-val-capitalized-bs');
    const capFootEl = document.getElementById('inv-val-capitalized-foot');
    if (capUsdEl) capUsdEl.textContent = formatUsdAdmin(val.capitalizedUSD);
    if (capBsEl) capBsEl.textContent = formatBsVE(val.capitalizedBs);
    if (capFootEl) {
      capFootEl.textContent = val.offerProductsCount > 0
        ? `Precio efectivo vigente (incluye ${val.offerProductsCount} en oferta)`
        : 'Precio de venta vigente en catálogo';
    }

    const profUsdEl = document.getElementById('inv-val-profit-usd');
    const profBsEl = document.getElementById('inv-val-profit-bs');
    const marginPillEl = document.getElementById('inv-val-margin-pill');
    if (profUsdEl) {
      profUsdEl.textContent = formatUsdAdmin(val.projectedProfitUSD, val.projectedProfitUSD > 0);
      profUsdEl.classList.toggle('is-negative', val.projectedProfitUSD < 0);
    }
    if (profBsEl) profBsEl.textContent = formatBsVE(val.projectedProfitBs);
    if (marginPillEl) {
      marginPillEl.textContent = `Margen: ${val.projectedMarginPct.toFixed(1)}%`;
      marginPillEl.classList.toggle('is-negative', val.projectedProfitUSD < 0);
    }

    const missingEl = document.getElementById('inv-val-missing-cost-alert');
    if (missingEl) {
      if (val.missingCostCount > 0) {
        const artTxt = val.missingCostCount === 1
          ? '1 artículo con stock no tiene costo unitario cargado'
          : `${val.missingCostCount} artículos con stock no tienen costo unitario cargado`;
        const udsTxt = val.missingCostUnits === 1 ? '1 ud' : `${val.missingCostUnits} uds`;
        missingEl.style.display = 'flex';
        missingEl.innerHTML = `<span aria-hidden="true">⚠️</span><span><strong>${escapeHtmlAdmin(artTxt)}</strong> (${escapeHtmlAdmin(udsTxt)}). El capital invertido refleja únicamente los artículos con costo registrado.</span>`;
      } else {
        missingEl.style.display = 'none';
        missingEl.innerHTML = '';
      }
    }

    const catToggleBtn = document.getElementById('btn-toggle-inv-val-categories');
    const catToggleLbl = document.getElementById('inv-val-cat-toggle-label');
    const catBody = document.getElementById('inv-val-categories-body');
    const catCount = val.categories.length;
    const expanded = !!state.dashboardValuationCatsExpanded;

    if (catToggleLbl) {
      const catNoun = catCount === 1 ? 'categoría' : 'categorías';
      catToggleLbl.textContent = expanded
        ? `📊 Ocultar desglose por categoría (${catCount} ${catNoun})`
        : `📊 Ver desglose por categoría (${catCount} ${catNoun})`;
    }
    if (catToggleBtn) {
      catToggleBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      catToggleBtn.classList.toggle('is-expanded', expanded);
    }
    if (catBody) {
      catBody.style.display = expanded ? 'grid' : 'none';
      if (catCount === 0) {
        catBody.innerHTML = `<div class="inv-val-cat-empty">No hay artículos con stock disponible actualmente.</div>`;
      } else {
        catBody.innerHTML = val.categories.map(c => {
          const shareRounded = Math.max(0, Math.min(100, Math.round(c.sharePct)));
          const artWord = c.productsCount === 1 ? 'art.' : 'arts.';
          const udWord = c.units === 1 ? 'ud' : 'uds';
          const missingTag = c.missingCostCount > 0
            ? `<span class="inv-val-cat-warn">⚠️ ${c.missingCostCount} sin costo</span>`
            : '';
          return `
            <div class="inv-val-cat-card">
              <div class="inv-val-cat-head">
                <strong class="inv-val-cat-name">${escapeHtmlAdmin(c.categoria)}</strong>
                <span class="inv-val-cat-meta">${c.units} ${udWord} · ${c.productsCount} ${artWord} ${missingTag}</span>
              </div>
              <div class="inv-val-cat-bar-track" aria-hidden="true">
                <div class="inv-val-cat-bar-fill" style="width:${shareRounded}%;"></div>
              </div>
              <div class="inv-val-cat-nums">
                <div class="inv-val-cat-num-col">
                  <span>Invertido</span>
                  <strong>${formatUsdAdmin(c.investedUSD)}</strong>
                </div>
                <div class="inv-val-cat-num-col">
                  <span>Capitalizado</span>
                  <strong class="is-cap">${formatUsdAdmin(c.capitalizedUSD)}</strong>
                </div>
                <div class="inv-val-cat-num-col">
                  <span>Ganancia · ${c.marginPct.toFixed(0)}%</span>
                  <strong class="${c.profitUSD < 0 ? 'is-neg' : 'is-prof'}">${formatUsdAdmin(c.profitUSD, c.profitUSD > 0)}</strong>
                </div>
              </div>
            </div>
          `;
        }).join('');
      }
    }
  }

  function renderCriticalStockDrawer() {
    const criticals = getCriticalStockProducts(state.products);
    const count = criticals.length;
    const outCount = criticals.filter(p => getProductStockQty(p) <= 0).length;
    const lowCount = count - outCount;

    const kpiCountEl = document.getElementById('kpi-low-stock-count');
    if (kpiCountEl) kpiCountEl.textContent = String(count);

    const kpiCard = document.getElementById('kpi-card-low-stock');
    const expanded = !!state.dashboardCriticalExpanded;
    if (kpiCard) {
      kpiCard.classList.toggle('is-expanded', expanded);
      kpiCard.classList.toggle('has-criticals', count > 0);
      kpiCard.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    }

    const cueTextEl = document.querySelector('#kpi-low-stock-cue .kpi-expand-cue-text');
    if (cueTextEl) {
      if (expanded) {
        cueTextEl.textContent = 'Ocultar detalles';
      } else {
        cueTextEl.textContent = count > 0 ? 'Toca para ver detalles' : 'Sin alertas activas';
      }
    }

    const drawer = document.getElementById('dash-critical-stock-drawer');
    const titleEl = document.getElementById('dash-critical-title');
    const subEl = document.getElementById('dash-critical-subtitle');
    const listEl = document.getElementById('dash-critical-stock-list');

    if (titleEl) titleEl.textContent = `⚠️ Artículos en Stock Crítico (${count})`;
    if (subEl) {
      if (count === 0) {
        subEl.textContent = 'Todos los insumos están por encima de su stock mínimo.';
      } else {
        const parts = [];
        if (outCount > 0) parts.push(`${outCount} ${outCount === 1 ? 'agotado' : 'agotados'}`);
        if (lowCount > 0) parts.push(`${lowCount} con stock bajo`);
        subEl.textContent = `${parts.join(' · ')} · Ordenados por prioridad (agotados primero)`;
      }
    }

    if (!drawer || !listEl) return;
    drawer.style.display = expanded ? 'block' : 'none';

    if (count === 0) {
      listEl.innerHTML = `
        <div class="dash-critical-empty">
          <span style="font-size:1.35rem;">✅</span>
          <div>
            <strong>¡Excelente control de inventario!</strong>
            <p>No hay artículos agotados ni por debajo del stock mínimo en este momento.</p>
          </div>
        </div>
      `;
      return;
    }

    const rate = getActiveStoreRate();
    listEl.innerHTML = criticals.map(prod => {
      const stock = getProductStockQty(prod);
      const minStock = getProductStockMin(prod);
      const isOut = stock <= 0;
      const costUsd = Math.max(0, Number(prod.costoUSD || 0) || 0);
      const effSale = getProductEffectiveSalePriceUSD(prod);
      const saleBs = effSale.unitPriceUSD * rate;
      const safeId = escapeHtmlAdmin(prod.id);
      const safeName = escapeHtmlAdmin(prod.nombre || 'Producto');
      const safeCat = escapeHtmlAdmin(prod.categoria || 'Otros');
      const safeSku = escapeHtmlAdmin(prod.sku || '-');
      const safeImg = sanitizeUrlAdmin(prod.imagenURL);
      const badgeHtml = isOut
        ? `<span class="crit-status-badge is-out">AGOTADO · 0 uds</span>`
        : `<span class="crit-status-badge is-low">BAJO · ${stock} ${stock === 1 ? 'ud' : 'uds'} / mín ${minStock}</span>`;
      const costHtml = costUsd > 0
        ? `<strong>${formatUsdAdmin(costUsd)}</strong>`
        : `<span class="crit-no-cost">Sin costo</span>`;

      return `
        <article class="dash-critical-row ${isOut ? 'is-out' : 'is-low'}" data-crit-prod-id="${safeId}">
          <div class="dash-critical-main">
            <img src="${safeImg}" alt="" class="crit-item-thumb" referrerpolicy="no-referrer" onerror="this.onerror=null; this.src='logo-yolo.png'">
            <div class="dash-critical-info">
              <div class="dash-critical-name-row">
                <strong class="dash-critical-name">${safeName}</strong>
                ${badgeHtml}
              </div>
              <div class="dash-critical-meta">
                <span class="crit-sku-tag">${safeSku}</span>
                <span>${safeCat}</span>
              </div>
              <div class="dash-critical-prices">
                <span>Costo rep.: ${costHtml}</span>
                <span aria-hidden="true">·</span>
                <span>Venta: <strong>${formatUsdAdmin(effSale.unitPriceUSD)}</strong> <small>(${formatBsVE(saleBs)})</small></span>
              </div>
            </div>
          </div>
          <div class="dash-critical-actions">
            <button type="button" class="btn-primary dash-crit-btn-restock" data-crit-action="restock" data-id="${safeId}">📦 Reponer</button>
            <button type="button" class="btn-secondary dash-crit-btn-edit" data-crit-action="edit" data-id="${safeId}">🔎 Editar / Ver</button>
          </div>
        </article>
      `;
    }).join('');

    listEl.querySelectorAll('[data-crit-action="restock"]').forEach(btn => {
      btn.addEventListener('click', () => {
        openQuickStockModal(btn.dataset.id);
      });
    });

    listEl.querySelectorAll('[data-crit-action="edit"]').forEach(btn => {
      btn.addEventListener('click', () => {
        navigateToProductInInventory(btn.dataset.id, true);
      });
    });
  }

  function updateInventoryCriticalFilterCounts() {
    const allCount = (state.products || []).length;
    const critCount = getCriticalStockProducts(state.products).length;

    const allEl = document.getElementById('inv-filter-count-all');
    const critEl = document.getElementById('inv-filter-count-critical');
    if (allEl) allEl.textContent = String(allCount);
    if (critEl) critEl.textContent = String(critCount);

    const btnAll = document.getElementById('btn-inv-filter-all');
    const btnCrit = document.getElementById('btn-inv-filter-critical');
    const critActive = !!state.inventoryCriticalOnly;

    if (btnAll) {
      btnAll.classList.toggle('active', !critActive);
      btnAll.setAttribute('aria-pressed', !critActive ? 'true' : 'false');
    }
    if (btnCrit) {
      btnCrit.classList.toggle('active', critActive);
      btnCrit.classList.toggle('has-alerts', critCount > 0);
      btnCrit.setAttribute('aria-pressed', critActive ? 'true' : 'false');
    }
  }

  function renderDashboardInventoryInsights() {
    renderCriticalStockDrawer();
    renderInventoryValuationPanel();
    updateInventoryCriticalFilterCounts();
  }

  function navigateToProductInInventory(prodId, openEditModal = true) {
    const prod = (state.products || []).find(p => p.id === prodId);
    if (!prod) return;

    state.inventoryCriticalOnly = false;
    const invSearch = document.getElementById('inv-search-input');
    if (invSearch) invSearch.value = '';

    const invTabBtn = document.querySelector('[data-tab="admin-inventory"]');
    if (invTabBtn) invTabBtn.click();
    else renderInventoryTable('');

    setTimeout(() => {
      const candidates = document.querySelectorAll(`[data-product-id="${CSS.escape ? CSS.escape(prod.id) : prod.id.replace(/"/g, '\\"')}"]`);
      let targetEl = null;
      candidates.forEach(el => {
        if (!targetEl && el.offsetParent !== null) targetEl = el;
      });
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        targetEl.classList.add('inv-row-highlight');
        setTimeout(() => targetEl.classList.remove('inv-row-highlight'), 2200);
      }
      if (openEditModal) {
        openProductModal(prod);
      }
    }, 60);
  }

  function renderAccountsBalance() {
    const container = document.getElementById('dashboard-accounts-container');
    if (!container) return;

    const rate = getActiveStoreRate();
    const accounts = [
      { name: '📲 Pago Móvil (Bs)', key: 'Pago Móvil' },
      { name: '💵 Efectivo $', key: 'Efectivo $' },
      { name: '🟡 Binance Pay ($)', key: 'Binance' },
      { name: '🏦 Zelle ($)', key: 'Zelle' }
    ];

    container.innerHTML = accounts.map(acc => {
      const balanceUSD = (state.finances || [])
        .filter(f => normalizePaymentAccount(f.cuentaMetodo || f.cuenta) === acc.key)
        .reduce((sum, f) => {
          if (f.tipo === 'Ingreso') return sum + Number(f.montoUSD || 0);
          if (f.tipo === 'Gasto' || f.tipo === 'Costo' || f.tipo === 'Fiscal' || f.tipo === 'Retiro') return sum - Number(f.montoUSD || 0);
          return sum;
        }, 0);

      const balanceBs = balanceUSD * rate;

      return `
        <div class="account-card-mini">
          <h5 class="account-name">${acc.name}</h5>
          <span class="account-bal-usd">$${balanceUSD.toFixed(2)}</span>
          <span class="account-bal-bs">${formatBsVE(balanceBs)}</span>
        </div>
      `;
    }).join('');
  }

  function renderRecentOrders() {
    const container = document.getElementById('dashboard-recent-orders-container');
    if (!container) return;

    const recents = state.orders.slice(0, 4);
    if (recents.length === 0) {
      container.innerHTML = `<p style="font-size: 0.85rem; color: var(--text-muted); text-align: center; padding: 12px;">No hay pedidos registrados aún.</p>`;
      return;
    }

    const storeRate = getActiveStoreRate();
    container.innerHTML = recents.map(o => {
      const oBs = Number(o.totalBs) > 0 ? Number(o.totalBs) : (Number(o.totalUSD || 0) * storeRate);
      return `
      <div class="recent-order-item">
        <div>
          <span class="recent-order-client">${o.cliente}</span>
          <span class="recent-order-meta">#${o.id} • ${o.tipoEntrega}</span>
        </div>
        <div style="text-align: right;">
          <strong style="color: var(--ty-primary);">${formatBsVE(oBs)}</strong>
          <div style="font-size:0.72rem; color:var(--text-secondary);">Ref. $${Number(o.totalUSD || 0).toFixed(2)}</div>
          <div><span class="status-badge status-${isOrderPending(o) ? 'Pendiente' : (o.estado || 'Pendiente').replace(/\s+/g, '-')}">${escapeHtmlAdmin(o.estado || 'Pendiente')}</span></div>
        </div>
      </div>
    `;
    }).join('');
  }

  function renderFinanceBars(income, costs, expenses) {
    const container = document.getElementById('dashboard-finance-bars');
    if (!container) return;

    const total = Math.max(income, costs + expenses, 1);
    const inPct = Math.min(100, Math.round((income / total) * 100));
    const costPct = Math.min(100, Math.round((costs / total) * 100));
    const expPct = Math.min(100, Math.round((expenses / total) * 100));

    container.innerHTML = `
      <div class="fin-bar-item">
        <div class="fin-bar-labels">
          <span>🟢 Ingresos por Ventas de Insumos</span>
          <strong>$${income.toFixed(2)} (${inPct}%)</strong>
        </div>
        <div class="progress-track">
          <div class="progress-fill fill-in" style="width: ${inPct}%"></div>
        </div>
      </div>

      <div class="fin-bar-item">
        <div class="fin-bar-labels">
          <span>🔴 Costo de Mercancía e Insumos</span>
          <strong>$${costs.toFixed(2)} (${costPct}%)</strong>
        </div>
        <div class="progress-track">
          <div class="progress-fill fill-cost" style="width: ${costPct}%"></div>
        </div>
      </div>

      <div class="fin-bar-item">
        <div class="fin-bar-labels">
          <span>🟠 Gastos Operativos (Delivery, Empaques, Publicidad)</span>
          <strong>$${expenses.toFixed(2)} (${expPct}%)</strong>
        </div>
        <div class="progress-track">
          <div class="progress-fill fill-exp" style="width: ${expPct}%"></div>
        </div>
      </div>
    `;
  }

  // GESTIÓN DE PEDIDOS
  function renderAdminOrders(filterStatus = 'all') {
    const container = document.getElementById('admin-orders-container');
    if (!container) return;

    const counts = {
      all: state.orders.length,
      pending: state.orders.filter(o => isOrderPending(o)).length,
      confirmed: state.orders.filter(o => o.estado === 'Confirmado').length,
      prep: state.orders.filter(o => o.estado === 'En Preparación').length,
      delivery: state.orders.filter(o => o.estado === 'En Delivery').length,
      delivered: state.orders.filter(o => o.estado === 'Entregado').length
    };

    const countAllEl = document.getElementById('count-filter-all');
    if (countAllEl) countAllEl.textContent = counts.all;
    const countPendEl = document.getElementById('count-filter-pending');
    if (countPendEl) countPendEl.textContent = counts.pending;
    const countConfEl = document.getElementById('count-filter-confirmed');
    if (countConfEl) countConfEl.textContent = counts.confirmed;
    const countPrepEl = document.getElementById('count-filter-prep');
    if (countPrepEl) countPrepEl.textContent = counts.prep;
    const countDelivEl = document.getElementById('count-filter-delivery');
    if (countDelivEl) countDelivEl.textContent = counts.delivery;
    const countDvdEl = document.getElementById('count-filter-delivered');
    if (countDvdEl) countDvdEl.textContent = counts.delivered;

    const pendingHeaderBadge = document.getElementById('admin-orders-pending-count');
    if (pendingHeaderBadge) pendingHeaderBadge.textContent = counts.pending + counts.confirmed;
    updateAdminAppBadge();

    let filtered = state.orders;
    if (filterStatus !== 'all') {
      filtered = filterStatus === 'Pendiente'
        ? state.orders.filter(o => isOrderPending(o))
        : state.orders.filter(o => o.estado === filterStatus);
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 40px; background: var(--bg-surface); border-radius: var(--radius-lg); border: 1px dashed var(--border-light);">
          <span style="font-size: 2.4rem;">📦</span>
          <p style="font-weight: 700; margin-top: 8px;">No hay pedidos en este estado.</p>
        </div>
      `;
      return;
    }

    const storeRate = getActiveStoreRate();
    container.innerHTML = filtered.map(order => {
      const totalUSD = Number(order.totalUSD || 0);
      const totalBs = Number(order.totalBs) > 0 ? Number(order.totalBs) : (totalUSD * storeRate);
      const delUsd = getOrderDeliveryUSD(order);
      const descUsd = Number(order.descuentoUSD || 0);
      const subUsd = Number(order.subtotalUSD !== undefined ? order.subtotalUSD : Math.max(0, totalUSD - delUsd + descUsd));
      const hasDelivery = isOrderDelivery(order);
      const clientName = order.cliente || order.clientName || 'Cliente';
      const orderDate = formatDateVE(order.fecha || order.date || '');
      const delType = order.modalidadEntrega || order.tipoEntrega || order.deliveryType || (hasDelivery ? 'Delivery en Maracaibo' : 'Pickup / Retiro');
      const clientAddr = order.direccion || order.clientAddress || '';
      const phone = order.telefono || order.clientPhone || '';
      const phoneErr = !!order.telefonoError || isSheetFormulaError(phone);
      const payMethod = normalizePaymentAccount(order.metodoPago || order.paymentMethod || 'Pago Móvil');
      const payRef = order.referenciaPago || order.paymentRef || '';
      const payBank = order.bancoOrigen || order.paymentBank || '';
      const voucher = sanitizeVoucherUrlAdmin(order.comprobanteURL || order.voucherImg || '') || null;
      const distKm = Number(order.deliveryKm || order.deliveryDistanceKm || 0) || null;
      const navUrl = order.deliveryNavUrl || buildGoogleMapsDirUrl(order);

      const deliveryPill = hasDelivery
        ? `<span class="order-delivery-pill">🛵 Delivery${delUsd > 0 ? ` · $${delUsd.toFixed(2)}` : ''}${distKm ? ` · ${distKm} km` : ''}</span>`
        : `<span class="order-delivery-pill is-pickup">🏪 Pickup</span>`;

      const phoneSpan = phone && !phoneErr
        ? `<span>📱 <strong>WhatsApp:</strong> ${escapeHtmlAdmin(phone)}</span>`
        : (phoneErr ? `<span class="phone-fix-badge">⚠️ Teléfono por corregir (toca Editar)</span>` : '');

      const showBreakdown = delUsd > 0 || descUsd > 0;

      return `
        <div class="admin-order-card">
          <div class="admin-order-card-header">
            <div>
              <div style="display:flex; align-items:center; flex-wrap:wrap; gap:5px; margin-bottom:3px;">
                <span class="order-id-badge">#${escapeHtmlAdmin(order.id)}</span>
                ${getChannelBadgeHTML(order)}
                ${deliveryPill}
              </div>
              <strong style="font-size: 1.04rem;">${escapeHtmlAdmin(clientName)}</strong>
              <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 2px;">
                📅 ${orderDate} • 📍 ${escapeHtmlAdmin(delType)} ${clientAddr ? `(${escapeHtmlAdmin(clientAddr)})` : ''}
              </div>
            </div>
            <div style="text-align: right;">
              <span class="status-badge status-${isOrderPending(order) ? 'Pendiente' : (order.estado || 'Pendiente').replace(/\s+/g, '-')}">${escapeHtmlAdmin(order.estado || 'Pendiente')}</span>
              <div style="font-size: 1.12rem; font-weight: 800; color: var(--ty-primary); margin-top: 4px;">
                ${formatBsVE(totalBs)}
              </div>
              <div style="font-size: 0.76rem; color: var(--text-secondary);">
                Ref. $${totalUSD.toFixed(2)}
              </div>
            </div>
          </div>

          <div class="admin-order-body">
            <div class="order-items-compact">
              <strong>Insumos:</strong> ${getSafeOrderItems(order).length > 0 ? getSafeOrderItems(order).map(i => `${i.qty || i.quantity || 1}x ${escapeHtmlAdmin(i.nombre)}${i.tono ? ` (${escapeHtmlAdmin(i.tono)})` : ''}`).join(', ') : 'Insumos de uñas'}
            </div>
            ${showBreakdown ? `
              <div class="order-breakdown-line">
                <span>🛍️ Productos: <strong>Ref. $${subUsd.toFixed(2)}</strong></span>
                ${descUsd > 0 ? `<span style="color:#059669;">🏷️ Desc: <strong>-$${descUsd.toFixed(2)}</strong></span>` : ''}
                ${delUsd > 0 ? `<span style="color:#b45309;">🛵 Delivery: <strong>Ref. $${delUsd.toFixed(2)}</strong> (${formatBsVE(delUsd * storeRate)})</span>` : ''}
                <span>⇒ <strong>Total Cobro: ${formatBsVE(totalBs)} (Ref. $${totalUSD.toFixed(2)})</strong></span>
              </div>
            ` : ''}
            <div class="order-payment-meta">
              <span>${getPaymentIcon(payMethod)}</span>
              ${payRef ? `<span>🔖 <strong>Ref:</strong> ${escapeHtmlAdmin(payRef)}</span>` : ''}
              ${payBank ? `<span>🏦 <strong>Banco:</strong> ${escapeHtmlAdmin(payBank)}</span>` : ''}
              ${phoneSpan}
            </div>
          </div>

          <div class="admin-order-footer">
            <div style="display: flex; align-items: center; gap: 8px;">
              <label style="font-size: 0.8rem; font-weight: 700;">Cambiar Estado:</label>
              <select class="select-order-status" data-order-id="${escapeHtmlAdmin(order.id)}" style="padding: 5px 8px; font-size: 0.8rem; border-radius: 6px;">
                <option value="Pendiente de verificación" ${order.estado === 'Pendiente de verificación' ? 'selected' : ''}>⏳ Pendiente de verificación</option>
                <option value="Pendiente" ${order.estado === 'Pendiente' ? 'selected' : ''}>⏳ Pendiente</option>
                <option value="Confirmado" ${order.estado === 'Confirmado' ? 'selected' : ''}>✅ Confirmado</option>
                <option value="En Preparación" ${order.estado === 'En Preparación' ? 'selected' : ''}>📦 En Preparación</option>
                <option value="En Delivery" ${order.estado === 'En Delivery' ? 'selected' : ''}>🚚 En Delivery</option>
                <option value="Entregado" ${order.estado === 'Entregado' ? 'selected' : ''}>🎉 Entregado</option>
                <option value="Cancelado" ${order.estado === 'Cancelado' ? 'selected' : ''}>❌ Cancelado</option>
              </select>
            </div>

            <div style="display: flex; gap: 7px; flex-wrap: wrap;">
              <button type="button" class="btn-secondary" style="padding: 6px 11px; font-size: 0.8rem; font-weight:700;" data-action="edit-order" data-order-id="${escapeHtmlAdmin(order.id)}" title="Editar factura, productos, delivery o teléfono">
                ✏️ Editar
              </button>
              ${(hasDelivery && navUrl) ? `
                <a href="${navUrl}" target="_blank" rel="noopener noreferrer" class="btn-primary" style="padding: 6px 11px; font-size: 0.8rem; text-decoration: none; display: inline-flex; align-items: center; gap: 4px; background: #0f9d58; color: #fff;" title="Abrir ruta directa en Google Maps para el repartidor">
                  🚗 Ruta en Maps
                </a>
              ` : ''}
              ${hasDelivery ? `
                <button type="button" class="btn-route-view" data-action="view-route" data-order-id="${escapeHtmlAdmin(order.id)}" title="Ver mapa de ruta Tienda → Destino">
                  🗺️ Ver Ruta
                </button>
                <button type="button" class="btn-motorizado" data-action="send-motorizado" data-order-id="${escapeHtmlAdmin(order.id)}" title="Enviar despacho con GPS al motorizado por WhatsApp">
                  🛵 Motorizado
                </button>
              ` : ''}
              ${voucher ? `
                <button class="btn-secondary" style="padding: 6px 11px; font-size: 0.8rem; display: inline-flex; align-items: center; gap: 4px; border-color: var(--ty-primary); font-weight: 700;" data-action="view-voucher" data-order-id="${escapeHtmlAdmin(order.id)}">
                  📸 Comprobante
                </button>
              ` : ''}
              <button class="btn-whatsapp-outline" style="padding: 6px 11px; font-size: 0.8rem;" data-action="notify-client" data-order-id="${escapeHtmlAdmin(order.id)}">
                📲 Notificar
              </button>
              <button class="btn-secondary" style="padding: 6px 11px; font-size: 0.8rem;" data-action="print-ticket" data-order-id="${escapeHtmlAdmin(order.id)}">
                📄 Nota
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Escuchadores
    container.querySelectorAll('.select-order-status').forEach(select => {
      select.addEventListener('change', () => {
        const orderId = select.dataset.orderId;
        const newStatus = select.value;
        const order = state.orders.find(o => o.id === orderId);
        if (order) {
          const wasVoided = isSaleVoided(order);
          order.estado = newStatus;
          const nowVoided = isSaleVoided(order);
          order.anulada = nowVoided;

          // Ajustar stock si pasa a Cancelado o se reactiva desde Cancelado
          const stockUpdates = [];
          if (!wasVoided && nowVoided) {
            getSafeOrderItems(order).forEach(it => {
              if (it.id) {
                const prod = (state.products || []).find(p => p.id === it.id);
                if (prod) {
                  prod.stockActual = Number(prod.stockActual || 0) + Number(it.qty || it.quantity || 1);
                  stockUpdates.push({ productId: prod.id, newStock: prod.stockActual });
                }
              }
            });
          } else if (wasVoided && !nowVoided) {
            getSafeOrderItems(order).forEach(it => {
              if (it.id) {
                const prod = (state.products || []).find(p => p.id === it.id);
                if (prod) {
                  prod.stockActual = Math.max(0, Number(prod.stockActual || 0) - Number(it.qty || it.quantity || 1));
                  stockUpdates.push({ productId: prod.id, newStock: prod.stockActual });
                }
              }
            });
          }

          // Sincronizar automáticamente el Ingreso en Finanzas / Balance de Cajas / Reporte Z
          syncOrderFinanceEntry(order, true);

          saveState();
          renderAdminDashboard();
          renderSalesModule();
          renderFinancesTable();
          renderInventoryTable();
          renderAdminOrders(filterStatus);

          const accName = normalizePaymentAccount(order.metodoPago || 'Pago Móvil');
          const finNote = isSaleEffective(order)
            ? ` · Contabilizado en ${accName}`
            : ` · Retirado de caja`;
          showToast(`Pedido #${orderId} → "${newStatus}"${finNote}`, "success");

          if (state.config.sheetsApiUrl) {
            syncWithSheets('update_order_status', { orderId: orderId, newStatus: newStatus }, true);
            stockUpdates.forEach(u => syncWithSheets('update_stock', u, true));
          }
        }
      });
    });

    container.querySelectorAll('[data-action="edit-order"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const order = state.orders.find(o => o.id === btn.dataset.orderId);
        if (order) openDirectSaleModal(order);
      });
    });

    container.querySelectorAll('[data-action="view-route"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const order = state.orders.find(o => o.id === btn.dataset.orderId);
        if (order) openRouteViewerModal(order);
      });
    });

    container.querySelectorAll('[data-action="send-motorizado"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const order = state.orders.find(o => o.id === btn.dataset.orderId);
        if (order) sendOrderToMotorizadoWhatsApp(order);
      });
    });

    container.querySelectorAll('[data-action="view-voucher"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const order = state.orders.find(o => o.id === btn.dataset.orderId);
        const safeVoucherUrl = order ? sanitizeVoucherUrlAdmin(order.comprobanteURL || order.voucherImg || '') : '';
        if (order && safeVoucherUrl) {
          const viewer = document.getElementById('modal-voucher-viewer');
          const img = document.getElementById('voucher-viewer-img');
          const fallbackBox = document.getElementById('voucher-viewer-fallback');
          const driveBtn = document.getElementById('btn-voucher-open-drive');
          const title = document.getElementById('voucher-viewer-title');
          const ref = document.getElementById('voucher-viewer-ref');
          if (viewer && img) {
            const driveId = extractDriveFileIdAdmin(safeVoucherUrl);
            if (fallbackBox) fallbackBox.style.display = 'none';
            img.style.display = 'inline-block';
            img.referrerPolicy = 'no-referrer';
            img.dataset.fallbackStep = '0';
            img.onerror = () => {
              const step = Number(img.dataset.fallbackStep || '0');
              if (driveId && step === 0) {
                img.dataset.fallbackStep = '1';
                img.src = `https://lh3.googleusercontent.com/d/${driveId}=w1200`;
                return;
              }
              if (driveId && step === 1) {
                img.dataset.fallbackStep = '2';
                img.src = `https://drive.google.com/uc?export=view&id=${driveId}`;
                return;
              }
              img.onerror = null;
              img.style.display = 'none';
              if (fallbackBox) fallbackBox.style.display = 'block';
            };
            img.src = safeVoucherUrl;

            if (driveBtn) {
              if (driveId) {
                driveBtn.href = `https://drive.google.com/file/d/${driveId}/view`;
                driveBtn.style.display = 'inline-flex';
              } else if (/^https:\/\//i.test(safeVoucherUrl)) {
                driveBtn.href = safeVoucherUrl;
                driveBtn.style.display = 'inline-flex';
              } else {
                driveBtn.href = '#';
                driveBtn.style.display = 'none';
              }
            }

            if (title) title.textContent = `📸 Comprobante • Pedido #${order.id} (${order.cliente || order.clientName || 'Cliente'})`;
            if (ref) ref.textContent = `Método: ${order.metodoPago || order.paymentMethod || 'Pago'} • Ref: ${order.referenciaPago || order.paymentRef || 'S/R'}`;
            viewer.style.display = 'flex';
          }
        } else {
          showToast("Este pedido no contiene captura de comprobante.", "info");
        }
      });
    });

    container.querySelectorAll('[data-action="notify-client"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const order = state.orders.find(o => o.id === btn.dataset.orderId);
        if (order && order.telefono) {
          let cleanPhone = order.telefono.replace(/\D/g, '');
          if (!cleanPhone.startsWith('58')) cleanPhone = '58' + cleanPhone.replace(/^0+/, '');
          
          let text = `✨ *¡Hola ${order.cliente}!* Te escribimos de *Tiendas Yolo®*.\n`;
          text += `Tu pedido *#${order.id}* se encuentra actualmente en estado: *${(order.estado || 'Confirmado').toUpperCase()}*.\n`;
          if (order.estado === 'En Delivery') {
            text += `🚚 El repartidor ya va en ruta hacia tu dirección: ${order.direccion}.\n`;
          } else if (order.estado === 'Confirmado') {
            const oBs = Number(order.totalBs) > 0 ? Number(order.totalBs) : (Number(order.totalUSD || 0) * getActiveStoreRate());
            text += `✅ Hemos confirmado tu pago de ${formatBsVE(oBs)} (Ref. $${Number(order.totalUSD || 0).toFixed(2)}). ¡Gracias por tu compra!\n`;
          }
          text += `\n_¡Gracias por preferir a Tiendas Yolo®!_ ✨`;

          window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`, '_blank');
        } else {
          showToast("El pedido no tiene un número de teléfono válido. Toca ✏️ Editar para corregirlo.", "error");
        }
      });
    });

    container.querySelectorAll('[data-action="print-ticket"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const order = state.orders.find(o => o.id === btn.dataset.orderId);
        if (order) {
          showQuoteModal(Object.assign({}, order, { isSaleReceipt: true }));
        }
      });
    });
  }

  // COTIZACIONES PRO
  function renderAdminQuotes(query = '') {
    const tbody = document.getElementById('quotes-table-body');
    if (!tbody) return;

    let filtered = state.quotes || [];
    if (query.trim() !== '') {
      const q = query.toLowerCase();
      filtered = filtered.filter(it => 
        (it.id && it.id.toLowerCase().includes(q)) ||
        (it.cliente && it.cliente.toLowerCase().includes(q)) ||
        (it.telefono && it.telefono.includes(q))
      );
    }

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:20px; color:var(--text-muted);">No hay cotizaciones registradas. Genera una desde el carrito web o con el botón "+ Nueva Cotización Formal".</td></tr>`;
      return;
    }

    const rate = getActiveStoreRate();

    tbody.innerHTML = filtered.map(quote => {
      const totalUSD = Number(quote.subtotalUSD || quote.totalUSD || 0);
      const totalBs = totalUSD * rate;
      const itemsCount = quote.items ? quote.items.length : 0;
      const quoteDate = quote.fecha || quote.date || (quote.createdAt ? new Date(quote.createdAt).toLocaleDateString('es-VE') : new Date().toLocaleDateString('es-VE'));
      const quoteClient = cleanSheetText(quote.cliente || quote.clientName || 'Cliente') || 'Cliente';
      const quotePhone = cleanSheetText(quote.telefono || quote.clientPhone || '') || '-';

      return `
        <tr>
          <td><span class="order-id-badge">${quote.id}</span></td>
          <td>${quoteDate}</td>
          <td><strong>${quoteClient}</strong></td>
          <td>${quotePhone}</td>
          <td>${itemsCount} insumos</td>
          <td><strong style="color:var(--ty-primary);">${formatBsVE(totalBs)}</strong></td>
          <td>Ref. $${totalUSD.toFixed(2)}</td>
          <td>
            <button class="btn-primary" style="padding:4px 8px; font-size:0.75rem;" data-action="view-quote" data-id="${quote.id}">
              📄 Ver / Imprimir
            </button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-action="view-quote"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const q = (state.quotes || []).find(it => it.id === btn.dataset.id);
        if (q) showQuoteModal(q);
      });
    });
  }

  // Filtro de fechas contables (100% hora local Venezuela — sin desfase UTC)
  function matchesDatePeriod(dateStr, period, customFrom = '', customTo = '') {
    if (!period || period === 'all') return true;
    const d = parseLocalDate(dateStr);
    if (!d) return true;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (period === 'today') {
      return d.getTime() === todayStart.getTime();
    } else if (period === 'week') {
      const day = now.getDay();
      const diffToMon = (day === 0 ? -6 : 1) - day;
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);
      const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6, 23, 59, 59, 999);
      return d >= monday && d <= sunday;
    } else if (period === 'month') {
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    } else if (period === 'year') {
      return d.getFullYear() === now.getFullYear();
    } else if (period === 'custom') {
      if (customFrom && customTo) {
        const from = parseLocalDate(customFrom);
        const to = parseLocalDate(customTo);
        if (from && to) {
          to.setHours(23, 59, 59, 999);
          return d >= from && d <= to;
        }
      }
      return true;
    }
    return true;
  }

  function matchesFinancePeriod(dateStr, period) {
    return matchesDatePeriod(dateStr, period, state.financeCustomFrom, state.financeCustomTo);
  }

  // FINANZAS MULTIDIVISA & LIBRO DIARIO
  function renderFinancesTable(filterQuery = '') {
    const tbody = document.getElementById('finances-table-body');
    if (!tbody) return;

    const rate = getActiveStoreRate();

    // Período contable seleccionado
    const period = state.financeDatePeriod || 'today';
    const periodFinances = (state.finances || []).filter(f => matchesFinancePeriod(f.fecha, period));

    const calcAccountBalance = (accKey) => periodFinances
      .filter(f => normalizePaymentAccount(f.cuentaMetodo || f.cuenta) === accKey)
      .reduce((s, f) => f.tipo === 'Ingreso' ? s + Number(f.montoUSD || 0) : s - Number(f.montoUSD || 0), 0);

    // Balances Multi-divisa en el período
    const pmUSD = calcAccountBalance('Pago Móvil');
    const pmBs = pmUSD * rate;
    const cashUSD = calcAccountBalance('Efectivo $');
    const binanceUSD = calcAccountBalance('Binance');
    const zelleUSD = calcAccountBalance('Zelle');

    const curPmUsdEl = document.getElementById('cur-pm-usd');
    if (curPmUsdEl) curPmUsdEl.textContent = `$${pmUSD.toFixed(2)}`;
    const curPmBsEl = document.getElementById('cur-pm-bs');
    if (curPmBsEl) curPmBsEl.textContent = formatBsVE(pmBs);

    const curCashUsdEl = document.getElementById('cur-cash-usd');
    if (curCashUsdEl) curCashUsdEl.textContent = `$${cashUSD.toFixed(2)}`;
    const curBinanceUsdEl = document.getElementById('cur-binance-usd');
    if (curBinanceUsdEl) curBinanceUsdEl.textContent = `$${binanceUSD.toFixed(2)}`;
    const curZelleUsdEl = document.getElementById('cur-zelle-usd');
    if (curZelleUsdEl) curZelleUsdEl.textContent = `$${zelleUSD.toFixed(2)}`;

    // Resumen de Ganancias y Margen en el período
    const totalIn = periodFinances.filter(f => f.tipo === 'Ingreso').reduce((s, f) => s + Number(f.montoUSD || 0), 0);
    const totalCogs = periodFinances.filter(f => f.tipo === 'Costo').reduce((s, f) => s + Number(f.montoUSD || 0), 0);
    const totalExpenses = periodFinances.filter(f => f.tipo === 'Gasto').reduce((s, f) => s + Number(f.montoUSD || 0), 0);
    const totalFiscal = periodFinances.filter(f => f.tipo === 'Fiscal' || f.categoria === 'Impuestos y Fiscal').reduce((s, f) => s + Number(f.montoUSD || 0), 0);
    const net = totalIn - (totalCogs + totalExpenses + totalFiscal);
    const netPct = totalIn > 0 ? ((net / totalIn) * 100).toFixed(1) : 0;

    const inValEl = document.getElementById('fin-pill-in-val');
    if (inValEl) inValEl.textContent = `$${totalIn.toFixed(2)}`;
    const periodSalesForDel = (state.orders || []).filter(o => isSaleEffective(o) && matchesFinancePeriod(o.fecha, period));
    const periodDelOrders = periodSalesForDel.filter(o => getOrderDeliveryUSD(o) > 0);
    const periodDelUsd = periodDelOrders.reduce((s, o) => s + getOrderDeliveryUSD(o), 0);
    const finDelSubEl = document.getElementById('fin-pill-deliveries-sub');
    if (finDelSubEl) {
      finDelSubEl.textContent = periodDelOrders.length > 0
        ? `Incluye ${periodDelOrders.length} ${periodDelOrders.length === 1 ? 'delivery' : 'deliveries'}: $${periodDelUsd.toFixed(2)} (${formatBsVE(periodDelUsd * rate)})`
        : 'Ventas & mostrador';
    }
    const cogsValEl = document.getElementById('fin-pill-cogs-val');
    if (cogsValEl) cogsValEl.textContent = `$${totalCogs.toFixed(2)}`;
    const outValEl = document.getElementById('fin-pill-out-val');
    if (outValEl) outValEl.textContent = `$${totalExpenses.toFixed(2)}`;
    const netValEl = document.getElementById('fin-pill-net-val');
    if (netValEl) netValEl.textContent = `$${net.toFixed(2)}`;
    const netPctEl = document.getElementById('fin-pill-net-pct');
    if (netPctEl) netPctEl.textContent = `Margen: ${netPct}%`;

    // Gráfico Visual de Balance y Flujo
    renderFinancesVisualChart(totalIn, totalCogs, totalExpenses, totalFiscal, net);

    // Desglose de Gastos por Categoría
    renderExpenseCategoryBreakdown(totalCogs + totalExpenses + totalFiscal);

    // Filtro de Tabla
    let filtered = periodFinances;
    if (filterQuery.trim() !== '') {
      const q = filterQuery.toLowerCase();
      filtered = filtered.filter(f => 
        (f.descripcion && f.descripcion.toLowerCase().includes(q)) ||
        (f.categoria && f.categoria.toLowerCase().includes(q)) ||
        (f.cuentaMetodo && f.cuentaMetodo.toLowerCase().includes(q)) ||
        (f.id && f.id.toLowerCase().includes(q))
      );
    }

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; padding:20px; color:var(--text-muted);">No hay movimientos financieros registrados.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(f => {
      let typeBadge = '🟢 Ingreso';
      let typeColor = '#10b981';
      if (f.tipo === 'Costo') { typeBadge = '🔴 Costo Mercancía'; typeColor = '#ef4444'; }
      if (f.tipo === 'Gasto') { typeBadge = '🟠 Gasto Operativo'; typeColor = '#f59e0b'; }
      if (f.tipo === 'Fiscal') { typeBadge = '🟣 Gasto Fiscal'; typeColor = '#8b5cf6'; }
      if (f.tipo === 'Retiro') { typeBadge = '🔵 Retiro Utilidad'; typeColor = '#3b82f6'; }

      const clientTag = (f.clienteNombre || f.cliente)
        ? `<div style="font-size:0.74rem; color:var(--ty-primary); font-weight:700; margin-top:2px;">👤 ${escapeHtmlAdmin(f.clienteNombre || f.cliente)}</div>`
        : '';
      const refTag = (f.idReferencia || f.referencia)
        ? `<div style="font-size:0.72rem; color:var(--text-muted);">Ref: ${escapeHtmlAdmin(f.idReferencia || f.referencia)}</div>`
        : '';

      return `
        <tr>
          <td style="white-space:nowrap;">${formatDateVE(f.fecha)}</td>
          <td><span class="order-id-badge" style="font-size:0.75rem;">${escapeHtmlAdmin(f.id)}</span></td>
          <td style="white-space:nowrap;"><strong style="color:${typeColor};">${typeBadge}</strong></td>
          <td>${escapeHtmlAdmin(f.categoria)}</td>
          <td>${escapeHtmlAdmin(f.descripcion)}${clientTag}${refTag}</td>
          <td style="white-space:nowrap;">${escapeHtmlAdmin(normalizePaymentAccount(f.cuentaMetodo || f.cuenta))}</td>
          <td style="white-space:nowrap;"><strong style="color:${typeColor};">$${Number(f.montoUSD).toFixed(2)}</strong></td>
          <td style="white-space:nowrap;">${formatBsVE(Number(f.montoBs || (f.montoUSD * rate)))}</td>
          <td>
            <button class="btn-micro" data-action="delete-finance" data-id="${f.id}" title="Eliminar registro">🗑️</button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-action="delete-finance"]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (confirm("¿Estás seguro de eliminar este registro contable?")) {
          state.finances = state.finances.filter(f => f.id !== btn.dataset.id);
          saveState();
          renderFinancesTable(filterQuery);
          renderAdminDashboard();
          showToast("Registro eliminado.", "info");
        }
      });
    });
  }

  function renderExpenseCategoryBreakdown(totalOutflow) {
    const container = document.getElementById('fin-expenses-category-breakdown');
    if (!container) return;

    const categories = {};
    state.finances
      .filter(f => f.tipo === 'Costo' || f.tipo === 'Gasto')
      .forEach(f => {
        const cat = f.categoria || 'Otro';
        categories[cat] = (categories[cat] || 0) + Number(f.montoUSD || 0);
      });

    const entries = Object.entries(categories).sort((a, b) => b[1] - a[1]);
    if (entries.length === 0) {
      container.innerHTML = `<p style="font-size:0.85rem; color:var(--text-muted); text-align:center; padding:10px;">No hay egresos registrados.</p>`;
      return;
    }

    container.innerHTML = entries.map(([cat, amount]) => {
      const pct = totalOutflow > 0 ? ((amount / totalOutflow) * 100).toFixed(1) : 0;
      return `
        <div class="expense-cat-progress-item">
          <div class="expense-cat-header">
            <span>${cat}</span>
            <span>$${amount.toFixed(2)} (${pct}%)</span>
          </div>
          <div class="expense-progress-bar-bg">
            <div class="expense-progress-bar-fill" style="width: ${pct}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderFinancesVisualChart(totalIn, totalCogs, totalExpenses, totalFiscal, net) {
    const container = document.getElementById('fin-bar-chart-bars');
    if (!container) return;

    const maxVal = Math.max(totalIn, (totalCogs + totalExpenses + totalFiscal), Math.abs(net), 1);
    const calcWidth = (val) => Math.min(100, Math.max(val > 0 ? 3 : 0, (Math.abs(val) / maxVal) * 100)).toFixed(0);

    container.innerHTML = `
      <div class="fin-bar-item">
        <span class="fin-bar-label">📥 Ingresos (Ventas)</span>
        <div class="fin-bar-track">
          <div class="fin-bar-fill" style="width:${calcWidth(totalIn)}%; background:#10b981;"></div>
        </div>
        <span class="fin-bar-val" style="color:#10b981;">$${totalIn.toFixed(2)}</span>
      </div>
      <div class="fin-bar-item">
        <span class="fin-bar-label">📦 Costo Mercancía</span>
        <div class="fin-bar-track">
          <div class="fin-bar-fill" style="width:${calcWidth(totalCogs)}%; background:#ef4444;"></div>
        </div>
        <span class="fin-bar-val" style="color:#ef4444;">$${totalCogs.toFixed(2)}</span>
      </div>
      <div class="fin-bar-item">
        <span class="fin-bar-label">📤 Gastos Operativos</span>
        <div class="fin-bar-track">
          <div class="fin-bar-fill" style="width:${calcWidth(totalExpenses)}%; background:#f59e0b;"></div>
        </div>
        <span class="fin-bar-val" style="color:#f59e0b;">$${totalExpenses.toFixed(2)}</span>
      </div>
      <div class="fin-bar-item">
        <span class="fin-bar-label">🟣 Gastos Fiscales</span>
        <div class="fin-bar-track">
          <div class="fin-bar-fill" style="width:${calcWidth(totalFiscal)}%; background:#8b5cf6;"></div>
        </div>
        <span class="fin-bar-val" style="color:#8b5cf6;">$${totalFiscal.toFixed(2)}</span>
      </div>
      <div class="fin-bar-item" style="border-top:1px dashed var(--border-light); padding-top:6px; margin-top:4px;">
        <span class="fin-bar-label" style="font-weight:700;">💰 Utilidad Neta</span>
        <div class="fin-bar-track">
          <div class="fin-bar-fill" style="width:${calcWidth(net)}%; background:${net >= 0 ? 'linear-gradient(90deg, #10b981, #059669)' : '#ef4444'};"></div>
        </div>
        <span class="fin-bar-val" style="color:${net >= 0 ? '#10b981' : '#ef4444'}; font-size:0.95rem;">$${net.toFixed(2)}</span>
      </div>
    `;
  }

  // ============================================================================
  // INVENTARIO CON SKU ÚNICO + PROTECCIÓN 3 CAPAS ANTI-TOQUES ACCIDENTALES (v37.2)
  // ============================================================================
  const invScrollGuard = {
    lastScrollAt: 0,
    touchStartX: 0,
    touchStartY: 0,
    touchMoved: false,
    touchEndedWithDragAt: 0,
    pointerStartX: 0,
    pointerStartY: 0,
    pointerMoved: false,
    pointerEndedWithDragAt: 0,
    SCROLL_COOLDOWN_MS: 320,
    DRAG_THRESHOLD_PX: 8,
    initialized: false
  };

  function initInventoryScrollGuard() {
    if (invScrollGuard.initialized) return;
    invScrollGuard.initialized = true;

    const markScroll = () => {
      invScrollGuard.lastScrollAt = Date.now();
    };
    window.addEventListener('scroll', markScroll, { passive: true, capture: true });

    document.addEventListener('touchstart', (e) => {
      const t = e.touches && e.touches[0];
      if (!t) return;
      invScrollGuard.touchStartX = t.clientX;
      invScrollGuard.touchStartY = t.clientY;
      invScrollGuard.touchMoved = false;
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
      const t = e.touches && e.touches[0];
      if (!t) return;
      const dx = t.clientX - invScrollGuard.touchStartX;
      const dy = t.clientY - invScrollGuard.touchStartY;
      if (Math.hypot(dx, dy) > invScrollGuard.DRAG_THRESHOLD_PX) {
        invScrollGuard.touchMoved = true;
        invScrollGuard.touchEndedWithDragAt = Date.now();
      }
    }, { passive: true });

    document.addEventListener('touchend', () => {
      if (invScrollGuard.touchMoved) {
        invScrollGuard.touchEndedWithDragAt = Date.now();
        invScrollGuard.touchMoved = false;
      }
    }, { passive: true });

    document.addEventListener('touchcancel', () => {
      if (invScrollGuard.touchMoved) {
        invScrollGuard.touchEndedWithDragAt = Date.now();
      }
      invScrollGuard.touchMoved = false;
    }, { passive: true });

    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      invScrollGuard.pointerStartX = e.clientX;
      invScrollGuard.pointerStartY = e.clientY;
      invScrollGuard.pointerMoved = false;
    }, { passive: true });

    document.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') return;
      const dx = e.clientX - invScrollGuard.pointerStartX;
      const dy = e.clientY - invScrollGuard.pointerStartY;
      if (Math.hypot(dx, dy) > invScrollGuard.DRAG_THRESHOLD_PX) {
        invScrollGuard.pointerMoved = true;
        invScrollGuard.pointerEndedWithDragAt = Date.now();
      }
    }, { passive: true });

    document.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse') return;
      if (invScrollGuard.pointerMoved) {
        invScrollGuard.pointerEndedWithDragAt = Date.now();
        invScrollGuard.pointerMoved = false;
      }
    }, { passive: true });
  }

  function isAccidentalScrollTap() {
    const now = Date.now();
    if ((now - invScrollGuard.lastScrollAt) < invScrollGuard.SCROLL_COOLDOWN_MS) return true;
    if (invScrollGuard.touchMoved || invScrollGuard.pointerMoved) return true;
    if ((now - invScrollGuard.touchEndedWithDragAt) < invScrollGuard.SCROLL_COOLDOWN_MS) return true;
    if ((now - invScrollGuard.pointerEndedWithDragAt) < invScrollGuard.SCROLL_COOLDOWN_MS) return true;
    return false;
  }

  function updateInventoryLockUI() {
    const unlocked = !!state.inventoryQuickStockUnlocked;
    const btn = document.getElementById('btn-toggle-inv-stock-lock');
    if (btn) {
      btn.classList.toggle('is-unlocked', unlocked);
      btn.classList.toggle('is-locked', !unlocked);
      btn.setAttribute('aria-pressed', unlocked ? 'true' : 'false');
      const iconEl = btn.querySelector('.inv-lock-icon');
      const labelEl = btn.querySelector('.inv-lock-label');
      if (iconEl) iconEl.textContent = unlocked ? '🔓' : '🔒';
      if (labelEl) labelEl.textContent = unlocked ? 'Ajuste Rápido (+/-)' : 'Stock Protegido';
      btn.title = unlocked
        ? 'Ajuste rápido activo. Toca aquí para volver a proteger el stock al desplazarte.'
        : 'Stock protegido al desplazarte. Toca aquí para activar los botones rápidos +/-.';
    }

    const banner = document.getElementById('inv-stock-mode-banner');
    if (banner) {
      banner.classList.toggle('is-unlocked', unlocked);
      banner.classList.toggle('is-locked', !unlocked);
      banner.innerHTML = unlocked
        ? '🔓 <strong>Ajuste Rápido (+/−) activo:</strong> toca − o + con tranquilidad (protegido contra deslizamientos y con <strong>↩️ Deshacer</strong>). Toca <em>Ajuste Rápido (+/−)</em> arriba al terminar para re-proteger.'
        : '🔒 <strong>Desplazamiento seguro activo:</strong> los botones rápidos +/− están ocultos para evitar roces al navegar. Toca cualquier cantidad para ajustar ese producto o pulsa <em>Stock Protegido</em> para conteo rápido.';
    }
  }

  const quickStockModalState = {
    prodId: null,
    prevStock: 0
  };

  function updateQuickStockDeltaPreview() {
    const inp = document.getElementById('input-qs-qty');
    const preview = document.getElementById('qs-delta-preview');
    const decBtn = document.getElementById('btn-qs-dec');
    if (!inp || !preview) return;

    const raw = inp.value.trim();
    const val = raw === '' ? 0 : Math.max(0, Math.floor(Number(raw) || 0));
    const prev = quickStockModalState.prevStock;
    const diff = val - prev;

    if (decBtn) decBtn.disabled = val <= 0;

    preview.classList.remove('is-neutral', 'is-up', 'is-down');
    if (diff === 0) {
      preview.classList.add('is-neutral');
      preview.textContent = `Sin cambios (${prev} u.)`;
    } else if (diff > 0) {
      preview.classList.add('is-up');
      preview.textContent = `${prev} → ${val} (+${diff} u.)`;
    } else {
      preview.classList.add('is-down');
      preview.textContent = `${prev} → ${val} (${diff} u.)${val === 0 ? ' · Quedará Agotado' : ''}`;
    }
  }

  function openQuickStockModal(prodId) {
    const prod = state.products.find(p => p.id === prodId);
    if (!prod) return;
    const modal = document.getElementById('modal-quick-stock');
    if (!modal) return;

    const currentStock = Math.max(0, Number(prod.stockActual || 0));
    quickStockModalState.prodId = prod.id;
    quickStockModalState.prevStock = currentStock;

    const imgEl = document.getElementById('qs-prod-img');
    const nameEl = document.getElementById('qs-prod-name');
    const skuEl = document.getElementById('qs-prod-sku');
    const curEl = document.getElementById('qs-current-label');
    const inp = document.getElementById('input-qs-qty');

    if (imgEl) imgEl.src = prod.imagenURL || 'logo-yolo.png';
    if (nameEl) nameEl.textContent = prod.nombre || 'Producto';
    if (skuEl) skuEl.textContent = prod.sku || '-';
    if (curEl) curEl.textContent = `Actual: ${currentStock} u.`;
    if (inp) inp.value = String(currentStock);

    updateQuickStockDeltaPreview();
    modal.style.display = 'flex';
  }

  function showStockUndoToast(prodId, prodName, prevStock, newStock) {
    const container = document.getElementById('toast-notification-container');
    if (!container) return;

    // Reemplazar toast previo de stock para mantener la pantalla limpia
    container.querySelectorAll('.toast-stock-undo').forEach(el => {
      if (el._dismissTimer) clearTimeout(el._dismissTimer);
      el.remove();
    });
    while (container.children.length >= 2) {
      container.firstElementChild.remove();
    }

    const shortName = String(prodName || 'Producto').length > 28
      ? `${String(prodName).slice(0, 26).trim()}…`
      : String(prodName || 'Producto');

    const toast = document.createElement('div');
    toast.className = 'toast-msg success toast-stock-undo';
    toast.setAttribute('role', 'status');
    toast.innerHTML = `
      <div class="toast-stock-body">
        <span class="toast-stock-text">Stock actualizado: <strong>${escapeHtmlAdmin(shortName)}</strong> <span class="toast-stock-delta">${prevStock} → ${newStock}</span></span>
        <button type="button" class="btn-toast-undo" data-undo-prod-id="${escapeHtmlAdmin(prodId)}">↩️ Deshacer</button>
      </div>
    `;
    container.appendChild(toast);

    const dismiss = () => {
      if (toast._dismissed) return;
      toast._dismissed = true;
      if (toast._dismissTimer) clearTimeout(toast._dismissTimer);
      toast.style.opacity = '0';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    };

    toast._dismissTimer = setTimeout(dismiss, 5000);

    const undoBtn = toast.querySelector('.btn-toast-undo');
    if (undoBtn) {
      undoBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        dismiss();
        const target = state.products.find(p => p.id === prodId);
        if (!target) return;
        target.stockActual = prevStock;
        saveState();
        const searchEl = document.getElementById('inv-search-input');
        renderInventoryTable(searchEl ? searchEl.value : '');
        renderDashboardInventoryInsights();
        syncWithSheets('update_stock', { productId: target.id, newStock: prevStock }, true);
        showToast(`↩️ Stock restaurado: ${shortName} (${prevStock} u.)`, 'info');
      });
    }
  }

  function applyInventoryStockChange(prodId, newStockVal, options = {}) {
    const prod = state.products.find(p => p.id === prodId);
    if (!prod) return false;
    const prevStock = Math.max(0, Number(prod.stockActual || 0));
    const nextStock = Math.max(0, Math.floor(Number(newStockVal) || 0));
    if (nextStock === prevStock) return false;

    prod.stockActual = nextStock;
    saveState();

    const activeQuery = (typeof options.query === 'string')
      ? options.query
      : ((document.getElementById('inv-search-input') || {}).value || '');
    renderInventoryTable(activeQuery);
    renderDashboardInventoryInsights();

    syncWithSheets('update_stock', { productId: prod.id, newStock: prod.stockActual }, true);

    if (options.showUndo !== false) {
      showStockUndoToast(prod.id, prod.nombre, prevStock, nextStock);
    }
    return true;
  }

  function bindInventoryRowEvents(rootEl, activeQuery) {
    if (!rootEl) return;

    rootEl.querySelectorAll('[data-action="open-stock-modal"]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (isAccidentalScrollTap()) return;
        openQuickStockModal(btn.dataset.id);
      });
    });

    rootEl.querySelectorAll('[data-action="stock-inc"]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (isAccidentalScrollTap()) return;
        const prod = state.products.find(p => p.id === btn.dataset.id);
        if (!prod) return;
        const cur = Math.max(0, Number(prod.stockActual || 0));
        applyInventoryStockChange(prod.id, cur + 1, { source: 'inline', showUndo: true, query: activeQuery });
      });
    });

    rootEl.querySelectorAll('[data-action="stock-dec"]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (isAccidentalScrollTap()) return;
        const prod = state.products.find(p => p.id === btn.dataset.id);
        if (!prod) return;
        const cur = Math.max(0, Number(prod.stockActual || 0));
        if (cur > 0) {
          applyInventoryStockChange(prod.id, cur - 1, { source: 'inline', showUndo: true, query: activeQuery });
        }
      });
    });

    rootEl.querySelectorAll('[data-action="edit-product"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const prod = state.products.find(p => p.id === btn.dataset.id);
        if (prod) openProductModal(prod);
      });
    });

    rootEl.querySelectorAll('[data-action="delete-product"]').forEach(btn => {
      btn.addEventListener('click', () => {
        deleteProductFromCloudAdmin(btn.dataset.id, btn, activeQuery);
      });
    });
  }

  function renderInventoryTable(query) {
    const tbody = document.getElementById('inventory-table-body');
    const mobileCardsEl = document.getElementById('inventory-mobile-cards');
    if (!tbody && !mobileCardsEl) return;

    updateInventoryLockUI();
    updateInventoryCriticalFilterCounts();

    const activeQuery = (typeof query === 'string')
      ? query
      : ((document.getElementById('inv-search-input') || {}).value || '');

    let filtered = state.inventoryCriticalOnly
      ? getCriticalStockProducts(state.products)
      : state.products;

    if (activeQuery.trim() !== '') {
      const q = activeQuery.toLowerCase();
      filtered = filtered.filter(p =>
        String(p.nombre || '').toLowerCase().includes(q) ||
        String(p.categoria || '').toLowerCase().includes(q) ||
        (p.sku && String(p.sku).toLowerCase().includes(q))
      );
    }

    const unlocked = !!state.inventoryQuickStockUnlocked;

    if (filtered.length === 0) {
      const emptyMsgHtml = (state.inventoryCriticalOnly && !activeQuery.trim())
        ? `✅ <strong>¡Sin artículos en stock crítico!</strong> Todos tus insumos están por encima del mínimo. <button type="button" class="btn-micro" data-inv-reset-filter="all" style="margin-left:8px;">Ver todos</button>`
        : `No se encontraron insumos${activeQuery.trim() ? ` para "${escapeHtmlAdmin(activeQuery.trim())}"` : ''}${state.inventoryCriticalOnly ? ' en Stock Crítico' : ''}.`;
      if (tbody) {
        tbody.innerHTML = `
          <tr>
            <td colspan="10" style="text-align:center; padding:28px 16px; color:var(--text-muted);">
              ${emptyMsgHtml}
            </td>
          </tr>
        `;
        const resetBtn = tbody.querySelector('[data-inv-reset-filter="all"]');
        if (resetBtn) {
          resetBtn.addEventListener('click', () => {
            state.inventoryCriticalOnly = false;
            renderInventoryTable(activeQuery);
          });
        }
      }
      if (mobileCardsEl) {
        mobileCardsEl.innerHTML = `
          <div style="text-align:center; padding:28px 16px; color:var(--text-muted); font-size:0.88rem; line-height:1.5;">
            ${emptyMsgHtml}
          </div>
        `;
        const resetBtnM = mobileCardsEl.querySelector('[data-inv-reset-filter="all"]');
        if (resetBtnM) {
          resetBtnM.addEventListener('click', () => {
            state.inventoryCriticalOnly = false;
            renderInventoryTable(activeQuery);
          });
        }
      }
      return;
    }

    const itemsData = filtered.map(prod => {
      const baseUsd = Number(prod.precioUSD || 0);
      const costUsd = Number(prod.costoUSD || 0);
      const pr = computePublicBcvPrice(baseUsd);
      const marginUSD = baseUsd - costUsd;
      const marginPct = baseUsd > 0 ? ((marginUSD / baseUsd) * 100).toFixed(0) : 0;
      const stockNum = Math.max(0, Number(prod.stockActual || 0));

      let stockColor = '#10b981';
      let stockLabel = 'Normal';
      let stockStateClass = 'is-ok';
      let stockShortTag = 'OK';
      if (stockNum <= 0) {
        stockColor = '#ef4444';
        stockLabel = 'Agotado';
        stockStateClass = 'is-out';
        stockShortTag = 'Agotado';
      } else if (stockNum <= (prod.stockMinimo || 5)) {
        stockColor = '#f59e0b';
        stockLabel = 'Stock Bajo';
        stockStateClass = 'is-low';
        stockShortTag = 'Bajo';
      }

      const marginColor = marginUSD >= 0 ? '#10b981' : '#ef4444';
      const marginSign = marginUSD >= 0 ? '+' : '-';
      const marginAbs = Math.abs(marginUSD).toFixed(2);
      const tonesCount = Array.isArray(prod.colores) ? prod.colores.length : 0;
      const galCount = Array.isArray(prod.galeria) ? prod.galeria.length : 0;
      const metaBadges = [
        prod.unidad || 'Unidad',
        tonesCount > 0 ? `🎨 ${tonesCount} ${tonesCount === 1 ? 'tono' : 'tonos'}` : '',
        galCount > 0 ? `📷 +${galCount}` : ''
      ].filter(Boolean).join(' · ');

      const safeId = escapeHtmlAdmin(prod.id);
      const safeName = escapeHtmlAdmin(prod.nombre || '');
      const safeCat = escapeHtmlAdmin(prod.categoria || '');
      const safeSku = escapeHtmlAdmin(prod.sku || '-');
      const safeImg = sanitizeUrlAdmin(prod.imagenURL);

      const stockControlHtml = unlocked
        ? `
          <div class="inv-quick-stepper">
            <button type="button" class="inv-stock-step-btn is-dec" data-action="stock-dec" data-id="${safeId}" aria-label="Restar 1 a ${safeName}" ${stockNum <= 0 ? 'disabled' : ''}>−</button>
            <button type="button" class="inv-stock-val-btn ${stockStateClass}" data-action="open-stock-modal" data-id="${safeId}" title="Toca para ajustar cantidad exacta">${stockNum}</button>
            <button type="button" class="inv-stock-step-btn is-inc" data-action="stock-inc" data-id="${safeId}" aria-label="Sumar 1 a ${safeName}">+</button>
          </div>
        `
        : `
          <button type="button" class="inv-stock-pill ${stockStateClass}" data-action="open-stock-modal" data-id="${safeId}" title="Toca para ajustar el stock de ${safeName}">
            <span class="inv-stock-qty">${stockNum} u.</span>
            <span class="inv-stock-state-tag">${stockShortTag}</span>
            <span class="inv-stock-edit-cue" aria-hidden="true">✏️</span>
          </button>
        `;

      return {
        prod,
        baseUsd,
        costUsd,
        pr,
        marginPct,
        marginColor,
        marginSign,
        marginAbs,
        stockColor,
        stockLabel,
        metaBadges,
        safeId,
        safeName,
        safeCat,
        safeSku,
        safeImg,
        stockControlHtml
      };
    });

    if (tbody) {
      tbody.innerHTML = itemsData.map(item => `
        <tr data-product-id="${item.safeId}">
          <td>
            <div style="display:flex; align-items:center; gap:8px;">
              <img src="${item.safeImg}" referrerpolicy="no-referrer" style="width:40px; height:40px; border-radius:8px; object-fit:cover; border:1px solid var(--border-light); flex-shrink:0;" onerror="this.onerror=null; this.src='logo-yolo.png'">
              <div>
                <strong>${item.safeName}</strong>
                <div style="font-size:0.74rem; color:var(--text-muted);">${escapeHtmlAdmin(item.metaBadges)}</div>
              </div>
            </div>
          </td>
          <td>${item.safeCat}</td>
          <td style="white-space:nowrap !important;">
            <span class="sku-badge" style="font-family:monospace; font-size:0.84rem; font-weight:700; color:var(--ty-primary); background:var(--bg-subtle); padding:3px 8px; border-radius:4px; border:1px solid var(--border-rose); white-space:nowrap !important; display:inline-block;">
              ${item.safeSku}
            </span>
          </td>
          <td style="white-space:nowrap;"><strong>Ref. $${item.baseUsd.toFixed(2)}</strong></td>
          <td style="white-space:nowrap;">
            <strong style="color:var(--ty-primary);">${formatBsVE(item.pr.bsAmount)}</strong>
            <div style="font-size:0.72rem; color:var(--text-secondary);">Tasa ${formatBsVE(item.pr.storeRate)}</div>
          </td>
          <td style="white-space:nowrap;">$${item.costUsd.toFixed(2)}</td>
          <td style="white-space:nowrap;"><strong style="color:${item.marginColor};">${item.marginSign}$${item.marginAbs} (${item.marginPct}%)</strong></td>
          <td>${item.stockControlHtml}</td>
          <td><span style="font-weight:700; color:${item.stockColor}; white-space:nowrap;">● ${item.stockLabel}</span></td>
          <td>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn-secondary" style="padding:4px 8px; font-size:0.75rem;" data-action="edit-product" data-id="${item.safeId}">✏️ Editar</button>
              <button type="button" class="btn-secondary" style="padding:4px 8px; font-size:0.75rem; color:#ef4444; border-color:rgba(239,68,68,0.3);" data-action="delete-product" data-id="${item.safeId}" title="Eliminar Insumo">🗑️</button>
            </div>
          </td>
        </tr>
      `).join('');
      bindInventoryRowEvents(tbody, activeQuery);
    }

    if (mobileCardsEl) {
      mobileCardsEl.innerHTML = itemsData.map(item => `
        <article class="inv-mobile-card" data-product-id="${item.safeId}">
          <div class="inv-mobile-card-top">
            <img src="${item.safeImg}" referrerpolicy="no-referrer" class="inv-mobile-thumb" alt="" onerror="this.onerror=null; this.src='logo-yolo.png'">
            <div class="inv-mobile-info">
              <div class="inv-mobile-title">${item.safeName}</div>
              <div class="inv-mobile-sub">
                <span class="sku-badge inv-mobile-sku">${item.safeSku}</span>
                <span>${item.safeCat}</span>
              </div>
              <div class="inv-mobile-meta">${escapeHtmlAdmin(item.metaBadges)}</div>
            </div>
          </div>

          <div class="inv-mobile-pricing">
            <div class="inv-mobile-price-col">
              <span class="inv-mobile-lbl">Precio Tienda</span>
              <strong class="inv-mobile-bs">${formatBsVE(item.pr.bsAmount)}</strong>
              <span class="inv-mobile-ref">Ref. $${item.baseUsd.toFixed(2)}</span>
            </div>
            <div class="inv-mobile-price-col">
              <span class="inv-mobile-lbl">Costo / Margen</span>
              <span class="inv-mobile-cost">$${item.costUsd.toFixed(2)}</span>
              <strong class="inv-mobile-margin" style="color:${item.marginColor};">${item.marginSign}$${item.marginAbs} (${item.marginPct}%)</strong>
            </div>
          </div>

          <div class="inv-mobile-footer">
            <div class="inv-mobile-stock-zone">
              <span class="inv-mobile-lbl">Stock</span>
              ${item.stockControlHtml}
            </div>
            <div class="inv-mobile-actions">
              <button type="button" class="btn-secondary inv-mobile-edit-btn" data-action="edit-product" data-id="${item.safeId}">✏️ Editar</button>
              <button type="button" class="btn-secondary inv-mobile-del-btn" data-action="delete-product" data-id="${item.safeId}" title="Eliminar Insumo" aria-label="Eliminar ${item.safeName}">🗑️</button>
            </div>
          </div>
        </article>
      `).join('');
      bindInventoryRowEvents(mobileCardsEl, activeQuery);
    }
  }

  // Eliminación unificada de insumo verificada en la nube (fila de Inventario + modal de edición)
  async function deleteProductFromCloudAdmin(prodId, triggerBtn = null, filterQuery = '') {
    const prod = state.products.find(p => p.id === prodId);
    if (!prod) return false;
    if (!confirm(`¿Estás segura de eliminar permanentemente "${prod.nombre}" del catálogo y de la nube? También se eliminarán sus fotos en Google Drive.`)) {
      return false;
    }

    const prevHtml = triggerBtn ? triggerBtn.innerHTML : '';
    const prevDisabled = triggerBtn ? triggerBtn.disabled : false;
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = triggerBtn.id === 'btn-delete-product-admin' ? '⏳ Eliminando...' : '⏳';
    }

    showToast(`☁️ Eliminando "${prod.nombre}" de la nube...`, 'info');
    try {
      const res = await syncWithSheets('delete_product', { id: prodId }, true);
      if (res && res.success) {
        state.products = state.products.filter(p => p.id !== prodId);
        saveState();
        syncGalleriesFallbackAdmin();
        const modal = document.getElementById('modal-product-entry');
        if (modal) modal.style.display = 'none';
        renderInventoryTable(filterQuery);
        renderAdminDashboard();
        renderSalesModule();
        if (res.data && res.data.deleted === false) {
          await syncCatalogFromCloudAdmin(true);
          showToast(`✅ Catálogo sincronizado con la nube ("${prod.nombre}" ya no estaba activo).`, 'success');
        } else {
          showToast(`☁️ "${prod.nombre}" y sus fotos fueron eliminados permanentemente de la nube y del catálogo.`, 'success');
        }
        return true;
      }

      const errMsg = (res && res.error) ? res.error : 'sin conexión';
      showToast(`❌ No se pudo eliminar "${prod.nombre}" en la nube (${errMsg}). Verifica tu internet e intenta de nuevo.`, 'error');
      return false;
    } finally {
      if (triggerBtn && document.body.contains(triggerBtn)) {
        triggerBtn.disabled = prevDisabled;
        triggerBtn.innerHTML = prevHtml;
      }
    }
  }

  // CLIENTES (CRM)
  function renderClientsGrid(query = '') {
    const container = document.getElementById('admin-clients-container');
    if (!container) return;

    // Cross-reference with orders to find active orders & historical counts
    state.clients.forEach(c => {
      const phoneClean = (c.telefono || '').replace(/\D/g, '');
      const clientOrders = state.orders.filter(o => {
        const oPhone = (o.telefono || o.clientPhone || '').replace(/\D/g, '');
        return (phoneClean && oPhone && (phoneClean.includes(oPhone) || oPhone.includes(phoneClean))) ||
               (o.cliente && o.cliente.toLowerCase() === (c.nombre || '').toLowerCase());
      });
      c._orders = clientOrders;
      c._orderCount = clientOrders.length;
      c._hasActiveOrder = clientOrders.some(o => isOrderPending(o) || ['Confirmado', 'En Preparación', 'En Delivery'].includes(o.estado));
    });

    // Update filter counts in DOM
    const elAll = document.getElementById('crm-count-all');
    if (elAll) elAll.textContent = state.clients.length;
    const elActive = document.getElementById('crm-count-active');
    if (elActive) elActive.textContent = state.clients.filter(c => c._hasActiveOrder).length;
    const elHistory = document.getElementById('crm-count-history');
    if (elHistory) elHistory.textContent = state.clients.filter(c => c._orderCount > 0).length;

    let filtered = state.clients;

    // Apply category filter
    const activeFilter = state.activeCrmFilter || 'all';
    if (activeFilter === 'active') {
      filtered = filtered.filter(c => c._hasActiveOrder);
    } else if (activeFilter === 'history') {
      filtered = filtered.filter(c => c._orderCount > 0);
    }

    // Apply text search
    if (query.trim() !== '') {
      const q = query.toLowerCase();
      filtered = filtered.filter(c => 
        (c.nombre && c.nombre.toLowerCase().includes(q)) ||
        (c.salonNegocio && c.salonNegocio.toLowerCase().includes(q)) ||
        (c.telefono && c.telefono.includes(q)) ||
        (c.zonaMaracaibo && c.zonaMaracaibo.toLowerCase().includes(q))
      );
    }

    if (filtered.length === 0) {
      container.innerHTML = `<div style="grid-column: 1/-1; text-align:center; padding:30px; color:var(--text-muted);">No se encontraron clientes registrados bajo este filtro.</div>`;
      return;
    }

    container.innerHTML = filtered.map(c => {
      const effectiveOrders = Math.max(Number(c.totalPedidos || 0), Number(c._orderCount || 0));
      const displayLevel = formatClientLevelLabel(c.nivelFidelidad || '⭐ Cliente Yolo', effectiveOrders);
      const displayName = cleanSheetText(c.nombre || 'Cliente') || 'Cliente';
      const displayPhone = cleanSheetText(c.telefono || '');
      return `
      <div class="kpi-card" style="flex-direction:column; align-items:stretch; gap:10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <h4 style="font-family:var(--font-serif); font-size:1.1rem; color:var(--ty-primary);">${escapeHtmlAdmin(displayName)}</h4>
          <span class="status-badge" style="background:#fdf2f6; color:#701a49; border:1px solid var(--border-rose);">${escapeHtmlAdmin(displayLevel)}</span>
        </div>
        <div style="font-size:0.84rem; color:var(--text-secondary);">
          <div>📱 <strong>WhatsApp:</strong> ${(displayPhone && !isSheetFormulaError(displayPhone)) ? escapeHtmlAdmin(displayPhone) : '<span class="phone-fix-badge">⚠️ Teléfono por corregir</span>'}</div>
          ${c.instagram ? `<div>📸 <strong>Instagram:</strong> ${escapeHtmlAdmin(cleanSheetText(c.instagram))}</div>` : ''}
          ${c.salonNegocio ? `<div>🏢 <strong>Estudio / Empresa:</strong> ${escapeHtmlAdmin(cleanSheetText(c.salonNegocio))}</div>` : ''}
          <div>📍 <strong>Zona:</strong> ${escapeHtmlAdmin(cleanSheetText(c.zonaMaracaibo || 'Maracaibo'))}</div>
        </div>
        <div style="background:var(--bg-subtle); padding:8px 12px; border-radius:var(--radius-sm); font-size:0.8rem; display:flex; justify-content:space-between; border:1px solid var(--border-light);">
          <span>Pedidos: <strong>${c.totalPedidos || 1}</strong></span>
          <span>Invertido: <strong>$${(c.totalCompradoUSD || 0).toFixed(2)}</strong></span>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn-primary" style="flex:1; justify-content:center; padding:9px 12px; font-size:0.84rem; font-weight:700; background:linear-gradient(135deg, #10b981, #059669); border:none; color:#fff;" data-action="chat-client" data-phone="${escapeHtmlAdmin(displayPhone)}" data-name="${escapeHtmlAdmin(displayName)}">
            📲 Coordinar Pedido / WhatsApp
          </button>
          <button class="btn-action-icon" style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; border-radius:var(--radius-sm); padding:6px 12px; cursor:pointer;" data-action="delete-client" data-id="${escapeHtmlAdmin(c.id || displayPhone)}" title="Eliminar cliente del CRM">
            🗑️
          </button>
        </div>
      </div>
    `;
    }).join('');

    container.querySelectorAll('[data-action="chat-client"]').forEach(btn => {
      btn.addEventListener('click', () => {
        let phone = (btn.dataset.phone || '').replace(/\D/g, '');
        if (!phone.startsWith('58')) phone = '58' + phone.replace(/^0+/, '');
        const clientName = btn.dataset.name || 'Cliente';
        const msg = `✨ ¡Hola ${clientName}! Te saludamos cordialmente de Tiendas Yolo® (Maracaibo). Nos comunicamos para coordinar los detalles de tus pedidos y despachos. ¿En qué podemos apoyarte hoy?`;
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
      });
    });

    container.querySelectorAll('[data-action="delete-client"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.id;
        if (confirm('¿Deseas eliminar a este cliente del CRM permanentemente?')) {
          state.clients = state.clients.filter(c => (c.id || c.telefono) !== targetId);
          saveState();
          showToast('Cliente eliminado con éxito del CRM', 'info');
          renderClientsGrid();
        }
      });
    });
  }

  // COTIZACIÓN FORMAL / NOTA DE ENTREGA (TICKET FISCAL v38.4) EN MODAL
  let activeQuoteModalContext = null;

  function formatStorePhoneDisplay(raw) {
    const cleaned = cleanSheetText(raw || '');
    if (!cleaned) return '0414-6553430';
    const digits = cleaned.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('58')) {
      return `0${digits.slice(2, 5)}-${digits.slice(5)}`;
    }
    if (digits.length === 11 && digits.startsWith('0')) {
      return `${digits.slice(0, 4)}-${digits.slice(4)}`;
    }
    return cleaned;
  }

  function formatReceiptModalityLabel(quoteData, deliveryUSD) {
    const raw = cleanSheetText(
      (quoteData && (quoteData.modalidadEntrega || quoteData.tipoEntrega || quoteData.deliveryType)) || ''
    ).toLowerCase();
    if (raw.includes('nacional') || raw.includes('mrw') || raw.includes('tealca') || raw.includes('zoom')) {
      return '📦 Envío Nacional';
    }
    if (deliveryUSD <= 0 && (raw.includes('retiro') || raw.includes('pickup') || raw.includes('tienda') || raw.includes('mostrador') || raw.includes('presencial'))) {
      return '🛍️ Retiro en Tienda Física';
    }
    if (deliveryUSD > 0 || raw.includes('delivery')) {
      return '🚗 Delivery en Maracaibo';
    }
    return '🛍️ Retiro en Tienda Física';
  }

  function getFiscalTicketStatusMeta(quoteData) {
    if (isSaleVoided(quoteData)) {
      return { cls: 'is-void', text: '❌ NOTA ANULADA' };
    }
    if (isOrderPending(quoteData)) {
      return { cls: 'is-pending', text: '⏳ PENDIENTE DE VERIFICACIÓN' };
    }
    return { cls: 'is-confirmed', text: '✅ PAGO CONFIRMADO & REGISTRADO' };
  }

  function showQuoteModal(quoteData = null) {
    const modal = document.getElementById('modal-quote-viewer');
    if (!modal) return;

    const isReceipt = !!(quoteData && quoteData.isSaleReceipt);
    const modalWin = modal.querySelector('.quote-modal-window');
    const printArea = document.getElementById('printable-quote-area');
    if (modalWin) modalWin.classList.toggle('is-fiscal-ticket', isReceipt);
    if (printArea) printArea.classList.toggle('is-fiscal-ticket', isReceipt);

    const titleEl = modal.querySelector('.modal-title');
    if (titleEl) {
      titleEl.textContent = isReceipt ? '🧾 Nota de Entrega — Tiendas Yolo' : '📄 Cotización Formal — Tiendas Yolo';
    }

    const rate = getActiveStoreRate();
    const storePhone = formatStorePhoneDisplay(state.config && state.config.whatsappNumber);
    const storeLocationLine = `Maracaibo, Zulia — Venezuela • RIF: J-503390468 | WhatsApp: ${storePhone}`;

    const quoteId = quoteData ? cleanSheetText(quoteData.id) : "COT-" + new Date().getFullYear() + "-" + ("0000" + ((state.quotes ? state.quotes.length : 0) + 1)).slice(-4);
    const dateStr = quoteData ? formatDateVE(quoteData.fecha) : new Date().toLocaleDateString('es-VE');
    const clientName = quoteData ? (cleanSheetText(quoteData.cliente) || 'Cliente') : "Academia de Uñas";
    const clientPhone = quoteData ? (cleanSheetText(quoteData.telefono) || '-') : storePhone;
    const rawSalon = quoteData ? cleanSheetText(quoteData.salonAcademia || quoteData.salon || '') : "Particular";
    const clientSalon = rawSalon || "Cliente Tiendas Yolo";
    const clientAddress = cleanSheetText((quoteData && quoteData.direccion) || '') || "Maracaibo, Zulia";
    const items = quoteData ? getSafeOrderItems(quoteData) : [];
    const deliveryUSD = quoteData ? getOrderDeliveryUSD(quoteData) : 0;
    const discountUSD = quoteData ? Number(quoteData.descuentoUSD || 0) : 0;
    const itemsSumUSD = items.reduce((s, it) => {
      const q = Number(it.qty || it.quantity || 1);
      const p = Number(it.precio !== undefined ? it.precio : (it.precioUSD || 0));
      return s + (Number(it.total !== undefined ? it.total : (q * p)));
    }, 0);
    const subtotalUSD = quoteData
      ? (Number(quoteData.subtotalUSD) > 0 ? Number(quoteData.subtotalUSD) : (itemsSumUSD > 0 ? itemsSumUSD : Math.max(0, Number(quoteData.totalUSD || 0) - deliveryUSD + discountUSD)))
      : 0;
    const grandTotalUSD = quoteData && quoteData.totalUSD !== undefined
      ? Number(quoteData.totalUSD)
      : Math.max(0, subtotalUSD - discountUSD) + deliveryUSD;
    const subtotalBs = subtotalUSD * rate;
    const discountBs = discountUSD * rate;
    const deliveryBs = deliveryUSD * rate;
    const grandTotalBs = quoteData && Number(quoteData.totalBs) > 0
      ? Number(quoteData.totalBs)
      : (grandTotalUSD * rate);
    const delKm = quoteData && (quoteData.deliveryKm || quoteData.deliveryDistanceKm);
    const payAcc = normalizePaymentAccount((quoteData && quoteData.metodoPago) || 'Pago Móvil');
    const refClean = cleanSheetText((quoteData && (quoteData.referenciaPago || quoteData.referencia)) || '');
    const modalityLabel = formatReceiptModalityLabel(quoteData, deliveryUSD);
    const statusMeta = getFiscalTicketStatusMeta(quoteData);

    // Actualizar cabecera con RIF + WhatsApp en ambas vistas
    const formalSubEl = document.getElementById('print-quote-company-sub');
    if (formalSubEl) formalSubEl.textContent = storeLocationLine;
    const ftLocEl = document.getElementById('ft-store-location');
    if (ftLocEl) ftLocEl.textContent = storeLocationLine;

    // 1. Poblar campos de Cotización Formal (y mantener compatibilidad de IDs)
    document.getElementById('print-quote-id').textContent = quoteId;
    document.getElementById('print-quote-date').textContent = dateStr;
    document.getElementById('print-quote-validity').textContent = isReceipt
      ? `${(quoteData && quoteData.estado) || 'Confirmado'} (${payAcc}${quoteData && quoteData.canalVenta ? ' · ' + quoteData.canalVenta : ''})`
      : "7 días hábiles";
    document.getElementById('print-quote-rate').textContent = 'Bolívares (Bs.) y Ref. $';
    document.getElementById('print-client-name').textContent = clientName;
    document.getElementById('print-client-phone').textContent = clientPhone;
    document.getElementById('print-client-salon').textContent = clientSalon;
    document.getElementById('print-client-address').textContent = clientAddress;

    const tbody = document.getElementById('print-quote-items-body');
    if (tbody) {
      tbody.innerHTML = (items || []).map(it => {
        const qty = Number(it.qty || it.quantity || 1);
        const unitPrice = Number(it.precio !== undefined ? it.precio : (it.precioUSD || 0));
        const unitBs = unitPrice * rate;
        const totalUSD = Number(it.total !== undefined ? it.total : (qty * unitPrice));
        const totalBs = totalUSD * rate;
        const itemLabel = it.tono ? `${it.nombre} (${it.tono})` : it.nombre;
        return `
          <tr>
            <td class="col-qty">${qty}</td>
            <td class="col-desc"><strong>${escapeHtmlAdmin(itemLabel)}</strong></td>
            <td class="col-unit">${formatBsVE(unitBs)}</td>
            <td class="col-total">
              <div><strong>${formatBsVE(totalBs)}</strong></div>
              <div class="quote-ref-sub">Ref. $${totalUSD.toFixed(2)}</div>
            </td>
          </tr>
        `;
      }).join('');
    }

    document.getElementById('print-quote-subtotal-bs').textContent = formatBsVE(subtotalBs);
    document.getElementById('print-quote-subtotal-usd').textContent = `Ref. $${subtotalUSD.toFixed(2)}`;

    const discRow = document.getElementById('print-quote-discount-row');
    if (discRow) {
      discRow.style.display = discountUSD > 0 ? '' : 'none';
      const dBs = document.getElementById('print-quote-discount-bs');
      const dUsd = document.getElementById('print-quote-discount-usd');
      if (dBs) dBs.textContent = `-${formatBsVE(discountBs)}`;
      if (dUsd) dUsd.textContent = `-$${discountUSD.toFixed(2)}`;
    }

    const delRow = document.getElementById('print-quote-delivery-row');
    if (delRow) {
      delRow.style.display = deliveryUSD > 0 ? '' : 'none';
      const delLbl = document.getElementById('print-quote-delivery-label');
      if (delLbl) delLbl.textContent = `🛵 Delivery Maracaibo${delKm ? ` (${delKm} km)` : ''}:`;
      const dlBs = document.getElementById('print-quote-delivery-bs');
      const dlUsd = document.getElementById('print-quote-delivery-usd');
      if (dlBs) dlBs.textContent = formatBsVE(deliveryBs);
      if (dlUsd) dlUsd.textContent = `Ref. $${deliveryUSD.toFixed(2)}`;
    }

    document.getElementById('print-quote-grand-bs').textContent = formatBsVE(grandTotalBs);
    document.getElementById('print-quote-grand-usd').textContent = `Ref. $${grandTotalUSD.toFixed(2)}`;

    const payMetaEl = document.getElementById('print-quote-payment-meta');
    if (payMetaEl) {
      if (isReceipt && quoteData) {
        const refTxt = refClean ? ` · <strong>Ref. Bancaria:</strong> ${escapeHtmlAdmin(refClean)}` : '';
        const delTxt = deliveryUSD > 0 ? ` · <strong>Entrega:</strong> Delivery (${escapeHtmlAdmin(clientAddress)})` : ' · <strong>Entrega:</strong> Pickup / Retiro';
        payMetaEl.innerHTML = `💳 <strong>Pago:</strong> ${escapeHtmlAdmin(payAcc)}${refTxt}${delTxt}`;
        payMetaEl.style.display = 'block';
      } else {
        payMetaEl.style.display = 'none';
      }
    }

    // 2. Poblar Ticket de Máquina Fiscal (Nota de Entrega — v38.4)
    const setFt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    const badgeEl = document.getElementById('ft-status-badge');
    if (badgeEl) {
      badgeEl.className = `ticket-badge-pill ${statusMeta.cls}`;
      badgeEl.textContent = statusMeta.text;
    }
    const cleanDocId = quoteId.replace(/^#/, '');
    setFt('ft-doc-id', `#${cleanDocId}`);
    setFt('ft-doc-date', dateStr);
    setFt('ft-doc-modality', modalityLabel);
    setFt('ft-doc-payment', refClean ? `${payAcc} · Ref. ${refClean}` : payAcc);
    setFt('ft-client-name', clientName);
    setFt('ft-client-phone', clientPhone);
    const ftSalonRow = document.getElementById('ft-client-salon-row');
    if (ftSalonRow) {
      if (rawSalon && rawSalon !== '-' && rawSalon.toLowerCase() !== 'particular') {
        setFt('ft-client-salon', rawSalon);
        ftSalonRow.style.display = '';
      } else {
        setFt('ft-client-salon', '');
        ftSalonRow.style.display = 'none';
      }
    }
    setFt('ft-client-address', clientAddress);

    const ftTbody = document.getElementById('ft-items-tbody');
    if (ftTbody) {
      ftTbody.innerHTML = (items || []).map(it => {
        const qty = Number(it.qty || it.quantity || 1);
        const unitPrice = Number(it.precio !== undefined ? it.precio : (it.precioUSD || 0));
        const unitBs = unitPrice * rate;
        const totalUSD = Number(it.total !== undefined ? it.total : (qty * unitPrice));
        const totalBs = totalUSD * rate;
        const itemLabel = it.tono ? `${it.nombre} (${it.tono})` : it.nombre;
        return `
          <tr>
            <td class="ft-col-qty">${qty}</td>
            <td class="ft-col-item"><strong>${escapeHtmlAdmin(itemLabel)}</strong></td>
            <td class="ft-col-unit">
              <div>${formatBsVE(unitBs)}</div>
              <div class="ft-ref-sub">Ref. $${unitPrice.toFixed(2)}</div>
            </td>
            <td class="ft-col-total">
              <div><strong>${formatBsVE(totalBs)}</strong></div>
              <div class="ft-ref-sub">Ref. $${totalUSD.toFixed(2)}</div>
            </td>
          </tr>
        `;
      }).join('');
    }

    setFt('ft-subtotal-bs', formatBsVE(subtotalBs));
    setFt('ft-subtotal-usd', `Ref. $${subtotalUSD.toFixed(2)}`);

    const ftDiscRow = document.getElementById('ft-discount-row');
    if (ftDiscRow) {
      ftDiscRow.style.display = discountUSD > 0 ? 'flex' : 'none';
      setFt('ft-discount-bs', `-${formatBsVE(discountBs)}`);
      setFt('ft-discount-usd', `-$${discountUSD.toFixed(2)}`);
    }

    if (deliveryUSD > 0) {
      setFt('ft-delivery-label', `Delivery${delKm ? ` (${delKm} km)` : ''}:`);
      setFt('ft-delivery-bs', formatBsVE(deliveryBs));
      setFt('ft-delivery-usd', `Ref. $${deliveryUSD.toFixed(2)}`);
    } else if (modalityLabel.includes('Nacional')) {
      setFt('ft-delivery-label', 'Delivery:');
      setFt('ft-delivery-bs', 'Cobro a destino');
      setFt('ft-delivery-usd', '');
    } else {
      setFt('ft-delivery-label', 'Delivery:');
      setFt('ft-delivery-bs', 'Retiro en Tienda ($0)');
      setFt('ft-delivery-usd', '');
    }

    setFt('ft-grand-bs', formatBsVE(grandTotalBs));
    setFt('ft-grand-usd', `Ref. $${grandTotalUSD.toFixed(2)}`);

    activeQuoteModalContext = {
      isReceipt,
      quoteId: cleanDocId,
      dateStr,
      clientName,
      clientPhone,
      modalityLabel,
      payAcc,
      refClean,
      items,
      deliveryUSD,
      deliveryBs,
      discountUSD,
      discountBs,
      grandTotalBs,
      grandTotalUSD,
      rate
    };

    updateProductBcvLivePreview();
    modal.style.display = 'flex';
  }

  // ============================================================================
  // CIERRE DE CAJA DIARIO (REPORTE Z)
  // ============================================================================
  function generateDailyCashReport() {
    const modal = document.getElementById('modal-daily-close-report');
    if (!modal) return;

    reconcileDeliveredOrdersFinances(false);
    const rate = getActiveStoreRate();
    const today = getLocalDateISO();
    const nowTime = new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });

    // Filtrar movimientos de hoy en hora local Venezuela (o consolidado si hoy no hay)
    let usingToday = true;
    let todaysMovements = (state.finances || []).filter(f => matchesDatePeriod(f.fecha, 'today'));
    if (todaysMovements.length === 0) {
      todaysMovements = state.finances || [];
      usingToday = false;
    }

    const reportOrders = (state.orders || []).filter(o =>
      isSaleEffective(o) && (!usingToday || matchesDatePeriod(o.fecha, 'today'))
    );
    const delOrders = reportOrders.filter(o => getOrderDeliveryUSD(o) > 0);
    const delTotalUSD = delOrders.reduce((s, o) => s + getOrderDeliveryUSD(o), 0);
    const delTotalBs = delTotalUSD * rate;

    let cashUSD = 0;
    let pmUSD = 0;
    let binanceUSD = 0;
    let zelleUSD = 0;
    let totalSales = 0;
    let totalExpenses = 0;

    todaysMovements.forEach(m => {
      const amt = Number(m.montoUSD || 0);
      const acc = normalizePaymentAccount(m.cuentaMetodo || m.cuenta);
      if (m.tipo === 'Ingreso') {
        totalSales += amt;
        if (acc === 'Efectivo $') cashUSD += amt;
        else if (acc === 'Pago Móvil') pmUSD += amt;
        else if (acc === 'Binance') binanceUSD += amt;
        else if (acc === 'Zelle') zelleUSD += amt;
      } else if (m.tipo === 'Gasto' || m.tipo === 'Costo' || m.tipo === 'Fiscal' || m.tipo === 'Retiro') {
        totalExpenses += amt;
      }
    });

    const netBalanceUSD = totalSales - totalExpenses;
    const netBalanceBs = netBalanceUSD * rate;
    const pmBs = pmUSD * rate;

    document.getElementById('rz-date').textContent = usingToday ? formatDateVE(today) : `${formatDateVE(today)} (Consolidado)`;
    document.getElementById('rz-time').textContent = nowTime;
    document.getElementById('rz-rate').textContent = `${formatBsVE(rate)} / $`;
    document.getElementById('rz-cash-usd').textContent = `$${cashUSD.toFixed(2)}`;
    document.getElementById('rz-pm-bs').textContent = formatBsVE(pmBs);
    document.getElementById('rz-pm-usd').textContent = `$${pmUSD.toFixed(2)}`;
    const rzBinanceEl = document.getElementById('rz-binance-usd');
    if (rzBinanceEl) rzBinanceEl.textContent = `$${binanceUSD.toFixed(2)}`;
    const rzZelleEl = document.getElementById('rz-zelle-usd');
    if (rzZelleEl) rzZelleEl.textContent = `$${zelleUSD.toFixed(2)}`;
    document.getElementById('rz-total-sales').textContent = `$${totalSales.toFixed(2)}`;
    const rzDelEl = document.getElementById('rz-deliveries-summary');
    if (rzDelEl) rzDelEl.textContent = `${delOrders.length} · $${delTotalUSD.toFixed(2)} (${formatBsVE(delTotalBs)})`;
    document.getElementById('rz-total-expenses').textContent = `$${totalExpenses.toFixed(2)}`;
    document.getElementById('rz-net-balance').textContent = `$${netBalanceUSD.toFixed(2)}`;
    document.getElementById('rz-net-bs').textContent = formatBsVE(netBalanceBs);

    updateProductBcvLivePreview();
    modal.style.display = 'flex';
  }

  // ============================================================================
  // MÓDULO REGISTRO DE VENTAS EFECTIVAS (CUADERNO DIGITAL + STOCK + CAJA)
  // ============================================================================
  let currentSaleItems = [];

  function getChannelBadgeHTML(sale) {
    if (isSaleVoided(sale)) {
      return `<span class="sales-channel-badge ch-void">❌ Anulada</span>`;
    }
    const ch = String(sale.canalVenta || (sale.origen === 'directa' ? 'WhatsApp' : 'Tienda Web'));
    const lower = ch.toLowerCase();
    if (lower.includes('whatsapp')) return `<span class="sales-channel-badge ch-wa">📱 WhatsApp</span>`;
    if (lower.includes('tel')) return `<span class="sales-channel-badge ch-phone">📞 Teléfono</span>`;
    if (lower.includes('insta')) return `<span class="sales-channel-badge ch-ig">📸 Instagram</span>`;
    if (lower.includes('presencial') || lower.includes('mostrador')) return `<span class="sales-channel-badge ch-store">🏪 Presencial</span>`;
    if (sale.origen !== 'directa') return `<span class="sales-channel-badge ch-web">🌐 Tienda Web</span>`;
    return `<span class="sales-channel-badge ch-store">🛍️ ${escapeHtmlAdmin(ch)}</span>`;
  }

  function getPaymentIcon(method) {
    const acc = normalizePaymentAccount(method);
    if (acc === 'Pago Móvil') return '📲 Pago Móvil';
    if (acc === 'Efectivo $') return '💵 Efectivo $';
    if (acc === 'Binance') return '🟡 Binance';
    if (acc === 'Zelle') return '🏦 Zelle';
    return `💳 ${acc}`;
  }

  function getPeriodLabel(period, from, to) {
    if (period === 'today') return 'Hoy (Diario)';
    if (period === 'week') return 'Esta Semana';
    if (period === 'month') return 'Este Mes';
    if (period === 'all') return 'Todo el Historial';
    if (period === 'custom' && from && to) return `${formatDateVE(from)} al ${formatDateVE(to)}`;
    return 'Período';
  }

  function getFilteredSalesList() {
    const period = state.salesPeriod || 'today';
    const channel = state.salesChannel || 'all';
    const showVoided = !!state.salesShowVoided;
    const query = (state.salesSearch || '').trim().toLowerCase();

    // Base: ventas efectivas (y opcionalmente anuladas) dentro del período
    const inPeriod = (state.orders || []).filter(o => {
      if (!o) return false;
      const isVoid = isSaleVoided(o);
      if (isVoid && !showVoided) return false;
      if (!isVoid && !isSaleEffective(o)) return false;
      return matchesDatePeriod(o.fecha, period, state.salesCustomFrom, state.salesCustomTo);
    });

    const effectiveInPeriod = inPeriod.filter(o => !isSaleVoided(o));
    const counts = {
      all: effectiveInPeriod.length,
      directa: effectiveInPeriod.filter(o => o.origen === 'directa').length,
      web: effectiveInPeriod.filter(o => o.origen !== 'directa').length
    };

    let filtered = inPeriod;
    if (channel === 'directa') {
      filtered = filtered.filter(o => o.origen === 'directa');
    } else if (channel === 'web') {
      filtered = filtered.filter(o => o.origen !== 'directa');
    }

    if (query) {
      filtered = filtered.filter(o => {
        const itemsTxt = getSafeOrderItems(o).map(i => `${i.nombre || ''} ${i.tono || ''}`).join(' ').toLowerCase();
        return (
          String(o.id || '').toLowerCase().includes(query) ||
          String(o.cliente || '').toLowerCase().includes(query) ||
          String(o.telefono || '').toLowerCase().includes(query) ||
          String(o.canalVenta || '').toLowerCase().includes(query) ||
          String(o.metodoPago || '').toLowerCase().includes(query) ||
          String(o.referenciaPago || '').toLowerCase().includes(query) ||
          itemsTxt.includes(query)
        );
      });
    }

    return { filtered, effectiveInPeriod, counts };
  }

  function renderSalesModule() {
    const rate = getActiveStoreRate();

    // Badge en pestaña: ventas efectivas del mes (con detalle de hoy en tooltip para evitar confusión de "0" al cambiar de día)
    const todayCount = (state.orders || []).filter(o => isSaleEffective(o) && matchesDatePeriod(o.fecha, 'today')).length;
    const monthCount = (state.orders || []).filter(o => isSaleEffective(o) && matchesDatePeriod(o.fecha, 'month')).length;
    const tabBadge = document.getElementById('admin-sales-today-count');
    if (tabBadge) {
      tabBadge.textContent = monthCount;
      tabBadge.title = `Ventas efectivas este mes: ${monthCount} · Hoy: ${todayCount}`;
    }

    const { filtered, counts } = getFilteredSalesList();

    const cAll = document.getElementById('sales-count-all');
    if (cAll) cAll.textContent = counts.all;
    const cDir = document.getElementById('sales-count-direct');
    if (cDir) cDir.textContent = counts.directa;
    const cWeb = document.getElementById('sales-count-web');
    if (cWeb) cWeb.textContent = counts.web;

    const periodBadge = document.getElementById('sales-period-badge');
    if (periodBadge) {
      periodBadge.textContent = getPeriodLabel(state.salesPeriod, state.salesCustomFrom, state.salesCustomTo);
    }

    // KPIs solo sobre ventas efectivas (nunca sumar anuladas en totales)
    const activeFiltered = filtered.filter(o => !isSaleVoided(o));
    const totalUSD = activeFiltered.reduce((s, o) => s + Number(o.totalUSD || 0), 0);
    const totalBs = totalUSD * rate;
    const delOrders = activeFiltered.filter(o => getOrderDeliveryUSD(o) > 0);
    const totalDelUSD = delOrders.reduce((s, o) => s + getOrderDeliveryUSD(o), 0);
    const totalDelBs = totalDelUSD * rate;
    const totalMerchUSD = activeFiltered.reduce((s, o) => s + computeSaleMerchandiseUSD(o), 0);
    const totalUnits = activeFiltered.reduce((s, o) => {
      const units = getSafeOrderItems(o).reduce((u, it) => u + Number(it.qty || it.quantity || 1), 0);
      return s + (units || 1);
    }, 0);
    const totalCostUSD = activeFiltered.reduce((s, o) => s + computeSaleCostUSD(o), 0);
    const totalProfitUSD = totalMerchUSD - totalCostUSD;
    const marginPct = totalMerchUSD > 0 ? ((totalProfitUSD / totalMerchUSD) * 100).toFixed(1) : '0';
    const avgTicket = activeFiltered.length > 0 ? (totalUSD / activeFiltered.length) : 0;

    const elTotalUsd = document.getElementById('sales-kpi-total-usd');
    if (elTotalUsd) elTotalUsd.textContent = `$${totalUSD.toFixed(2)}`;
    const elTotalBs = document.getElementById('sales-kpi-total-bs');
    if (elTotalBs) elTotalBs.textContent = `${formatBsVE(totalBs)} · ${activeFiltered.length} ${activeFiltered.length === 1 ? 'venta' : 'ventas'}`;

    const elUnits = document.getElementById('sales-kpi-units');
    if (elUnits) elUnits.textContent = totalUnits;
    const elAvg = document.getElementById('sales-kpi-avg-ticket');
    if (elAvg) elAvg.textContent = `Ticket prom: $${avgTicket.toFixed(2)}`;

    const elProfit = document.getElementById('sales-kpi-profit-usd');
    if (elProfit) elProfit.textContent = `$${totalProfitUSD.toFixed(2)}`;
    const elMargin = document.getElementById('sales-kpi-margin');
    if (elMargin) elMargin.textContent = `Margen mercancía: ${marginPct}%`;

    const elDelUsd = document.getElementById('sales-kpi-deliveries-usd');
    if (elDelUsd) elDelUsd.textContent = `$${totalDelUSD.toFixed(2)}`;
    const elDelSub = document.getElementById('sales-kpi-deliveries-sub');
    if (elDelSub) elDelSub.textContent = `${formatBsVE(totalDelBs)} · ${delOrders.length} ${delOrders.length === 1 ? 'delivery' : 'deliveries'}`;

    // Desglose por método de pago
    const methodsBox = document.getElementById('sales-kpi-methods');
    if (methodsBox) {
      const byAcc = { 'Pago Móvil': 0, 'Efectivo $': 0, 'Binance': 0, 'Zelle': 0 };
      activeFiltered.forEach(o => {
        const acc = normalizePaymentAccount(o.metodoPago);
        byAcc[acc] = (byAcc[acc] || 0) + Number(o.totalUSD || 0);
      });
      const nonZero = Object.entries(byAcc).filter(([, val]) => val > 0);
      if (nonZero.length === 0) {
        methodsBox.innerHTML = `<span style="color:var(--text-muted); font-weight:500;">Sin cobros en este período</span>`;
      } else {
        methodsBox.innerHTML = nonZero.map(([k, val]) =>
          `<div>${getPaymentIcon(k)}: <strong style="color:var(--text-main);">$${val.toFixed(2)}</strong></div>`
        ).join('');
      }
    }

    const tbody = document.getElementById('sales-table-body');
    const mobileBox = document.getElementById('sales-mobile-cards');
    if (!tbody || !mobileBox) return;

    if (filtered.length === 0) {
      const showMonthHint = state.salesPeriod === 'today' && monthCount > 0;
      const emptyMsg = `
        <div style="text-align:center; padding:32px 16px; color:var(--text-muted);">
          <div style="font-size:2.2rem; margin-bottom:8px;">🧾</div>
          <p style="font-weight:700; color:var(--text-main); margin-bottom:4px;">No hay ventas registradas en este período</p>
          <p style="font-size:0.84rem; margin-bottom:14px;">Registra tus ventas por WhatsApp, teléfono o en persona con el botón <strong>➕ Registrar Venta Directa</strong>.</p>
          <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
            <button type="button" class="btn-primary" data-action="empty-open-sale" style="padding:8px 18px; font-size:0.84rem;">➕ Registrar Venta</button>
            ${showMonthHint ? `<button type="button" class="btn-secondary" data-action="empty-switch-month" style="padding:8px 16px; font-size:0.84rem;">📅 Ver ${monthCount} ventas de Este Mes</button>` : ''}
          </div>
        </div>
      `;
      tbody.innerHTML = `<tr><td colspan="8">${emptyMsg}</td></tr>`;
      mobileBox.innerHTML = emptyMsg;
      [tbody, mobileBox].forEach(root => {
        const eb = root.querySelector('[data-action="empty-open-sale"]');
        if (eb) eb.addEventListener('click', () => openDirectSaleModal(null, 'pickup'));
        const mb = root.querySelector('[data-action="empty-switch-month"]');
        if (mb) mb.addEventListener('click', () => {
          const monthBtn = document.querySelector('.btn-sales-period[data-sales-period="month"]');
          if (monthBtn) monthBtn.click();
        });
      });
      return;
    }

    // Tabla para PC
    tbody.innerHTML = filtered.map(sale => {
      const voided = isSaleVoided(sale);
      const saleUsd = Number(sale.totalUSD || 0);
      const saleBs = Number(sale.totalBs) > 0 ? Number(sale.totalBs) : (saleUsd * rate);
      const delUsd = getOrderDeliveryUSD(sale);
      const merchUsd = computeSaleMerchandiseUSD(sale);
      const saleCost = computeSaleCostUSD(sale);
      const saleProfit = merchUsd - saleCost;
      const phoneErr = !!sale.telefonoError || isSheetFormulaError(sale.telefono);
      const cleanTel = cleanSheetText(sale.telefono);
      const itemsHtml = getSafeOrderItems(sale).map(it => {
        const q = Number(it.qty || it.quantity || 1);
        const p = Number(it.precio !== undefined ? it.precio : (it.precioUSD || 0));
        const tono = it.tono ? ` <em>(${escapeHtmlAdmin(it.tono)})</em>` : '';
        return `<div><strong>${q}x</strong> ${escapeHtmlAdmin(it.nombre)}${tono} <span style="color:var(--text-muted);">($${p.toFixed(2)})</span></div>`;
      }).join('') || '<span style="color:var(--text-muted);">Venta general</span>';

      return `
        <tr class="${voided ? 'sales-row-voided' : ''}">
          <td style="white-space:nowrap;">
            <strong>${formatDateVE(sale.fecha)}</strong>
            ${sale.hora ? `<div style="font-size:0.72rem; color:var(--text-muted);">${escapeHtmlAdmin(sale.hora)}</div>` : ''}
          </td>
          <td>
            <div class="order-id-badge" style="font-size:0.74rem; margin-bottom:4px; display:inline-block;">${escapeHtmlAdmin(sale.id)}</div>
            <div>${getChannelBadgeHTML(sale)}</div>
            ${delUsd > 0 ? `<div style="margin-top:3px;"><span class="order-delivery-pill" style="margin-left:0;">🛵 Delivery $${delUsd.toFixed(2)}</span></div>` : ''}
          </td>
          <td>
            <strong>${escapeHtmlAdmin(sale.cliente || 'Clienta')}</strong>
            ${cleanTel ? `<div style="font-size:0.74rem; color:var(--text-secondary);">📱 ${escapeHtmlAdmin(cleanTel)}</div>` : (phoneErr ? `<div style="margin-top:2px;"><span class="phone-fix-badge">⚠️ Teléfono por corregir</span></div>` : '')}
            ${sale.salon ? `<div style="font-size:0.72rem; color:var(--text-muted);">${escapeHtmlAdmin(sale.salon)}</div>` : ''}
          </td>
          <td style="font-size:0.82rem; max-width:260px;">${itemsHtml}</td>
          <td>
            <span class="sales-pay-pill">${getPaymentIcon(sale.metodoPago)}</span>
            ${sale.referenciaPago ? `<div style="font-size:0.72rem; color:var(--text-muted); margin-top:3px;">Ref: ${escapeHtmlAdmin(sale.referenciaPago)}</div>` : ''}
          </td>
          <td style="white-space:nowrap;">
            <strong style="color:var(--ty-primary); font-size:0.95rem;">${formatBsVE(saleBs)}</strong>
            <div style="font-size:0.74rem; color:var(--text-secondary);">Ref. $${saleUsd.toFixed(2)}${delUsd > 0 ? ` (incl. $${delUsd.toFixed(2)} del.)` : ''}</div>
          </td>
          <td style="white-space:nowrap;">
            <strong style="color:${voided ? 'var(--text-muted)' : '#10b981'};">${voided ? '$0.00' : `+$${saleProfit.toFixed(2)}`}</strong>
          </td>
          <td style="white-space:nowrap;">
            <div style="display:flex; gap:5px; flex-wrap:nowrap;">
              <button type="button" class="btn-secondary" style="padding:4px 8px; font-size:0.74rem;" data-sale-action="edit" data-sale-id="${escapeHtmlAdmin(sale.id)}" title="Editar factura / ajustar productos o delivery">✏️</button>
              <button type="button" class="btn-secondary" style="padding:4px 8px; font-size:0.74rem;" data-sale-action="receipt" data-sale-id="${escapeHtmlAdmin(sale.id)}" title="Ver / Imprimir Nota de Venta">📄</button>
              <button type="button" class="btn-whatsapp-outline" style="padding:4px 8px; font-size:0.74rem;" data-sale-action="wa" data-sale-id="${escapeHtmlAdmin(sale.id)}" title="Enviar comprobante por WhatsApp">📲</button>
              ${(!voided && sale.origen === 'directa') ? `<button type="button" class="btn-secondary" style="padding:4px 8px; font-size:0.74rem; color:#ef4444; border-color:rgba(239,68,68,0.35);" data-sale-action="void" data-sale-id="${escapeHtmlAdmin(sale.id)}" title="Anular venta y devolver stock">↩️</button>` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Tarjetas para Celular (cero scroll horizontal incómodo!)
    mobileBox.innerHTML = filtered.map(sale => {
      const voided = isSaleVoided(sale);
      const saleUsd = Number(sale.totalUSD || 0);
      const saleBs = Number(sale.totalBs) > 0 ? Number(sale.totalBs) : (saleUsd * rate);
      const delUsd = getOrderDeliveryUSD(sale);
      const merchUsd = computeSaleMerchandiseUSD(sale);
      const saleProfit = merchUsd - computeSaleCostUSD(sale);
      const phoneErr = !!sale.telefonoError || isSheetFormulaError(sale.telefono);
      const cleanTel = cleanSheetText(sale.telefono);
      const itemsHtml = getSafeOrderItems(sale).map(it => {
        const q = Number(it.qty || it.quantity || 1);
        const p = Number(it.precio !== undefined ? it.precio : (it.precioUSD || 0));
        const tono = it.tono ? ` (${escapeHtmlAdmin(it.tono)})` : '';
        return `<div>• <strong>${q}x</strong> ${escapeHtmlAdmin(it.nombre)}${tono} — $${(q * p).toFixed(2)}</div>`;
      }).join('') || '<div>• Venta general</div>';

      return `
        <div class="sales-mobile-card ${voided ? 'sales-row-voided' : ''}">
          <div class="sales-mobile-card-top">
            <div>
              <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap; margin-bottom:4px;">
                <span class="order-id-badge" style="font-size:0.72rem;">${escapeHtmlAdmin(sale.id)}</span>
                ${getChannelBadgeHTML(sale)}
                ${delUsd > 0 ? `<span class="order-delivery-pill" style="margin-left:0;">🛵 $${delUsd.toFixed(2)}</span>` : ''}
              </div>
              <strong style="font-size:0.96rem; color:var(--text-main);">${escapeHtmlAdmin(sale.cliente || 'Clienta')}</strong>
              <div style="font-size:0.75rem; color:var(--text-muted);">
                📅 ${formatDateVE(sale.fecha)}${sale.hora ? ' · ' + escapeHtmlAdmin(sale.hora) : ''}${cleanTel ? ' · 📱 ' + escapeHtmlAdmin(cleanTel) : ''}
              </div>
              ${phoneErr ? `<div style="margin-top:3px;"><span class="phone-fix-badge">⚠️ Teléfono por corregir</span></div>` : ''}
            </div>
            <div style="text-align:right; flex-shrink:0;">
              <div style="font-size:1.02rem; font-weight:800; color:var(--ty-primary);">${formatBsVE(saleBs)}</div>
              <div style="font-size:0.74rem; color:var(--text-secondary);">Ref. $${saleUsd.toFixed(2)}</div>
            </div>
          </div>

          <div class="sales-mobile-card-items">
            ${itemsHtml}
            ${delUsd > 0 ? `<div style="color:#b45309; font-weight:700; margin-top:3px;">🛵 Delivery: ${formatBsVE(delUsd * rate)} (Ref. $${delUsd.toFixed(2)})</div>` : ''}
          </div>

          <div class="sales-mobile-card-meta">
            <span class="sales-pay-pill">${getPaymentIcon(sale.metodoPago)}${sale.referenciaPago ? ` · #${escapeHtmlAdmin(sale.referenciaPago)}` : ''}</span>
            <span style="color:${voided ? 'var(--text-muted)' : '#10b981'}; font-weight:700;">
              ${voided ? 'Anulada' : `Ganancia: +$${saleProfit.toFixed(2)}`}
            </span>
          </div>

          <div class="sales-mobile-card-actions">
            <button type="button" class="btn-secondary" style="flex:1; justify-content:center; padding:6px 8px; font-size:0.78rem; font-weight:700;" data-sale-action="edit" data-sale-id="${escapeHtmlAdmin(sale.id)}">✏️ Editar</button>
            <button type="button" class="btn-secondary" style="flex:1; justify-content:center; padding:6px 8px; font-size:0.78rem;" data-sale-action="receipt" data-sale-id="${escapeHtmlAdmin(sale.id)}">📄 Nota</button>
            <button type="button" class="btn-whatsapp-outline" style="flex:1; justify-content:center; padding:6px 8px; font-size:0.78rem;" data-sale-action="wa" data-sale-id="${escapeHtmlAdmin(sale.id)}">📲 WA</button>
            ${(!voided && sale.origen === 'directa') ? `<button type="button" class="btn-secondary" style="padding:6px 8px; font-size:0.78rem; color:#ef4444; border-color:rgba(239,68,68,0.35);" data-sale-action="void" data-sale-id="${escapeHtmlAdmin(sale.id)}" title="Anular">↩️</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    // Wire actions for both desktop & mobile containers
    [tbody, mobileBox].forEach(root => {
      root.querySelectorAll('[data-sale-action]').forEach(btn => {
        btn.addEventListener('click', () => {
          const action = btn.dataset.saleAction;
          const saleId = btn.dataset.saleId;
          const sale = (state.orders || []).find(o => o.id === saleId);
          if (!sale) return;
          if (action === 'edit') {
            openDirectSaleModal(sale);
          } else if (action === 'receipt') {
            showQuoteModal(Object.assign({}, sale, { isSaleReceipt: true }));
          } else if (action === 'wa') {
            sendSaleWhatsAppReceipt(sale);
          } else if (action === 'void') {
            voidDirectSale(sale.id);
          }
        });
      });
    });
  }

  function sendSaleWhatsAppReceipt(sale) {
    const rate = getActiveStoreRate();
    const totalUsd = Number(sale.totalUSD || 0);
    const totalBs = Number(sale.totalBs) > 0 ? Number(sale.totalBs) : (totalUsd * rate);
    const delUsd = getOrderDeliveryUSD(sale);
    const descUsd = Number(sale.descuentoUSD || 0);
    const subUsd = Number(sale.subtotalUSD !== undefined ? sale.subtotalUSD : Math.max(0, totalUsd - delUsd + descUsd));
    const lines = getSafeOrderItems(sale).map(it => {
      const q = Number(it.qty || it.quantity || 1);
      const p = Number(it.precio !== undefined ? it.precio : (it.precioUSD || 0));
      const lineBs = q * p * rate;
      const tono = it.tono ? ` (${it.tono})` : '';
      return `• ${q}x ${it.nombre}${tono} — ${formatBsVE(lineBs)} (Ref. $${(q * p).toFixed(2)})`;
    }).join('\n');

    const breakdownLines =
      (delUsd > 0 || descUsd > 0)
        ? `🛍️ *Subtotal Productos:* ${formatBsVE(subUsd * rate)} (Ref. $${subUsd.toFixed(2)})\n` +
          (descUsd > 0 ? `🏷️ *Descuento:* -${formatBsVE(descUsd * rate)} (-$${descUsd.toFixed(2)})\n` : '') +
          (delUsd > 0 ? `🛵 *Delivery${sale.deliveryKm ? ` (${sale.deliveryKm} km)` : ''}:* ${formatBsVE(delUsd * rate)} (Ref. $${delUsd.toFixed(2)})\n${sale.direccion ? `📍 *Dirección:* ${sale.direccion}\n` : ''}` : '')
        : '';

    const msg =
      `✨ *TIENDAS YOLO® — COMPROBANTE DE COMPRA*\n` +
      `🧾 *Folio:* ${sale.id}\n` +
      `📅 *Fecha:* ${formatDateVE(sale.fecha)}\n` +
      `👤 *Clienta:* ${sale.cliente || 'Clienta'}\n\n` +
      `🛍️ *Detalle:*\n${lines}\n\n` +
      `${breakdownLines}` +
      `💎 *Total Cobrado:* ${formatBsVE(totalBs)} (Ref. $${totalUsd.toFixed(2)})\n` +
      `💳 *Método de pago:* ${normalizePaymentAccount(sale.metodoPago)}${sale.referenciaPago ? ` (Ref: ${sale.referenciaPago})` : ''}\n\n` +
      `_¡Gracias por tu compra en Tiendas Yolo® Maracaibo!_ 🌸`;

    let phone = String(cleanSheetText(sale.telefono) || '').replace(/\D/g, '');
    if (phone) {
      if (!phone.startsWith('58')) phone = '58' + phone.replace(/^0+/, '');
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    }
  }

  function voidDirectSale(saleId) {
    const sale = (state.orders || []).find(o => o.id === saleId);
    if (!sale || isSaleVoided(sale)) return;
    const msg = `¿Anular la venta #${sale.id} de ${sale.cliente} ($${Number(sale.totalUSD || 0).toFixed(2)})?\n\n` +
      `• Se devolverá el stock al inventario automáticamente.\n` +
      `• Se revertirá el ingreso en tu Caja y Libro Diario.`;
    if (!confirm(msg)) return;

    sale.estado = 'Cancelado';
    sale.anulada = true;
    sale.fechaAnulacion = getLocalDateISO();

    // Devolver stock al inventario
    const stockUpdates = [];
    getSafeOrderItems(sale).forEach(it => {
      if (it.id) {
        const prod = (state.products || []).find(p => p.id === it.id);
        if (prod) {
          prod.stockActual = Number(prod.stockActual || 0) + Number(it.qty || it.quantity || 1);
          stockUpdates.push({ productId: prod.id, newStock: prod.stockActual });
        }
      }
    });

    // Eliminar ingreso vinculado de Caja / Libro Diario (local + nube)
    syncOrderFinanceEntry(sale, true);

    // Ajustar historial de clienta si existía
    if (sale.cliente) {
      const cleanPhone = String(sale.telefono || '').replace(/\D/g, '');
      const client = (state.clients || []).find(c =>
        (cleanPhone && String(c.telefono || '').replace(/\D/g, '') === cleanPhone) ||
        (c.nombre && c.nombre.toLowerCase() === sale.cliente.toLowerCase())
      );
      if (client) {
        client.totalPedidos = Math.max(0, Number(client.totalPedidos || 1) - 1);
        client.totalCompradoUSD = Math.max(0, Number(client.totalCompradoUSD || 0) - Number(sale.totalUSD || 0));
      }
    }

    saveState();
    renderAllAdminModules();
    showToast(`↩️ Venta #${sale.id} anulada · Stock devuelto al inventario y Caja actualizada.`, 'info');

    if (state.config.sheetsApiUrl) {
      Promise.all([
        syncWithSheets('update_order_status', { orderId: sale.id, newStatus: 'Cancelado' }, true),
        ...stockUpdates.map(u => syncWithSheets('update_stock', u, true))
      ]).catch(() => {});
    }
  }

  function exportFilteredSalesCSV() {
    const rate = getActiveStoreRate();
    const { filtered } = getFilteredSalesList();
    const activeOnly = filtered.filter(o => !isSaleVoided(o));
    if (activeOnly.length === 0) {
      showToast('No hay ventas efectivas en este período para exportar.', 'info');
      return;
    }
    const rows = [
      ['Folio', 'Fecha', 'Canal', 'Clienta', 'Telefono', 'Productos', 'Unidades', 'Metodo_Pago', 'Referencia', 'Total_Ref_USD', 'Total_Bs', 'Costo_Est_USD', 'Ganancia_Est_USD', 'Estado']
    ].concat(activeOnly.map(o => {
      const units = getSafeOrderItems(o).reduce((u, it) => u + Number(it.qty || it.quantity || 1), 0) || 1;
      const itemsStr = getSafeOrderItems(o).map(it => `${it.qty || it.quantity || 1}x ${it.nombre}${it.tono ? ' (' + it.tono + ')' : ''}`).join('; ');
      const cost = computeSaleCostUSD(o);
      const total = Number(o.totalUSD || 0);
      return [
        o.id,
        formatDateVE(o.fecha),
        o.canalVenta || (o.origen === 'directa' ? 'Directa' : 'Tienda Web'),
        o.cliente || '',
        o.telefono || '',
        itemsStr,
        units,
        normalizePaymentAccount(o.metodoPago),
        o.referenciaPago || '',
        total.toFixed(2),
        (total * rate).toFixed(2),
        cost.toFixed(2),
        (total - cost).toFixed(2),
        o.estado || 'Entregado'
      ];
    }));
    const periodSlug = state.salesPeriod || 'ventas';
    exportToCSV(`Tiendas_Yolo_Ventas_${periodSlug}_${getLocalDateISO()}.csv`, rows);
    showToast(`📥 Exportadas ${activeOnly.length} ventas efectivas a CSV.`, 'success');
  }

  // ---- MODAL: REGISTRAR VENTA DIRECTA ----
  function populateDirectSaleClients() {
    const sel = document.getElementById('ds-client-select');
    if (!sel) return;
    sel.innerHTML = '<option value="">-- Nueva clienta / Escribir abajo --</option>';
    (state.clients || []).forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id || c.telefono || c.nombre;
      const salon = c.salonNegocio ? ` · ${c.salonNegocio}` : '';
      opt.textContent = `${c.nombre || 'Clienta'}${c.telefono ? ` (${c.telefono})` : ''}${salon}`;
      sel.appendChild(opt);
    });
  }

  function populateDirectSaleProducts(filterQuery = '') {
    const sel = document.getElementById('ds-prod-select');
    if (!sel) return;
    const q = filterQuery.trim().toLowerCase();
    const list = (state.products || []).filter(p => {
      if (!p || !p.nombre) return false;
      if (!q) return true;
      return (
        p.nombre.toLowerCase().includes(q) ||
        String(p.sku || '').toLowerCase().includes(q) ||
        String(p.categoria || '').toLowerCase().includes(q)
      );
    });

    if (list.length === 0) {
      sel.innerHTML = '<option value="">No se encontraron productos con ese filtro</option>';
      handleDirectSaleProductChange();
      return;
    }

    sel.innerHTML = list.map(p => {
      const stockNum = Number(p.stockActual || 0);
      const stockLabel = stockNum <= 0 ? 'AGOTADO' : `Stock: ${stockNum}`;
      const pr = computePublicBcvPrice(p.precioUSD);
      return `<option value="${escapeHtmlAdmin(p.id)}" data-price="${pr.baseUsd}" data-base="${pr.baseUsd}" data-cost="${Number(p.costoUSD || 0)}" data-stock="${stockNum}">
        ${escapeHtmlAdmin(p.nombre)} — ${formatBsVE(pr.bsAmount)} (Ref. $${pr.baseUsd.toFixed(2)} · ${stockLabel})
      </option>`;
    }).join('');

    handleDirectSaleProductChange();
  }

  function handleDirectSaleProductChange() {
    const sel = document.getElementById('ds-prod-select');
    const priceInput = document.getElementById('ds-prod-price');
    const toneWrap = document.getElementById('ds-tone-wrap');
    const toneSel = document.getElementById('ds-tone-select');
    if (!sel) return;

    const prod = (state.products || []).find(p => p.id === sel.value);
    if (prod) {
      const pr = computePublicBcvPrice(prod.precioUSD);
      if (priceInput) priceInput.value = pr.publishedBcv.toFixed(2);
      if (toneWrap && toneSel) {
        if (Array.isArray(prod.colores) && prod.colores.length > 0) {
          toneSel.innerHTML = prod.colores.map(c => `<option value="${escapeHtmlAdmin(c.nombre)}">${escapeHtmlAdmin(c.nombre)}</option>`).join('');
          toneWrap.style.display = 'block';
        } else {
          toneSel.innerHTML = '';
          toneWrap.style.display = 'none';
        }
      }
    } else {
      if (priceInput) priceInput.value = '';
      if (toneWrap) toneWrap.style.display = 'none';
    }
  }

  let dsOriginalOrderSnapshot = null;

  function setDirectSaleDeliveryMode(mode, options = {}) {
    const isDel = mode === 'delivery-maracaibo';
    const modeInput = document.getElementById('ds-delivery-mode');
    const pickupBtn = document.getElementById('btn-ds-mode-pickup');
    const delBtn = document.getElementById('btn-ds-mode-delivery');
    const delBox = document.getElementById('ds-delivery-details-box');
    const feeInp = document.getElementById('ds-delivery-fee-usd');
    const statusSel = document.getElementById('ds-order-status');

    if (modeInput) modeInput.value = isDel ? 'delivery-maracaibo' : 'pickup';
    if (pickupBtn) pickupBtn.classList.toggle('active', !isDel);
    if (delBtn) delBtn.classList.toggle('active', isDel);
    if (delBox) delBox.style.display = isDel ? 'flex' : 'none';

    if (!isDel && !options.preserveFee && feeInp) {
      feeInp.value = '0.00';
    }
    if (!options.preserveStatus && statusSel && !document.getElementById('ds-edit-order-id')?.value) {
      statusSel.value = isDel ? 'Confirmado' : 'Entregado';
    }

    if (isDel) {
      const coordsVal = document.getElementById('ds-delivery-coords')?.value || '';
      const parsed = parseCoordinatesString(coordsVal);
      const feeVal = parseFloat(String(feeInp?.value || '0').replace(',', '.')) || 0;
      setTimeout(() => {
        renderYummyMap('modal', 'ds-yummy-map', parsed, {
          interactive: true,
          label: document.getElementById('ds-delivery-address')?.value || 'Destino Delivery',
          feeUsd: feeVal,
          onPick: (picked) => applyDirectSaleGpsCoords(picked, 'Pin fijado en el mapa', true)
        });
      }, 60);
    }

    updateDirectSaleSummary();
  }

  function applyDirectSaleGpsCoords(coords, label = 'Ubicación detectada', updateFee = true) {
    if (!coords) return;
    const km = calculateDistanceKm(STORE_LOCATION.lat, STORE_LOCATION.lng, coords.lat, coords.lng);
    const suggestedFee = getDeliveryFeeByKm(km);
    const rate = getActiveStoreRate();
    const coordsInp = document.getElementById('ds-delivery-coords');
    const kmInp = document.getElementById('ds-delivery-km');
    const feeInp = document.getElementById('ds-delivery-fee-usd');
    const badgeTxt = document.getElementById('ds-gps-badge-text');

    if (coordsInp) coordsInp.value = `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
    if (kmInp) kmInp.value = String(km);
    if (updateFee && feeInp) {
      feeInp.value = suggestedFee.toFixed(2);
    }
    const activeFee = parseFloat(String(feeInp?.value || suggestedFee).replace(',', '.')) || suggestedFee;
    if (badgeTxt) {
      badgeTxt.innerHTML = `🛵 <strong>${km} km</strong> (${escapeHtmlAdmin(label)}) · Tarifa sugerida: <strong>$${suggestedFee.toFixed(2)}</strong> (${formatBsVE(suggestedFee * rate)})`;
    }

    renderYummyMap('modal', 'ds-yummy-map', coords, {
      interactive: true,
      label: document.getElementById('ds-delivery-address')?.value || label,
      feeUsd: activeFee,
      onPick: (picked) => applyDirectSaleGpsCoords(picked, 'Pin ajustado en el mapa', true)
    });

    updateDirectSaleSummary();
  }

  async function calculateDirectSaleGpsFromInput(autoFillFee = true) {
    const coordsInp = document.getElementById('ds-delivery-coords');
    const badgeTxt = document.getElementById('ds-gps-badge-text');
    const raw = (coordsInp?.value || '').trim();
    if (!raw) {
      showToast('Pega un enlace de Google Maps o coordenadas (Lat, Lng), o toca en el mapa.', 'info');
      return;
    }

    const direct = parseCoordinatesString(raw);
    if (direct) {
      applyDirectSaleGpsCoords(direct, 'Coordenadas GPS', autoFillFee);
      showToast('📍 Ruta y distancia calculadas con éxito.', 'success');
      return;
    }

    if (isShortGoogleMapsUrl(raw)) {
      if (badgeTxt) badgeTxt.innerHTML = '🛰️ <em>Resolviendo enlace corto de Google Maps...</em>';
      const resolved = await resolveShortGoogleMapsUrlAdmin(raw);
      if (resolved) {
        applyDirectSaleGpsCoords(resolved, 'Google Maps', autoFillFee);
        showToast('📍 Enlace de Google Maps resuelto y ruta trazada.', 'success');
      } else {
        if (badgeTxt) badgeTxt.innerHTML = '⚠️ No se pudo expandir el link corto. Toca el destino en el mapa o elige la zona arriba.';
        showToast('No se pudo leer el enlace corto; marca el destino en el mapa o elige la zona.', 'info');
      }
      return;
    }

    if (badgeTxt) badgeTxt.innerHTML = '💡 Formato no reconocido. Pega un link de Google Maps, coordenadas (10.64, -71.61) o toca el mapa.';
  }

  function updateDirectSaleSummary() {
    const rate = getActiveStoreRate();
    const isDel = (document.getElementById('ds-delivery-mode')?.value || 'pickup') === 'delivery-maracaibo';
    const subtotalUSD = currentSaleItems.reduce((s, it) => s + (Number(it.precio || 0) * Number(it.qty || 1)), 0);
    const discountUSD = Math.max(0, parseFloat(String(document.getElementById('ds-discount-usd')?.value || '0').replace(',', '.')) || 0);
    const deliveryUSD = isDel
      ? Math.max(0, parseFloat(String(document.getElementById('ds-delivery-fee-usd')?.value || '0').replace(',', '.')) || 0)
      : 0;
    const kmVal = parseFloat(String(document.getElementById('ds-delivery-km')?.value || '0')) || 0;

    const merchNetUSD = Math.max(0, subtotalUSD - discountUSD);
    const totalUSD = merchNetUSD + deliveryUSD;
    const subtotalBs = subtotalUSD * rate;
    const discountBs = discountUSD * rate;
    const deliveryBs = deliveryUSD * rate;
    const totalBs = totalUSD * rate;

    const totalUnits = currentSaleItems.reduce((s, it) => s + Number(it.qty || 1), 0);
    const totalCost = currentSaleItems.reduce((s, it) => s + (Number(it.costo || 0) * Number(it.qty || 1)), 0);
    // Ganancia de mercancía (no se infla con el flete de delivery)
    const profit = merchNetUSD - totalCost;

    const delBsHint = document.getElementById('ds-delivery-fee-bs');
    if (delBsHint) delBsHint.textContent = formatBsVE(deliveryBs);

    const elSub = document.getElementById('ds-summary-subtotal');
    if (elSub) elSub.textContent = `${formatBsVE(subtotalBs)} (Ref. $${subtotalUSD.toFixed(2)})`;

    const discRow = document.getElementById('ds-summary-discount-row');
    const elDisc = document.getElementById('ds-summary-discount');
    if (discRow) discRow.style.display = discountUSD > 0 ? 'flex' : 'none';
    if (elDisc) elDisc.textContent = `-${formatBsVE(discountBs)} (-$${discountUSD.toFixed(2)})`;

    const delRow = document.getElementById('ds-summary-delivery-row');
    const delLbl = document.getElementById('ds-summary-delivery-label');
    const elDel = document.getElementById('ds-summary-delivery');
    if (delRow) delRow.style.display = (isDel || deliveryUSD > 0) ? 'flex' : 'none';
    if (delLbl) delLbl.textContent = `🛵 Delivery Maracaibo${kmVal > 0 ? ` (${kmVal} km)` : ''}:`;
    if (elDel) elDel.textContent = `${formatBsVE(deliveryBs)} (Ref. $${deliveryUSD.toFixed(2)})`;

    const elBs = document.getElementById('ds-summary-bs');
    if (elBs) elBs.textContent = formatBsVE(totalBs);
    const elUsd = document.getElementById('ds-summary-usd');
    if (elUsd) elUsd.textContent = `Ref. $${totalUSD.toFixed(2)}`;
    const elUnits = document.getElementById('ds-summary-units');
    if (elUnits) elUnits.textContent = totalUnits;
    const elCost = document.getElementById('ds-summary-cost');
    if (elCost) elCost.textContent = `$${totalCost.toFixed(2)}`;
    const elProf = document.getElementById('ds-summary-profit');
    if (elProf) elProf.textContent = `${profit >= 0 ? '+' : ''}$${profit.toFixed(2)}`;
  }

  function renderDirectSaleItems() {
    const box = document.getElementById('ds-items-list');
    if (!box) return;

    if (currentSaleItems.length === 0) {
      box.innerHTML = `<div class="ds-empty-items">Aún no has añadido productos a esta venta. Selecciona uno arriba y pulsa <strong>➕ Añadir</strong>.</div>`;
      updateDirectSaleSummary();
      return;
    }

    const rate = getActiveStoreRate();
    box.innerHTML = currentSaleItems.map((it, idx) => {
      const qty = Math.max(1, Number(it.qty || 1));
      const price = Math.max(0, Number(it.precio || 0));
      const sub = price * qty;
      const subBs = sub * rate;
      const tonoTxt = it.tono ? ` · Tono: ${escapeHtmlAdmin(it.tono)}` : '';
      const stockTag = it.id ? 'Descuenta stock' : 'Artículo manual';
      return `
        <div class="ds-item-row">
          <div class="ds-item-info" style="min-width:0; flex:1;">
            <div class="ds-item-title">${escapeHtmlAdmin(it.nombre)}${tonoTxt}</div>
            <div class="ds-item-sub">${stockTag}</div>
            <div class="ds-item-edit-controls">
              <label>Cant:
                <input type="number" class="ds-inline-input qty-inp" data-ds-edit-qty="${idx}" min="1" step="1" value="${qty}">
              </label>
              <label>P. Unit ($):
                <input type="number" class="ds-inline-input" data-ds-edit-price="${idx}" min="0" step="0.01" value="${price.toFixed(2)}">
              </label>
            </div>
          </div>
          <div class="ds-item-right">
            <div class="ds-item-total">${formatBsVE(subBs)}<div style="font-size:0.72rem; font-weight:600; color:var(--text-secondary);">Ref. $${sub.toFixed(2)}</div></div>
            <button type="button" class="btn-micro" data-ds-remove="${idx}" style="color:#ef4444; background:rgba(239,68,68,0.1);" title="Quitar">✕</button>
          </div>
        </div>
      `;
    }).join('');

    box.querySelectorAll('[data-ds-edit-qty]').forEach(inp => {
      inp.addEventListener('change', () => {
        const idx = Number(inp.dataset.dsEditQty);
        const nextQty = Math.max(1, parseInt(inp.value || '1', 10) || 1);
        if (currentSaleItems[idx]) {
          currentSaleItems[idx].qty = nextQty;
          currentSaleItems[idx].quantity = nextQty;
          renderDirectSaleItems();
        }
      });
    });

    box.querySelectorAll('[data-ds-edit-price]').forEach(inp => {
      inp.addEventListener('change', () => {
        const idx = Number(inp.dataset.dsEditPrice);
        const nextPrice = Math.max(0, parseFloat(String(inp.value || '0').replace(',', '.')) || 0);
        if (currentSaleItems[idx]) {
          currentSaleItems[idx].precio = nextPrice;
          currentSaleItems[idx].precioUSD = nextPrice;
          renderDirectSaleItems();
        }
      });
    });

    box.querySelectorAll('[data-ds-remove]').forEach(btn => {
      btn.addEventListener('click', () => {
        currentSaleItems.splice(Number(btn.dataset.dsRemove), 1);
        renderDirectSaleItems();
      });
    });

    updateDirectSaleSummary();
  }

  function openDirectSaleModal(orderToEdit = null, presetDeliveryMode = 'pickup') {
    const modal = document.getElementById('modal-direct-sale');
    const form = document.getElementById('form-direct-sale');
    if (!modal || !form) return;

    // Proteger contra llamadas directas desde addEventListener('click', openDirectSaleModal)
    const editingOrder = (orderToEdit && typeof orderToEdit === 'object' && orderToEdit.id && !(orderToEdit instanceof Event))
      ? orderToEdit
      : null;

    dsOriginalOrderSnapshot = editingOrder ? JSON.parse(JSON.stringify(editingOrder)) : null;
    currentSaleItems = [];
    form.reset();

    const editIdEl = document.getElementById('ds-edit-order-id');
    const titleEl = document.getElementById('ds-modal-title');
    const submitBtn = document.getElementById('btn-submit-direct-sale');
    const noteEl = document.getElementById('ds-auto-sync-note');
    const filterInput = document.getElementById('ds-prod-filter');
    const customBox = document.getElementById('ds-custom-item-box');
    const badgeTxt = document.getElementById('ds-gps-badge-text');

    if (filterInput) filterInput.value = '';
    if (customBox) customBox.style.display = 'none';

    populateDirectSaleClients();
    populateDirectSaleProducts('');

    if (editingOrder) {
      if (editIdEl) editIdEl.value = editingOrder.id;
      if (titleEl) titleEl.textContent = `✏️ Editar Factura / Pedido #${editingOrder.id}`;
      if (submitBtn) submitBtn.textContent = '💾 Guardar Cambios en Factura';
      if (noteEl) noteEl.textContent = '✏️ Al guardar cambios: se ajusta el stock por diferencia, se actualiza la factura en Google Sheets y se recalcula tu Caja sin duplicar registros.';

      const fechaIso = parseLocalDate(editingOrder.fecha) ? getLocalDateISO(parseLocalDate(editingOrder.fecha)) : getLocalDateISO();
      const dateInput = document.getElementById('ds-date');
      if (dateInput) dateInput.value = fechaIso;
      if (document.getElementById('ds-client-name')) document.getElementById('ds-client-name').value = editingOrder.cliente || '';
      if (document.getElementById('ds-client-phone')) document.getElementById('ds-client-phone').value = cleanSheetText(editingOrder.telefono || '');
      if (document.getElementById('ds-client-salon')) document.getElementById('ds-client-salon').value = editingOrder.salon || '';

      const chSel = document.getElementById('ds-channel');
      if (chSel) {
        const chVal = editingOrder.canalVenta || (editingOrder.origen === 'directa' ? 'WhatsApp' : 'Tienda Web');
        const hasOpt = Array.from(chSel.options).some(o => o.value === chVal);
        chSel.value = hasOpt ? chVal : 'Otro';
      }

      const paySel = document.getElementById('ds-payment-method');
      if (paySel) paySel.value = normalizePaymentAccount(editingOrder.metodoPago || 'Pago Móvil');
      if (document.getElementById('ds-payment-ref')) document.getElementById('ds-payment-ref').value = editingOrder.referenciaPago || '';
      if (document.getElementById('ds-discount-usd')) document.getElementById('ds-discount-usd').value = Number(editingOrder.descuentoUSD || 0).toFixed(2);
      const stSel = document.getElementById('ds-order-status');
      if (stSel) stSel.value = editingOrder.estado || 'Confirmado';

      const cleanNote = String(editingOrder.notas || '').replace(/^\[VENTA DIRECTA[^\]]*\]\s*/i, '').trim();
      if (document.getElementById('ds-notes')) document.getElementById('ds-notes').value = cleanNote;

      // Cargar ítems
      currentSaleItems = getSafeOrderItems(editingOrder).map(it => {
        let matchedProd = it.id ? (state.products || []).find(p => p.id === it.id) : null;
        if (!matchedProd && it.nombre) {
          matchedProd = (state.products || []).find(p => p.nombre && it.nombre.toLowerCase().includes(p.nombre.toLowerCase()));
        }
        const unitPrice = Number(it.precio !== undefined ? it.precio : (it.precioUSD || 0));
        const qty = Math.max(1, Number(it.qty || it.quantity || 1));
        return {
          id: it.id || (matchedProd ? matchedProd.id : null),
          sku: it.sku || (matchedProd ? matchedProd.sku : 'MANUAL'),
          nombre: it.nombre || 'Producto',
          tono: it.tono || '',
          precio: unitPrice,
          precioUSD: unitPrice,
          costo: Number(it.costo !== undefined ? it.costo : (matchedProd ? matchedProd.costoUSD : 0)),
          qty,
          quantity: qty
        };
      });

      // Cargar modalidad Delivery / Pickup
      const hasDel = isOrderDelivery(editingOrder);
      const delFee = getOrderDeliveryUSD(editingOrder);
      const kmVal = Number(editingOrder.deliveryKm || editingOrder.deliveryDistanceKm || 0) || '';
      if (document.getElementById('ds-delivery-address')) document.getElementById('ds-delivery-address').value = editingOrder.direccion || '';
      if (document.getElementById('ds-delivery-coords')) document.getElementById('ds-delivery-coords').value = editingOrder.deliveryCoords || '';
      if (document.getElementById('ds-delivery-km')) document.getElementById('ds-delivery-km').value = kmVal ? String(kmVal) : '';
      if (document.getElementById('ds-delivery-fee-usd')) document.getElementById('ds-delivery-fee-usd').value = delFee.toFixed(2);
      if (badgeTxt) {
        badgeTxt.innerHTML = kmVal
          ? `🛵 <strong>${kmVal} km</strong> · Delivery actual: <strong>$${delFee.toFixed(2)}</strong> (${formatBsVE(delFee * getActiveStoreRate())})`
          : '📍 Toca el mapa, selecciona una zona o pega el link de WhatsApp para calcular la ruta.';
      }

      renderDirectSaleItems();
      modal.style.display = 'flex';
      setDirectSaleDeliveryMode(hasDel ? 'delivery-maracaibo' : 'pickup', { preserveFee: true, preserveStatus: true });
    } else {
      if (editIdEl) editIdEl.value = '';
      if (titleEl) titleEl.textContent = '🧾 Registrar Venta / Pedido Manual';
      if (submitBtn) submitBtn.textContent = '✅ Confirmar y Guardar Venta';
      if (noteEl) noteEl.textContent = '✅ Al guardar: descuenta el stock del inventario, cuadra el monto exacto en tu Caja/Libro Diario, guarda ruta/delivery y respalda en Google Sheets.';

      const dateInput = document.getElementById('ds-date');
      if (dateInput) dateInput.value = getLocalDateISO();
      if (document.getElementById('ds-delivery-address')) document.getElementById('ds-delivery-address').value = '';
      if (document.getElementById('ds-delivery-coords')) document.getElementById('ds-delivery-coords').value = '';
      if (document.getElementById('ds-delivery-km')) document.getElementById('ds-delivery-km').value = '';
      if (document.getElementById('ds-delivery-fee-usd')) document.getElementById('ds-delivery-fee-usd').value = '0.00';
      if (document.getElementById('ds-discount-usd')) document.getElementById('ds-discount-usd').value = '0';
      if (badgeTxt) badgeTxt.innerHTML = '📍 Toca el mapa, selecciona una zona o pega el link de WhatsApp para calcular la ruta.';

      renderDirectSaleItems();
      modal.style.display = 'flex';
      const initialMode = (typeof presetDeliveryMode === 'string' && presetDeliveryMode === 'delivery-maracaibo')
        ? 'delivery-maracaibo'
        : 'pickup';
      setDirectSaleDeliveryMode(initialMode);
    }

    updateProductBcvLivePreview();
  }

  function handleAddDirectSaleCatalogItem() {
    const sel = document.getElementById('ds-prod-select');
    const qtyEl = document.getElementById('ds-prod-qty');
    const priceEl = document.getElementById('ds-prod-price');
    const toneWrap = document.getElementById('ds-tone-wrap');
    const toneSel = document.getElementById('ds-tone-select');
    if (!sel || !sel.value) {
      showToast('Selecciona un producto válido del inventario.', 'error');
      return;
    }

    const prod = (state.products || []).find(p => p.id === sel.value);
    if (!prod) return;

    const qty = Math.max(1, parseInt(qtyEl ? qtyEl.value : '1', 10) || 1);
    const customPrice = parseFloat(String(priceEl ? priceEl.value : '').replace(',', '.'));
    const unitPrice = !isNaN(customPrice) && customPrice >= 0 ? customPrice : Number(prod.precioUSD || 0);
    const tono = (toneWrap && toneWrap.style.display !== 'none' && toneSel && toneSel.value) ? toneSel.value : '';

    // En modo edición, sumar al stock disponible las unidades que ya pertenecían a esta factura
    let prevHeldQty = 0;
    if (dsOriginalOrderSnapshot && !isSaleVoided(dsOriginalOrderSnapshot)) {
      prevHeldQty = (dsOriginalOrderSnapshot.items || [])
        .filter(i => i.id === prod.id)
        .reduce((s, i) => s + Number(i.qty || i.quantity || 1), 0);
    }

    const alreadyInCart = currentSaleItems
      .filter(i => i.id === prod.id)
      .reduce((s, i) => s + Number(i.qty || 1), 0);
    const availablePool = Number(prod.stockActual || 0) + prevHeldQty;

    if (availablePool < alreadyInCart + qty) {
      showToast(`Stock insuficiente para "${prod.nombre}". Disponible: ${availablePool} (en esta factura ya tienes ${alreadyInCart}).`, 'error');
      return;
    }

    const existing = currentSaleItems.find(i => i.id === prod.id && (i.tono || '') === tono && Math.abs(i.precio - unitPrice) < 0.005);
    if (existing) {
      existing.qty += qty;
      existing.quantity = existing.qty;
    } else {
      currentSaleItems.push({
        id: prod.id,
        sku: prod.sku || '',
        nombre: prod.nombre,
        tono,
        precio: unitPrice,
        precioUSD: unitPrice,
        costo: Number(prod.costoUSD || 0),
        qty,
        quantity: qty
      });
    }

    if (qtyEl) qtyEl.value = 1;
    renderDirectSaleItems();
  }

  function handleAddDirectSaleCustomItem() {
    const nameEl = document.getElementById('ds-custom-name');
    const qtyEl = document.getElementById('ds-custom-qty');
    const priceEl = document.getElementById('ds-custom-price');
    const name = nameEl ? nameEl.value.trim() : '';
    const qty = Math.max(1, parseInt(qtyEl ? qtyEl.value : '1', 10) || 1);
    const price = parseFloat(String(priceEl ? priceEl.value : '').replace(',', '.'));

    if (!name || isNaN(price) || price <= 0) {
      showToast('Escribe el nombre y el precio en USD del artículo manual.', 'error');
      return;
    }

    currentSaleItems.push({
      id: null,
      sku: 'MANUAL',
      nombre: name,
      tono: '',
      precio: price,
      precioUSD: price,
      costo: 0,
      qty,
      quantity: qty
    });

    if (nameEl) nameEl.value = '';
    if (qtyEl) qtyEl.value = 1;
    if (priceEl) priceEl.value = '';
    renderDirectSaleItems();
  }

  function handleSaveDirectSale(e) {
    e.preventDefault();
    const editingId = (document.getElementById('ds-edit-order-id')?.value || '').trim();
    const isEditing = !!editingId;
    const existingOrder = isEditing ? (state.orders || []).find(o => o.id === editingId) : null;

    const clientName = (document.getElementById('ds-client-name')?.value || '').trim();
    const clientPhone = (document.getElementById('ds-client-phone')?.value || '').trim();
    const clientSalon = (document.getElementById('ds-client-salon')?.value || '').trim();
    const clientSelectId = document.getElementById('ds-client-select')?.value || '';
    const channel = document.getElementById('ds-channel')?.value || 'WhatsApp';
    const saleDate = document.getElementById('ds-date')?.value || getLocalDateISO();
    const payMethod = normalizePaymentAccount(document.getElementById('ds-payment-method')?.value || 'Pago Móvil');
    const payRef = (document.getElementById('ds-payment-ref')?.value || '').trim();
    const orderStatus = document.getElementById('ds-order-status')?.value || 'Entregado';
    const discountUSD = Math.max(0, parseFloat(String(document.getElementById('ds-discount-usd')?.value || '0').replace(',', '.')) || 0);
    const notes = (document.getElementById('ds-notes')?.value || '').trim();

    const deliveryMode = document.getElementById('ds-delivery-mode')?.value || 'pickup';
    const isDelivery = deliveryMode === 'delivery-maracaibo';
    const deliveryAddress = isDelivery
      ? ((document.getElementById('ds-delivery-address')?.value || '').trim() || clientSalon || 'Maracaibo')
      : (clientSalon || 'Retiro en Tienda (Pickup)');
    const deliveryCoords = isDelivery ? (document.getElementById('ds-delivery-coords')?.value || '').trim() : '';
    const deliveryKmVal = isDelivery ? (parseFloat(String(document.getElementById('ds-delivery-km')?.value || '0')) || null) : null;
    const deliveryUSD = isDelivery
      ? Math.max(0, parseFloat(String(document.getElementById('ds-delivery-fee-usd')?.value || '0').replace(',', '.')) || 0)
      : 0;

    if (!clientName) {
      showToast('Escribe el nombre de la clienta.', 'error');
      return;
    }
    if (currentSaleItems.length === 0) {
      showToast('Agrega al menos un producto pulsando "➕ Añadir" antes de guardar.', 'error');
      return;
    }

    // Calcular delta exacto de stock (compatible con crear, editar, anular o reactivar)
    const nowVoided = String(orderStatus).toLowerCase() === 'cancelado' || String(orderStatus).toLowerCase() === 'anulada';
    const oldQtyByProd = {};
    if (isEditing && dsOriginalOrderSnapshot && !isSaleVoided(dsOriginalOrderSnapshot)) {
      getSafeOrderItems(dsOriginalOrderSnapshot).forEach(it => {
        if (it.id) oldQtyByProd[it.id] = (oldQtyByProd[it.id] || 0) + Number(it.qty || it.quantity || 1);
      });
    }
    const newQtyByProd = {};
    if (!nowVoided) {
      currentSaleItems.forEach(it => {
        if (it.id) newQtyByProd[it.id] = (newQtyByProd[it.id] || 0) + Number(it.qty || 1);
      });
    }
    const allProdIds = new Set([...Object.keys(oldQtyByProd), ...Object.keys(newQtyByProd)]);
    for (const pid of allProdIds) {
      const delta = (newQtyByProd[pid] || 0) - (oldQtyByProd[pid] || 0);
      if (delta > 0) {
        const prod = (state.products || []).find(p => p.id === pid);
        if (prod && Number(prod.stockActual || 0) < delta) {
          showToast(`Stock insuficiente para "${prod.nombre}". Faltan ${delta - prod.stockActual} unidades (disponible: ${prod.stockActual}).`, 'error');
          return;
        }
      }
    }

    // 1. Aplicar delta real de stock en inventario
    const stockUpdates = [];
    for (const pid of allProdIds) {
      const delta = (newQtyByProd[pid] || 0) - (oldQtyByProd[pid] || 0);
      if (delta !== 0) {
        const prod = (state.products || []).find(p => p.id === pid);
        if (prod) {
          prod.stockActual = Math.max(0, Number(prod.stockActual || 0) - delta);
          stockUpdates.push({ productId: prod.id, newStock: prod.stockActual });
        }
      }
    }

    const rate = getActiveStoreRate();
    const subtotalUSD = currentSaleItems.reduce((s, it) => s + (Number(it.precio || 0) * Number(it.qty || 1)), 0);
    const merchNetUSD = Math.max(0, subtotalUSD - discountUSD);
    const totalUSD = merchNetUSD + deliveryUSD;
    const totalBs = totalUSD * rate;
    const costoTotalUSD = currentSaleItems.reduce((s, it) => s + (Number(it.costo || 0) * Number(it.qty || 1)), 0);
    const gananciaEstUSD = merchNetUSD - costoTotalUSD;
    const nowTime = existingOrder && existingOrder.hora
      ? existingOrder.hora
      : new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });
    const dateDigits = saleDate.replace(/-/g, '');
    const saleId = isEditing ? editingId : `VTA-${dateDigits}-${Math.floor(1000 + Math.random() * 9000)}`;
    const activeUserId = sessionStorage.getItem('TY_ADMIN_ACTIVE_USER') || 'iyasely';
    const activeUserName = (ADMIN_USERS[activeUserId] && ADMIN_USERS[activeUserId].name) || 'Administración';

    // 2. Guardar o actualizar clienta en CRM (en creación o si corrigió teléfono)
    let savedClientObj = null;
    const cleanPhone = clientPhone.replace(/\D/g, '');
    let existingClient = null;
    if (clientSelectId) {
      existingClient = (state.clients || []).find(c => (c.id || c.telefono || c.nombre) === clientSelectId);
    }
    if (!existingClient && cleanPhone) {
      existingClient = (state.clients || []).find(c => String(c.telefono || '').replace(/\D/g, '') === cleanPhone);
    }
    if (!existingClient) {
      existingClient = (state.clients || []).find(c => c.nombre && c.nombre.toLowerCase() === clientName.toLowerCase());
    }

    if (existingClient) {
      if (!isEditing) {
        existingClient.totalPedidos = Number(existingClient.totalPedidos || 0) + 1;
        existingClient.totalCompradoUSD = Number(existingClient.totalCompradoUSD || 0) + totalUSD;
      } else if (dsOriginalOrderSnapshot) {
        const diffUsd = totalUSD - Number(dsOriginalOrderSnapshot.totalUSD || 0);
        existingClient.totalCompradoUSD = Math.max(0, Number(existingClient.totalCompradoUSD || 0) + diffUsd);
      }
      if (clientPhone && (!existingClient.telefono || isSheetFormulaError(existingClient.telefono))) {
        existingClient.telefono = clientPhone;
        existingClient.telefonoError = false;
      }
      if (clientSalon && !existingClient.salonNegocio) existingClient.salonNegocio = clientSalon;
      savedClientObj = existingClient;
    } else if (!isEditing && (clientPhone || clientSalon)) {
      savedClientObj = {
        id: generateUniqueRecordId('CLI', state.clients, 3),
        nombre: clientName,
        telefono: clientPhone,
        salonNegocio: clientSalon || 'Cliente Directo',
        zonaMaracaibo: isDelivery ? deliveryAddress : 'Maracaibo',
        nivelFidelidad: '⭐ Cliente Yolo',
        totalPedidos: 1,
        totalCompradoUSD: totalUSD,
        instagram: ''
      };
      state.clients.push(savedClientObj);
    }

    // 3. Construir o actualizar registro de Venta / Pedido
    const normalizedItems = currentSaleItems.map(it => ({
      id: it.id,
      sku: it.sku || '',
      nombre: it.nombre,
      tono: it.tono || '',
      precio: Number(it.precio || 0),
      precioUSD: Number(it.precio || 0),
      costo: Number(it.costo || 0),
      qty: Number(it.qty || 1),
      quantity: Number(it.qty || 1),
      total: Number(it.precio || 0) * Number(it.qty || 1)
    }));

    const origType = existingOrder ? existingOrder.origen : (channel === 'Tienda Web' ? 'web' : 'directa');
    const modalidadLabel = isDelivery
      ? `Delivery en Maracaibo | Canal: ${channel}`
      : `Pickup / Retiro | Canal: ${channel}`;
    const tipoEntregaLabel = isDelivery
      ? `Delivery (${channel})`
      : `Pickup / Retiro (${channel})`;
    const navUrl = isDelivery ? buildGoogleMapsDirUrl({ deliveryCoords, direccion: deliveryAddress }) : null;

    const updatedRecord = Object.assign({}, existingOrder || {}, {
      id: saleId,
      fecha: saleDate,
      hora: nowTime,
      cliente: clientName,
      telefono: clientPhone,
      telefonoError: false,
      salon: clientSalon,
      tipoEntrega: tipoEntregaLabel,
      modalidadEntrega: modalidadLabel,
      direccion: deliveryAddress,
      deliveryCoords: deliveryCoords,
      deliveryKm: deliveryKmVal,
      deliveryDistanceKm: deliveryKmVal,
      deliveryNavUrl: navUrl,
      metodoPago: payMethod,
      referenciaPago: payRef,
      referencia: payRef,
      subtotalUSD,
      descuentoUSD: discountUSD,
      costoDeliveryUSD: deliveryUSD,
      deliveryUSD,
      totalUSD,
      totalBs,
      costoTotalUSD,
      gananciaEstUSD,
      estado: orderStatus,
      anulada: nowVoided,
      origen: origType,
      canalVenta: channel,
      registradoPor: (existingOrder && existingOrder.registradoPor) || activeUserName,
      notas: origType === 'directa'
        ? `[VENTA DIRECTA | Canal: ${channel}]${notes ? ' ' + notes : ''}`
        : notes,
      items: normalizedItems
    });

    if (isEditing && existingOrder) {
      const idx = state.orders.findIndex(o => o.id === editingId);
      if (idx >= 0) state.orders[idx] = updatedRecord;
      else state.orders.unshift(updatedRecord);
    } else {
      state.orders.unshift(updatedRecord);
    }
    markOrderAsSeenAdmin(saleId);

    // 4. Sincronizar Ingreso exacto (Productos - Desc + Delivery) en Caja / Finanzas / Reporte Z
    syncOrderFinanceEntry(updatedRecord, true);

    dsOriginalOrderSnapshot = null;
    saveState();
    renderAllAdminModules();

    document.getElementById('modal-direct-sale').style.display = 'none';
    const delToast = deliveryUSD > 0 ? ` (incl. Delivery $${deliveryUSD.toFixed(2)})` : '';
    showToast(
      isEditing
        ? `✏️ Factura #${saleId} actualizada · ${formatBsVE(totalBs)} (Ref. $${totalUSD.toFixed(2)})${delToast} · Caja y stock al día.`
        : `✅ Venta #${saleId} guardada · ${formatBsVE(totalBs)}${delToast} en ${payMethod}.`,
      'success'
    );

    // 5. Sincronizar con Google Sheets (update_order para edición, save_order para nuevo)
    if (state.config.sheetsApiUrl) {
      const orderAction = isEditing ? 'update_order' : 'save_order';
      const orderJob = syncWithSheets(orderAction, updatedRecord, true).then(res => {
        if (isEditing && res && !res.success && String(res.error || '').includes('desconocida')) {
          showToast('⚠️ Cambios guardados localmente. Actualiza Code.gs a v2.5 en Apps Script para sincronizar ediciones en la nube.', 'info');
        }
        return res;
      });
      const jobs = [
        orderJob,
        ...stockUpdates.map(u => syncWithSheets('update_stock', u, true))
      ];
      if (savedClientObj) jobs.push(syncWithSheets('save_client', savedClientObj, true));
      Promise.all(jobs).then(results => {
        if (results.every(r => r && r.success)) {
          showToast(`☁️ ${isEditing ? 'Cambios de #' : 'Venta #'}${saleId} sincronizados en Google Sheets.`, 'success');
        }
      }).catch(() => {});
    }
  }

  // ============================================================================
  // ENCUADRADOR INTERACTIVO 1080×1080 (BACKOFFICE) + GALERÍA + TONOS
  // ============================================================================
  const adminCropperState = {
    img: null,
    scale: 1,
    baseScale: 1,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    bgColor: '#ffffff',
    isDragging: false,
    startX: 0,
    startY: 0,
    onConfirm: null
  };

  function drawAdminCropperCanvas() {
    const canvas = document.getElementById('cropper-canvas');
    if (!canvas || !adminCropperState.img) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    ctx.save();
    ctx.fillStyle = adminCropperState.bgColor || '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.translate(size / 2 + adminCropperState.offsetX, size / 2 + adminCropperState.offsetY);
    ctx.rotate((adminCropperState.rotation * Math.PI) / 180);
    const totalScale = adminCropperState.baseScale * adminCropperState.scale;
    const drawW = adminCropperState.img.width * totalScale;
    const drawH = adminCropperState.img.height * totalScale;
    ctx.drawImage(adminCropperState.img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }

  function exportAdminCropper1080() {
    if (!adminCropperState.img) return null;
    const previewCanvas = document.getElementById('cropper-canvas');
    const previewSize = previewCanvas ? previewCanvas.width : 600;
    const OUT_SIZE = 1080;
    const ratio = OUT_SIZE / previewSize;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = OUT_SIZE;
    outCanvas.height = OUT_SIZE;
    const ctx = outCanvas.getContext('2d');
    ctx.fillStyle = adminCropperState.bgColor || '#ffffff';
    ctx.fillRect(0, 0, OUT_SIZE, OUT_SIZE);

    ctx.save();
    ctx.translate(OUT_SIZE / 2 + adminCropperState.offsetX * ratio, OUT_SIZE / 2 + adminCropperState.offsetY * ratio);
    ctx.rotate((adminCropperState.rotation * Math.PI) / 180);
    const totalScale = adminCropperState.baseScale * adminCropperState.scale * ratio;
    const drawW = adminCropperState.img.width * totalScale;
    const drawH = adminCropperState.img.height * totalScale;
    ctx.drawImage(adminCropperState.img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
    return outCanvas.toDataURL('image/jpeg', 0.88);
  }

  function setAdminCropperZoomUI(newScale) {
    const clamped = Math.max(0.45, Math.min(3, Number(newScale) || 1));
    adminCropperState.scale = clamped;
    const slider = document.getElementById('cropper-zoom-slider');
    const label = document.getElementById('cropper-zoom-label');
    if (slider) slider.value = clamped.toFixed(2);
    if (label) label.textContent = `${Math.round(clamped * 100)}%`;
    drawAdminCropperCanvas();
  }

  function fitAdminCropperImage(mode = 'contain') {
    const canvas = document.getElementById('cropper-canvas');
    if (!canvas || !adminCropperState.img) return;
    const size = canvas.width;
    const isRotated = (Math.abs(adminCropperState.rotation) % 180) === 90;
    const iw = isRotated ? adminCropperState.img.height : adminCropperState.img.width;
    const ih = isRotated ? adminCropperState.img.width : adminCropperState.img.height;
    const containScale = Math.min(size / iw, size / ih);
    const coverScale = Math.max(size / iw, size / ih);
    adminCropperState.baseScale = containScale;
    adminCropperState.offsetX = 0;
    adminCropperState.offsetY = 0;
    const targetZoom = mode === 'cover' ? Math.min(3, coverScale / containScale) : 1;
    setAdminCropperZoomUI(targetZoom);
  }

  function openPhotoCropperAdmin(file, onConfirmCallback) {
    if (!file) return;
    const modal = document.getElementById('modal-photo-cropper');
    if (!modal) {
      compressImageAdmin(file, onConfirmCallback);
      return;
    }
    const reader = new FileReader();
    reader.onload = function (evt) {
      const img = new Image();
      img.onload = function () {
        adminCropperState.img = img;
        adminCropperState.rotation = 0;
        adminCropperState.bgColor = '#ffffff';
        adminCropperState.onConfirm = onConfirmCallback;
        document.querySelectorAll('#modal-photo-cropper .cropper-bg-dot').forEach(dot => {
          dot.classList.toggle('active', dot.dataset.cropBg === '#ffffff');
        });
        const aspect = img.width / Math.max(1, img.height);
        fitAdminCropperImage((aspect >= 0.88 && aspect <= 1.14) ? 'cover' : 'contain');
        modal.style.display = 'flex';
      };
      img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
  }

  function initPhotoCropperAdmin() {
    const modal = document.getElementById('modal-photo-cropper');
    const stage = document.getElementById('cropper-stage-wrap');
    const slider = document.getElementById('cropper-zoom-slider');
    const btnIn = document.getElementById('btn-cropper-zoom-in');
    const btnOut = document.getElementById('btn-cropper-zoom-out');
    const btnFit = document.getElementById('btn-cropper-fit');
    const btnFill = document.getElementById('btn-cropper-fill');
    const btnRot = document.getElementById('btn-cropper-rotate');
    const btnCancel = document.getElementById('btn-cropper-cancel');
    const btnClose = document.getElementById('btn-cropper-close');
    const btnConfirm = document.getElementById('btn-cropper-confirm');

    const closeCropper = () => {
      if (modal) modal.style.display = 'none';
      adminCropperState.onConfirm = null;
    };

    if (btnCancel) btnCancel.addEventListener('click', closeCropper);
    if (btnClose) btnClose.addEventListener('click', closeCropper);
    if (slider) slider.addEventListener('input', () => setAdminCropperZoomUI(parseFloat(slider.value)));
    if (btnIn) btnIn.addEventListener('click', () => setAdminCropperZoomUI(adminCropperState.scale + 0.12));
    if (btnOut) btnOut.addEventListener('click', () => setAdminCropperZoomUI(adminCropperState.scale - 0.12));
    if (btnFit) btnFit.addEventListener('click', () => fitAdminCropperImage('contain'));
    if (btnFill) btnFill.addEventListener('click', () => fitAdminCropperImage('cover'));
    if (btnRot) {
      btnRot.addEventListener('click', () => {
        adminCropperState.rotation = (adminCropperState.rotation + 90) % 360;
        fitAdminCropperImage('contain');
      });
    }

    document.querySelectorAll('#modal-photo-cropper .cropper-bg-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        adminCropperState.bgColor = dot.dataset.cropBg || '#ffffff';
        document.querySelectorAll('#modal-photo-cropper .cropper-bg-dot').forEach(d => d.classList.remove('active'));
        dot.classList.add('active');
        drawAdminCropperCanvas();
      });
    });

    if (stage) {
      const getCanvasRatio = () => {
        const c = document.getElementById('cropper-canvas');
        const rect = stage.getBoundingClientRect();
        return (c && rect.width > 0) ? (c.width / rect.width) : 2;
      };
      stage.addEventListener('pointerdown', (e) => {
        adminCropperState.isDragging = true;
        adminCropperState.startX = e.clientX;
        adminCropperState.startY = e.clientY;
        try { stage.setPointerCapture(e.pointerId); } catch (err) {}
      });
      stage.addEventListener('pointermove', (e) => {
        if (!adminCropperState.isDragging) return;
        const r = getCanvasRatio();
        adminCropperState.offsetX += (e.clientX - adminCropperState.startX) * r;
        adminCropperState.offsetY += (e.clientY - adminCropperState.startY) * r;
        adminCropperState.startX = e.clientX;
        adminCropperState.startY = e.clientY;
        drawAdminCropperCanvas();
      });
      const stopDrag = () => { adminCropperState.isDragging = false; };
      stage.addEventListener('pointerup', stopDrag);
      stage.addEventListener('pointercancel', stopDrag);
      stage.addEventListener('wheel', (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.08 : -0.08;
        setAdminCropperZoomUI(adminCropperState.scale + delta);
      }, { passive: false });
    }

    if (btnConfirm) {
      btnConfirm.addEventListener('click', () => {
        const dataUrl = exportAdminCropper1080();
        const cb = adminCropperState.onConfirm;
        closeCropper();
        if (dataUrl && typeof cb === 'function') cb(dataUrl);
      });
    }
  }

  let adminGalleryUrls = [];

  function ensureAdminCategoryOption(selectEl, catValue) {
    if (!selectEl || !catValue) return;
    const exists = Array.from(selectEl.options).some(o => o.value === catValue);
    if (!exists) {
      const opt = document.createElement('option');
      opt.value = catValue;
      opt.textContent = catValue;
      selectEl.appendChild(opt);
    }
  }

  function renderAdminGallery() {
    const container = document.getElementById('admin-gallery-container');
    if (!container) return;
    if (!adminGalleryUrls || adminGalleryUrls.length === 0) {
      container.innerHTML = '<div class="pe-gallery-empty">Sin fotos adicionales aún. Pulsa <strong>+ Añadir Foto</strong> para cargar más vistas del insumo.</div>';
      return;
    }
    container.innerHTML = adminGalleryUrls.map((url, idx) => `
      <div class="pe-gallery-item">
        <img src="${url || 'logo-yolo.png'}" alt="Foto ${idx + 2}" referrerpolicy="no-referrer" onerror="this.onerror=null; this.src='logo-yolo.png'">
        <div class="pe-gallery-item-actions">
          <button type="button" class="pe-gallery-mini-btn" data-admin-gal-main="${idx}" title="Usar como principal">⭐</button>
          <button type="button" class="pe-gallery-mini-btn del" data-admin-gal-del="${idx}" title="Quitar foto">✕</button>
        </div>
      </div>
    `).join('');

    container.querySelectorAll('[data-admin-gal-main]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.adminGalMain);
        const picked = adminGalleryUrls[idx];
        const mainInp = document.getElementById('prod-image-url');
        const mainPrev = document.getElementById('prod-image-preview');
        if (!picked || !mainInp) return;
        const prevMain = mainInp.value.trim();
        mainInp.value = picked;
        if (mainPrev) mainPrev.src = picked;
        adminGalleryUrls.splice(idx, 1);
        if (prevMain && prevMain !== 'logo-yolo.png' && prevMain !== picked) {
          adminGalleryUrls.unshift(prevMain);
        }
        renderAdminGallery();
        showToast('⭐ Foto establecida como principal.', 'success');
      });
    });

    container.querySelectorAll('[data-admin-gal-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.adminGalDel);
        adminGalleryUrls.splice(idx, 1);
        renderAdminGallery();
      });
    });
  }

  function addAdminToneRow(name = '', hex = '#d585ac', imgUrl = '') {
    const container = document.getElementById('admin-tones-container');
    if (!container) return;

    const safeName = String(name || '').replace(/"/g, '&quot;');
    const safeImg = String(imgUrl || '').replace(/"/g, '&quot;');
    const hasCustomPhoto = !!(imgUrl && imgUrl !== 'logo-yolo.png');

    const row = document.createElement('div');
    row.className = 'pe-tone-row';
    row.innerHTML = `
      <div class="pe-tone-row-top">
        <input type="color" class="pe-tone-color" value="${hex || '#d585ac'}" title="Elegir color del tono">
        <input type="text" class="pe-tone-name form-input" value="${safeName}" placeholder="Nombre del tono / color (ej: Rosado, Blanco, Nude)">
        <button type="button" class="btn-delete-tone" title="Eliminar tono">✕</button>
      </div>
      <div class="pe-tone-row-bottom">
        <div class="pe-tone-img-wrap">
          <img src="${imgUrl || 'logo-yolo.png'}" alt="Tono" class="pe-tone-thumb" referrerpolicy="no-referrer" onerror="this.onerror=null; this.src='logo-yolo.png'">
          <label class="pe-tone-upload-btn" title="Subir y encuadrar foto para este color">
            📷 ${hasCustomPhoto ? 'Cambiar foto' : 'Subir foto (1080×1080)'}
            <input type="file" class="pe-tone-file-input" accept="image/*" style="display:none;">
          </label>
          <span class="pe-tone-photo-status">${hasCustomPhoto ? '✅ Foto lista' : 'Usará foto principal'}</span>
          <input type="hidden" class="pe-tone-img" value="${safeImg}">
        </div>
      </div>
    `;

    const fileInput = row.querySelector('.pe-tone-file-input');
    const imgInput = row.querySelector('.pe-tone-img');
    const thumbImg = row.querySelector('.pe-tone-thumb');
    const statusLbl = row.querySelector('.pe-tone-photo-status');
    const delBtn = row.querySelector('.btn-delete-tone');

    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const prevToneUrl = imgInput.value.trim();
        const prodId = document.getElementById('prod-id') ? document.getElementById('prod-id').value : '';
        openPhotoCropperAdmin(file, async (dataUrl) => {
          thumbImg.src = dataUrl;
          if (statusLbl) statusLbl.textContent = '☁️ Subiendo...';
          const res = await syncWithSheets('upload_photo', {
            base64: dataUrl,
            fileName: file.name || 'tono.jpg',
            subfolder: 'tonos',
            oldUrl: prevToneUrl,
            productId: prodId
          }, true);
          if (res && res.success && res.data && res.data.url) {
            imgInput.value = res.data.url;
            thumbImg.src = res.data.url;
            if (statusLbl) statusLbl.textContent = '☁️ Guardada en Drive';
            showToast('☁️ Foto de tono 1080×1080 subida a Drive.', 'success');
          } else {
            imgInput.value = dataUrl;
            if (statusLbl) statusLbl.textContent = '💾 Local';
            showToast('💾 Foto de tono cargada localmente.', 'info');
          }
        });
        fileInput.value = '';
      });
    }

    if (delBtn) delBtn.addEventListener('click', () => row.remove());
    container.appendChild(row);
  }

  function renderAdminTones(tonesList) {
    const container = document.getElementById('admin-tones-container');
    if (!container) return;
    container.innerHTML = '';
    (tonesList || []).forEach(t => {
      addAdminToneRow(t.nombre || '', t.hex || '#d585ac', t.imagenURL || '');
    });
    const addBtn = document.getElementById('btn-admin-add-tone');
    if (addBtn) addBtn.onclick = () => addAdminToneRow('', '#d585ac', '');
  }

  // ============================================================================
  // FORMULARIO DE PRODUCTO CON SKU ÚNICO, TONOS Y GALERÍA
  // ============================================================================
  function openProductModal(prod = null) {
    const modal = document.getElementById('modal-product-entry');
    const form = document.getElementById('form-product-entry');
    const title = document.getElementById('modal-product-title');
    const skuInput = document.getElementById('prod-sku');
    if (!modal || !form) return;

    const delBtn = document.getElementById('btn-delete-product-admin');
    const catSel = document.getElementById('prod-category');
    const statusEl = document.getElementById('prod-upload-status');
    populateAdminCategorySelect(prod ? prod.categoria : '');
    form.reset();
    if (statusEl) statusEl.textContent = '';

    if (prod) {
      title.textContent = "✏️ Editar Insumo";
      document.getElementById('prod-id').value = prod.id;
      document.getElementById('prod-name').value = prod.nombre;
      ensureAdminCategoryOption(catSel, prod.categoria);
      if (catSel) catSel.value = prod.categoria;
      skuInput.value = prod.sku || generateUniqueProductSKU(prod.categoria, state.products);
      document.getElementById('prod-desc').value = prod.descripcion || '';
      const imgInput = document.getElementById('prod-image-url');
      const imgPrev = document.getElementById('prod-image-preview');
      if (imgInput) imgInput.value = prod.imagenURL || 'logo-yolo.png';
      if (imgPrev) imgPrev.src = prod.imagenURL || 'logo-yolo.png';
      document.getElementById('prod-price-usd').value = prod.precioUSD;
      document.getElementById('prod-cost-usd').value = prod.costoUSD || 0;
      document.getElementById('prod-stock').value = prod.stockActual;
      document.getElementById('prod-stock-min').value = prod.stockMinimo || 5;
      document.getElementById('prod-featured').value = prod.destacado || 'NO';
      if (delBtn) delBtn.style.display = 'inline-block';
      adminGalleryUrls = Array.isArray(prod.galeria) ? prod.galeria.filter(Boolean) : [];
      renderAdminGallery();
      renderAdminTones(prod.colores || []);
    } else {
      title.textContent = "✨ Registrar Nuevo Insumo";
      document.getElementById('prod-id').value = '';
      const initialCat = (catSel && catSel.value) || 'Esmaltes Semipermanentes';
      skuInput.value = generateUniqueProductSKU(initialCat, state.products);
      const imgPrev = document.getElementById('prod-image-preview');
      if (imgPrev) imgPrev.src = 'logo-yolo.png';
      if (delBtn) delBtn.style.display = 'none';
      adminGalleryUrls = [];
      renderAdminGallery();
      renderAdminTones([]);
    }

    updateProductBcvLivePreview();
    modal.style.display = 'flex';
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    const id = document.getElementById('prod-id').value;
    const name = document.getElementById('prod-name').value.trim();
    const category = document.getElementById('prod-category').value;
    let sku = document.getElementById('prod-sku').value.trim();
    const desc = document.getElementById('prod-desc').value.trim();
    const price = parseFloat(String(document.getElementById('prod-price-usd').value || '').replace(',', '.'));
    const cost = parseFloat(String(document.getElementById('prod-cost-usd').value || '0').replace(',', '.')) || 0;
    const stock = parseInt(document.getElementById('prod-stock').value || '0', 10) || 0;
    const stockMin = parseInt(document.getElementById('prod-stock-min').value || '5', 10) || 5;
    const featured = document.getElementById('prod-featured').value;

    const imgInput = document.getElementById('prod-image-url');
    const imgUrl = (imgInput && imgInput.value.trim()) ? imgInput.value.trim() : 'logo-yolo.png';

    if (!name || isNaN(price)) {
      showToast("Ingresa nombre y precio del insumo.", "error");
      return;
    }

    if (!sku) {
      sku = generateUniqueProductSKU(category, state.products);
    }

    // Recopilar tonos / colores
    const toneRows = document.querySelectorAll('#admin-tones-container .pe-tone-row');
    const collectedTones = [];
    toneRows.forEach(r => {
      const hex = r.querySelector('.pe-tone-color').value;
      const tName = r.querySelector('.pe-tone-name').value.trim();
      const tImg = r.querySelector('.pe-tone-img').value.trim();
      if (tName) {
        collectedTones.push({
          nombre: tName,
          hex: hex,
          imagenURL: tImg || imgUrl
        });
      }
    });

    // Galería adicional limpia
    const cleanGallery = (adminGalleryUrls || [])
      .map(u => String(u || '').trim())
      .filter((u, idx, arr) => u && u !== imgUrl && arr.indexOf(u) === idx);

    let savedObj = null;
    const isCreatingNew = !id;

    if (id) {
      const existing = state.products.find(p => p.id === id);
      if (existing) {
        existing.nombre = name;
        existing.categoria = category;
        existing.sku = sku;
        existing.descripcion = desc;
        existing.imagenURL = imgUrl;
        existing.precioUSD = price;
        existing.costoUSD = cost;
        existing.stockActual = stock;
        existing.stockMinimo = stockMin;
        existing.destacado = featured;
        if (collectedTones.length > 0) existing.colores = collectedTones;
        else delete existing.colores;
        if (cleanGallery.length > 0) existing.galeria = cleanGallery;
        else delete existing.galeria;
        savedObj = existing;
      }
    } else {
      const newId = generateUniqueRecordId('TY-PROD', state.products, 3);
      // Revalidar SKU único por si la lista cambió tras abrir el modal
      if ((state.products || []).some(p => String(p.sku || '').toUpperCase() === sku.toUpperCase())) {
        sku = generateUniqueProductSKU(category, state.products);
      }
      savedObj = {
        id: newId,
        sku: sku,
        nombre: name,
        categoria: category,
        descripcion: desc,
        precioUSD: price,
        costoUSD: cost,
        stockActual: stock,
        stockMinimo: stockMin,
        unidad: "Unidad",
        destacado: featured,
        activo: "SI",
        imagenURL: imgUrl
      };
      if (collectedTones.length > 0) savedObj.colores = collectedTones;
      if (cleanGallery.length > 0) savedObj.galeria = cleanGallery;
      state.products.push(savedObj);
    }

    saveState();
    renderInventoryTable();
    renderRatesLivePreview();
    renderAdminDashboard();

    const submitBtn = e.target && e.target.querySelector ? e.target.querySelector('button[type="submit"]') : null;
    const prevBtnTxt = submitBtn ? submitBtn.textContent : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = '☁️ Guardando...';
    }

    let cloudOk = false;
    if (state.config.sheetsApiUrl && savedObj) {
      syncGalleriesFallbackAdmin();
      const cloudPayload = Object.assign({}, savedObj, { isNew: isCreatingNew });
      const res = await syncWithSheets('save_product', cloudPayload, true);
      cloudOk = !!(res && res.success);
      if (cloudOk && res.data && res.data.product && res.data.product.id) {
        savedObj.id = res.data.product.id;
        saveState();
        renderInventoryTable();
      }
    }

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = prevBtnTxt || 'Guardar Insumo';
    }

    document.getElementById('modal-product-entry').style.display = 'none';
    const pr = computePublicBcvPrice(price);
    if (cost > price) {
      showToast(`Ojo: tu Costo Compra ($${cost.toFixed(2)}) quedó mayor que el Precio Venta Base ($${price.toFixed(2)}).`, "error");
    }
    showToast(
      cloudOk
        ? `☁️ "${name}" guardado en la nube · Público: ${formatBsVE(pr.bsAmount)} (Ref. $${pr.baseUsd.toFixed(2)})`
        : `Guardado local (${sku}) · Público: ${formatBsVE(pr.bsAmount)} (Ref. $${pr.baseUsd.toFixed(2)})`,
      "success"
    );
  }

  // ============================================================================
  // REGISTRO DE MOVIMIENTOS FINANCIEROS MANUALES
  // ============================================================================
  function handleSaveFinance(e) {
    e.preventDefault();
    const type = document.getElementById('fin-type').value;
    const category = document.getElementById('fin-category').value;
    const desc = document.getElementById('fin-description').value.trim();
    const account = normalizePaymentAccount(document.getElementById('fin-account').value);
    const date = document.getElementById('fin-date').value || getLocalDateISO();
    const amountUSD = parseFloat(String(document.getElementById('fin-amount-usd').value || '').replace(',', '.'));
    const rate = getActiveStoreRate();
    const bsRaw = parseFloat(String(document.getElementById('fin-amount-bs').value || '').replace(',', '.'));
    const amountBs = (!isNaN(bsRaw) && bsRaw > 0) ? bsRaw : (amountUSD * rate);
    const ref = document.getElementById('fin-ref').value.trim();

    if (!desc || isNaN(amountUSD) || amountUSD <= 0) {
      showToast("Ingresa una descripción y monto válido.", "error");
      return;
    }

    // Adjudicación de venta a clienta CRM / WhatsApp
    let assignedClient = null;
    const clientSelectVal = document.getElementById('fin-client-select') ? document.getElementById('fin-client-select').value : '';
    const qName = document.getElementById('fin-quick-name') ? document.getElementById('fin-quick-name').value.trim() : '';
    const qPhone = document.getElementById('fin-quick-phone') ? document.getElementById('fin-quick-phone').value.trim() : '';
    const qSalon = document.getElementById('fin-quick-salon') ? document.getElementById('fin-quick-salon').value.trim() : '';
    const qZone = document.getElementById('fin-quick-zone') ? document.getElementById('fin-quick-zone').value.trim() : '';

    if (qName && qPhone) {
      assignedClient = {
        id: generateUniqueRecordId('CLI', state.clients, 3),
        nombre: qName,
        telefono: qPhone,
        salonNegocio: qSalon || 'Particular',
        zonaMaracaibo: qZone || 'Maracaibo',
        nivelFidelidad: '⭐ Cliente Yolo',
        totalPedidos: 1,
        totalCompradoUSD: amountUSD,
        instagram: ""
      };
      state.clients.push(assignedClient);
      if (state.config.sheetsApiUrl) {
        syncWithSheets('save_client', assignedClient);
      }
    } else if (clientSelectVal) {
      const idx = state.clients.findIndex(c => (c.id || c.telefono) === clientSelectVal);
      if (idx >= 0) {
        state.clients[idx].totalPedidos = (state.clients[idx].totalPedidos || 0) + 1;
        state.clients[idx].totalCompradoUSD = (state.clients[idx].totalCompradoUSD || 0) + amountUSD;
        assignedClient = state.clients[idx];
        if (state.config.sheetsApiUrl) {
          syncWithSheets('save_client', state.clients[idx]);
        }
      }
    }

    const newFinId = generateUniqueRecordId('TY-FIN', state.finances, 4);
    const newEntry = {
      id: newFinId,
      fecha: date,
      tipo: type,
      categoria: category,
      descripcion: desc,
      cuentaMetodo: account,
      cuenta: account,
      montoUSD: amountUSD,
      montoBs: amountBs,
      tasaBCV: rate,
      idReferencia: ref,
      referencia: ref,
      clienteId: assignedClient ? assignedClient.id : null,
      clienteNombre: assignedClient ? assignedClient.nombre : null,
      cliente: assignedClient ? assignedClient.nombre : "",
      clienteTelefono: assignedClient ? assignedClient.telefono : null,
      notas: assignedClient ? `Venta manual adjudicada a ${assignedClient.nombre} (${assignedClient.telefono})` : "Registrado manualmente en panel administrativo"
    };

    state.finances.unshift(newEntry);
    saveState();
    renderFinancesTable();
    renderAdminDashboard();
    renderClientsGrid();

    if (state.config.sheetsApiUrl) {
      syncWithSheets('save_finance_movement', newEntry);
    }

    document.getElementById('modal-finance-entry').style.display = 'none';
    showToast(assignedClient ? `✅ Movimiento adjudicado a ${assignedClient.nombre} con éxito.` : "Movimiento financiero registrado.", "success");
  }

  // ============================================================================
  // REGISTRAR NUEVO CLIENTE EN CRM
  // ============================================================================
  function handleSaveClient(e) {
    e.preventDefault();
    const name = document.getElementById('crm-name').value.trim();
    const phone = document.getElementById('crm-phone').value.trim();
    const salon = document.getElementById('crm-salon').value.trim() || 'Particular';
    const zone = document.getElementById('crm-zone').value.trim() || 'Maracaibo';
    const tier = '⭐ Cliente Yolo';

    if (!name || !phone) {
      showToast("Ingresa nombre y teléfono del cliente.", "error");
      return;
    }

    const newClient = {
      id: generateUniqueRecordId('CLI', state.clients, 3),
      nombre: name,
      telefono: phone,
      salonNegocio: salon,
      zonaMaracaibo: zone,
      nivelFidelidad: tier,
      totalPedidos: 1,
      totalCompradoUSD: 0,
      instagram: ""
    };

    state.clients.push(newClient);
    saveState();
    renderClientsGrid();

    if (state.config.sheetsApiUrl) {
      syncWithSheets('save_client', newClient, true);
    }

    document.getElementById('modal-client-entry').style.display = 'none';
    showToast("✅ Cliente registrado en el CRM.", "success");
  }

  function loadSettingsInputs() {
    const sheetsUrlInput = document.getElementById('cfg-sheets-api-url');
    if (sheetsUrlInput) sheetsUrlInput.value = state.config.sheetsApiUrl || DEFAULT_SHEETS_URL;
    const rateInput = document.getElementById('cfg-rate-bcv');
    if (rateInput) rateInput.value = Number(state.config.rateBCV || 939.56).toFixed(2);

    // Panel de Tasa de la Tienda y Referencias
    const modeSel = document.getElementById('cfg-pricing-mode');
    if (modeSel) modeSel.value = 'manual';
    const fixedInp = document.getElementById('cfg-fixed-rate-bs');
    if (fixedInp) fixedInp.value = getActiveStoreRate().toFixed(2);
    const roundSel = document.getElementById('cfg-price-rounding');
    if (roundSel) roundSel.value = 'exact';
    const bcvModeSel = document.getElementById('cfg-bcv-sync-mode');
    if (bcvModeSel) bcvModeSel.value = state.config.bcvSyncMode || 'bcv_direct';
    renderRatesReferenceUI();
    const aboutPrev = document.getElementById('cfg-about-photo-preview');
    const aboutCap = document.getElementById('cfg-about-photo-caption');
    const aboutSt = document.getElementById('cfg-about-photo-status');
    if (aboutPrev) aboutPrev.src = state.config.aboutSpacePhotoUrl || 'logo-yolo.png';
    if (aboutCap) aboutCap.value = state.config.aboutSpacePhotoCaption || '';
    if (aboutSt) aboutSt.textContent = state.config.aboutSpacePhotoUrl ? '✅ Foto activa en "Sobre Nosotros"' : 'Sin foto cargada aún';
    const waInput = document.getElementById('cfg-whatsapp');
    if (waInput) waInput.value = state.config.whatsappNumber || '584146553430';

    // Estado visual de PINs individuales por usuario (solo metadatos seguros del servidor, sin hashes)
    const pinStatus = (state.config && state.config.pinStatus && typeof state.config.pinStatus === 'object')
      ? state.config.pinStatus
      : {};
    ['iyasely', 'carlos', 'moises'].forEach(uid => {
      const badge = document.getElementById(`pin-status-${uid}`);
      if (badge) {
        const info = pinStatus[uid];
        const isCustom = !!(info && info.configured);
        const isPbkdf2 = !!(info && info.algorithm === 'pbkdf2_sha256');
        badge.className = `pin-status-badge ${isCustom ? 'custom' : 'initial'}`;
        badge.textContent = isCustom
          ? (isPbkdf2 ? '✅ PBKDF2 Activo' : '✅ Personalizado')
          : '⚠️ PIN inicial';
      }
    });
    const delivKmInput = document.getElementById('cfg-delivery-per-km');
    if (delivKmInput) delivKmInput.value = 0.50;

    // Anuncio barra superior de la tienda (sincronizado en Google Sheets v38.3)
    try {
      const bSettings = JSON.parse(localStorage.getItem('ty_banner_settings') || '{}');
      const topAnnEl = document.getElementById('cfg-top-announcement');
      if (topAnnEl) {
        topAnnEl.value = state.config.topAnnouncement || bSettings.topAnnouncement || '📍 Delivery en Maracaibo con cobro según destino';
      }
    } catch (e) {}

    // Alertas de Nuevos Pedidos (correos opcionales y estado local)
    const alertEmailsInp = document.getElementById('cfg-order-alert-emails');
    if (alertEmailsInp) {
      alertEmailsInp.value = state.config.orderAlertEmails || '';
    }
    updateAlertControlsUI();
    refreshBiometricSecurityUI();

    // Cuentas de Pago (nube primero, luego localStorage — respeta campos vacíos "" v38.4)
    try {
      const storedPm = JSON.parse(localStorage.getItem('ty_payment_settings') || '{}');
      const pmSettings = (state.config && state.config.paymentSettings && Object.keys(state.config.paymentSettings).length > 0)
        ? state.config.paymentSettings
        : storedPm;
      const bankSelect = document.getElementById('cfg-pm-bank');
      if (bankSelect) {
        const savedBank = pmSettings.pmBank !== undefined && pmSettings.pmBank !== null ? String(pmSettings.pmBank) : '';
        let found = false;
        if (savedBank) {
          for (let opt of bankSelect.options) {
            if (opt.value === savedBank || opt.text.includes(savedBank) || savedBank.includes(opt.value)) {
              bankSelect.value = opt.value;
              found = true;
              break;
            }
          }
        }
        if (!found) bankSelect.value = 'Banesco (0134)';
      }
      if (document.getElementById('cfg-pm-id')) document.getElementById('cfg-pm-id').value = pmSettings.pmId !== undefined && pmSettings.pmId !== null ? String(pmSettings.pmId) : '';
      if (document.getElementById('cfg-pm-phone')) document.getElementById('cfg-pm-phone').value = pmSettings.pmPhone !== undefined && pmSettings.pmPhone !== null ? String(pmSettings.pmPhone) : '';
      if (document.getElementById('cfg-binance-id')) document.getElementById('cfg-binance-id').value = pmSettings.binanceId !== undefined && pmSettings.binanceId !== null ? String(pmSettings.binanceId) : '';
      if (document.getElementById('cfg-binance-email')) document.getElementById('cfg-binance-email').value = pmSettings.binanceEmail !== undefined && pmSettings.binanceEmail !== null ? String(pmSettings.binanceEmail) : '';
      if (document.getElementById('cfg-zelle-email')) document.getElementById('cfg-zelle-email').value = pmSettings.zelleEmail !== undefined && pmSettings.zelleEmail !== null ? String(pmSettings.zelleEmail) : '';
      if (document.getElementById('cfg-cash-notes')) document.getElementById('cfg-cash-notes').value = pmSettings.cashNotes !== undefined && pmSettings.cashNotes !== null ? String(pmSettings.cashNotes) : '';
    } catch(e){}

    const lblVer = document.getElementById('lbl-system-version-active');
    if (lblVer) lblVer.textContent = `Versión: ${ADMIN_APP_VERSION} Oficial`;
    const loginVer = document.getElementById('login-version-badge');
    if (loginVer) loginVer.textContent = ADMIN_APP_VERSION;
    const loginFootVer = document.getElementById('login-footer-version');
    if (loginFootVer) loginFootVer.textContent = `Versión ${ADMIN_APP_VERSION} Oficial`;
  }

  // ============================================================================
  // EXPORTACIONES CSV
  // ============================================================================
  function exportToCSV(filename, rows) {
    let csvFile = '\uFEFF';
    for (let i = 0; i < rows.length; i++) {
      let line = rows[i].map(val => {
        let str = val === null || val === undefined ? '' : String(val);
        return '"' + str.replace(/"/g, '""') + '"';
      }).join(',');
      csvFile += line + '\n';
    }

    let blob = new Blob([csvFile], { type: 'text/csv;charset=utf-8;' });
    let link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
  }

  // ============================================================================
  // TOASTS
  // ============================================================================
  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-notification-container');
    if (!container) return;

    // Mantener máximo 2 notificaciones visibles para nunca tapar la pantalla en móvil
    while (container.children.length >= 2) {
      container.firstElementChild.remove();
    }

    const toast = document.createElement('div');
    toast.className = `toast-msg ${type}`;
    let icon = type === 'success' ? '✅' : (type === 'error' ? '⚠️' : 'ℹ️');
    const cleanMsg = String(message || '').replace(/^(✅|⚠️|ℹ️)\s*/, '');
    toast.innerHTML = `<span>${icon}</span> <span>${cleanMsg}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }

  // ============================================================================
  // EVENTOS Y PESTAÑAS
  // ============================================================================
  function setupEventListeners() {
    // PIN Lock + Selector táctil de perfiles + Ojito Ver PIN + Biometría WebAuthn (v38.3)
    const btnUnlock = document.getElementById('btn-unlock-pin');
    if (btnUnlock) btnUnlock.addEventListener('click', handleUnlock);

    const pinInput = document.getElementById('input-admin-pin');
    if (pinInput) {
      pinInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleUnlock();
      });
    }

    document.querySelectorAll('.login-profile-card[data-login-user]').forEach(card => {
      card.addEventListener('click', () => {
        const uid = card.dataset.loginUser || 'carlos';
        syncLoginProfileUI(uid);
        const inp = document.getElementById('input-admin-pin');
        if (inp) inp.focus();
      });
    });

    const selectUserLegacy = document.getElementById('select-admin-user');
    if (selectUserLegacy) {
      selectUserLegacy.addEventListener('change', () => {
        syncLoginProfileUI(selectUserLegacy.value);
      });
    }

    const btnToggleLoginPin = document.getElementById('btn-toggle-login-pin');
    if (btnToggleLoginPin && pinInput) {
      btnToggleLoginPin.addEventListener('click', () => {
        const isHidden = pinInput.type === 'password';
        pinInput.type = isHidden ? 'text' : 'password';
        const eyeIcon = document.getElementById('login-pin-eye-icon');
        const eyeText = document.getElementById('login-pin-eye-text');
        if (eyeIcon) eyeIcon.textContent = isHidden ? '🙈' : '👁️';
        if (eyeText) eyeText.textContent = isHidden ? 'Ocultar' : 'Ver';
        pinInput.focus();
      });
    }

    const btnLoginBio = document.getElementById('btn-login-biometric');
    if (btnLoginBio) btnLoginBio.addEventListener('click', handleBiometricLogin);

    const btnLoginRefresh = document.getElementById('btn-login-force-refresh');
    if (btnLoginRefresh) {
      btnLoginRefresh.addEventListener('click', () => {
        btnLoginRefresh.disabled = true;
        btnLoginRefresh.textContent = '⏳ Actualizando...';
        hardRefreshAdminApp();
      });
    }

    const btnLoginTheme = document.getElementById('btn-login-toggle-theme');
    if (btnLoginTheme) btnLoginTheme.addEventListener('click', toggleAdminTheme);

    const btnEnableBio = document.getElementById('btn-enable-biometric');
    if (btnEnableBio) btnEnableBio.addEventListener('click', registerBiometricForActiveUser);

    const btnDisableBio = document.getElementById('btn-disable-biometric');
    if (btnDisableBio) {
      btnDisableBio.addEventListener('click', async () => {
        const activeUid = normalizePinUserIdAdmin(sessionStorage.getItem('TY_ADMIN_ACTIVE_USER') || 'carlos');
        removeBiometricEntry(activeUid);
        await refreshBiometricSecurityUI();
        await syncLoginProfileUI(activeUid);
        showToast('🗑️ Huella / Face ID desactivada en este dispositivo.', 'info');
      });
    }

    const btnBioBannerActivate = document.getElementById('btn-biometric-banner-activate');
    if (btnBioBannerActivate) btnBioBannerActivate.addEventListener('click', registerBiometricForActiveUser);

    const btnBioBannerDismiss = document.getElementById('btn-biometric-banner-dismiss');
    if (btnBioBannerDismiss) {
      btnBioBannerDismiss.addEventListener('click', () => {
        const activeUid = normalizePinUserIdAdmin(sessionStorage.getItem('TY_ADMIN_ACTIVE_USER') || 'carlos');
        try { localStorage.setItem(BIOMETRIC_DISMISS_PREFIX + activeUid, '1'); } catch (e) {}
        const banner = document.getElementById('biometric-enroll-banner');
        if (banner) banner.style.display = 'none';
      });
    }

    // Botón flotante discreto Volver Arriba (scrollY > 420)
    const btnScrollTop = document.getElementById('btn-admin-scroll-top');
    if (btnScrollTop) {
      const updateScrollTopVisibility = () => {
        btnScrollTop.classList.toggle('is-visible', (window.scrollY || window.pageYOffset || 0) > 420);
      };
      window.addEventListener('scroll', updateScrollTopVisibility, { passive: true });
      btnScrollTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      updateScrollTopVisibility();
    }

    const btnLockSession = document.getElementById('btn-lock-session');
    if (btnLockSession) btnLockSession.addEventListener('click', () => handleLockSession(false));

    // Header Controls Luxury
    const btnReportZ = document.getElementById('btn-topbar-report-z');
    if (btnReportZ) btnReportZ.addEventListener('click', generateDailyCashReport);

    const btnOpenReportZ = document.getElementById('btn-open-report-z');
    if (btnOpenReportZ) btnOpenReportZ.addEventListener('click', generateDailyCashReport);

    const btnTopbarGuide = document.getElementById('btn-topbar-guide');
    if (btnTopbarGuide) {
      btnTopbarGuide.addEventListener('click', () => {
        const guideTabBtn = document.querySelector('[data-tab="admin-guide"]');
        if (guideTabBtn) guideTabBtn.click();
      });
    }

    // (topbar-bcv-pill navega a Config & Nube -> Tasa de la Tienda en listener principal)

    const topbarCloudPill = document.getElementById('topbar-cloud-pill');
    if (topbarCloudPill) {
      topbarCloudPill.addEventListener('click', () => {
        syncWithSheets('ping');
      });
    }

    // Modo Oscuro
    const btnTheme = document.getElementById('btn-toggle-theme');
    if (btnTheme) {
      btnTheme.addEventListener('click', toggleAdminTheme);
    }

    if (localStorage.getItem('TY_THEME') === 'dark') {
      document.body.classList.add('theme-dark');
      document.documentElement.classList.add('theme-dark');
    }
    updateThemeToggleUI();

    // Tabs
    document.querySelectorAll('.admin-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        state.adminTab = tab;
        document.querySelectorAll('.admin-tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        document.querySelectorAll('.admin-subtab-content').forEach(p => p.style.display = 'none');
        const activeP = document.getElementById(`subtab-${tab}`);
        if (activeP) activeP.style.display = 'block';

        if (tab === 'admin-dashboard') renderAdminDashboard();
        if (tab === 'admin-sales') renderSalesModule();
        if (tab === 'admin-orders') renderAdminOrders();
        if (tab === 'admin-quotes') renderAdminQuotes();
        if (tab === 'admin-finances') renderFinancesTable();
        if (tab === 'admin-inventory') renderInventoryTable();
        if (tab === 'admin-clients') renderClientsGrid();
        if (tab === 'admin-settings') loadSettingsInputs();
      });
    });

    // Accesos rápidos del Dashboard
    const btnDashNewSale = document.getElementById('btn-dash-new-sale');
    if (btnDashNewSale) btnDashNewSale.addEventListener('click', openDirectSaleModal);

    const btnDashGoSales = document.getElementById('btn-dash-go-sales');
    if (btnDashGoSales) {
      btnDashGoSales.addEventListener('click', () => {
        const salesTab = document.querySelector('[data-tab="admin-sales"]');
        if (salesTab) salesTab.click();
      });
    }

    // Panel de Tasas de Referencia & Tasa Fija Tienda
    const btnDashRefRates = document.getElementById('btn-dash-refresh-rates');
    if (btnDashRefRates) btnDashRefRates.addEventListener('click', () => fetchLiveBcvRateAdmin(true));

    const btnCfgRefRates = document.getElementById('btn-cfg-refresh-rates');
    if (btnCfgRefRates) btnCfgRefRates.addEventListener('click', () => fetchLiveBcvRateAdmin(true));

    const btnDashCfgRates = document.getElementById('btn-dash-config-rates');
    if (btnDashCfgRates) {
      btnDashCfgRates.addEventListener('click', () => {
        const cfgTab = document.querySelector('[data-tab="admin-settings"]');
        if (cfgTab) cfgTab.click();
        setTimeout(() => {
          const card = document.getElementById('card-rates-control');
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      });
    }

    ['cfg-pricing-mode', 'cfg-fixed-rate-bs', 'cfg-price-rounding'].forEach(elId => {
      const el = document.getElementById(elId);
      if (el) {
        el.addEventListener('input', renderRatesLivePreview);
        el.addEventListener('change', renderRatesLivePreview);
      }
    });

    const btnCopyBin = document.getElementById('btn-copy-binance-to-fixed');
    if (btnCopyBin) {
      btnCopyBin.addEventListener('click', () => {
        const inp = document.getElementById('cfg-fixed-rate-bs');
        const modeSel = document.getElementById('cfg-pricing-mode');
        if (inp && Number(state.config.rateBinance) > 0) inp.value = Number(state.config.rateBinance).toFixed(2);
        if (modeSel) modeSel.value = 'manual';
        renderRatesLivePreview();
      });
    }

    const btnCopyEur = document.getElementById('btn-copy-eur-to-fixed');
    if (btnCopyEur) {
      btnCopyEur.addEventListener('click', () => {
        const inp = document.getElementById('cfg-fixed-rate-bs');
        const modeSel = document.getElementById('cfg-pricing-mode');
        if (inp && Number(state.config.rateBCVEuro) > 0) inp.value = Number(state.config.rateBCVEuro).toFixed(2);
        if (modeSel) modeSel.value = 'manual';
        renderRatesLivePreview();
      });
    }

    const btnCopyUsd = document.getElementById('btn-copy-usd-to-fixed');
    if (btnCopyUsd) {
      btnCopyUsd.addEventListener('click', () => {
        const inp = document.getElementById('cfg-fixed-rate-bs');
        const modeSel = document.getElementById('cfg-pricing-mode');
        if (inp && Number(state.config.rateBCV) > 0) inp.value = Number(state.config.rateBCV).toFixed(2);
        if (modeSel) modeSel.value = 'manual';
        renderRatesLivePreview();
      });
    }

    const btnSaveRatesPolicy = document.getElementById('btn-save-rates-policy');
    if (btnSaveRatesPolicy) btnSaveRatesPolicy.addEventListener('click', saveRatesPolicyToCloud);

    // Foto de Nuestro Espacio ("Sobre Nosotros") — subida 1080×1080 a Drive + Sheets
    const aboutPhotoUpload = document.getElementById('cfg-about-photo-upload');
    const aboutPhotoCap = document.getElementById('cfg-about-photo-caption');
    const aboutPhotoClear = document.getElementById('btn-cfg-about-photo-clear');
    if (aboutPhotoUpload) {
      aboutPhotoUpload.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const prevUrl = state.config.aboutSpacePhotoUrl || '';
        const prevImg = document.getElementById('cfg-about-photo-preview');
        const stEl = document.getElementById('cfg-about-photo-status');
        openPhotoCropperAdmin(file, async (dataUrl) => {
          if (prevImg) prevImg.src = dataUrl;
          if (stEl) stEl.textContent = '☁️ Subiendo foto a Drive...';
          const res = await syncWithSheets('upload_photo', {
            base64: dataUrl,
            fileName: 'espacio_tiendas_yolo.jpg',
            subfolder: 'productos',
            oldUrl: prevUrl,
            productId: 'ABOUT_SPACE'
          }, true);
          const finalUrl = (res && res.success && res.data && res.data.url) ? res.data.url : dataUrl;
          const capVal = aboutPhotoCap ? aboutPhotoCap.value.trim() : '';
          markConfigSaved();
          state.config.aboutSpacePhotoUrl = finalUrl;
          state.config.aboutSpacePhotoCaption = capVal;
          saveState();
          if (prevImg) prevImg.src = finalUrl;
          await Promise.all([
            syncWithSheets('update_config', { key: 'ABOUT_SPACE_PHOTO_URL', value: finalUrl }, true),
            syncWithSheets('update_config', { key: 'ABOUT_SPACE_PHOTO_CAPTION', value: capVal }, true)
          ]).catch(() => {});
          markConfigSaved();
          if (stEl) stEl.textContent = '✅ Foto activa en "Sobre Nosotros"';
          showToast('📸 ¡Foto de tu espacio publicada en "Sobre Nosotros"!', 'success');
        });
        aboutPhotoUpload.value = '';
      });
    }
    if (aboutPhotoCap) {
      aboutPhotoCap.addEventListener('change', () => {
        state.config.aboutSpacePhotoCaption = aboutPhotoCap.value.trim();
        saveState();
        syncWithSheets('update_config', { key: 'ABOUT_SPACE_PHOTO_CAPTION', value: state.config.aboutSpacePhotoCaption }, true);
      });
    }
    if (aboutPhotoClear) {
      aboutPhotoClear.addEventListener('click', async () => {
        if (!state.config.aboutSpacePhotoUrl) return;
        if (!confirm('¿Quitar la foto actual de la sección "Sobre Nosotros"?')) return;
        state.config.aboutSpacePhotoUrl = '';
        saveState();
        const prevImg = document.getElementById('cfg-about-photo-preview');
        const stEl = document.getElementById('cfg-about-photo-status');
        if (prevImg) prevImg.src = 'logo-yolo.png';
        if (stEl) stEl.textContent = 'Sin foto cargada aún';
        await syncWithSheets('update_config', { key: 'ABOUT_SPACE_PHOTO_URL', value: '' }, true);
        showToast('🗑️ Foto retirada de "Sobre Nosotros".', 'info');
      });
    }

    const prodPriceInput = document.getElementById('prod-price-usd');
    if (prodPriceInput) prodPriceInput.addEventListener('input', updateProductBcvLivePreview);

    // Módulo Registro de Ventas Efectivas
    const btnOpenDirectSale = document.getElementById('btn-open-direct-sale');
    if (btnOpenDirectSale) btnOpenDirectSale.addEventListener('click', openDirectSaleModal);

    const btnExportSalesCsv = document.getElementById('btn-export-sales-csv');
    if (btnExportSalesCsv) btnExportSalesCsv.addEventListener('click', exportFilteredSalesCSV);

    document.querySelectorAll('.btn-sales-period').forEach(btn => {
      btn.addEventListener('click', () => {
        const period = btn.dataset.salesPeriod;
        document.querySelectorAll('.btn-sales-period').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.salesPeriod = period;

        const customBox = document.getElementById('sales-custom-range-inputs');
        if (customBox) customBox.style.display = period === 'custom' ? 'flex' : 'none';
        if (period !== 'custom') renderSalesModule();
      });
    });

    const btnApplySalesRange = document.getElementById('btn-apply-sales-custom-range');
    if (btnApplySalesRange) {
      btnApplySalesRange.addEventListener('click', () => {
        const from = document.getElementById('sales-range-from')?.value;
        const to = document.getElementById('sales-range-to')?.value;
        if (!from || !to) {
          showToast("Selecciona las fechas 'Desde' y 'Hasta'.", "info");
          return;
        }
        state.salesCustomFrom = from;
        state.salesCustomTo = to;
        state.salesPeriod = 'custom';
        renderSalesModule();
        showToast(`Ventas filtradas del ${formatDateVE(from)} al ${formatDateVE(to)}`, "info");
      });
    }

    document.querySelectorAll('[data-sales-channel]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-sales-channel]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.salesChannel = btn.dataset.salesChannel;
        renderSalesModule();
      });
    });

    const toggleVoided = document.getElementById('sales-toggle-voided');
    if (toggleVoided) {
      toggleVoided.addEventListener('change', (e) => {
        state.salesShowVoided = !!e.target.checked;
        renderSalesModule();
      });
    }

    const salesSearch = document.getElementById('sales-search-input');
    if (salesSearch) {
      salesSearch.addEventListener('input', (e) => {
        state.salesSearch = e.target.value;
        renderSalesModule();
      });
    }

    // Modal Venta Directa
    const dsClientSelect = document.getElementById('ds-client-select');
    if (dsClientSelect) {
      dsClientSelect.addEventListener('change', () => {
        const val = dsClientSelect.value;
        const nameEl = document.getElementById('ds-client-name');
        const phoneEl = document.getElementById('ds-client-phone');
        const salonEl = document.getElementById('ds-client-salon');
        if (!val) return;
        const cli = (state.clients || []).find(c => (c.id || c.telefono || c.nombre) === val);
        if (cli) {
          if (nameEl) nameEl.value = cli.nombre || '';
          if (phoneEl) phoneEl.value = cli.telefono || '';
          if (salonEl) salonEl.value = [cli.salonNegocio, cli.zonaMaracaibo].filter(Boolean).join(' · ');
        }
      });
    }

    const dsProdFilter = document.getElementById('ds-prod-filter');
    if (dsProdFilter) {
      dsProdFilter.addEventListener('input', (e) => populateDirectSaleProducts(e.target.value));
    }

    const dsProdSelect = document.getElementById('ds-prod-select');
    if (dsProdSelect) dsProdSelect.addEventListener('change', handleDirectSaleProductChange);

    const btnDsAdd = document.getElementById('btn-ds-add-item');
    if (btnDsAdd) btnDsAdd.addEventListener('click', handleAddDirectSaleCatalogItem);

    const btnToggleDsCustom = document.getElementById('btn-toggle-ds-custom');
    if (btnToggleDsCustom) {
      btnToggleDsCustom.addEventListener('click', () => {
        const box = document.getElementById('ds-custom-item-box');
        if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
      });
    }

    const btnDsAddCustom = document.getElementById('btn-ds-add-custom');
    if (btnDsAddCustom) btnDsAddCustom.addEventListener('click', handleAddDirectSaleCustomItem);

    const formDirectSale = document.getElementById('form-direct-sale');
    if (formDirectSale) formDirectSale.addEventListener('submit', handleSaveDirectSale);

    // Botón rápido "➕ Nuevo Pedido Manual / WhatsApp" desde la pestaña Pedidos (abre directo en Delivery)
    const btnOrdersNewManual = document.getElementById('btn-orders-new-manual');
    if (btnOrdersNewManual) {
      btnOrdersNewManual.addEventListener('click', () => openDirectSaleModal(null, 'delivery-maracaibo'));
    }

    // Controles de Delivery GPS + Mapa Estilo Yummy + Descuento dentro del modal de Venta / Pedido
    const btnDsPickup = document.getElementById('btn-ds-mode-pickup');
    const btnDsDelivery = document.getElementById('btn-ds-mode-delivery');
    if (btnDsPickup) btnDsPickup.addEventListener('click', () => setDirectSaleDeliveryMode('pickup'));
    if (btnDsDelivery) btnDsDelivery.addEventListener('click', () => setDirectSaleDeliveryMode('delivery-maracaibo'));

    const dsZoneSel = document.getElementById('ds-delivery-zone');
    if (dsZoneSel) {
      dsZoneSel.addEventListener('change', () => {
        const opt = dsZoneSel.selectedOptions[0];
        if (!opt || !opt.value) return;
        const parts = opt.value.split(',');
        const lat = parseFloat(parts[0]);
        const lng = parseFloat(parts[1]);
        const zoneName = opt.dataset.name || opt.textContent.trim();
        const addrInp = document.getElementById('ds-delivery-address');
        if (addrInp && !addrInp.value.trim()) addrInp.value = zoneName;
        const coords = sanitizeMaracaiboCoords(lat, lng);
        if (coords) applyDirectSaleGpsCoords(coords, zoneName, true);
      });
    }

    const btnDsCalcGps = document.getElementById('btn-ds-calc-gps');
    if (btnDsCalcGps) btnDsCalcGps.addEventListener('click', () => calculateDirectSaleGpsFromInput(true));

    const dsCoordsInp = document.getElementById('ds-delivery-coords');
    if (dsCoordsInp) {
      dsCoordsInp.addEventListener('change', () => {
        if (dsCoordsInp.value.trim()) calculateDirectSaleGpsFromInput(true);
      });
    }

    const btnDsMyGps = document.getElementById('btn-ds-my-gps');
    if (btnDsMyGps) {
      btnDsMyGps.addEventListener('click', () => {
        if (!navigator.geolocation) {
          showToast('Tu navegador no soporta GPS directo. Usa el mapa o pega el enlace de Google Maps.', 'info');
          return;
        }
        btnDsMyGps.disabled = true;
        btnDsMyGps.textContent = '📡...';
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            btnDsMyGps.disabled = false;
            btnDsMyGps.textContent = '🛰️ GPS';
            const coords = sanitizeMaracaiboCoords(pos.coords.latitude, pos.coords.longitude);
            if (coords) applyDirectSaleGpsCoords(coords, 'GPS actual', true);
          },
          () => {
            btnDsMyGps.disabled = false;
            btnDsMyGps.textContent = '🛰️ GPS';
            showToast('No se pudo obtener GPS. Toca el mapa o pega el link de WhatsApp.', 'info');
          },
          { enableHighAccuracy: true, timeout: 8000 }
        );
      });
    }

    const dsDelFeeInp = document.getElementById('ds-delivery-fee-usd');
    if (dsDelFeeInp) dsDelFeeInp.addEventListener('input', updateDirectSaleSummary);

    const dsDiscountInp = document.getElementById('ds-discount-usd');
    if (dsDiscountInp) dsDiscountInp.addEventListener('input', updateDirectSaleSummary);

    // Puente desde Modal Finanzas -> Registro de Ventas
    const btnFinBridge = document.getElementById('btn-fin-bridge-to-sale');
    if (btnFinBridge) {
      btnFinBridge.addEventListener('click', () => {
        const mFin = document.getElementById('modal-finance-entry');
        if (mFin) mFin.style.display = 'none';
        const salesTab = document.querySelector('[data-tab="admin-sales"]');
        if (salesTab) salesTab.click();
        openDirectSaleModal();
      });
    }

    // Filtros de Pedidos
    document.querySelectorAll('[data-order-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-order-filter]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderAdminOrders(btn.dataset.orderFilter);
      });
    });

    // Filtros de Período Contable en Finanzas (exclusivo de Finanzas)
    document.querySelectorAll('.btn-filter-date:not(.btn-sales-period)').forEach(btn => {
      btn.addEventListener('click', () => {
        const period = btn.dataset.period;
        document.querySelectorAll('.btn-filter-date:not(.btn-sales-period)').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.financeDatePeriod = period;

        const customBox = document.getElementById('finance-custom-range-inputs');
        if (customBox) {
          customBox.style.display = period === 'custom' ? 'flex' : 'none';
        }

        if (period !== 'custom') {
          renderFinancesTable();
        }
      });
    });

    const btnApplyCustom = document.getElementById('btn-apply-custom-range');
    if (btnApplyCustom) {
      btnApplyCustom.addEventListener('click', () => {
        const from = document.getElementById('fin-range-from').value;
        const to = document.getElementById('fin-range-to').value;
        if (!from || !to) {
          showToast("Selecciona las fechas 'Desde' y 'Hasta'.", "warning");
          return;
        }
        state.financeCustomFrom = from;
        state.financeCustomTo = to;
        renderFinancesTable();
        showToast(`Período contable filtrado: ${from} al ${to}`, "info");
      });
    }

    // Modales Cerrar
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = document.getElementById(btn.dataset.closeModal);
        if (m) m.style.display = 'none';
      });
    });

    // Formularios
    const btnNewProd = document.getElementById('btn-new-product');
    if (btnNewProd) btnNewProd.addEventListener('click', () => openProductModal(null));

    const formProd = document.getElementById('form-product-entry');
    if (formProd) formProd.addEventListener('submit', handleSaveProduct);

    // Eliminar insumo desde el modal de Inventario (local + nube + foto en Drive)
    const btnDelProdAdmin = document.getElementById('btn-delete-product-admin');
    if (btnDelProdAdmin) {
      btnDelProdAdmin.addEventListener('click', async () => {
        const prodId = document.getElementById('prod-id').value;
        const searchEl = document.getElementById('inv-search-input');
        await deleteProductFromCloudAdmin(prodId, btnDelProdAdmin, searchEl ? searchEl.value : '');
      });
    }

    // Subida de foto principal con encuadrador 1080×1080 hacia Google Drive
    const prodFileAdmin = document.getElementById('prod-file-upload-admin');
    if (prodFileAdmin) {
      prodFileAdmin.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const imgInput = document.getElementById('prod-image-url');
        const imgPrev = document.getElementById('prod-image-preview');
        const statusEl = document.getElementById('prod-upload-status');
        const oldUrl = imgInput ? imgInput.value.trim() : '';
        const prodId = document.getElementById('prod-id') ? document.getElementById('prod-id').value : '';
        openPhotoCropperAdmin(file, async (dataUrl) => {
          if (statusEl) statusEl.textContent = '☁️ Subiendo 1080×1080 a Drive...';
          if (imgPrev) imgPrev.src = dataUrl;
          const res = await syncWithSheets('upload_photo', {
            base64: dataUrl,
            fileName: file.name || 'insumo.jpg',
            subfolder: 'productos',
            oldUrl: oldUrl,
            productId: prodId
          }, true);
          if (res && res.success && res.data && res.data.url) {
            if (imgInput) imgInput.value = res.data.url;
            if (imgPrev) imgPrev.src = res.data.url;
            if (statusEl) statusEl.textContent = '✅ Foto 1080×1080 guardada en Drive';
            showToast('☁️ Foto 1080×1080 subida a Drive. Presiona "Guardar Insumo".', 'success');
          } else {
            if (imgInput) imgInput.value = dataUrl;
            if (statusEl) statusEl.textContent = '⚠️ Solo local';
            showToast('⚠️ Actualiza Code.gs en Apps Script para activar subida a Drive.', 'info');
          }
        });
        prodFileAdmin.value = '';
      });
    }

    // Subida de fotos adicionales a la galería (1080×1080)
    const adminGalInput = document.getElementById('admin-gallery-upload-input');
    if (adminGalInput) {
      adminGalInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const prodId = document.getElementById('prod-id') ? document.getElementById('prod-id').value : '';
        openPhotoCropperAdmin(file, async (dataUrl) => {
          showToast('☁️ Subiendo foto adicional 1080×1080 a Drive...', 'info');
          const res = await syncWithSheets('upload_photo', {
            base64: dataUrl,
            fileName: `gal_${file.name || 'foto.jpg'}`,
            subfolder: 'productos',
            oldUrl: '',
            productId: prodId
          }, true);
          const finalUrl = (res && res.success && res.data && res.data.url) ? res.data.url : dataUrl;
          adminGalleryUrls.push(finalUrl);
          renderAdminGallery();
          showToast(
            (res && res.success) ? '☁️ Foto añadida a la galería. Presiona "Guardar Insumo".' : '💾 Foto añadida localmente.',
            (res && res.success) ? 'success' : 'info'
          );
        });
        adminGalInput.value = '';
      });
    }

    // =========================================================================
    // GESTOR SEGURO DE RUBROS / CATEGORÍAS (SINCRONIZADO EN LA NUBE)
    // =========================================================================
    const catModal = document.getElementById('modal-manage-categories');
    const catListEl = document.getElementById('cat-manager-list');
    const catForm = document.getElementById('form-add-category');
    const catInput = document.getElementById('input-new-category-name');
    const baseKeys = new Set(DEFAULT_CATEGORIES_ADMIN.map(normalizeCategoryKeyAdmin));

    function renderCategoriesManager() {
      if (!catListEl) return;
      const allCats = getAllCategoriesAdmin();
      catListEl.innerHTML = allCats.map(cat => {
        const isBase = baseKeys.has(normalizeCategoryKeyAdmin(cat));
        const usedCount = (state.products || []).filter(p => normalizeCategoryKeyAdmin(p.categoria) === normalizeCategoryKeyAdmin(cat)).length;
        const canDelete = !isBase && usedCount === 0;
        const safeCat = escapeHtmlAdmin(cat);
        return `
          <div class="cat-manager-row">
            <div class="cat-manager-info">
              <span class="cat-manager-name">${safeCat}</span>
              <span class="cat-badge-type ${isBase ? 'base' : 'custom'}">${isBase ? 'Base' : 'Personalizado'}</span>
              <span class="cat-manager-count">${usedCount} ${usedCount === 1 ? 'insumo' : 'insumos'}</span>
            </div>
            ${canDelete
              ? `<button type="button" class="btn-secondary" data-del-cat="${safeCat}" style="padding:4px 10px; font-size:0.74rem; color:#dc2626; border-color:rgba(220,38,38,0.3);">🗑️ Quitar</button>`
              : `<span style="font-size:0.72rem; color:var(--text-muted); font-weight:600;">${isBase ? '🔒 Base' : '🔒 En uso'}</span>`
            }
          </div>
        `;
      }).join('');

      catListEl.querySelectorAll('[data-del-cat]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const targetCat = btn.dataset.delCat;
          if (!targetCat) return;
          const usedCount = (state.products || []).filter(p => normalizeCategoryKeyAdmin(p.categoria) === normalizeCategoryKeyAdmin(targetCat)).length;
          if (usedCount > 0) {
            showToast(`No se puede eliminar "${targetCat}" porque tiene ${usedCount} insumo(s) asignados.`, 'error');
            return;
          }
          if (!confirm(`¿Quitar el rubro personalizado "${targetCat}"?`)) return;
          const kDel = normalizeCategoryKeyAdmin(targetCat);
          state.config.customCategories = (state.config.customCategories || []).filter(c => normalizeCategoryKeyAdmin(c) !== kDel);
          saveState();
          populateAdminCategorySelect();
          renderCategoriesManager();
          await syncWithSheets('update_config', {
            key: 'CUSTOM_CATEGORIES_JSON',
            value: JSON.stringify(state.config.customCategories)
          }, true);
          showToast(`🗑️ Rubro "${targetCat}" eliminado y sincronizado.`, 'success');
        });
      });
    }

    async function addCustomCategorySafe(rawName) {
      const clean = sanitizeCategoryNameAdmin(rawName);
      if (clean.length < 2) {
        showToast('Escribe un nombre de rubro válido (mínimo 2 letras).', 'error');
        return null;
      }
      const existingAll = getAllCategoriesAdmin();
      const normNew = normalizeCategoryKeyAdmin(clean);
      if (existingAll.some(c => normalizeCategoryKeyAdmin(c) === normNew)) {
        showToast(`El rubro "${clean}" ya existe en tu catálogo.`, 'info');
        return null;
      }
      const currentCustom = Array.isArray(state.config.customCategories) ? state.config.customCategories.slice() : [];
      if (currentCustom.length >= 30) {
        showToast('Se alcanzó el límite seguro de 30 rubros personalizados.', 'error');
        return null;
      }
      currentCustom.push(clean);
      state.config.customCategories = currentCustom;
      saveState();
      populateAdminCategorySelect(clean);
      renderCategoriesManager();
      const res = await syncWithSheets('update_config', {
        key: 'CUSTOM_CATEGORIES_JSON',
        value: JSON.stringify(currentCustom)
      }, true);
      showToast(
        (res && res.success)
          ? `☁️ Rubro "${clean}" guardado en la nube y listo para usar.`
          : `🏷️ Rubro "${clean}" agregado localmente.`,
        'success'
      );
      return clean;
    }

    function openCategoriesManagerModal() {
      renderCategoriesManager();
      if (catInput) catInput.value = '';
      if (catModal) catModal.style.display = 'flex';
      setTimeout(() => { if (catInput) catInput.focus(); }, 60);
    }

    const btnManageCats = document.getElementById('btn-manage-categories');
    const btnOpenCatsCfg = document.getElementById('btn-open-categories-from-cfg');
    if (btnManageCats) btnManageCats.addEventListener('click', openCategoriesManagerModal);
    if (btnOpenCatsCfg) btnOpenCatsCfg.addEventListener('click', openCategoriesManagerModal);

    if (catForm) {
      catForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!catInput) return;
        const submitBtn = document.getElementById('btn-submit-new-category');
        if (submitBtn) submitBtn.disabled = true;
        const added = await addCustomCategorySafe(catInput.value);
        if (submitBtn) submitBtn.disabled = false;
        if (added) catInput.value = '';
      });
    }

    const btnInlineAddCat = document.getElementById('btn-inline-add-category');
    if (btnInlineAddCat) {
      btnInlineAddCat.addEventListener('click', async () => {
        const typed = prompt('🏷️ Nombre del nuevo rubro / categoría (ej: Maquillaje, Skincare):');
        if (!typed) return;
        const added = await addCustomCategorySafe(typed);
        if (added) {
          const catSelEl = document.getElementById('prod-category');
          if (catSelEl) {
            catSelEl.value = added;
            const prodId = document.getElementById('prod-id') ? document.getElementById('prod-id').value : '';
            if (!prodId) {
              const skuInput = document.getElementById('prod-sku');
              if (skuInput) skuInput.value = generateUniqueProductSKU(added, state.products);
            }
          }
        }
      });
    }

    // =========================================================================
    // COMPARTIR ENLACE PÚBLICO DE LA TIENDA (SIEMPRE LA URL DE LA TIENDA PÚBLICA)
    // =========================================================================
    function getCleanPublicStoreUrl() {
      return PUBLIC_STORE_URL;
    }

    // =========================================================================
    // GENERADOR DE CÓDIGO QR PURO (ISO-18004 ECC-M, 100 % OFFLINE SIN APIS)
    // =========================================================================
    const QR_GF_EXP = new Uint8Array(512);
    const QR_GF_LOG = new Uint8Array(256);
    (function initQrGalois() {
      let x = 1;
      for (let i = 0; i < 255; i++) {
        QR_GF_EXP[i] = x;
        QR_GF_LOG[x] = i;
        x <<= 1;
        if (x & 0x100) x ^= 0x11d;
      }
      for (let i = 255; i < 512; i++) QR_GF_EXP[i] = QR_GF_EXP[i - 255];
    })();

    function qrPolyMul(a, b) {
      const out = new Uint8Array(a.length + b.length - 1);
      for (let i = 0; i < a.length; i++) {
        for (let j = 0; j < b.length; j++) {
          if (a[i] && b[j]) out[i + j] ^= QR_GF_EXP[QR_GF_LOG[a[i]] + QR_GF_LOG[b[j]]];
        }
      }
      return out;
    }

    function qrComputeRsEc(dataBytes, ecLen) {
      let gen = new Uint8Array([1]);
      for (let i = 0; i < ecLen; i++) gen = qrPolyMul(gen, new Uint8Array([1, QR_GF_EXP[i]]));
      const rem = new Uint8Array(dataBytes.length + ecLen);
      rem.set(dataBytes);
      for (let i = 0; i < dataBytes.length; i++) {
        const coef = rem[i];
        if (coef !== 0) {
          for (let j = 0; j < gen.length; j++) {
            if (gen[j]) rem[i + j] ^= QR_GF_EXP[QR_GF_LOG[gen[j]] + QR_GF_LOG[coef]];
          }
        }
      }
      return rem.slice(dataBytes.length);
    }

    function generateQrMatrix(text) {
      const utf8 = Array.from(new TextEncoder().encode(String(text || '')));
      // Versiones 1..10, nivel de corrección M (15 % recuperación, óptimo para URLs)
      const VERSIONS_M = [
        [1, 26, 10, 1, 16, 0, 0, []],
        [2, 44, 16, 1, 28, 0, 0, [6, 18]],
        [3, 70, 26, 1, 44, 0, 0, [6, 22]],
        [4, 100, 18, 2, 32, 0, 0, [6, 26]],
        [5, 134, 24, 2, 43, 0, 0, [6, 30]],
        [6, 172, 16, 4, 27, 0, 0, [6, 34]],
        [7, 196, 18, 4, 31, 0, 0, [6, 22, 38]],
        [8, 242, 22, 2, 38, 2, 39, [6, 24, 42]],
        [9, 292, 22, 3, 36, 2, 37, [6, 26, 46]],
        [10, 346, 26, 4, 43, 1, 44, [6, 28, 50]]
      ];
      let spec = null;
      for (const v of VERSIONS_M) {
        const totalDataCW = v[3] * v[4] + v[5] * v[6];
        const countBits = v[0] < 10 ? 8 : 16;
        if (4 + countBits + utf8.length * 8 <= totalDataCW * 8) {
          spec = v;
          break;
        }
      }
      if (!spec) spec = VERSIONS_M[VERSIONS_M.length - 1];

      const [ver, , ecPerBlk, g1Blks, g1Data, g2Blks, g2Data, alignCenters] = spec;
      const totalDataCW = g1Blks * g1Data + g2Blks * g2Data;
      const bits = [];
      const pushBits = (val, len) => {
        for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
      };
      pushBits(0b0100, 4); // Modo Byte
      pushBits(utf8.length, ver < 10 ? 8 : 16);
      utf8.forEach(b => pushBits(b, 8));
      const maxBits = totalDataCW * 8;
      for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
      while (bits.length % 8 !== 0) bits.push(0);
      const dataCW = [];
      for (let i = 0; i < bits.length; i += 8) {
        let byte = 0;
        for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
        dataCW.push(byte);
      }
      let padToggle = 0;
      while (dataCW.length < totalDataCW) {
        dataCW.push(padToggle++ % 2 === 0 ? 0xec : 0x11);
      }

      const dataBlocks = [];
      const ecBlocks = [];
      let offset = 0;
      for (let b = 0; b < g1Blks; b++) {
        const slice = new Uint8Array(dataCW.slice(offset, offset + g1Data));
        offset += g1Data;
        dataBlocks.push(slice);
        ecBlocks.push(qrComputeRsEc(slice, ecPerBlk));
      }
      for (let b = 0; b < g2Blks; b++) {
        const slice = new Uint8Array(dataCW.slice(offset, offset + g2Data));
        offset += g2Data;
        dataBlocks.push(slice);
        ecBlocks.push(qrComputeRsEc(slice, ecPerBlk));
      }

      const finalStream = [];
      const maxDataLen = Math.max(g1Data, g2Data);
      for (let i = 0; i < maxDataLen; i++) {
        for (const blk of dataBlocks) if (i < blk.length) finalStream.push(blk[i]);
      }
      for (let i = 0; i < ecPerBlk; i++) {
        for (const ec of ecBlocks) if (i < ec.length) finalStream.push(ec[i]);
      }

      const size = ver * 4 + 17;
      const base = Array.from({ length: size }, () => new Uint8Array(size));
      const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
      const setMod = (r, c, dark) => {
        if (r < 0 || c < 0 || r >= size || c >= size) return;
        base[r][c] = dark ? 1 : 0;
        isFunc[r][c] = 1;
      };

      const drawFinder = (r0, c0) => {
        for (let dr = -1; dr <= 7; dr++) {
          for (let dc = -1; dc <= 7; dc++) {
            const r = r0 + dr, c = c0 + dc;
            if (r < 0 || c < 0 || r >= size || c >= size) continue;
            const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
            const dark = inOuter && (
              dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
              (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
            );
            setMod(r, c, dark);
          }
        }
      };
      drawFinder(0, 0);
      drawFinder(0, size - 7);
      drawFinder(size - 7, 0);

      for (let i = 8; i < size - 8; i++) {
        setMod(6, i, i % 2 === 0);
        setMod(i, 6, i % 2 === 0);
      }

      for (const r of alignCenters) {
        for (const c of alignCenters) {
          if (isFunc[r][c]) continue;
          for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
              setMod(r + dr, c + dc, dark);
            }
          }
        }
      }

      // Reservar áreas de formato
      for (let i = 0; i <= 8; i++) {
        if (!isFunc[8][i]) setMod(8, i, false);
        if (!isFunc[i][8]) setMod(i, 8, false);
      }
      for (let i = 0; i < 8; i++) {
        setMod(8, size - 1 - i, false);
        setMod(size - 1 - i, 8, false);
      }
      setMod(4 * ver + 9, 8, true); // Módulo oscuro fijo

      // Información de versión para V7+
      if (ver >= 7) {
        let rem = ver << 12;
        for (let i = 5; i >= 0; i--) {
          if (rem & (1 << (i + 12))) rem ^= (0x1f25 << i);
        }
        const vBits = (ver << 12) | rem;
        for (let i = 0; i < 18; i++) {
          const dark = Boolean((vBits >>> i) & 1);
          const a = Math.floor(i / 3);
          const b = size - 11 + (i % 3);
          setMod(a, b, dark);
          setMod(b, a, dark);
        }
      }

      // Colocar bits en zig-zag
      const streamBits = [];
      finalStream.forEach(byte => {
        for (let i = 7; i >= 0; i--) streamBits.push((byte >>> i) & 1);
      });
      let bitIdx = 0;
      let dirUp = true;
      for (let col = size - 1; col > 0; col -= 2) {
        if (col === 6) col--;
        for (let step = 0; step < size; step++) {
          const row = dirUp ? (size - 1 - step) : step;
          for (let dc = 0; dc < 2; dc++) {
            const c = col - dc;
            if (!isFunc[row][c]) {
              base[row][c] = bitIdx < streamBits.length ? streamBits[bitIdx++] : 0;
            }
          }
        }
        dirUp = !dirUp;
      }

      const maskFns = [
        (r, c) => (r + c) % 2 === 0,
        (r) => r % 2 === 0,
        (r, c) => c % 3 === 0,
        (r, c) => (r + c) % 3 === 0,
        (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
        (r, c) => ((r * c) % 2 + (r * c) % 3) === 0,
        (r, c) => (((r * c) % 2 + (r * c) % 3) % 2) === 0,
        (r, c) => (((r + c) % 2 + (r * c) % 3) % 2) === 0
      ];

      const applyFormat = (mat, maskId) => {
        const data5 = (0b00 << 3) | maskId; // ECC Level M = 00
        let rem = data5 << 10;
        for (let i = 4; i >= 0; i--) {
          if (rem & (1 << (i + 10))) rem ^= (0x537 << i);
        }
        const fmt = ((data5 << 10) | rem) ^ 0x5412;
        const coords1 = [
          [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
          [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
        ];
        const coords2 = [
          [size - 1, 8], [size - 2, 8], [size - 3, 8], [size - 4, 8], [size - 5, 8], [size - 6, 8], [size - 7, 8],
          [8, size - 8], [8, size - 7], [8, size - 6], [8, size - 5], [8, size - 4], [8, size - 3], [8, size - 2], [8, size - 1]
        ];
        for (let i = 0; i < 15; i++) {
          const bit = (fmt >>> (14 - i)) & 1;
          mat[coords1[i][0]][coords1[i][1]] = bit;
          mat[coords2[i][0]][coords2[i][1]] = bit;
        }
      };

      const scoreMatrix = (mat) => {
        let penalty = 0;
        for (let r = 0; r < size; r++) {
          let run = 1;
          for (let c = 1; c < size; c++) {
            if (mat[r][c] === mat[r][c - 1]) {
              run++;
              if (run === 5) penalty += 3;
              else if (run > 5) penalty += 1;
            } else run = 1;
          }
        }
        for (let c = 0; c < size; c++) {
          let run = 1;
          for (let r = 1; r < size; r++) {
            if (mat[r][c] === mat[r - 1][c]) {
              run++;
              if (run === 5) penalty += 3;
              else if (run > 5) penalty += 1;
            } else run = 1;
          }
        }
        for (let r = 0; r < size - 1; r++) {
          for (let c = 0; c < size - 1; c++) {
            const v = mat[r][c];
            if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) penalty += 3;
          }
        }
        let darkCount = 0;
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) darkCount += mat[r][c];
        }
        const pctDiff = Math.abs(Math.round((darkCount * 100) / (size * size)) - 50);
        penalty += Math.floor(pctDiff / 5) * 10;
        return penalty;
      };

      let bestMat = null;
      let bestScore = Infinity;
      for (let m = 0; m < 8; m++) {
        const cand = base.map((row, r) => {
          const copy = new Uint8Array(row);
          for (let c = 0; c < size; c++) {
            if (!isFunc[r][c] && maskFns[m](r, c)) copy[c] ^= 1;
          }
          return copy;
        });
        applyFormat(cand, m);
        const sc = scoreMatrix(cand);
        if (sc < bestScore) {
          bestScore = sc;
          bestMat = cand;
        }
      }
      return bestMat;
    }

    function drawQrOnCanvas(canvas, text, fgColor = '#3a0e27', bgColor = '#ffffff', quietModules = 4) {
      if (!canvas) return false;
      const mat = generateQrMatrix(text);
      const n = mat.length;
      const totalMods = n + quietModules * 2;
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, w, h);
      const cell = Math.floor(Math.min(w, h) / totalMods);
      const qrPx = cell * totalMods;
      const offX = Math.floor((w - qrPx) / 2);
      const offY = Math.floor((h - qrPx) / 2);
      ctx.fillStyle = fgColor;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (mat[r][c]) {
            ctx.fillRect(offX + (c + quietModules) * cell, offY + (r + quietModules) * cell, cell, cell);
          }
        }
      }
      return true;
    }

    function triggerPngDownload(canvas, filename) {
      const link = document.createElement('a');
      link.download = filename;
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }

    function downloadCleanQrPng() {
      const publicUrl = getCleanPublicStoreUrl();
      const c = document.createElement('canvas');
      c.width = 1000;
      c.height = 1000;
      drawQrOnCanvas(c, publicUrl, '#1f0815', '#ffffff', 4);
      triggerPngDownload(c, 'QR_Tiendas_Yolo_Catalogo.png');
      showToast('🖼️ Código QR (PNG 1000×1000) descargado.', 'success');
    }

    function downloadBrandedQrPoster() {
      const publicUrl = getCleanPublicStoreUrl();
      const W = 1080;
      const H = 1350;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');

      const renderPoster = (logoImg) => {
        // Fondo pastel lujo
        const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
        bgGrad.addColorStop(0, '#fdf2f8');
        bgGrad.addColorStop(0.55, '#ffffff');
        bgGrad.addColorStop(1, '#fce7f3');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        // Encabezado ciruela / rosa Yolo
        const headGrad = ctx.createLinearGradient(0, 0, W, 280);
        headGrad.addColorStop(0, '#8d2d62');
        headGrad.addColorStop(0.55, '#c4548e');
        headGrad.addColorStop(1, '#d585ac');
        ctx.fillStyle = headGrad;
        ctx.fillRect(0, 0, W, 275);

        // Logo circular centrado
        const cx = W / 2;
        if (logoImg) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, 108, 66, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.lineWidth = 6;
          ctx.strokeStyle = '#f9dbe9';
          ctx.stroke();
          ctx.clip();
          ctx.drawImage(logoImg, cx - 64, 44, 128, 128);
          ctx.restore();
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 54px Georgia, serif';
        ctx.fillText('Tiendas Yolo®', cx, 224);
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.font = '600 24px sans-serif';
        ctx.fillText('Insumos para uñas, belleza y cuidado personal', cx, 258);

        // Título central
        ctx.fillStyle = '#5c173d';
        ctx.font = 'bold 42px sans-serif';
        ctx.fillText('¡Escanea y compra online!', cx, 355);
        ctx.fillStyle = '#7c4765';
        ctx.font = '500 26px sans-serif';
        ctx.fillText('Catálogo actualizado · Precios al día · Pedidos por WhatsApp', cx, 398);

        // Tarjeta blanca contenedora del QR
        const cardX = 165, cardY = 440, cardW = 750, cardH = 680, rad = 36;
        ctx.save();
        ctx.shadowColor = 'rgba(141, 45, 98, 0.16)';
        ctx.shadowBlur = 32;
        ctx.shadowOffsetY = 12;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(cardX + rad, cardY);
        ctx.arcTo(cardX + cardW, cardY, cardX + cardW, cardY + cardH, rad);
        ctx.arcTo(cardX + cardW, cardY + cardH, cardX, cardY + cardH, rad);
        ctx.arcTo(cardX, cardY + cardH, cardX, cardY, rad);
        ctx.arcTo(cardX, cardY, cardX + cardW, cardY, rad);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = '#e7b5ce';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Dibujar matriz QR nítida dentro de la tarjeta
        const qrCanvas = document.createElement('canvas');
        qrCanvas.width = 610;
        qrCanvas.height = 610;
        drawQrOnCanvas(qrCanvas, publicUrl, '#330c22', '#ffffff', 3);
        ctx.drawImage(qrCanvas, cx - 305, cardY + 35);

        // Pie con enlace y redes
        ctx.fillStyle = '#8d2d62';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText('moigon2408xp-pixel.github.io/Tiendas-Yolo', cx, 1185);

        ctx.fillStyle = '#5c3c4e';
        ctx.font = '600 25px sans-serif';
        ctx.fillText('Instagram & TikTok: @tiendas.yolo  ·  WhatsApp: 0414-6553430', cx, 1236);

        ctx.fillStyle = '#9c6e87';
        ctx.font = '500 22px sans-serif';
        ctx.fillText('Maracaibo, Venezuela  ·  Delivery GPS & Envíos Nacionales', cx, 1286);

        triggerPngDownload(c, 'Tarjeta_QR_Tiendas_Yolo.png');
        showToast('⬇️ Tarjeta QR lista para imprimir o compartir descargada.', 'success');
      };

      const logo = new Image();
      logo.crossOrigin = 'anonymous';
      logo.onload = () => renderPoster(logo);
      logo.onerror = () => renderPoster(null);
      logo.src = 'logo-yolo.png';
    }

    const shareModal = document.getElementById('modal-share-store');
    const shareUrlInput = document.getElementById('share-store-url-input');
    const shareQrCanvas = document.getElementById('share-store-qr-canvas');
    const btnShareTop = document.getElementById('btn-share-store-top');
    const btnShareCfg = document.getElementById('btn-share-store-from-cfg');
    const btnShareCopyInline = document.getElementById('btn-share-copy-inline');
    const btnShareNative = document.getElementById('btn-share-native');
    const btnShareWa = document.getElementById('btn-share-whatsapp');
    const btnDownloadQrPoster = document.getElementById('btn-download-qr-poster');
    const btnDownloadQrClean = document.getElementById('btn-download-qr-clean');

    function openShareStoreModal() {
      const publicUrl = getCleanPublicStoreUrl();
      if (shareUrlInput) shareUrlInput.value = publicUrl;
      if (shareQrCanvas) drawQrOnCanvas(shareQrCanvas, publicUrl, '#3a0e27', '#ffffff', 3);
      if (shareModal) shareModal.style.display = 'flex';
    }

    if (btnDownloadQrPoster) btnDownloadQrPoster.addEventListener('click', downloadBrandedQrPoster);
    if (btnDownloadQrClean) btnDownloadQrClean.addEventListener('click', downloadCleanQrPng);

    async function copyPublicStoreLink() {
      const publicUrl = getCleanPublicStoreUrl();
      try {
        await navigator.clipboard.writeText(publicUrl);
        showToast('📋 Enlace público de la tienda copiado. ¡Listo para pegar!', 'success');
      } catch (e) {
        if (shareUrlInput) {
          shareUrlInput.select();
          document.execCommand('copy');
          showToast('📋 Enlace público copiado.', 'success');
        }
      }
    }

    if (btnShareTop) btnShareTop.addEventListener('click', openShareStoreModal);
    if (btnShareCfg) btnShareCfg.addEventListener('click', openShareStoreModal);
    if (btnShareCopyInline) btnShareCopyInline.addEventListener('click', copyPublicStoreLink);

    if (btnShareNative) {
      btnShareNative.addEventListener('click', async () => {
        const publicUrl = getCleanPublicStoreUrl();
        const inviteText = '✨🌸 ¡Conoce el catálogo oficial de Tiendas Yolo®! Insumos para uñas, belleza y cuidado personal con precios actualizados al día:';
        if (navigator.share) {
          try {
            await navigator.share({
              title: 'Tiendas Yolo® | Catálogo Oficial',
              text: inviteText,
              url: publicUrl
            });
            return;
          } catch (e) {
            if (e && e.name === 'AbortError') return;
          }
        }
        await copyPublicStoreLink();
      });
    }

    if (btnShareWa) {
      btnShareWa.addEventListener('click', () => {
        const publicUrl = getCleanPublicStoreUrl();
        const msg = `✨🌸 ¡Hola! Te invito a ver el catálogo oficial de *Tiendas Yolo®* con todos nuestros insumos y precios actualizados:\n${publicUrl}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
      });
    }

    // Enlace seguro hacia Modo Edición Web (pasa token HMAC-SHA256 de corta vida consumido al instante)
    const btnOpenLiveEditor = document.getElementById('btn-open-live-editor');
    if (btnOpenLiveEditor) {
      btnOpenLiveEditor.addEventListener('click', () => {
        if (hasValidAdminSession()) {
          try {
            const currentAdminUrl = window.location.href.split('?')[0].split('#')[0];
            localStorage.setItem('TY_ADMIN_EDIT_HANDOFF', JSON.stringify({
              active: true,
              user: sessionStorage.getItem('TY_ADMIN_ACTIVE_USER') || 'iyasely',
              role: sessionStorage.getItem(USER_ROLE_KEY) || 'admin',
              authToken: getAdminAuthToken(),
              adminUrl: currentAdminUrl,
              exp: Date.now() + 2 * 60 * 60 * 1000
            }));
          } catch (e) {}
        }
      });
    }

    // Instalación independiente como App / Ícono "Administrador" en Android & iPhone
    let deferredAdminPwaPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredAdminPwaPrompt = e;
    });
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw-admin.js').catch(() => {});
    }
    const btnInstallAdminPwa = document.getElementById('btn-install-admin-pwa');
    if (btnInstallAdminPwa) {
      btnInstallAdminPwa.addEventListener('click', async () => {
        if (deferredAdminPwaPrompt) {
          deferredAdminPwaPrompt.prompt();
          try { await deferredAdminPwaPrompt.userChoice; } catch (e) {}
          deferredAdminPwaPrompt = null;
          return;
        }
        const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
        if (isIOS) {
          alert('📲 Cómo instalar la App "Administrador" en tu iPhone:\n\n1. Toca el botón Compartir (⎋) en Safari.\n2. Elige "Agregar a pantalla de inicio".\n3. Verifica que diga "Administrador" y toca Agregar.');
        } else {
          alert('📲 Cómo instalar la App "Administrador" en tu Android:\n\n1. Toca los 3 puntos (⋮) arriba a la derecha en Chrome.\n2. Toca "Añadir a pantalla de inicio" → "Instalar aplicación".\n3. Se instalará como una app aparte llamada "Administrador" en pantalla completa.');
        }
      });
    }

    // Regenerar SKU automático al cambiar categoría si es nuevo producto
    const catSelect = document.getElementById('prod-category');
    if (catSelect) {
      catSelect.addEventListener('change', () => {
        const prodId = document.getElementById('prod-id').value;
        if (!prodId) {
          const skuInput = document.getElementById('prod-sku');
          if (skuInput) skuInput.value = generateUniqueProductSKU(catSelect.value, state.products);
        }
      });
    }

    // Modal Cliente CRM
    const btnNewClient = document.getElementById('btn-new-client-crm');
    if (btnNewClient) {
      btnNewClient.addEventListener('click', () => {
        const form = document.getElementById('form-client-entry');
        if (form) form.reset();
        document.getElementById('modal-client-entry').style.display = 'flex';
      });
    }
    const formClient = document.getElementById('form-client-entry');
    if (formClient) formClient.addEventListener('submit', handleSaveClient);

    function populateFinanceClientSelect() {
      const sel = document.getElementById('fin-client-select');
      if (!sel) return;
      sel.innerHTML = '<option value="">-- Venta General / Mostrador (Sin adjudicar) --</option>';
      (state.clients || []).forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.id || c.telefono;
        const salon = c.salonNegocio && c.salonNegocio !== 'Particular' ? ` [${c.salonNegocio}]` : '';
        opt.textContent = `${c.nombre || 'Clienta'} (${c.telefono || 'Sin tlf'})${salon} - ${c.zonaMaracaibo || 'Maracaibo'}`;
        sel.appendChild(opt);
      });
      const formBox = document.getElementById('fin-quick-client-form');
      if (formBox) formBox.style.display = 'none';
      const qName = document.getElementById('fin-quick-name');
      if (qName) qName.value = '';
      const qPhone = document.getElementById('fin-quick-phone');
      if (qPhone) qPhone.value = '';
      const qSalon = document.getElementById('fin-quick-salon');
      if (qSalon) qSalon.value = '';
      const qZone = document.getElementById('fin-quick-zone');
      if (qZone) qZone.value = '';
    }

    // Finanzas Modal
    function openFinanceEntryModal() {
      const form = document.getElementById('form-finance-entry');
      if (form) form.reset();
      const finDate = document.getElementById('fin-date');
      if (finDate) finDate.value = getLocalDateISO();
      populateFinanceClientSelect();
      const clientSec = document.getElementById('fin-client-section');
      if (clientSec) clientSec.style.display = 'block';
      document.getElementById('modal-finance-entry').style.display = 'flex';
    }

    const btnNewFin = document.getElementById('btn-new-finance-entry');
    if (btnNewFin) btnNewFin.addEventListener('click', openFinanceEntryModal);

    const btnDashNewMov = document.getElementById('btn-dash-new-movement');
    if (btnDashNewMov) btnDashNewMov.addEventListener('click', openFinanceEntryModal);

    const btnDashQuickMov = document.getElementById('btn-dash-quick-movement');
    if (btnDashQuickMov) btnDashQuickMov.addEventListener('click', openFinanceEntryModal);

    const btnToggleQuick = document.getElementById('btn-toggle-quick-client');
    if (btnToggleQuick) {
      btnToggleQuick.addEventListener('click', () => {
        const formBox = document.getElementById('fin-quick-client-form');
        if (formBox) {
          formBox.style.display = formBox.style.display === 'none' ? 'block' : 'none';
        }
      });
    }

    const finTypeSel = document.getElementById('fin-type');
    if (finTypeSel) {
      finTypeSel.addEventListener('change', (e) => {
        const clientSec = document.getElementById('fin-client-section');
        if (clientSec) {
          clientSec.style.display = e.target.value === 'Ingreso' ? 'block' : 'none';
        }
      });
    }

    const formFin = document.getElementById('form-finance-entry');
    if (formFin) formFin.addEventListener('submit', handleSaveFinance);

    const finAmountUsdInput = document.getElementById('fin-amount-usd');
    if (finAmountUsdInput) {
      finAmountUsdInput.addEventListener('input', (e) => {
        const val = Number(e.target.value) || 0;
        const rate = getActiveStoreRate();
        const finAmountBs = document.getElementById('fin-amount-bs');
        if (finAmountBs) finAmountBs.value = (val * rate).toFixed(2);
      });
    }

    // Búsquedas
    const finSearch = document.getElementById('finances-search-input');
    if (finSearch) finSearch.addEventListener('input', (e) => renderFinancesTable(e.target.value));

    const invSearch = document.getElementById('inv-search-input');
    if (invSearch) invSearch.addEventListener('input', (e) => renderInventoryTable(e.target.value));

    // Filtros rápidos de Inventario: Todos vs Solo Críticos (v38.1)
    const btnInvFilterAll = document.getElementById('btn-inv-filter-all');
    if (btnInvFilterAll) {
      btnInvFilterAll.addEventListener('click', () => {
        state.inventoryCriticalOnly = false;
        renderInventoryTable();
      });
    }
    const btnInvFilterCritical = document.getElementById('btn-inv-filter-critical');
    if (btnInvFilterCritical) {
      btnInvFilterCritical.addEventListener('click', () => {
        state.inventoryCriticalOnly = !state.inventoryCriticalOnly;
        renderInventoryTable();
      });
    }

    // Tarjeta STOCK CRÍTICO interactiva + Desglose de Valoración del Inventario (v38.1)
    const kpiLowStockCard = document.getElementById('kpi-card-low-stock');
    const toggleCriticalStockDrawer = () => {
      state.dashboardCriticalExpanded = !state.dashboardCriticalExpanded;
      renderCriticalStockDrawer();
      if (state.dashboardCriticalExpanded) {
        const drawer = document.getElementById('dash-critical-stock-drawer');
        if (drawer && typeof drawer.scrollIntoView === 'function') {
          setTimeout(() => drawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 40);
        }
      }
    };
    if (kpiLowStockCard) {
      kpiLowStockCard.addEventListener('click', toggleCriticalStockDrawer);
      kpiLowStockCard.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          toggleCriticalStockDrawer();
        }
      });
    }

    const btnDashCritClose = document.getElementById('btn-dash-critical-close');
    if (btnDashCritClose) {
      btnDashCritClose.addEventListener('click', () => {
        state.dashboardCriticalExpanded = false;
        renderCriticalStockDrawer();
      });
    }

    const btnDashCritGotoInv = document.getElementById('btn-dash-critical-goto-inv');
    if (btnDashCritGotoInv) {
      btnDashCritGotoInv.addEventListener('click', () => {
        state.inventoryCriticalOnly = true;
        const searchEl = document.getElementById('inv-search-input');
        if (searchEl) searchEl.value = '';
        const invTabBtn = document.querySelector('[data-tab="admin-inventory"]');
        if (invTabBtn) invTabBtn.click();
        else renderInventoryTable('');
      });
    }

    const btnToggleValCats = document.getElementById('btn-toggle-inv-val-categories');
    if (btnToggleValCats) {
      btnToggleValCats.addEventListener('click', () => {
        state.dashboardValuationCatsExpanded = !state.dashboardValuationCatsExpanded;
        renderInventoryValuationPanel();
      });
    }

    // Protección 3 capas de stock en Inventario (v37.2)
    initInventoryScrollGuard();

    const btnToggleInvStockLock = document.getElementById('btn-toggle-inv-stock-lock');
    if (btnToggleInvStockLock) {
      btnToggleInvStockLock.addEventListener('click', () => {
        state.inventoryQuickStockUnlocked = !state.inventoryQuickStockUnlocked;
        renderInventoryTable();
        if (state.inventoryQuickStockUnlocked) {
          showToast('🔓 Ajuste Rápido (+/-) activo. Toca el botón superior al terminar para volver a proteger.', 'info');
        } else {
          showToast('🔒 Stock Protegido activo. Desplázate con tranquilidad sin riesgo de roces.', 'success');
        }
      });
    }

    // Mini modal «Ajustar Stock» (v37.2)
    const qsModal = document.getElementById('modal-quick-stock');
    const qsQtyInput = document.getElementById('input-qs-qty');
    const btnQsDec = document.getElementById('btn-qs-dec');
    const btnQsInc = document.getElementById('btn-qs-inc');
    const btnQsZero = document.getElementById('btn-qs-zero');
    const btnQsSave = document.getElementById('btn-qs-save');

    const stepQsInput = (delta) => {
      if (!qsQtyInput) return;
      const cur = Math.max(0, Math.floor(Number(qsQtyInput.value) || 0));
      qsQtyInput.value = String(Math.max(0, cur + delta));
      updateQuickStockDeltaPreview();
    };

    const saveQuickStockModal = () => {
      if (!qsQtyInput || !quickStockModalState.prodId) return;
      const raw = qsQtyInput.value.trim();
      const nextVal = raw === '' ? 0 : Math.max(0, Math.floor(Number(raw) || 0));
      const prodId = quickStockModalState.prodId;
      if (qsModal) qsModal.style.display = 'none';
      quickStockModalState.prodId = null;
      applyInventoryStockChange(prodId, nextVal, { source: 'modal', showUndo: true });
    };

    if (btnQsDec) btnQsDec.addEventListener('click', () => stepQsInput(-1));
    if (btnQsInc) btnQsInc.addEventListener('click', () => stepQsInput(1));
    if (btnQsZero) {
      btnQsZero.addEventListener('click', () => {
        if (!qsQtyInput) return;
        qsQtyInput.value = '0';
        updateQuickStockDeltaPreview();
      });
    }
    if (qsModal) {
      qsModal.querySelectorAll('[data-qs-delta]').forEach(chip => {
        chip.addEventListener('click', () => {
          const d = Number(chip.dataset.qsDelta || 0);
          if (d) stepQsInput(d);
        });
      });
      qsModal.addEventListener('click', (e) => {
        if (e.target === qsModal) qsModal.style.display = 'none';
      });
    }
    if (qsQtyInput) {
      qsQtyInput.addEventListener('input', updateQuickStockDeltaPreview);
      qsQtyInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          saveQuickStockModal();
        } else if (e.key === 'Escape' && qsModal) {
          qsModal.style.display = 'none';
        }
      });
    }
    if (btnQsSave) btnQsSave.addEventListener('click', saveQuickStockModal);

    const clientSearch = document.getElementById('clients-search-input');
    if (clientSearch) clientSearch.addEventListener('input', (e) => renderClientsGrid(e.target.value));

    const quoteSearch = document.getElementById('quotes-search-input');
    if (quoteSearch) quoteSearch.addEventListener('input', (e) => renderAdminQuotes(e.target.value));

    // Impresión Cotizaciones / Nota de Entrega
    const btnPrintQuote = document.getElementById('btn-print-quote');
    if (btnPrintQuote) {
      btnPrintQuote.addEventListener('click', () => {
        document.body.classList.add('printing-admin-quote-only');
        window.print();
        window.addEventListener('afterprint', () => {
          document.body.classList.remove('printing-admin-quote-only');
        }, { once: true });
        setTimeout(() => {
          document.body.classList.remove('printing-admin-quote-only');
        }, 2000);
      });
    }

    const btnQuoteSendWa = document.getElementById('btn-quote-send-wa');
    if (btnQuoteSendWa) {
      btnQuoteSendWa.addEventListener('click', () => {
        const ctx = activeQuoteModalContext;
        if (ctx && ctx.isReceipt) {
          const itemsLines = (ctx.items || []).map(it => {
            const q = Number(it.qty || it.quantity || 1);
            const p = Number(it.precio !== undefined ? it.precio : (it.precioUSD || 0));
            const totUsd = Number(it.total !== undefined ? it.total : (q * p));
            const label = it.tono ? `${it.nombre} (${it.tono})` : it.nombre;
            return `• ${q}x ${label} (${formatBsVE(totUsd * ctx.rate)} · Ref. $${totUsd.toFixed(2)})`;
          }).join('\n');
          const msg =
            `🧾 *TIENDAS YOLO® — NOTA DE ENTREGA*\n` +
            `🏢 *RIF:* J-503390468\n` +
            `🔖 *Nota:* #${ctx.quoteId}\n` +
            `📅 *Fecha:* ${ctx.dateStr}\n` +
            `👤 *Cliente:* ${ctx.clientName}\n` +
            `🚚 *Modalidad:* ${ctx.modalityLabel}\n` +
            `💳 *Pago:* ${ctx.payAcc}${ctx.refClean ? ' (Ref. ' + ctx.refClean + ')' : ''}\n` +
            (itemsLines ? `📦 *Insumos:*\n${itemsLines}\n` : '') +
            `💎 *TOTAL:* ${formatBsVE(ctx.grandTotalBs)} (Ref. $${ctx.grandTotalUSD.toFixed(2)})\n` +
            `_Gracias por preferir a Tiendas Yolo®_`;
          window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
          return;
        }
        const qId = document.getElementById('print-quote-id').textContent;
        const cName = document.getElementById('print-client-name').textContent;
        const tBs = document.getElementById('print-quote-grand-bs').textContent;
        const tUSD = document.getElementById('print-quote-grand-usd').textContent;
        const text = encodeURIComponent(`✨ *TIENDAS YOLO® — COTIZACIÓN FORMAL*\n🏢 *RIF:* J-503390468\n📄 *ID:* ${qId}\n👤 *Cliente:* ${cName}\n💎 *TOTAL:* ${tBs} (${tUSD})\n_Validez: 7 días continuos. Delivery en Maracaibo según dirección de entrega._`);
        window.open(`https://wa.me/?text=${text}`, '_blank');
      });
    }

    // Impresión y WhatsApp Reporte Z (Exclusivo Ticket Limpio)
    const btnPrintZ = document.getElementById('btn-print-report-z');
    if (btnPrintZ) {
      btnPrintZ.addEventListener('click', () => {
        document.body.classList.add('printing-report-z-only');
        window.print();
        window.addEventListener('afterprint', () => {
          document.body.classList.remove('printing-report-z-only');
        }, { once: true });
        setTimeout(() => {
          document.body.classList.remove('printing-report-z-only');
        }, 2000);
      });
    }

    const btnSendZWa = document.getElementById('btn-send-report-z-wa');
    if (btnSendZWa) {
      btnSendZWa.addEventListener('click', () => {
        const rzDate = document.getElementById('rz-date').textContent;
        const rzCash = document.getElementById('rz-cash-usd').textContent;
        const rzPmBs = document.getElementById('rz-pm-bs').textContent;
        const rzPmUsd = document.getElementById('rz-pm-usd').textContent;
        const rzBinance = document.getElementById('rz-binance-usd') ? document.getElementById('rz-binance-usd').textContent : '$0.00';
        const rzZelle = document.getElementById('rz-zelle-usd') ? document.getElementById('rz-zelle-usd').textContent : '$0.00';
        const rzSales = document.getElementById('rz-total-sales').textContent;
        const rzDeliv = document.getElementById('rz-deliveries-summary') ? document.getElementById('rz-deliveries-summary').textContent : '0 · $0.00';
        const rzExp = document.getElementById('rz-total-expenses').textContent;
        const rzNet = document.getElementById('rz-net-balance').textContent;

        const text = encodeURIComponent(
          `🧾 *TIENDAS YOLO® — CIERRE DE CAJA (REPORTE Z)*\n` +
          `🏢 *RIF:* J-503390468\n` +
          `📅 *Fecha:* ${rzDate}\n\n` +
          `💵 *Efectivo $:* ${rzCash}\n` +
          `📲 *Pago Móvil Bs:* ${rzPmBs} (${rzPmUsd})\n` +
          `🟡 *Binance Pay ($):* ${rzBinance}\n` +
          `🏦 *Zelle ($):* ${rzZelle}\n\n` +
          `📈 *Total Ventas Cobradas:* ${rzSales}\n` +
          `🛵 *Deliveries Cobrados:* ${rzDeliv}\n` +
          `📤 *Total Gastos:* ${rzExp}\n` +
          `💰 *Saldo Neto:* ${rzNet}\n\n` +
          `_Cierre verificado conforme · Tiendas Yolo Maracaibo_ ✨`
        );
        window.open(`https://wa.me/?text=${text}`, '_blank');
      });
    }

    // Config Sheets
    const btnSaveSheets = document.getElementById('btn-save-sheets-config');
    if (btnSaveSheets) {
      btnSaveSheets.addEventListener('click', () => {
        const url = document.getElementById('cfg-sheets-api-url').value.trim();
        markConfigSaved();
        state.config.sheetsApiUrl = url || DEFAULT_SHEETS_URL;
        saveState();
        updateCloudIndicator();
        showToast("URL de Google Sheets guardada permanentemente.", "success");
      });
    }

    const btnTestSheets = document.getElementById('btn-test-sheets-connection');
    if (btnTestSheets) {
      btnTestSheets.addEventListener('click', async () => {
        const res = await syncWithSheets('ping');
        const box = document.getElementById('cloud-sync-logs');
        if (box) {
          if (res.success && res.data) {
            const safeFolderUrl = /^https:\/\/drive\.google\.com\//i.test(String(res.data.photosFolderUrl || ''))
              ? escapeHtmlAdmin(res.data.photosFolderUrl)
              : '';
            const driveMsg = res.data.driveReady
              ? (safeFolderUrl
                  ? ` · 📁 Google Drive Fotos: <a href="${safeFolderUrl}" target="_blank" rel="noopener noreferrer" style="color:var(--ty-primary-dark); font-weight:700;">Carpeta Activa</a>`
                  : ' · 📁 Google Drive Fotos: Activo')
              : ' · ⚠️ Falta actualizar Code.gs v3.0 para fotos en Google Drive';
            box.innerHTML = `🟢 <strong>Conexión exitosa (v${escapeHtmlAdmin(res.data.storageVersion || 1)}):</strong> Backend de Tiendas Yolo respondió OK a las ${escapeHtmlAdmin(new Date().toLocaleTimeString())}${driveMsg}.`;
          } else {
            box.innerHTML = `⚠️ <strong>Respuesta:</strong> ${escapeHtmlAdmin(res.error || res.message || 'Verificada')}`;
          }
        }
      });
    }

    const btnForceSync = document.getElementById('btn-force-cloud-sync');
    if (btnForceSync) {
      btnForceSync.addEventListener('click', async () => {
        const ok = await syncCatalogFromCloudAdmin(false);
        if (!ok) {
          showToast("⚠️ No se pudo conectar con Google Sheets en este momento.", "error");
        }
      });
    }

    const btnPushInvCloud = document.getElementById('btn-push-inventory-cloud');
    if (btnPushInvCloud) {
      btnPushInvCloud.addEventListener('click', async () => {
        if (!state.products || state.products.length === 0) {
          showToast("No hay productos locales para subir.", "info");
          return;
        }
        if (!confirm(`¿Subir los ${state.products.length} productos locales a Google Sheets (reemplazando la hoja Inventario actual)?`)) return;
        const res = await syncWithSheets('bulk_sync_inventory', { products: state.products });
        if (res && res.success && res.data) {
          if (Array.isArray(res.data.inventario)) {
            state.products = res.data.inventario;
            saveState();
            renderInventoryTable();
          }
          showToast(`☁️ ¡${res.data.count || state.products.length} insumos respaldados en Google Sheets + Drive!`, "success");
        } else {
          showToast("⚠️ Actualiza primero Code.gs v2 en Apps Script para habilitar el respaldo masivo.", "error");
        }
      });
    }

    const btnSaveComm = document.getElementById('btn-save-commercial-config');
    if (btnSaveComm) {
      btnSaveComm.addEventListener('click', async () => {
        const waVal = document.getElementById('cfg-whatsapp') ? document.getElementById('cfg-whatsapp').value.trim() : '';
        const annVal = document.getElementById('cfg-top-announcement') ? document.getElementById('cfg-top-announcement').value.trim() : '';
        markConfigSaved();
        state.config.whatsappNumber = waVal || '584146553430';
        state.config.deliveryPerKm = 0.50;
        state.config.cashDiscountPercent = 0;
        if (annVal) state.config.topAnnouncement = annVal;
        try {
          const prevB = JSON.parse(localStorage.getItem('ty_banner_settings') || '{}');
          prevB.topAnnouncement = state.config.topAnnouncement || '';
          localStorage.setItem('ty_banner_settings', JSON.stringify(prevB));
        } catch (e) {}
        saveState();
        renderAdminDashboard();
        renderAllAdminModules();

        const prevTxt = btnSaveComm.textContent;
        btnSaveComm.disabled = true;
        btnSaveComm.textContent = '⏳ Guardando en la nube...';
        try {
          const [r1, r2] = await Promise.all([
            syncWithSheets('update_config', { key: 'whatsappNumber', value: state.config.whatsappNumber }, true),
            syncWithSheets('update_config', { key: 'TOP_ANNOUNCEMENT', value: state.config.topAnnouncement || '' }, true)
          ]);
          if ((r1 && r1.success) || (r2 && r2.success)) {
            markConfigSaved();
            showToast('💾 Parámetros y anuncio superior guardados en la nube.', 'success');
          } else {
            showToast('⚠️ Error al guardar en la nube; verifica conexión e intenta de nuevo.', 'error');
          }
        } finally {
          btnSaveComm.disabled = false;
          btnSaveComm.textContent = prevTxt;
        }
      });
    }

    // Mostrar / Ocultar inputs de PINs individuales
    const toggleShowPins = document.getElementById('cfg-toggle-show-pins');
    if (toggleShowPins) {
      toggleShowPins.addEventListener('change', () => {
        const t = toggleShowPins.checked ? 'text' : 'password';
        ['cfg-pin-iyasely', 'cfg-pin-carlos', 'cfg-pin-moises'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.type = t;
        });
      });
    }

    // Guardar PINs individuales cifrados server-side (PBKDF2-HMAC-SHA256) en Google Sheets
    const btnSavePins = document.getElementById('btn-save-user-pins');
    if (btnSavePins) {
      btnSavePins.addEventListener('click', async () => {
        const mapInputs = [
          { uid: 'iyasely', label: 'Iyasely', el: document.getElementById('cfg-pin-iyasely') },
          { uid: 'carlos', label: 'Carlos', el: document.getElementById('cfg-pin-carlos') },
          { uid: 'moises', label: 'Moisés', el: document.getElementById('cfg-pin-moises') }
        ];
        const pinsPayload = {};
        const updatedNames = [];

        for (const item of mapInputs) {
          const val = item.el ? item.el.value.trim() : '';
          if (!val) continue;
          if (val.length < 4) {
            showToast(`El PIN de ${item.label} debe tener al menos 4 caracteres.`, 'error');
            if (item.el) item.el.focus();
            return;
          }
          pinsPayload[item.uid] = val;
          updatedNames.push(item.label);
        }

        if (updatedNames.length === 0) {
          showToast('Escribe al menos un nuevo PIN antes de guardar.', 'info');
          return;
        }

        const prevText = btnSavePins.textContent;
        btnSavePins.disabled = true;
        btnSavePins.textContent = '☁️ Cifrando (PBKDF2)...';

        const res = await syncWithSheets('save_user_pins', { pins: pinsPayload }, true);

        btnSavePins.disabled = false;
        btnSavePins.textContent = prevText;

        mapInputs.forEach(item => { if (item.el) item.el.value = ''; });

        if (res && res.success) {
          if (res.data && res.data.pinStatus) {
            state.config.pinStatus = res.data.pinStatus;
            saveState();
          }
          loadSettingsInputs();
          showToast(`🔐 PIN cifrado (PBKDF2-SHA256) actualizado en la nube para: ${updatedNames.join(', ')}. La clave anterior quedó desactivada.`, 'success');
        } else {
          showToast(`⚠️ No se pudo actualizar el PIN en el servidor: ${(res && res.error) || 'Verifica tu conexión y Code.gs v3.0.'}`, 'error');
        }
      });
    }

    // Controles de Alertas en Tiempo Real de Nuevos Pedidos (v38.2)
    const btnTopbarAlerts = document.getElementById('btn-topbar-order-alerts');
    if (btnTopbarAlerts) {
      btnTopbarAlerts.addEventListener('click', () => {
        unlockAdminAudioContext();
        const cfgTab = document.querySelector('[data-tab="admin-settings"]');
        if (cfgTab) cfgTab.click();
        setTimeout(() => {
          const card = document.getElementById('card-order-alerts-settings');
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      });
    }

    const btnBannerView = document.getElementById('btn-banner-view-new-order');
    if (btnBannerView) {
      btnBannerView.addEventListener('click', navigateToPendingOrdersFromAlert);
    }

    const btnBannerDismiss = document.getElementById('btn-banner-dismiss-new-order');
    if (btnBannerDismiss) {
      btnBannerDismiss.addEventListener('click', () => {
        const banner = document.getElementById('admin-new-order-banner');
        if (banner) banner.style.display = 'none';
      });
    }

    const btnEnableNotif = document.getElementById('btn-enable-order-notifications');
    if (btnEnableNotif) {
      btnEnableNotif.addEventListener('click', () => {
        // Paso 1: validar soporte y contexto seguro de forma síncrona
        if (typeof Notification === 'undefined') {
          unlockAdminAudioContext();
          updateAlertControlsUI();
          showToast('ℹ️ Este navegador no soporta notificaciones nativas; el banner visual y el sonido siguen activos.', 'info');
          return;
        }
        if (!window.isSecureContext) {
          unlockAdminAudioContext();
          updateAlertControlsUI();
          showToast('ℹ️ Las notificaciones del sistema requieren HTTPS. El banner y sonido siguen activos.', 'info');
          return;
        }
        if (Notification.permission === 'denied') {
          unlockAdminAudioContext();
          updateAlertControlsUI();
          renderAlertHelpBox('denied');
          showToast('🔒 Permiso bloqueado en este navegador. Sigue la guía en pantalla (candado en la barra de dirección → Notificaciones → Permitir).', 'error');
          return;
        }
        if (Notification.permission === 'granted') {
          unlockAdminAudioContext();
          updateAlertControlsUI();
          playNewOrderChime();
          showToast('✅ Las notificaciones ya están activadas en este dispositivo.', 'success');
          return;
        }

        // Paso 2: invocar Notification.requestPermission() DIRECTA y SÍNCRONAMENTE como primera acción del click
        const handlePermissionResult = (perm) => {
          unlockAdminAudioContext();
          updateAlertControlsUI();
          if (perm === 'granted') {
            showToast('🔔 ¡Notificaciones activadas en este dispositivo!', 'success');
            playNewOrderChime();
            sendNativeNewOrderNotification([{
              id: 'ACTIVO',
              cliente: 'Notificaciones activadas',
              totalUSD: 0,
              totalBs: 0
            }], true);
          } else if (perm === 'denied') {
            renderAlertHelpBox('denied');
            showToast('🔒 Permiso bloqueado. Haz clic en el candado junto a la dirección web → Notificaciones → Permitir.', 'error');
          } else {
            showToast('ℹ️ Permiso pendiente. Puedes volver a intentarlo cuando desees.', 'info');
          }
        };

        try {
          let handled = false;
          const onPerm = (p) => {
            if (handled) return;
            handled = true;
            handlePermissionResult(p);
          };
          const maybePromise = Notification.requestPermission(onPerm);
          if (maybePromise && typeof maybePromise.then === 'function') {
            maybePromise.then(onPerm).catch(() => {
              showToast('⚠️ No se pudo solicitar permiso de notificaciones en este navegador.', 'error');
            });
          }
          unlockAdminAudioContext();
        } catch (err) {
          unlockAdminAudioContext();
          showToast('⚠️ No se pudo solicitar permiso de notificaciones en este dispositivo.', 'error');
        }
      });
    }

    const soundToggleEl = document.getElementById('cfg-alert-sound-toggle');
    if (soundToggleEl) {
      soundToggleEl.addEventListener('change', () => {
        unlockAdminAudioContext();
        setAlertSoundEnabled(soundToggleEl.checked);
        if (soundToggleEl.checked) {
          playNewOrderChime();
          showToast('🔊 Sonido de alerta de nuevos pedidos activado.', 'success');
        } else {
          showToast('🔕 Sonido de alerta silenciado (el banner visual seguirá activo).', 'info');
        }
      });
    }

    const btnTestAlert = document.getElementById('btn-test-order-alert');
    if (btnTestAlert) {
      btnTestAlert.addEventListener('click', () => {
        unlockAdminAudioContext();
        const storeRate = getActiveStoreRate();
        triggerNewOrderAlert([{
          id: 'TEST-' + String(Date.now()).slice(-4),
          cliente: 'Cliente de Prueba',
          totalUSD: 15.00,
          totalBs: 15.00 * storeRate,
          estado: 'Pendiente de verificación',
          origen: 'web'
        }], { isTest: true });
        const hasNative = (typeof Notification !== 'undefined' && Notification.permission === 'granted');
        showToast(hasNative
          ? '🧪 Alerta de prueba ejecutada (banner, sonido y notificación del sistema).'
          : '🧪 Alerta en pantalla y sonido ejecutados (activa el permiso del navegador arriba para avisos del SO).', 'success');
      });
    }

    const btnSaveAlertEmails = document.getElementById('btn-save-alert-emails');
    if (btnSaveAlertEmails) {
      btnSaveAlertEmails.addEventListener('click', async () => {
        const inp = document.getElementById('cfg-order-alert-emails');
        const raw = inp ? inp.value.trim() : '';
        const emailRe = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/;
        const cleaned = raw
          ? raw.split(/[,;\s]+/).map(s => s.trim().toLowerCase()).filter((s, idx, arr) => s && emailRe.test(s) && arr.indexOf(s) === idx).slice(0, 5)
          : [];
        if (raw && cleaned.length === 0) {
          showToast('⚠️ Ingresa al menos un correo electrónico válido (ej: nombre@gmail.com).', 'error');
          return;
        }
        const finalStr = cleaned.join(', ');
        if (inp) inp.value = finalStr;
        markConfigSaved();
        state.config.orderAlertEmails = finalStr;
        saveState();

        const prevTxt = btnSaveAlertEmails.textContent;
        btnSaveAlertEmails.disabled = true;
        btnSaveAlertEmails.textContent = '⏳ Guardando...';
        try {
          const res = await syncWithSheets('update_config', { key: 'ORDER_ALERT_EMAILS', value: finalStr }, true);
          if (res && res.success) {
            markConfigSaved();
            showToast(finalStr
              ? `📧 Correos de aviso guardados en la nube (${cleaned.length}).`
              : '📧 Aviso por correo desactivado en la nube.', 'success');
          } else {
            showToast(`⚠️ Error al guardar correos en la nube: ${(res && (res.error || res.message)) || 'sin conexión'}.`, 'error');
          }
        } finally {
          btnSaveAlertEmails.disabled = false;
          btnSaveAlertEmails.textContent = prevTxt;
        }
      });
    }

    // Controladores del Visor de Comprobante de Pago
    const closeVoucherBtn = document.getElementById('btn-close-voucher-viewer');
    const closeVoucherModalBtn = document.getElementById('btn-close-voucher-modal');
    const voucherModal = document.getElementById('modal-voucher-viewer');
    if (closeVoucherBtn && voucherModal) {
      closeVoucherBtn.addEventListener('click', () => { voucherModal.style.display = 'none'; });
    }
    if (closeVoucherModalBtn && voucherModal) {
      closeVoucherModalBtn.addEventListener('click', () => { voucherModal.style.display = 'none'; });
    }
    if (voucherModal) {
      voucherModal.addEventListener('click', (e) => {
        if (e.target === voucherModal) voucherModal.style.display = 'none';
      });
    }

    // Exportaciones CSV
    const btnExpOrders = document.getElementById('btn-export-orders-csv');
    if (btnExpOrders) {
      btnExpOrders.addEventListener('click', () => {
        const rows = [["ID", "Fecha", "Cliente", "Telefono", "Tipo Entrega", "Metodo Pago", "Total USD", "Total Bs", "Estado"]].concat(
          state.orders.map(o => [o.id, o.fecha, o.cliente, o.telefono, o.tipoEntrega, o.metodoPago, o.totalUSD, o.totalBs, o.estado])
        );
        exportToCSV("Tiendas_Yolo_Pedidos.csv", rows);
      });
    }

    const btnExpFin = document.getElementById('btn-export-finances-csv');
    if (btnExpFin) {
      btnExpFin.addEventListener('click', () => {
        const rows = [["ID", "Fecha", "Tipo", "Categoria", "Descripcion", "Cuenta", "Monto USD", "Monto Bs"]].concat(
          state.finances.map(f => [f.id, f.fecha, f.tipo, f.categoria, f.descripcion, f.cuentaMetodo, f.montoUSD, f.montoBs])
        );
        exportToCSV("Tiendas_Yolo_Finanzas.csv", rows);
      });
    }

    const btnExpInv = document.getElementById('btn-export-inventory-csv');
    if (btnExpInv) {
      btnExpInv.addEventListener('click', () => {
        const rows = [["ID", "SKU", "Nombre", "Categoria", "Precio USD", "Costo USD", "Stock Actual"]].concat(
          state.products.map(p => [p.id, p.sku, p.nombre, p.categoria, p.precioUSD, p.costoUSD, p.stockActual])
        );
        exportToCSV("Tiendas_Yolo_Inventario.csv", rows);
      });
    }

    // Backup JSON
    const btnDlBackup = document.getElementById('btn-download-backup-json');
    if (btnDlBackup) {
      btnDlBackup.addEventListener('click', () => {
        const jsonStr = "data:text/json;charset=utf-8," + encodeURIComponent(localStorage.getItem(STORAGE_KEY) || "{}");
        const a = document.createElement('a');
        a.href = jsonStr;
        a.download = `Tiendas_Yolo_Backup_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
      });
    }

    const inputRestore = document.getElementById('input-restore-backup-json');
    if (inputRestore) {
      inputRestore.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = function(evt) {
            try {
              const parsed = JSON.parse(evt.target.result);
              if (parsed.products) {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
                loadState();
                renderAllAdminModules();
                showToast("Copia de seguridad restaurada exitosamente.", "success");
              }
            } catch (err) {
              showToast("Error al procesar archivo JSON.", "error");
            }
          };
          reader.readAsText(file);
        }
      });
    }

    // Botón nueva cotización en modal
    // =========================================================================
    // CREADOR INTERACTIVO DE COTIZACIONES PRO & SIMULADOR DE MÁRGENES
    // =========================================================================
    let currentQuoteItems = [];

    function recalculateQuoteBuilderTotals() {
      const discountPct = Number(document.getElementById('qb-discount-pct') ? document.getElementById('qb-discount-pct').value : 0) || 0;
      const rate = getActiveStoreRate();

      const totalSelling = currentQuoteItems.reduce((sum, item) => sum + (item.precio * item.qty), 0);
      const totalCost = currentQuoteItems.reduce((sum, item) => sum + (item.costo * item.qty), 0);
      const discountAmount = totalSelling * (discountPct / 100);
      const finalSellingUSD = Math.max(0, totalSelling - discountAmount);
      const netProfitUSD = finalSellingUSD - totalCost;
      const marginPct = finalSellingUSD > 0 ? ((netProfitUSD / finalSellingUSD) * 100).toFixed(1) : 0;

      const elTotalUSD = document.getElementById('qb-total-usd');
      if (elTotalUSD) elTotalUSD.textContent = formatBsVE(finalSellingUSD * rate);
      const elTotalBs = document.getElementById('qb-total-bs');
      if (elTotalBs) elTotalBs.textContent = `Ref. $${finalSellingUSD.toFixed(2)}`;
      const elCostUSD = document.getElementById('qb-cost-usd');
      if (elCostUSD) elCostUSD.textContent = `$${totalCost.toFixed(2)}`;
      const elProfitUSD = document.getElementById('qb-profit-usd');
      if (elProfitUSD) elProfitUSD.textContent = `${netProfitUSD >= 0 ? '+' : ''}$${netProfitUSD.toFixed(2)}`;
      const elProfitBs = document.getElementById('qb-profit-bs');
      if (elProfitBs) elProfitBs.textContent = formatBsVE(netProfitUSD * rate);
      const elMarginPct = document.getElementById('qb-margin-pct');
      if (elMarginPct) elMarginPct.textContent = `${marginPct}%`;
    }

    function renderQuoteBuilderItemsTable() {
      const tbody = document.getElementById('qb-items-tbody');
      if (!tbody) return;

      if (currentQuoteItems.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:14px;">No hay insumos añadidos a la cotización aún.</td></tr>`;
        recalculateQuoteBuilderTotals();
        return;
      }

      tbody.innerHTML = currentQuoteItems.map((item, idx) => {
        const itemSelling = item.precio * item.qty;
        const itemCost = item.costo * item.qty;
        const itemProfit = itemSelling - itemCost;
        return `
          <tr>
            <td><strong>${item.nombre}</strong></td>
            <td>${item.qty}</td>
            <td>$${item.costo.toFixed(2)}</td>
            <td>$${item.precio.toFixed(2)}</td>
            <td><strong>$${itemSelling.toFixed(2)}</strong></td>
            <td><strong style="color:${itemProfit >= 0 ? '#10b981' : '#ef4444'};">+$${itemProfit.toFixed(2)}</strong></td>
            <td>
              <button type="button" class="btn-micro" data-qb-remove="${idx}" style="color:#ef4444; border-color:rgba(239,68,68,0.3);" title="Quitar insumo">✕</button>
            </td>
          </tr>
        `;
      }).join('');

      tbody.querySelectorAll('[data-qb-remove]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.qbRemove);
          currentQuoteItems.splice(idx, 1);
          renderQuoteBuilderItemsTable();
        });
      });

      recalculateQuoteBuilderTotals();
    }

    const btnQuoteBuilder = document.getElementById('btn-open-quote-builder');
    if (btnQuoteBuilder) {
      btnQuoteBuilder.addEventListener('click', () => {
        currentQuoteItems = [];
        const form = document.getElementById('form-create-quote');
        if (form) form.reset();

        // Populate select with active products (precio Bs. a Tasa Tienda + Ref. $)
        const selectProd = document.getElementById('qb-select-product');
        if (selectProd) {
          selectProd.innerHTML = state.products.map(p => {
            const pr = computePublicBcvPrice(p.precioUSD);
            return `<option value="${p.id}" data-name="${escapeHtmlAdmin(p.nombre)}" data-price="${pr.baseUsd}" data-cost="${p.costoUSD || 0}">${escapeHtmlAdmin(p.nombre)} — ${formatBsVE(pr.bsAmount)} (Ref. $${pr.baseUsd.toFixed(2)} · Costo: $${(p.costoUSD || 0).toFixed(2)})</option>`;
          }).join('');
        }

        renderQuoteBuilderItemsTable();
        const m = document.getElementById('modal-quote-builder');
        if (m) m.style.display = 'flex';
      });
    }

    const btnQbAdd = document.getElementById('btn-qb-add-item');
    if (btnQbAdd) {
      btnQbAdd.addEventListener('click', () => {
        const selectProd = document.getElementById('qb-select-product');
        const qtyInput = document.getElementById('qb-add-qty');
        if (!selectProd || !qtyInput) return;

        const selOption = selectProd.selectedOptions[0];
        if (!selOption) return;

        const pId = selectProd.value;
        const pName = selOption.dataset.name || selOption.textContent;
        const pPrice = Number(selOption.dataset.price) || 0;
        const pCost = Number(selOption.dataset.cost) || 0;
        const qty = Math.max(1, Number(qtyInput.value) || 1);

        const existing = currentQuoteItems.find(i => i.id === pId);
        if (existing) {
          existing.qty += qty;
        } else {
          currentQuoteItems.push({
            id: pId,
            nombre: pName,
            precio: pPrice,
            costo: pCost,
            qty: qty
          });
        }

        qtyInput.value = 1;
        renderQuoteBuilderItemsTable();
      });
    }

    const qbDiscountInput = document.getElementById('qb-discount-pct');
    if (qbDiscountInput) {
      qbDiscountInput.addEventListener('input', recalculateQuoteBuilderTotals);
    }

    const formCreateQuote = document.getElementById('form-create-quote');
    if (formCreateQuote) {
      formCreateQuote.addEventListener('submit', (e) => {
        e.preventDefault();
        if (currentQuoteItems.length === 0) {
          alert('Por favor agrega al menos un insumo a la cotización.');
          return;
        }

        const clientName = document.getElementById('qb-client-name').value.trim();
        const clientPhone = document.getElementById('qb-client-phone').value.trim();
        const clientZone = document.getElementById('qb-client-zone').value.trim() || 'Maracaibo';
        const discountPct = Number(document.getElementById('qb-discount-pct').value || 0);

        const totalSelling = currentQuoteItems.reduce((s, i) => s + (i.precio * i.qty), 0);
        const totalCost = currentQuoteItems.reduce((s, i) => s + (i.costo * i.qty), 0);
        const finalTotalUSD = Math.max(0, totalSelling - (totalSelling * (discountPct / 100)));
        const netProfitUSD = finalTotalUSD - totalCost;
        const marginPct = finalTotalUSD > 0 ? ((netProfitUSD / finalTotalUSD) * 100).toFixed(1) : 0;

        const quoteObj = {
          id: generateUniqueRecordId('COT', state.quotes, 4),
          fecha: new Date().toLocaleDateString('es-VE'),
          cliente: clientName,
          telefono: clientPhone,
          salonAcademia: clientZone,
          descuentoPct: discountPct,
          items: currentQuoteItems.map(i => ({
            nombre: i.nombre,
            qty: i.qty,
            precio: i.precio,
            costo: i.costo,
            total: i.precio * i.qty
          })),
          subtotalUSD: totalSelling,
          totalUSD: finalTotalUSD,
          costUSD: totalCost,
          profitUSD: netProfitUSD,
          marginPct: marginPct
        };

        state.quotes.unshift(quoteObj);
        saveState();
        renderAdminQuotes();

        document.getElementById('modal-quote-builder').style.display = 'none';
        showQuoteModal(quoteObj);
        showToast('✅ Cotización generada con margen calculado.');
      });
    }

    // =========================================================================
    // FILTROS CRM DE CLIENTES
    // =========================================================================
    document.querySelectorAll('[data-crm-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-crm-filter]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.activeCrmFilter = btn.dataset.crmFilter;
        renderClientsGrid(document.getElementById('clients-search-input') ? document.getElementById('clients-search-input').value : '');
      });
    });

    // =========================================================================
    // GUARDAR CUENTAS DE PAGO SINCRONIZADAS EN GOOGLE SHEETS (v38.4 + Code.gs v3.2)
    // =========================================================================
    const btnSavePayments = document.getElementById('btn-save-payments-config');
    if (btnSavePayments) {
      btnSavePayments.addEventListener('click', async () => {
        const paymentSettings = {
          pmBank: document.getElementById('cfg-pm-bank') ? document.getElementById('cfg-pm-bank').value.trim() : '',
          pmId: document.getElementById('cfg-pm-id') ? document.getElementById('cfg-pm-id').value.trim() : '',
          pmPhone: document.getElementById('cfg-pm-phone') ? document.getElementById('cfg-pm-phone').value.trim() : '',
          binanceId: document.getElementById('cfg-binance-id') ? document.getElementById('cfg-binance-id').value.trim() : '',
          binanceEmail: document.getElementById('cfg-binance-email') ? document.getElementById('cfg-binance-email').value.trim() : '',
          zelleEmail: document.getElementById('cfg-zelle-email') ? document.getElementById('cfg-zelle-email').value.trim() : '',
          cashNotes: document.getElementById('cfg-cash-notes') ? document.getElementById('cfg-cash-notes').value.trim() : ''
        };
        markConfigSaved();
        localStorage.setItem('ty_payment_settings', JSON.stringify(paymentSettings));
        state.config.paymentSettings = paymentSettings;
        state.config.paymentInfo = [
          paymentSettings.pmBank,
          paymentSettings.pmId,
          paymentSettings.pmPhone,
          paymentSettings.binanceId ? `Binance ID: ${paymentSettings.binanceId}` : ''
        ].filter(Boolean).join(' | ');
        saveState();

        const prevTxt = btnSavePayments.textContent;
        btnSavePayments.disabled = true;
        btnSavePayments.textContent = '⏳ Guardando en la nube...';
        try {
          const res = await syncWithSheets('update_config', {
            key: 'PAYMENT_SETTINGS_JSON',
            value: JSON.stringify(paymentSettings)
          }, true);
          if (res && res.success) {
            markConfigSaved();
            if (document.getElementById('cfg-pm-id')) document.getElementById('cfg-pm-id').value = paymentSettings.pmId;
            if (document.getElementById('cfg-pm-phone')) document.getElementById('cfg-pm-phone').value = paymentSettings.pmPhone;
            if (document.getElementById('cfg-binance-id')) document.getElementById('cfg-binance-id').value = paymentSettings.binanceId;
            if (document.getElementById('cfg-binance-email')) document.getElementById('cfg-binance-email').value = paymentSettings.binanceEmail;
            if (document.getElementById('cfg-zelle-email')) document.getElementById('cfg-zelle-email').value = paymentSettings.zelleEmail;
            if (document.getElementById('cfg-cash-notes')) document.getElementById('cfg-cash-notes').value = paymentSettings.cashNotes;
            showToast('✅ Cuentas de pago guardadas y sincronizadas en la nube para todos tus clientes.', 'success');
          } else {
            const errMsg = (res && (res.error || res.message)) || 'No se recibió confirmación del servidor';
            showToast(`⚠️ Error al guardar en la nube: ${errMsg}. Verifica tu conexión o vuelve a iniciar sesión.`, 'error');
          }
        } catch (err) {
          showToast(`⚠️ Error al guardar cuentas en la nube: ${err && err.message ? err.message : 'Fallo de red'}`, 'error');
        } finally {
          btnSavePayments.disabled = false;
          btnSavePayments.textContent = prevTxt;
        }
      });
    }

    // =========================================================================
    // FORZAR ACTUALIZACIÓN EN DISPOSITIVOS (BORRADO DE CACHÉ PWA)
    // =========================================================================
    function triggerDeviceForceRefresh() {
      const newVersion = `${ADMIN_APP_VERSION}_${Date.now()}`;
      localStorage.setItem('ty_system_version', newVersion);

      if ('caches' in window) {
        caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k))));
      }

      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ action: 'skipWaiting' });
        navigator.serviceWorker.controller.postMessage({ action: 'clearCache' });
      }

      const lblVer = document.getElementById('lbl-system-version-active');
      if (lblVer) lblVer.textContent = `Versión: ${ADMIN_APP_VERSION} Oficial`;

      showToast('🔄 ¡Caché invalidada! Todos los teléfonos y computadoras descargarán la versión nueva inmediatamente.', 'success');
    }

    const btnTopbarRefresh = document.getElementById('btn-topbar-force-refresh');
    if (btnTopbarRefresh) btnTopbarRefresh.addEventListener('click', triggerDeviceForceRefresh);

    const btnGlobalRefresh = document.getElementById('btn-force-cache-clear-global');
    if (btnGlobalRefresh) btnGlobalRefresh.addEventListener('click', triggerDeviceForceRefresh);

    // Vista previa de imagen al editar insumo
    const prodImgInput = document.getElementById('prod-image-url');
    if (prodImgInput) {
      prodImgInput.addEventListener('input', (e) => {
        const prev = document.getElementById('prod-image-preview');
        if (prev) prev.src = e.target.value.trim() || 'logo-yolo.png';
      });
    }

    const btnDashSeeAll = document.getElementById('btn-dash-see-all-orders');
    if (btnDashSeeAll) {
      btnDashSeeAll.addEventListener('click', () => {
        const ordersTabBtn = document.querySelector('[data-tab="admin-orders"]');
        if (ordersTabBtn) ordersTabBtn.click();
      });
    }

    const bcvPill = document.getElementById('topbar-bcv-pill');
    if (bcvPill) {
      bcvPill.style.cursor = 'pointer';
      bcvPill.addEventListener('click', () => {
        const cfgTab = document.querySelector('[data-tab="admin-settings"]');
        if (cfgTab) cfgTab.click();
        setTimeout(() => {
          const card = document.getElementById('card-rates-control');
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      });
    }
  }

  // =========================================================================
  // GESTIÓN DE PERFILES DE ADMINISTRACIÓN MULTI-USUARIO
  // =========================================================================
  function initAdminProfileSwitcher() {
    const badgeEl = document.getElementById('admin-profile-badge');
    const nameEl = document.getElementById('admin-profile-name');
    const activeUserId = sessionStorage.getItem('TY_ADMIN_ACTIVE_USER') || 'moises';
    const activeUser = ADMIN_USERS[activeUserId] || ADMIN_USERS.moises;

    if (nameEl) nameEl.textContent = activeUser.name;
    if (badgeEl) {
      badgeEl.title = `Sesión activa: ${activeUser.name} (Toca para cambiar de usuario o bloquear)`;
      badgeEl.style.cursor = 'pointer';
      badgeEl.onclick = () => {
        handleLockSession();
      };
    }
  }

  function pickLatestHistoricRateAdmin(arr) {
    if (!Array.isArray(arr) || arr.length === 0) return null;
    let best = null;
    let bestFecha = '';
    for (let i = 0; i < arr.length; i++) {
      const item = arr[i];
      if (!item || typeof item !== 'object') continue;
      const avg = Number(item.promedio || item.venta || item.compra || 0);
      const fecha = String(item.fecha || '').slice(0, 10);
      if (avg > 0 && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        if (!best || fecha >= bestFecha) {
          best = { promedio: avg, fecha };
          bestFecha = fecha;
        }
      }
    }
    return best;
  }

  // =========================================================================
  // CONSULTA EN TIEMPO REAL TASAS REFERENCIALES (BCV $, BCV € Y BINANCE)
  // Igual que Rectificadora Renacer: JAMÁS sobrescribe tasaFijaTienda
  // =========================================================================
  async function fetchLiveBcvRateAdmin(showFeedback = false) {
    const topRateEl = document.getElementById('topbar-bcv-rate');
    const pillEl = document.getElementById('topbar-bcv-pill');
    if (showFeedback && pillEl) pillEl.style.opacity = '0.6';

    try {
      const bcvSyncMode = (state.config && state.config.bcvSyncMode) || 'bcv_direct';
      const usePublishedNext = bcvSyncMode !== 'fecha_valor';
      const noCache = { cache: "no-cache" };

      const [histUsdRes, histEurRes, usdRes, eurRes, parRes] = await Promise.allSettled([
        usePublishedNext ? fetch("https://ve.dolarapi.com/v1/historicos/dolares/oficial", noCache) : Promise.resolve(null),
        usePublishedNext ? fetch("https://ve.dolarapi.com/v1/historicos/euros/oficial", noCache) : Promise.resolve(null),
        fetch("https://ve.dolarapi.com/v1/dolares/oficial", noCache),
        fetch("https://ve.dolarapi.com/v1/euros/oficial", noCache),
        fetch("https://ve.dolarapi.com/v1/dolares/paralelo", noCache)
      ]);

      let histUsd = null;
      if (histUsdRes.status === 'fulfilled' && histUsdRes.value && histUsdRes.value.ok) {
        try { histUsd = pickLatestHistoricRateAdmin(await histUsdRes.value.json()); } catch (e) {}
      }

      let curUsd = null;
      if (usdRes.status === 'fulfilled' && usdRes.value && usdRes.value.ok) {
        try {
          const d = await usdRes.value.json();
          const avg = Number(d.promedio || d.venta || d.compra || 0);
          if (avg > 0) curUsd = { promedio: avg, fecha: String(d.fechaActualizacion || '').slice(0, 10) };
        } catch (e) {}
      }

      let histEur = null;
      if (histEurRes.status === 'fulfilled' && histEurRes.value && histEurRes.value.ok) {
        try { histEur = pickLatestHistoricRateAdmin(await histEurRes.value.json()); } catch (e) {}
      }

      let curEur = null;
      if (eurRes.status === 'fulfilled' && eurRes.value && eurRes.value.ok) {
        try {
          const d = await eurRes.value.json();
          const avg = Number(d.promedio || d.venta || d.compra || 0);
          if (avg > 0) curEur = { promedio: avg, fecha: String(d.fechaActualizacion || '').slice(0, 10) };
        } catch (e) {}
      }

      let usdVal = 0;
      let eurVal = 0;
      let parVal = 0;
      let fechaValor = '';
      let bcvSource = 'dolarapi';

      if (usePublishedNext && histUsd && (!curUsd || !curUsd.fecha || histUsd.fecha >= curUsd.fecha)) {
        usdVal = histUsd.promedio;
        fechaValor = histUsd.fecha;
        bcvSource = 'bcv.org.ve';
      } else if (curUsd) {
        usdVal = curUsd.promedio;
        fechaValor = curUsd.fecha;
        bcvSource = 'dolarapi';
      } else if (histUsd) {
        usdVal = histUsd.promedio;
        fechaValor = histUsd.fecha;
        bcvSource = 'bcv.org.ve';
      }

      if (usdVal <= 0) {
        try {
          const fb = await fetch("https://open.er-api.com/v6/latest/USD", noCache);
          if (fb.ok) {
            const fd = await fb.json();
            if (fd && fd.rates && Number(fd.rates.VES) > 0) usdVal = Number(fd.rates.VES);
          }
        } catch (e) {}
      }

      if (usePublishedNext && histEur && (!curEur || !curEur.fecha || histEur.fecha >= curEur.fecha)) {
        eurVal = histEur.promedio;
      } else if (curEur) {
        eurVal = curEur.promedio;
      } else if (histEur) {
        eurVal = histEur.promedio;
      }

      if (eurVal <= 0) {
        try {
          const fb = await fetch("https://open.er-api.com/v6/latest/EUR", noCache);
          if (fb.ok) {
            const fd = await fb.json();
            if (fd && fd.rates && Number(fd.rates.VES) > 0) eurVal = Number(fd.rates.VES);
          }
        } catch (e) {}
      }

      if (parRes.status === 'fulfilled' && parRes.value && parRes.value.ok) {
        try {
          const d = await parRes.value.json();
          const avg = Number(d.promedio || d.venta || d.compra || 0);
          if (avg > 0) parVal = avg;
        } catch (e) {}
      }

      let updatedAny = false;
      if (usdVal > 0) {
        state.config.rateBCV = Number(usdVal.toFixed(4));
        state.config.bcvFechaValor = fechaValor;
        state.config.bcvSource = bcvSource;
        state.config.isManualRate = false;
        updatedAny = true;
      }
      if (eurVal > 0) {
        state.config.rateBCVEuro = Number(eurVal.toFixed(4));
        updatedAny = true;
      }
      if (parVal > 0) {
        state.config.rateBinance = Number(parVal.toFixed(4));
        updatedAny = true;
      }

      if (updatedAny) {
        state.config.rateLastUpdated = new Date().toISOString();
        const now = new Date();
        state.config.ratesUpdatedLabel = `${formatDateVE(now)} ${now.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}`;
        saveState();
      }

      const activeBcv = Number(state.config.rateBCV || 947.40);
      const storeRate = getActiveStoreRate();
      if (topRateEl) topRateEl.textContent = formatBsVE(storeRate);
      const cfgRateInput = document.getElementById('cfg-rate-bcv');
      if (cfgRateInput) cfgRateInput.value = activeBcv.toFixed(2);
      if (pillEl) pillEl.style.opacity = '1';

      renderRatesReferenceUI();

      if (showFeedback) {
        const fvNote = fechaValor ? ` · Fecha valor ${formatDateVE(fechaValor)}` : '';
        showToast(`Referencias actualizadas (solo info): BCV $ ${activeBcv.toFixed(2)} | BCV € ${Number(state.config.rateBCVEuro || 0).toFixed(2)} | Binance ${Number(state.config.rateBinance || 0).toFixed(2)}${fvNote} · Tasa Tienda activa: ${formatBsVE(storeRate)}`, 'success');
      }
      return;
    } catch (err) {
      console.warn("Tasas referenciales desde caché local:", err.message);
    }

    const fallbackRate = Number(state.config.rateBCV || 947.40);
    if (topRateEl) topRateEl.textContent = formatBsVE(getActiveStoreRate());
    if (pillEl) pillEl.style.opacity = '1';
    renderRatesReferenceUI();
    if (showFeedback) {
      showToast(`Referencia BCV en caché: Bs. ${fallbackRate.toFixed(2)} · Tasa Tienda activa: ${formatBsVE(getActiveStoreRate())}`, 'info');
    }
  }

  // Arranque e inicialización (blindado: un dato viejo en caché jamás bloquea pestañas ni UI)
  document.addEventListener('DOMContentLoaded', () => {
    try { loadState(); } catch (e) { console.error('[Admin] Error en loadState:', e); }
    try { checkAuthentication(); } catch (e) { console.error('[Admin] Error en checkAuthentication:', e); }
    try { setupEventListeners(); } catch (e) { console.error('[Admin] Error en setupEventListeners:', e); }
    try { initPhotoCropperAdmin(); } catch (e) { console.error('[Admin] Error en initPhotoCropperAdmin:', e); }
    try { initAdminProfileSwitcher(); } catch (e) { console.error('[Admin] Error en initAdminProfileSwitcher:', e); }
    try { fetchLiveBcvRateAdmin(false); } catch (e) { console.error('[Admin] Error en fetchLiveBcvRateAdmin:', e); }
    try { renderAllAdminModules(); } catch (e) { console.error('[Admin] Error en renderAllAdminModules:', e); }
    try { updateAlertControlsUI(); } catch (e) { console.error('[Admin] Error en updateAlertControlsUI:', e); }
    try { startAdminOrderPolling(); } catch (e) { console.error('[Admin] Error en startAdminOrderPolling:', e); }
    try { if (hasValidAdminSession()) syncCatalogFromCloudAdmin(true); } catch (e) { console.error('[Admin] Error en syncCatalogFromCloudAdmin:', e); }

    // Actualización de tasa BCV periódica cada 30 min
    setInterval(() => fetchLiveBcvRateAdmin(false), 30 * 60 * 1000);
  });

})();
