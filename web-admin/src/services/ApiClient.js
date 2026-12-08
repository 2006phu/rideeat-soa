/**
 * ============================================================================
 * RideEat SOA - Object-Oriented Frontend Service & Domain Layer (ApiClient.js)
 * ============================================================================
 * Applies the 4 Pillars of OOP (Encapsulation, Inheritance, Polymorphism,
 * Abstraction) and Design Patterns (Strategy, Decorator, Observer, Singleton,
 * Circuit Breaker Fallback) on the Frontend Client Tier.
 * ============================================================================
 */

const DEFAULT_PUBLIC_API_URL = 'https://rideeat.lephuu.id.vn';
const isInvalidGatewayUrl = (u) => !u || u.includes('a1b2-c3d4.ngrok-free.app');
const RAW_ENV_GATEWAY_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const ENV_GATEWAY_URL = isInvalidGatewayUrl(RAW_ENV_GATEWAY_URL) ? '' : RAW_ENV_GATEWAY_URL;

export function getGatewayBaseUrl() {
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const apiParam = params.get('api');
      if (apiParam && /^https?:\/\//i.test(apiParam.trim())) {
        const cleaned = apiParam.trim().replace(/\/+$/, '');
        window.localStorage?.setItem('RIDEEAT_API_BASE_URL', cleaned);
        return cleaned;
      }
      const saved = window.localStorage?.getItem('RIDEEAT_API_BASE_URL');
      if (saved && /^https?:\/\//i.test(saved.trim())) {
        const cleanedSaved = saved.trim().replace(/\/+$/, '');
        if (!isInvalidGatewayUrl(cleanedSaved)) {
          return cleanedSaved;
        }
        window.localStorage?.removeItem('RIDEEAT_API_BASE_URL');
      }

      // When served via Reverse Proxy / Cloudflare Tunnel on a real custom domain (not localhost / github.io),
      // use same-origin HTTPS/WSS automatically so zero CORS or manual URL setup is required.
      const host = window.location.hostname || '';
      const isLocalDev = host === 'localhost' || host === '127.0.0.1';
      const isStaticHost = host.endsWith('.github.io');
      if (ENV_GATEWAY_URL && (!isLocalDev || window.location.port !== '8080')) {
        if (!ENV_GATEWAY_URL.includes('localhost') || isLocalDev || isStaticHost) {
          return ENV_GATEWAY_URL;
        }
      }
      if (isStaticHost) {
        return DEFAULT_PUBLIC_API_URL;
      }
      if (!isLocalDev) {
        return window.location.origin.replace(/\/+$/, '');
      }
      if (isLocalDev && window.location.port === '8080') {
        return window.location.origin.replace(/\/+$/, '');
      }
    } catch (_) {}
  }
  return ENV_GATEWAY_URL || 'http://localhost:8080';
}

export function setGatewayBaseUrl(url) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const trimmed = (url || '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    window.localStorage.removeItem('RIDEEAT_API_BASE_URL');
  } else if (/^https?:\/\//i.test(trimmed)) {
    window.localStorage.setItem('RIDEEAT_API_BASE_URL', trimmed);
  }
}

export function getGatewayWsBaseUrl() {
  const httpBase = getGatewayBaseUrl();
  if (httpBase.startsWith('https://')) return `wss://${httpBase.slice(8)}`;
  if (httpBase.startsWith('http://')) return `ws://${httpBase.slice(7)}`;
  return import.meta.env.VITE_WS_BASE_URL || 'ws://localhost:8080';
}

const DEFAULT_GATEWAY_URL = getGatewayBaseUrl();

/**
 * Observer Pattern: Client-side Real-Time Cross-Tab / Cross-Role Event Bus
 * Synchronizes events across browser tabs/windows (Customer <-> Driver <-> Merchant)
 * using BroadcastChannel API and localStorage event streaming, simulating real Apache Kafka.
 */
export class ClientEventBus {
  #listeners = new Map();
  #channel = null;
  #tabId = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  constructor() {
    if (typeof window !== 'undefined') {
      // 1. BroadcastChannel API for zero-delay cross-tab communication
      if ('BroadcastChannel' in window) {
        try {
          this.#channel = new BroadcastChannel('rideeat_soa_live_bus');
          this.#channel.onmessage = (msg) => {
            if (msg && msg.data && msg.data.originTabId !== this.#tabId) {
              this.#dispatchLocal(msg.data.eventType, msg.data.event);
            }
          };
        } catch (err) {
          console.warn('[ClientEventBus] BroadcastChannel error:', err);
        }
      }

      // 2. Storage event listener fallback
      window.addEventListener('storage', (e) => {
        if (e.key === 'RIDEEAT_LIVE_BUS_MSG' && e.newValue) {
          try {
            const data = JSON.parse(e.newValue);
            if (data && data.originTabId !== this.#tabId) {
              this.#dispatchLocal(data.eventType, data.event);
            }
          } catch (_) {}
        }
      });
    }
  }

  get tabId() {
    return this.#tabId;
  }

  #dispatchLocal(eventType, event) {
    if (this.#listeners.has(eventType)) {
      this.#listeners.get(eventType).forEach((cb) => {
        try {
          cb(event);
        } catch (err) {
          console.error(`[ClientEventBus Error in listener for ${eventType}]`, err);
        }
      });
    }
    if (this.#listeners.has('*')) {
      this.#listeners.get('*').forEach((cb) => {
        try {
          cb(event);
        } catch (err) {
          console.error('[ClientEventBus Error in wildcard listener]', err);
        }
      });
    }
  }

  subscribe(eventType, callback) {
    if (!this.#listeners.has(eventType)) {
      this.#listeners.set(eventType, new Set());
    }
    this.#listeners.get(eventType).add(callback);
    return () => this.#listeners.get(eventType)?.delete(callback);
  }

  publish(eventType, payload = {}, options = { broadcast: true }) {
    const event = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      type: eventType,
      originTabId: this.#tabId,
      ...payload
    };

    // 1. Dispatch locally in current window
    this.#dispatchLocal(eventType, event);

    // 2. Broadcast across tabs and windows
    if (options.broadcast !== false) {
      if (this.#channel) {
        try {
          this.#channel.postMessage({
            originTabId: this.#tabId,
            eventType,
            event
          });
        } catch (err) {
          console.warn('[ClientEventBus] Broadcast send error:', err);
        }
      }
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          localStorage.setItem(
            'RIDEEAT_LIVE_BUS_MSG',
            JSON.stringify({ originTabId: this.#tabId, eventType, event, _ts: Date.now() })
          );
        } catch (_) {}
      }
    }

    return event;
  }
}

export const soaEventBus = new ClientEventBus();

/**
 * ============================================================================
 * POLYMORPHIC VEHICLE HIERARCHY (Client-Side Domain Twin of ride-service)
 * Demonstrates Inheritance & Polymorphism for instant interactive calculation
 * ============================================================================
 */
export class AbstractVehicle {
  constructor(code, name, icon, baseFare, perKmRate, perMinuteRate, capacity, minFare = null) {
    if (new.target === AbstractVehicle) {
      throw new Error('AbstractVehicle cannot be instantiated directly');
    }
    this.code = code;
    this.name = name;
    this.icon = icon;
    this.baseFare = baseFare;
    this.perKmRate = perKmRate;
    this.perMinuteRate = perMinuteRate;
    this.capacity = capacity;
    this.minFare = minFare ?? baseFare;
  }

  calculateBaseFare(distanceKm, durationMinutes) {
    const raw = this.baseFare + distanceKm * this.perKmRate + durationMinutes * this.perMinuteRate;
    return Math.max(this.minFare || 0, raw);
  }
}

export class BikeVehicle extends AbstractVehicle {
  constructor() {
    super('BIKE', 'RideEat Bike (Xe Máy)', '🛵', 12000, 4500, 300, 1);
  }
}

export class Car4SeatVehicle extends AbstractVehicle {
  constructor() {
    super('CAR_4', 'RideEat Car 4 Chỗ', '🚗', 25000, 11000, 500, 4);
  }
}

export class Car7SeatVehicle extends AbstractVehicle {
  constructor() {
    super('CAR_7', 'RideEat SUV 7 Chỗ', '🚙', 30000, 14000, 600, 7);
  }
}

export class LuxuryLimousineVehicle extends AbstractVehicle {
  constructor() {
    super('LUXURY', 'RideEat Luxury VIP', '🚘', 65000, 21000, 1800, 4);
  }
  calculateBaseFare(distanceKm, durationMinutes) {
    // Polymorphic override: VIP lounge & concierge service fee before minFare clamp
    const linear = this.baseFare + distanceKm * this.perKmRate + durationMinutes * this.perMinuteRate;
    return Math.max(this.minFare || 0, linear * 1.15 + 15000);
  }
}

export function isVietnamPeakHour(targetDate = null) {
  const date = targetDate ? new Date(targetDate) : new Date();
  if (Number.isNaN(date.getTime())) return false;
  const utcMs = date.getTime() + date.getTimezoneOffset() * 60000;
  const vnDate = new Date(utcMs + 7 * 3600000);
  const hour = vnDate.getHours();
  const minute = vnDate.getMinutes();
  const isMorningPeak = hour >= 7 && hour < 9;
  const isEveningPeak = hour === 17 || hour === 18 || (hour === 19 && minute < 30);
  return isMorningPeak || isEveningPeak;
}

export const VEHICLE_CATALOG = [
  new BikeVehicle(),
  new Car4SeatVehicle(),
  new Car7SeatVehicle(),
  new LuxuryLimousineVehicle()
];

export function syncVehicleCatalogPricing(configs) {
  const list = Array.isArray(configs) ? configs : Array.isArray(configs?.items) ? configs.items : [];
  if (list.length === 0) return;
  const codeMap = {
    motorbike: 'BIKE',
    bike: 'BIKE',
    car_4: 'CAR_4',
    car4: 'CAR_4',
    car_7: 'CAR_7',
    car7: 'CAR_7',
    luxury: 'LUXURY'
  };
  list.forEach((cfg) => {
    const frontCode = codeMap[String(cfg?.vehicle_type || '').toLowerCase()];
    const vehicle = VEHICLE_CATALOG.find((v) => v.code === frontCode);
    if (!vehicle) return;
    if (cfg.base_fare != null && Number.isFinite(Number(cfg.base_fare))) {
      vehicle.baseFare = Number(cfg.base_fare);
    }
    if (cfg.per_km_rate != null && Number.isFinite(Number(cfg.per_km_rate))) {
      vehicle.perKmRate = Number(cfg.per_km_rate);
    }
    if (cfg.per_minute_rate != null && Number.isFinite(Number(cfg.per_minute_rate))) {
      vehicle.perMinuteRate = Number(cfg.per_minute_rate);
    }
    if (cfg.min_fare != null && Number.isFinite(Number(cfg.min_fare))) {
      vehicle.minFare = Number(cfg.min_fare);
    }
  });
}

/**
 * ============================================================================
 * BASE API CLIENT (Abstract / Base Class with Encapsulation & Circuit Fallback)
 * ============================================================================
 */
export class BaseApiClient {
  #basePath;
  #customBaseUrl;
  #authToken;
  #timeoutMs;
  #serviceName;

  constructor(serviceName, basePath = '', baseUrl = null, timeoutMs = 4500) {
    this.#serviceName = serviceName;
    this.#basePath = basePath;
    this.#customBaseUrl = baseUrl;
    this.#authToken =
      (typeof window !== 'undefined' && window.sessionStorage
        ? sessionStorage.getItem('rideeat_jwt_token')
        : null) ||
      (typeof window !== 'undefined' && window.localStorage
        ? localStorage.getItem('rideeat_jwt_token')
        : null) ||
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.rideeat-demo-jwt';
    this.#timeoutMs = timeoutMs;
  }

  get baseUrl() {
    const root = this.#customBaseUrl ? this.#customBaseUrl.replace(/\/+$/, '') : getGatewayBaseUrl();
    return `${root}${this.#basePath}`;
  }

  get serviceName() {
    return this.#serviceName;
  }

  setAuthToken(token) {
    this.#authToken = token;
    if (token && typeof window !== 'undefined' && window.sessionStorage) {
      sessionStorage.setItem('rideeat_jwt_token', token);
    }
  }

  clearAuthToken() {
    this.#authToken = null;
    if (typeof window !== 'undefined') {
      try { sessionStorage.removeItem('rideeat_jwt_token'); } catch (_) {}
      try { localStorage.removeItem('rideeat_jwt_token'); } catch (_) {}
    }
  }

  getAuthHeaders() {
    const activeToken =
      (typeof window !== 'undefined' && window.sessionStorage
        ? sessionStorage.getItem('rideeat_jwt_token')
        : null) ||
      this.#authToken ||
      (typeof window !== 'undefined' && window.localStorage
        ? localStorage.getItem('rideeat_jwt_token')
        : null);
    return {
      'Content-Type': 'application/json',
      ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
      'ngrok-skip-browser-warning': 'true',
      'X-Client-Architecture': 'RideEat-OOP-WebAdmin'
    };
  }

  async request(endpoint, options = {}, fallbackFactory = null) {
    const url = `${this.baseUrl}${endpoint}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.#timeoutMs);
    const startTime = performance.now();

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...this.getAuthHeaders(),
          ...(options.headers || {})
        },
        signal: controller.signal
      });
      clearTimeout(timer);
      const latencyMs = Math.round(performance.now() - startTime);

      if (!response.ok) {
        let errorDetail = `HTTP ${response.status}`;
        try {
          const errJson = await response.json();
          errorDetail =
            errJson?.error?.message ||
            errJson?.message ||
            (typeof errJson?.detail === 'string' ? errJson.detail : errJson?.detail ? JSON.stringify(errJson.detail) : null) ||
            errorDetail;
        } catch (_) {}
        const httpErr = new Error(errorDetail);
        httpErr.status = response.status;
        if (options.strict && response.status >= 400 && response.status < 500) {
          httpErr.isBusinessError = true;
        }
        throw httpErr;
      }

      const data = await response.json();
      soaEventBus.publish('API_CALL', {
        service: this.#serviceName,
        method: options.method || 'GET',
        endpoint,
        mode: 'LIVE_BACKEND',
        latencyMs
      });
      if (Array.isArray(data)) {
        return { items: data, _mode: 'LIVE_BACKEND', _latencyMs: latencyMs };
      }
      return { ...(data.data || data), _mode: 'LIVE_BACKEND', _latencyMs: latencyMs };
    } catch (error) {
      clearTimeout(timer);
      const latencyMs = Math.round(performance.now() - startTime);

      if (error?.isBusinessError) {
        throw error;
      }

      if (typeof fallbackFactory === 'function') {
        const fallbackData = await fallbackFactory();
        soaEventBus.publish('API_CALL', {
          service: this.#serviceName,
          method: options.method || 'GET',
          endpoint,
          mode: 'DEMO_SIMULATION',
          latencyMs: Math.max(12, Math.min(latencyMs, 48))
        });
        if (fallbackData === null || fallbackData === undefined) {
          return null;
        }
        if (Array.isArray(fallbackData)) {
          return { items: fallbackData, _mode: 'DEMO_SIMULATION' };
        }
        return { ...fallbackData, _mode: 'DEMO_SIMULATION' };
      }
      throw error;
    }
  }
}

/**
 * 1. AuthApiService (:8001) - Authentication & RBAC
 */
export class AuthApiService extends BaseApiClient {
  constructor() {
    super('auth-service:8001', '/api/auth');
  }

  async register({ email, phone, fullName, password, role = 'CUSTOMER' }) {
    const normalizedEmail = (email || '').trim().toLowerCase();
    const res = await this.request(
      '/register',
      {
        method: 'POST',
        body: JSON.stringify({
          email: normalizedEmail,
          phone: phone || undefined,
          full_name: fullName || normalizedEmail.split('@')[0],
          password,
          role: role.toLowerCase()
        })
      },
      () => ({
        access_token: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${btoa(
          JSON.stringify({ sub: normalizedEmail, role, iat: Date.now() })
        )}.sig`,
        user: {
          id: `${role.toLowerCase()}-${Date.now().toString().slice(-6)}`,
          full_name: fullName || 'Người dùng mới',
          email: normalizedEmail,
          role: role.toLowerCase()
        }
      })
    );
    if (res?.access_token) {
      this.setAuthToken(res.access_token);
    }
    return res;
  }

  async login(identifier, password, role = 'CUSTOMER') {
    const normalizedEmail =
      identifier && identifier.includes('@') ? identifier.trim() : `${(identifier || 'customer').trim()}@rideeat.vn`;
    const res = await this.request(
      '/login',
      {
        method: 'POST',
        body: JSON.stringify({
          email: normalizedEmail,
          password,
          identifier: normalizedEmail,
          secret: password,
          auth_type: 'password',
          role: role.toLowerCase()
        })
      },
      () => {
        const token = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${btoa(
          JSON.stringify({ sub: normalizedEmail, role, iat: Date.now() })
        )}.sig`;
        this.setAuthToken(token);
        soaEventBus.publish('KAFKA_EVENT', {
          topic: 'auth.events',
          service: 'auth-service',
          eventName: 'UserAuthenticatedEvent',
          payload: { identifier: normalizedEmail, role, strategy: 'PasswordAuthStrategy' }
        });
        return {
          access_token: token,
          user: {
            id: role === 'DRIVER' ? 'demo-driver-001' : 'demo-customer-001',
            full_name: role === 'DRIVER' ? 'Trần Minh Tài (Tài Xế 5★)' : 'Nguyễn Văn A (Hạng Vàng)',
            email: normalizedEmail,
            role
          }
        };
      }
    );
    if (res?.access_token) {
      this.setAuthToken(res.access_token);
    }
    return res;
  }

  async googleOAuthExchange({ idToken, code, role = 'CUSTOMER' }) {
    const res = await this.request(
      '/google/exchange',
      {
        method: 'POST',
        strict: true,
        body: JSON.stringify({
          id_token: idToken || undefined,
          auth_code: code || undefined,
          code: code || undefined,
          role: role.toLowerCase()
        })
      },
      () => {
        const token = `jwt-google-exchange-${Date.now()}`;
        this.setAuthToken(token);
        soaEventBus.publish('KAFKA_EVENT', {
          topic: 'auth.events',
          service: 'auth-service:8001',
          eventName: 'GoogleOAuthExchangedEvent',
          payload: { role: role.toLowerCase(), provider: 'google.com' }
        });
        return {
          access_token: token,
          refresh_token: `refresh-${Date.now()}`,
          token_type: 'bearer',
          expires_in: 86400,
          role: role.toLowerCase()
        };
      }
    );
    if (res?.access_token) {
      this.setAuthToken(res.access_token);
    }
    return res;
  }

  async refreshToken(refreshToken) {
    const res = await this.request(
      '/refresh',
      {
        method: 'POST',
        body: JSON.stringify({ refresh_token: refreshToken })
      },
      () => ({
        access_token: `jwt-refreshed-${Date.now()}`,
        refresh_token: `refresh-${Date.now()}`,
        token_type: 'bearer',
        expires_in: 86400
      })
    );
    if (res?.access_token) {
      this.setAuthToken(res.access_token);
    }
    return res;
  }

  async firebaseLogin({ email, fullName, role = 'CUSTOMER', idToken = null, firebaseUid = null }) {
    const resolvedUid = firebaseUid || `fb-${btoa(email).replace(/[^a-zA-Z0-9]/g, '').slice(0, 10)}`;
    const res = await this.request(
      '/firebase-login',
      {
        method: 'POST',
        body: JSON.stringify({
          id_token: idToken,
          firebase_uid: resolvedUid,
          email,
          full_name: fullName,
          role: role.toLowerCase()
        })
      },
      () => {
        const token = `eyJhbGciOiJSUzI1NiIsImtpZCI6ImZpcmViYXNlLXJpZGVhdGUifQ.${btoa(
          JSON.stringify({
            iss: 'https://securetoken.google.com/rideate-project',
            aud: 'rideate-project',
            sub: resolvedUid,
            email,
            role,
            iat: Date.now()
          })
        )}.firebase_sig`;
        this.setAuthToken(token);
        soaEventBus.publish('KAFKA_EVENT', {
          topic: 'user.registered',
          service: 'auth-service:8001',
          eventName: 'FirebaseOAuthLogin (rideate-project)',
          payload: { email, firebase_uid: resolvedUid, role, provider: 'google.com' }
        });
        return {
          access_token: token,
          user: {
            id: resolvedUid,
            firebase_uid: resolvedUid,
            full_name: fullName,
            email,
            role,
            provider: 'firebase'
          }
        };
      }
    );
    if (res?.access_token) {
      this.setAuthToken(res.access_token);
    }
    return res;
  }

  async forgotPassword(email) {
    return this.request(
      '/forgot-password',
      {
        method: 'POST',
        strict: true,
        body: JSON.stringify({ email: (email || '').trim().toLowerCase() })
      },
      () => ({
        message: `Đã gửi OTP tới ${email}`,
        delivered_to: email
      })
    );
  }

  async verifyResetOtp({ email, otpCode }) {
    return this.request(
      '/verify-reset-otp',
      {
        method: 'POST',
        strict: true,
        body: JSON.stringify({
          email: (email || '').trim().toLowerCase(),
          otp_code: String(otpCode || '').trim()
        })
      },
      () => ({ valid: true, message: 'Mã OTP hợp lệ.' })
    );
  }

  async resetPassword({ email, otpCode, newPassword }) {
    return this.request(
      '/reset-password',
      {
        method: 'POST',
        strict: true,
        body: JSON.stringify({
          email: (email || '').trim().toLowerCase(),
          otp_code: String(otpCode || '').trim(),
          new_password: newPassword
        })
      },
      () => ({ success: true, message: 'Đổi mật khẩu thành công (Demo Simulation).' })
    );
  }

  async listUsers(role = null) {
    const query = role ? `?role=${encodeURIComponent(role)}&limit=200` : '?limit=200';
    const res = await this.request(`/users${query}`, { method: 'GET', strict: true });
    return Array.isArray(res?.items) ? res.items : [];
  }

  async adminCreateUser({ email, phone = null, fullName, password, role = 'customer' }) {
    return this.request('/admin/users', {
      method: 'POST',
      strict: true,
      body: JSON.stringify({
        email: String(email || '').trim(),
        phone: phone ? String(phone).trim() : null,
        full_name: String(fullName || '').trim(),
        password,
        role: String(role || 'customer').toLowerCase()
      })
    });
  }

  async toggleUserStatus(userId, { isActive, role = null }) {
    const body = { is_active: Boolean(isActive) };
    if (role) body.role = String(role).toLowerCase();
    return this.request(`/users/${encodeURIComponent(userId)}/status`, {
      method: 'PUT',
      strict: true,
      body: JSON.stringify(body)
    });
  }
}

/**
 * Local Smart Gazetteer: 50+ Major Landmarks, Universities, Hospitals & Hubs in HCMC
 * Guarantees zero-delay autocomplete & resilient offline fallback
 */
export const HCMC_GAZETTEER = [
  // Quận 1 & Trung tâm Sài Gòn
  { id: 'ben-thanh', name: 'Chợ Bến Thành', address: 'Đường Lê Lợi, Phường Bến Thành, Quận 1', lat: 10.7726, lng: 106.6980, category: 'Chợ truyền thống' },
  { id: 'nguyen-hue', name: 'Phố Đi Bộ Nguyễn Huệ', address: 'Đường Nguyễn Huệ, Phường Bến Nghé, Quận 1', lat: 10.7744, lng: 106.7035, category: 'Điểm tham quan' },
  { id: 'nha-tho-duc-ba', name: 'Nhà Thờ Đức Bà Sài Gòn', address: '01 Công Xã Paris, Phường Bến Nghé, Quận 1', lat: 10.7798, lng: 106.6990, category: 'Di tích văn hoá' },
  { id: 'dinh-doc-lap', name: 'Dinh Độc Lập (Hội Trường Thống Nhất)', address: '135 Nam Kỳ Khởi Nghĩa, Phường Bến Thành, Quận 1', lat: 10.7770, lng: 106.6954, category: 'Di tích lịch sử' },
  { id: 'bitexco', name: 'Bitexco Financial Tower', address: '02 Hải Triều, Phường Bến Nghé, Quận 1', lat: 10.7716, lng: 106.7044, category: 'Toà nhà văn phòng' },
  { id: 'vincom-dong-khoi', name: 'Vincom Center Đồng Khởi', address: '72 Lê Thánh Tôn, Phường Bến Nghé, Quận 1', lat: 10.7780, lng: 106.7018, category: 'Trung tâm thương mại' },
  { id: 'buu-dien-tp', name: 'Bưu Điện Trung Tâm Sài Gòn', address: '02 Công Xã Paris, Phường Bến Nghé, Quận 1', lat: 10.7799, lng: 106.7000, category: 'Di tích văn hoá' },
  { id: 'nha-hat-tp', name: 'Nhà Hát Thành Phố (Saigon Opera House)', address: '07 Công Trường Lam Sơn, Bến Nghé, Quận 1', lat: 10.7766, lng: 106.7032, category: 'Văn hoá nghệ thuật' },
  { id: 'cho-thai-binh', name: 'Chợ Thái Bình', address: 'Đường Cống Quỳnh, Phường Phạm Ngũ Lão, Quận 1', lat: 10.7681, lng: 106.6889, category: 'Chợ dân sinh' },
  { id: 'ben-bach-dang', name: 'Bến Bạch Đằng & Ga Tàu Thuỷ Saigon Waterbus', address: 'Đường Tôn Đức Thắng, Bến Nghé, Quận 1', lat: 10.7725, lng: 106.7067, category: 'Bến tàu thuỷ' },
  { id: 'saigon-centre', name: 'Saigon Centre & Takashimaya', address: '65 Lê Lợi, Phường Bến Nghé, Quận 1', lat: 10.7735, lng: 106.7010, category: 'Trung tâm thương mại' },

  // Bình Thạnh
  { id: 'landmark-81', name: 'Vinhomes Landmark 81', address: '720A Điện Biên Phủ, Phường 22, Bình Thạnh', lat: 10.7950, lng: 106.7218, category: 'Toà nhà chọc trời' },
  { id: 'cho-ba-chieu', name: 'Chợ Bà Chiểu', address: 'Đường Bạch Đằng, Phường 1, Bình Thạnh', lat: 10.8012, lng: 106.6978, category: 'Chợ truyền thống' },
  { id: 'nga-tu-hang-xanh', name: 'Ngã Tư Hàng Xanh', address: 'Giao lộ Điện Biên Phủ & Xô Viết Nghệ Tĩnh, Bình Thạnh', lat: 10.8015, lng: 106.7115, category: 'Nút giao thông' },
  { id: 'ben-xe-mien-dong-cu', name: 'Bến Xe Miền Đông (Cũ)', address: '292 Đinh Bộ Lĩnh, Phường 26, Bình Thạnh', lat: 10.8142, lng: 106.7118, category: 'Bến xe khách' },
  { id: 'dh-hutech', name: 'Đại Học Công Nghệ TP.HCM (HUTECH)', address: '475A Điện Biên Phủ, Phường 25, Bình Thạnh', lat: 10.8019, lng: 106.7145, category: 'Trường đại học' },
  { id: 'dh-ngoai-thuong-cs2', name: 'Đại Học Ngoại Thương (Cơ Sở 2)', address: '15 Đường D5, Phường 25, Bình Thạnh', lat: 10.8062, lng: 106.7153, category: 'Trường đại học' },
  { id: 'dh-giao-thong-van-tai', name: 'Đại Học Giao Thông Vận Tải TP.HCM', address: 'Số 2 Võ Oanh, Phường 25, Bình Thạnh', lat: 10.8035, lng: 106.7150, category: 'Trường đại học' },

  // Tân Bình & Phú Nhuận
  { id: 'tan-son-nhat', name: 'Sân Bay Quốc Tế Tân Sơn Nhất', address: 'Đường Trường Sơn, Phường 2, Tân Bình', lat: 10.8185, lng: 106.6588, category: 'Sân bay quốc tế' },
  { id: 'cong-vien-hoang-van-thu', name: 'Công Viên Hoàng Văn Thụ', address: 'Đường Hoàng Văn Thụ, Phường 2, Tân Bình', lat: 10.8005, lng: 106.6625, category: 'Công viên' },
  { id: 'cho-tan-binh', name: 'Chợ Tân Bình', address: 'Đường Lý Thường Kiệt, Phường 8, Tân Bình', lat: 10.7905, lng: 106.6540, category: 'Chợ đầu mối' },
  { id: 'nga-tu-bay-hien', name: 'Ngã Tư Bảy Hiền', address: 'Giao lộ CMT8 & Hoàng Văn Thụ, Tân Bình', lat: 10.7925, lng: 106.6538, category: 'Nút giao thông' },
  { id: 'cong-vien-gia-dinh', name: 'Công Viên Gia Định', address: 'Đường Hoàng Minh Giám, Phường 3, Gò Vấp / Phú Nhuận', lat: 10.8145, lng: 106.6740, category: 'Công viên' },
  { id: 'nga-tu-phu-nhuan', name: 'Ngã Tư Phú Nhuận', address: 'Giao lộ Phan Đăng Lưu & Phan Đình Phùng, Phú Nhuận', lat: 10.7990, lng: 106.6820, category: 'Nút giao thông' },

  // Quận 5 & Quận 6 & Chợ Lớn
  { id: 'dh-khtn', name: 'Đại Học Khoa Học Tự Nhiên (ĐHQG TP.HCM)', address: '227 Nguyễn Văn Cừ, Phường 4, Quận 5', lat: 10.7629, lng: 106.6822, category: 'Trường đại học' },
  { id: 'dh-su-pham', name: 'Đại Học Sư Phạm TP.HCM', address: '280 An Dương Vương, Phường 4, Quận 5', lat: 10.7601, lng: 106.6828, category: 'Trường đại học' },
  { id: 'dh-sai-gon', name: 'Đại Học Sài Gòn (Cơ sở chính)', address: '105 An Dương Vương, Phường 3, Quận 5', lat: 10.7592, lng: 106.6806, category: 'Trường đại học' },
  { id: 'dh-y-duoc', name: 'Đại Học Y Dược TP.HCM', address: '217 Hồng Bàng, Phường 11, Quận 5', lat: 10.7554, lng: 106.6601, category: 'Trường đại học' },
  { id: 'bv-cho-ray', name: 'Bệnh Viện Chợ Rẫy', address: '201B Nguyễn Chí Thanh, Phường 12, Quận 5', lat: 10.7578, lng: 106.6595, category: 'Bệnh viện trung ương' },
  { id: 'cho-an-dong', name: 'Chợ An Đông', address: 'Công Trường An Đông, Phường 9, Quận 5', lat: 10.7562, lng: 106.6710, category: 'Trung tâm mua sắm' },
  { id: 'cho-binh-tay', name: 'Chợ Bình Tây (Chợ Lớn Mới)', address: '57A Tháp Mười, Phường 2, Quận 6', lat: 10.7501, lng: 106.6515, category: 'Chợ đầu mối' },
  { id: 'bv-hung-vuong', name: 'Bệnh Viện Hùng Vương', address: '128 Hồng Bàng, Phường 12, Quận 5', lat: 10.7565, lng: 106.6612, category: 'Bệnh viện' },
  { id: 'bv-tu-du', name: 'Bệnh Viện Từ Dũ', address: '284 Cống Quỳnh, Phường Phạm Ngũ Lão, Quận 1', lat: 10.7675, lng: 106.6872, category: 'Bệnh viện' },

  // TP. Thủ Đức (Quận 2, Quận 9, Thủ Đức)
  { id: 'sala-thu-thiem', name: 'Khu Đô Thị Sala Đại Quang Minh', address: 'Số 10 Mai Chí Thọ, An Lợi Đông, TP. Thủ Đức', lat: 10.7719, lng: 106.7224, category: 'Khu đô thị mới' },
  { id: 'thao-dien', name: 'Khu Thảo Điền (Quận 2)', address: 'Đường Xuân Thủy, Phường Thảo Điền, TP. Thủ Đức', lat: 10.8030, lng: 106.7320, category: 'Khu dân cư quốc tế' },
  { id: 'cau-ba-son', name: 'Cầu Ba Son (Cầu Thủ Thiêm 2)', address: 'Nối Tôn Đức Thắng (Q.1) và Đô Thị Thủ Thiêm', lat: 10.7768, lng: 106.7110, category: 'Cầu vượt sông' },
  { id: 'dh-bach-khoa-cs2', name: 'Đại Học Bách Khoa (Cơ Sở 2 - KTX ĐHQG)', address: 'Khu Đô Thị ĐHQG, Phường Linh Trung, TP. Thủ Đức', lat: 10.8805, lng: 106.8055, category: 'Khu đại học' },
  { id: 'dh-su-pham-ky-thuat', name: 'Đại Học Sư Phạm Kỹ Thuật TP.HCM (HCMUTE)', address: '01 Võ Văn Ngân, Linh Chiểu, TP. Thủ Đức', lat: 10.8510, lng: 106.7720, category: 'Trường đại học' },
  { id: 'suoi-tien', name: 'Khu Du Lịch Văn Hóa Suối Tiên', address: '120 Xa Lộ Hà Nội, Tân Phú, TP. Thủ Đức', lat: 10.8660, lng: 106.8028, category: 'Khu du lịch' },
  { id: 'ben-xe-mien-dong-moi', name: 'Bến Xe Miền Đông Mới', address: '501 Hoàng Hữu Nam, Long Bình, TP. Thủ Đức', lat: 10.8758, lng: 106.8242, category: 'Bến xe khách' },

  // Quận 3 & Quận 10
  { id: 'dh-kinh-te-ueh', name: 'Đại Học Kinh Tế TP.HCM (UEH)', address: '59C Nguyễn Đình Chiểu, Phường Võ Thị Sáu, Quận 3', lat: 10.7828, lng: 106.6958, category: 'Trường đại học' },
  { id: 'ho-con-rua', name: 'Hồ Con Rùa (Công Trường Quốc Tế)', address: 'Vòng xoay Phạm Ngọc Thạch & Trần Cao Vân, Quận 3', lat: 10.7826, lng: 106.6961, category: 'Địa danh' },
  { id: 'ga-sai-gon', name: 'Ga Sài Gòn (Đường Sắt)', address: '01 Nguyễn Thông, Phường 9, Quận 3', lat: 10.7818, lng: 106.6788, category: 'Ga xe lửa' },
  { id: 'van-hanh-mall', name: 'Vạn Hạnh Mall', address: '11 Sư Vạn Hạnh, Phường 12, Quận 10', lat: 10.7702, lng: 106.6685, category: 'Trung tâm thương mại' },
  { id: 'dh-bach-khoa-cs1', name: 'Đại Học Bách Khoa TP.HCM (Cơ Sở 1)', address: '268 Lý Thường Kiệt, Phường 14, Quận 10', lat: 10.7725, lng: 106.6575, category: 'Trường đại học' },
  { id: 'bv-115', name: 'Bệnh Viện Nhân Dân 115', address: '527 Sư Vạn Hạnh, Phường 12, Quận 10', lat: 10.7740, lng: 106.6642, category: 'Bệnh viện' },

  // Quận 7 & Khu Đô Thị Nam Sài Gòn
  { id: 'crescent-mall', name: 'Crescent Mall & Cầu Ánh Sao', address: '101 Tôn Dật Tiên, Tân Phú, Quận 7', lat: 10.7188, lng: 106.7215, category: 'Trung tâm thương mại' },
  { id: 'sc-vivo-city', name: 'SC VivoCity', address: '1058 Nguyễn Văn Linh, Tân Phong, Quận 7', lat: 10.7305, lng: 106.7028, category: 'Trung tâm thương mại' },
  { id: 'dh-rmit', name: 'Đại Học RMIT Việt Nam (Nam Sài Gòn)', address: '702 Nguyễn Văn Linh, Tân Hưng, Quận 7', lat: 10.7296, lng: 106.6938, category: 'Trường đại học quốc tế' },
  { id: 'dh-ton-duc-thang', name: 'Đại Học Tôn Đức Thắng (TDTU)', address: '19 Nguyễn Hữu Thọ, Tân Phong, Quận 7', lat: 10.7325, lng: 106.6995, category: 'Trường đại học' }
];

/**
 * 2. MapApiService (:8005) - Geo-Spatial Haversine, Routing & Nearby Drivers
 */
export class MapApiService extends BaseApiClient {
  constructor() {
    super('map-service:8005', '/api/map');
  }

  static haversineKm(lat1, lng1, lat2, lng2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return +(R * c * 1.28).toFixed(2); // 1.28 urban road winding factor
  }

  static calculateBearing(lat1, lon1, lat2, lon2) {
    const toRad = (d) => (d * Math.PI) / 180;
    const toDeg = (r) => (r * 180) / Math.PI;
    const dLon = toRad(lon2 - lon1);
    const y = Math.sin(dLon) * Math.cos(toRad(lat2));
    const x =
      Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
      Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
    const brng = toDeg(Math.atan2(y, x));
    return Math.round((brng + 360) % 360);
  }

  // Resamples a road polyline into smooth, uniform distance steps for realistic pacing
  static resamplePolyline(points, targetCount = 42) {
    if (!points || points.length < 2) return points || [];
    const cumDist = [0];
    for (let i = 0; i < points.length - 1; i++) {
      const d = MapApiService.haversineKm(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]);
      cumDist.push(cumDist[i] + d);
    }
    const totalDist = cumDist[cumDist.length - 1];
    if (totalDist <= 0.001) return points;

    const resampled = [];
    let segIdx = 0;
    for (let s = 0; s <= targetCount; s++) {
      const targetD = (s / targetCount) * totalDist;
      while (segIdx < cumDist.length - 2 && cumDist[segIdx + 1] < targetD) {
        segIdx++;
      }
      const segStartD = cumDist[segIdx];
      const segEndD = cumDist[segIdx + 1];
      const segLen = segEndD - segStartD;
      const t = segLen > 0 ? (targetD - segStartD) / segLen : 0;
      const p1 = points[segIdx];
      const p2 = points[segIdx + 1];
      resampled.push([
        +(p1[0] + (p2[0] - p1[0]) * t).toFixed(6),
        +(p1[1] + (p2[1] - p1[1]) * t).toFixed(6)
      ]);
    }
    return resampled;
  }

  // Realistic nearby driver positions pinned to actual street pavements
  generateNearbyDrivers(pickup) {
    // If near Landmark 81
    if (Math.abs(pickup.lat - 10.7950) < 0.015 && Math.abs(pickup.lng - 106.7218) < 0.015) {
      return [
        { id: 'drv-radar-1', name: 'Trần Minh Tài', plate: '59-X3 888.99', vehicle: 'Honda SH 150i ABS', rating: 4.98, lat: 10.7915, lng: 106.7183, street: 'Nguyễn Hữu Cảnh (The Manor)' },
        { id: 'drv-radar-2', name: 'Lê Hoàng Nam', plate: '59-S1 234.56', vehicle: 'Yamaha Grande', rating: 4.95, lat: 10.7995, lng: 106.7230, street: 'Điện Biên Phủ (Tân Cảng)' },
        { id: 'drv-radar-3', name: 'Nguyễn Văn Phúc', plate: '50-F2 678.90', vehicle: 'Honda AirBlade', rating: 4.92, lat: 10.8015, lng: 106.7140, street: 'Ngã 4 Hàng Xanh' },
        { id: 'drv-radar-4', name: 'Vũ Quốc Bảo', plate: '59-K4 999.88', vehicle: 'Toyota Vios', rating: 4.97, lat: 10.7965, lng: 106.7250, street: 'Cầu Sài Gòn' }
      ];
    }
    // If near Ben Thanh
    if (Math.abs(pickup.lat - 10.7726) < 0.015 && Math.abs(pickup.lng - 106.6980) < 0.015) {
      return [
        { id: 'drv-radar-1', name: 'Trần Minh Tài', plate: '59-X3 888.99', vehicle: 'Honda SH 150i ABS', rating: 4.98, lat: 10.7735, lng: 106.6995, street: 'Lê Lợi' },
        { id: 'drv-radar-2', name: 'Lê Hoàng Nam', plate: '59-S1 234.56', vehicle: 'Yamaha Grande', rating: 4.95, lat: 10.7712, lng: 106.7020, street: 'Hàm Nghi' },
        { id: 'drv-radar-3', name: 'Nguyễn Văn Phúc', plate: '50-F2 678.90', vehicle: 'Honda AirBlade', rating: 4.92, lat: 10.7760, lng: 106.6965, street: 'Nam Kỳ Khởi Nghĩa' },
        { id: 'drv-radar-4', name: 'Vũ Quốc Bảo', plate: '59-K4 999.88', vehicle: 'Toyota Vios', rating: 4.97, lat: 10.7730, lng: 106.7015, street: 'Pasteur' }
      ];
    }
    // If near Nguyen Hue
    if (Math.abs(pickup.lat - 10.7744) < 0.015 && Math.abs(pickup.lng - 106.7035) < 0.015) {
      return [
        { id: 'drv-radar-1', name: 'Trần Minh Tài', plate: '59-X3 888.99', vehicle: 'Honda SH 150i ABS', rating: 4.98, lat: 10.7735, lng: 106.7065, street: 'Tôn Đức Thắng' },
        { id: 'drv-radar-2', name: 'Lê Hoàng Nam', plate: '59-S1 234.56', vehicle: 'Yamaha Grande', rating: 4.95, lat: 10.7710, lng: 106.7040, street: 'Hàm Nghi' },
        { id: 'drv-radar-3', name: 'Nguyễn Văn Phúc', plate: '50-F2 678.90', vehicle: 'Honda AirBlade', rating: 4.92, lat: 10.7765, lng: 106.7020, street: 'Đồng Khởi' },
        { id: 'drv-radar-4', name: 'Vũ Quốc Bảo', plate: '59-K4 999.88', vehicle: 'Toyota Vios', rating: 4.97, lat: 10.7780, lng: 106.7040, street: 'Lê Thánh Tôn' }
      ];
    }
    // If near Sala Thu Thiem
    if (Math.abs(pickup.lat - 10.7719) < 0.015 && Math.abs(pickup.lng - 106.7224) < 0.015) {
      return [
        { id: 'drv-radar-1', name: 'Trần Minh Tài', plate: '59-X3 888.99', vehicle: 'Honda SH 150i ABS', rating: 4.98, lat: 10.7740, lng: 106.7250, street: 'Mai Chí Thọ' },
        { id: 'drv-radar-2', name: 'Lê Hoàng Nam', plate: '59-S1 234.56', vehicle: 'Yamaha Grande', rating: 4.95, lat: 10.7700, lng: 106.7200, street: 'Nguyễn Cơ Thạch' },
        { id: 'drv-radar-3', name: 'Nguyễn Văn Phúc', plate: '50-F2 678.90', vehicle: 'Honda AirBlade', rating: 4.92, lat: 10.7780, lng: 106.7160, street: 'Cầu Ba Son' },
        { id: 'drv-radar-4', name: 'Vũ Quốc Bảo', plate: '59-K4 999.88', vehicle: 'Toyota Vios', rating: 4.97, lat: 10.7750, lng: 106.7280, street: 'Trần Não' }
      ];
    }
    // Default street-anchored offsets
    return [
      { id: 'drv-radar-1', name: 'Trần Minh Tài', plate: '59-X3 888.99', vehicle: 'Honda SH 150i ABS', rating: 4.98, lat: +(pickup.lat + 0.0020).toFixed(6), lng: +(pickup.lng + 0.0015).toFixed(6), street: 'Đường phố nội bộ' },
      { id: 'drv-radar-2', name: 'Lê Hoàng Nam', plate: '59-S1 234.56', vehicle: 'Yamaha Grande', rating: 4.95, lat: +(pickup.lat - 0.0022).toFixed(6), lng: +(pickup.lng + 0.0018).toFixed(6), street: 'Đường phố nội bộ' },
      { id: 'drv-radar-3', name: 'Nguyễn Văn Phúc', plate: '50-F2 678.90', vehicle: 'Honda AirBlade', rating: 4.92, lat: +(pickup.lat + 0.0018).toFixed(6), lng: +(pickup.lng - 0.0022).toFixed(6), street: 'Đường phố nội bộ' },
      { id: 'drv-radar-4', name: 'Vũ Quốc Bảo', plate: '59-K4 999.88', vehicle: 'Toyota Vios', rating: 4.97, lat: +(pickup.lat - 0.0019).toFixed(6), lng: +(pickup.lng - 0.0020).toFixed(6), street: 'Đường phố nội bộ' }
    ];
  }

  // 1. Direct OSRM Real-Road Shortest Path query (OpenStreetMap Road Network)
  static async fetchOsrmRoute(origin, destination, vehicleType = 'BIKE') {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (resp.ok) {
        const data = await resp.json();
        if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
          const best = data.routes[0];
          const distKm = +(best.distance / 1000).toFixed(2);
          const durMin = Math.max(2, Math.round(best.duration / 60));
          const rawPoly = (best.geometry?.coordinates || []).map((pt) => [
            +pt[1].toFixed(6),
            +pt[0].toFixed(6)
          ]);
          if (rawPoly.length >= 2) {
            const polyline = MapApiService.resamplePolyline(rawPoly, 42);
            return {
              distance_km: distKm,
              duration_minutes: durMin,
              polyline,
              algorithm: 'OSRM Contraction-Hierarchies Shortest Path (OpenStreetMap)'
            };
          }
        }
      }
    } catch {
      // OSRM failed or timed out, will fall back to A* Graph Engine
    } finally {
      clearTimeout(timeoutId);
    }
    return null;
  }

  // 2. In-Memory A* Shortest Path Graph Engine on HCMC Urban Road Network (Resilient Fallback)
  static aStarGraphRoute(origin, destination, vehicleType = 'BIKE') {
    // 16 major urban intersection nodes in Ho Chi Minh City
    const NODES = {
      BEN_THANH: { id: 'BEN_THANH', name: 'Chợ Bến Thành', lat: 10.7726, lng: 106.6980 },
      LE_LOI_PASTEUR: { id: 'LE_LOI_PASTEUR', name: 'Lê Lợi & Pasteur', lat: 10.7745, lng: 106.7005 },
      NGUYEN_HUE: { id: 'NGUYEN_HUE', name: 'Phố Đi Bộ Nguyễn Huệ', lat: 10.7744, lng: 106.7035 },
      TON_DUC_THANG: { id: 'TON_DUC_THANG', name: 'Tôn Đức Thắng & Bến Bạch Đằng', lat: 10.7785, lng: 106.7065 },
      LE_DUAN_TON_DUC_THANG: { id: 'LE_DUAN_TON_DUC_THANG', name: 'Lê Duẩn & Tôn Đức Thắng', lat: 10.7845, lng: 106.7042 },
      NGUYEN_HUU_CANH_BA_SON: { id: 'NGUYEN_HUU_CANH_BA_SON', name: 'Nguyễn Hữu Cảnh (Chân Cầu Ba Son)', lat: 10.7850, lng: 106.7082 },
      NGUYEN_HUU_CANH_MANOR: { id: 'NGUYEN_HUU_CANH_MANOR', name: 'Nguyễn Hữu Cảnh (The Manor)', lat: 10.7915, lng: 106.7183 },
      LANDMARK_81: { id: 'LANDMARK_81', name: 'Vinhomes Landmark 81 Gate', lat: 10.7950, lng: 106.7218 },
      DIEN_BIEN_PHU_HANG_XANH: { id: 'DIEN_BIEN_PHU_HANG_XANH', name: 'Ngã 4 Hàng Xanh', lat: 10.8016, lng: 106.7118 },
      CAU_SAI_GON: { id: 'CAU_SAI_GON', name: 'Cầu Sài Gòn', lat: 10.7995, lng: 106.7250 },
      CAU_BA_SON_THU_THIEM: { id: 'CAU_BA_SON_THU_THIEM', name: 'Cầu Ba Son (Bờ Thủ Thiêm)', lat: 10.7785, lng: 106.7145 },
      SALA_MAI_CHI_THO: { id: 'SALA_MAI_CHI_THO', name: 'Khu Đô Thị Sala (Mai Chí Thọ)', lat: 10.7719, lng: 106.7224 },
      TRAN_NAO_THU_THIEM: { id: 'TRAN_NAO_THU_THIEM', name: 'Trần Não & Mai Chí Thọ', lat: 10.7850, lng: 106.7290 },
      DH_KHTN: { id: 'DH_KHTN', name: 'ĐH KHTN (Nguyễn Văn Cừ, Q5)', lat: 10.7629, lng: 106.6822 },
      TRAN_HUNG_DAO: { id: 'TRAN_HUNG_DAO', name: 'Trần Hưng Đạo & Nguyễn Thái Học', lat: 10.7665, lng: 106.6925 },
      HOANG_VAN_THU: { id: 'HOANG_VAN_THU', name: 'Hoàng Văn Thụ & Phan Đăng Lưu', lat: 10.7985, lng: 106.6780 },
      TAN_SON_NHAT: { id: 'TAN_SON_NHAT', name: 'Sân Bay Tân Sơn Nhất', lat: 10.8185, lng: 106.6588 }
    };

    // Real street adjacency list with street paths
    const EDGES = [
      { from: 'BEN_THANH', to: 'LE_LOI_PASTEUR', dist: 0.35 },
      { from: 'LE_LOI_PASTEUR', to: 'NGUYEN_HUE', dist: 0.38 },
      { from: 'NGUYEN_HUE', to: 'TON_DUC_THANG', dist: 0.55 },
      { from: 'TON_DUC_THANG', to: 'LE_DUAN_TON_DUC_THANG', dist: 0.72 },
      { from: 'LE_DUAN_TON_DUC_THANG', to: 'NGUYEN_HUU_CANH_BA_SON', dist: 0.52 },
      { from: 'NGUYEN_HUU_CANH_BA_SON', to: 'NGUYEN_HUU_CANH_MANOR', dist: 1.35 },
      { from: 'NGUYEN_HUU_CANH_MANOR', to: 'LANDMARK_81', dist: 0.65 },
      { from: 'NGUYEN_HUU_CANH_MANOR', to: 'DIEN_BIEN_PHU_HANG_XANH', dist: 1.45 },
      { from: 'DIEN_BIEN_PHU_HANG_XANH', to: 'CAU_SAI_GON', dist: 1.55 },
      { from: 'CAU_SAI_GON', to: 'LANDMARK_81', dist: 0.85 },
      { from: 'NGUYEN_HUU_CANH_BA_SON', to: 'CAU_BA_SON_THU_THIEM', dist: 1.10 },
      { from: 'CAU_BA_SON_THU_THIEM', to: 'SALA_MAI_CHI_THO', dist: 1.25 },
      { from: 'SALA_MAI_CHI_THO', to: 'TRAN_NAO_THU_THIEM', dist: 1.65 },
      { from: 'TRAN_NAO_THU_THIEM', to: 'CAU_SAI_GON', dist: 1.40 },
      { from: 'BEN_THANH', to: 'TRAN_HUNG_DAO', dist: 0.88 },
      { from: 'TRAN_HUNG_DAO', to: 'DH_KHTN', dist: 1.25 },
      { from: 'LE_DUAN_TON_DUC_THANG', to: 'HOANG_VAN_THU', dist: 3.40 },
      { from: 'HOANG_VAN_THU', to: 'TAN_SON_NHAT', dist: 2.25 }
    ];

    // Build bidirectional adjacency map
    const adj = {};
    Object.keys(NODES).forEach((k) => (adj[k] = []));
    EDGES.forEach((e) => {
      adj[e.from].push({ to: e.to, dist: e.dist });
      adj[e.to].push({ to: e.from, dist: e.dist });
    });

    // Find nearest graph node to coordinate
    const findNearest = (coord) => {
      let bestKey = Object.keys(NODES)[0];
      let bestDist = Infinity;
      Object.keys(NODES).forEach((k) => {
        const d = MapApiService.haversineKm(coord.lat, coord.lng, NODES[k].lat, NODES[k].lng);
        if (d < bestDist) {
          bestDist = d;
          bestKey = k;
        }
      });
      return bestKey;
    };

    const startNode = findNearest(origin);
    const destNode = findNearest(destination);

    // A* Algorithm Search
    const openSet = [startNode];
    const cameFrom = {};
    const gScore = {};
    const fScore = {};
    Object.keys(NODES).forEach((k) => {
      gScore[k] = Infinity;
      fScore[k] = Infinity;
    });
    gScore[startNode] = 0;
    fScore[startNode] = MapApiService.haversineKm(
      NODES[startNode].lat,
      NODES[startNode].lng,
      NODES[destNode].lat,
      NODES[destNode].lng
    );

    while (openSet.length > 0) {
      // Node in openSet with lowest fScore
      let current = openSet[0];
      let lowestF = fScore[current];
      for (let i = 1; i < openSet.length; i++) {
        if (fScore[openSet[i]] < lowestF) {
          lowestF = fScore[openSet[i]];
          current = openSet[i];
        }
      }

      if (current === destNode) {
        // Reconstruct path
        const pathKeys = [current];
        while (cameFrom[current]) {
          current = cameFrom[current];
          pathKeys.unshift(current);
        }

        // Build continuous dense road polyline
        const rawPoints = [];
        rawPoints.push([origin.lat, origin.lng]);
        pathKeys.forEach((k) => rawPoints.push([NODES[k].lat, NODES[k].lng]));
        rawPoints.push([destination.lat, destination.lng]);

        // Interpolate smooth road steps
        const polyline = MapApiService.resamplePolyline(rawPoints, 42);

        const distKm = +(gScore[destNode] + 0.6).toFixed(2);
        const speedKmh = vehicleType === 'BIKE' ? 28 : 24;
        const durMin = Math.max(3, Math.round((distKm / speedKmh) * 60));

        return {
          distance_km: distKm,
          duration_minutes: durMin,
          polyline,
          algorithm: 'A* Shortest Path Graph Engine (HCMC Road Network)'
        };
      }

      openSet.splice(openSet.indexOf(current), 1);
      (adj[current] || []).forEach((neighbor) => {
        const tentativeG = gScore[current] + neighbor.dist;
        if (tentativeG < gScore[neighbor.to]) {
          cameFrom[neighbor.to] = current;
          gScore[neighbor.to] = tentativeG;
          fScore[neighbor.to] =
            tentativeG +
            MapApiService.haversineKm(
              NODES[neighbor.to].lat,
              NODES[neighbor.to].lng,
              NODES[destNode].lat,
              NODES[destNode].lng
            );
          if (!openSet.includes(neighbor.to)) {
            openSet.push(neighbor.to);
          }
        }
      });
    }

    // Direct fallback if no graph path found
    return {
      distance_km: MapApiService.haversineKm(origin.lat, origin.lng, destination.lat, destination.lng),
      duration_minutes: 8,
      polyline: [[origin.lat, origin.lng], [destination.lat, destination.lng]],
      algorithm: 'Haversine Direct Connector'
    };
  }

  // Unified calculateRoute: Real-time OSRM with A* Shortest Path Graph Fallback
  async calculateRoute(origin, destination, vehicleType = 'BIKE') {
    // 1. Try real-time OSRM OpenStreetMap routing first (Best road-accuracy)
    const osrmRes = await MapApiService.fetchOsrmRoute(origin, destination, vehicleType);
    if (osrmRes) return osrmRes;

    // 2. Fall back to internal A* Shortest Path Graph Engine on HCMC street network
    return MapApiService.aStarGraphRoute(origin, destination, vehicleType);
  }

  // Calculate real road approach route from driver to pickup location
  async calculateApproachRoute(driverPos, pickup, vehicleType = 'BIKE') {
    const route = await this.calculateRoute(driverPos, pickup, vehicleType);
    if (route && route.polyline) {
      return {
        ...route,
        polyline: MapApiService.resamplePolyline(route.polyline, 22)
      };
    }
    return route;
  }

  // Legacy synchronous fallback helper
  generateApproachRoute(driverPos, pickup, steps = 24) {
    const poly = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      poly.push([
        +(driverPos.lat + (pickup.lat - driverPos.lat) * t).toFixed(6),
        +(driverPos.lng + (pickup.lng - driverPos.lng) * t).toFixed(6)
      ]);
    }
    return poly;
  }

  /**
   * Hybrid Geocoding: Search address by query
   * Queries Local Gazetteer (Instant 0ms) + OpenStreetMap Nominatim API (Vietnamese street-level)
   */
  async searchLocations(query) {
    if (!query || typeof query !== 'string' || !query.trim()) {
      return [];
    }
    const cleanQuery = query.trim().toLowerCase();
    const removeAccents = (str) =>
      str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const normQuery = removeAccents(cleanQuery);

    // 1. Search in Local Gazetteer first (Instant ~0ms response)
    const localMatches = HCMC_GAZETTEER.filter((item) => {
      const normName = removeAccents(item.name);
      const normAddr = removeAccents(item.address);
      return (
        normName.includes(normQuery) ||
        normAddr.includes(normQuery) ||
        item.name.toLowerCase().includes(cleanQuery) ||
        item.address.toLowerCase().includes(cleanQuery)
      );
    }).map((item) => ({
      id: item.id,
      name: item.name,
      address: item.address,
      lat: item.lat,
      lng: item.lng,
      source: 'LOCAL',
      category: item.category
    }));

    // 2. Query OpenStreetMap Nominatim Geocoding API for arbitrary street addresses
    let remoteMatches = [];
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2800);
      
      const queryParam = cleanQuery.includes('tp.hcm') || cleanQuery.includes('ho chi minh') || cleanQuery.includes('hồ chí minh')
        ? cleanQuery
        : `${cleanQuery}, TP. Hồ Chí Minh`;

      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(queryParam)}&format=json&addressdetails=1&limit=6&countrycodes=vn`;

      const resp = await fetch(url, {
        signal: controller.signal,
        headers: {
          'Accept-Language': 'vi,en;q=0.9',
          'User-Agent': 'RideEat-SOA-SuperApp/2.0'
        }
      });
      clearTimeout(timeoutId);

      if (resp.ok) {
        const data = await resp.json();
        remoteMatches = (data || []).map((d, idx) => {
          const rawName = d.name || d.display_name.split(',')[0];
          return {
            id: `osm-${d.place_id || idx}-${Date.now()}`,
            name: rawName,
            address: d.display_name,
            lat: parseFloat(d.lat),
            lng: parseFloat(d.lon),
            source: 'OSM',
            category: d.type || 'Địa chỉ bản đồ'
          };
        });
      }
    } catch (_) {
      // In case of network timeout or offline -> safely fall back to localMatches
    }

    // 3. Deduplicate and merge (Local matches ranked higher)
    const combined = [...localMatches];
    remoteMatches.forEach((rm) => {
      const isDuplicate = combined.some(
        (cm) =>
          MapApiService.haversineKm(cm.lat, cm.lng, rm.lat, rm.lng) < 0.25 ||
          removeAccents(cm.name).includes(removeAccents(rm.name))
      );
      if (!isDuplicate) {
        combined.push(rm);
      }
    });

    return combined.slice(0, 8);
  }

  /**
   * Reverse Geocoding: Translate GPS coordinates (lat, lng) into readable street address
   */
  async reverseGeocode(lat, lng) {
    // Check if close to known gazetteer entry
    const nearest = HCMC_GAZETTEER.find(
      (item) => MapApiService.haversineKm(lat, lng, item.lat, item.lng) < 0.2
    );
    if (nearest) {
      return {
        id: nearest.id,
        name: nearest.name,
        address: nearest.address,
        lat,
        lng
      };
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);
      const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`;
      const resp = await fetch(url, {
        signal: controller.signal,
        headers: {
          'Accept-Language': 'vi,en;q=0.9',
          'User-Agent': 'RideEat-SOA-SuperApp/2.0'
        }
      });
      clearTimeout(timeoutId);

      if (resp.ok) {
        const data = await resp.json();
        const displayName = data.display_name || `Vị trí (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
        const shortName = data.name || displayName.split(',').slice(0, 2).join(', ');
        return {
          id: `rev-${Date.now()}`,
          name: shortName,
          address: displayName,
          lat,
          lng
        };
      }
    } catch (_) {}

    return {
      id: `rev-${Date.now()}`,
      name: `Vị trí GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      address: `Tọa độ: ${lat.toFixed(5)}, ${lng.toFixed(5)} (TP.HCM)`,
      lat,
      lng
    };
  }

  /**
   * Push Driver real-time GPS coordinate into map-service Redis Geo index
   */
  async updateDriverLocation({ driverId, latitude, longitude, vehicleType = 'motorbike' }) {
    const normalizedVehicle =
      vehicleType === 'BIKE' ? 'motorbike' : vehicleType === 'CAR' || vehicleType === 'CAR_4' ? 'car4' : vehicleType === 'CAR_7' ? 'car7' : (vehicleType || 'motorbike').toLowerCase();
    return this.request(
      '/drivers/location',
      {
        method: 'POST',
        body: JSON.stringify({
          driver_id: driverId,
          latitude,
          longitude,
          vehicle_type: normalizedVehicle
        })
      },
      () => ({
        driver_id: driverId,
        latitude,
        longitude,
        vehicle_type: normalizedVehicle
      })
    );
  }

  async findNearbyDrivers({ lat, lng, radiusKm = 5.0, vehicleType = null }) {
    const params = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
      radius_km: String(radiusKm)
    });
    if (vehicleType) params.set('vehicle_type', vehicleType);
    return this.request(
      `/drivers/nearby?${params.toString()}`,
      { method: 'GET' },
      () => ({
        center_latitude: lat,
        center_longitude: lng,
        radius_km: radiusKm,
        count: 0,
        drivers: this.generateNearbyDrivers({ lat, lng })
      })
    );
  }
}

/**
 * 3. RideApiService (:8003) - Polymorphic Fare Calculation, State Machine & QR/OTP
 */
export class RideApiService extends BaseApiClient {
  constructor() {
    super('ride-service:8003', '/api/rides');
  }

  async getAreaWeather(lat = 10.7726, lng = 106.698, forceRefresh = false) {
    const params = new URLSearchParams({
      lat: String(lat ?? 10.7726),
      lng: String(lng ?? 106.698),
      force_refresh: forceRefresh ? 'true' : 'false'
    });
    return this.request(
      `/weather?${params.toString()}`,
      { method: 'GET' },
      () => ({
        is_raining: false,
        weather_label: 'CLEAR',
        weather_multiplier: 1.0,
        temp_c: 30,
        precip_mm: 0.0,
        humidity: 70,
        condition_text: 'Mặc định offline',
        location_name: 'TP. Hồ Chí Minh',
        zone_cell: '10.8,106.7 (~11 km)',
        cache_ttl_seconds: 1800,
        cached: false,
        source: 'offline-fallback'
      })
    );
  }

  async estimatePolymorphicFare({
    pickup,
    dropoff,
    distanceKm,
    durationMinutes,
    weather = 'CLEAR',
    scheduledAt = null,
    voucherDiscount = 0,
    promoCode = null
  }) {
    const autoPeakHour = isVietnamPeakHour(scheduledAt);
    const computeCatalogEstimates = () => {
      let surgeMultiplier = 1.0;
      let strategyName = 'NormalPricingStrategy';
      const isRain = weather === 'RAIN';
      if (isRain && autoPeakHour) {
        surgeMultiplier = 1.5;
        strategyName = 'RainyWeatherPricingStrategy + SurgePricingStrategy';
      } else if (isRain) {
        surgeMultiplier = 1.25;
        strategyName = 'RainyWeatherPricingStrategy';
      } else if (autoPeakHour) {
        surgeMultiplier = 1.2;
        strategyName = 'SurgePricingStrategy (Peak Hour)';
      }

      const decorators = [];
      if (surgeMultiplier > 1.0) decorators.push(`SurgePricingDecorator (x${surgeMultiplier})`);

      const estimates = VEHICLE_CATALOG.map((vehicle) => {
        const rawBase = vehicle.calculateBaseFare(distanceKm, durationMinutes);
        const afterStrategy = Math.round(rawBase * surgeMultiplier);
        const finalFare = Math.max(10000, Math.round((afterStrategy - voucherDiscount) / 1000) * 1000);

        return {
          code: vehicle.code,
          vehicleCode: vehicle.code,
          vehicleName: vehicle.name,
          icon: vehicle.icon,
          capacity: vehicle.capacity,
          className: vehicle.constructor.name,
          baseCalculated: Math.round(rawBase),
          surgeMultiplier,
          strategyName,
          decorators,
          voucherDiscount,
          finalFare
        };
      });

      return {
        estimates,
        strategyName,
        surgeMultiplier,
        isPeakHour: autoPeakHour,
        isRaining: isRain,
        decorators
      };
    };

    const res = await this.request(
      '/estimate',
      {
        method: 'POST',
        body: JSON.stringify({
          pickup_lat: pickup?.lat ?? 10.7726,
          pickup_lng: pickup?.lng ?? 106.698,
          dropoff_lat: dropoff?.lat ?? 10.795,
          dropoff_lng: dropoff?.lng ?? 106.7218,
          vehicle_type: 'BIKE',
          auto_weather: true,
          is_raining: null,
          surge_multiplier: 1.0,
          scheduled_at: scheduledAt || null,
          promo_code: promoCode || null
        })
      },
      computeCatalogEstimates
    );

    if (res && Array.isArray(res.all_options) && res.all_options.length > 0 && res._mode !== 'FALLBACK_OFFLINE') {
      const codeMap = {
        motorbike: 'BIKE',
        bike: 'BIKE',
        car_4: 'CAR_4',
        car4: 'CAR_4',
        car_7: 'CAR_7',
        car7: 'CAR_7',
        luxury: 'LUXURY'
      };
      const estimates = res.all_options.map((opt) => {
        const frontCode = codeMap[String(opt.vehicle_type || '').toLowerCase()] || 'BIKE';
        const catalogVehicle = VEHICLE_CATALOG.find((v) => v.code === frontCode) || VEHICLE_CATALOG[0];
        const estPrice = Math.round(Number(opt.estimated_price || 0));
        const discountAmt = Math.round(Number(opt.discount_amount || 0));
        const finalAmt = Math.max(0, Math.round(Number(opt.final_price ?? Math.max(0, estPrice - discountAmt))));
        return {
          code: catalogVehicle.code,
          vehicleCode: catalogVehicle.code,
          vehicleName: catalogVehicle.name,
          icon: catalogVehicle.icon,
          capacity: catalogVehicle.capacity,
          className: catalogVehicle.constructor.name,
          baseCalculated: estPrice,
          surgeMultiplier: Number(opt.surge_multiplier ?? res.surge_multiplier ?? 1.0),
          voucherDiscount: discountAmt,
          finalFare: finalAmt
        };
      });
      return {
        estimates,
        surgeMultiplier: Number(res.surge_multiplier || 1.0),
        isPeakHour: Boolean(res.is_peak_hour),
        isRaining: Boolean(res.is_raining),
        backendEstimate: res,
        _mode: res._mode
      };
    }

    if (!res.estimates) {
      const catalog = computeCatalogEstimates();
      return { ...catalog, backendEstimate: res, _mode: res._mode };
    }
    return res;
  }

  async bookRide(bookingPayload) {
    const normalizedPayload = {
      customer_id: bookingPayload.customer_id || bookingPayload.customerId || 'demo-customer-001',
      pickup_address: bookingPayload.pickup_address || bookingPayload.pickupName || bookingPayload.pickup?.name || 'Điểm đón TP.HCM',
      pickup_lat: bookingPayload.pickup_lat ?? bookingPayload.pickup?.lat ?? 10.7726,
      pickup_lng: bookingPayload.pickup_lng ?? bookingPayload.pickup?.lng ?? 106.698,
      dropoff_address: bookingPayload.dropoff_address || bookingPayload.dropoffName || bookingPayload.dropoff?.name || 'Điểm đến TP.HCM',
      dropoff_lat: bookingPayload.dropoff_lat ?? bookingPayload.dropoff?.lat ?? 10.795,
      dropoff_lng: bookingPayload.dropoff_lng ?? bookingPayload.dropoff?.lng ?? 106.7218,
      vehicle_type: bookingPayload.vehicle_type || bookingPayload.vehicleCode || 'BIKE',
      auto_weather: true,
      is_raining: null,
      surge_multiplier: 1.0,
      promo_code: bookingPayload.promo_code || bookingPayload.voucherCode || null,
      payment_method: bookingPayload.payment_method || bookingPayload.paymentMethod || 'WALLET',
      scheduled_at: bookingPayload.scheduled_at || bookingPayload.scheduledAt || null,
      auto_dispatch: bookingPayload.autoDispatch ?? true
    };

    const res = await this.request(
      '/book',
      {
        method: 'POST',
        body: JSON.stringify(normalizedPayload)
      },
      () => {
        const otpCode = String(Math.floor(100000 + Math.random() * 900000));
        const rideId = `RIDE-${Date.now().toString().slice(-6)}`;
        const qrSignature = `RIDEEAT|${rideId}|OTP:${otpCode}|FARE:${bookingPayload.fare}|DRV:59-X3-888.99`;

        soaEventBus.publish('KAFKA_EVENT', {
          topic: 'ride.events',
          service: 'ride-service',
          eventName: 'RideRequestedEvent',
          payload: {
            rideId,
            vehicleType: bookingPayload.vehicleCode,
            fare: bookingPayload.fare,
            otpCode
          }
        });

        return {
          ride_id: rideId,
          state: 'DRIVER_ASSIGNED',
          otp_code: otpCode,
          qr_payload: qrSignature,
          driver: {
            id: 'demo-driver-001',
            name: 'Trần Minh Tài',
            rating: 4.96,
            phone: '0912.345.678',
            license_plate: bookingPayload.vehicleCode === 'BIKE' ? '59-X3 888.99' : '51K-999.88',
            vehicle_model: bookingPayload.vehicleCode === 'BIKE' ? 'Honda SH 150i ABS' : 'VinFast VF8 Eco'
          }
        };
      }
    );

    if (res && !res.ride_id && res.id) {
      const otpCode = res.verification_otp || res.otp_code || String(Math.floor(1000 + Math.random() * 9000));
      return {
        ...res,
        ride_id: res.id,
        state: res.status || 'searching',
        otp_code: otpCode,
        qr_payload: res.qr_code_token || res.share_token || `RIDEEAT|${res.id}|OTP:${otpCode}|FARE:${res.final_price || bookingPayload.fare}`,
        assignment_score: res.assignment_score ?? null,
        assignment_reason: res.assignment_reason ?? null,
        driver: res.driver || (res.driver_id ? { id: res.driver_id } : null)
      };
    }
    return res;
  }

  async getAvailableRides(vehicleType = null) {
    const query = vehicleType ? `?vehicle_type=${encodeURIComponent(vehicleType)}` : '';
    return this.request(`/available${query}`, { method: 'GET' }, () => ({ items: [] }));
  }

  async getMyRides() {
    const res = await this.request('', { method: 'GET' }, () => ({ items: [] }));
    if (Array.isArray(res)) {
      return { items: res, _mode: 'LIVE_BACKEND' };
    }
    return res;
  }

  async getAdminStats() {
    return this.request('/admin/stats', { method: 'GET', strict: true });
  }

  async getRideById(rideId) {
    return this.request(`/${encodeURIComponent(rideId)}`, { method: 'GET' }, () => null);
  }

  async arriveRide(rideId) {
    return this.request(
      `/${encodeURIComponent(rideId)}/arrive`,
      {
        method: 'POST',
        strict: true
      },
      () => ({ id: rideId, status: 'accepted', arrived_at: new Date().toISOString() })
    );
  }

  async cancelDriverHandover(rideId) {
    return this.request(
      `/${encodeURIComponent(rideId)}/cancel-handover`,
      {
        method: 'POST',
        strict: true
      },
      () => ({ id: rideId, status: 'accepted', handover_requested: false })
    );
  }

  async acceptRide(rideId, driverId = null, driverCoord = null) {
    const body = {};
    if (driverId) body.driver_id = driverId;
    if (driverCoord && driverCoord.lat != null && driverCoord.lng != null) {
      body.driver_lat = driverCoord.lat;
      body.driver_lng = driverCoord.lng;
    }
    return this.request(
      `/${encodeURIComponent(rideId)}/accept`,
      {
        method: 'POST',
        strict: true,
        body: JSON.stringify(body)
      },
      () => ({
        id: rideId,
        status: 'accepted',
        driver_id: driverId || 'demo-driver-001',
        current_lat: driverCoord?.lat ?? null,
        current_lng: driverCoord?.lng ?? null
      })
    );
  }

  async startRide(rideId, otpCode = null) {
    return this.request(
      `/${encodeURIComponent(rideId)}/start`,
      {
        method: 'POST',
        strict: true,
        body: JSON.stringify(otpCode ? { otp_code: otpCode } : {})
      },
      () => ({ id: rideId, status: 'in_progress' })
    );
  }

  async updateRideLocation(rideId, { latitude, longitude, heading = null, speedKmh = null }) {
    return this.request(
      `/${encodeURIComponent(rideId)}/location`,
      {
        method: 'POST',
        body: JSON.stringify({ latitude, longitude, heading, speed_kmh: speedKmh })
      },
      () => ({ ride_id: rideId, latitude, longitude, ws_clients_notified: 0 })
    );
  }

  async updateCustomerLocation(rideId, { latitude, longitude }) {
    return this.request(
      `/${encodeURIComponent(rideId)}/customer-location`,
      {
        method: 'POST',
        body: JSON.stringify({ latitude, longitude })
      },
      () => ({ ride_id: rideId, latitude, longitude, ws_clients_notified: 0 })
    );
  }

  async completeRide(rideId) {
    return this.request(
      `/${encodeURIComponent(rideId)}/complete`,
      {
        method: 'POST',
        strict: true
      },
      () => ({ id: rideId, status: 'completed' })
    );
  }

  async cancelRide(rideId, reason = 'Cancelled by user') {
    return this.request(
      `/${encodeURIComponent(rideId)}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify({ reason })
      },
      () => ({ id: rideId, status: 'cancelled', cancel_reason: reason })
    );
  }

  async getRideMessages(rideId) {
    if (!rideId) return { items: [] };
    const res = await this.request(`/${encodeURIComponent(rideId)}/messages`, { method: 'GET' }, () => ({ items: [] }));
    if (Array.isArray(res)) {
      return { items: res, _mode: 'LIVE_BACKEND' };
    }
    return res;
  }

  async getDriverRideStats() {
    return this.request('/driver/stats', { method: 'GET' }, () => null);
  }

  async getPricingConfigs() {
    const res = await this.request('/pricing', { method: 'GET' }, () => [
      {
        vehicle_type: 'motorbike',
        display_name: 'Xe máy (Bike)',
        base_fare: 12000,
        per_km_rate: 4500,
        per_minute_rate: 300,
        min_fare: 12000,
        max_surge_multiplier: 2.5,
        market_reference: 'GrabBike / beBike / Xanh SM Bike (12.000–15.000đ mở cửa • 4.000–5.500đ/km)',
        bounds: {
          base_fare: { min: 10000, max: 25000 },
          per_km_rate: { min: 3000, max: 8000 },
          per_minute_rate: { min: 0, max: 1000 },
          min_fare: { min: 10000, max: 30000 },
          max_surge_multiplier: { min: 1.0, max: 3.0 }
        }
      },
      {
        vehicle_type: 'car_4',
        display_name: 'Ô tô 4 chỗ',
        base_fare: 25000,
        per_km_rate: 11000,
        per_minute_rate: 500,
        min_fare: 25000,
        max_surge_multiplier: 2.5,
        market_reference: 'GrabCar 4 / beCar / Xanh SM Car (25.000–35.000đ mở cửa • 10.000–15.000đ/km)',
        bounds: {
          base_fare: { min: 20000, max: 50000 },
          per_km_rate: { min: 8000, max: 20000 },
          per_minute_rate: { min: 0, max: 2000 },
          min_fare: { min: 20000, max: 60000 },
          max_surge_multiplier: { min: 1.0, max: 3.0 }
        }
      },
      {
        vehicle_type: 'car_7',
        display_name: 'Ô tô 7 chỗ',
        base_fare: 30000,
        per_km_rate: 14000,
        per_minute_rate: 600,
        min_fare: 30000,
        max_surge_multiplier: 2.5,
        market_reference: 'GrabCar 7 / Xanh SM 7 chỗ (35.000–50.000đ mở cửa • 14.000–18.000đ/km)',
        bounds: {
          base_fare: { min: 25000, max: 65000 },
          per_km_rate: { min: 11000, max: 25000 },
          per_minute_rate: { min: 0, max: 2500 },
          min_fare: { min: 25000, max: 75000 },
          max_surge_multiplier: { min: 1.0, max: 3.0 }
        }
      },
      {
        vehicle_type: 'luxury',
        display_name: 'Luxury VIP',
        base_fare: 65000,
        per_km_rate: 21000,
        per_minute_rate: 1800,
        min_fare: 65000,
        max_surge_multiplier: 2.5,
        market_reference: 'GrabCar Plus / Xanh SM Luxury (50.000–75.000đ mở cửa • 18.000–25.000đ/km)',
        bounds: {
          base_fare: { min: 45000, max: 120000 },
          per_km_rate: { min: 16000, max: 40000 },
          per_minute_rate: { min: 0, max: 5000 },
          min_fare: { min: 50000, max: 150000 },
          max_surge_multiplier: { min: 1.0, max: 3.0 }
        }
      }
    ]);
    syncVehicleCatalogPricing(res);
    return res;
  }

  async updatePricingConfig(vehicleType, { base_fare, per_km_rate, per_minute_rate, min_fare, max_surge_multiplier }) {
    const res = await this.request(
      `/pricing/${encodeURIComponent(vehicleType)}`,
      {
        method: 'PUT',
        strict: true,
        body: JSON.stringify({
          base_fare: Number(base_fare),
          per_km_rate: Number(per_km_rate),
          per_minute_rate: Number(per_minute_rate),
          ...(min_fare !== undefined && min_fare !== null && min_fare !== '' ? { min_fare: Number(min_fare) } : {}),
          ...(max_surge_multiplier !== undefined && max_surge_multiplier !== null && max_surge_multiplier !== ''
            ? { max_surge_multiplier: Number(max_surge_multiplier) }
            : {})
        })
      }
    );
    syncVehicleCatalogPricing([res]);
    return res;
  }

  async resetPricingConfigs() {
    const res = await this.request('/pricing/reset', { method: 'POST', strict: true });
    syncVehicleCatalogPricing(res);
    return res;
  }

  async sendRideMessage(rideId, { content, senderName = null, senderRole = 'CUSTOMER', senderId = 'user' }) {
    return this.request(
      `/${encodeURIComponent(rideId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ content, sender_name: senderName })
      },
      () => ({
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ride_id: rideId,
        sender_id: senderId,
        sender_role: senderRole,
        sender_name: senderName || (senderRole === 'DRIVER' ? 'Tài xế RideEat' : 'Khách hàng'),
        content,
        created_at: new Date().toISOString()
      })
    );
  }

  openRideWebSocket(rideId, onMessage) {
    if (typeof window === 'undefined' || !('WebSocket' in window) || !rideId) {
      return null;
    }
    try {
      const wsUrl = `${getGatewayWsBaseUrl()}/ws/rides/${encodeURIComponent(rideId)}`;
      const ws = new WebSocket(wsUrl);
      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data);
          onMessage?.(data);
        } catch (_) {}
      };
      return ws;
    } catch (_) {
      return null;
    }
  }
}

/**
 * 4. FoodApiService (:8004) - Composite Menu, Redis Cart, Order State Machine & AI Recommender
 */
const SEED_RESTAURANT_CATALOG = [
  {
    id: 'rest-pho-thin-01',
    ownerId: 'demo-restaurant-001',
    name: 'Phở Thìn & Bún Bò Huế Gia Truyền',
    category: 'Phở & Bún Bò Huế',
    categoryCode: 'NOODLE',
    address: '120 Nguyễn Thị Minh Khai, Quận 1, TP.HCM',
    rating: 4.9,
    prepTimeMinutes: 12,
    distanceKm: 1.2,
    badge: 'Gia Truyền 5★',
    banner: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=800&q=80',
    menu: [
      { id: 'f-01', categoryCode: 'NOODLE', name: 'Phở Bò Tái Lăn Đặc Biệt', price: 65000, calories: 580, prepTime: 10, iconCode: 'soup', badge: 'BESTSELLER', tags: ['RAIN', 'HOT', 'DINNER', 'MORNING'], desc: 'Thịt bò thăn xào tỏi thơm nồng chảo gang, nước dùng ninh xương 18 giờ', image: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-02', categoryCode: 'NOODLE', name: 'Phở Bò Chín Nạm Gầu Nước Trong', price: 62000, calories: 520, prepTime: 10, iconCode: 'soup', badge: 'TRUYỀN THỐNG', tags: ['MORNING', 'LIGHT'], desc: 'Nạm gầu giòn sần sật, nước dùng thanh ngọt tự nhiên không mì chính', image: 'https://images.unsplash.com/photo-1576577445504-6af96477db52?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-03', categoryCode: 'NOODLE', name: 'Bún Thang Phố Cổ Hà Nội', price: 68000, calories: 490, prepTime: 12, iconCode: 'cooking-pot', badge: 'CHEF_CHOICE', tags: ['LUNCH', 'SPECIAL'], desc: 'Trứng tráng chỉ mỏng tang, gà ta xé, giò lụa, nấm hương hòa quyện', image: 'https://images.unsplash.com/photo-1617093727343-374698b1b08d?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-04', categoryCode: 'NOODLE', name: 'Quẩy Giòn Hà Nội Nóng Hổi (Đĩa)', price: 15000, calories: 180, prepTime: 3, iconCode: 'cookie', badge: 'ĂN KÈM', tags: ['SIDE'], desc: 'Quẩy chiên vàng ươm giòn rụm, nhúng nước dùng phở béo ngậy', image: 'https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-05', categoryCode: 'DRINK', name: 'Trà Đá Thảo Mộc Thanh Nhiệt', price: 10000, calories: 15, prepTime: 2, iconCode: 'cup-soda', badge: 'THANH MÁT', tags: ['DRINK'], desc: 'Trà thảo mộc hoa cúc ủ lạnh thanh mát giải nhiệt tức thì', image: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-11', categoryCode: 'CENTRAL', name: 'Bún Bò Huế Đặc Biệt Thập Cẩm Giò Heo', price: 72000, calories: 620, prepTime: 10, iconCode: 'cooking-pot', badge: 'BESTSELLER', tags: ['HOT', 'DINNER'], desc: 'Nước dùng ruốc sả thơm nồng, bắp hoa bò, móng giò mềm, chả cua Huế', image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-12', categoryCode: 'CENTRAL', name: 'Bún Bò Tái Bắp Hoa Chả Cua', price: 62000, calories: 510, prepTime: 10, iconCode: 'soup', badge: 'ĐẶC BIỆT', tags: ['LUNCH'], desc: 'Bắp hoa bò giòn sần sật kết hợp chả cua nguyên chất giã tay', image: 'https://images.unsplash.com/photo-1559847844-5315695dadae?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-13', categoryCode: 'CENTRAL', name: 'Bánh Bèo Chén Tôm Cháy Sa Tế (Khay 6 Chén)', price: 38000, calories: 320, prepTime: 7, iconCode: 'utensils', badge: 'MÓN HUẾ', tags: ['SIDE'], desc: 'Bột gạo dẻo mịn rắc tôm cháy đỏ hồng, tóp mỡ da heo và mắm ớt cay', image: 'https://images.unsplash.com/photo-1541544741938-0af808871cc0?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-14', categoryCode: 'CENTRAL', name: 'Nem Lụi Nướng Than Bọc Sả (4 Cây)', price: 45000, calories: 380, prepTime: 8, iconCode: 'flame', badge: 'THƠM LỨNG', tags: ['SNACK'], desc: 'Nem giò sống quấn đầu sả nướng than thơm lừng chấm sốt tương gan', image: 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-15', categoryCode: 'DRINK', name: 'Nước Mơ Ngâm Chùa Hương Đá', price: 22000, calories: 110, prepTime: 2, iconCode: 'cup-soda', badge: 'THANH MÁT', tags: ['DRINK'], desc: 'Mơ ngâm ủ đường phèn thanh chua kích thích vị giác', image: 'https://images.unsplash.com/photo-1556881286-fc6915169721?auto=format&fit=crop&w=600&q=80' }
    ]
  },
  {
    id: 'rest-com-tam-02',
    ownerId: 'demo-restaurant-002',
    name: 'Cơm Tấm Ba Ghiền - Sài Gòn 1985',
    category: 'Cơm Tấm & Món Việt',
    categoryCode: 'RICE',
    address: '84 Đặng Văn Ngữ, Phú Nhuận, TP.HCM',
    rating: 4.8,
    prepTimeMinutes: 14,
    distanceKm: 1.8,
    badge: 'Đặc Sản Sài Gòn ★',
    banner: 'https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?auto=format&fit=crop&w=800&q=80',
    menu: [
      { id: 'f-06', categoryCode: 'RICE', name: 'Cơm Tấm Sườn Bì Chả Trứng Đặc Biệt', price: 75000, calories: 760, prepTime: 8, iconCode: 'beef', badge: 'BESTSELLER', tags: ['LUNCH', 'DINNER', 'BESTSELLER'], desc: 'Sườn cốt lết to bản ướp sả ớt nướng than hoa rực hồng, chả trứng béo thơm', image: 'https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-07', categoryCode: 'RICE', name: 'Cơm Sườn Cây Nướng Mật Ong Rừng', price: 65000, calories: 680, prepTime: 8, iconCode: 'beef', badge: 'HOT', tags: ['LUNCH', 'HIGH_PROTEIN'], desc: 'Sườn cây nướng mềm róc xương, sốt mật ong bóng bẩy thơm lừng', image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-08', categoryCode: 'RICE', name: 'Cơm Đùi Gà Xối Mỡ Da Giòn', price: 58000, calories: 640, prepTime: 10, iconCode: 'drumstick', badge: 'GIÒN RỤM', tags: ['LUNCH'], desc: 'Đùi gà góc tư chiên xối mỡ giòn rụm bên ngoài, mọng nước bên trong', image: 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-09', categoryCode: 'RICE', name: 'Canh Khổ Qua Nhồi Thịt Thác Lác', price: 25000, calories: 140, prepTime: 5, iconCode: 'soup', badge: 'THANH NHIỆT', tags: ['SOUP'], desc: 'Khổ qua nhồi thịt băm và cá thác lác dẻo dai hầm xương ngọt lịm', image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-10', categoryCode: 'DRINK', name: 'Trà Tắc Xí Muội Mát Lạnh', price: 18000, calories: 90, prepTime: 3, iconCode: 'cup-soda', badge: 'GIẢI KHÁT', tags: ['DRINK'], desc: 'Chua ngọt mặn mà đậm đà vị xí muội giải ngấy sau bữa cơm', image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=600&q=80' }
    ]
  },
  {
    id: 'rest-highlands-04',
    ownerId: 'demo-restaurant-003',
    name: 'Katinat & Cà Phê Thủ Công Sài Gòn',
    category: 'Trà Sữa & Cà Phê',
    categoryCode: 'DRINK',
    address: '92 Đồng Khởi, Quận 1, TP.HCM',
    rating: 4.9,
    prepTimeMinutes: 8,
    distanceKm: 0.9,
    badge: 'Đồ Uống Signature ★',
    banner: 'https://images.unsplash.com/photo-1558857563-b37df2dd4364?auto=format&fit=crop&w=800&q=80',
    menu: [
      { id: 'f-16', categoryCode: 'DRINK', name: 'Trà Sữa Chôm Chôm Nướng Kem Phô Mai', price: 55000, calories: 380, prepTime: 5, iconCode: 'cup-soda', badge: 'BESTSELLER', tags: ['SWEET', 'AFTERNOON'], desc: 'Kem phô mai béo ngậy nướng cháy mặt trên nền trà sữa ô long đậm đà', image: 'https://images.unsplash.com/photo-1558857563-b37df2dd4364?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-17', categoryCode: 'DRINK', name: 'Cà Phê Sữa Đá Sài Gòn Pha Phin', price: 35000, calories: 190, prepTime: 4, iconCode: 'coffee', badge: 'ĐẬM VỊ', tags: ['MORNING', 'ENERGY'], desc: 'Robusta Buôn Ma Thuột rang mộc pha phin, sữa đặc ngọt dịu đậm gu', image: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-18', categoryCode: 'DRINK', name: 'Trà Đào Hồng Đài Hạt Chia', price: 48000, calories: 160, prepTime: 4, iconCode: 'cup-soda', badge: 'HEALTHY', tags: ['TEA'], desc: 'Hồng trà ủ lạnh thơm thanh, đào miếng giòn sần sật và hạt chia bổ dưỡng', image: 'https://images.unsplash.com/photo-1499638673689-79a0b5115d87?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-19', categoryCode: 'FASTFOOD', name: 'Bánh Croissant Bơ Tỏi Phô Mai Nóng', price: 42000, calories: 310, prepTime: 6, iconCode: 'cake', badge: 'BÁNH TƯƠI', tags: ['BAKERY'], desc: 'Bánh sừng bò ngàn lớp nướng nóng giòn quyện sốt bơ tỏi thơm ngát', image: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-20', categoryCode: 'DRINK', name: 'Espresso Macchiato Đá Xay Caramel', price: 52000, calories: 290, prepTime: 5, iconCode: 'coffee', badge: 'NGỌT NGÀO', tags: ['COFFEE'], desc: 'Cà phê đậm vị kết hợp sốt caramel muối bồng bềnh béo mịn', image: 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?auto=format&fit=crop&w=600&q=80' }
    ]
  },
  {
    id: 'rest-green-healthy-06',
    ownerId: 'demo-restaurant-004',
    name: 'Green Bowl & Crispy Kitchen',
    category: 'Healthy & Burger',
    categoryCode: 'HEALTHY',
    address: '45 Thảo Điền, TP. Thủ Đức, TP.HCM',
    rating: 4.8,
    prepTimeMinutes: 13,
    distanceKm: 2.1,
    badge: 'Eat Clean & FastFood ★',
    banner: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80',
    menu: [
      { id: 'f-21', categoryCode: 'FASTFOOD', name: 'Burger Bò Phô Mai Khổng Lồ 2 Tầng', price: 79000, calories: 690, prepTime: 10, iconCode: 'sandwich', badge: 'BESTSELLER', tags: ['FASTFOOD'], desc: '2 lát bò Úc nướng lửa hồng, 2 lát phô mai Cheddar tan chảy, sốt BBQ', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-22', categoryCode: 'FASTFOOD', name: 'Gà Rán Cay Giòn Rụm Sốt Mật Ong Tỏi (2 Miếng)', price: 68000, calories: 590, prepTime: 10, iconCode: 'drumstick', badge: 'SPICY & CRISP', tags: ['HOT', 'CHICKEN'], desc: 'Gà tươi tẩm bột 11 loại gia vị chiên giòn tan rắc mè rang thơm nức', image: 'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-23', categoryCode: 'FASTFOOD', name: 'Burger Gà Giòn Cay Sốt Mayo Tỏi Ớt', price: 59000, calories: 530, prepTime: 8, iconCode: 'sandwich', badge: 'HOT', tags: ['BURGER'], desc: 'Ức gà phi lê chiên giòn kẹp rau xà lách tươi, dưa chuột muối giòn', image: 'https://images.unsplash.com/photo-1615297928064-24977384d0ec?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-24', categoryCode: 'FASTFOOD', name: 'Khoai Tây Chiên Lắc Phô Mai Rong Biển', price: 39000, calories: 340, prepTime: 6, iconCode: 'cookie', badge: 'ĂN VẶT', tags: ['SNACK'], desc: 'Khoai tây cọng Bỉ chiên vàng ươm lắc ngập bột phô mai mặn béo', image: 'https://images.unsplash.com/photo-1576107232684-1279f3908594?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-25', categoryCode: 'DRINK', name: 'Coca-Cola Tươi Ly Khổng Lồ Kèm Chanh Đá', price: 20000, calories: 140, prepTime: 2, iconCode: 'cup-soda', badge: 'GIẢI KHÁT', tags: ['DRINK'], desc: 'Nước ngọt có ga ướp lạnh đánh tan dầu mỡ sảng khoái', image: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-26', categoryCode: 'HEALTHY', name: 'Salad Ức Gà Nướng Sốt Mè Rang Nhật Bản', price: 65000, calories: 340, prepTime: 7, iconCode: 'salad', badge: 'HIGH_PROTEIN', tags: ['FITNESS'], desc: 'Ức gà thảo mộc xé sợi, xà lách xoăn, cà chua bi, trứng luộc và mè rang', image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-27', categoryCode: 'HEALTHY', name: 'Bún Gạo Lứt Trộn Nấm Đùi Gà & Đậu Hũ Non', price: 55000, calories: 310, prepTime: 8, iconCode: 'leaf', badge: 'THUẦN CHAY', tags: ['VEGAN'], desc: 'Bún lứt dai giòn sốt xì dầu tỏi ớt, nấm kho tiêu và đậu non chiên vàng', image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-28', categoryCode: 'HEALTHY', name: 'Poke Bowl Cá Hồi Tươi Bơ Sáp & Trứng Tôm', price: 89000, calories: 450, prepTime: 9, iconCode: 'fish', badge: 'CHEF_CHOICE', tags: ['SPECIAL'], desc: 'Cá hồi Na Uy sốt Ponzu mè, bơ sáp Đắk Lắk trên nền cơm gạo lứt', image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-29', categoryCode: 'HEALTHY', name: 'Nước Ép Cần Tây Táo Xanh Detox Giữ Dáng', price: 42000, calories: 85, prepTime: 4, iconCode: 'apple', badge: 'DETOX', tags: ['DETOX'], desc: 'Ép lạnh nguyên chất 100% không thêm đường thanh lọc cơ thể', image: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?auto=format&fit=crop&w=600&q=80' },
      { id: 'f-30', categoryCode: 'HEALTHY', name: 'Sữa Hạt Hạnh Nhân Yến Mạch Dưỡng Nhan', price: 38000, calories: 120, prepTime: 3, iconCode: 'heart-pulse', badge: 'DINH DƯỠNG', tags: ['ORGANIC'], desc: 'Sữa hạt organic nấu mới mỗi ngày giàu vitamin E và chất xơ hòa tan', image: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=600&q=80' }
    ]
  }
];

const DISH_META_BY_NAME = new Map(
  SEED_RESTAURANT_CATALOG.flatMap((r) =>
    r.menu.map((d) => [d.name.toLowerCase(), { ...d, restCategoryCode: r.categoryCode }])
  )
);
const REST_META_BY_ID = new Map(SEED_RESTAURANT_CATALOG.map((r) => [r.id, r]));

export class FoodApiService extends BaseApiClient {
  constructor() {
    super('food-service:8004', '/api/food');
  }

  async getRestaurants(search = '', { lat = null, lng = null, maxDistanceKm = null } = {}) {
    const cleanSearch = (search || '').trim();
    const haversineKm = (lat1, lng1, lat2, lng2) => {
      const toRad = (v) => (v * Math.PI) / 180;
      const dLat = toRad(lat2 - lat1);
      const dLng = toRad(lng2 - lng1);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
      return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
    };

    const defaultCatalog = () => {
      const q = cleanSearch.toLowerCase();
      let list = SEED_RESTAURANT_CATALOG.map((r) => ({
        ...r,
        distanceKm:
          lat != null && lng != null && r.latitude != null && r.longitude != null
            ? haversineKm(lat, lng, r.latitude, r.longitude)
            : r.distanceKm
      }));
      if (q) {
        list = list.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.category.toLowerCase().includes(q) ||
            r.address.toLowerCase().includes(q) ||
            (r.menu || []).some((d) => d.name.toLowerCase().includes(q))
        );
      }
      if (maxDistanceKm != null && lat != null && lng != null) {
        list = list.filter((r) => (r.distanceKm ?? 999) <= maxDistanceKm);
      }
      if (lat != null && lng != null) {
        list.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
      }
      return { restaurants: list };
    };

    const params = new URLSearchParams();
    if (cleanSearch) params.set('search', cleanSearch);
    if (lat != null && lng != null) {
      params.set('lat', String(lat));
      params.set('lng', String(lng));
    }
    if (maxDistanceKm != null) params.set('max_distance_km', String(maxDistanceKm));
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await this.request(`/restaurants${query}`, { method: 'GET' }, defaultCatalog);

    if (res?._mode === 'LIVE_BACKEND' && Array.isArray(res.items)) {
      const hydrated = await Promise.all(
        res.items.map(async (r) => {
          const restSeed = REST_META_BY_ID.get(r.id);
          let menuItems = [];
          try {
            const menuRes = await this.request(`/restaurants/${encodeURIComponent(r.id)}/menu`, { method: 'GET' }, () => ({ items: [] }));
            menuItems = Array.isArray(menuRes?.items) ? menuRes.items : [];
          } catch (_) {}

          const computedDist =
            typeof r.distance_km === 'number'
              ? r.distance_km
              : lat != null && lng != null && r.latitude != null && r.longitude != null
                ? haversineKm(lat, lng, r.latitude, r.longitude)
                : restSeed?.distanceKm || 1.5;

          return {
            id: r.id,
            ownerId: r.owner_id,
            name: r.name,
            category: r.category,
            categoryCode: restSeed?.categoryCode || 'ALL',
            address: r.address,
            latitude: r.latitude,
            longitude: r.longitude,
            isOpen: r.is_open !== false,
            rating: r.rating || 4.8,
            prepTimeMinutes: restSeed?.prepTimeMinutes || 12,
            distanceKm: computedDist,
            badge: restSeed?.badge || 'Đối tác RideEat ★',
            banner: r.banner_url || restSeed?.banner,
            menu:
              menuItems.length > 0
                ? menuItems.map((m) => {
                    const meta = DISH_META_BY_NAME.get(String(m.name || '').toLowerCase());
                    return {
                      id: m.id,
                      restaurantId: m.restaurant_id || r.id,
                      categoryCode: meta?.categoryCode || restSeed?.categoryCode || 'ALL',
                      name: m.name,
                      price: Math.round(m.price || 0),
                      calories: meta?.calories || 420,
                      prepTime: meta?.prepTime || 10,
                      iconCode: m.category || meta?.iconCode || 'utensils',
                      badge: meta?.badge || (m.is_available === false ? 'TẠM HẾT' : 'ĐẶC SẢN'),
                      desc: m.description || meta?.desc || '',
                      isAvailable: m.is_available !== false,
                      image: m.image_url || meta?.image || null
                    };
                  })
                : restSeed?.menu || []
          };
        })
      );
      return { ...res, restaurants: hydrated };
    }

    if (res && (!res.restaurants || res.restaurants.length === 0) && !cleanSearch) {
      return { ...res, restaurants: SEED_RESTAURANT_CATALOG };
    }
    return res;
  }

  async cancelOrder(orderId, reason = 'Khách hàng hủy trước khi quán & tài xế nhận đơn') {
    return this.request(
      `/orders/${encodeURIComponent(orderId)}/cancel`,
      {
        method: 'POST',
        strict: true,
        body: JSON.stringify({ reason })
      },
      () => ({ id: orderId, status: 'cancelled', cancel_reason: reason })
    );
  }

  async createOrder(orderPayload) {
    const mapBackendStatus = (st) => {
      const s = String(st || '').toLowerCase();
      if (s === 'pending') return 'PENDING';
      if (s === 'confirmed') return 'CONFIRMED';
      if (s === 'preparing') return 'PREPARING';
      if (s === 'delivering') return 'DELIVERING';
      if (s === 'completed') return 'DELIVERED';
      if (s === 'cancelled') return 'CANCELLED';
      return 'CONFIRMED';
    };

    const requestBody = {
      restaurant_id: orderPayload.restaurantId || orderPayload.restaurant_id || 'rest-pho-thin-01',
      items: Array.isArray(orderPayload.items)
        ? orderPayload.items.map((item) => ({
            menu_item_id: item.menu_item_id || item.id,
            name: item.name,
            price: item.price,
            quantity: item.quantity || 1
          }))
        : undefined,
      delivery_address: orderPayload.deliveryAddress || orderPayload.delivery_address || 'Chợ Bến Thành, Quận 1, TP.HCM',
      delivery_lat: orderPayload.deliveryLat ?? orderPayload.delivery_lat ?? 10.7726,
      delivery_lng: orderPayload.deliveryLng ?? orderPayload.delivery_lng ?? 106.698,
      payment_method: String(orderPayload.paymentMethod || orderPayload.payment_method || 'wallet').toLowerCase(),
      promo_code: orderPayload.voucherCode || orderPayload.promo_code || null,
      auto_confirm: orderPayload.autoConfirm ?? true,
      auto_dispatch: orderPayload.autoDispatch ?? true
    };

    const res = await this.request(
      '/orders',
      {
        method: 'POST',
        strict: true,
        body: JSON.stringify(requestBody)
      },
      () => {
        const orderId = `ORD-${Date.now().toString().slice(-6)}`;
        soaEventBus.publish('KAFKA_EVENT', {
          topic: 'food.events',
          service: 'food-service',
          eventName: 'FoodOrderCreatedEvent',
          payload: {
            orderId,
            restaurantId: requestBody.restaurant_id,
            restaurant: orderPayload.restaurantName,
            totalAmount: orderPayload.finalTotal,
            itemCount: orderPayload.items.length
          }
        });
        return {
          order_id: orderId,
          restaurant_id: requestBody.restaurant_id,
          restaurant_name: orderPayload.restaurantName || 'Nhà hàng RideEat',
          state: 'CONFIRMED',
          estimated_minutes: 18,
          shipper: null
        };
      }
    );

    if (res && !res.order_id && res.id) {
      return {
        ...res,
        order_id: res.id,
        restaurant_id: res.restaurant_id || requestBody.restaurant_id,
        restaurant_name: res.restaurant_name || orderPayload.restaurantName || null,
        backendStatus: String(res.status || 'pending').toLowerCase(),
        state: mapBackendStatus(res.status),
        assignment_score: res.assignment_score ?? null,
        assignment_reason: res.assignment_reason ?? null,
        shipper: res.driver_id ? { id: res.driver_id, name: `Tài xế (${res.driver_id})` } : null,
        fromBackend: true
      };
    }
    return res;
  }

  async listOrders(restaurantId = null) {
    const query = restaurantId ? `?restaurant_id=${encodeURIComponent(restaurantId)}` : '';
    return this.request(`/orders${query}`, { method: 'GET' }, () => []);
  }

  async getAdminStats() {
    return this.request('/admin/stats', { method: 'GET', strict: true });
  }

  async getMerchantStats(restaurantId = null) {
    const query = restaurantId ? `?restaurant_id=${encodeURIComponent(restaurantId)}` : '';
    return this.request(`/merchant/stats${query}`, { method: 'GET' }, () => null);
  }

  async getDriverFoodStats() {
    return this.request('/driver/stats', { method: 'GET' }, () => null);
  }

  async getDeliveryPricing() {
    return this.request('/pricing/delivery', { method: 'GET' }, () => ({
      config_key: 'default',
      display_name: 'Phí giao đồ ăn chuẩn RideFood VN',
      base_delivery_fee: 15000,
      base_distance_km: 2.0,
      per_km_rate: 4500,
      min_delivery_fee: 15000,
      max_delivery_fee: 60000,
      small_order_threshold: 50000,
      small_order_fee: 0,
      peak_weather_surcharge: 0,
      market_reference: 'GrabFood / ShopeeFood / beFood VN (12.000–15.000đ cho 2km đầu • 4.000–5.000đ/km • Đơn nhỏ <50k ~3.000đ)',
      bounds: {
        base_delivery_fee: { min: 10000, max: 30000 },
        base_distance_km: { min: 0, max: 5 },
        per_km_rate: { min: 3000, max: 10000 },
        min_delivery_fee: { min: 10000, max: 25000 },
        max_delivery_fee: { min: 30000, max: 120000 },
        small_order_threshold: { min: 0, max: 150000 },
        small_order_fee: { min: 0, max: 10000 },
        peak_weather_surcharge: { min: 0, max: 15000 }
      }
    }));
  }

  async updateDeliveryPricing(payload) {
    return this.request('/pricing/delivery', {
      method: 'PUT',
      strict: true,
      body: JSON.stringify({
        base_delivery_fee: Number(payload.base_delivery_fee),
        base_distance_km: Number(payload.base_distance_km),
        per_km_rate: Number(payload.per_km_rate),
        min_delivery_fee: Number(payload.min_delivery_fee),
        max_delivery_fee: Number(payload.max_delivery_fee),
        small_order_threshold: Number(payload.small_order_threshold ?? 50000),
        small_order_fee: Number(payload.small_order_fee ?? 0),
        peak_weather_surcharge: Number(payload.peak_weather_surcharge ?? 0)
      })
    });
  }

  async resetDeliveryPricing() {
    return this.request('/pricing/delivery/reset', { method: 'POST', strict: true });
  }

  async createRestaurant({ name, address, latitude = 10.7726, longitude = 106.698, category = 'Món Việt', ownerId = null }) {
    return this.request('/restaurants', {
      method: 'POST',
      strict: true,
      body: JSON.stringify({
        name: String(name || '').trim(),
        address: String(address || '').trim(),
        latitude: Number(latitude),
        longitude: Number(longitude),
        category: String(category || 'Món Việt').trim(),
        owner_id: ownerId || undefined
      })
    });
  }

  async getOrderById(orderId) {
    return this.request(`/orders/${encodeURIComponent(orderId)}`, { method: 'GET' }, () => null);
  }

  async confirmOrder(orderId) {
    return this.request(
      `/orders/${encodeURIComponent(orderId)}/confirm`,
      { method: 'POST', strict: true },
      () => ({ id: orderId, status: 'confirmed' })
    );
  }

  async prepareOrder(orderId) {
    return this.request(
      `/orders/${encodeURIComponent(orderId)}/prepare`,
      { method: 'POST', strict: true },
      () => ({ id: orderId, status: 'preparing' })
    );
  }

  async getAvailableOrders() {
    return this.request('/orders/available', { method: 'GET' }, () => []);
  }

  async acceptFoodDelivery(orderId, driverId = null) {
    return this.request(
      `/orders/${encodeURIComponent(orderId)}/assign-driver`,
      {
        method: 'POST',
        strict: true,
        body: JSON.stringify(driverId ? { driver_id: driverId } : {})
      },
      () => ({ id: orderId, status: 'delivering', driver_id: driverId || 'demo-driver-001' })
    );
  }

  async pickupFoodDelivery(orderId) {
    return this.request(
      `/orders/${encodeURIComponent(orderId)}/pickup`,
      { method: 'POST', strict: true },
      () => ({ id: orderId, status: 'delivering' })
    );
  }

  async completeFoodDelivery(orderId) {
    return this.request(
      `/orders/${encodeURIComponent(orderId)}/complete`,
      { method: 'POST', strict: true },
      () => ({ id: orderId, status: 'completed' })
    );
  }

  async addMenuItem(restaurantId, { name, description = '', price, category = 'Main', imageUrl = null }) {
    return this.request(
      `/restaurants/${encodeURIComponent(restaurantId)}/menu`,
      {
        method: 'POST',
        body: JSON.stringify({
          name,
          description,
          price,
          category,
          image_url: imageUrl || null,
          is_available: true
        })
      },
      () => ({
        id: `dish-${Date.now().toString().slice(-6)}`,
        restaurant_id: restaurantId,
        name,
        description,
        price,
        category,
        image_url: imageUrl,
        is_available: true
      })
    );
  }

  async updateMenuItem(restaurantId, itemId, { isAvailable = undefined, price = undefined }) {
    const body = {};
    if (isAvailable !== undefined) body.is_available = isAvailable;
    if (price !== undefined) body.price = price;
    return this.request(
      `/restaurants/${encodeURIComponent(restaurantId)}/menu/${encodeURIComponent(itemId)}`,
      {
        method: 'PATCH',
        strict: true,
        body: JSON.stringify(body)
      },
      () => ({ id: itemId, restaurant_id: restaurantId, ...body })
    );
  }

  openMenuStockWebSocket(onMessage) {
    if (typeof window === 'undefined' || !('WebSocket' in window)) {
      return null;
    }
    try {
      const wsUrl = `${getGatewayWsBaseUrl()}/ws/orders/menu-stock`;
      const ws = new WebSocket(wsUrl);
      let heartbeatTimer = null;
      ws.addEventListener('open', () => {
        heartbeatTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            try {
              ws.send('ping');
            } catch (_) {}
          } else {
            clearInterval(heartbeatTimer);
            heartbeatTimer = null;
          }
        }, 25000);
      });
      ws.addEventListener('message', (evt) => {
        try {
          const data = JSON.parse(evt.data);
          onMessage?.(data);
        } catch (_) {}
      });
      const stopHeartbeat = () => {
        if (heartbeatTimer) {
          clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }
      };
      ws.addEventListener('close', stopHeartbeat);
      ws.addEventListener('error', stopHeartbeat);
      return ws;
    } catch (_) {
      return null;
    }
  }
}

/**
 * 5. PromoApiService (:8008) - Polymorphic DiscountStrategy + Specification Pattern
 */
export class PromoApiService extends BaseApiClient {
  constructor() {
    super('promo-service:8008', '/api/promos');
  }

  async getVouchers() {
    const defaultVouchers = () => ({
      vouchers: [
        {
          code: 'RIDEEAT50',
          title: 'Giảm 50% (Tối đa 30.000đ)',
          strategyClass: 'PercentageDiscountStrategy',
          specRule: 'MinOrderAmountSpec(>= 40.000đ)',
          type: 'PERCENT',
          value: 50,
          maxDiscount: 30000,
          minOrder: 40000,
          domain: 'ALL'
        },
        {
          code: 'FREESHIP15K',
          title: 'Miễn phí giao đồ ăn 15.000đ',
          strategyClass: 'FreeDeliveryStrategy',
          specRule: 'MinOrderAmountSpec(>= 35.000đ)',
          type: 'FIXED',
          value: 15000,
          maxDiscount: 15000,
          minOrder: 35000,
          domain: 'FOOD'
        },
        {
          code: 'SVUIT25K',
          title: 'Ưu đãi Sinh Viên giảm thẳng 25.000đ',
          strategyClass: 'FixedAmountDiscountStrategy',
          specRule: 'MinOrderAmountSpec(>= 60.000đ) & UserTierSpec',
          type: 'FIXED',
          value: 25000,
          maxDiscount: 25000,
          minOrder: 60000,
          domain: 'ALL'
        }
      ]
    });
    const res = await this.request('/vouchers', { method: 'GET' }, defaultVouchers);
    const rawList = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : null;
    if (rawList && rawList.length > 0 && !res?.vouchers) {
      const mapped = rawList.map((v) => {
        const isPercent = String(v.discount_type || '').toUpperCase().startsWith('PERCENT');
        const numericVal = Number(v.discount_value || 0);
        const minOrd = Number(v.min_order_value ?? v.min_order_amount ?? 0);
        const maxDisc = Number(
          v.max_discount ?? v.max_discount_amount ?? (isPercent ? 30000 : numericVal)
        );
        return {
          code: v.code,
          title: v.title || v.description || `Ưu đãi ${v.code}`,
          strategyClass: isPercent ? 'PercentageDiscountStrategy' : 'FixedAmountDiscountStrategy',
          specRule: `MinOrderAmountSpec(>= ${minOrd.toLocaleString('vi-VN')}đ)`,
          type: isPercent ? 'PERCENT' : 'FIXED',
          value: numericVal,
          maxDiscount: maxDisc,
          minOrder: minOrd,
          domain: v.applicable_service || 'ALL'
        };
      });
      return { ...(Array.isArray(res) ? {} : res), vouchers: mapped };
    }
    if (res && !res.vouchers) {
      return { ...res, vouchers: defaultVouchers().vouchers };
    }
    return res;
  }

  calculateDiscount(voucher, orderAmount) {
    if (!voucher || orderAmount < voucher.minOrder) {
      return { discountAmount: 0, valid: false, reason: `Đơn tối thiểu ${voucher?.minOrder?.toLocaleString('vi-VN')}đ` };
    }
    let discountAmount = 0;
    if (voucher.type === 'PERCENT') {
      discountAmount = Math.min(Math.round((orderAmount * voucher.value) / 100), voucher.maxDiscount);
    } else {
      discountAmount = Math.min(voucher.value, orderAmount);
    }
    return {
      discountAmount,
      valid: true,
      strategyClass: voucher.strategyClass,
      specRule: voucher.specRule
    };
  }

  async listAllVouchersAdmin() {
    const res = await this.request('/admin/vouchers', { method: 'GET', strict: true });
    return Array.isArray(res?.items) ? res.items : [];
  }

  async createVoucher({
    code,
    title,
    discountType = 'percentage',
    discountValue,
    minOrderValue = 0,
    maxDiscount = null,
    usageLimit = 500,
    expiresAt = null
  }) {
    return this.request('/vouchers', {
      method: 'POST',
      strict: true,
      body: JSON.stringify({
        code: String(code || '').trim().toUpperCase(),
        title: String(title || '').trim(),
        discount_type: discountType,
        discount_value: Number(discountValue),
        min_order_value: Number(minOrderValue || 0),
        max_discount: maxDiscount !== null && maxDiscount !== '' ? Number(maxDiscount) : null,
        usage_limit: Number(usageLimit || 500),
        expires_at: expiresAt || undefined
      })
    });
  }

  async updateVoucher(code, updates) {
    return this.request(`/vouchers/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      strict: true,
      body: JSON.stringify(updates)
    });
  }
}

/**
 * 6. PaymentApiService (:8006) - Encapsulated Wallet & PaymentStrategy Factory
 */
export class PaymentApiService extends BaseApiClient {
  constructor() {
    super('payment-service:8006', '/api/payments');
  }

  async getWallet(userId) {
    return this.request(`/wallets/${encodeURIComponent(userId)}`, { method: 'GET' }, () => null);
  }

  async getTransactions(userId) {
    return this.request(`/transactions/${encodeURIComponent(userId)}`, { method: 'GET' }, () => null);
  }

  async createVnpayUrl({ amount, purpose = 'wallet_topup', referenceId = null, description = null }) {
    return this.request(
      '/vnpay/create-url',
      {
        method: 'POST',
        strict: true,
        body: JSON.stringify({
          amount: Number(amount),
          purpose,
          reference_id: referenceId || undefined,
          description: description || undefined
        })
      }
    );
  }

  async processTransaction({
    userId,
    amount,
    method,
    referenceId,
    referenceType,
    description,
    holdFunds = true,
    restaurantId = null,
    restaurantName = null,
    restaurantOwnerId = null,
    driverId = null
  }) {
    return this.request(
      '/charge',
      {
        method: 'POST',
        strict: true,
        body: JSON.stringify({
          user_id: userId,
          amount,
          method,
          reference_id: referenceId,
          reference_type: referenceType,
          description,
          hold_funds: holdFunds,
          restaurant_id: restaurantId || undefined,
          restaurant_name: restaurantName || undefined,
          restaurant_owner_id: restaurantOwnerId || undefined,
          driver_id: driverId || undefined
        })
      },
      () => {
        const strategyMap = {
          WALLET: 'RideEatWalletPaymentStrategy',
          VNPAY: 'VNPayGatewayAdapterStrategy',
          MOMO: 'MoMoEWalletStrategy',
          CASH: 'CashOnDeliveryStrategy'
        };
        const txnId = `TXN-${Date.now().toString().slice(-6)}`;
        const invoiceNo = `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`;

        soaEventBus.publish('KAFKA_EVENT', {
          topic: 'payment.events',
          service: 'payment-service',
          eventName: 'PaymentSucceededEvent',
          payload: {
            txnId,
            invoiceNo,
            amount,
            method,
            strategy: strategyMap[method] || 'RideEatWalletPaymentStrategy',
            referenceId
          }
        });

        return {
          transaction_id: txnId,
          invoice_number: invoiceNo,
          amount,
          method,
          strategy_class: strategyMap[method] || 'RideEatWalletPaymentStrategy',
          reference_id: referenceId,
          reference_type: referenceType,
          description,
          status: 'COMPLETED',
          timestamp: new Date().toLocaleString('vi-VN')
        };
      }
    );
  }

  async rollbackByReference({ referenceId, referenceType = 'ride', reason = 'Cancelled by customer' }) {
    return this.request(
      '/rollback',
      {
        method: 'POST',
        strict: true,
        body: JSON.stringify({
          reference_id: referenceId,
          reference_type: referenceType,
          reason
        })
      },
      () => ({
        refunded: false,
        already_refunded: false,
        status: 'offline_fallback',
        reference_id: referenceId,
        reference_type: referenceType,
        refunded_amount: 0,
        wallet_balance: null,
        message: 'Backend payment-service unavailable'
      })
    );
  }
}

/**
 * 7. RatingApiService (:8007) - Reviews, Bayesian Reputation & Fraud Guard
 */
export class RatingApiService extends BaseApiClient {
  constructor() {
    super('rating-service:8007', '/api/ratings');
  }

  async submitReview({ reviewerId, targetId, targetType, referenceId, stars, comment, imageUrl }) {
    return this.request(
      '',
      {
        method: 'POST',
        body: JSON.stringify({
          reviewer_id: reviewerId,
          target_id: targetId,
          target_type: targetType,
          reference_id: referenceId,
          stars,
          comment,
          image_url: imageUrl
        })
      },
      () => {
        soaEventBus.publish('KAFKA_EVENT', {
          topic: 'rating.events',
          service: 'rating-service:8007',
          eventName: 'ReviewCreatedEvent',
          payload: { targetId, targetType, stars, comment }
        });
        return {
          id: `rev-${Date.now().toString().slice(-6)}`,
          reviewer_id: reviewerId,
          target_id: targetId,
          target_type: targetType,
          reference_id: referenceId,
          stars,
          comment,
          created_at: new Date().toISOString()
        };
      }
    );
  }

  async getTargetRatingSummary(targetType, targetId) {
    return this.request(
      `/summary/${encodeURIComponent(targetType)}/${encodeURIComponent(targetId)}`,
      { method: 'GET' },
      () => null
    );
  }
}

/**
 * 8. SystemMonitorService - Aggregates Health, Metrics & OOP Architecture Across All 9 Services
 */
export class SystemMonitorService extends BaseApiClient {
  constructor() {
    super('api-gateway:8080', '');
  }

  getMicroservicesCatalog() {
    return [
      {
        id: 'auth-service',
        name: '1. Auth Service',
        port: 8001,
        endpoint: '/api/auth/health',
        boundedContext: 'Identity, JWT & RBAC Security',
        dbSchema: 'auth_schema (PostgreSQL) + Redis Blacklist',
        oopHighlights: [
          'Abstract Base: AuthStrategy (authenticate, validate_credentials)',
          'Subclasses: PasswordAuthStrategy, OTPAuthStrategy, RefreshTokenStrategy',
          'Factory: AuthStrategyFactory + Encapsulated TokenManager'
        ]
      },
      {
        id: 'user-service',
        name: '2. User & Partner Service',
        port: 8002,
        endpoint: '/api/users/health',
        boundedContext: 'Customer, Driver KYC & Merchant Profiles',
        dbSchema: 'user_schema (PostgreSQL)',
        oopHighlights: [
          'Inheritance: BaseUserProfile -> CustomerProfile, DriverProfile, MerchantProfile',
          'Polymorphism: calculate_loyalty_benefits() & check_operational_eligibility()',
          'State Management: Driver KYC Verification & Online Toggle'
        ]
      },
      {
        id: 'ride-service',
        name: '3. Ride Hailing Service',
        port: 8003,
        endpoint: '/api/rides/health',
        boundedContext: 'Mobility, Dispatch, Fare & Trip Lifecycle',
        dbSchema: 'ride_schema (PostgreSQL) + WebSocket',
        oopHighlights: [
          'Vehicle Hierarchy: AbstractVehicle -> BikeVehicle, Car4Seat, Car7Seat, Luxury',
          'Strategy Pattern: NormalPricing, SurgePricing, RainyWeatherPricing',
          'Decorator Pattern: SurgePricingDecorator (Peak Hour & Real Weather)',
          'State Pattern: searching -> accepted -> in_progress -> completed (or cancelled)'
        ]
      },
      {
        id: 'food-service',
        name: '4. Food Delivery Service',
        port: 8004,
        endpoint: '/api/food/health',
        boundedContext: 'Restaurants, Menus, Cart & Order State Machine',
        dbSchema: 'food_schema (PostgreSQL) + Redis Cart',
        oopHighlights: [
          'Composite Pattern: MenuComponent -> MenuItemLeaf & ComboMealComposite',
          'State Pattern: pending -> confirmed -> preparing -> delivering -> completed (or cancelled)',
          'Strategy Pattern: AI Contextual Food Recommendation Engine'
        ]
      },
      {
        id: 'map-service',
        name: '5. Map & Geo-Spatial Service',
        port: 8005,
        endpoint: '/api/map/health',
        boundedContext: 'Routing, ETA, Haversine & Spatial Driver Index',
        dbSchema: 'Redis Geo-Spatial Index + map_schema',
        oopHighlights: [
          'Value Objects: GeoPoint, GeoBounds, RouteSegment (Immutable)',
          'Strategy Pattern: HaversineDistanceCalculator, UrbanTrafficETACalculator',
          'Spatial Index: NearestDriverFinder within configurable radius'
        ]
      },
      {
        id: 'payment-service',
        name: '6. Payment & E-Wallet Service',
        port: 8006,
        endpoint: '/api/payments/health',
        boundedContext: 'Digital Wallet, Ledger, Gateways & Refunds',
        dbSchema: 'payment_schema (PostgreSQL)',
        oopHighlights: [
          'Encapsulation: WalletEntity.__balance private attribute with atomic credit/debit',
          'Strategy + Factory: WalletPayment, VNPayPayment, MoMoPayment, CashPayment',
          'Idempotency & Saga Compensation: Automatic refund on order cancellation'
        ]
      },
      {
        id: 'rating-service',
        name: '7. Rating & Reputation Service',
        port: 8007,
        endpoint: '/api/ratings/health',
        boundedContext: 'Reviews, Bayesian Reputation & Fraud Guard',
        dbSchema: 'rating_schema (PostgreSQL)',
        oopHighlights: [
          'Inheritance: BaseRating -> DriverRating, RestaurantRating, CustomerRating',
          'Strategy Pattern: BayesianWeightedAverageStrategy for fair star ratings',
          'Anti-Spam Guard: Duplicate order review prevention'
        ]
      },
      {
        id: 'promo-service',
        name: '8. Promotion & Voucher Service',
        port: 8008,
        endpoint: '/api/promos/health',
        boundedContext: 'Campaigns, Vouchers & Rule Specifications',
        dbSchema: 'promo_schema (PostgreSQL) + Redis Quota',
        oopHighlights: [
          'Strategy Pattern: PercentageDiscount, FixedAmountDiscount, FreeDelivery',
          'Specification Pattern: MinOrderAmountSpec, TimeWindowSpec, UserTierSpec',
          'Composite Specification: AND / OR rule chaining'
        ]
      },
      {
        id: 'notification-service',
        name: '9. Notification & Event Hub',
        port: 8009,
        endpoint: '/api/notifications/health',
        boundedContext: 'Kafka Event Consumer & Multi-Channel Push',
        dbSchema: 'notification_schema + WebSocket Hub',
        oopHighlights: [
          'Observer Pattern: Kafka DomainEvent Subscriber across ride/food/payment topics',
          'Adapter Pattern: WebSocketNotificationChannel, EmailNotificationChannel, FCMNotificationChannel',
          'Template Method: Standardized localized Vietnamese notification formatting'
        ]
      }
    ];
  }
}

export class UserApiService extends BaseApiClient {
  constructor() {
    super('user-service:8002', '/api/users');
  }

  async getMyProfile() {
    return this.request('/me', { method: 'GET' }, () => null);
  }

  async updateMyProfile({ fullName, phone, avatarUrl }) {
    const body = {};
    if (fullName !== undefined) body.full_name = fullName;
    if (phone !== undefined) body.phone = phone;
    if (avatarUrl !== undefined) body.avatar_url = avatarUrl;
    return this.request(
      '/me',
      {
        method: 'PUT',
        body: JSON.stringify(body)
      },
      () => body
    );
  }

  async getMyDriverProfile() {
    return this.request('/drivers/me', { method: 'GET' }, () => null);
  }

  async registerDriver({ userId = null, vehicleType = 'motorbike', licensePlate, licenseImageUrl = null, strict = false }) {
    const rawType = String(vehicleType || 'motorbike').trim().toLowerCase();
    const normalizedVehicle =
      rawType === 'car' || rawType === 'car_4' || rawType === 'car4'
        ? 'car_4'
        : rawType === 'car_7' || rawType === 'car7'
          ? 'car_7'
          : rawType === 'luxury'
            ? 'luxury'
            : 'motorbike';
    return this.request(
      '/drivers/register',
      {
        method: 'POST',
        strict,
        body: JSON.stringify({
          user_id: userId,
          vehicle_type: normalizedVehicle,
          license_plate: licensePlate || '59-X3 888.99',
          license_image_url: licenseImageUrl || null
        })
      },
      strict
        ? null
        : () => ({
            user_id: userId,
            vehicle_type: normalizedVehicle,
            license_plate: licensePlate,
            license_image_url: licenseImageUrl,
            status: 'pending'
          })
    );
  }

  async listDrivers(status = null) {
    const query = status ? `?status=${encodeURIComponent(status)}&limit=200` : '?limit=200';
    const res = await this.request(`/drivers${query}`, { method: 'GET', strict: true });
    return Array.isArray(res?.items) ? res.items : [];
  }

  async approveDriver(driverId) {
    return this.request(`/drivers/${encodeURIComponent(driverId)}/approve`, {
      method: 'POST',
      strict: true
    });
  }

  async rejectDriver(driverId, reason = 'Hồ sơ không đạt yêu cầu kiểm duyệt.') {
    return this.request(`/drivers/${encodeURIComponent(driverId)}/reject`, {
      method: 'POST',
      strict: true,
      body: JSON.stringify({ reason })
    });
  }
}

export const apiRegistry = {
  auth: new AuthApiService(),
  user: new UserApiService(),
  map: new MapApiService(),
  ride: new RideApiService(),
  food: new FoodApiService(),
  promo: new PromoApiService(),
  payment: new PaymentApiService(),
  rating: new RatingApiService(),
  monitor: new SystemMonitorService()
};
