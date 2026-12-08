import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bike,
  CheckCircle2,
  Plus,
  Power,
  Radio,
  RefreshCw,
  Server,
  ShieldCheck,
  Store,
  TicketPercent,
  User,
  Wallet,
  XCircle
} from 'lucide-react';
import { apiRegistry, HCMC_GAZETTEER, soaEventBus } from '../services/ApiClient.js';

const formatVnd = (amount) => `${Math.round(Number(amount || 0)).toLocaleString('vi-VN')} đ`;

const VEHICLE_PRICING_BOUNDS = {
  motorbike: {
    label: '🛵 Xe máy (Bike)',
    market: 'GrabBike / beBike / Xanh SM Bike (12.000–15.000đ mở cửa • 4.000–5.500đ/km)',
    base_fare: [10000, 25000],
    per_km_rate: [3000, 8000],
    per_minute_rate: [0, 1000],
    min_fare: [10000, 30000],
    max_surge_multiplier: [1.0, 3.0],
    defaults: { base_fare: 12000, per_km_rate: 4500, per_minute_rate: 300, min_fare: 12000, max_surge_multiplier: 2.5 }
  },
  car_4: {
    label: '🚗 Ô tô 4 chỗ',
    market: 'GrabCar 4 / beCar / Xanh SM Car (25.000–35.000đ mở cửa • 10.000–15.000đ/km)',
    base_fare: [20000, 50000],
    per_km_rate: [8000, 20000],
    per_minute_rate: [0, 2000],
    min_fare: [20000, 60000],
    max_surge_multiplier: [1.0, 3.0],
    defaults: { base_fare: 25000, per_km_rate: 11000, per_minute_rate: 500, min_fare: 25000, max_surge_multiplier: 2.5 }
  },
  car_7: {
    label: '🚙 Ô tô 7 chỗ',
    market: 'GrabCar 7 / Xanh SM 7 chỗ (35.000–50.000đ mở cửa • 14.000–18.000đ/km)',
    base_fare: [25000, 65000],
    per_km_rate: [11000, 25000],
    per_minute_rate: [0, 2500],
    min_fare: [25000, 75000],
    max_surge_multiplier: [1.0, 3.0],
    defaults: { base_fare: 30000, per_km_rate: 14000, per_minute_rate: 600, min_fare: 30000, max_surge_multiplier: 2.5 }
  },
  luxury: {
    label: '🚘 Luxury VIP',
    market: 'GrabCar Plus / Xanh SM Luxury (50.000–75.000đ mở cửa • 18.000–25.000đ/km)',
    base_fare: [45000, 120000],
    per_km_rate: [16000, 40000],
    per_minute_rate: [0, 5000],
    min_fare: [50000, 150000],
    max_surge_multiplier: [1.0, 3.0],
    defaults: { base_fare: 65000, per_km_rate: 21000, per_minute_rate: 1800, min_fare: 65000, max_surge_multiplier: 2.5 }
  }
};

const DEFAULT_VEHICLE_PRICING_LIST = Object.entries(VEHICLE_PRICING_BOUNDS).map(([vehicle_type, spec]) => ({
  vehicle_type,
  ...spec.defaults,
  market_reference: spec.market
}));

const FOOD_DELIVERY_BOUNDS = {
  base_delivery_fee: [10000, 30000, 'Phí ship cơ bản (km đầu)'],
  base_distance_km: [0, 5, 'Số km đầu bao gồm'],
  per_km_rate: [3000, 10000, 'Phí mỗi km tiếp theo'],
  min_delivery_fee: [10000, 25000, 'Phí ship tối thiểu'],
  max_delivery_fee: [30000, 120000, 'Trần phí ship tối đa'],
  small_order_threshold: [0, 150000, 'Ngưỡng đơn nhỏ'],
  small_order_fee: [0, 10000, 'Phụ phí đơn nhỏ'],
  peak_weather_surcharge: [0, 15000, 'Phụ phí cao điểm / mưa']
};

const DEFAULT_FOOD_DELIVERY_PRICING = {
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
  market_reference: 'GrabFood / ShopeeFood / beFood VN (12.000–15.000đ cho 2km đầu • 4.000–5.000đ/km • Đơn nhỏ <50k ~3.000đ)'
};

const validateVehiclePricingForm = (cfg) => {
  const spec = VEHICLE_PRICING_BOUNDS[cfg?.vehicle_type];
  if (!spec) return 'Loại xe không hợp lệ.';
  const labels = {
    base_fare: 'Giá mở cửa',
    per_km_rate: 'Giá mỗi km',
    per_minute_rate: 'Giá mỗi phút',
    min_fare: 'Giá cước tối thiểu',
    max_surge_multiplier: 'Trần hệ số cao điểm'
  };
  for (const field of ['base_fare', 'per_km_rate', 'per_minute_rate', 'min_fare', 'max_surge_multiplier']) {
    const raw = cfg[field];
    const unit = field === 'max_surge_multiplier' ? 'x' : ' đ';
    if (raw === '' || raw === null || raw === undefined || !Number.isFinite(Number(raw))) {
      return `Vui lòng nhập số hợp lệ cho ${labels[field]} (${spec.label}).`;
    }
    const val = Number(raw);
    const [low, high] = spec[field];
    if (val < low || val > high) {
      return `${labels[field]} (${spec.label}) phải từ ${low.toLocaleString('vi-VN')}${unit} đến ${high.toLocaleString('vi-VN')}${unit}.`;
    }
  }
  if (Number(cfg.min_fare) < Number(cfg.base_fare)) {
    return `Giá cước tối thiểu (${spec.label}) không được thấp hơn Giá mở cửa (${Number(cfg.base_fare).toLocaleString('vi-VN')} đ).`;
  }
  return '';
};

const validateFoodDeliveryForm = (cfg) => {
  if (!cfg) return 'Thiếu cấu hình phí giao hàng.';
  for (const [field, [low, high, label]] of Object.entries(FOOD_DELIVERY_BOUNDS)) {
    const raw = cfg[field];
    if (raw === '' || raw === null || raw === undefined || !Number.isFinite(Number(raw))) {
      return `Vui lòng nhập số hợp lệ cho ${label}.`;
    }
    const val = Number(raw);
    if (val < low || val > high) {
      const unit = field === 'base_distance_km' ? ' km' : ' đ';
      return `${label} phải nằm trong khoảng ${low.toLocaleString('vi-VN')}${unit} – ${high.toLocaleString('vi-VN')}${unit}.`;
    }
  }
  const minFee = Number(cfg.min_delivery_fee);
  const baseFee = Number(cfg.base_delivery_fee);
  const maxFee = Number(cfg.max_delivery_fee);
  if (minFee > maxFee) return 'Phí ship tối thiểu không được vượt quá Trần phí ship tối đa.';
  if (baseFee < minFee || baseFee > maxFee) {
    return 'Phí ship cơ bản phải nằm giữa Phí ship tối thiểu và Trần phí ship tối đa.';
  }
  return '';
};

const ROLE_LABELS = {
  customer: 'Khách hàng',
  driver: 'Tài xế',
  restaurant: 'Chủ quán',
  admin: 'Quản trị viên'
};

export default function AdminControlCenter({
  microservicesCatalog = [],
  eventLogs = [],
  onVouchersChanged,
  onRestaurantsChanged
}) {
  const [subTab, setSubTab] = useState('OVERVIEW'); // 'OVERVIEW' | 'PRICING' | 'PROMOS' | 'ACCOUNTS' | 'SYSTEM'
  const [pricingConfigs, setPricingConfigs] = useState(DEFAULT_VEHICLE_PRICING_LIST);
  const [foodDeliveryPricing, setFoodDeliveryPricing] = useState(DEFAULT_FOOD_DELIVERY_PRICING);
  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingMsg, setPricingMsg] = useState({ type: '', text: '' });
  const [savingVehicleType, setSavingVehicleType] = useState('');
  const [savingFoodPricing, setSavingFoodPricing] = useState(false);

  // --- Analytics State ---
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState('');
  const [rideStats, setRideStats] = useState(null);
  const [foodStats, setFoodStats] = useState(null);

  // --- Vouchers State ---
  const [adminVouchers, setAdminVouchers] = useState([]);
  const [vouchersLoading, setVouchersLoading] = useState(false);
  const [voucherMsg, setVoucherMsg] = useState({ type: '', text: '' });
  const [voucherSubmitting, setVoucherSubmitting] = useState(false);
  const [togglingCode, setTogglingCode] = useState('');
  const [voucherForm, setVoucherForm] = useState({
    code: '',
    title: '',
    discountType: 'percentage',
    discountValue: '20',
    minOrderValue: '20000',
    maxDiscount: '30000',
    usageLimit: '500',
    expiryDays: '30'
  });

  // --- Accounts & Partners State ---
  const [users, setUsers] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountMsg, setAccountMsg] = useState({ type: '', text: '' });
  const [accountSubmitting, setAccountSubmitting] = useState(false);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [userSearch, setUserSearch] = useState('');
  const [accountForm, setAccountForm] = useState({
    role: 'customer',
    fullName: '',
    email: '',
    phone: '',
    password: 'Password123!',
    vehicleType: 'motorbike',
    licensePlate: '59-X3 888.99',
    createRestaurantNow: true,
    restaurantName: '',
    restaurantAddress: 'Quận 1, TP. Hồ Chí Minh',
    restaurantCategory: 'Món Việt',
    restaurantAreaId: HCMC_GAZETTEER[0]?.id || 'ben-thanh'
  });

  const loadAnalytics = useCallback(async () => {
    setStatsLoading(true);
    setStatsError('');
    try {
      const [rideRes, foodRes] = await Promise.all([
        apiRegistry.ride.getAdminStats(),
        apiRegistry.food.getAdminStats()
      ]);
      setRideStats(rideRes);
      setFoodStats(foodRes);
    } catch (err) {
      setStatsError(err?.message || 'Không tải được dữ liệu thống kê từ backend.');
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const loadAdminVouchers = useCallback(async () => {
    setVouchersLoading(true);
    try {
      const list = await apiRegistry.promo.listAllVouchersAdmin();
      setAdminVouchers(list);
    } catch (err) {
      setVoucherMsg({
        type: 'error',
        text: err?.message || 'Không tải được danh sách mã giảm giá.'
      });
    } finally {
      setVouchersLoading(false);
    }
  }, []);

  const loadAccountsAndDrivers = useCallback(async () => {
    setAccountsLoading(true);
    try {
      const [userList, driverList] = await Promise.all([
        apiRegistry.auth.listUsers(),
        apiRegistry.user.listDrivers()
      ]);
      setUsers(userList);
      setDrivers(driverList);
    } catch (err) {
      setAccountMsg({
        type: 'error',
        text: err?.message || 'Không tải được danh sách tài khoản.'
      });
    } finally {
      setAccountsLoading(false);
    }
  }, []);

  const loadPricingConfigs = useCallback(async () => {
    setPricingLoading(true);
    setPricingMsg({ type: '', text: '' });
    try {
      const [rideRes, foodRes] = await Promise.all([
        apiRegistry.ride.getPricingConfigs(),
        apiRegistry.food.getDeliveryPricing()
      ]);
      const rideList = Array.isArray(rideRes)
        ? rideRes
        : Array.isArray(rideRes?.items)
        ? rideRes.items
        : [];
      setPricingConfigs(
        rideList.length > 0
          ? rideList.map((item) => ({
              ...VEHICLE_PRICING_BOUNDS[item.vehicle_type]?.defaults,
              ...item
            }))
          : DEFAULT_VEHICLE_PRICING_LIST
      );
      if (foodRes && typeof foodRes === 'object' && foodRes.base_delivery_fee != null) {
        setFoodDeliveryPricing({ ...DEFAULT_FOOD_DELIVERY_PRICING, ...foodRes });
      }
    } catch (err) {
      setPricingMsg({
        type: 'error',
        text: err?.message || 'Không tải được cấu hình giá từ backend, đang hiển thị mức chuẩn thị trường VN.'
      });
    } finally {
      setPricingLoading(false);
    }
  }, []);

  useEffect(() => {
    if (subTab === 'OVERVIEW') loadAnalytics();
    if (subTab === 'PRICING') loadPricingConfigs();
    if (subTab === 'PROMOS') loadAdminVouchers();
    if (subTab === 'ACCOUNTS') loadAccountsAndDrivers();
    if (subTab === 'SYSTEM') loadPricingConfigs();
  }, [subTab, loadAnalytics, loadAdminVouchers, loadAccountsAndDrivers, loadPricingConfigs]);

  // --- Combined Analytics Calculations ---
  const combinedStats = useMemo(() => {
    const rToday = rideStats?.today || {};
    const fToday = foodStats?.today || {};
    const rWeek = rideStats?.week || {};
    const fWeek = foodStats?.week || {};

    const rideSeries = Array.isArray(rideStats?.daily_series) ? rideStats.daily_series : [];
    const foodSeries = Array.isArray(foodStats?.daily_series) ? foodStats.daily_series : [];
    const foodByDate = new Map(foodSeries.map((d) => [d.date, d]));
    const allDates = rideSeries.length > 0 ? rideSeries : foodSeries;

    const mergedSeries = allDates.map((d) => {
      const rDay = rideSeries.find((x) => x.date === d.date) || {};
      const fDay = foodByDate.get(d.date) || {};
      return {
        date: d.date,
        label: d.label || d.date,
        rideCount: Number(rDay.total_count || 0),
        rideCompleted: Number(rDay.completed_count || 0),
        foodCount: Number(fDay.total_count || 0),
        foodCompleted: Number(fDay.completed_count || 0),
        totalCount: Number(rDay.total_count || 0) + Number(fDay.total_count || 0)
      };
    });

    const maxOrders = Math.max(1, ...mergedSeries.map((d) => d.totalCount));

    return {
      todayOrders: Number(rToday.total_count || 0) + Number(fToday.total_count || 0),
      todayRideOrders: Number(rToday.total_count || 0),
      todayFoodOrders: Number(fToday.total_count || 0),
      todayCompleted: Number(rToday.completed_count || 0) + Number(fToday.completed_count || 0),
      todayCancelled: Number(rToday.cancelled_count || 0) + Number(fToday.cancelled_count || 0),
      weekOrders: Number(rWeek.total_count || 0) + Number(fWeek.total_count || 0),
      weekCompleted: Number(rWeek.completed_count || 0) + Number(fWeek.completed_count || 0),
      weekCancelled: Number(rWeek.cancelled_count || 0) + Number(fWeek.cancelled_count || 0),
      weekRideOrders: Number(rWeek.total_count || 0),
      weekFoodOrders: Number(fWeek.total_count || 0),
      series: mergedSeries,
      maxOrders
    };
  }, [rideStats, foodStats]);

  // --- Voucher Handlers ---
  const handleCreateVoucher = async (e) => {
    e.preventDefault();
    setVoucherMsg({ type: '', text: '' });

    const code = voucherForm.code.trim().toUpperCase().replace(/\s+/g, '');
    const title = voucherForm.title.trim();
    const val = Number(voucherForm.discountValue);

    if (code.length < 2) {
      setVoucherMsg({ type: 'error', text: 'Mã giảm giá phải có ít nhất 2 ký tự.' });
      return;
    }
    if (title.length < 2) {
      setVoucherMsg({ type: 'error', text: 'Vui lòng nhập mô tả ngắn cho mã.' });
      return;
    }
    if (!Number.isFinite(val) || val <= 0) {
      setVoucherMsg({ type: 'error', text: 'Giá trị giảm phải lớn hơn 0.' });
      return;
    }
    if (voucherForm.discountType === 'percentage' && val > 100) {
      setVoucherMsg({ type: 'error', text: 'Giảm theo phần trăm tối đa là 100%.' });
      return;
    }

    const days = Math.max(1, Number(voucherForm.expiryDays || 30));
    const expiresAt = new Date(Date.now() + days * 86400000).toISOString();

    setVoucherSubmitting(true);
    try {
      await apiRegistry.promo.createVoucher({
        code,
        title,
        discountType: voucherForm.discountType,
        discountValue: val,
        minOrderValue: Number(voucherForm.minOrderValue || 0),
        maxDiscount:
          voucherForm.discountType === 'percentage'
            ? Number(voucherForm.maxDiscount || 30000)
            : val,
        usageLimit: Math.max(1, Number(voucherForm.usageLimit || 500)),
        expiresAt
      });
      setVoucherMsg({ type: 'success', text: `Đã tạo mã ${code} và lưu vào hệ thống.` });
      setVoucherForm((prev) => ({ ...prev, code: '', title: '' }));
      await loadAdminVouchers();
      onVouchersChanged?.();
    } catch (err) {
      setVoucherMsg({ type: 'error', text: err?.message || 'Không thể tạo mã giảm giá.' });
    } finally {
      setVoucherSubmitting(false);
    }
  };

  const handleToggleVoucher = async (voucher) => {
    setVoucherMsg({ type: '', text: '' });
    setTogglingCode(voucher.code);
    try {
      await apiRegistry.promo.updateVoucher(voucher.code, {
        is_active: !voucher.is_active
      });
      setVoucherMsg({
        type: 'success',
        text: `Đã ${!voucher.is_active ? 'kích hoạt' : 'tắt'} mã ${voucher.code}.`
      });
      await loadAdminVouchers();
      onVouchersChanged?.();
    } catch (err) {
      setVoucherMsg({ type: 'error', text: err?.message || 'Không cập nhật được trạng thái mã.' });
    } finally {
      setTogglingCode('');
    }
  };

  // --- Account & Partner Handlers ---
  const handleCreateAccount = async (e) => {
    e.preventDefault();
    setAccountMsg({ type: '', text: '' });

    if (accountForm.fullName.trim().length < 2) {
      setAccountMsg({ type: 'error', text: 'Họ tên / Tên hiển thị tối thiểu 2 ký tự.' });
      return;
    }
    if (!accountForm.email.includes('@')) {
      setAccountMsg({ type: 'error', text: 'Email không hợp lệ.' });
      return;
    }
    if (accountForm.password.length < 6) {
      setAccountMsg({ type: 'error', text: 'Mật khẩu phải từ 6 ký tự trở lên.' });
      return;
    }
    if (accountForm.role === 'driver' && accountForm.licensePlate.trim().length < 3) {
      setAccountMsg({ type: 'error', text: 'Vui lòng nhập biển số xe cho tài xế.' });
      return;
    }
    if (
      accountForm.role === 'restaurant' &&
      accountForm.createRestaurantNow &&
      accountForm.restaurantName.trim().length < 2
    ) {
      setAccountMsg({ type: 'error', text: 'Vui lòng nhập tên quán ăn muốn tạo.' });
      return;
    }

    setAccountSubmitting(true);
    let createdUser = null;
    try {
      createdUser = await apiRegistry.auth.adminCreateUser({
        email: accountForm.email,
        phone: accountForm.phone || null,
        fullName: accountForm.fullName,
        password: accountForm.password,
        role: accountForm.role
      });

      if (accountForm.role === 'driver') {
        const driverProfile = await apiRegistry.user.registerDriver({
          userId: createdUser.id,
          vehicleType: accountForm.vehicleType,
          licensePlate: accountForm.licensePlate,
          strict: true
        });
        if (driverProfile?.id && driverProfile.status === 'pending') {
          await apiRegistry.user.approveDriver(driverProfile.id);
        }
      } else if (accountForm.role === 'restaurant' && accountForm.createRestaurantNow) {
        const area =
          HCMC_GAZETTEER.find((l) => l.id === accountForm.restaurantAreaId) || HCMC_GAZETTEER[0];
        await apiRegistry.food.createRestaurant({
          name: accountForm.restaurantName,
          address: accountForm.restaurantAddress || area?.address || 'Quận 1, TP.HCM',
          latitude: area?.lat ?? 10.7726,
          longitude: area?.lng ?? 106.698,
          category: accountForm.restaurantCategory || 'Món Việt',
          ownerId: createdUser.id
        });
        onRestaurantsChanged?.();
      }

      setAccountMsg({
        type: 'success',
        text: `Đã tạo tài khoản ${ROLE_LABELS[accountForm.role] || accountForm.role}: ${createdUser.email}`
      });
      setAccountForm((prev) => ({
        ...prev,
        fullName: '',
        email: '',
        phone: '',
        restaurantName: ''
      }));
      await loadAccountsAndDrivers();
    } catch (err) {
      const partialNote = createdUser
        ? ` (Tài khoản ${createdUser.email} đã được tạo nhưng bước hồ sơ đối tác lỗi: `
        : '';
      setAccountMsg({
        type: 'error',
        text: `${partialNote}${err?.message || 'Không tạo được tài khoản.'}${createdUser ? ')' : ''}`
      });
      if (createdUser) await loadAccountsAndDrivers();
    } finally {
      setAccountSubmitting(false);
    }
  };

  const handleToggleUserActive = async (user) => {
    setAccountMsg({ type: '', text: '' });
    try {
      await apiRegistry.auth.toggleUserStatus(user.id, { isActive: !user.is_active });
      setAccountMsg({
        type: 'success',
        text: `Đã ${!user.is_active ? 'mở khóa' : 'khóa'} tài khoản ${user.email}.`
      });
      await loadAccountsAndDrivers();
    } catch (err) {
      setAccountMsg({ type: 'error', text: err?.message || 'Không đổi được trạng thái tài khoản.' });
    }
  };

  const handleDriverDecision = async (driver, approve) => {
    setAccountMsg({ type: '', text: '' });
    try {
      if (approve) {
        await apiRegistry.user.approveDriver(driver.id);
      } else {
        await apiRegistry.user.rejectDriver(driver.id);
      }
      setAccountMsg({
        type: 'success',
        text: `Đã ${approve ? 'duyệt' : 'từ chối'} hồ sơ tài xế ${driver.license_plate}.`
      });
      await loadAccountsAndDrivers();
    } catch (err) {
      setAccountMsg({ type: 'error', text: err?.message || 'Không xử lý được hồ sơ tài xế.' });
    }
  };

  const driverByUserId = useMemo(
    () => new Map(drivers.map((d) => [d.user_id, d])),
    [drivers]
  );

  const pendingDrivers = useMemo(
    () => drivers.filter((d) => d.status === 'pending'),
    [drivers]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        String(u.full_name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.phone || '').toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, userSearch]);

  return (
    <div>
      {/* Admin Sub-Navigation */}
      <div
        className="card"
        style={{
          marginBottom: '16px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px'
        }}
      >
        <div>
          <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <span>Trung tâm Quản trị RideEat</span>
          </div>
          <div className="price-sub">
            Quản lý đơn hàng ngày/tuần, mã giảm giá, tài khoản khách hàng &amp; đối tác theo thời gian thực
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {[
            { id: 'OVERVIEW', label: 'Đơn hàng (Ngày / Tuần)', icon: Activity },
            { id: 'PRICING', label: 'Giá cước & Phí ship', icon: Wallet },
            { id: 'PROMOS', label: 'Mã giảm giá', icon: TicketPercent },
            { id: 'ACCOUNTS', label: 'Tài khoản & Đối tác', icon: User },
            { id: 'SYSTEM', label: 'Hệ thống SOA', icon: Server }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                className={`chip-toggle ${subTab === tab.id ? 'active' : ''}`}
                onClick={() => setSubTab(tab.id)}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. OVERVIEW: DAILY & WEEKLY REVENUE + ORDERS */}
      {subTab === 'OVERVIEW' && (
        <div>
          {statsError && (
            <div
              className="card"
              style={{
                marginBottom: '16px',
                borderColor: '#fca5a5',
                background: '#fef2f2',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#b91c1c' }}>
                <AlertTriangle className="w-4 h-4" />
                <span>{statsError}</span>
              </div>
              <button type="button" className="btn-secondary" onClick={loadAnalytics}>
                Thử lại
              </button>
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '14px',
              marginBottom: '16px'
            }}
          >
            <div className="card">
              <div className="price-sub">Đơn hàng hôm nay</div>
              <div className="price-main" style={{ fontSize: '1.45rem', margin: '6px 0' }}>
                {statsLoading ? '...' : `${combinedStats.todayOrders} đơn`}
              </div>
              <div className="price-sub">
                Cuốc xe: {combinedStats.todayRideOrders} • Đồ ăn: {combinedStats.todayFoodOrders}
              </div>
            </div>

            <div className="card">
              <div className="price-sub">Trạng thái hôm nay</div>
              <div className="price-main" style={{ fontSize: '1.45rem', margin: '6px 0' }}>
                {statsLoading ? '...' : `${combinedStats.todayCompleted} hoàn thành`}
              </div>
              <div className="price-sub">Đã hủy: {combinedStats.todayCancelled}</div>
            </div>

            <div className="card">
              <div className="price-sub">Tổng đơn trong tuần (7 ngày)</div>
              <div className="price-main" style={{ fontSize: '1.45rem', margin: '6px 0' }}>
                {statsLoading ? '...' : `${combinedStats.weekOrders} đơn`}
              </div>
              <div className="price-sub">
                Cuốc xe: {combinedStats.weekRideOrders} • Đồ ăn: {combinedStats.weekFoodOrders}
              </div>
            </div>

            <div className="card">
              <div className="price-sub">Hoàn thành trong tuần</div>
              <div className="price-main" style={{ fontSize: '1.45rem', margin: '6px 0' }}>
                {statsLoading ? '...' : `${combinedStats.weekCompleted} hoàn thành`}
              </div>
              <div className="price-sub">Đã hủy: {combinedStats.weekCancelled}</div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Activity className="w-4 h-4 text-emerald-600" />
                <span>Biến động đơn hàng 7 ngày qua (GMT+7)</span>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={loadAnalytics}
                disabled={statsLoading}
              >
                {statsLoading ? 'Đang tải...' : 'Làm mới'}
              </button>
            </div>

            {combinedStats.series.length === 0 ? (
              <div className="price-sub" style={{ padding: '16px 0' }}>
                Chưa có dữ liệu đơn hàng trong 7 ngày gần nhất.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '8px' }}>
                {combinedStats.series.map((day) => {
                  const pct = Math.max(
                    day.totalCount > 0 ? 6 : 0,
                    Math.round((day.totalCount / combinedStats.maxOrders) * 100)
                  );
                  return (
                    <div
                      key={day.date}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '64px 1fr 130px 100px',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-subtle)'
                      }}
                    >
                      <strong style={{ fontSize: '0.86rem' }}>{day.label}</strong>
                      <div
                        style={{
                          height: '12px',
                          background: '#e2e8f0',
                          borderRadius: '99px',
                          overflow: 'hidden'
                        }}
                      >
                        <div
                          style={{
                            width: `${pct}%`,
                            height: '100%',
                            background: 'linear-gradient(90deg, #00b14f, #10b981)',
                            borderRadius: '99px',
                            transition: 'width 0.3s ease'
                          }}
                        />
                      </div>
                      <span className="price-sub">
                        Xe: {day.rideCount} • Ăn: {day.foodCount}
                      </span>
                      <strong style={{ textAlign: 'right', color: 'var(--primary)' }}>
                        {day.totalCount} đơn
                      </strong>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. PROMOS: CREATE + ENABLE/DISABLE VOUCHERS */}
      {subTab === 'PROMOS' && (
        <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Plus className="w-4 h-4 text-emerald-600" />
                <span>Thêm mã giảm giá mới</span>
              </div>
              <span className="oop-tag">promo-service DB</span>
            </div>

            {voucherMsg.text && (
              <div
                role="status"
                style={{
                  marginBottom: '12px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  fontSize: '0.85rem',
                  background: voucherMsg.type === 'error' ? '#fef2f2' : '#ecfdf5',
                  color: voucherMsg.type === 'error' ? '#b91c1c' : '#047857',
                  border: `1px solid ${voucherMsg.type === 'error' ? '#fca5a5' : '#86efac'}`
                }}
              >
                {voucherMsg.text}
              </div>
            )}

            <form onSubmit={handleCreateVoucher}>
              <div className="form-group">
                <label className="form-label" htmlFor="admin-voucher-code">
                  Mã giảm giá (Code)
                </label>
                <input
                  id="admin-voucher-code"
                  className="form-input"
                  placeholder="VD: TET2026"
                  value={voucherForm.code}
                  onChange={(e) =>
                    setVoucherForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                  }
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="admin-voucher-title">
                  Mô tả hiển thị
                </label>
                <input
                  id="admin-voucher-title"
                  className="form-input"
                  placeholder="VD: Giảm 25% tối đa 35.000đ cho mọi đơn"
                  value={voucherForm.title}
                  onChange={(e) => setVoucherForm((p) => ({ ...p, title: e.target.value }))}
                  required
                />
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="admin-voucher-type">
                    Loại giảm
                  </label>
                  <select
                    id="admin-voucher-type"
                    className="form-select"
                    value={voucherForm.discountType}
                    onChange={(e) =>
                      setVoucherForm((p) => ({ ...p, discountType: e.target.value }))
                    }
                  >
                    <option value="percentage">Phần trăm (%)</option>
                    <option value="fixed">Số tiền cố định (đ)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="admin-voucher-value">
                    {voucherForm.discountType === 'percentage' ? 'Mức giảm (%)' : 'Số tiền giảm (đ)'}
                  </label>
                  <input
                    id="admin-voucher-value"
                    type="number"
                    min="1"
                    max={voucherForm.discountType === 'percentage' ? 100 : undefined}
                    className="form-input"
                    value={voucherForm.discountValue}
                    onChange={(e) =>
                      setVoucherForm((p) => ({ ...p, discountValue: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="admin-voucher-min">
                    Đơn tối thiểu (đ)
                  </label>
                  <input
                    id="admin-voucher-min"
                    type="number"
                    min="0"
                    className="form-input"
                    value={voucherForm.minOrderValue}
                    onChange={(e) =>
                      setVoucherForm((p) => ({ ...p, minOrderValue: e.target.value }))
                    }
                  />
                </div>

                {voucherForm.discountType === 'percentage' ? (
                  <div className="form-group">
                    <label className="form-label" htmlFor="admin-voucher-max">
                      Giảm tối đa (đ)
                    </label>
                    <input
                      id="admin-voucher-max"
                      type="number"
                      min="0"
                      className="form-input"
                      value={voucherForm.maxDiscount}
                      onChange={(e) =>
                        setVoucherForm((p) => ({ ...p, maxDiscount: e.target.value }))
                      }
                    />
                  </div>
                ) : (
                  <div className="form-group">
                    <label className="form-label" htmlFor="admin-voucher-limit">
                      Số lượt dùng tối đa
                    </label>
                    <input
                      id="admin-voucher-limit"
                      type="number"
                      min="1"
                      className="form-input"
                      value={voucherForm.usageLimit}
                      onChange={(e) =>
                        setVoucherForm((p) => ({ ...p, usageLimit: e.target.value }))
                      }
                    />
                  </div>
                )}
              </div>

              <div className="grid-2">
                {voucherForm.discountType === 'percentage' && (
                  <div className="form-group">
                    <label className="form-label" htmlFor="admin-voucher-limit-pct">
                      Số lượt dùng tối đa
                    </label>
                    <input
                      id="admin-voucher-limit-pct"
                      type="number"
                      min="1"
                      className="form-input"
                      value={voucherForm.usageLimit}
                      onChange={(e) =>
                        setVoucherForm((p) => ({ ...p, usageLimit: e.target.value }))
                      }
                    />
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label" htmlFor="admin-voucher-days">
                    Hiệu lực (ngày)
                  </label>
                  <input
                    id="admin-voucher-days"
                    type="number"
                    min="1"
                    className="form-input"
                    value={voucherForm.expiryDays}
                    onChange={(e) =>
                      setVoucherForm((p) => ({ ...p, expiryDays: e.target.value }))
                    }
                  />
                </div>
              </div>

              <button type="submit" className="btn-primary" disabled={voucherSubmitting}>
                <Plus className="w-4 h-4" />
                <span>{voucherSubmitting ? 'Đang lưu...' : 'Tạo mã giảm giá ngay'}</span>
              </button>
            </form>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <TicketPercent className="w-4 h-4 text-emerald-600" />
                <span>Danh sách mã giảm giá ({adminVouchers.length})</span>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={loadAdminVouchers}
                disabled={vouchersLoading}
              >
                {vouchersLoading ? 'Đang tải...' : 'Làm mới'}
              </button>
            </div>

            {adminVouchers.length === 0 && !vouchersLoading ? (
              <div className="price-sub">Chưa có mã giảm giá nào trong hệ thống.</div>
            ) : (
              <div className="vehicle-list">
                {adminVouchers.map((v) => (
                  <div
                    key={v.code}
                    className="vehicle-item"
                    style={{
                      flexDirection: 'column',
                      alignItems: 'stretch',
                      gap: '6px',
                      cursor: 'default',
                      opacity: v.is_active ? 1 : 0.7
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                        flexWrap: 'wrap'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className="badge-soa" style={{ fontWeight: 700 }}>
                          {v.code}
                        </span>
                        <span
                          className="oop-tag"
                          style={{
                            background: v.is_active ? '#dcfce7' : '#fee2e2',
                            color: v.is_active ? '#166534' : '#991b1b'
                          }}
                        >
                          {v.is_active ? 'Đang bật' : 'Đã tắt'}
                        </span>
                      </div>

                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                        disabled={togglingCode === v.code}
                        onClick={() => handleToggleVoucher(v)}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>
                          {togglingCode === v.code
                            ? 'Đang xử lý...'
                            : v.is_active
                              ? 'Tắt mã'
                              : 'Bật lại'}
                        </span>
                      </button>
                    </div>

                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{v.title}</div>
                    <div className="price-sub">
                      {v.discount_type === 'percentage'
                        ? `Giảm ${v.discount_value}% (tối đa ${formatVnd(v.max_discount || 0)})`
                        : `Giảm thẳng ${formatVnd(v.discount_value)}`}{' '}
                      • Đơn tối thiểu {formatVnd(v.min_order_value)} • Đã dùng {v.used_count}/
                      {v.usage_limit}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. ACCOUNTS: CREATE CUSTOMER / DRIVER / RESTAURANT & MANAGE USERS */}
      {subTab === 'ACCOUNTS' && (
        <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Plus className="w-4 h-4 text-emerald-600" />
                <span>Thêm tài khoản mới</span>
              </div>
              <span className="oop-tag">auth + user + food</span>
            </div>

            {accountMsg.text && (
              <div
                role="status"
                style={{
                  marginBottom: '12px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  fontSize: '0.85rem',
                  background: accountMsg.type === 'error' ? '#fef2f2' : '#ecfdf5',
                  color: accountMsg.type === 'error' ? '#b91c1c' : '#047857',
                  border: `1px solid ${accountMsg.type === 'error' ? '#fca5a5' : '#86efac'}`
                }}
              >
                {accountMsg.text}
              </div>
            )}

            <form onSubmit={handleCreateAccount}>
              <div className="form-group">
                <label className="form-label">Loại tài khoản</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {[
                    { id: 'customer', label: 'Khách hàng', icon: User },
                    { id: 'driver', label: 'Tài xế', icon: Bike },
                    { id: 'restaurant', label: 'Quán ăn', icon: Store },
                    { id: 'admin', label: 'Admin', icon: ShieldCheck }
                  ].map((r) => {
                    const Icon = r.icon;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        className={`chip-toggle ${accountForm.role === r.id ? 'active' : ''}`}
                        onClick={() => setAccountForm((p) => ({ ...p, role: r.id }))}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{r.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="admin-acc-name">
                  Họ tên / Tên tài khoản
                </label>
                <input
                  id="admin-acc-name"
                  className="form-input"
                  placeholder={
                    accountForm.role === 'restaurant'
                      ? 'VD: Bún Đậu Mắm Tôm Cô Ba'
                      : 'VD: Nguyễn Văn An'
                  }
                  value={accountForm.fullName}
                  onChange={(e) => setAccountForm((p) => ({ ...p, fullName: e.target.value }))}
                  required
                />
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="admin-acc-email">
                    Email đăng nhập
                  </label>
                  <input
                    id="admin-acc-email"
                    type="email"
                    className="form-input"
                    placeholder="user@rideeat.vn"
                    value={accountForm.email}
                    onChange={(e) => setAccountForm((p) => ({ ...p, email: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="admin-acc-phone">
                    Số điện thoại
                  </label>
                  <input
                    id="admin-acc-phone"
                    className="form-input"
                    placeholder="0901234567"
                    value={accountForm.phone}
                    onChange={(e) => setAccountForm((p) => ({ ...p, phone: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="admin-acc-pass">
                  Mật khẩu khởi tạo
                </label>
                <input
                  id="admin-acc-pass"
                  type="text"
                  className="form-input"
                  value={accountForm.password}
                  onChange={(e) => setAccountForm((p) => ({ ...p, password: e.target.value }))}
                  required
                />
              </div>

              {accountForm.role === 'driver' && (
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-color)',
                    marginBottom: '12px'
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.86rem', marginBottom: '8px' }}>
                    Thông tin xe (tự động duyệt hoạt động)
                  </div>
                  <div className="grid-2">
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" htmlFor="admin-drv-vehicle">
                        Loại phương tiện
                      </label>
                      <select
                        id="admin-drv-vehicle"
                        className="form-select"
                        value={accountForm.vehicleType}
                        onChange={(e) =>
                          setAccountForm((p) => ({ ...p, vehicleType: e.target.value }))
                        }
                      >
                        <option value="motorbike">Xe máy (Chở khách &amp; Giao đồ ăn)</option>
                        <option value="car_4">Ô tô 4 chỗ</option>
                        <option value="car_7">Ô tô 7 chỗ</option>
                        <option value="luxury">Luxury</option>
                      </select>
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" htmlFor="admin-drv-plate">
                        Biển số xe
                      </label>
                      <input
                        id="admin-drv-plate"
                        className="form-input"
                        value={accountForm.licensePlate}
                        onChange={(e) =>
                          setAccountForm((p) => ({ ...p, licensePlate: e.target.value }))
                        }
                        required
                      />
                    </div>
                  </div>
                </div>
              )}

              {accountForm.role === 'restaurant' && (
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-color)',
                    marginBottom: '12px'
                  }}
                >
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontWeight: 700,
                      fontSize: '0.86rem',
                      cursor: 'pointer',
                      marginBottom: accountForm.createRestaurantNow ? '10px' : 0
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={accountForm.createRestaurantNow}
                      onChange={(e) =>
                        setAccountForm((p) => ({ ...p, createRestaurantNow: e.target.checked }))
                      }
                    />
                    <span>Khởi tạo luôn gian hàng quán ăn trên hệ thống</span>
                  </label>

                  {accountForm.createRestaurantNow && (
                    <>
                      <div className="form-group">
                        <label className="form-label" htmlFor="admin-rest-name">
                          Tên quán ăn
                        </label>
                        <input
                          id="admin-rest-name"
                          className="form-input"
                          placeholder="VD: Bún Bò Huế Ngự Bình"
                          value={accountForm.restaurantName}
                          onChange={(e) =>
                            setAccountForm((p) => ({ ...p, restaurantName: e.target.value }))
                          }
                          required
                        />
                      </div>
                      <div className="grid-2">
                        <div className="form-group">
                          <label className="form-label" htmlFor="admin-rest-cat">
                            Danh mục
                          </label>
                          <input
                            id="admin-rest-cat"
                            className="form-input"
                            value={accountForm.restaurantCategory}
                            onChange={(e) =>
                              setAccountForm((p) => ({
                                ...p,
                                restaurantCategory: e.target.value
                              }))
                            }
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="admin-rest-area">
                            Khu vực tọa độ
                          </label>
                          <select
                            id="admin-rest-area"
                            className="form-select"
                            value={accountForm.restaurantAreaId}
                            onChange={(e) => {
                              const found = HCMC_GAZETTEER.find((l) => l.id === e.target.value);
                              setAccountForm((p) => ({
                                ...p,
                                restaurantAreaId: e.target.value,
                                restaurantAddress: found?.address || p.restaurantAddress
                              }));
                            }}
                          >
                            {HCMC_GAZETTEER.slice(0, 20).map((loc) => (
                              <option key={loc.id} value={loc.id}>
                                {loc.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" htmlFor="admin-rest-addr">
                          Địa chỉ chi tiết
                        </label>
                        <input
                          id="admin-rest-addr"
                          className="form-input"
                          value={accountForm.restaurantAddress}
                          onChange={(e) =>
                            setAccountForm((p) => ({
                              ...p,
                              restaurantAddress: e.target.value
                            }))
                          }
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              <button type="submit" className="btn-primary" disabled={accountSubmitting}>
                <Plus className="w-4 h-4" />
                <span>
                  {accountSubmitting
                    ? 'Đang khởi tạo...'
                    : `Tạo tài khoản ${ROLE_LABELS[accountForm.role] || ''}`}
                </span>
              </button>
            </form>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {pendingDrivers.length > 0 && (
              <div className="card" style={{ borderColor: '#fcd34d', background: '#fffbeb' }}>
                <div className="card-header">
                  <div className="card-title">
                    Hồ sơ tài xế chờ duyệt ({pendingDrivers.length})
                  </div>
                </div>
                <div className="vehicle-list">
                  {pendingDrivers.map((drv) => (
                    <div key={drv.id} className="vehicle-item" style={{ cursor: 'default' }}>
                      <div>
                        <div style={{ fontWeight: 700 }}>{drv.license_plate}</div>
                        <div className="price-sub">
                          {drv.vehicle_type} • User ID: {drv.user_id}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => handleDriverDecision(drv, true)}
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Duyệt</span>
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => handleDriverDecision(drv, false)}
                        >
                          <XCircle className="w-4 h-4 text-red-500" />
                          <span>Từ chối</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  Danh sách tài khoản ({filteredUsers.length}/{users.length})
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={loadAccountsAndDrivers}
                  disabled={accountsLoading}
                >
                  {accountsLoading ? 'Đang tải...' : 'Làm mới'}
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                {[
                  { id: 'ALL', label: 'Tất cả' },
                  { id: 'customer', label: 'Khách' },
                  { id: 'driver', label: 'Tài xế' },
                  { id: 'restaurant', label: 'Quán' },
                  { id: 'admin', label: 'Admin' }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`chip-toggle ${roleFilter === f.id ? 'active' : ''}`}
                    onClick={() => setRoleFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="form-group">
                <input
                  className="form-input"
                  aria-label="Tìm kiếm tài khoản"
                  placeholder="Tìm theo tên, email hoặc số điện thoại..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>

              <div className="vehicle-list" style={{ maxHeight: '460px', overflowY: 'auto' }}>
                {filteredUsers.length === 0 ? (
                  <div className="price-sub">Không có tài khoản nào khớp bộ lọc.</div>
                ) : (
                  filteredUsers.map((u) => {
                    const drv = driverByUserId.get(u.id);
                    return (
                      <div
                        key={u.id}
                        className="vehicle-item"
                        style={{
                          cursor: 'default',
                          opacity: u.is_active ? 1 : 0.65
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.9rem' }}>{u.full_name}</strong>
                            <span className="badge-soa">{ROLE_LABELS[u.role] || u.role}</span>
                            {!u.is_active && (
                              <span
                                className="oop-tag"
                                style={{ background: '#fee2e2', color: '#991b1b' }}
                              >
                                Đã khóa
                              </span>
                            )}
                          </div>
                          <div className="price-sub">
                            {u.email}
                            {u.phone ? ` • ${u.phone}` : ''}
                            {drv ? ` • ${drv.vehicle_type} (${drv.license_plate})` : ''}
                          </div>
                        </div>

                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                          onClick={() => handleToggleUserActive(u)}
                        >
                          {u.is_active ? 'Khóa' : 'Mở khóa'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. PRICING & SYSTEM BASE FARE CONTROL CENTER */}
      {(subTab === 'PRICING' || subTab === 'SYSTEM') && (
        <div>
          <div className="card" style={{ marginBottom: '18px' }}>
            <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
              <div
                className="card-title"
                style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <Wallet className="w-4 h-4 text-emerald-600" />
                <span>Cấu hình Giá cước Cơ bản — Đặt xe &amp; Giao đồ ăn (Chuẩn thị trường VN)</span>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={pricingLoading}
                  onClick={async () => {
                    setPricingLoading(true);
                    setPricingMsg({ type: '', text: '' });
                    try {
                      const resetRes = await apiRegistry.ride.resetPricingConfigs();
                      const rideList = Array.isArray(resetRes) ? resetRes : Array.isArray(resetRes?.items) ? resetRes.items : DEFAULT_VEHICLE_PRICING_LIST;
                      setPricingConfigs(rideList);
                      soaEventBus.publish('PRICING_UPDATED', { scope: 'ride', timestamp: Date.now() });
                      setPricingMsg({ type: 'success', text: 'Đã khôi phục giá cước 4 hạng xe về chuẩn thị trường Việt Nam (Grab / Be / Xanh SM).' });
                    } catch (err) {
                      setPricingMsg({ type: 'error', text: err?.message || 'Không khôi phục được giá cước mặc định.' });
                    } finally {
                      setPricingLoading(false);
                    }
                  }}
                >
                  <span>Khôi phục giá xe chuẩn VN</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={loadPricingConfigs}
                  disabled={pricingLoading}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${pricingLoading ? 'animate-spin' : ''}`} />
                  <span>Làm mới</span>
                </button>
              </div>
            </div>
            <div className="price-sub" style={{ marginBottom: '12px' }}>
              Giá mở cửa, giá mỗi km, giá tối thiểu và trần cao điểm lưu bền vững trong <strong>PostgreSQL</strong> (đồng bộ Redis) kèm khóa biên Sàn–Trần theo mặt bằng <strong>Grab / Be / Xanh SM / ShopeeFood 2025–2026</strong>.
            </div>
            {pricingMsg.text && (
              <div
                className="info-box"
                style={{
                  marginBottom: '12px',
                  borderColor: pricingMsg.type === 'error' ? '#fca5a5' : '#6ee7b7',
                  background: pricingMsg.type === 'error' ? 'rgba(239, 68, 68, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                  color: pricingMsg.type === 'error' ? '#dc2626' : '#047857',
                  fontWeight: 600
                }}
              >
                {pricingMsg.text}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(265px, 1fr))', gap: '12px' }}>
              {pricingConfigs.map((cfg) => {
                const spec = VEHICLE_PRICING_BOUNDS[cfg.vehicle_type] || {};
                const validationErr = validateVehiclePricingForm(cfg);
                const calcSample = (km, mins) => {
                  const linear = Number(cfg.base_fare || 0) + km * Number(cfg.per_km_rate || 0) + mins * Number(cfg.per_minute_rate || 0);
                  const withVip = cfg.vehicle_type === 'luxury' ? linear * 1.15 + 15000 : linear;
                  return Math.max(Number(cfg.min_fare || 0), Math.round(withVip));
                };
                const est3km = calcSample(3, 10);
                const est10km = calcSample(10, 25);
                return (
                  <div
                    key={cfg.vehicle_type}
                    style={{
                      border: `1px solid ${validationErr ? '#ef4444' : 'rgba(148, 163, 184, 0.35)'}`,
                      borderRadius: '12px',
                      padding: '12px',
                      background: 'rgba(148, 163, 184, 0.08)'
                    }}
                  >
                    <div style={{ fontWeight: 800, marginBottom: '4px', fontSize: '0.94rem' }}>
                      {spec.label || cfg.vehicle_type}
                    </div>
                    <div className="price-sub" style={{ fontSize: '0.72rem', marginBottom: '10px', lineHeight: 1.35 }}>
                      {cfg.market_reference || spec.market}
                    </div>
                    <div style={{ display: 'grid', gap: '8px' }}>
                      <label style={{ fontSize: '0.78rem', color: '#475569' }}>
                        Giá mở cửa (VNĐ) <span style={{ color: '#059669' }}>[{spec.base_fare?.[0]?.toLocaleString('vi-VN')}–{spec.base_fare?.[1]?.toLocaleString('vi-VN')}đ]</span>
                        <input
                          type="number"
                          min={spec.base_fare?.[0] ?? 0}
                          max={spec.base_fare?.[1] ?? 1000000}
                          step="1000"
                          className="input-field"
                          style={{ marginTop: '4px', width: '100%' }}
                          value={cfg.base_fare}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPricingConfigs((prev) =>
                              prev.map((item) =>
                                item.vehicle_type === cfg.vehicle_type ? { ...item, base_fare: val } : item
                              )
                            );
                          }}
                        />
                      </label>
                      <label style={{ fontSize: '0.78rem', color: '#475569' }}>
                        Giá mỗi km (VNĐ/km) <span style={{ color: '#059669' }}>[{spec.per_km_rate?.[0]?.toLocaleString('vi-VN')}–{spec.per_km_rate?.[1]?.toLocaleString('vi-VN')}đ]</span>
                        <input
                          type="number"
                          min={spec.per_km_rate?.[0] ?? 0}
                          max={spec.per_km_rate?.[1] ?? 100000}
                          step="500"
                          className="input-field"
                          style={{ marginTop: '4px', width: '100%' }}
                          value={cfg.per_km_rate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPricingConfigs((prev) =>
                              prev.map((item) =>
                                item.vehicle_type === cfg.vehicle_type ? { ...item, per_km_rate: val } : item
                              )
                            );
                          }}
                        />
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <label style={{ fontSize: '0.75rem', color: '#475569' }}>
                          Mỗi phút [{spec.per_minute_rate?.[0]}–{spec.per_minute_rate?.[1]}đ]
                          <input
                            type="number"
                            min={spec.per_minute_rate?.[0] ?? 0}
                            max={spec.per_minute_rate?.[1] ?? 10000}
                            step="100"
                            className="input-field"
                            style={{ marginTop: '4px', width: '100%' }}
                            value={cfg.per_minute_rate}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPricingConfigs((prev) =>
                                prev.map((item) =>
                                  item.vehicle_type === cfg.vehicle_type ? { ...item, per_minute_rate: val } : item
                                )
                              );
                            }}
                          />
                        </label>
                        <label style={{ fontSize: '0.75rem', color: '#475569' }}>
                          Cước tối thiểu [{spec.min_fare?.[0]?.toLocaleString('vi-VN')}–{spec.min_fare?.[1]?.toLocaleString('vi-VN')}đ]
                          <input
                            type="number"
                            min={spec.min_fare?.[0] ?? 0}
                            max={spec.min_fare?.[1] ?? 500000}
                            step="1000"
                            className="input-field"
                            style={{ marginTop: '4px', width: '100%' }}
                            value={cfg.min_fare ?? cfg.base_fare}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPricingConfigs((prev) =>
                                prev.map((item) =>
                                  item.vehicle_type === cfg.vehicle_type ? { ...item, min_fare: val } : item
                                )
                              );
                            }}
                          />
                        </label>
                      </div>
                      <label style={{ fontSize: '0.75rem', color: '#475569' }}>
                        Trần nhân giá cao điểm / mưa (Max Surge) <span style={{ color: '#059669' }}>[1.0x – 3.0x]</span>
                        <input
                          type="number"
                          min="1.0"
                          max="3.0"
                          step="0.1"
                          className="input-field"
                          style={{ marginTop: '4px', width: '100%' }}
                          value={cfg.max_surge_multiplier ?? 2.5}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPricingConfigs((prev) =>
                              prev.map((item) =>
                                item.vehicle_type === cfg.vehicle_type ? { ...item, max_surge_multiplier: val } : item
                              )
                            );
                          }}
                        />
                      </label>

                      <div style={{ fontSize: '0.75rem', padding: '6px 8px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.08)', color: '#047857', fontWeight: 600 }}>
                        Mô phỏng: 3km (10p) ≈ <strong>{formatVnd(est3km)}</strong> • 10km (25p) ≈ <strong>{formatVnd(est10km)}</strong>
                      </div>
                      {validationErr && (
                        <div style={{ fontSize: '0.74rem', color: '#dc2626', fontWeight: 700 }}>
                          ⚠️ {validationErr}
                        </div>
                      )}
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={savingVehicleType === cfg.vehicle_type || Boolean(validationErr)}
                        onClick={async () => {
                          const errMsg = validateVehiclePricingForm(cfg);
                          if (errMsg) {
                            setPricingMsg({ type: 'error', text: errMsg });
                            return;
                          }
                          setSavingVehicleType(cfg.vehicle_type);
                          setPricingMsg({ type: '', text: '' });
                          try {
                            const updated = await apiRegistry.ride.updatePricingConfig(cfg.vehicle_type, cfg);
                            setPricingConfigs((prev) =>
                              prev.map((item) => (item.vehicle_type === cfg.vehicle_type ? updated : item))
                            );
                            soaEventBus.publish('PRICING_UPDATED', { scope: 'ride', vehicleType: cfg.vehicle_type, timestamp: Date.now() });
                            setPricingMsg({
                              type: 'success',
                              text: `✅ Đã cập nhật giá cước ${spec.label || cfg.vehicle_type} và đồng bộ PostgreSQL + Redis.`
                            });
                          } catch (err) {
                            setPricingMsg({ type: 'error', text: err?.message || 'Không thể lưu cấu hình giá xe.' });
                          } finally {
                            setSavingVehicleType('');
                          }
                        }}
                      >
                        {savingVehicleType === cfg.vehicle_type ? 'Đang lưu...' : 'Lưu giá'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Food Delivery Base Pricing Card */}
          {(() => {
            const foodErr = validateFoodDeliveryForm(foodDeliveryPricing);
            const calcShip = (km, sub) => {
              const extraKm = Math.max(0, km - Number(foodDeliveryPricing.base_distance_km || 0));
              let raw =
                Number(foodDeliveryPricing.base_delivery_fee || 0) +
                extraKm * Number(foodDeliveryPricing.per_km_rate || 0) +
                Number(foodDeliveryPricing.peak_weather_surcharge || 0);
              if (Number(foodDeliveryPricing.small_order_fee || 0) > 0 && sub < Number(foodDeliveryPricing.small_order_threshold || 0)) {
                raw += Number(foodDeliveryPricing.small_order_fee || 0);
              }
              return Math.round(
                Math.min(
                  Number(foodDeliveryPricing.max_delivery_fee || 60000),
                  Math.max(Number(foodDeliveryPricing.min_delivery_fee || 15000), raw)
                )
              );
            };
            const ship2km = calcShip(2.0, 80000);
            const ship5km = calcShip(5.0, 80000);
            const shipSmall = calcShip(2.0, 35000);
            return (
              <div className="card" style={{ marginBottom: '18px' }}>
                <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
                  <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Bike className="w-4 h-4 text-amber-500" />
                    <span>Biểu phí Giao đồ ăn (GrabFood / ShopeeFood / beFood VN Standard)</span>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={savingFoodPricing}
                    onClick={async () => {
                      setSavingFoodPricing(true);
                      try {
                        const reset = await apiRegistry.food.resetDeliveryPricing();
                        setFoodDeliveryPricing({ ...DEFAULT_FOOD_DELIVERY_PRICING, ...reset });
                        soaEventBus.publish('PRICING_UPDATED', { scope: 'food', timestamp: Date.now() });
                        setPricingMsg({ type: 'success', text: 'Đã khôi phục biểu phí giao đồ ăn về mặc định chuẩn VN.' });
                      } catch (err) {
                        setPricingMsg({ type: 'error', text: err?.message || 'Không khôi phục được phí ship mặc định.' });
                      } finally {
                        setSavingFoodPricing(false);
                      }
                    }}
                  >
                    <span>Khôi phục phí ship chuẩn VN</span>
                  </button>
                </div>
                <div className="price-sub" style={{ marginBottom: '12px' }}>
                  {foodDeliveryPricing.market_reference || DEFAULT_FOOD_DELIVERY_PRICING.market_reference}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px', marginBottom: '12px' }}>
                  {[
                    ['base_delivery_fee', 1000, '10.000–30.000đ'],
                    ['base_distance_km', 0.5, '0–5 km đầu'],
                    ['per_km_rate', 500, '3.000–10.000đ/km'],
                    ['min_delivery_fee', 1000, '10.000–25.000đ'],
                    ['max_delivery_fee', 5000, '30.000–120.000đ'],
                    ['small_order_threshold', 5000, '0–150.000đ'],
                    ['small_order_fee', 1000, '0–10.000đ'],
                    ['peak_weather_surcharge', 1000, '0–15.000đ']
                  ].map(([field, step, rangeHint]) => {
                    const [low, high, label] = FOOD_DELIVERY_BOUNDS[field];
                    return (
                      <label key={field} style={{ fontSize: '0.78rem', color: '#475569' }}>
                        {label} <span style={{ color: '#059669' }}>({rangeHint})</span>
                        <input
                          type="number"
                          min={low}
                          max={high}
                          step={step}
                          className="input-field"
                          style={{ marginTop: '4px', width: '100%' }}
                          value={foodDeliveryPricing[field] ?? 0}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFoodDeliveryPricing((prev) => ({ ...prev, [field]: val }));
                          }}
                        />
                      </label>
                    );
                  })}
                </div>
                <div style={{ fontSize: '0.8rem', padding: '8px 10px', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.1)', color: '#b45309', fontWeight: 600, marginBottom: '10px' }}>
                  Mô phỏng phí ship: 2km = <strong>{formatVnd(ship2km)}</strong> (tài xế nhận 90%: {formatVnd(ship2km * 0.9)}) • 5km = <strong>{formatVnd(ship5km)}</strong> • Đơn nhỏ 35k (2km) = <strong>{formatVnd(shipSmall)}</strong>
                </div>
                {foodErr && (
                  <div style={{ fontSize: '0.78rem', color: '#dc2626', fontWeight: 700, marginBottom: '10px' }}>
                    ⚠️ {foodErr}
                  </div>
                )}
                <button
                  type="button"
                  className="btn-primary"
                  disabled={savingFoodPricing || Boolean(foodErr)}
                  onClick={async () => {
                    const errMsg = validateFoodDeliveryForm(foodDeliveryPricing);
                    if (errMsg) {
                      setPricingMsg({ type: 'error', text: errMsg });
                      return;
                    }
                    setSavingFoodPricing(true);
                    try {
                      const updated = await apiRegistry.food.updateDeliveryPricing(foodDeliveryPricing);
                      setFoodDeliveryPricing({ ...DEFAULT_FOOD_DELIVERY_PRICING, ...updated });
                      soaEventBus.publish('PRICING_UPDATED', { scope: 'food', timestamp: Date.now() });
                      setPricingMsg({ type: 'success', text: '✅ Đã lưu biểu phí giao đồ ăn vào PostgreSQL.' });
                    } catch (err) {
                      setPricingMsg({ type: 'error', text: err?.message || 'Không lưu được biểu phí giao đồ ăn.' });
                    } finally {
                      setSavingFoodPricing(false);
                    }
                  }}
                >
                  {savingFoodPricing ? 'Đang lưu...' : 'Lưu biểu phí giao đồ ăn'}
                </button>
              </div>
            );
          })()}

          {subTab === 'SYSTEM' && (
            <>
              <div className="grid-3" style={{ marginBottom: '18px' }}>
                {microservicesCatalog.map((svc) => (
                  <div key={svc.id} className="card">
                    <div className="card-header">
                      <div
                        className="card-title"
                        style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Server className="w-4 h-4 text-purple-600" />
                        <span>{svc.name}</span>
                      </div>
                      <span className="oop-tag">:{svc.port}</span>
                    </div>
                    <div className="price-sub">{svc.boundedContext}</div>
                  </div>
                ))}
              </div>

              <div className="card">
                <div className="card-header">
                  <div
                    className="card-title"
                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Radio className="w-4 h-4 text-emerald-500 animate-pulse" />
                    <span>Nhật ký hoạt động hệ thống</span>
                  </div>
                </div>
                <div className="event-log">
                  {eventLogs.length === 0 ? (
                    <div className="price-sub">Chưa có sự kiện mới.</div>
                  ) : (
                    eventLogs.map((ev) => (
                      <div key={ev.id} className="event-row">
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <strong>{ev.eventName || ev.endpoint}</strong>
                          <span className="price-sub mono">{ev.service}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
