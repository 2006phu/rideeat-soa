import React, { useState, useEffect, useRef } from 'react';
import { motion, useScroll, useMotionValueEvent } from 'motion/react';
import ClickSpark from './components/ClickSpark.jsx';
import MotionSwitch from './components/MotionSwitch.jsx';
import WebGLRadar from './components/Radar.jsx';
import SketchyThemeSwitch from './components/SketchyThemeSwitch.jsx';
import Loader from './components/Loader.jsx';
import WaveInput from './components/WaveInput.jsx';
import StarRating from './components/StarRating.jsx';
import LoginForm from './components/LoginForm.jsx';
import CustomerHome3D from './components/CustomerHome3D.jsx';
import AdminControlCenter from './components/AdminControlCenter.jsx';
import iconBike3D from './assets/icons3d/bike.png';
import iconFood3D from './assets/icons3d/food.png';
import iconCoin3D from './assets/icons3d/coin.png';
import iconVoucher3D from './assets/icons3d/voucher.png';
import iconDineout3D from './assets/icons3d/dineout.png';
import iconCar3D from './assets/icons3d/car.png';
import iconExpress3D from './assets/icons3d/express.png';
import iconRideLater3D from './assets/icons3d/ridelater.png';
import iconMap3D from './assets/icons3d/map.png';
import iconStar3D from './assets/icons3d/star3d.png';
import iconPinPickup3D from './assets/icons3d/pin_pickup3d.png';
import iconPinDropoff3D from './assets/icons3d/pin_dropoff3d.png';
import iconCrown3D from './assets/icons3d/crown3d.png';
import iconWallet3D from './assets/icons3d/wallet3d.png';
import iconFire3D from './assets/icons3d/fire3d.png';
import iconRain3D from './assets/icons3d/rain3d.png';
import iconCart3D from './assets/icons3d/cart3d.png';
import iconStore3D from './assets/icons3d/store3d.png';
import iconNoodle3D from './assets/icons3d/noodle3d.png';
import iconComtam3D from './assets/icons3d/comtam3d.png';
import iconCoffee3D from './assets/icons3d/coffee3d.png';
import iconBurger3D from './assets/icons3d/burger3d.png';
import iconSalad3D from './assets/icons3d/salad3d.png';
import iconLogout3D from './assets/icons3d/logout3d.png';
import iconShield3D from './assets/icons3d/shield3d.png';
import iconClock3D from './assets/icons3d/clock3d.png';
import iconGift3D from './assets/icons3d/gift3d.png';
import iconAi3D from './assets/icons3d/ai.png';

import { apiRegistry, soaEventBus, HCMC_GAZETTEER, isVietnamPeakHour } from './services/ApiClient.js';
import AddressSearchInput from './components/AddressSearchInput.jsx';
import DynamicThemeBackground from './components/DynamicThemeBackground.jsx';
import { signInWithGooglePopup } from './services/firebaseClient.js';
import { uploadImageToCloud } from './services/cloudStorage.js';
import {
  ArrowLeft,
  Package,
  Calendar,
  Bike,
  Car,
  Compass,
  Navigation,
  Route,
  MapPin,
  Flag,
  ArrowUpDown,
  CloudRain,
  Flame,
  TicketPercent,
  ShieldCheck,
  Zap,
  Wallet,
  Banknote,
  Send,
  X,
  FastForward,
  Phone,
  MessageSquare,
  Share2,
  Printer,
  Search,
  Radar,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Star,
  User,
  Store,
  ShoppingBag,
  Plus,
  Minus,
  Clock,
  Activity,
  Server,
  Radio,
  KeyRound,
  Sparkles,
  Award,
  UtensilsCrossed,
  Soup,
  CookingPot,
  Beef,
  Drumstick,
  Fish,
  Coffee,
  CupSoda,
  Sandwich,
  Salad,
  Apple,
  Leaf,
  HeartPulse,
  Cookie,
  Cake,
  Utensils,
  LogIn,
  LogOut,
  Copy,
  PlusCircle,
  ArrowDownLeft,
  ArrowUpRight,
  ChefHat,
  Receipt,
  Bot,
  PartyPopper,
  Volume2,
  Bell,
  Power,
  QrCode,
  DollarSign,
  TrendingUp,
  ToggleLeft,
  ToggleRight,
  FileText,
  Check,
  Truck,
  Building2,
  CreditCard,
  Sun,
  Moon,
  Image as ImageIcon,
  Upload,
  Camera
} from 'lucide-react';

// Web Audio API Synthesizer for Lifelike App Chimes (Zero external file dependencies)
const playSoundChime = (type = 'DRIVER') => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    const now = ctx.currentTime;
    if (type === 'DRIVER') {
      // 2-tone crisp chime for incoming ride (E5 -> G#5)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(659.25, now);
      gain1.gain.setValueAtTime(0.2, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.3);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(830.61, now + 0.15);
      gain2.gain.setValueAtTime(0.25, now + 0.15);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.15);
      osc2.stop(now + 0.55);
    } else {
      // 3-tone cheerful GrabFood merchant chime (C5 -> E5 -> G5)
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.11);
        gain.gain.setValueAtTime(0.22, now + i * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.35);
      });
    }
  } catch (err) {
    console.warn('Audio playback notice:', err);
  }
};

const HCMC_LOCATIONS = [
  { id: 'ben-thanh', name: 'Chợ Bến Thành, Quận 1', lat: 10.7726, lng: 106.6980 },
  { id: 'landmark-81', name: 'Vinhomes Landmark 81, Bình Thạnh', lat: 10.7950, lng: 106.7218 },
  { id: 'nguyen-hue', name: 'Phố Đi Bộ Nguyễn Huệ, Quận 1', lat: 10.7744, lng: 106.7035 },
  { id: 'tan-son-nhat', name: 'Sân Bay Tân Sơn Nhất', lat: 10.8185, lng: 106.6588 },
  { id: 'dh-khtn', name: 'ĐH Khoa Học Tự Nhiên, Quận 5', lat: 10.7629, lng: 106.6822 },
  { id: 'sala-thu-thiem', name: 'Khu Đô Thị Sala, TP. Thủ Đức', lat: 10.7719, lng: 106.7224 }
];

const RIDE_STATES = ['REQUESTED', 'DRIVER_ASSIGNED', 'ARRIVING', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED'];
const RIDE_STATE_LABELS = {
  REQUESTED: '1. Tìm tài xế',
  DRIVER_ASSIGNED: '2. Đã ghép đôi',
  ARRIVING: '3. Đến điểm đón',
  ARRIVED: '4. Đã đến nơi',
  IN_PROGRESS: '5. Đang di chuyển',
  COMPLETED: '6. Hoàn thành'
};

const FOOD_STATES = ['CONFIRMED', 'PREPARING', 'DELIVERING', 'DELIVERED'];
const FOOD_STATE_LABELS = {
  PENDING: 'Chờ Quán & Tài xế nhận',
  CONFIRMED: 'Quán & Tài xế nhận đơn',
  PREPARING: 'Bếp đang làm món',
  READY: 'Bếp làm xong • Chờ lấy',
  DELIVERING: 'Tài xế đang giao',
  DELIVERED: 'Đã giao xong',
  CANCELLED: 'Đã hủy'
};

const DEMO_CUSTOMER_ACCOUNTS = [
  {
    id: 'demo-customer-001',
    role: 'CUSTOMER',
    roleLabel: 'Khách hàng 1',
    shortLabel: '👤 Khách 1',
    icon: '👤',
    name: 'Nguyễn Văn Khách',
    email: 'customer@rideeat.vn',
    defaultTab: 'HOME',
    allowedTabs: ['HOME', 'RIDE', 'FOOD', 'CART', 'WALLET', 'PROMO', 'RATING']
  },
  {
    id: 'demo-customer-002',
    role: 'CUSTOMER',
    roleLabel: 'Khách hàng 2',
    shortLabel: '👤 Khách 2',
    icon: '👤',
    name: 'Trần Thị Khách 2',
    email: 'customer2@rideeat.vn',
    defaultTab: 'HOME',
    allowedTabs: ['HOME', 'RIDE', 'FOOD', 'CART', 'WALLET', 'PROMO', 'RATING']
  },
  {
    id: 'demo-customer-003',
    role: 'CUSTOMER',
    roleLabel: 'Khách hàng 3',
    shortLabel: '👤 Khách 3',
    icon: '👤',
    name: 'Phạm Minh Khách 3',
    email: 'customer3@rideeat.vn',
    defaultTab: 'HOME',
    allowedTabs: ['HOME', 'RIDE', 'FOOD', 'CART', 'WALLET', 'PROMO', 'RATING']
  }
];

const DEMO_DRIVER_ACCOUNTS = [
  {
    id: 'demo-driver-001',
    role: 'DRIVER',
    roleLabel: 'Tài xế Xe máy (RideBike)',
    shortLabel: 'Xe máy 1',
    capabilityHint: 'Xe máy & Giao đồ ăn',
    icon: '🛵',
    name: 'Trần Minh Tài (Xe Máy)',
    email: 'driver@rideeat.vn',
    vehicle: 'Honda SH 150i (59-A1 123.45)',
    licensePlate: '59-A1 123.45',
    vehicleType: 'motorbike',
    vehicleCategory: 'BIKE',
    rating: 4.96,
    defaultTab: 'PARTNER',
    allowedTabs: ['PARTNER', 'WALLET']
  },
  {
    id: 'demo-driver-003',
    role: 'DRIVER',
    roleLabel: 'Tài xế Xe máy 2 (RideBike)',
    shortLabel: 'Xe máy 2 (driver2)',
    capabilityHint: 'Xe máy & Giao đồ ăn',
    icon: '🛵',
    name: 'Nguyễn Hoàng Nam (Xe Máy 2)',
    email: 'driver2@rideeat.vn',
    vehicle: 'Yamaha NVX 155 (59-C2 456.78)',
    licensePlate: '59-C2 456.78',
    vehicleType: 'motorbike',
    vehicleCategory: 'BIKE',
    rating: 4.92,
    defaultTab: 'PARTNER',
    allowedTabs: ['PARTNER', 'WALLET']
  },
  {
    id: 'demo-driver-002',
    role: 'DRIVER',
    roleLabel: 'Tài xế Ô tô 4 chỗ (RideCar)',
    shortLabel: 'Xe hơi 4 chỗ',
    capabilityHint: 'Chỉ đón Ô tô • Không giao đồ ăn',
    icon: '🚗',
    name: 'Lê Văn Hùng (Ô Tô 4 Chỗ)',
    email: 'drivercar@rideeat.vn',
    vehicle: 'Toyota Vios 4 Chỗ (51F-888.99)',
    licensePlate: '51F-888.99',
    vehicleType: 'car4',
    vehicleCategory: 'CAR',
    rating: 4.94,
    defaultTab: 'PARTNER',
    allowedTabs: ['PARTNER', 'WALLET']
  },
  {
    id: 'demo-driver-004',
    role: 'DRIVER',
    roleLabel: 'Tài xế Ô tô 7 chỗ (RideCar)',
    shortLabel: 'Xe hơi 7 chỗ (driver3)',
    capabilityHint: 'Chỉ đón Ô tô • Không giao đồ ăn',
    icon: '🚙',
    name: 'Võ Quốc Bảo (Ô Tô 7 Chỗ)',
    email: 'driver3@rideeat.vn',
    vehicle: 'Mitsubishi Xpander (51G-999.88)',
    licensePlate: '51G-999.88',
    vehicleType: 'car7',
    vehicleCategory: 'CAR',
    rating: 4.95,
    defaultTab: 'PARTNER',
    allowedTabs: ['PARTNER', 'WALLET']
  }
];

const DEMO_RESTAURANT_ACCOUNTS = [
  {
    id: 'demo-restaurant-001',
    restaurantId: 'rest-pho-thin-01',
    role: 'RESTAURANT',
    roleLabel: 'Chủ quán (GrabMerchant)',
    shortLabel: 'Phở Thìn & Bún Bò',
    icon: '🍜',
    name: 'Phở Thìn & Bún Bò Huế Gia Truyền',
    email: 'restaurant@rideeat.vn',
    category: 'Phở & Bún Bò Huế',
    address: '120 Nguyễn Thị Minh Khai, Quận 1, TP.HCM',
    defaultTab: 'MERCHANT',
    allowedTabs: ['MERCHANT', 'WALLET']
  },
  {
    id: 'demo-restaurant-002',
    restaurantId: 'rest-com-tam-02',
    role: 'RESTAURANT',
    roleLabel: 'Chủ quán (GrabMerchant)',
    shortLabel: 'Cơm Tấm Ba Ghiền',
    icon: '🍚',
    name: 'Cơm Tấm Ba Ghiền - Sài Gòn 1985',
    email: 'comtam@rideeat.vn',
    category: 'Cơm Tấm & Món Việt',
    address: '84 Đặng Văn Ngữ, Phú Nhuận, TP.HCM',
    defaultTab: 'MERCHANT',
    allowedTabs: ['MERCHANT', 'WALLET']
  },
  {
    id: 'demo-restaurant-003',
    restaurantId: 'rest-highlands-04',
    role: 'RESTAURANT',
    roleLabel: 'Chủ quán (GrabMerchant)',
    shortLabel: 'Katinat & Cà Phê',
    icon: '🧋',
    name: 'Katinat & Cà Phê Thủ Công Sài Gòn',
    email: 'katinat@rideeat.vn',
    category: 'Trà Sữa & Cà Phê',
    address: '92 Đồng Khởi, Quận 1, TP.HCM',
    defaultTab: 'MERCHANT',
    allowedTabs: ['MERCHANT', 'WALLET']
  },
  {
    id: 'demo-restaurant-004',
    restaurantId: 'rest-green-healthy-06',
    role: 'RESTAURANT',
    roleLabel: 'Chủ quán (GrabMerchant)',
    shortLabel: 'Green Bowl & Burger',
    icon: '🥗',
    name: 'Green Bowl & Crispy Kitchen',
    email: 'healthy@rideeat.vn',
    category: 'Healthy & Burger',
    address: '45 Thảo Điền, TP. Thủ Đức, TP.HCM',
    defaultTab: 'MERCHANT',
    allowedTabs: ['MERCHANT', 'WALLET']
  }
];

const normalizeDriverVehicleCat = (vt) => {
  const s = String(vt || '').trim().toLowerCase();
  if (['car', 'car4', 'car_4', 'car7', 'car_7', 'luxury', 'ridecar'].includes(s)) return 'CAR';
  if (['motorbike', 'bike', 'ridebike'].includes(s)) return 'BIKE';
  return null;
};

const DEMO_ACCOUNTS = {
  CUSTOMER: {
    id: 'demo-customer-001',
    role: 'CUSTOMER',
    roleLabel: 'Khách hàng',
    icon: '👤',
    name: 'Nguyễn Văn A',
    email: 'customer@rideeat.vn',
    defaultTab: 'HOME',
    allowedTabs: ['HOME', 'RIDE', 'FOOD', 'CART', 'WALLET', 'PROMO', 'RATING']
  },
  DRIVER: {
    ...DEMO_DRIVER_ACCOUNTS[0],
    roleLabel: 'Tài xế đối tác (GrabDriver)'
  },
  RESTAURANT: {
    ...DEMO_RESTAURANT_ACCOUNTS[0],
    roleLabel: 'Chủ quán ăn (GrabMerchant)',
    icon: '🏪'
  },
  ADMIN: {
    id: 'demo-admin-001',
    role: 'ADMIN',
    roleLabel: 'Quản trị viên Hệ thống',
    icon: '🛡️',
    name: 'Quản trị viên RideEat',
    email: 'admin@rideeat.vn',
    defaultTab: 'ADMIN',
    allowedTabs: ['ADMIN', 'HOME', 'RIDE', 'FOOD', 'CART', 'PROMO', 'RATING']
  }
};

const FOOD_CATEGORIES = [
  { id: 'ALL', label: 'Tất cả món', icon3d: iconFood3D },
  { id: 'NOODLE', label: 'Phở & Món nước', icon3d: iconNoodle3D },
  { id: 'RICE', label: 'Cơm tấm Sài Gòn', icon3d: iconComtam3D },
  { id: 'CENTRAL', label: 'Đặc sản miền Trung', icon3d: iconDineout3D },
  { id: 'DRINK', label: 'Trà & Cà phê thủ công', icon3d: iconCoffee3D },
  { id: 'FASTFOOD', label: 'Burger & Gà rán', icon3d: iconBurger3D },
  { id: 'HEALTHY', label: 'Healthy & Chay', icon3d: iconSalad3D }
];

const renderDishIcon = (iconCode) => {
  switch (iconCode) {
    case 'soup':
      return {
        icon: <Soup className="w-5 h-5 text-emerald-600" />,
        bg: '#ecfdf5',
        border: '#a7f3d0'
      };
    case 'cooking-pot':
      return {
        icon: <CookingPot className="w-5 h-5 text-emerald-700" />,
        bg: '#d1fae5',
        border: '#6ee7b7'
      };
    case 'beef':
      return {
        icon: <Beef className="w-5 h-5 text-rose-600" />,
        bg: '#fff1f2',
        border: '#fecdd3'
      };
    case 'drumstick':
      return {
        icon: <Drumstick className="w-5 h-5 text-amber-600" />,
        bg: '#fffbeb',
        border: '#fde68a'
      };
    case 'fish':
      return {
        icon: <Fish className="w-5 h-5 text-sky-600" />,
        bg: '#f0f9ff',
        border: '#bae6fd'
      };
    case 'coffee':
      return {
        icon: <Coffee className="w-5 h-5 text-amber-800" />,
        bg: '#fef3c7',
        border: '#fde68a'
      };
    case 'cup-soda':
      return {
        icon: <CupSoda className="w-5 h-5 text-cyan-600" />,
        bg: '#ecfeff',
        border: '#a5f3fc'
      };
    case 'sandwich':
      return {
        icon: <Sandwich className="w-5 h-5 text-orange-600" />,
        bg: '#fff7ed',
        border: '#fed7aa'
      };
    case 'salad':
      return {
        icon: <Salad className="w-5 h-5 text-emerald-600" />,
        bg: '#ecfdf5',
        border: '#a7f3d0'
      };
    case 'apple':
      return {
        icon: <Apple className="w-5 h-5 text-red-500" />,
        bg: '#fef2f2',
        border: '#fecaca'
      };
    case 'leaf':
      return {
        icon: <Leaf className="w-5 h-5 text-green-600" />,
        bg: '#f0fdf4',
        border: '#bbf7d0'
      };
    case 'heart-pulse':
      return {
        icon: <HeartPulse className="w-5 h-5 text-teal-600" />,
        bg: '#f0fdfa',
        border: '#99f6e4'
      };
    case 'cookie':
      return {
        icon: <Cookie className="w-5 h-5 text-amber-600" />,
        bg: '#fffbeb',
        border: '#fde68a'
      };
    case 'cake':
      return {
        icon: <Cake className="w-5 h-5 text-pink-600" />,
        bg: '#fdf2f8',
        border: '#fbcfe8'
      };
    case 'flame':
      return {
        icon: <Flame className="w-5 h-5 text-orange-600" />,
        bg: '#fff7ed',
        border: '#fed7aa'
      };
    default:
      return {
        icon: <Utensils className="w-5 h-5 text-emerald-600" />,
        bg: '#f8fafc',
        border: '#e2e8f0'
      };
  }
};

const renderDishBadge = (badge) => {
  if (!badge) return null;
  let cls = 'badge-default';
  if (badge === 'BESTSELLER') cls = 'badge-bestseller';
  else if (badge.includes('SPICY') || badge === 'HOT') cls = 'badge-spicy';
  else if (badge === 'HEALTHY' || badge === 'THANH MÁT' || badge === 'THUẦN CHAY' || badge === 'DETOX') cls = 'badge-healthy';
  else if (badge === 'CHEF_CHOICE' || badge === 'ĐẶC BIỆT') cls = 'badge-chef';

  return <span className={`uiv-dish-badge ${cls}`}>{badge}</span>;
};

const deriveNumericPickupPin = (orderId) => {
  const seed = String(orderId || '0').trim() || '0';
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 31 + seed.charCodeAt(i)) % 9000;
  }
  return String(1000 + h);
};

const getSavedSessionUser = () => {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const tok = sessionStorage.getItem('rideeat_jwt_token');
    const raw = sessionStorage.getItem('rideeat_session_user');
    if (!tok || !raw) return null;
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
};

export default function App() {
  // Restore per-tab session seamlessly (especially across VNPay Sandbox return redirect)
  const [currentUser, setCurrentUser] = useState(() => getSavedSessionUser());
  const [authMode, setAuthMode] = useState('LOGIN'); // LOGIN | REGISTER
  const [selectedPresetRole, setSelectedPresetRole] = useState('CUSTOMER');
  const [loginEmail, setLoginEmail] = useState('customer@rideeat.vn');
  const [loginPassword, setLoginPassword] = useState('Password123!');
  const [registerName, setRegisterName] = useState('');
  const [firebaseLoading, setFirebaseLoading] = useState(false);
  const [firebaseError, setFirebaseError] = useState('');
  const [activeTab, setActiveTab] = useState(() => getSavedSessionUser()?.defaultTab || 'HOME');
  const [vnpayBanner, setVnpayBanner] = useState(null);
  const [vnpayCustomAmount, setVnpayCustomAmount] = useState('100000');
  const [vnpayLoading, setVnpayLoading] = useState(false);
  const [foodCategoryFilter, setFoodCategoryFilter] = useState('ALL');

  // Chạy cố định luồng Thực tế
  const isSimulationMode = false;

  // Dynamic Custom Locations (from GPS, Address Search Autocomplete, and Map Click)
  const [customLocations, setCustomLocations] = useState([]);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [mapPickingTarget, setMapPickingTarget] = useState(null); // null | 'PICKUP' | 'DROPOFF'
  const mapPickingTargetRef = useRef(null);
  mapPickingTargetRef.current = mapPickingTarget;

  // Dynamic locations list combining Custom Searched Locations + Default HCMC Landmarks
  const locationsList = [
    ...customLocations,
    ...HCMC_LOCATIONS.filter((hl) => !customLocations.some((cl) => cl.id === hl.id))
  ];

  const handleSelectSearchedLocation = (target, locationObj) => {
    if (!locationObj) return;
    const formattedLoc = {
      id: locationObj.id || `loc-${Date.now()}`,
      name: locationObj.name,
      address: locationObj.address || locationObj.name,
      lat: locationObj.lat,
      lng: locationObj.lng
    };
    setCustomLocations((prev) => {
      const filtered = prev.filter((l) => l.id !== formattedLoc.id && l.name !== formattedLoc.name);
      return [formattedLoc, ...filtered];
    });

    if (target === 'PICKUP') {
      setPickupId(formattedLoc.id);
    } else {
      setDropoffId(formattedLoc.id);
    }
    setMapPickingTarget(null);
  };

  // Shared User & Wallet State
  const [walletBalance, setWalletBalance] = useState(500000);
  const [walletHoldingBalance, setWalletHoldingBalance] = useState(0);
  const [pricingRefreshTick, setPricingRefreshTick] = useState(0);
  const isBookingRideRef = useRef(false);
  const isPlacingFoodOrderRef = useRef(false);

  // Ngăn chặn số dư âm trong mọi trường hợp (Auto-heal negative balance)
  useEffect(() => {
    if (walletBalance < 0) {
      setWalletBalance(500000);
    }
  }, [walletBalance]);
  const [paymentMethod, setPaymentMethod] = useState('WALLET');
  const [vouchers, setVouchers] = useState([]);
  const [selectedVoucherCode, setSelectedVoucherCode] = useState('RIDEEAT50');
  const [transactions, setTransactions] = useState([
    {
      transaction_id: 'TXN-882104',
      invoice_number: 'INV-2026-4910',
      amount: 500000,
      type: 'CREDIT',
      method: 'VNPAY',
      description: 'Nạp tiền vào ví qua VNPay',
      timestamp: 'Hôm nay, 08:15'
    }
  ]);

  // Ride State & Realistic Simulation Lifecycle
  const [pickupId, setPickupId] = useState('ben-thanh');
  const [dropoffId, setDropoffId] = useState('landmark-81');
  const [weather, setWeather] = useState('CLEAR');
  const [isPeakHour, setIsPeakHour] = useState(() => isVietnamPeakHour());
  const [selectedVehicleCode, setSelectedVehicleCode] = useState('BIKE');
  const [routeInfo, setRouteInfo] = useState({ distance_km: 3.9, duration_minutes: 10, polyline: [] });
  const [fareEstimates, setFareEstimates] = useState([]);
  const [activeRide, setActiveRide] = useState(null);
  const [rideStage, setRideStage] = useState('IDLE'); // IDLE | SEARCHING | ARRIVING | ARRIVED | IN_PROGRESS | COMPLETED
  const [rideBookingStep, setRideBookingStep] = useState('LOCATION'); // 'LOCATION' | 'VEHICLE' | 'TRACKING'
  const [customerRides, setCustomerRides] = useState([]);
  const [focusedCustomerRideId, setFocusedCustomerRideId] = useState(null);
  const [ridesPopoverOpen, setRidesPopoverOpen] = useState(false);
  const [ratingTargetRide, setRatingTargetRide] = useState(null);
  const [searchProgress, setSearchProgress] = useState(0);
  const [nearbyRadarDrivers, setNearbyRadarDrivers] = useState([]);
  const [approachPolyline, setApproachPolyline] = useState([]);
  const [approachStep, setApproachStep] = useState(0);
  const [driverStepIndex, setDriverStepIndex] = useState(0);
  const [driverBearing, setDriverBearing] = useState(0);
  const [currentSpeedKmh, setCurrentSpeedKmh] = useState(0);
  const [assignedDriverInfo, setAssignedDriverInfo] = useState({
    name: 'Trần Minh Tài',
    plate: '59-X3 888.99',
    vehicle: 'Honda SH 150i ABS',
    rating: 4.98
  });
  const [showRatingModal, setShowRatingModal] = useState(false);

  const mapContainerRef = useRef(null);
  const leafletMapRef = useRef(null);
  const leafletLayerGroupRef = useRef(null);
  const customerMapViewportKeyRef = useRef('');
  const customerMapUserInteractedRef = useRef(false);

  // Driver Map Refs (GrabDriver Live GPS HUD)
  const driverMapContainerRef = useRef(null);
  const driverLeafletMapRef = useRef(null);
  const driverLayerGroupRef = useRef(null);
  const driverMapViewportKeyRef = useRef('');
  const driverMapUserInteractedRef = useRef(false);

  // Motion Scroll Hide / Reveal Header State
  const { scrollY } = useScroll();
  const [headerHidden, setHeaderHidden] = useState(false);

  useMotionValueEvent(scrollY, 'change', (current) => {
    const previous = scrollY.getPrevious() ?? 0;
    if (current > previous && current > 120) {
      setHeaderHidden(true);
    } else {
      setHeaderHidden(false);
    }
  });

  // Theme Mode (Light / Dark) with Persistent LocalStorage
  const [themeMode, setThemeMode] = useState(() => {
    try {
      const saved = localStorage.getItem('RIDEEAT_THEME');
      if (saved) return saved;
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch (e) {
      return 'light';
    }
  });

  useEffect(() => {
    try {
      document.documentElement.setAttribute('data-theme', themeMode);
      localStorage.setItem('RIDEEAT_THEME', themeMode);
    } catch (e) {}
  }, [themeMode]);

  const toggleTheme = () => {
    setThemeMode((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  // Merchant Add Dish Modal States
  const [showAddDishModal, setShowAddDishModal] = useState(false);
  const [merchantMenuRestFilter, setMerchantMenuRestFilter] = useState('ALL');
  const [newDishName, setNewDishName] = useState('');
  const [newDishPrice, setNewDishPrice] = useState('65000');
  const [newDishCalories, setNewDishCalories] = useState('520');
  const [newDishPrepTime, setNewDishPrepTime] = useState('15');
  const [newDishDesc, setNewDishDesc] = useState('');
  const [newDishIconCode, setNewDishIconCode] = useState('cooking-pot');
  const [newDishBadge, setNewDishBadge] = useState('MỚI');
  const [newDishImage, setNewDishImage] = useState('');

  // Food State
  const [restaurants, setRestaurants] = useState([]);
  const [selectedRestaurant, setSelectedRestaurant] = useState(null);
  const [foodSearchQuery, setFoodSearchQuery] = useState('');
  const [foodMaxDistanceKm, setFoodMaxDistanceKm] = useState(null);
  const [foodSearchLoading, setFoodSearchLoading] = useState(false);
  const [foodDeliveryPricing, setFoodDeliveryPricing] = useState({
    base_delivery_fee: 15000,
    base_distance_km: 2.0,
    per_km_rate: 4500,
    min_delivery_fee: 15000,
    max_delivery_fee: 60000,
    small_order_threshold: 50000,
    small_order_fee: 0,
    peak_weather_surcharge: 0
  });
  const [cart, setCart] = useState([]);
  const [activeFoodOrder, setActiveFoodOrder] = useState(null);

  // Invoice & Rating State
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [ratingTargetType, setRatingTargetType] = useState('driver');
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [reviewsList, setReviewsList] = useState([
    {
      id: 'rev-01',
      reviewerName: 'Nguyễn Văn A',
      targetType: 'driver',
      targetName: 'Trần Minh Tài',
      stars: 5,
      comment: 'Tài xế lái xe rất an toàn, xe SH êm ái, đúng giờ.',
      time: '10 phút trước',
      refId: 'RIDE-88129'
    },
    {
      id: 'rev-02',
      reviewerName: 'Trần Thị B',
      targetType: 'restaurant',
      targetName: 'Phở Thìn Bờ Hồ',
      stars: 5,
      comment: 'Phở bò tái lăn chuẩn vị Hà Nội, nước dùng nóng hổi thơm phức.',
      time: '1 giờ trước',
      refId: 'ORD-99412'
    }
  ]);

  // Onboarding & Registration States (Role-Specific)
  const [registerPhone, setRegisterPhone] = useState('0901234567');
  // Driver Specific Fields
  const [driverCccd, setDriverCccd] = useState('079201009876');
  const [driverVehicleType, setDriverVehicleType] = useState('BIKE'); // 'BIKE' | 'CAR'
  const [driverLicensePlate, setDriverLicensePlate] = useState('59-X3 888.99');
  const [driverLicenseNumber, setDriverLicenseNumber] = useState('GPLX-790123456');
  const [driverLicenseImageUrl, setDriverLicenseImageUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingDishImage, setUploadingDishImage] = useState(false);
  const [uploadingDriverLicense, setUploadingDriverLicense] = useState(false);
  const avatarFileInputRef = useRef(null);
  const dishFileInputRef = useRef(null);
  const driverLicenseFileInputRef = useRef(null);
  // Merchant Specific Fields
  const [merchantStoreName, setMerchantStoreName] = useState('Cơm Tấm Ba Ghiền - Sài Gòn');
  const [merchantPhone, setMerchantPhone] = useState('0909123456');
  const [deliveryMode, setDeliveryMode] = useState(false);
  const [scheduledRide, setScheduledRide] = useState(false);
  const [deliveryRecipientName, setDeliveryRecipientName] = useState('Trần Thị Bích');
  const [deliveryRecipientPhone, setDeliveryRecipientPhone] = useState('0912 345 678');
  const [deliveryPackageType, setDeliveryPackageType] = useState('Tài liệu / Hóa đơn');
  const [deliveryWeight, setDeliveryWeight] = useState('< 3kg');
  const [deliveryHandDelivery, setDeliveryHandDelivery] = useState(true);
  const [deliveryNotes, setDeliveryNotes] = useState('Giao tận tay, gọi trước khi tới');
  const [scheduleDate, setScheduleDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [scheduleTime, setScheduleTime] = useState(() => {
    const dt = new Date(Date.now() + 30 * 60000);
    return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  });
  const [scheduleNotes, setScheduleNotes] = useState('Đón tại sảnh chính');
  const [scheduleClockNow, setScheduleClockNow] = useState(() => Date.now());
    const [merchantAddress, setMerchantAddress] = useState('84 Đặng Văn Ngữ, Phú Nhuận, TP.HCM');
  const [merchantCuisine, setMerchantCuisine] = useState('RICE');
  const [merchantBankName, setMerchantBankName] = useState('Vietcombank');
  const [merchantBankAccount, setMerchantBankAccount] = useState('0071009988776');
  const [merchantBankOwner, setMerchantBankOwner] = useState('NGUYEN VAN CHU QUAN');
  const [merchantOpenHours, setMerchantOpenHours] = useState('07:00 - 22:30');

  // Driver Operational States (GrabDriver Mode)
  const [driverOnline, setDriverOnline] = useState(true);
  const [driverSoundEnabled, setDriverSoundEnabled] = useState(true);
  const [driverTodayIncome, setDriverTodayIncome] = useState(0);
  const [driverCompletedRidesCount, setDriverCompletedRidesCount] = useState(0);
  const [driverStats, setDriverStats] = useState({
    todayIncome: 0,
    todayCompleted: 0,
    allTimeIncome: 0,
    allTimeCompleted: 0,
    completionRate: 100,
    ratingAvg: null,
    ratingCount: 0
  });
  const [partnerStatsTick, setPartnerStatsTick] = useState(0);
  const [incomingRideOffer, setIncomingRideOffer] = useState(null);
  const [incomingFoodOffer, setIncomingFoodOffer] = useState(null);
  const [activeFoodDelivery, setActiveFoodDelivery] = useState(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpVerifyMessage, setOtpVerifyMessage] = useState('');
  const declinedFoodIdsRef = useRef(new Set());
  const activeFoodDeliveryRef = useRef(null);
  activeFoodDeliveryRef.current = activeFoodDelivery;
  const merchantOrdersRef = useRef([]);

  // Driver Real GPS & Cross-Device Docker Sync States
  const [driverGpsCoord, setDriverGpsCoord] = useState(null); // { lat, lng, accuracy, updatedAt }
  const [driverGpsStatus, setDriverGpsStatus] = useState('IDLE'); // IDLE | LOCATING | ACTIVE | DENIED | UNSUPPORTED
  const [driverGpsError, setDriverGpsError] = useState('');
  const [driverGpsAccuracy, setDriverGpsAccuracy] = useState(null);
  const [liveDriverCoord, setLiveDriverCoord] = useState(null); // Customer tracks real driver GPS over WS/API
  const driverWatchIdRef = useRef(null);
  const lastDriverLocationSyncRef = useRef(0);
  const prevDriverGpsRef = useRef(null);
  const declinedRideIdsRef = useRef(new Set());
  const rideWsRef = useRef(null);
  const customerRideWsMapRef = useRef(new Map());
  const customerRidesRef = useRef(customerRides);
  customerRidesRef.current = customerRides;
  const focusedCustomerRideIdRef = useRef(focusedCustomerRideId);
  focusedCustomerRideIdRef.current = focusedCustomerRideId;
  const ridesPopoverRef = useRef(null);
  const promptedRatingRideIdsRef = useRef(new Set());
  const loadedRidesUserIdRef = useRef(null);
  const driverGpsCoordRef = useRef(driverGpsCoord);
  driverGpsCoordRef.current = driverGpsCoord;
  const currentUserRoleRef = useRef(currentUser?.role);
  currentUserRoleRef.current = currentUser?.role;

  // Merchant Operational States (GrabMerchant Mode)
  const [merchantOnline, setMerchantOnline] = useState(true);
  const [merchantSoundEnabled, setMerchantSoundEnabled] = useState(true);

  // Synchronization refs to prevent stale closures in cross-tab event bus listeners
  const activeRideRef = useRef(activeRide);
  activeRideRef.current = activeRide;
  const rideStageRef = useRef(rideStage);
  rideStageRef.current = rideStage;
  const activeFoodOrderRef = useRef(activeFoodOrder);
  activeFoodOrderRef.current = activeFoodOrder;
  const driverOnlineRef = useRef(driverOnline);
  driverOnlineRef.current = driverOnline;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const restaurantsRef = useRef(restaurants);
  restaurantsRef.current = restaurants;
  const driverSoundEnabledRef = useRef(driverSoundEnabled);
  driverSoundEnabledRef.current = driverSoundEnabled;

  const focusedCustomerRide = customerRides.find((r) => r.ride_id === focusedCustomerRideId) || null;
  const ongoingCustomerRides = customerRides.filter((r) => r.stage !== 'COMPLETED' && r.stage !== 'CANCELLED');

  const getRideStageMeta = (stage) => {
    switch (stage) {
      case 'SEARCHING':
        return { label: 'Đang tìm xe', color: '#2563eb', bg: '#eff6ff' };
      case 'ARRIVING':
        return { label: 'Xe đang đến', color: '#d97706', bg: '#fffbeb' };
      case 'ARRIVED':
        return { label: 'Xe đã đến', color: '#059669', bg: '#ecfdf5' };
      case 'IN_PROGRESS':
        return { label: 'Đang di chuyển', color: '#00b14f', bg: '#dcfce7' };
      case 'COMPLETED':
        return { label: 'Hoàn thành', color: '#0f766e', bg: '#ccfbf1' };
      default:
        return { label: 'Chờ xử lý', color: '#475569', bg: '#f1f5f9' };
    }
  };

  // Restore customer multi-rides on user login/refresh & close sockets on role change
  useEffect(() => {
    const uid = currentUser?.id;
    const role = currentUser?.role;
    if (!uid || role === 'DRIVER' || role === 'RESTAURANT') {
      loadedRidesUserIdRef.current = null;
      customerRideWsMapRef.current.forEach((ws) => {
        try { ws?.close(); } catch (_) {}
      });
      customerRideWsMapRef.current.clear();
      setCustomerRides([]);
      setFocusedCustomerRideId(null);
      setRidesPopoverOpen(false);
      return;
    }

    let restored = [];
    try {
      const raw = localStorage.getItem(`RIDEEAT_CUSTOMER_RIDES_${uid}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const cutoff = Date.now() - 12 * 60 * 60 * 1000;
          restored = parsed.filter(
            (r) => r && r.ride_id && r.stage !== 'CANCELLED' && (!r.createdAt || r.createdAt >= cutoff)
          );
        }
      }
    } catch (_) {}
    loadedRidesUserIdRef.current = uid;
    setCustomerRides(restored);
    setFocusedCustomerRideId(null);
    setRidesPopoverOpen(false);
  }, [currentUser?.id, currentUser?.role]);

  // Persist customer multi-rides per user
  useEffect(() => {
    const uid = currentUser?.id;
    const role = currentUser?.role;
    if (!uid || role === 'DRIVER' || role === 'RESTAURANT') return;
    if (loadedRidesUserIdRef.current !== uid) return;
    try {
      localStorage.setItem(`RIDEEAT_CUSTOMER_RIDES_${uid}`, JSON.stringify(customerRides));
    } catch (_) {}
  }, [customerRides, currentUser?.id, currentUser?.role]);

  // Close header rides popover on outside click
  useEffect(() => {
    if (!ridesPopoverOpen) return;
    const handleOutsideClick = (e) => {
      if (ridesPopoverRef.current && !ridesPopoverRef.current.contains(e.target)) {
        setRidesPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [ridesPopoverOpen]);

  // Customer <-> Driver Live Ride Chat States & Helpers
  const [chatModalRide, setChatModalRide] = useState(null);
  const [rideChatsMap, setRideChatsMap] = useState({});
  const [unreadChatMap, setUnreadChatMap] = useState({});
  const [chatDraft, setChatDraft] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const chatModalRideRef = useRef(chatModalRide);
  chatModalRideRef.current = chatModalRide;
  const driverRideWsRef = useRef(null);
  const chatListEndRef = useRef(null);
  const [customerLiveGps, setCustomerLiveGps] = useState(null);
  const customerWatchIdRef = useRef(null);
  const lastCustomerLocationSyncRef = useRef(0);
  const ongoingCustomerRidesRef = useRef([]);
  ongoingCustomerRidesRef.current = ongoingCustomerRides;

  const appendRideChatMessage = (rideId, msg) => {
    if (!rideId || !msg || !msg.content) return;
    const normalized = {
      id: msg.id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ride_id: msg.ride_id || rideId,
      sender_id: msg.sender_id || '',
      sender_role: String(msg.sender_role || 'CUSTOMER').toUpperCase(),
      sender_name: msg.sender_name || 'Người dùng',
      content: msg.content,
      created_at: msg.created_at || new Date().toISOString()
    };

    let wasAdded = false;
    setRideChatsMap((prev) => {
      const existing = prev[rideId] || [];
      if (existing.some((m) => m.id === normalized.id)) return prev;
      wasAdded = true;
      return { ...prev, [rideId]: [...existing, normalized] };
    });

    const myRole = String(currentUserRoleRef.current || 'CUSTOMER').toUpperCase();
    const myId = currentUserRef.current?.id || '';
    const isFromSelf =
      (myId && normalized.sender_id === myId && normalized.sender_role === myRole) ||
      (normalized.sender_role === myRole && myRole !== 'ADMIN');
    if (wasAdded && !isFromSelf && chatModalRideRef.current?.rideId !== rideId) {
      setUnreadChatMap((prev) => ({ ...prev, [rideId]: (prev[rideId] || 0) + 1 }));
      playSoundChime('DRIVER');
    }
  };

  const handleOpenRideChat = async (rideCtx) => {
    if (!rideCtx?.rideId) return;
    setChatModalRide(rideCtx);
    setChatDraft('');
    setUnreadChatMap((prev) => ({ ...prev, [rideCtx.rideId]: 0 }));
    try {
      const res = await apiRegistry.ride.getRideMessages(rideCtx.rideId);
      const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
      if (list.length > 0) {
        setRideChatsMap((prev) => {
          const cur = prev[rideCtx.rideId] || [];
          const seen = new Set(cur.map((m) => m.id));
          const merged = [...cur];
          list.forEach((m) => {
            if (m && !seen.has(m.id)) {
              seen.add(m.id);
              merged.push(m);
            }
          });
          return { ...prev, [rideCtx.rideId]: merged };
        });
      }
    } catch (_) {}
  };

  const handleSendRideChat = async (customText = null) => {
    if (!chatModalRide?.rideId || chatSending) return;
    const text = String(customText ?? chatDraft).trim();
    if (!text) return;

    if (customText === null) setChatDraft('');
    setChatSending(true);
    try {
      const myRole = String(currentUser?.role || 'CUSTOMER').toUpperCase();
      const sent = await apiRegistry.ride.sendRideMessage(chatModalRide.rideId, {
        content: text,
        senderName: currentUser?.name || (myRole === 'DRIVER' ? 'Tài xế RideEat' : 'Khách hàng'),
        senderRole: myRole,
        senderId: currentUser?.id || 'user'
      });
      const msgObj = {
        id: sent?.id || `msg-${Date.now()}`,
        ride_id: chatModalRide.rideId,
        sender_id: sent?.sender_id || currentUser?.id || 'user',
        sender_role: sent?.sender_role || myRole,
        sender_name: sent?.sender_name || currentUser?.name || 'Bạn',
        content: sent?.content || text,
        created_at: sent?.created_at || new Date().toISOString()
      };
      appendRideChatMessage(chatModalRide.rideId, msgObj);
      soaEventBus.publish('RIDE_CHAT_MESSAGE', {
        rideId: chatModalRide.rideId,
        message: msgObj
      });
    } catch (err) {
      alert(`Không gửi được tin nhắn: ${err?.message || 'Vui lòng thử lại.'}`);
      if (customText === null) setChatDraft(text);
    } finally {
      setChatSending(false);
    }
  };

  useEffect(() => {
    if (!chatModalRide?.rideId) return;
    const t = setTimeout(() => {
      chatListEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
    return () => clearTimeout(t);
  }, [chatModalRide?.rideId, (rideChatsMap[chatModalRide?.rideId] || []).length]);
  const merchantSoundEnabledRef = useRef(merchantSoundEnabled);
  merchantSoundEnabledRef.current = merchantSoundEnabled;
  const isSimulationModeRef = useRef(isSimulationMode);
  isSimulationModeRef.current = isSimulationMode;
  const [merchantTodayRevenue, setMerchantTodayRevenue] = useState(0);
  const [merchantCompletedOrdersCount, setMerchantCompletedOrdersCount] = useState(0);
  const [merchantStats, setMerchantStats] = useState({
    todayRevenue: 0,
    todayGross: 0,
    todayCompleted: 0,
    allTimeRevenue: 0,
    allTimeGross: 0,
    allTimeCompleted: 0,
    completionRate: 100,
    ratingAvg: null,
    ratingCount: 0
  });
  const [menuStockStatus, setMenuStockStatus] = useState({}); // { [dishId]: boolean }
  const [merchantFilterStatus, setMerchantFilterStatus] = useState('ALL'); // ALL | CONFIRMED | PREPARING | READY | DELIVERED
  const [merchantOrders, setMerchantOrders] = useState([]);
  merchantOrdersRef.current = merchantOrders;

  // Keep incoming ride offer open until driver explicitly accepts or declines (no auto-cancel countdown)

  // Driver Accept Ride Offer (Atomic Backend Accept + Approach Polyline + Real GPS Sync)
  const handleAcceptRideOffer = async () => {
    if (!incomingRideOffer) return;
    const offer = incomingRideOffer;
    const drvCat = currentUser?.vehicleCategory || normalizeDriverVehicleCat(currentUser?.vehicleType) || 'BIKE';
    const rideCat = normalizeDriverVehicleCat(offer.vehicleCode) || 'BIKE';
    if (drvCat === 'BIKE' && rideCat !== 'BIKE') {
      alert('⚠️ Tài xế xe máy chỉ được nhận cuốc xe máy.');
      setIncomingRideOffer(null);
      return;
    }
    if (drvCat === 'CAR' && rideCat !== 'CAR') {
      alert('⚠️ Tài xế ô tô chỉ được nhận cuốc ô tô (4 chỗ, 7 chỗ, Luxury).');
      setIncomingRideOffer(null);
      return;
    }
    let acceptResp = null;

    if (offer.fromBackend && !String(offer.rideId || '').startsWith('RIDE-')) {
      try {
        acceptResp = await apiRegistry.ride.acceptRide(offer.rideId, currentUser?.id, driverGpsCoordRef.current);
      } catch (err) {
        setIncomingRideOffer(null);
        declinedRideIdsRef.current.add(offer.rideId);
        alert(`⚠️ Không thể nhận cuốc xe: ${err?.message || 'Cuốc xe đã có tài xế khác nhận hoặc bị hủy.'}`);
        return;
      }
    }

    setIncomingRideOffer(null);
    const assignedDriver = {
      id: currentUser?.id || 'demo-driver-001',
      name: currentUser?.name || 'Trần Minh Tài',
      plate: currentUser?.licensePlate || '59-X3 888.99',
      vehicle: currentUser?.vehicleType || 'Honda SH 150i ABS',
      rating: 4.98
    };
    const pickupPoint = {
      lat: offer.pickupLat || 10.7726,
      lng: offer.pickupLng || 106.698
    };
    const dropoffPoint = {
      lat: offer.dropoffLat || 10.795,
      lng: offer.dropoffLng || 106.7218
    };
    const driverOrigin = driverGpsCoordRef.current
      ? { lat: driverGpsCoordRef.current.lat, lng: driverGpsCoordRef.current.lng }
      : { lat: pickupPoint.lat + 0.0028, lng: pickupPoint.lng + 0.002 };

    // Push driver's real GPS immediately upon accepting so customer sees driver's live pin right away
    if (offer.fromBackend && driverGpsCoordRef.current) {
      lastDriverLocationSyncRef.current = Date.now();
      apiRegistry.ride
        .updateRideLocation(offer.rideId, {
          latitude: driverGpsCoordRef.current.lat,
          longitude: driverGpsCoordRef.current.lng,
          heading: driverBearing || 0,
          speedKmh: 0
        })
        .catch(() => {});
    }

    // Calculate approach route from driver's current GPS to pickup + trip route
    apiRegistry.map
      .calculateApproachRoute(driverOrigin, pickupPoint, offer.vehicleCode || 'BIKE')
      .then((res) => {
        if (res?.polyline?.length) {
          setApproachPolyline(res.polyline);
          setApproachStep(0);
        }
      })
      .catch(() => {});

    apiRegistry.map
      .calculateRoute(pickupPoint, dropoffPoint, offer.vehicleCode || 'BIKE')
      .then((res) => {
        if (res?.polyline?.length) setRouteInfo(res);
      })
      .catch(() => {});

    const scheduledAtVal = offer.scheduledAt || acceptResp?.scheduled_at || null;
    const scheduledLabelVal =
      offer.scheduledLabel ||
      (scheduledAtVal ? new Date(scheduledAtVal).toLocaleString('vi-VN') : null);

    setActiveRide({
      ride_id: offer.rideId,
      pickupName: offer.pickupName,
      dropoffName: offer.dropoffName,
      pickupLat: pickupPoint.lat,
      pickupLng: pickupPoint.lng,
      customerLat: acceptResp?.customer_lat ?? offer.customerLat ?? pickupPoint.lat,
      customerLng: acceptResp?.customer_lng ?? offer.customerLng ?? pickupPoint.lng,
      dropoffLat: dropoffPoint.lat,
      dropoffLng: dropoffPoint.lng,
      fare: offer.fare,
      state: 'ARRIVING',
      fromBackend: Boolean(offer.fromBackend),
      otp_code: offer.otpCode || Math.floor(1000 + Math.random() * 9000).toString(),
      customerName: offer.customerName,
      customerPhone: offer.customerPhone,
      distanceKm: offer.distanceKm,
      vehicleCode: offer.vehicleCode,
      scheduledAt: scheduledAtVal,
      scheduledLabel: scheduledLabelVal,
      scheduleNotes: offer.scheduleNotes || null,
      handoverRequested: false,
      handoverReason: null,
      driver: assignedDriver
    });
    setRideStage('ARRIVING');
    setOtpVerifyMessage('');
    if (driverSoundEnabled) {
      playSoundChime('DRIVER');
    }
    // Broadcast real-time driver acceptance + live coordinate to local tabs as well
    soaEventBus.publish('RIDE_ACCEPTED', {
      rideId: offer.rideId,
      driver: assignedDriver,
      driverLat: driverOrigin.lat,
      driverLng: driverOrigin.lng,
      otpCode: offer.otpCode,
      scheduledAt: scheduledAtVal
    });
  };

  const handleDeclineRideOffer = () => {
    if (incomingRideOffer?.rideId) {
      declinedRideIdsRef.current.add(incomingRideOffer.rideId);
    }
    setIncomingRideOffer(null);
  };

  // Driver Simulate Incoming Ride (Testing Button)
  const handleSimulateIncomingRide = () => {
    if (!driverOnline) {
      alert('Vui lòng bật trạng thái Trực Tuyến trước khi nhận cuốc xe!');
      return;
    }
    setIncomingRideOffer({
      rideId: `RIDE-${Date.now().toString().slice(-5)}`,
      pickupName: 'Chợ Bến Thành, Quận 1',
      dropoffName: 'Vinhomes Landmark 81, Bình Thạnh',
      fare: 32000,
      customerFare: 40000,
      distanceKm: 4.8,
      customerName: 'Nguyễn Văn A',
      customerPhone: '0901***888',
      vehicleCode: currentUser?.vehicleType || 'BIKE',
      paymentMethod: 'WALLET',
      fromBackend: false
    });
    if (driverSoundEnabled) {
      playSoundChime('DRIVER');
    }
  };

  const getScheduledRemainingMs = (scheduledAt) => {
    if (!scheduledAt) return 0;
    const targetMs = new Date(scheduledAt).getTime();
    if (Number.isNaN(targetMs)) return 0;
    return Math.max(0, targetMs - scheduleClockNow);
  };

  const formatCountdownText = (ms) => {
    const totalSec = Math.max(1, Math.ceil(ms / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) return `${hrs}g ${String(mins).padStart(2, '0')}p ${String(secs).padStart(2, '0')}s`;
    return `${String(mins).padStart(2, '0')}p ${String(secs).padStart(2, '0')}s`;
  };

  // Driver Step-by-Step Dispatch Workflow (Syncs to Backend ride-service when in Live Docker Mode)
  const handleDriverAdvanceTrip = async () => {
    if (!activeRide) return;
    if (activeRide.state === 'ARRIVING' || activeRide.state === 'ARRIVED') {
      if (activeRide.handoverRequested) {
        setOtpVerifyMessage('⚠️ Chuyến đang chờ tài xế khác nhận thay. Hãy bấm "Giữ lại cuốc" nếu muốn tiếp tục đón khách.');
        return;
      }
      const remMs = getScheduledRemainingMs(activeRide.scheduledAt);
      if (remMs > 0) {
        setOtpVerifyMessage(`⏳ Chưa đến giờ hẹn đón! Còn ${formatCountdownText(remMs)} mới được báo Đã tới điểm đón / Đón khách.`);
        return;
      }
    }
    if (activeRide.state === 'ARRIVING') {
      if (activeRide.fromBackend || !isSimulationMode) {
        try {
          await apiRegistry.ride.arriveRide(activeRide.ride_id);
        } catch (err) {
          setOtpVerifyMessage(`⏳ ${err?.message || 'Chưa thể báo đã đến nơi.'}`);
          return;
        }
      }
      setActiveRide((prev) => ({ ...prev, state: 'ARRIVED' }));
      setRideStage('ARRIVED');
      setOtpVerifyMessage('📍 Đã báo tới điểm đón! Chờ khách lên xe để bắt đầu chuyến.');
      soaEventBus.publish('RIDE_STAGE_CHANGED', {
        rideId: activeRide.ride_id,
        stage: 'ARRIVED'
      });
    } else if (activeRide.state === 'ARRIVED') {
      if (activeRide.fromBackend || !isSimulationMode) {
        try {
          await apiRegistry.ride.startRide(activeRide.ride_id, null);
        } catch (err) {
          setOtpVerifyMessage(`❌ ${err?.message || 'Không thể bắt đầu chuyến đi. Vui lòng thử lại.'}`);
          return;
        }
      }
      setActiveRide((prev) => ({ ...prev, state: 'IN_PROGRESS' }));
      setRideStage('IN_PROGRESS');
      setOtpVerifyMessage('✅ Đón khách thành công! Đang di chuyển theo lộ trình.');
      soaEventBus.publish('RIDE_STAGE_CHANGED', {
        rideId: activeRide.ride_id,
        stage: 'IN_PROGRESS'
      });
    } else if (activeRide.state === 'IN_PROGRESS') {
      if (activeRide.fromBackend || !isSimulationMode) {
        try {
          await apiRegistry.ride.completeRide(activeRide.ride_id);
        } catch (err) {
          alert(`⚠️ Lỗi hoàn thành chuyến trên máy chủ: ${err?.message || 'Vui lòng thử lại'}`);
          return;
        }
      }
      const earned = activeRide.fare || 32000;
      setActiveRide((prev) => ({ ...prev, state: 'COMPLETED' }));
      setRideStage('COMPLETED');
      if (isSimulationMode) {
        setDriverTodayIncome((prev) => prev + earned);
        setDriverCompletedRidesCount((prev) => prev + 1);
        setWalletBalance((prev) => prev + earned);
        const txn = {
          transaction_id: `TXN-${Date.now().toString().slice(-6)}`,
          invoice_number: `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`,
          amount: earned,
          type: 'CREDIT',
          method: 'WALLET',
          description: `Thu nhập cuốc xe #${activeRide.ride_id}`,
          timestamp: new Date().toLocaleTimeString('vi-VN')
        };
        setTransactions((prev) => [txn, ...prev]);
      } else {
        setPartnerStatsTick((t) => t + 1);
        if (currentUser?.id) syncBackendWallet(currentUser.id);
      }
      if (driverSoundEnabled) {
        playSoundChime('DRIVER');
      }
      soaEventBus.publish('RIDE_STAGE_CHANGED', {
        rideId: activeRide.ride_id,
        stage: 'COMPLETED'
      });
      setTimeout(() => {
        setActiveRide(null);
        setRideStage('IDLE');
        setOtpVerifyMessage('');
        setOtpInput('');
      }, 3500);
    }
  };

  // Driver Requests Cancel / Reject / Handover on Accepted Ride
  const handleDriverCancelActiveRide = async () => {
    if (!activeRide) return;
    const isScheduled = Boolean(activeRide.scheduledAt);
    if (activeRide.fromBackend || !isSimulationMode) {
      try {
        const res = await apiRegistry.ride.cancelRide(
          activeRide.ride_id,
          isScheduled ? 'Tài xế bận, xin nhượng chuyến đặt lịch' : 'Tài xế từ chối chuyến'
        );
        if (res?.handover_requested || isScheduled) {
          if (res?.driver_id && res.driver_id !== currentUser?.id && !res?.handover_requested) {
            setActiveRide(null);
            setRideStage('IDLE');
            setOtpVerifyMessage('');
            alert(`🔄 Đã tự động chuyển chuyến đặt lịch sang tài xế tối ưu khác (${res.driver_id}).`);
            return;
          }
          setActiveRide((prev) =>
            prev
              ? {
                  ...prev,
                  handoverRequested: true,
                  handoverReason: res?.handover_reason || 'Tài xế bận, xin nhượng chuyến đặt lịch'
                }
              : prev
          );
          setOtpVerifyMessage('⏳ Đã gửi yêu cầu hủy lịch: cần chờ tài xế khác nhận thay chuyến này thì bạn mới được hủy!');
          return;
        }
        setActiveRide(null);
        setRideStage('IDLE');
        setOtpVerifyMessage('');
        if (res?.driver_id && res.driver_id !== currentUser?.id) {
          alert(`🔄 Đã chuyển cuốc xe tự động sang tài xế tối ưu kế tiếp (${res.driver_id}).`);
        } else if (String(res?.status || '').toLowerCase() === 'searching') {
          alert('🔄 Đã trả chuyến về hàng đợi tự động tìm tài xế kế tiếp cho khách (không hủy đơn của khách).');
        }
        return;
      } catch (err) {
        alert(`⚠️ Không thể từ chối/chuyển chuyến: ${err?.message || 'Vui lòng thử lại.'}`);
        return;
      }
    } else if (isScheduled) {
      setActiveRide((prev) =>
        prev
          ? {
              ...prev,
              handoverRequested: true,
              handoverReason: 'Tài xế bận, xin nhượng chuyến đặt lịch'
            }
          : prev
      );
      setOtpVerifyMessage('⏳ Chuyến đặt lịch đang chờ tài xế khác nhận thay.');
      return;
    }
    setActiveRide(null);
    setRideStage('IDLE');
    setOtpVerifyMessage('');
  };

  const handleDriverWithdrawHandover = async () => {
    if (!activeRide) return;
    if (activeRide.fromBackend || !isSimulationMode) {
      try {
        await apiRegistry.ride.cancelDriverHandover(activeRide.ride_id);
      } catch (err) {
        alert(`⚠️ Không thể hủy yêu cầu nhượng chuyến: ${err?.message || 'Vui lòng thử lại.'}`);
        return;
      }
    }
    setActiveRide((prev) =>
      prev ? { ...prev, handoverRequested: false, handoverReason: null } : prev
    );
    setOtpVerifyMessage('✅ Đã giữ lại chuyến đặt lịch này.');
  };

  // Merchant Simulate Incoming Food Order (Testing Button)
  const handleSimulateMerchantOrder = () => {
    if (!merchantOnline) {
      alert('Quán đang đóng cửa! Vui lòng bật mở quán trước khi nhận đơn.');
      return;
    }
    const sampleItems = selectedRestaurant?.menu?.slice(0, 2).map((m) => ({
      name: m.name,
      qty: 1,
      price: m.price
    })) || [
      { name: 'Phở Bò Tái Lăn Đặc Biệt', qty: 1, price: 65000 },
      { name: 'Trà thảo mộc thanh nhiệt', qty: 1, price: 20000 }
    ];
    const total = sampleItems.reduce((s, i) => s + i.price * i.qty, 0);
    const newOrder = {
      orderId: `ORD-${Date.now().toString().slice(-5)}`,
      restaurantName: currentUser?.name || 'Phở Thìn Bờ Hồ - Chi Nhánh Q.1',
      restaurantAddress: currentUser?.address || '120 Nguyễn Thị Minh Khai, Quận 1, TP.HCM',
      deliveryAddress: 'Vinhomes Landmark 81, Bình Thạnh, TP.HCM',
      customerName: 'Hoàng Anh Tuấn',
      customerPhone: '0938***777',
      orderTime: 'Vừa xong',
      status: 'CONFIRMED',
      prepMinutes: 12,
      deliveryFee: 15000,
      pickupPin: Math.floor(1000 + Math.random() * 9000).toString(),
      shipper: null,
      items: sampleItems,
      total
    };
    setMerchantOrders((prev) => [newOrder, ...prev]);
    if (isSimulationMode) {
      setMerchantTodayRevenue((prev) => prev + total);
    }
    if (merchantSoundEnabled) {
      playSoundChime('MERCHANT');
    }
  };

  // Merchant Kanban State Transition (Triggers Backend + Broadcasts to Customer & Driver)
  const handleUpdateOrderStatus = async (orderId, nextStatus) => {
    const targetOrder = merchantOrdersRef.current.find((o) => o.orderId === orderId);

    if (targetOrder?.fromBackend || !isSimulationMode) {
      try {
        if (nextStatus === 'CONFIRMED') {
          await apiRegistry.food.confirmOrder(orderId);
        } else if (nextStatus === 'PREPARING') {
          await apiRegistry.food.prepareOrder(orderId);
        }
      } catch (err) {
        console.warn('Backend food order transition notice:', err?.message || err);
        alert(`⚠️ Không thể cập nhật trạng thái đơn: ${err?.message || 'Vui lòng thử lại.'}`);
        return;
      }
    }

    setMerchantOrders((prev) =>
      prev.map((o) => {
        if (o.orderId === orderId) {
          if (nextStatus === 'DELIVERED' && o.status !== 'DELIVERED') {
            if (isSimulationMode) {
              setMerchantCompletedOrdersCount((c) => c + 1);
              setMerchantTodayRevenue((prev) => prev + Math.round((o.subtotal || o.total || 0) * 0.9));
              setWalletBalance((wb) => wb + Math.round((o.subtotal || o.total || 0) * 0.9));
              const txn = {
                transaction_id: `TXN-${Date.now().toString().slice(-6)}`,
                invoice_number: `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`,
                amount: Math.round((o.subtotal || o.total || 0) * 0.9),
                type: 'CREDIT',
                method: 'WALLET',
                description: `Doanh thu đơn hàng #${orderId}`,
                timestamp: new Date().toLocaleTimeString('vi-VN')
              };
              setTransactions((txs) => [txn, ...txs]);
            } else {
              setPartnerStatsTick((t) => t + 1);
              if (currentUser?.id) syncBackendWallet(currentUser.id);
            }
          }
          return { ...o, status: nextStatus };
        }
        return o;
      })
    );

    // Broadcast real-time status update to customer & driver tabs
    soaEventBus.publish('FOOD_ORDER_STATE_CHANGED', {
      orderId,
      nextStatus
    });
  };

  // Driver Food Delivery Handlers (3-Role Concurrent GrabFood Workflow)
  const handleAcceptFoodOffer = async () => {
    if (!incomingFoodOffer) return;
    const drvCat = currentUser?.vehicleCategory || normalizeDriverVehicleCat(currentUser?.vehicleType) || 'BIKE';
    if (drvCat === 'CAR') {
      alert('⚠️ Tài xế ô tô chỉ được nhận cuốc chở khách ô tô, không được phép nhận đơn giao đồ ăn.');
      setIncomingFoodOffer(null);
      return;
    }
    const offer = incomingFoodOffer;
    let acceptResp = null;

    if (offer.fromBackend || !isSimulationMode) {
      try {
        acceptResp = await apiRegistry.food.acceptFoodDelivery(offer.orderId, currentUser?.id);
      } catch (err) {
        setIncomingFoodOffer(null);
        declinedFoodIdsRef.current.add(offer.orderId);
        alert(`⚠️ Không thể nhận đơn giao món: ${err?.message || 'Đơn đã có tài xế khác nhận.'}`);
        return;
      }
    }

    const assignedShipper = {
      id: currentUser?.id || 'demo-driver-001',
      name: currentUser?.name || 'Trần Minh Tài',
      phone: currentUser?.phone || '0988***456',
      plate: currentUser?.licensePlate || '59-X3 888.99'
    };

    const backendStatus = String(acceptResp?.status || offer.backendStatus || 'pending').toLowerCase();
    const initialDriverState =
      backendStatus === 'delivering'
        ? 'PICKED_UP'
        : backendStatus === 'preparing'
        ? 'READY'
        : 'WAITING_KITCHEN';

    setIncomingFoodOffer(null);
    setActiveFoodDelivery({
      ...offer,
      state: initialDriverState,
      backendStatus,
      pickedUp: backendStatus === 'delivering',
      driver: assignedShipper
    });
    if (driverSoundEnabled) {
      playSoundChime('DRIVER');
    }
    soaEventBus.publish('FOOD_ORDER_STATE_CHANGED', {
      orderId: offer.orderId,
      nextStatus: backendStatus === 'delivering' ? 'DELIVERING' : null,
      shipper: assignedShipper
    });
  };

  const handleDeclineFoodOffer = () => {
    if (incomingFoodOffer?.orderId) {
      declinedFoodIdsRef.current.add(incomingFoodOffer.orderId);
    }
    setIncomingFoodOffer(null);
  };

  const handlePickupFoodDelivery = async () => {
    if (!activeFoodDelivery) return;
    const order = activeFoodDelivery;
    if (order.fromBackend || !isSimulationMode) {
      try {
        await apiRegistry.food.pickupFoodDelivery(order.orderId);
      } catch (err) {
        alert(`⚠️ Chưa thể lấy món: ${err?.message || 'Quán cần xác nhận đã làm món xong trước khi tài xế lấy món.'}`);
        return;
      }
    }
    setActiveFoodDelivery((prev) => (prev ? { ...prev, state: 'PICKED_UP', pickedUp: true, backendStatus: 'delivering' } : prev));
    if (driverSoundEnabled) {
      playSoundChime('DRIVER');
    }
    soaEventBus.publish('FOOD_ORDER_STATE_CHANGED', {
      orderId: order.orderId,
      nextStatus: 'DELIVERING',
      shipper: order.driver
    });
  };

  const handleDriverRejectFoodDelivery = async () => {
    if (!activeFoodDelivery) return;
    const order = activeFoodDelivery;
    if (order.fromBackend || !isSimulationMode) {
      try {
        const res = await apiRegistry.food.cancelOrder(order.orderId, 'Tài xế từ chối đơn giao đồ ăn');
        if (res?.driver_id && res.driver_id !== currentUser?.id) {
          alert(`🔄 Đã chuyển đơn giao đồ ăn tự động sang tài xế kế tiếp (${res.driver_id}).`);
        } else {
          alert('🔄 Đã trả đơn về hàng đợi tìm tài xế kế tiếp (quán vẫn giữ đơn cho khách).');
        }
      } catch (err) {
        alert(`⚠️ Không thể từ chối đơn giao đồ ăn: ${err?.message || 'Vui lòng thử lại.'}`);
        return;
      }
    }
    if (order.orderId) {
      declinedFoodIdsRef.current.add(order.orderId);
    }
    setActiveFoodDelivery(null);
  };

  const handleCompleteFoodDelivery = async () => {
    if (!activeFoodDelivery) return;
    const order = activeFoodDelivery;

    if (order.fromBackend || !isSimulationMode) {
      try {
        await apiRegistry.food.completeFoodDelivery(order.orderId);
      } catch (err) {
        alert(`⚠️ Lỗi hoàn thành giao món trên máy chủ: ${err?.message || 'Vui lòng thử lại.'}`);
        return;
      }
    }

    const deliveryIncome = Math.round((order.deliveryFee || 15000) * 0.9);
    setActiveFoodDelivery((prev) => (prev ? { ...prev, state: 'DELIVERED', pickedUp: true } : prev));
    if (isSimulationMode) {
      setDriverTodayIncome((prev) => prev + deliveryIncome);
      setDriverCompletedRidesCount((prev) => prev + 1);
      setWalletBalance((prev) => prev + deliveryIncome);
      const txn = {
        transaction_id: `TXN-${Date.now().toString().slice(-6)}`,
        invoice_number: `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        amount: deliveryIncome,
        type: 'CREDIT',
        method: 'WALLET',
        description: `Thù lao giao đơn GrabFood #${order.orderId}`,
        timestamp: new Date().toLocaleTimeString('vi-VN')
      };
      setTransactions((prev) => [txn, ...prev]);
    } else {
      setPartnerStatsTick((t) => t + 1);
      if (currentUser?.id) syncBackendWallet(currentUser.id);
    }

    if (driverSoundEnabled) {
      playSoundChime('DRIVER');
    }
    soaEventBus.publish('FOOD_ORDER_STATE_CHANGED', {
      orderId: order.orderId,
      nextStatus: 'DELIVERED',
      shipper: order.driver
    });

    setTimeout(() => {
      setActiveFoodDelivery(null);
    }, 3500);
  };

  // Merchant Stock Toggle
  const handleToggleDishStock = async (dishId, restaurantId = null) => {
    const currentlyAvailable = menuStockStatus[dishId] !== false;
    const nextAvailable = !currentlyAvailable;
    const targetRestId = restaurantId || selectedRestaurant?.id;

    const applyLocalStock = (avail) => {
      setMenuStockStatus((prev) => ({
        ...prev,
        [dishId]: avail
      }));
      setRestaurants((prev) =>
        prev.map((r) => ({
          ...r,
          menu: (r.menu || []).map((d) =>
            d.id === dishId ? { ...d, isAvailable: avail } : d
          )
        }))
      );
      setSelectedRestaurant((prev) =>
        prev
          ? {
              ...prev,
              menu: (prev.menu || []).map((d) =>
                d.id === dishId ? { ...d, isAvailable: avail } : d
              )
            }
          : prev
      );
    };

    applyLocalStock(nextAvailable);

    if (targetRestId && !isSimulationMode) {
      try {
        await apiRegistry.food.updateMenuItem(targetRestId, dishId, { isAvailable: nextAvailable });
      } catch (err) {
        applyLocalStock(currentlyAvailable);
        alert(`⚠️ Không thể cập nhật trạng thái món: ${err?.message || 'Vui lòng thử lại.'}`);
        return;
      }
    }

    soaEventBus.publish('FOOD_MENU_STOCK_CHANGED', {
      restaurantId: targetRestId,
      dishId,
      isAvailable: nextAvailable
    });
  };

  // Merchant Add New Dish to Menu
  const handleAddNewDish = async (e) => {
    e.preventDefault();
    if (!newDishName.trim()) {
      alert('Vui lòng nhập tên món ăn!');
      return;
    }
    const priceNum = parseInt(newDishPrice, 10);
    if (isNaN(priceNum) || priceNum <= 0) {
      alert('Đơn giá món ăn phải lớn hơn 0đ!');
      return;
    }

    const newDishId = `dish-custom-${Date.now().toString().slice(-6)}`;
    const defaultImgMap = {
      'cooking-pot': 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=600&q=80',
      'soup': 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=600&q=80',
      'drumstick': 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=600&q=80',
      'beef': 'https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?auto=format&fit=crop&w=600&q=80',
      'fish': 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80',
      'sandwich': 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80',
      'salad': 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=80',
      'coffee': 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80',
      'cup-soda': 'https://images.unsplash.com/photo-1558857563-b37df2dd4364?auto=format&fit=crop&w=600&q=80'
    };
    const dishImageUrl = newDishImage.trim() || defaultImgMap[newDishIconCode] || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80';

    let finalDishId = newDishId;
    if (selectedRestaurant?.id && !isSimulationMode) {
      try {
        const savedDish = await apiRegistry.food.addMenuItem(selectedRestaurant.id, {
          name: newDishName.trim(),
          description: newDishDesc.trim() || 'Món ăn đặc sản thơm ngon chế biến từ nguyên liệu tươi trong ngày',
          price: priceNum,
          category: selectedRestaurant.category || 'Main',
          imageUrl: dishImageUrl
        });
        if (savedDish?.id) {
          finalDishId = savedDish.id;
        }
      } catch (_) {}
    }

    const createdDish = {
      id: finalDishId,
      name: newDishName.trim(),
      price: priceNum,
      calories: parseInt(newDishCalories, 10) || 450,
      prepTime: parseInt(newDishPrepTime, 10) || 12,
      desc: newDishDesc.trim() || 'Món ăn đặc sản thơm ngon chế biến từ nguyên liệu tươi trong ngày',
      iconCode: newDishIconCode || 'cooking-pot',
      badge: newDishBadge === 'NONE' ? null : newDishBadge,
      image: dishImageUrl
    };

    // Update restaurants list & selected restaurant
    setRestaurants((prev) =>
      prev.map((r) => {
        if (r.id === selectedRestaurant?.id) {
          return {
            ...r,
            menu: [createdDish, ...r.menu]
          };
        }
        return r;
      })
    );

    setSelectedRestaurant((prev) =>
      prev ? { ...prev, menu: [createdDish, ...prev.menu] } : prev
    );

    // Default stock status: in-stock
    setMenuStockStatus((prev) => ({
      ...prev,
      [finalDishId]: true
    }));

    // Reset fields & close modal
    setNewDishName('');
    setNewDishPrice('65000');
    setNewDishCalories('520');
    setNewDishPrepTime('15');
    setNewDishDesc('');
    setNewDishIconCode('cooking-pot');
    setNewDishBadge('MỚI');
    setNewDishImage('');
    setShowAddDishModal(false);

    alert(`✅ Đã thêm món "${createdDish.name}" vào thực đơn thành công! Khách hàng có thể đặt món ngay bây giờ.`);
  };

  // Cloudinary Upload Handlers (Avatar, Dish Photo & Driver License GPLX)
  const handleUploadAvatar = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const uploaded = await uploadImageToCloud(file, 'avatars');
      setCurrentUser((prev) => (prev ? { ...prev, photoURL: uploaded.url } : prev));
      if (!isSimulationMode) {
        await apiRegistry.user
          .updateMyProfile({ fullName: currentUser?.name, avatarUrl: uploaded.url })
          .catch(() => {});
      }
    } catch (err) {
      alert(`⚠️ ${err?.message || 'Không thể tải ảnh đại diện lên Cloudinary.'}`);
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleUploadDishImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDishImage(true);
    try {
      const uploaded = await uploadImageToCloud(file, 'dishes');
      setNewDishImage(uploaded.url);
    } catch (err) {
      alert(`⚠️ ${err?.message || 'Không thể tải ảnh món ăn lên Cloudinary.'}`);
    } finally {
      setUploadingDishImage(false);
      e.target.value = '';
    }
  };

  const handleUploadDriverLicense = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDriverLicense(true);
    try {
      const uploaded = await uploadImageToCloud(file, 'licenses');
      setDriverLicenseImageUrl(uploaded.url);
      setCurrentUser((prev) => (prev ? { ...prev, licenseImageUrl: uploaded.url } : prev));
      if (!isSimulationMode && currentUser) {
        await apiRegistry.user
          .registerDriver({
            userId: currentUser.id,
            vehicleType: currentUser.vehicleType || driverVehicleType || 'BIKE',
            licensePlate: currentUser.licensePlate || driverLicensePlate || '59-X3 888.99',
            licenseImageUrl: uploaded.url
          })
          .catch(() => {});
      }
    } catch (err) {
      alert(`⚠️ ${err?.message || 'Không thể tải ảnh GPLX lên Cloudinary.'}`);
    } finally {
      setUploadingDriverLicense(false);
      e.target.value = '';
    }
  };

  // Admin Logs
  const [eventLogs, setEventLogs] = useState([]);

  // Floating Gemini AI Assistant State
  const [aiOpen, setAiOpen] = useState(false);
  const [showAiKeyModal, setShowAiKeyModal] = useState(false);
  const DEFAULT_KEY_B64 = 'QUl6YVN5REZ2dHlZdy1UTWk1alpHeTR5ODhNc0JFUldqNnBBY2xj';
  const getInitialKey = () => {
    return (
      import.meta.env.VITE_GEMINI_API_KEY ||
      localStorage.getItem('RIDEEAT_GEMINI_KEY') ||
      atob(DEFAULT_KEY_B64)
    );
  };
  const [aiKey, setAiKey] = useState(getInitialKey);
  const [keyInput, setKeyInput] = useState(aiKey);
  const [keyTestStatus, setKeyTestStatus] = useState(null); // null | 'TESTING' | 'SUCCESS' | 'ERROR'
  const [keyTestMsg, setKeyTestMsg] = useState('');
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessages, setAiMessages] = useState([
    {
      role: 'bot',
      text: 'Xin chào! Mình là Trợ lý AI RideEat. Bạn cần tư vấn giá xe, gợi ý món ngon trong 6 quán đối tác hay mã giảm giá hôm nay?'
    }
  ]);

  const handleSaveAiKey = () => {
    const trimmed = keyInput.trim();
    setAiKey(trimmed);
    localStorage.setItem('RIDEEAT_GEMINI_KEY', trimmed);
    setShowAiKeyModal(false);
    setKeyTestStatus(null);
    setKeyTestMsg('');
  };

  const handleTestAiKey = async () => {
    const k = keyInput.trim() || aiKey.trim();
    if (!k) {
      setKeyTestStatus('ERROR');
      setKeyTestMsg('Vui lòng nhập API Key.');
      return;
    }
    setKeyTestStatus('TESTING');
    setKeyTestMsg('Đang kiểm tra kết nối với Google Gemini...');
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${encodeURIComponent(k)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Ping' }] }] })
        }
      );
      if (resp.ok) {
        setKeyTestStatus('SUCCESS');
        setKeyTestMsg('✓ Kết nối Gemini thành công! Sẵn sàng phục vụ.');
      } else {
        const err = await resp.json();
        setKeyTestStatus('ERROR');
        setKeyTestMsg(`Lỗi (${resp.status}): ${err?.error?.message || 'Key không hợp lệ'}`);
      }
    } catch (e) {
      setKeyTestStatus('ERROR');
      setKeyTestMsg(`Không kết nối được: ${e.message}`);
    }
  };

  const handleSelectRolePreset = (roleKey) => {
    const preset = DEMO_ACCOUNTS[roleKey];
    setSelectedPresetRole(roleKey);
    setLoginEmail(preset.email);
    setLoginPassword('Password123!');
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    const emailLower = loginEmail.trim().toLowerCase();
    const matchedCustomerAccount = DEMO_CUSTOMER_ACCOUNTS.find((c) => c.email.toLowerCase() === emailLower);
    const matchedDriverAccount = DEMO_DRIVER_ACCOUNTS.find((d) => d.email.toLowerCase() === emailLower);
    const matchedRestAccount = DEMO_RESTAURANT_ACCOUNTS.find((r) => r.email.toLowerCase() === emailLower);

    let matchedRole = selectedPresetRole;
    if (matchedDriverAccount || emailLower.includes('driver')) matchedRole = 'DRIVER';
    else if (matchedRestAccount || emailLower.includes('restaurant')) matchedRole = 'RESTAURANT';
    else if (emailLower.includes('admin')) matchedRole = 'ADMIN';
    else if (matchedCustomerAccount || emailLower.includes('customer')) matchedRole = 'CUSTOMER';

    const preset = matchedCustomerAccount || matchedDriverAccount || matchedRestAccount || DEMO_ACCOUNTS[matchedRole] || DEMO_ACCOUNTS.CUSTOMER;

    if (authMode === 'REGISTER') {
      const regRes = await apiRegistry.auth.register({
        email: loginEmail.trim(),
        phone: registerPhone.trim(),
        fullName:
          selectedPresetRole === 'RESTAURANT'
            ? merchantStoreName.trim() || 'Chủ quán mới'
            : registerName.trim() || (selectedPresetRole === 'DRIVER' ? 'Tài xế mới' : 'Khách hàng mới'),
        password: loginPassword,
        role: selectedPresetRole
      });
      const registeredId = regRes?.user?.id;

      if (selectedPresetRole === 'DRIVER') {
        const userObj = {
          ...DEMO_ACCOUNTS.DRIVER,
          id: registeredId || `drv-${Date.now().toString().slice(-6)}`,
          email: loginEmail.trim(),
          name: registerName.trim() || 'Tài xế mới',
          phone: registerPhone.trim(),
          vehicle: `${driverVehicleType === 'BIKE' ? 'Xe máy RideBike' : 'Ô tô 4 chỗ RideCar'} (${driverLicensePlate.trim() || '59-X3 888.99'})`,
          vehicleType: driverVehicleType === 'CAR' ? 'car4' : 'motorbike',
          vehicleCategory: driverVehicleType === 'CAR' ? 'CAR' : 'BIKE',
          licensePlate: driverLicensePlate.trim() || '59-X3 888.99',
          cccd: driverCccd.trim(),
          driverLicense: driverLicenseNumber.trim(),
          licenseImageUrl: driverLicenseImageUrl || null,
          allowedTabs: ['PARTNER', 'WALLET'],
          defaultTab: 'PARTNER',
          authProvider: 'Driver Onboarding (GrabDriver)'
        };
        if (driverLicenseImageUrl) {
          apiRegistry.user
            .registerDriver({
              userId: userObj.id,
              vehicleType: driverVehicleType,
              licensePlate: userObj.licensePlate,
              licenseImageUrl: driverLicenseImageUrl
            })
            .catch(() => {});
        }
        setCurrentUser(userObj);
        setActiveTab('PARTNER');
        return;
      }

      if (selectedPresetRole === 'RESTAURANT') {
        const cuisineLabel = FOOD_CATEGORIES.find((c) => c.id === merchantCuisine)?.label || 'Món ăn gia truyền';
        const storeName = merchantStoreName.trim() || 'Quán Ăn Mới Khai Trương';
        const storeAddress = merchantAddress.trim() || 'TP. Hồ Chí Minh';
        let createdRest = null;
        try {
          createdRest = await apiRegistry.food.createRestaurant({
            name: storeName,
            address: storeAddress,
            category: cuisineLabel
          });
        } catch (_) {}

        const newRestId = createdRest?.id || `rest-custom-${Date.now().toString().slice(-4)}`;
        const newRestaurant = {
          id: newRestId,
          ownerId: createdRest?.owner_id || registeredId,
          name: createdRest?.name || storeName,
          category: createdRest?.category || cuisineLabel,
          categoryCode: merchantCuisine,
          rating: createdRest?.rating || 5.0,
          prepTimeMinutes: 15,
          distanceKm: 1.1,
          badge: 'Quán Mới Khai Trương ★',
          address: createdRest?.address || storeAddress,
          menu: [
            {
              id: `${newRestId}-m1`,
              name: `Món đặc sản ${merchantStoreName.trim() || 'quán'}`,
              price: 58000,
              calories: 520,
              prepTime: 12,
              iconCode: 'cooking-pot',
              badge: 'BESTSELLER',
              desc: 'Hương vị thơm ngon nấu mới từ nguyên liệu tươi trong ngày'
            },
            {
              id: `${newRestId}-m2`,
              name: 'Trà giải khát thảo mộc thanh nhiệt',
              price: 20000,
              calories: 85,
              prepTime: 3,
              iconCode: 'cup-soda',
              badge: 'THANH MÁT',
              desc: 'Ủ lạnh thanh mát giải nhiệt sau bữa ăn'
            }
          ]
        };

        setRestaurants((prev) => [newRestaurant, ...prev]);
        setSelectedRestaurant(newRestaurant);

        const userObj = {
          ...DEMO_ACCOUNTS.RESTAURANT,
          id: registeredId || `rst-${Date.now().toString().slice(-6)}`,
          email: loginEmail.trim(),
          name: merchantStoreName.trim() || 'Chủ quán mới',
          address: merchantAddress.trim(),
          restaurantId: newRestId,
          bankInfo: `${merchantBankName} - ${merchantBankAccount} (${merchantBankOwner})`,
          openHours: merchantOpenHours,
          allowedTabs: ['MERCHANT', 'WALLET'],
          defaultTab: 'MERCHANT',
          authProvider: 'Merchant Onboarding (GrabMerchant)'
        };
        setCurrentUser(userObj);
        setActiveTab('MERCHANT');
        return;
      }

      // CUSTOMER Registration
      const userObj = {
        ...DEMO_ACCOUNTS.CUSTOMER,
        id: registeredId || `usr-${Date.now().toString().slice(-6)}`,
        email: loginEmail.trim(),
        name: registerName.trim() || 'Khách hàng mới',
        phone: registerPhone.trim(),
        allowedTabs: ['HOME', 'RIDE', 'FOOD', 'CART', 'WALLET', 'PROMO', 'RATING'],
        defaultTab: 'HOME',
        authProvider: 'Customer Registration'
      };
      setCurrentUser(userObj);
      setActiveTab('HOME');
      return;
    }

    // Standard LOGIN
    const res = await apiRegistry.auth.login(loginEmail.trim(), loginPassword, matchedRole);
    const resolvedBackendRole = res?.user?.role ? String(res.user.role).toUpperCase() : matchedRole;
    const finalPreset =
      matchedDriverAccount ||
      matchedRestAccount ||
      DEMO_ACCOUNTS[resolvedBackendRole] ||
      preset;
    const displayName = res?.user?.full_name || finalPreset.name;
    let hydratedAvatar = res?.user?.avatar_url || finalPreset.photoURL || null;
    let hydratedLicenseUrl = null;
    let hydratedVehicleType = res?.user?.vehicle_type || finalPreset.vehicleType || null;
    let hydratedLicensePlate = finalPreset.licensePlate || null;

    if (res?._mode === 'LIVE_BACKEND') {
      const profile = await apiRegistry.user.getMyProfile().catch(() => null);
      if (profile?.avatar_url) hydratedAvatar = profile.avatar_url;
      if (resolvedBackendRole === 'DRIVER') {
        const drvProf = await apiRegistry.user.getMyDriverProfile().catch(() => null);
        if (drvProf?.license_image_url) hydratedLicenseUrl = drvProf.license_image_url;
        if (drvProf?.vehicle_type) hydratedVehicleType = drvProf.vehicle_type;
        if (drvProf?.license_plate) hydratedLicensePlate = drvProf.license_plate;
      }
    }

    const vehicleCategory =
      resolvedBackendRole === 'DRIVER'
        ? normalizeDriverVehicleCat(hydratedVehicleType) || 'BIKE'
        : null;
    const vehicleDisplay =
      resolvedBackendRole === 'DRIVER'
        ? vehicleCategory === 'CAR'
          ? `Ô tô 4 chỗ RideCar (${hydratedLicensePlate || '51F-888.99'})`
          : `Xe máy RideBike (${hydratedLicensePlate || '59-A1 123.45'})`
        : finalPreset.vehicle;

    const userObj = {
      ...finalPreset,
      role: resolvedBackendRole,
      id: res?.user?.id || finalPreset.id,
      email: loginEmail.trim(),
      name: displayName,
      photoURL: hydratedAvatar,
      licenseImageUrl: hydratedLicenseUrl,
      vehicleType: hydratedVehicleType || finalPreset.vehicleType,
      vehicleCategory,
      licensePlate: hydratedLicensePlate,
      vehicle: vehicleDisplay,
      restaurantId:
        resolvedBackendRole === 'RESTAURANT'
          ? matchedRestAccount?.restaurantId || res?.user?.restaurant_id || undefined
          : finalPreset.restaurantId,
      authProvider: res?._mode === 'LIVE_BACKEND' ? 'JWT (Docker)' : 'JWT'
    };
    try {
      sessionStorage.setItem('rideeat_session_user', JSON.stringify(userObj));
    } catch (_) {}
    setCurrentUser(userObj);
    setMerchantOrders([]);
    setMerchantTodayRevenue(0);
    setMerchantCompletedOrdersCount(0);
    setMerchantStats({
      todayRevenue: 0,
      todayGross: 0,
      todayCompleted: 0,
      allTimeRevenue: 0,
      allTimeGross: 0,
      allTimeCompleted: 0,
      completionRate: 100,
      ratingAvg: null,
      ratingCount: 0
    });
    setDriverTodayIncome(0);
    setDriverCompletedRidesCount(0);
    setDriverStats({
      todayIncome: 0,
      todayCompleted: 0,
      allTimeIncome: 0,
      allTimeCompleted: 0,
      completionRate: 100,
      ratingAvg: null,
      ratingCount: 0
    });
    setActiveTab(userObj.defaultTab);
  };

  const handleGoogleSignIn = async () => {
    setFirebaseError('');
    if (selectedPresetRole !== 'CUSTOMER') {
      setFirebaseError(
        selectedPresetRole === 'ADMIN'
          ? 'Quản trị viên (Admin) không được phép đăng nhập qua Google. Vui lòng nhập Email & Mật khẩu quản trị.'
          : 'Tài xế và Quán chỉ đăng nhập bằng Email & Mật khẩu đã duyệt. Google/Firebase chỉ dành cho Khách hàng.'
      );
      return;
    }
    setFirebaseLoading(true);
    try {
      const googleUser = await signInWithGooglePopup();
      const preset = DEMO_ACCOUNTS.CUSTOMER;

      // Backend Token Exchange (Verify Firebase ID Token & issue RideEat JWT)
      const authRes = await apiRegistry.auth.googleOAuthExchange({
        idToken: googleUser.idToken,
        role: 'CUSTOMER'
      });

      const resolvedRole = String(authRes?.user?.role || 'CUSTOMER').toUpperCase();
      if (resolvedRole !== 'CUSTOMER') {
        setFirebaseError('Tài khoản Tài xế, Quán hoặc Admin chỉ được đăng nhập bằng Email & Mật khẩu.');
        return;
      }

      const userObj = {
        ...preset,
        id: authRes?.user?.id || googleUser.uid,
        email: authRes?.user?.email || googleUser.email,
        name: authRes?.user?.full_name || googleUser.displayName,
        photoURL: googleUser.photoURL,
        authProvider: 'Google OAuth2 (Backend Exchange)'
      };
      try {
        sessionStorage.setItem('rideeat_session_user', JSON.stringify(userObj));
      } catch (_) {}
      setCurrentUser(userObj);
      setActiveTab(userObj.defaultTab);
    } catch (err) {
      console.error('Google Sign-In Error:', err);
      const code = err?.code || '';
      const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
      if (code === 'auth/unauthorized-domain') {
        setFirebaseError(`Tên miền "${host}" chưa được cấp quyền trong Firebase Console -> Authentication -> Settings -> Authorized domains.`);
      } else if (code === 'auth/popup-blocked') {
        setFirebaseError('Trình duyệt đang chặn cửa sổ bật lên (Popup). Vui lòng cho phép Popup cho trang này rồi thử lại.');
      } else if (code === 'auth/operation-not-allowed') {
        setFirebaseError('Chức năng Google Sign-In chưa được bật trong Firebase Console -> Authentication -> Sign-in method.');
      } else if (code === 'auth/popup-closed-by-user') {
        setFirebaseError('Cửa sổ đăng nhập Google đã được đóng trước khi hoàn tất.');
      } else {
        setFirebaseError(`Đăng nhập Google thất bại (${code || 'error'}): ${err?.message || 'Vui lòng kiểm tra cấu hình Firebase / kết nối mạng.'}`);
      }
    } finally {
      setFirebaseLoading(false);
    }
  };

  const handleViewInvoice = (tx) => {
    const subtotal = Math.round(tx.amount / 1.08);
    const vat = tx.amount - subtotal;
    setSelectedInvoice({
      invoiceNumber: tx.invoice_number || `INV-${tx.transaction_id.slice(-6)}`,
      companyName: 'RideEat Mobility & Food Delivery Co., Ltd.',
      taxId: '0318999888',
      issuedAt: tx.timestamp || 'Hôm nay',
      user: currentUser?.name || 'Nguyễn Văn A',
      userId: currentUser?.id || 'demo-customer-001',
      description: tx.description,
      paymentMethod: tx.method,
      subtotal,
      vat,
      total: tx.amount
    });
  };

  const handleSubmitRating = async () => {
    if (!ratingComment.trim()) return;
    try {
      await apiRegistry.rating.submitReview({
        reviewerId: currentUser?.id || 'demo-customer-001',
        targetId: ratingTargetType === 'driver' ? (ratingTargetRide?.driver?.id || 'demo-driver-001') : 'rest-pho-thin-01',
        targetType: ratingTargetType,
        referenceId: ratingTargetRide?.ride_id || `REF-${Date.now().toString().slice(-5)}`,
        stars: ratingStars,
        comment: ratingComment.trim(),
        imageUrl: null
      });

      const newReview = {
        id: `rev-${Date.now()}`,
        reviewerName: currentUser?.name || 'Khách hàng',
        targetType: ratingTargetType,
        targetName: ratingTargetType === 'driver' ? (ratingTargetRide?.driver?.name || 'Trần Minh Tài') : 'Phở Thìn Bờ Hồ',
        stars: ratingStars,
        comment: ratingComment.trim(),
        time: 'Vừa xong',
        refId: ratingTargetRide?.ride_id || `REF-${Date.now().toString().slice(-4)}`
      };
      setReviewsList([newReview, ...reviewsList]);
      setRatingComment('');
      setRatingTargetRide(null);
      setWalletBalance((prev) => prev + 5000);
      alert('Cảm ơn bạn đã gửi đánh giá! Bạn được tặng +5.000đ vào ví RideEat.');
    } catch (e) {
      console.warn('Rating submit error:', e);
    }
  };

  const handleLogout = () => {
    customerRideWsMapRef.current.forEach((ws) => {
      try { ws?.close(); } catch (_) {}
    });
    customerRideWsMapRef.current.clear();
    if (driverRideWsRef.current) {
      try { driverRideWsRef.current.close(); } catch (_) {}
      driverRideWsRef.current = null;
    }
    promptedRatingRideIdsRef.current.clear();
    declinedRideIdsRef.current.clear();
    loadedRidesUserIdRef.current = null;
    setCustomerRides([]);
    setFocusedCustomerRideId(null);
    setRidesPopoverOpen(false);
    setRatingTargetRide(null);
    setActiveRide(null);
    setRideStage('IDLE');
    setIncomingRideOffer(null);
    setIncomingFoodOffer(null);
    setActiveFoodDelivery(null);
    setMerchantOrders([]);
    setMerchantTodayRevenue(0);
    setMerchantCompletedOrdersCount(0);
    setMerchantStats({
      todayRevenue: 0,
      todayGross: 0,
      todayCompleted: 0,
      allTimeRevenue: 0,
      allTimeGross: 0,
      allTimeCompleted: 0,
      completionRate: 100,
      ratingAvg: null,
      ratingCount: 0
    });
    setDriverTodayIncome(0);
    setDriverCompletedRidesCount(0);
    setDriverStats({
      todayIncome: 0,
      todayCompleted: 0,
      allTimeIncome: 0,
      allTimeCompleted: 0,
      completionRate: 100,
      ratingAvg: null,
      ratingCount: 0
    });
    setChatModalRide(null);
    setRideChatsMap({});
    setUnreadChatMap({});
    setChatDraft('');
    try {
      sessionStorage.removeItem('rideeat_session_user');
    } catch (_) {}
    apiRegistry.auth.clearAuthToken();
    setCurrentUser(null);
    setAiOpen(false);
  };

  const handleSendAiChat = async (customPrompt) => {
    const question = (customPrompt ?? aiInput).trim();
    if (!question || aiLoading) return;
    setAiInput('');
    const updatedHistory = [...aiMessages, { role: 'user', text: question }];
    setAiMessages(updatedHistory);
    setAiLoading(true);

    const pickup = locationsList.find((l) => l.id === pickupId) || locationsList[0];
    const dropoff = locationsList.find((l) => l.id === dropoffId) || locationsList[1];
    const bikeFare = fareEstimates.find((f) => f.code === 'BIKE')?.finalFare?.toLocaleString('vi-VN') || '18.000';
    const carFare = fareEstimates.find((f) => f.code === 'CAR')?.finalFare?.toLocaleString('vi-VN') || '45.000';

    const menuSummary = restaurants
      .map(
        (r, i) =>
          `  ${i + 1}. ${r.name} (${r.category}, ${r.rating}★, giao ~${r.prepTimeMinutes || 12}p): ${r.menu
            .map((m) => `${m.name} (${m.price.toLocaleString('vi-VN')}đ${m.badge ? ` - ${m.badge}` : ''})`)
            .join(', ')}`
      )
      .join('\n');

    const voucherSummary = vouchers
      .map((v) => `${v.code} (${v.description || `Giảm ${v.discountPercent}%`})`)
      .join(', ');

    const systemInstruction = `Bạn là Trợ lý AI thông minh của Siêu ứng dụng RideEat (Đặt xe & Giao đồ ăn Sài Gòn).
Thông tin hiện tại của khách:
- Khách hàng: ${currentUser?.name || 'Khách'} (Vai trò: ${currentUser?.role || 'CUSTOMER'})
- Số dư ví RideEat Pay: ${walletBalance.toLocaleString('vi-VN')}đ
- Lộ trình đang chọn: ${pickup.name} -> ${dropoff.name} (${routeInfo.distance_km}km, ~${routeInfo.duration_minutes} phút)
- Giá cước ước tính: Xe máy RideBike ${bikeFare}đ, Ô tô 4 chỗ RideCar ${carFare}đ
- Danh sách 6 nhà hàng đối tác & món ăn hiện có:
${menuSummary}
- Voucher khuyến mãi: ${voucherSummary || 'RIDEEAT50 (Giảm 50% tối đa 25.000đ), FREESHIP15K (Giảm 15.000đ)'}

Quy tắc giao tiếp:
1. Thân thiện, chu đáo, súc tích (2-4 câu bằng tiếng Việt tự nhiên).
2. Khi khách hỏi món ăn, hãy tư vấn chính xác món trong danh sách 6 quán đối tác ở trên kèm giá tiền.
3. Nếu khách nói KHÔNG muốn ăn hoặc ngán món nào (ví dụ "không thích phở", "ngán cơm", "không uống đồ ngọt"), TUYỆT ĐỐI không gợi ý lại món đó mà chuyển sang nhóm món khác (bún bò, burger gà giòn, đồ chay/salad healthy hoặc cà phê).
4. Khuyến khích gợi ý mã giảm giá để khách áp dụng khi đặt món hoặc đặt xe.`;

    try {
      if (aiKey.trim()) {
        // Gemini API strictly requires contents[0].role === 'user' and alternating user/model turns
        const geminiContents = [];
        for (const m of updatedHistory.slice(-8)) {
          const geminiRole = m.role === 'user' ? 'user' : 'model';
          if (geminiContents.length === 0 && geminiRole !== 'user') {
            continue; // Skip initial bot greeting so first turn is always 'user'
          }
          if (geminiContents.length > 0 && geminiContents[geminiContents.length - 1].role === geminiRole) {
            geminiContents[geminiContents.length - 1].parts[0].text += '\n' + m.text;
          } else {
            geminiContents.push({
              role: geminiRole,
              parts: [{ text: m.text }]
            });
          }
        }

        if (geminiContents.length > 0) {
          geminiContents[geminiContents.length - 1].parts[0].text =
            `${systemInstruction}\n\nKhách hỏi: "${question}"`;
        }

        const modelsToTry = [
          'gemini-3.5-flash',
          'gemini-3.5-flash-lite',
          'gemini-flash-latest',
          'gemini-1.5-flash'
        ];
        for (const modelName of modelsToTry) {
          try {
            const resp = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(aiKey.trim())}`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contents: geminiContents })
              }
            );
            if (resp.ok) {
              const data = await resp.json();
              const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
              if (reply) {
                setAiMessages((prev) => [...prev, { role: 'bot', text: reply }]);
                setAiLoading(false);
                return;
              }
            }
          } catch {
            // Try next model
          }
        }
      }

      const q = question.toLowerCase();
      const isNegation =
        q.includes('không') || q.includes('đổi') || q.includes('khác') || q.includes('ngán') || q.includes('chán');

      let replyText = '';
      if (isNegation && q.includes('phở')) {
        replyText =
          'Nếu hôm nay bạn không ăn Phở, mình thử đổi sang Cơm Tấm Sườn Bì Chả Ba Ghiền (75.000đ), Burger Bò Phô Mai Khổng Lồ Crispy Bro (79.000đ) hoặc Bún Bò Huế Đặc Biệt (72.000đ) nhé!';
      } else if (isNegation && q.includes('cơm')) {
        replyText =
          'Nếu bạn ngán Cơm rồi thì thử ngay Phở Bò Tái Lăn Thìn Bờ Hồ (65.000đ), Bún Bò Huế Cố Đô (72.000đ) hoặc Salad Ức Gà Sốt Mè Rang Green Bowl (65.000đ) đổi vị thanh đạm nhé!';
      } else if (q.includes('salad') || q.includes('healthy') || q.includes('chay') || q.includes('giảm cân') || q.includes('detox')) {
        replyText =
          'Quán "Green Bowl - Salad & Chay Dưỡng Sinh" đang có: Salad Ức Gà Nướng Mè Rang (65.000đ), Poke Bowl Cá Hồi Tươi (89.000đ) và Nước Ép Cần Tây Táo Xanh Detox (42.000đ) chuẩn Eat Clean!';
      } else if (q.includes('burger') || q.includes('gà rán') || q.includes('khoai tây') || q.includes('fastfood')) {
        replyText =
          'Quán "Crispy Bro" đang có Burger Bò Phô Mai 2 Tầng Double Cheese (79.000đ), Gà Rán Cay Sốt Mật Ong Tỏi (68.000đ) và Khoai Tây Chiên Lắc Phô Mai (39.000đ) siêu giòn ngon!';
      } else if (q.includes('trà sữa') || q.includes('cà phê') || q.includes('cafe') || q.includes('katinat') || q.includes('nước')) {
        replyText =
          'Quán "Katinat & Cà Phê Thủ Công" gợi ý bạn: Trà Sữa Chôm Chôm Nướng Kem Phô Mai (55.000đ), Cà Phê Sữa Đá Pha Phin Sài Gòn (35.000đ) và Bánh Croissant Bơ Tỏi (42.000đ).';
      } else if (q.includes('bún bò') || q.includes('huế') || q.includes('bánh bèo')) {
        replyText =
          'Quán "Bún Bò Huế Cố Đô Đông Ba" có Bún Bò Thập Cẩm Giò Heo (72.000đ), Bún Bò Tái Chả Cua (62.000đ) và Nem Lụi Nướng Sả (45.000đ) đậm đà xứ Huế.';
      } else if (q.includes('cơm tấm') || q.includes('sườn')) {
        replyText =
          'Quán "Cơm Tấm Ba Ghiền" nổi tiếng với Cơm Sườn Bì Chả Trứng Đặc Biệt (75.000đ), Cơm Sườn Cây Nướng Mật Ong (65.000đ) và Canh Khổ Qua Nhồi Thịt (25.000đ).';
      } else if (q.includes('phở') || q.includes('bún thang')) {
        replyText =
          'Quán "Phở Thìn Bờ Hồ" có Phở Bò Tái Lăn Đặc Biệt (65.000đ), Phở Chín Nạm Gầu Nước Trong (62.000đ) và Quẩy Giòn Nóng Hổi (15.000đ) đạt 4.9★.';
      } else if (q.includes('mã') || q.includes('voucher') || q.includes('khuyến mãi') || q.includes('giảm')) {
        replyText =
          'Bạn đang có mã RIDEEAT50 (giảm 50% tối đa 25.000đ) và FREESHIP15K (giảm 15.000đ phí giao hàng). Áp mã ngay trong giỏ hàng hoặc cuốc xe để tiết kiệm!';
      } else {
        replyText = `Lộ trình ${pickup.name} → ${dropoff.name} (${routeInfo.distance_km} km): cước Xe máy là ${bikeFare}đ, Ô tô 4 chỗ là ${carFare}đ. Hệ thống đang có 6 quán ăn ngon (Phở Thìn, Cơm Ba Ghiền, Bún Bò Huế, Katinat, Burger Crispy Bro, Green Bowl). Bạn cần hỗ trợ gì?`;
      }
      setAiMessages((prev) => [...prev, { role: 'bot', text: replyText }]);
    } catch {
      setAiMessages((prev) => [
        ...prev,
        { role: 'bot', text: 'Không kết nối được Gemini API. Vui lòng kiểm tra lại khóa API của bạn.' }
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  // ============================================================================
  // REAL-TIME EVENT BUS (CROSS-TAB & CROSS-ROLE DISTRIBUTED DISPATCH)
  // ============================================================================
  useEffect(() => {
    // 0. Wildcard Logging for Monitor Dashboard
    const unsubAll = soaEventBus.subscribe('*', (evt) => {
      setEventLogs((prev) => [evt, ...prev.slice(0, 29)]);
    });

    // 1. Food Order Created -> Strict Multi-Tenant Isolation: only deliver to matching Restaurant owner
    const unsubFoodOrder = soaEventBus.subscribe('FOOD_ORDER_CREATED', (evt) => {
      if (!evt || !evt.merchantOrder) return;
      const user = currentUserRef.current;
      if (!user || user.role !== 'RESTAURANT') return;
      const orderRestId = evt.merchantOrder.restaurantId || evt.order?.restaurant_id || null;
      const orderOwnerId = evt.merchantOrder.restaurantOwnerId || null;
      const ownedRestIds = new Set(
        (restaurantsRef.current || [])
          .filter((r) => user.id && r.ownerId === user.id)
          .map((r) => r.id)
      );
      if (user.restaurantId) ownedRestIds.add(user.restaurantId);
      const belongsToMe =
        (orderRestId && ownedRestIds.has(orderRestId)) ||
        (orderOwnerId && user.id && orderOwnerId === user.id);
      if (!belongsToMe) return;

      setMerchantOrders((prev) => {
        if (prev.some((o) => o.orderId === evt.merchantOrder.orderId)) return prev;
        return [evt.merchantOrder, ...prev];
      });
      if (isSimulationModeRef.current) {
        setMerchantTodayRevenue((prev) => prev + Math.round((evt.merchantOrder.subtotal || evt.merchantOrder.total || 0) * 0.9));
      } else {
        setPartnerStatsTick((t) => t + 1);
      }
      if (merchantSoundEnabledRef.current) {
        playSoundChime('MERCHANT');
      }
    });

    // 2. Food Order State Changed -> Customer, Merchant & Driver tabs follow status live
    const unsubFoodState = soaEventBus.subscribe('FOOD_ORDER_STATE_CHANGED', (evt) => {
      if (!evt || !evt.orderId) return;
      setActiveFoodOrder((curr) => {
        if (!curr || curr.order_id !== evt.orderId) return curr;
        const resolved = evt.nextStatus || curr.state;
        const nextBackend =
          resolved === 'CANCELLED'
            ? 'cancelled'
            : resolved === 'DELIVERED'
            ? 'completed'
            : resolved === 'DELIVERING'
            ? 'delivering'
            : resolved === 'PREPARING' || resolved === 'READY'
            ? 'preparing'
            : resolved === 'CONFIRMED'
            ? 'confirmed'
            : curr.backendStatus;
        return {
          ...curr,
          state: resolved,
          status: resolved,
          backendStatus: nextBackend,
          shipper: evt.shipper || curr.shipper || null
        };
      });
      setMerchantOrders((prev) =>
        prev.map((o) => {
          if (o.orderId !== evt.orderId) return o;
          const resolved = evt.nextStatus || o.status;
          if (resolved === 'DELIVERED' && o.status !== 'DELIVERED') {
            if (isSimulationModeRef.current) {
              setMerchantCompletedOrdersCount((c) => c + 1);
            } else {
              setPartnerStatsTick((t) => t + 1);
            }
          }
          return {
            ...o,
            status: resolved,
            shipper: evt.shipper || o.shipper
          };
        })
      );
      if ((evt.nextStatus === 'DELIVERED' || evt.nextStatus === 'CANCELLED') && !isSimulationModeRef.current) {
        const uid = currentUserRef.current?.id;
        if (uid) {
          syncBackendWallet(uid);
          setTimeout(() => syncBackendWallet(uid), 1200);
        }
      }
      setActiveFoodDelivery((curr) => {
        if (!curr || curr.orderId !== evt.orderId) return curr;
        if (evt.nextStatus === 'PREPARING') {
          return { ...curr, state: 'READY', backendStatus: 'preparing' };
        }
        if (evt.nextStatus === 'CANCELLED') {
          return { ...curr, state: 'CANCELLED', backendStatus: 'cancelled' };
        }
        return curr;
      });
    });

    // 2c. Menu Stock Changed -> Instant cross-tab sync so Customer disables sold-out items immediately
    const unsubMenuStock = soaEventBus.subscribe('FOOD_MENU_STOCK_CHANGED', (evt) => {
      if (!evt || !evt.dishId) return;
      const nextAvail = Boolean(evt.isAvailable);
      setMenuStockStatus((prev) => ({
        ...prev,
        [evt.dishId]: nextAvail
      }));
      setRestaurants((prev) =>
        prev.map((r) => ({
          ...r,
          menu: (r.menu || []).map((d) =>
            d.id === evt.dishId ? { ...d, isAvailable: nextAvail } : d
          )
        }))
      );
      setSelectedRestaurant((prev) =>
        prev
          ? {
              ...prev,
              menu: (prev.menu || []).map((d) =>
                d.id === evt.dishId ? { ...d, isAvailable: nextAvail } : d
              )
            }
          : prev
      );
    });

    // 2b. Food Delivery Requested -> Auto-dispatch pushes straight to assigned Bike driver (no manual accept)
    const unsubFoodDeliveryReq = soaEventBus.subscribe('FOOD_DELIVERY_REQUESTED', (evt) => {
      if (!evt || !evt.orderId) return;
      if (!driverOnlineRef.current || activeFoodDeliveryRef.current) return;
      const drvCat = currentUserRef.current?.vehicleCategory || normalizeDriverVehicleCat(currentUserRef.current?.vehicleType) || 'BIKE';
      if (drvCat === 'CAR') return;
      const assignedId = evt.driverId || null;
      if (assignedId && currentUserRef.current?.id && assignedId !== currentUserRef.current.id) return;
      if (!assignedId && evt.fromBackend) return;
      const mappedDriverState =
        String(evt.backendStatus || '').toLowerCase() === 'preparing'
          ? 'READY'
          : 'WAITING_KITCHEN';
      const activeDrvObj = {
        id: currentUserRef.current?.id || 'demo-driver-001',
        name: currentUserRef.current?.name || 'Tài xế RideEat',
        plate: currentUserRef.current?.licensePlate || '59-X3 888.99'
      };
      setActiveFoodDelivery({
        orderId: evt.orderId,
        restaurantId: evt.restaurantId || null,
        backendStatus: evt.backendStatus || 'confirmed',
        restaurantName: evt.restaurantName,
        restaurantAddress: evt.restaurantAddress,
        customerName: evt.customerName,
        customerPhone: evt.customerPhone,
        deliveryAddress: evt.deliveryAddress,
        items: evt.items || [],
        total: evt.total,
        deliveryFee: evt.deliveryFee || 15000,
        pickupPin: evt.pickupPin && /^\d{4}$/.test(String(evt.pickupPin)) ? String(evt.pickupPin) : deriveNumericPickupPin(evt.orderId),
        assignmentScore: evt.assignmentScore ?? null,
        assignmentReason: evt.assignmentReason || '⚡ Tự động điều phối tài xế gần quán nhất',
        state: mappedDriverState,
        pickedUp: false,
        driver: activeDrvObj,
        fromBackend: Boolean(evt.fromBackend)
      });
      if (!evt.fromBackend) {
        soaEventBus.publish('FOOD_ORDER_STATE_CHANGED', {
          orderId: evt.orderId,
          nextStatus: null,
          shipper: activeDrvObj
        });
      }
      if (driverSoundEnabledRef.current) {
        playSoundChime('DRIVER');
      }
    });

    // 3. Ride Requested -> Handover offers only; ordinary rides use Auto-Dispatch
    const unsubRideReq = soaEventBus.subscribe('RIDE_REQUESTED', (evt) => {
      if (!evt || !evt.rideId) return;
      if (!driverOnlineRef.current) return;
      if (!evt.handoverRequested) return;
      if (evt.driverId && currentUserRef.current?.id && evt.driverId === currentUserRef.current.id) return;
      const drvCat = currentUserRef.current?.vehicleCategory || normalizeDriverVehicleCat(currentUserRef.current?.vehicleType) || 'BIKE';
      const reqCat = normalizeDriverVehicleCat(evt.vehicleCode) || 'BIKE';
      if (drvCat !== reqCat) return;
      if (declinedRideIdsRef.current.has(evt.rideId)) return;
      setIncomingRideOffer((prev) => {
        if (prev && prev.rideId === evt.rideId) return prev;
        return {
          rideId: evt.rideId,
          pickupName: evt.pickupName,
          dropoffName: evt.dropoffName,
          pickupLat: evt.pickupLat,
          pickupLng: evt.pickupLng,
          dropoffLat: evt.dropoffLat,
          dropoffLng: evt.dropoffLng,
          customerLat: evt.customerLat,
          customerLng: evt.customerLng,
          fare: evt.fare,
          customerFare: evt.customerFare,
          distanceKm: evt.distanceKm,
          customerName: evt.customerName,
          customerPhone: evt.customerPhone,
          vehicleCode: evt.vehicleCode,
          paymentMethod: evt.paymentMethod,
          otpCode: evt.otpCode,
          scheduledAt: evt.scheduledAt || null,
          scheduledLabel: evt.scheduledLabel || null,
          scheduleNotes: evt.scheduleNotes || null,
          handoverRequested: Boolean(evt.handoverRequested),
          fromBackend: Boolean(evt.fromBackend && !String(evt.rideId).startsWith('RIDE-'))
        };
      });
      if (driverSoundEnabledRef.current) {
        playSoundChime('DRIVER');
      }
    });

    // 4. Ride Accepted -> Customer tab links to driver and begins approaching
    const unsubRideAcc = soaEventBus.subscribe('RIDE_ACCEPTED', (evt) => {
      if (!evt || !evt.driver) return;
      const matchedRide = customerRidesRef.current.find((r) => r.ride_id === evt.rideId);
      if (matchedRide) {
        setCustomerRides((prev) =>
          prev.map((r) =>
            r.ride_id === evt.rideId ? { ...r, stage: 'ARRIVING', state: 'ARRIVING', driver: evt.driver } : r
          )
        );
        const targetPickup = { lat: matchedRide.pickupLat || 10.7726, lng: matchedRide.pickupLng || 106.698 };
        apiRegistry.map
          .calculateApproachRoute(
            { lat: targetPickup.lat + 0.0028, lng: targetPickup.lng + 0.002 },
            targetPickup,
            matchedRide.vehicleCode || 'BIKE'
          )
          .then((res) => {
            const poly = res?.polyline || [];
            let initBearing = 0;
            if (poly.length > 1) {
              initBearing = apiRegistry.map.constructor.calculateBearing(
                poly[0][0],
                poly[0][1],
                poly[1][0],
                poly[1][1]
              );
            }
            setCustomerRides((prev) =>
              prev.map((r) =>
                r.ride_id === evt.rideId
                  ? { ...r, approachPolyline: poly, driverBearing: initBearing, currentSpeedKmh: 28 }
                  : r
              )
            );
          });
        playSoundChime('DRIVER');
      } else if (evt.rideId && activeRideRef.current?.ride_id === evt.rideId) {
        setAssignedDriverInfo(evt.driver);
        setRideStage('ARRIVING');
        setActiveRide((curr) => {
          if (!curr || curr.ride_id !== evt.rideId) return curr;
          return {
            ...curr,
            state: 'ARRIVING',
            driver: evt.driver
          };
        });
        playSoundChime('DRIVER');
      }
    });

    // 5. Stage Changed -> Customer tab follows Driver's progress live (strictly scoped by rideId)
    const unsubRideStage = soaEventBus.subscribe('RIDE_STAGE_CHANGED', (evt) => {
      if (!evt || !evt.stage || !evt.rideId) return;
      const matchedRide = customerRidesRef.current.find((r) => r.ride_id === evt.rideId);
      if (matchedRide) {
        if (evt.stage === 'ARRIVED' || evt.stage === 'IN_PROGRESS' || evt.stage === 'COMPLETED') {
          setCustomerRides((prev) =>
            prev.map((r) =>
              r.ride_id === evt.rideId
                ? {
                    ...r,
                    stage: evt.stage,
                    state: evt.stage,
                    currentSpeedKmh: evt.stage === 'IN_PROGRESS' ? 32 : 0
                  }
                : r
            )
          );
          if (
            evt.stage === 'COMPLETED' &&
            currentUserRoleRef.current !== 'DRIVER' &&
            currentUserRoleRef.current !== 'RESTAURANT' &&
            !promptedRatingRideIdsRef.current.has(evt.rideId)
          ) {
            promptedRatingRideIdsRef.current.add(evt.rideId);
            setRatingTargetRide({ ...matchedRide, stage: 'COMPLETED', state: 'COMPLETED' });
            setShowRatingModal(true);
          }
          if (evt.stage === 'COMPLETED' && !isSimulationModeRef.current) {
            const uid = currentUserRef.current?.id;
            if (uid) {
              syncBackendWallet(uid);
              setTimeout(() => syncBackendWallet(uid), 1200);
            }
          }
          playSoundChime('DRIVER');
        }
      } else if (activeRideRef.current?.ride_id === evt.rideId) {
        if (evt.stage === 'ARRIVED') {
          setCurrentSpeedKmh(0);
          setRideStage('ARRIVED');
          setActiveRide((curr) => (curr && curr.ride_id === evt.rideId ? { ...curr, state: 'ARRIVED' } : curr));
          playSoundChime('DRIVER');
        } else if (evt.stage === 'IN_PROGRESS') {
          setDriverStepIndex(0);
          setCurrentSpeedKmh(32);
          setRideStage('IN_PROGRESS');
          setActiveRide((curr) => (curr && curr.ride_id === evt.rideId ? { ...curr, state: 'IN_PROGRESS' } : curr));
          playSoundChime('DRIVER');
        } else if (evt.stage === 'COMPLETED') {
          setCurrentSpeedKmh(0);
          setRideStage('COMPLETED');
          setActiveRide((curr) => (curr && curr.ride_id === evt.rideId ? { ...curr, state: 'COMPLETED' } : curr));
          if (currentUserRoleRef.current !== 'DRIVER' && currentUserRoleRef.current !== 'RESTAURANT') {
            setShowRatingModal(true);
          }
          if (!isSimulationModeRef.current) {
            const uid = currentUserRef.current?.id;
            if (uid) {
              syncBackendWallet(uid);
              setTimeout(() => syncBackendWallet(uid), 1200);
            }
          }
          playSoundChime('DRIVER');
        }
      }
    });

    // 6. Live Chat Message across browser tabs
    const unsubRideChat = soaEventBus.subscribe('RIDE_CHAT_MESSAGE', (evt) => {
      if (!evt || !evt.rideId || !evt.message) return;
      appendRideChatMessage(evt.rideId, evt.message);
    });

    // 7. Live Customer / Driver GPS sync across local browser tabs
    const unsubCustLoc = soaEventBus.subscribe('RIDE_CUSTOMER_LOCATION', (evt) => {
      if (!evt || !evt.rideId || evt.latitude == null || evt.longitude == null) return;
      setActiveRide((curr) =>
        curr && curr.ride_id === evt.rideId
          ? { ...curr, customerLat: evt.latitude, customerLng: evt.longitude }
          : curr
      );
    });
    const unsubDrvLoc = soaEventBus.subscribe('RIDE_DRIVER_LOCATION', (evt) => {
      if (!evt || !evt.rideId || evt.latitude == null || evt.longitude == null) return;
      setCustomerRides((prev) =>
        prev.map((r) =>
          r.ride_id === evt.rideId
            ? { ...r, liveDriverCoord: [evt.latitude, evt.longitude] }
            : r
        )
      );
    });

    // 8. Live Pricing Config Sync across tabs (Admin Base Fare / Delivery Fee updates)
    const unsubPricingUpdated = soaEventBus.subscribe('PRICING_UPDATED', () => {
      setPricingRefreshTick((t) => t + 1);
    });

    return () => {
      unsubAll();
      unsubFoodOrder();
      unsubFoodState();
      unsubMenuStock();
      unsubFoodDeliveryReq();
      unsubRideReq();
      unsubRideAcc();
      unsubRideStage();
      unsubRideChat();
      unsubCustLoc();
      unsubDrvLoc();
      unsubPricingUpdated();
    };
  }, [pickupId, selectedVehicleCode, locationsList]);

  // ============================================================================
  // CUSTOMER LIVE GPS WATCHER (STREAMS REAL POSITION TO DRIVER DURING ACTIVE RIDES)
  // ============================================================================
  useEffect(() => {
    const isCustomerSession =
      currentUser &&
      currentUser.role !== 'DRIVER' &&
      currentUser.role !== 'RESTAURANT' &&
      (activeTab === 'RIDE' || ongoingCustomerRides.length > 0);

    if (!isCustomerSession || typeof navigator === 'undefined' || !navigator.geolocation) {
      if (customerWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(customerWatchIdRef.current);
        customerWatchIdRef.current = null;
      }
      return;
    }

    const pushCustomerLocation = (lat, lng, accuracy = null, force = false) => {
      const rounded = { lat: +lat.toFixed(6), lng: +lng.toFixed(6), accuracy, updatedAt: Date.now() };
      setCustomerLiveGps(rounded);
      const now = Date.now();
      if (!force && now - lastCustomerLocationSyncRef.current < 4500) return;
      lastCustomerLocationSyncRef.current = now;
      (ongoingCustomerRidesRef.current || []).forEach((r) => {
        if (!r?.ride_id) return;
        if (r.fromBackend) {
          apiRegistry.ride
            .updateCustomerLocation(r.ride_id, { latitude: rounded.lat, longitude: rounded.lng })
            .catch(() => {});
        }
        soaEventBus.publish('RIDE_CUSTOMER_LOCATION', {
          rideId: r.ride_id,
          latitude: rounded.lat,
          longitude: rounded.lng
        });
      });
    };

    navigator.geolocation.getCurrentPosition(
      (pos) => pushCustomerLocation(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, true),
      () => {},
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );

    customerWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => pushCustomerLocation(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, false),
      () => {},
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
    );

    return () => {
      if (customerWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(customerWatchIdRef.current);
        customerWatchIdRef.current = null;
      }
    };
  }, [currentUser?.id, currentUser?.role, activeTab, ongoingCustomerRides.length]);

  // ============================================================================
  // AUTO-REQUEST DRIVER REAL GPS & PUSH TO DOCKER BACKEND (map-service / ride-service)
  // ============================================================================
  const syncDriverCoordinateToBackend = (lat, lng, accuracy = null, speedMs = null) => {
    const coord = { lat: +lat.toFixed(6), lng: +lng.toFixed(6), accuracy, updatedAt: Date.now() };
    setDriverGpsCoord(coord);
    setDriverGpsStatus('ACTIVE');
    setDriverGpsError('');
    if (accuracy !== null) setDriverGpsAccuracy(Math.round(accuracy));

    if (prevDriverGpsRef.current) {
      const movedKm = apiRegistry.map.constructor.haversineKm(
        prevDriverGpsRef.current.lat,
        prevDriverGpsRef.current.lng,
        coord.lat,
        coord.lng
      );
      if (movedKm > 0.005) {
        const brg = apiRegistry.map.constructor.calculateBearing(
          prevDriverGpsRef.current.lat,
          prevDriverGpsRef.current.lng,
          coord.lat,
          coord.lng
        );
        setDriverBearing(brg);
      }
    }
    prevDriverGpsRef.current = coord;

    const now = Date.now();
    if (now - lastDriverLocationSyncRef.current >= 4500) {
      lastDriverLocationSyncRef.current = now;
      const drvId = currentUserRef.current?.id || 'demo-driver-001';
      const vehType = currentUserRef.current?.vehicleType || driverVehicleType || 'BIKE';
      apiRegistry.map
        .updateDriverLocation({
          driverId: drvId,
          latitude: coord.lat,
          longitude: coord.lng,
          vehicleType: vehType
        })
        .catch(() => {});

      const ride = activeRideRef.current;
      if (ride?.ride_id && (ride.fromBackend || !isSimulationModeRef.current)) {
        const speedKmh = speedMs != null ? Math.round(speedMs * 3.6) : currentSpeedKmh || 25;
        apiRegistry.ride
          .updateRideLocation(ride.ride_id, {
            latitude: coord.lat,
            longitude: coord.lng,
            heading: driverBearing,
            speedKmh
          })
          .catch(() => {});
      }
    }
  };

  const requestDriverRealGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setDriverGpsStatus('UNSUPPORTED');
      setDriverGpsError('Trình duyệt không hỗ trợ Geolocation API.');
      return;
    }
    if (driverWatchIdRef.current !== null) {
      navigator.geolocation.clearWatch(driverWatchIdRef.current);
      driverWatchIdRef.current = null;
    }
    setDriverGpsStatus('LOCATING');
    setDriverGpsError('');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        driverMapUserInteractedRef.current = false;
        driverMapViewportKeyRef.current = '';
        syncDriverCoordinateToBackend(
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.accuracy,
          pos.coords.speed
        );
        driverLeafletMapRef.current?.setView([pos.coords.latitude, pos.coords.longitude], 15, { animate: true });
      },
      (err) => {
        if (err.code === 1) {
          setDriverGpsStatus('DENIED');
          setDriverGpsError('Trình duyệt chặn quyền GPS. Hãy cho phép Vị trí trên thanh địa chỉ.');
        } else {
          setDriverGpsStatus('DENIED');
          setDriverGpsError('Không lấy được tín hiệu GPS thực, dùng tọa độ Q.1 mặc định.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );

    driverWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        syncDriverCoordinateToBackend(
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.accuracy,
          pos.coords.speed
        );
      },
      () => {},
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
    );
  };

  useEffect(() => {
    const isDriverSession =
      currentUser && (currentUser.role === 'DRIVER' || activeTab === 'PARTNER') && driverOnline;
    if (!isDriverSession) {
      if (driverWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(driverWatchIdRef.current);
        driverWatchIdRef.current = null;
      }
      return;
    }
    requestDriverRealGps();
    return () => {
      if (driverWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(driverWatchIdRef.current);
        driverWatchIdRef.current = null;
      }
    };
  }, [currentUser?.id, currentUser?.role, activeTab, driverOnline]);

  // Live 1-second countdown ticker for scheduled rides
  useEffect(() => {
    const hasScheduledActive =
      Boolean(activeRide?.scheduledAt) ||
      Boolean(incomingRideOffer?.scheduledAt) ||
      customerRides.some((r) => r.scheduledAt && r.stage !== 'COMPLETED');
    if (!hasScheduledActive) return;
    setScheduleClockNow(Date.now());
    const timer = setInterval(() => {
      setScheduleClockNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [activeRide?.scheduledAt, incomingRideOffer?.scheduledAt, customerRides]);

  // Hydrate & Auto-Receive Driver's Assigned Ride (Auto-Dispatch Polling every 2.5s)
  useEffect(() => {
    const canRestore =
      currentUser &&
      (currentUser.role === 'DRIVER' || activeTab === 'PARTNER') &&
      !isSimulationMode &&
      !activeRide;
    if (!canRestore) return;
    let cancelled = false;
    const syncAssignedRide = async () => {
      try {
        const res = await apiRegistry.ride.getMyRides();
        if (cancelled || res?._mode !== 'LIVE_BACKEND') return;
        const list = Array.isArray(res.items) ? res.items : [];
        const mine = list.find(
          (r) =>
            r &&
            r.driver_id === currentUser.id &&
            (r.status === 'accepted' || r.status === 'in_progress')
        );
        if (!mine) return;
        const customerFare = Math.round(mine.final_price || mine.estimated_price || 35000);
        const restoredState =
          mine.status === 'in_progress'
            ? 'IN_PROGRESS'
            : mine.arrived_at
            ? 'ARRIVED'
            : 'ARRIVING';
        setActiveRide({
          ride_id: mine.id,
          pickupName: mine.pickup_address || 'Điểm đón khách hàng',
          dropoffName: mine.dropoff_address || 'Điểm trả khách hàng',
          pickupLat: mine.pickup_lat,
          pickupLng: mine.pickup_lng,
          customerLat: mine.customer_lat ?? mine.pickup_lat,
          customerLng: mine.customer_lng ?? mine.pickup_lng,
          dropoffLat: mine.dropoff_lat,
          dropoffLng: mine.dropoff_lng,
          fare: Math.round(customerFare * 0.8),
          state: restoredState,
          fromBackend: true,
          otp_code: mine.verification_otp || '1234',
          customerName: mine.customer_id || 'Khách hàng RideEat',
          customerPhone: '0901***888',
          distanceKm: mine.distance_km || 3.5,
          vehicleCode: (mine.vehicle_type || 'BIKE').toUpperCase(),
          scheduledAt: mine.scheduled_at || null,
          scheduledLabel: mine.scheduled_at ? new Date(mine.scheduled_at).toLocaleString('vi-VN') : null,
          handoverRequested: Boolean(mine.handover_requested),
          handoverReason: mine.handover_reason || null,
          assignmentScore: mine.assignment_score ?? null,
          assignmentReason: mine.assignment_reason || null,
          driver: {
            id: currentUser.id,
            name: currentUser.name || 'Tài xế RideEat',
            plate: currentUser.licensePlate || '59-X3 888.99',
            vehicle: currentUser.vehicleType || 'motorbike',
            rating: 4.98
          }
        });
        setRideStage(restoredState);
        if (driverSoundEnabledRef.current) {
          playSoundChime('DRIVER');
        }
      } catch (_) {}
    };
    syncAssignedRide();
    const timer = setInterval(syncAssignedRide, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [currentUser?.id, currentUser?.role, activeTab, isSimulationMode, activeRide]);

  // ============================================================================
  // DRIVER BACKEND POLLING (ONLY FOR UNCLAIMED HANDOVER SCHEDULED RIDES)
  // ============================================================================
  useEffect(() => {
    const canPoll =
      currentUser &&
      (currentUser.role === 'DRIVER' || activeTab === 'PARTNER') &&
      driverOnline &&
      !isSimulationMode &&
      !activeRide &&
      !incomingRideOffer;

    if (!canPoll) return;

    let cancelled = false;
    const drvCat = currentUser?.vehicleCategory || normalizeDriverVehicleCat(currentUser?.vehicleType) || 'BIKE';
    const pollAvailableRides = async () => {
      try {
        const res = await apiRegistry.ride.getAvailableRides();
        if (cancelled || res?._mode !== 'LIVE_BACKEND') return;
        const candidates = Array.isArray(res.items) ? res.items : [];
        const nextRide = candidates.find(
          (r) => {
            if (!r || !r.id) return false;
            if (r.driver_id && r.driver_id === currentUser?.id) return false;
            const isHandover =
              r.status === 'accepted' && Boolean(r.scheduled_at) && Boolean(r.handover_requested);
            if (!isHandover) return false;
            if (declinedRideIdsRef.current.has(r.id)) return false;
            const rideCat = normalizeDriverVehicleCat(r.vehicle_type) || 'BIKE';
            return rideCat === drvCat;
          }
        );
        if (nextRide) {
          const customerFare = Math.round(nextRide.final_price || nextRide.estimated_price || 35000);
          setIncomingRideOffer({
            rideId: nextRide.id,
            pickupName: nextRide.pickup_address || 'Điểm đón khách hàng',
            dropoffName: nextRide.dropoff_address || 'Điểm trả khách hàng',
            pickupLat: nextRide.pickup_lat,
            pickupLng: nextRide.pickup_lng,
            customerLat: nextRide.customer_lat ?? nextRide.pickup_lat,
            customerLng: nextRide.customer_lng ?? nextRide.pickup_lng,
            dropoffLat: nextRide.dropoff_lat,
            dropoffLng: nextRide.dropoff_lng,
            fare: Math.round(customerFare * 0.8),
            customerFare,
            distanceKm: nextRide.distance_km || 3.5,
            customerName: nextRide.customer_id || 'Khách hàng RideEat',
            customerPhone: '0901***888',
            vehicleCode: (nextRide.vehicle_type || 'BIKE').toUpperCase(),
            paymentMethod: (nextRide.payment_method || 'WALLET').toUpperCase(),
            otpCode: nextRide.verification_otp || '1234',
            scheduledAt: nextRide.scheduled_at || null,
            scheduledLabel: nextRide.scheduled_at ? new Date(nextRide.scheduled_at).toLocaleString('vi-VN') : null,
            handoverRequested: Boolean(nextRide.handover_requested),
            handoverReason: nextRide.handover_reason || null,
            fromBackend: true
          });
          if (driverSoundEnabledRef.current) {
            playSoundChime('DRIVER');
          }
        }
      } catch (_) {}
    };

    pollAvailableRides();
    const timer = setInterval(pollAvailableRides, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [currentUser?.id, currentUser?.role, activeTab, driverOnline, isSimulationMode, activeRide, incomingRideOffer]);

  // ============================================================================
  // LIVE MODE AUTO-DISPATCH RECEIVER FOR FOOD DELIVERY (DRIVER POLLS ASSIGNED ORDERS)
  // ============================================================================
  useEffect(() => {
    const drvCat = currentUser?.vehicleCategory || normalizeDriverVehicleCat(currentUser?.vehicleType) || 'BIKE';
    const canPollFoodDriver =
      (currentUser?.role === 'DRIVER' || activeTab === 'PARTNER') &&
      drvCat === 'BIKE' &&
      driverOnline &&
      !isSimulationMode &&
      !activeFoodDelivery;

    if (!canPollFoodDriver) return;

    let cancelled = false;
    const pollAssignedFoodOrders = async () => {
      try {
        const res = await apiRegistry.food.listOrders();
        if (cancelled || res?._mode !== 'LIVE_BACKEND') return;
        const orders = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
        const assignedOrder = orders.find(
          (o) =>
            o &&
            o.id &&
            o.driver_id === currentUser?.id &&
            ['pending', 'confirmed', 'preparing', 'delivering'].includes(String(o.status).toLowerCase())
        );
        if (assignedOrder) {
          const matchedRest = restaurants.find((r) => r.id === assignedOrder.restaurant_id);
          const s = String(assignedOrder.status || 'confirmed').toLowerCase();
          const mappedDriverState =
            s === 'delivering'
              ? 'PICKED_UP'
              : s === 'preparing'
              ? 'READY'
              : 'WAITING_KITCHEN';
          setActiveFoodDelivery({
            orderId: assignedOrder.id,
            restaurantId: assignedOrder.restaurant_id,
            backendStatus: s,
            restaurantName: assignedOrder.restaurant_name || matchedRest?.name || 'Bếp Trung Tâm RideEat Kitchen',
            restaurantAddress: matchedRest?.address || 'Quận 1, TP.HCM',
            customerName: assignedOrder.customer_id || 'Khách hàng RideEat',
            customerPhone: '0908***123',
            deliveryAddress: assignedOrder.delivery_address || 'Điểm giao TP.HCM',
            items: (assignedOrder.items || []).map((it) => ({
              name: it.name,
              qty: it.quantity || it.qty || 1,
              price: it.price || 0
            })),
            total: Math.round(assignedOrder.total_amount || 0),
            deliveryFee: Math.round(assignedOrder.delivery_fee || 15000),
            pickupPin:
              assignedOrder.pickup_pin && /^\d{4}$/.test(String(assignedOrder.pickup_pin))
                ? String(assignedOrder.pickup_pin)
                : deriveNumericPickupPin(assignedOrder.id),
            assignmentScore: assignedOrder.assignment_score ?? null,
            assignmentReason: assignedOrder.assignment_reason || null,
            state: mappedDriverState,
            pickedUp: mappedDriverState === 'PICKED_UP',
            fromBackend: true
          });
          if (driverSoundEnabledRef.current) {
            playSoundChime('DRIVER');
          }
        }
      } catch (_) {}
    };

    pollAssignedFoodOrders();
    const timer = setInterval(pollAssignedFoodOrders, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [currentUser?.id, currentUser?.role, activeTab, driverOnline, isSimulationMode, activeFoodDelivery, restaurants]);

  useEffect(() => {
    const isLiveCustomerFood =
      currentUser?.role !== 'DRIVER' &&
      currentUser?.role !== 'RESTAURANT' &&
      activeFoodOrder?.order_id &&
      activeFoodOrder?.fromBackend &&
      !isSimulationMode &&
      activeFoodOrder.state !== 'DELIVERED' &&
      activeFoodOrder.state !== 'CANCELLED';

    if (!isLiveCustomerFood) return;

    const mapStatus = (st) => {
      const s = String(st || '').toLowerCase();
      if (s === 'cancelled') return 'CANCELLED';
      if (s === 'confirmed') return 'CONFIRMED';
      if (s === 'preparing') return 'PREPARING';
      if (s === 'delivering') return 'DELIVERING';
      if (s === 'completed') return 'DELIVERED';
      return 'CONFIRMED';
    };

    let cancelled = false;
    const pollOrder = async () => {
      try {
        const res = await apiRegistry.food.getOrderById(activeFoodOrder.order_id);
        if (cancelled || res?._mode !== 'LIVE_BACKEND' || !res?.status) return;
        const mapped = mapStatus(res.status);
        const backendSt = String(res.status || 'pending').toLowerCase();
        setActiveFoodOrder((curr) => {
          if (!curr || curr.order_id !== activeFoodOrder.order_id) return curr;
          const matchedDrv = res.driver_id ? DEMO_DRIVER_ACCOUNTS.find((d) => d.id === res.driver_id) : null;
          const shipper = res.driver_id
            ? matchedDrv
              ? { id: matchedDrv.id, name: matchedDrv.name, plate: matchedDrv.licensePlate }
              : { id: res.driver_id, name: `Tài xế (${res.driver_id.slice(0, 8)})`, plate: '59-X3 888.99' }
            : null;
          const nextReason = res.assignment_reason ?? null;
          if (
            curr.state === mapped &&
            curr.backendStatus === backendSt &&
            (shipper?.id || null) === (curr.shipper?.id || null) &&
            (curr.assignmentReason || null) === nextReason &&
            !res.cancel_reason
          ) {
            return curr;
          }
          return {
            ...curr,
            state: mapped,
            status: mapped,
            backendStatus: backendSt,
            shipper,
            assignmentScore: res.assignment_score ?? null,
            assignmentReason: nextReason,
            cancelReason: res.cancel_reason || curr.cancelReason
          };
        });
      } catch (_) {}
    };

    const timer = setInterval(pollOrder, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [currentUser?.role, activeFoodOrder?.order_id, activeFoodOrder?.fromBackend, activeFoodOrder?.state, isSimulationMode]);

  // Driver active food order polling (wait for restaurant confirmation & cooking -> ready for pickup)
  useEffect(() => {
    const isDriverActiveFood =
      (currentUser?.role === 'DRIVER' || activeTab === 'PARTNER') &&
      activeFoodDelivery?.orderId &&
      activeFoodDelivery?.fromBackend &&
      !isSimulationMode &&
      activeFoodDelivery.state !== 'DELIVERED' &&
      activeFoodDelivery.state !== 'CANCELLED';

    if (!isDriverActiveFood) return;

    let cancelled = false;
    const pollDriverFood = async () => {
      try {
        const res = await apiRegistry.food.getOrderById(activeFoodDelivery.orderId);
        if (cancelled || res?._mode !== 'LIVE_BACKEND' || !res?.status) return;
        const s = String(res.status).toLowerCase();
        const mappedDriverState =
          s === 'cancelled'
            ? 'CANCELLED'
            : s === 'completed'
            ? 'DELIVERED'
            : s === 'delivering'
            ? 'PICKED_UP'
            : s === 'preparing'
            ? 'READY'
            : 'WAITING_KITCHEN';
        if (res.driver_id !== currentUser?.id) {
          setActiveFoodDelivery(null);
          return;
        }
        if ((evt.nextStatus === 'DELIVERED' || evt.nextStatus === 'CANCELLED') && !isSimulationModeRef.current) {
        const uid = currentUserRef.current?.id;
        if (uid) {
          syncBackendWallet(uid);
          setTimeout(() => syncBackendWallet(uid), 1200);
        }
      }
      setActiveFoodDelivery((curr) => {
          if (!curr || curr.orderId !== activeFoodDelivery.orderId) return curr;
          if (curr.state === mappedDriverState && curr.backendStatus === s) return curr;
          return {
            ...curr,
            state: mappedDriverState,
            backendStatus: s,
            pickedUp: mappedDriverState === 'PICKED_UP' || mappedDriverState === 'DELIVERED'
          };
        });
      } catch (_) {}
    };

    pollDriverFood();
    const timer = setInterval(pollDriverFood, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [currentUser?.role, activeTab, activeFoodDelivery?.orderId, activeFoodDelivery?.fromBackend, activeFoodDelivery?.state, isSimulationMode]);

  useEffect(() => {
    const canPollMerchant = (currentUser?.role === 'RESTAURANT' || activeTab === 'MERCHANT') && !isSimulationMode;
    if (!canPollMerchant) return;

    const mapStatus = (st) => {
      const s = String(st || '').toLowerCase();
      if (s === 'cancelled') return 'CANCELLED';
      if (s === 'confirmed') return 'CONFIRMED';
      if (s === 'preparing') return 'PREPARING';
      if (s === 'delivering') return 'DELIVERING';
      if (s === 'completed') return 'DELIVERED';
      return 'PENDING';
    };

    const getVnDateKey = (isoStr) => {
      try {
        const d = isoStr ? new Date(isoStr) : new Date();
        return new Date(d.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10);
      } catch (_) {
        return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
      }
    };

    const ownedRest = restaurants.find(
      (r) =>
        (currentUser?.restaurantId && r.id === currentUser.restaurantId) ||
        (currentUser?.id && r.ownerId === currentUser.id)
    );
    const restTargetId = currentUser?.restaurantId || ownedRest?.id || null;

    let cancelled = false;
    const pollMerchantOrders = async () => {
      try {
        const [res, statsRes, ratingRes] = await Promise.all([
          apiRegistry.food.listOrders(restTargetId),
          apiRegistry.food.getMerchantStats(restTargetId),
          restTargetId ? apiRegistry.rating.getTargetRatingSummary('restaurant', restTargetId) : Promise.resolve(null)
        ]);
        if (cancelled) return;

        const list = res?._mode === 'LIVE_BACKEND'
          ? (Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [])
          : [];

        if (res?._mode === 'LIVE_BACKEND') {
          const scopedList = restTargetId
            ? list.filter((ord) => ord?.restaurant_id === restTargetId)
            : list;
          setMerchantOrders((prev) => {
            const prevMap = new Map(prev.map((o) => [o.orderId, o]));
            const nextOrders = [];
            scopedList.forEach((ord) => {
              if (!ord?.id) return;
              const mappedStatus = mapStatus(ord.status);
              const matchedRest = restaurants.find((r) => r.id === ord.restaurant_id);
              const existing = prevMap.get(ord.id);
              const matchedDrv = ord.driver_id
                ? DEMO_DRIVER_ACCOUNTS.find((d) => d.id === ord.driver_id)
                : null;
              const shipperInfo = ord.driver_id
                ? matchedDrv
                  ? {
                      id: matchedDrv.id,
                      name: matchedDrv.name,
                      phone: matchedDrv.phone || '0988***456',
                      plate: matchedDrv.licensePlate || '59-X3 888.99'
                    }
                  : {
                      id: ord.driver_id,
                      name: `Tài xế (${ord.driver_id.slice(0, 8)})`,
                      phone: '0988***456',
                      plate: '59-X3 888.99'
                    }
                : null;

              nextOrders.push({
                orderId: ord.id,
                restaurantId: ord.restaurant_id,
                restaurantName: ord.restaurant_name || matchedRest?.name || existing?.restaurantName || 'Nhà hàng RideEat',
                restaurantAddress: matchedRest?.address || existing?.restaurantAddress || 'Quận 1, TP.HCM',
                deliveryAddress: ord.delivery_address || existing?.deliveryAddress || 'TP.HCM',
                customerName: existing?.customerName || ord.customer_id || 'Khách hàng',
                customerPhone: existing?.customerPhone || '0908***123',
                orderTime: existing?.orderTime || 'Vừa xong',
                createdAt: ord.created_at || existing?.createdAt || null,
                status: mappedStatus,
                cancelReason: ord.cancel_reason || existing?.cancelReason || '',
                prepMinutes: 15,
                deliveryFee: Math.round(ord.delivery_fee || 15000),
                subtotal: Math.round(ord.subtotal ?? ord.total_amount ?? 0),
                pickupPin:
                  (ord.pickup_pin && /^\d{4}$/.test(String(ord.pickup_pin)) ? String(ord.pickup_pin) : null) ||
                  (existing?.pickupPin && /^\d{4}$/.test(String(existing.pickupPin)) ? String(existing.pickupPin) : null) ||
                  deriveNumericPickupPin(ord.id),
                shipper: shipperInfo,
                items: (ord.items || []).map((it) => ({
                  name: it.name,
                  qty: it.quantity || it.qty || 1,
                  price: it.price || 0
                })),
                total: Math.round(ord.total_amount || 0),
                fromBackend: true
              });
            });
            return nextOrders;
          });
        }

        const realRatingAvg =
          ratingRes && typeof ratingRes.average_stars === 'number' && Number(ratingRes.total_reviews || 0) > 0
            ? Number(ratingRes.average_stars)
            : null;
        const realRatingCount = Number(ratingRes?.total_reviews || 0);

        if (statsRes && statsRes.today && statsRes.all_time) {
          const todayRev = Math.round(statsRes.today.revenue_vnd || 0);
          const todayCount = Number(statsRes.today.completed_count || 0);
          setMerchantTodayRevenue(todayRev);
          setMerchantCompletedOrdersCount(todayCount);
          setMerchantStats({
            todayRevenue: todayRev,
            todayGross: Math.round(statsRes.today.gross_total_vnd || 0),
            todayCompleted: todayCount,
            allTimeRevenue: Math.round(statsRes.all_time.revenue_vnd || 0),
            allTimeGross: Math.round(statsRes.all_time.gross_total_vnd || 0),
            allTimeCompleted: Number(statsRes.all_time.completed_count || 0),
            completionRate: Number(statsRes.all_time.completion_rate_pct ?? 100),
            ratingAvg: realRatingAvg,
            ratingCount: realRatingCount
          });
        } else if (res?._mode === 'LIVE_BACKEND') {
          const todayKey = getVnDateKey(null);
          let tRev = 0;
          let tGross = 0;
          let tDone = 0;
          let aRev = 0;
          let aGross = 0;
          let aDone = 0;
          let aCancelled = 0;
          list.forEach((ord) => {
            const st = String(ord?.status || '').toLowerCase();
            if (st === 'completed') {
              const sub = Math.round((ord.subtotal ?? ord.total_amount ?? 0) * 0.9);
              const tot = Math.round(ord.total_amount || 0);
              aRev += sub;
              aGross += tot;
              aDone += 1;
              if (getVnDateKey(ord.created_at) === todayKey) {
                tRev += sub;
                tGross += tot;
                tDone += 1;
              }
            } else if (st === 'cancelled') {
              aCancelled += 1;
            }
          });
          const settled = aDone + aCancelled;
          const rate = settled > 0 ? Math.round((aDone * 1000) / settled) / 10 : 100;
          setMerchantTodayRevenue(tRev);
          setMerchantCompletedOrdersCount(tDone);
          setMerchantStats({
            todayRevenue: tRev,
            todayGross: tGross,
            todayCompleted: tDone,
            allTimeRevenue: aRev,
            allTimeGross: aGross,
            allTimeCompleted: aDone,
            completionRate: rate,
            ratingAvg: realRatingAvg,
            ratingCount: realRatingCount
          });
        }
      } catch (_) {}
    };

    pollMerchantOrders();
    const timer = setInterval(pollMerchantOrders, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [currentUser?.id, currentUser?.role, currentUser?.restaurantId, activeTab, isSimulationMode, restaurants, partnerStatsTick]);

  useEffect(() => {
    const canPollDriver = (currentUser?.role === 'DRIVER' || activeTab === 'PARTNER') && !isSimulationMode && Boolean(currentUser?.id);
    if (!canPollDriver) return;

    let cancelled = false;
    const pollDriverStats = async () => {
      try {
        const [rideStatsRes, foodStatsRes, ratingRes] = await Promise.all([
          apiRegistry.ride.getDriverRideStats(),
          apiRegistry.food.getDriverFoodStats(),
          apiRegistry.rating.getTargetRatingSummary('driver', currentUser.id)
        ]);
        if (cancelled) return;

        const hasLiveRide = Boolean(rideStatsRes && rideStatsRes.today && rideStatsRes.all_time);
        const hasLiveFood = Boolean(foodStatsRes && foodStatsRes.today && foodStatsRes.all_time);
        if (!hasLiveRide && !hasLiveFood) return;

        const todayIncome =
          Math.round(rideStatsRes?.today?.income_vnd || 0) +
          Math.round(foodStatsRes?.today?.income_vnd || 0);
        const todayDone =
          Number(rideStatsRes?.today?.completed_count || 0) +
          Number(foodStatsRes?.today?.completed_count || 0);
        const allIncome =
          Math.round(rideStatsRes?.all_time?.income_vnd || 0) +
          Math.round(foodStatsRes?.all_time?.income_vnd || 0);
        const allDone =
          Number(rideStatsRes?.all_time?.completed_count || 0) +
          Number(foodStatsRes?.all_time?.completed_count || 0);
        const allCancelled =
          Number(rideStatsRes?.all_time?.cancelled_count || 0) +
          Number(foodStatsRes?.all_time?.cancelled_count || 0);
        const settled = allDone + allCancelled;
        const rate = settled > 0 ? Math.round((allDone * 1000) / settled) / 10 : 100;
        const realRatingAvg =
          ratingRes && typeof ratingRes.average_stars === 'number' && Number(ratingRes.total_reviews || 0) > 0
            ? Number(ratingRes.average_stars)
            : null;
        const realRatingCount = Number(ratingRes?.total_reviews || 0);

        setDriverTodayIncome(todayIncome);
        setDriverCompletedRidesCount(todayDone);
        setDriverStats({
          todayIncome,
          todayCompleted: todayDone,
          allTimeIncome: allIncome,
          allTimeCompleted: allDone,
          completionRate: rate,
          ratingAvg: realRatingAvg,
          ratingCount: realRatingCount
        });
      } catch (_) {}
    };

    pollDriverStats();
    const timer = setInterval(pollDriverStats, 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [currentUser?.id, currentUser?.role, activeTab, isSimulationMode, partnerStatsTick]);

  // ============================================================================
  // CUSTOMER MULTI-RIDE BACKEND WEBSOCKET + BACKUP POLLING FOR PARALLEL RIDES
  // ============================================================================
  const customerBackendRideIdsKey = customerRides
    .filter((r) => r.fromBackend && r.stage !== 'COMPLETED' && r.stage !== 'CANCELLED')
    .map((r) => r.ride_id)
    .sort()
    .join(',');

  useEffect(() => {
    const isCustomerRole = currentUser?.role && currentUser.role !== 'DRIVER' && currentUser.role !== 'RESTAURANT';
    const activeIds = customerBackendRideIdsKey ? customerBackendRideIdsKey.split(',').filter(Boolean) : [];

    // Close sockets that are no longer active
    customerRideWsMapRef.current.forEach((ws, id) => {
      if (!isCustomerRole || !activeIds.includes(id)) {
        try { ws?.close(); } catch (_) {}
        customerRideWsMapRef.current.delete(id);
      }
    });

    if (!isCustomerRole || activeIds.length === 0) return;

    const applyBackendCustomerRideState = (rideId, rideData) => {
      if (!rideData || !rideData.status) return;
      const st = String(rideData.status).toLowerCase();
      const currentTarget = customerRidesRef.current.find((r) => r.ride_id === rideId);
      if (!currentTarget) return;

      if (st === 'cancelled') {
        const ws = customerRideWsMapRef.current.get(rideId);
        if (ws) {
          try { ws.close(); } catch (_) {}
          customerRideWsMapRef.current.delete(rideId);
        }
        setCustomerRides((prev) => prev.filter((r) => r.ride_id !== rideId));
        if (focusedCustomerRideIdRef.current === rideId) {
          setFocusedCustomerRideId(null);
          setRideBookingStep('LOCATION');
        }
        return;
      }

      const nextCoord =
        rideData.current_lat != null && rideData.current_lng != null
          ? [rideData.current_lat, rideData.current_lng]
          : null;

      let nextStage = currentTarget.stage;
      let nextDriver = currentTarget.driver;
      let nextSpeed = currentTarget.currentSpeedKmh || 0;
      let becameAccepted = false;
      let becameInProgress = false;
      let becameCompleted = false;

      if (st === 'searching') {
        nextStage = 'SEARCHING';
        nextDriver = null;
        nextSpeed = 0;
      } else if (st === 'accepted' && (currentTarget.stage === 'SEARCHING' || (rideData.driver_id && currentTarget.driver?.id !== rideData.driver_id))) {
        nextStage = rideData.arrived_at ? 'ARRIVED' : 'ARRIVING';
        nextSpeed = rideData.arrived_at ? 0 : 28;
        becameAccepted = currentTarget.stage === 'SEARCHING' || (rideData.driver_id && currentTarget.driver?.id !== rideData.driver_id);
        const matchedAccount = DEMO_DRIVER_ACCOUNTS.find((d) => d.id === rideData.driver_id);
        nextDriver = {
          id: rideData.driver_id || 'demo-driver-001',
          name: matchedAccount ? matchedAccount.name : `Tài xế ${rideData.driver_id || 'trực tuyến'}`,
          plate: matchedAccount?.licensePlate || '59-X3 888.99',
          vehicle: matchedAccount?.vehicle || 'Xe đối tác RideEat',
          rating: 4.98
        };
      } else if (st === 'accepted' && rideData.arrived_at && currentTarget.stage === 'ARRIVING') {
        nextStage = 'ARRIVED';
        nextSpeed = 0;
      } else if (st === 'in_progress' && currentTarget.stage !== 'IN_PROGRESS') {
        nextStage = 'IN_PROGRESS';
        nextSpeed = 32;
        becameInProgress = true;
      } else if (st === 'completed' && currentTarget.stage !== 'COMPLETED') {
        nextStage = 'COMPLETED';
        nextSpeed = 0;
        becameCompleted = true;
      }

      setCustomerRides((prev) =>
        prev.map((r) => {
          if (r.ride_id !== rideId) return r;
          return {
            ...r,
            stage: nextStage,
            state: nextStage === 'SEARCHING' ? 'REQUESTED' : nextStage,
            driver: st === 'searching' ? null : (nextDriver || r.driver),
            assignmentScore:
              rideData.assignment_score !== undefined
                ? rideData.assignment_score
                : r.assignmentScore,
            assignmentReason:
              rideData.assignment_reason !== undefined
                ? rideData.assignment_reason
                : r.assignmentReason,
            handoverRequested:
              rideData.handover_requested !== undefined
                ? Boolean(rideData.handover_requested)
                : r.handoverRequested,
            handoverReason:
              rideData.handover_reason !== undefined
                ? rideData.handover_reason
                : r.handoverReason,
            otp_code: rideData.verification_otp || r.otp_code,
            liveDriverCoord: st === 'searching' ? null : (nextCoord || r.liveDriverCoord),
            currentSpeedKmh: nextSpeed
          };
        })
      );

      if (becameAccepted) {
        const targetPickup = { lat: currentTarget.pickupLat, lng: currentTarget.pickupLng };
        const drvStart = nextCoord
          ? { lat: nextCoord[0], lng: nextCoord[1] }
          : { lat: targetPickup.lat + 0.0028, lng: targetPickup.lng + 0.002 };
        apiRegistry.map
          .calculateApproachRoute(drvStart, targetPickup, currentTarget.vehicleCode || 'BIKE')
          .then((r) => {
            if (r?.polyline?.length) {
              setCustomerRides((prev) =>
                prev.map((item) => (item.ride_id === rideId ? { ...item, approachPolyline: r.polyline } : item))
              );
            }
          })
          .catch(() => {});
        playSoundChime('DRIVER');
      } else if (becameInProgress) {
        playSoundChime('DRIVER');
      } else if (becameCompleted) {
        playSoundChime('DRIVER');
        if (!promptedRatingRideIdsRef.current.has(rideId)) {
          promptedRatingRideIdsRef.current.add(rideId);
          setRatingTargetRide({ ...currentTarget, stage: 'COMPLETED', state: 'COMPLETED', driver: nextDriver });
          setShowRatingModal(true);
        }
      }
    };

    activeIds.forEach((rideId) => {
      if (customerRideWsMapRef.current.has(rideId)) return;
      const ws = apiRegistry.ride.openRideWebSocket(rideId, (msg) => {
        if (!msg || !msg.event) return;
        if ((msg.event === 'ride.accepted' || msg.event === 'ride.driver_reassigned') && msg.ride) {
          applyBackendCustomerRideState(rideId, { ...msg.ride, status: 'accepted', handover_requested: false });
        } else if (msg.event === 'ride.searching' && msg.ride) {
          applyBackendCustomerRideState(rideId, { ...msg.ride, status: 'searching', driver_id: null, handover_requested: false });
        } else if (msg.event === 'ride.arrived') {
          applyBackendCustomerRideState(rideId, { status: 'accepted', arrived_at: msg.arrived_at || new Date().toISOString() });
        } else if (msg.event === 'ride.handover_requested' && msg.ride) {
          applyBackendCustomerRideState(rideId, { ...msg.ride, status: 'accepted', handover_requested: true });
        } else if (msg.event === 'ride.handover_cancelled') {
          applyBackendCustomerRideState(rideId, { status: 'accepted', handover_requested: false });
        } else if (msg.event === 'ride.started') {
          applyBackendCustomerRideState(rideId, { status: 'in_progress' });
        } else if (msg.event === 'ride.completed') {
          applyBackendCustomerRideState(rideId, { status: 'completed' });
        } else if (msg.event === 'ride.cancelled') {
          applyBackendCustomerRideState(rideId, { status: 'cancelled' });
        } else if (msg.event === 'ride.chat_message' && msg.message) {
          appendRideChatMessage(rideId, msg.message);
        } else if (msg.event === 'ride.customer_location_updated' && msg.latitude != null && msg.longitude != null) {
          setCustomerRides((prev) =>
            prev.map((r) =>
              r.ride_id === rideId ? { ...r, customerLat: msg.latitude, customerLng: msg.longitude } : r
            )
          );
        } else if (msg.event === 'ride.location_updated' && msg.latitude != null && msg.longitude != null) {
          setCustomerRides((prev) =>
            prev.map((r) =>
              r.ride_id === rideId
                ? {
                    ...r,
                    liveDriverCoord: [msg.latitude, msg.longitude],
                    driverBearing: msg.heading != null ? msg.heading : r.driverBearing,
                    currentSpeedKmh: msg.speed_kmh != null ? msg.speed_kmh : r.currentSpeedKmh
                  }
                : r
            )
          );
        }
      });
      customerRideWsMapRef.current.set(rideId, ws);
    });

    const pollAllActiveRides = async () => {
      await Promise.allSettled(
        activeIds.map(async (rideId) => {
          try {
            const res = await apiRegistry.ride.getRideById(rideId);
            if (res && res._mode === 'LIVE_BACKEND') {
              applyBackendCustomerRideState(rideId, res);
            }
          } catch (_) {}
        })
      );
    };
    pollAllActiveRides();
    const timer = setInterval(pollAllActiveRides, 2500);

    return () => {
      clearInterval(timer);
    };
  }, [currentUser?.role, customerBackendRideIdsKey]);

  // Driver live WebSocket for incoming chat messages & trip cancellation
  useEffect(() => {
    const isDriverOnTrip =
      (currentUser?.role === 'DRIVER' || activeTab === 'PARTNER') &&
      activeRide?.ride_id &&
      activeRide?.fromBackend &&
      activeRide?.state !== 'COMPLETED';

    if (!isDriverOnTrip) {
      if (driverRideWsRef.current) {
        try { driverRideWsRef.current.close(); } catch (_) {}
        driverRideWsRef.current = null;
      }
      return;
    }

    const rideId = activeRide.ride_id;
    const ws = apiRegistry.ride.openRideWebSocket(rideId, (msg) => {
      if (!msg || !msg.event) return;
      if (msg.event === 'ride.chat_message' && msg.message) {
        appendRideChatMessage(rideId, msg.message);
      } else if (msg.event === 'ride.customer_location_updated' && msg.latitude != null && msg.longitude != null) {
        setActiveRide((curr) =>
          curr && curr.ride_id === rideId
            ? { ...curr, customerLat: msg.latitude, customerLng: msg.longitude }
            : curr
        );
      } else if (msg.event === 'ride.driver_reassigned' && msg.ride?.driver_id && msg.ride.driver_id !== currentUser?.id) {
        setActiveRide(null);
        setRideStage('IDLE');
        setOtpVerifyMessage('');
        alert(`✅ Đã có tài xế khác nhận thay chuyến đặt lịch #${rideId}. Chuyến của bạn đã được hủy thành công!`);
      } else if (msg.event === 'ride.cancelled') {
        setActiveRide(null);
        setRideStage('IDLE');
        if (chatModalRideRef.current?.rideId === rideId) {
          setChatModalRide(null);
        }
        alert('Khách hàng đã hủy cuốc xe này.');
      }
    });
    driverRideWsRef.current = ws;

    // Heartbeat: keep pushing driver GPS & pulling latest customer GPS every 4s even when stationary
    const syncMutualLocation = async () => {
      try {
        const gps = driverGpsCoordRef.current;
        if (gps) {
          await apiRegistry.ride.updateRideLocation(rideId, {
            latitude: gps.lat,
            longitude: gps.lng,
            heading: driverBearing || 0,
            speedKmh: currentSpeedKmh || 0
          });
          soaEventBus.publish('RIDE_DRIVER_LOCATION', { rideId, latitude: gps.lat, longitude: gps.lng });
        }
        const latest = await apiRegistry.ride.getRideById(rideId);
        if (latest && latest._mode === 'LIVE_BACKEND') {
          if (String(latest.status || '').toLowerCase() === 'cancelled') {
            setActiveRide(null);
            setRideStage('IDLE');
            return;
          }
          if (latest.driver_id && currentUser?.id && latest.driver_id !== currentUser.id) {
            setActiveRide(null);
            setRideStage('IDLE');
            setOtpVerifyMessage('');
            alert(`✅ Đã có tài xế khác nhận thay chuyến đặt lịch #${rideId}. Chuyến của bạn đã được hủy thành công!`);
            return;
          }
          setActiveRide((curr) =>
            curr && curr.ride_id === rideId
              ? {
                  ...curr,
                  customerLat: latest.customer_lat ?? curr.customerLat,
                  customerLng: latest.customer_lng ?? curr.customerLng,
                  handoverRequested: Boolean(latest.handover_requested),
                  handoverReason: latest.handover_reason || null,
                  state:
                    latest.arrived_at && curr.state === 'ARRIVING'
                      ? 'ARRIVED'
                      : curr.state
                }
              : curr
          );
        }
      } catch (_) {}
    };
    syncMutualLocation();
    const locTimer = setInterval(syncMutualLocation, 4000);

    return () => {
      clearInterval(locTimer);
      if (driverRideWsRef.current) {
        try { driverRideWsRef.current.close(); } catch (_) {}
        driverRideWsRef.current = null;
      }
    };
  }, [currentUser?.role, activeTab, activeRide?.ride_id, activeRide?.fromBackend, activeRide?.state]);

  // Backup polling when chat modal is open
  useEffect(() => {
    const rideId = chatModalRide?.rideId;
    if (!rideId) return;
    let cancelled = false;
    const syncMessages = async () => {
      try {
        const res = await apiRegistry.ride.getRideMessages(rideId);
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        if (cancelled || list.length === 0) return;
        setRideChatsMap((prev) => {
          const cur = prev[rideId] || [];
          const seen = new Set(cur.map((m) => m.id));
          let changed = false;
          const merged = [...cur];
          list.forEach((m) => {
            if (m && !seen.has(m.id)) {
              seen.add(m.id);
              merged.push(m);
              changed = true;
            }
          });
          return changed ? { ...prev, [rideId]: merged } : prev;
        });
      } catch (_) {}
    };
    const timer = setInterval(syncMessages, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [chatModalRide?.rideId]);

  useEffect(() => {
    apiRegistry.promo.getVouchers().then((res) => {
      if (res.vouchers) setVouchers(res.vouchers);
    });
  }, []);

  const syncRestaurantListAndStock = (list) => {
    setRestaurants(list);
    setMenuStockStatus((prev) => {
      const next = { ...prev };
      list.forEach((r) => {
        (r.menu || []).forEach((d) => {
          if (d?.id) next[d.id] = d.isAvailable !== false;
        });
      });
      return next;
    });
    if (list.length > 0) {
      setSelectedRestaurant((curr) => {
        if (curr && list.some((r) => r.id === curr.id)) {
          return list.find((r) => r.id === curr.id);
        }
        return list[0];
      });
    } else {
      setSelectedRestaurant(null);
    }
  };

  // Load & Search Restaurants (supports live backend ?search=...&lat=...&lng=...&max_distance_km=...)
  useEffect(() => {
    let cancelled = false;
    setFoodSearchLoading(true);
    const userPoint = locationsList.find((l) => l.id === pickupId) || locationsList[0];
    const fetchCatalog = () =>
      apiRegistry.food.getRestaurants(foodSearchQuery, {
        lat: userPoint?.lat ?? 10.7726,
        lng: userPoint?.lng ?? 106.698,
        maxDistanceKm: foodMaxDistanceKm
      });

    const timer = setTimeout(() => {
      fetchCatalog()
        .then((res) => {
          if (cancelled) return;
          const list = Array.isArray(res?.restaurants) ? res.restaurants : [];
          syncRestaurantListAndStock(list);
        })
        .finally(() => {
          if (!cancelled) setFoodSearchLoading(false);
        });
    }, foodSearchQuery ? 260 : 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [foodSearchQuery, foodMaxDistanceKm, pickupId, activeTab]);

  useEffect(() => {
    if (activeTab !== 'FOOD' && activeTab !== 'CART') return;
    apiRegistry.food
      .getDeliveryPricing()
      .then((cfg) => {
        if (cfg && cfg.base_delivery_fee != null) {
          setFoodDeliveryPricing((prev) => ({ ...prev, ...cfg }));
        }
      })
      .catch(() => {});
  }, [activeTab, pricingRefreshTick]);

  // Real-time WebSocket Push for Menu Stock & Restaurant Open/Close (replaces 4s polling)
  useEffect(() => {
    const shouldListen = activeTab === 'FOOD' || activeTab === 'CART' || activeTab === 'MERCHANT';
    if (!shouldListen) return undefined;

    let closedByCleanup = false;
    let ws = null;
    let reconnectTimer = null;
    let hasConnectedOnce = false;

    const refreshCatalogOnce = () => {
      const userPoint = locationsList.find((l) => l.id === pickupId) || locationsList[0];
      apiRegistry.food
        .getRestaurants(foodSearchQuery, {
          lat: userPoint?.lat ?? 10.7726,
          lng: userPoint?.lng ?? 106.698,
          maxDistanceKm: foodMaxDistanceKm
        })
        .then((res) => {
          if (closedByCleanup) return;
          const list = Array.isArray(res?.restaurants) ? res.restaurants : [];
          if (list.length > 0) syncRestaurantListAndStock(list);
        })
        .catch(() => {});
    };

    const connectMenuWs = () => {
      if (closedByCleanup) return;
      ws = apiRegistry.food.openMenuStockWebSocket((msg) => {
        if (!msg || !msg.event) return;
        if (msg.event === 'ws.connected') {
          if (hasConnectedOnce) {
            // One-shot catch-up only after an actual reconnect
            refreshCatalogOnce();
          }
          hasConnectedOnce = true;
          return;
        }
        if (msg.event === 'menu.stock_changed' && msg.item_id) {
          const nextAvail = msg.is_available !== false;
          const nextPrice = msg.price != null ? Math.round(Number(msg.price)) : null;
          setMenuStockStatus((prev) => ({
            ...prev,
            [msg.item_id]: nextAvail
          }));
          const patchDish = (d) =>
            d.id === msg.item_id
              ? { ...d, isAvailable: nextAvail, ...(nextPrice != null ? { price: nextPrice } : {}) }
              : d;
          setRestaurants((prev) =>
            prev.map((r) =>
              !msg.restaurant_id || r.id === msg.restaurant_id ? { ...r, menu: (r.menu || []).map(patchDish) } : r
            )
          );
          setSelectedRestaurant((prev) =>
            prev && (!msg.restaurant_id || prev.id === msg.restaurant_id)
              ? { ...prev, menu: (prev.menu || []).map(patchDish) }
              : prev
          );
        } else if (msg.event === 'restaurant.open_changed' && msg.restaurant_id) {
          const nextOpen = msg.is_open !== false;
          setRestaurants((prev) =>
            prev.map((r) => (r.id === msg.restaurant_id ? { ...r, isOpen: nextOpen } : r))
          );
          setSelectedRestaurant((prev) =>
            prev && prev.id === msg.restaurant_id ? { ...prev, isOpen: nextOpen } : prev
          );
        } else if (msg.event === 'menu.item_added') {
          refreshCatalogOnce();
        }
      });

      if (ws) {
        ws.addEventListener('close', () => {
          if (!closedByCleanup) {
            reconnectTimer = setTimeout(connectMenuWs, 5000);
          }
        });
      }
    };

    connectMenuWs();

    return () => {
      closedByCleanup = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) {
        try {
          ws.close();
        } catch (_) {}
      }
    };
  }, [activeTab]);

  const fetchAreaWeather = async () => {
    const pickup = locationsList.find((l) => l.id === pickupId) || locationsList[0];
    try {
      const info = await apiRegistry.ride.getAreaWeather(pickup?.lat ?? 10.7726, pickup?.lng ?? 106.698, false);
      if (info) {
        setWeather(info.is_raining ? 'RAIN' : 'CLEAR');
      }
    } catch (_) {}
  };

  useEffect(() => {
    fetchAreaWeather();
    const timer = setInterval(() => {
      fetchAreaWeather();
    }, 30 * 60 * 1000);
    return () => clearInterval(timer);
  }, [pickupId, customLocations]);

  useEffect(() => {
    const syncPeakHour = () => {
      let targetDate = null;
      if (scheduledRide && scheduleDate && scheduleTime) {
        const parsed = new Date(`${scheduleDate}T${scheduleTime}:00`);
        if (!Number.isNaN(parsed.getTime())) {
          targetDate = parsed;
        }
      }
      setIsPeakHour(isVietnamPeakHour(targetDate));
    };
    syncPeakHour();
    const timer = setInterval(syncPeakHour, 60 * 1000);
    return () => clearInterval(timer);
  }, [scheduledRide, scheduleDate, scheduleTime]);

  useEffect(() => {
    const pickup = locationsList.find((l) => l.id === pickupId) || locationsList[0];
    const dropoff = locationsList.find((l) => l.id === dropoffId) || locationsList[1];

    let scheduledAtIso = null;
    if (scheduledRide && scheduleDate && scheduleTime) {
      const parsed = new Date(`${scheduleDate}T${scheduleTime}:00`);
      if (!Number.isNaN(parsed.getTime())) {
        scheduledAtIso = parsed.toISOString();
      }
    }

    apiRegistry.map.calculateRoute(pickup, dropoff, selectedVehicleCode).then((routeRes) => {
      setRouteInfo(routeRes);
      setDriverStepIndex(0);

      const voucherObj = vouchers.find((v) => v.code === selectedVoucherCode);
      const approxBase = Math.max(15000, Math.round((routeRes?.distance_km || 3) * 8000));
      const calcPromo = voucherObj ? apiRegistry.promo.calculateDiscount(voucherObj, approxBase) : null;

      apiRegistry.ride
        .estimatePolymorphicFare({
          pickup,
          dropoff,
          distanceKm: routeRes.distance_km,
          durationMinutes: routeRes.duration_minutes,
          weather,
          scheduledAt: scheduledAtIso,
          promoCode: selectedVoucherCode || null,
          voucherDiscount: calcPromo?.valid ? calcPromo.discountAmount : 0
        })
        .then((estRes) => {
          setFareEstimates(estRes.estimates || []);
          if (typeof estRes?.isPeakHour === 'boolean') {
            setIsPeakHour(estRes.isPeakHour);
          }
          if (typeof estRes?.isRaining === 'boolean') {
            setWeather(estRes.isRaining ? 'RAIN' : 'CLEAR');
          }
        });
    });
  }, [pickupId, dropoffId, weather, isPeakHour, scheduledRide, scheduleDate, scheduleTime, selectedVoucherCode, selectedVehicleCode, vouchers, customLocations, activeTab, pricingRefreshTick]);

  const handleSwapLocations = () => {
    const temp = pickupId;
    setPickupId(dropoffId);
    setDropoffId(temp);
  };

  useEffect(() => {
    if (activeTab === 'RIDE' && leafletMapRef.current) {
      const t = setTimeout(() => {
        try {
          leafletMapRef.current?.invalidateSize();
        } catch (_) {}
      }, 120);
      return () => clearTimeout(t);
    }
  }, [activeTab, rideBookingStep, focusedCustomerRideId]);

  // Render Leaflet Map (Grab-style Custom DivIcon Pins, Sonar Radar & Dynamic Heading)
  useEffect(() => {
    if (!currentUser || activeTab !== 'RIDE' || !mapContainerRef.current || !window.L) return;

    if (!leafletMapRef.current) {
      const map = window.L.map(mapContainerRef.current, {
        zoomControl: true,
        attributionControl: false
      }).setView([10.778, 106.705], 13);

      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19
      }).addTo(map);

      // Click on map to pick location (Reverse Geocoding) when creating a new ride
      map.on('click', async (e) => {
        if (focusedCustomerRideIdRef.current) return;
        const { lat, lng } = e.latlng;
        const target = mapPickingTargetRef.current || 'DROPOFF';
        let rev = { name: `Vị trí (${lat.toFixed(4)}, ${lng.toFixed(4)})`, address: '' };
        try {
          rev = await apiRegistry.map.reverseGeocode(lat, lng);
        } catch (_) {}
        const clickedLoc = {
          id: `map-click-${Date.now()}`,
          name: `📍 ${rev.name}`,
          address: rev.address,
          lat: +lat.toFixed(6),
          lng: +lng.toFixed(6)
        };
        handleSelectSearchedLocation(target, clickedLoc);
      });

      leafletMapRef.current = map;
      leafletLayerGroupRef.current = window.L.layerGroup().addTo(map);

      const markCustomerMapInteracted = () => {
        customerMapUserInteractedRef.current = true;
      };
      map.on('dragstart', markCustomerMapInteracted);
      const mapEl = map.getContainer();
      mapEl?.addEventListener('wheel', markCustomerMapInteracted, { passive: true });
      mapEl?.addEventListener('touchstart', markCustomerMapInteracted, { passive: true });
      mapEl?.querySelector('.leaflet-control-zoom')?.addEventListener('click', markCustomerMapInteracted);
    }

    const map = leafletMapRef.current;
    const layerGroup = leafletLayerGroupRef.current;
    layerGroup.clearLayers();

    const mapRide = focusedCustomerRide;
    const mapStage = mapRide ? mapRide.stage : 'IDLE';
    const pickup = mapRide
      ? { name: mapRide.pickupName, lat: mapRide.pickupLat, lng: mapRide.pickupLng }
      : (locationsList.find((l) => l.id === pickupId) || locationsList[0]);
    const dropoff = mapRide
      ? { name: mapRide.dropoffName, lat: mapRide.dropoffLat, lng: mapRide.dropoffLng }
      : (locationsList.find((l) => l.id === dropoffId) || locationsList[1]);
    const mapPolyline = mapRide ? (mapRide.routePolyline || []) : (routeInfo.polyline || []);
    const mapApproach = mapRide ? (mapRide.approachPolyline || []) : [];
    const mapLiveCoord = mapRide ? mapRide.liveDriverCoord : null;
    const mapVehicleCode = mapRide ? (mapRide.vehicleCode || 'BIKE') : selectedVehicleCode;
    const mapBearing = mapRide ? (mapRide.driverBearing || 0) : 0;
    const mapDriver = mapRide ? mapRide.driver : null;
    const mapGhosts = mapRide ? (mapRide.nearbyRadarDrivers || []) : [];
    const customerViewportKey = `${mapRide?.ride_id || 'idle'}|${mapStage}|${pickup.lat},${pickup.lng}|${dropoff.lat},${dropoff.lng}|${mapPolyline.length > 1 ? 'poly' : 'nopoly'}|${mapApproach.length > 1 ? 'app' : 'noapp'}`;
    const shouldAutoFrameCustomer =
      !customerMapUserInteractedRef.current && customerMapViewportKeyRef.current !== customerViewportKey;

    // 1. Pickup Pin with High-End SVG Badge
    const pickupHtml = `
      <div class="leaflet-svg-pin-wrapper pickup">
        <div class="leaflet-pin-dot">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10"/></svg>
        </div>
        <span>${pickup.name.split(',')[0]}</span>
      </div>
    `;
    const pickupIcon = window.L.divIcon({
      html: pickupHtml,
      className: '',
      iconSize: [160, 36],
      iconAnchor: [80, 18]
    });
    window.L.marker([pickup.lat, pickup.lng], { icon: pickupIcon })
      .addTo(layerGroup)
      .bindPopup(`<b>Điểm đón:</b> ${pickup.name}`);

    // 2. Dropoff Pin with High-End SVG Flag
    const dropoffHtml = `
      <div class="leaflet-svg-pin-wrapper dropoff">
        <div class="leaflet-pin-dot">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
        </div>
        <span>${dropoff.name.split(',')[0]}</span>
      </div>
    `;
    const dropoffIcon = window.L.divIcon({
      html: dropoffHtml,
      className: '',
      iconSize: [160, 36],
      iconAnchor: [80, 18]
    });
    window.L.marker([dropoff.lat, dropoff.lng], { icon: dropoffIcon })
      .addTo(layerGroup)
      .bindPopup(`<b>Điểm đến:</b> ${dropoff.name}`);

    // 2b. Live Customer Blue Pulsing Pin (so customer sees their own live GPS distinctly from Pickup/Driver)
    const customerPinCoord =
      mapRide?.customerLat != null && mapRide?.customerLng != null
        ? [mapRide.customerLat, mapRide.customerLng]
        : customerLiveGps
          ? [customerLiveGps.lat, customerLiveGps.lng]
          : null;
    if (customerPinCoord) {
      const custHtml = `
        <div class="leaflet-customer-gps-marker">
          <span class="customer-gps-pulse-dot"></span>
          <span>Bạn</span>
        </div>
      `;
      const custIcon = window.L.divIcon({
        html: custHtml,
        className: '',
        iconSize: [74, 28],
        iconAnchor: [37, 14]
      });
      window.L.marker(customerPinCoord, { icon: custIcon, zIndexOffset: 900 })
        .addTo(layerGroup)
        .bindPopup('<b>Vị trí GPS của bạn</b>');
    }

    // 3. Stage 1: SEARCHING (Sonar Radar Wave & Ghost Drivers)
    if (mapStage === 'SEARCHING') {
      const radarHtml = `<div class="radar-sonar-circle"></div>`;
      const radarIcon = window.L.divIcon({
        html: radarHtml,
        className: '',
        iconSize: [80, 80],
        iconAnchor: [40, 40]
      });
      window.L.marker([pickup.lat, pickup.lng], { icon: radarIcon, interactive: false }).addTo(layerGroup);

      mapGhosts.forEach((ghost) => {
        const ghostHtml = `
          <div class="leaflet-ghost-driver-marker">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg>
          </div>
        `;
        const ghostIcon = window.L.divIcon({
          html: ghostHtml,
          className: '',
          iconSize: [34, 34],
          iconAnchor: [17, 17]
        });
        window.L.marker([ghost.lat, ghost.lng], { icon: ghostIcon })
          .addTo(layerGroup)
          .bindPopup(`<b>${ghost.name}</b> (${ghost.rating}★)<br>${ghost.vehicle}`);
      });

      if (shouldAutoFrameCustomer) {
        map.setView([pickup.lat, pickup.lng], 15);
      }
    }

    // 4. Stage 2: ARRIVING (Show both Customer & Live Driver with Approach Dashed Route)
    if (mapStage === 'ARRIVING') {
      const currentCoord =
        mapLiveCoord || (mapApproach.length > 0 ? mapApproach[0] : [pickup.lat + 0.0028, pickup.lng + 0.002]);
      const dashedPts =
        mapApproach.length > 1 ? mapApproach : [currentCoord, [pickup.lat, pickup.lng]];
      const approachLine = window.L.polyline(dashedPts, {
        color: '#f59e0b',
        weight: 4,
        dashArray: '6, 8',
        opacity: 0.95
      }).addTo(layerGroup);

      const isBike = mapVehicleCode === 'BIKE';
      const vehicleSvg = isBike
        ? `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg>`
        : `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.5 2.8C2.1 10.9 2 11.2 2 11.5V16c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`;

      const driverHtml = `
        <div class="leaflet-driver-vehicle-marker" style="transform: rotate(${mapBearing}deg);">
          ${vehicleSvg}
        </div>
      `;
      const driverIcon = window.L.divIcon({
        html: driverHtml,
        className: '',
        iconSize: [44, 44],
        iconAnchor: [22, 22]
      });
      window.L.marker(currentCoord, { icon: driverIcon, zIndexOffset: 1000 })
        .addTo(layerGroup)
        .bindPopup(`<b>${mapDriver?.name || 'Tài xế'}</b><br>Đang di chuyển đến đón bạn`);

      if (shouldAutoFrameCustomer) {
        const boundsPts = [...dashedPts, [pickup.lat, pickup.lng]];
        if (customerPinCoord) boundsPts.push(customerPinCoord);
        map.fitBounds(window.L.latLngBounds(boundsPts), { padding: [55, 55], maxZoom: 16 });
      }
    }

    // 5. Stage 3, 4 & 5: ARRIVED / IN_PROGRESS / COMPLETED (Full Curved Route)
    if (mapStage === 'ARRIVED' || mapStage === 'IN_PROGRESS' || mapStage === 'COMPLETED') {
      if (mapPolyline && mapPolyline.length > 1) {
        const mainPoly = window.L.polyline(mapPolyline, {
          color: '#00b14f',
          weight: 5,
          opacity: 0.95
        }).addTo(layerGroup);

        let driverCoord = [pickup.lat, pickup.lng];
        if (mapLiveCoord) {
          driverCoord = mapLiveCoord;
        } else if (mapStage === 'COMPLETED') {
          driverCoord = [dropoff.lat, dropoff.lng];
        }

        const isBike = mapVehicleCode === 'BIKE';
        const vehicleSvg = isBike
          ? `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg>`
          : `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.5 2.8C2.1 10.9 2 11.2 2 11.5V16c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`;

        const driverHtml = `
          <div class="leaflet-driver-vehicle-marker" style="transform: rotate(${mapBearing}deg);">
            ${vehicleSvg}
          </div>
        `;
        const driverIcon = window.L.divIcon({
          html: driverHtml,
          className: '',
          iconSize: [44, 44],
          iconAnchor: [22, 22]
        });
        window.L.marker(driverCoord, { icon: driverIcon, zIndexOffset: 1000 })
          .addTo(layerGroup)
          .bindPopup(`<b>${mapDriver?.name || 'Tài xế'} (${mapDriver?.plate || '59-X3 888.99'})</b>`);

        if (shouldAutoFrameCustomer) {
          if (mapStage === 'IN_PROGRESS') {
            map.panTo(driverCoord, { animate: true, duration: 0.4 });
          } else {
            map.fitBounds(mainPoly.getBounds(), { padding: [50, 50] });
          }
        }
      }
    }

    // 6. Idle Preview (booking new ride)
    if (mapStage === 'IDLE') {
      if (mapPolyline && mapPolyline.length > 1) {
        const previewPoly = window.L.polyline(mapPolyline, {
          color: '#3b82f6',
          weight: 4,
          opacity: 0.75
        }).addTo(layerGroup);
        if (shouldAutoFrameCustomer) {
          map.fitBounds(previewPoly.getBounds(), { padding: [50, 50] });
        }
      }
    }

    customerMapViewportKeyRef.current = customerViewportKey;
  }, [
    currentUser,
    activeTab,
    pickupId,
    dropoffId,
    routeInfo,
    selectedVehicleCode,
    focusedCustomerRide,
    customerLiveGps
  ]);

  useEffect(() => {
    if ((!currentUser || activeTab !== 'RIDE') && leafletMapRef.current) {
      leafletMapRef.current.remove();
      leafletMapRef.current = null;
      leafletLayerGroupRef.current = null;
      customerMapViewportKeyRef.current = '';
      customerMapUserInteractedRef.current = false;
    }
  }, [currentUser, activeTab]);

  // Render Driver Leaflet Map (GrabDriver Live GPS HUD & Dispatch Navigation)
  useEffect(() => {
    if (!currentUser || activeTab !== 'PARTNER' || !driverMapContainerRef.current || !window.L) return;

    if (!driverLeafletMapRef.current) {
      const map = window.L.map(driverMapContainerRef.current, {
        zoomControl: true,
        attributionControl: false
      }).setView([10.774, 106.699], 14);

      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19
      }).addTo(map);

      driverLeafletMapRef.current = map;
      driverLayerGroupRef.current = window.L.layerGroup().addTo(map);

      const markDriverMapInteracted = () => {
        driverMapUserInteractedRef.current = true;
      };
      map.on('dragstart', markDriverMapInteracted);
      const drvMapEl = map.getContainer();
      drvMapEl?.addEventListener('wheel', markDriverMapInteracted, { passive: true });
      drvMapEl?.addEventListener('touchstart', markDriverMapInteracted, { passive: true });
      drvMapEl?.querySelector('.leaflet-control-zoom')?.addEventListener('click', markDriverMapInteracted);
    }

    const map = driverLeafletMapRef.current;
    const layerGroup = driverLayerGroupRef.current;
    layerGroup.clearLayers();
    const driverViewportKey = activeRide
      ? `${activeRide.ride_id}|${activeRide.state}|${approachPolyline.length > 1 ? 'app' : 'noapp'}|${routeInfo?.polyline?.length > 1 ? 'poly' : 'nopoly'}`
      : `idle:${driverOnline ? 'on' : 'off'}`;
    const shouldAutoFrameDriver =
      !driverMapUserInteractedRef.current && driverMapViewportKeyRef.current !== driverViewportKey;

    // Real Driver GPS Location or District 1 Central HCMC fallback
    const defaultDriverCoord = driverGpsCoord
      ? [driverGpsCoord.lat, driverGpsCoord.lng]
      : [10.7735, 106.6990];
    const pickupLoc =
      activeRide?.pickupLat != null && activeRide?.pickupLng != null
        ? { name: activeRide.pickupName || 'Điểm đón', lat: activeRide.pickupLat, lng: activeRide.pickupLng }
        : locationsList.find((l) => l.name.includes(activeRide?.pickupName || '')) || locationsList[0];
    const dropoffLoc =
      activeRide?.dropoffLat != null && activeRide?.dropoffLng != null
        ? { name: activeRide.dropoffName || 'Điểm trả', lat: activeRide.dropoffLat, lng: activeRide.dropoffLng }
        : locationsList.find((l) => l.name.includes(activeRide?.dropoffName || '')) || locationsList[1];

    let currentCoord = defaultDriverCoord;

    if (activeRide) {
      if (driverGpsCoord && !isSimulationMode && activeRide.fromBackend) {
        currentCoord = [driverGpsCoord.lat, driverGpsCoord.lng];
      } else if (activeRide.state === 'ARRIVING') {
        if (approachPolyline.length > 0) {
          const idx = Math.min(approachStep, approachPolyline.length - 1);
          currentCoord = approachPolyline[idx] || [pickupLoc.lat + 0.002, pickupLoc.lng + 0.002];
        } else {
          currentCoord = [pickupLoc.lat + 0.002, pickupLoc.lng + 0.002];
        }
      } else if (activeRide.state === 'ARRIVED') {
        currentCoord = [pickupLoc.lat, pickupLoc.lng];
      } else if (activeRide.state === 'IN_PROGRESS') {
        if (routeInfo.polyline && routeInfo.polyline.length > 0) {
          const idx = Math.min(driverStepIndex, routeInfo.polyline.length - 1);
          currentCoord = routeInfo.polyline[idx] || [pickupLoc.lat, pickupLoc.lng];
        }
      } else if (activeRide.state === 'COMPLETED') {
        currentCoord = [dropoffLoc.lat, dropoffLoc.lng];
      }
    }

    // 1. Vehicle Marker (Rotating with bearing)
    const isBike = (currentUser?.vehicleType || driverVehicleType) === 'BIKE';
    const vehicleSvg = isBike
      ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg>`
      : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.5 2.8C2.1 10.9 2 11.2 2 11.5V16c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`;

    const driverMarkerHtml = `
      <div class="leaflet-driver-vehicle-marker" style="transform: rotate(${driverBearing}deg); background: ${driverOnline ? '#00b14f' : '#64748b'}; border: 2.5px solid #ffffff; box-shadow: 0 4px 14px rgba(0,0,0,0.3);">
        ${vehicleSvg}
      </div>
    `;
    const driverIcon = window.L.divIcon({
      html: driverMarkerHtml,
      className: '',
      iconSize: [44, 44],
      iconAnchor: [22, 22]
    });

    window.L.marker(currentCoord, { icon: driverIcon, zIndexOffset: 1000 })
      .addTo(layerGroup)
      .bindPopup(`<b>${currentUser.name} (Tài xế)</b><br>${driverOnline ? '🟢 Đang trực tuyến' : '🔴 Đang tạm nghỉ'}`);

    // 2. If Driver is Online & Idle: Show Radar Scanning Boundary + HCMC Hotspots
    if (driverOnline && !activeRide) {
      window.L.circle(currentCoord, {
        radius: 1200,
        color: '#00b14f',
        fillColor: '#a7f3d0',
        fillOpacity: 0.12,
        weight: 1.5,
        dashArray: '6, 6'
      }).addTo(layerGroup);

      const hotspots = [
        { name: 'Chợ Bến Thành (Nhiều khách 🔥)', lat: 10.7726, lng: 106.6980 },
        { name: 'Phố đi bộ Nguyễn Huệ (Cao điểm 🔥)', lat: 10.7743, lng: 106.7038 },
        { name: 'Vinhomes Landmark 81 (Nhu cầu cao 🔥)', lat: 10.7950, lng: 106.7218 }
      ];

      hotspots.forEach((hs) => {
        const hsHtml = `
          <div style="background: #ef4444; color: #ffffff; font-weight: 700; font-size: 11px; padding: 3px 8px; border-radius: 99px; box-shadow: 0 2px 8px rgba(239,68,68,0.4); white-space: nowrap; display: flex; align-items: center; gap: 4px;">
            <span>🔥</span><span>${hs.name.split('(')[0]}</span>
          </div>
        `;
        const hsIcon = window.L.divIcon({
          html: hsHtml,
          className: '',
          iconSize: [120, 26],
          iconAnchor: [60, 13]
        });
        window.L.marker([hs.lat, hs.lng], { icon: hsIcon }).addTo(layerGroup);
      });

      if (shouldAutoFrameDriver) {
        map.setView(currentCoord, 15, { animate: true });
      }
    }

    // 3. If Active Ride Exists: Draw Driver + Live Customer + Route & Pins
    if (activeRide) {
      const custCoord = [
        activeRide.customerLat ?? pickupLoc.lat,
        activeRide.customerLng ?? pickupLoc.lng
      ];
      const custPinHtml = `
        <div class="leaflet-customer-gps-marker">
          <span class="customer-gps-pulse-dot"></span>
          <span>Khách hàng</span>
        </div>
      `;
      const custPinIcon = window.L.divIcon({
        html: custPinHtml,
        className: '',
        iconSize: [110, 28],
        iconAnchor: [55, 14]
      });
      window.L.marker(custCoord, { icon: custPinIcon, zIndexOffset: 950 })
        .addTo(layerGroup)
        .bindPopup(`<b>Vị trí khách hàng:</b> ${activeRide.customerName || 'Khách đặt xe'}`);

      const pHtml = `
        <div class="leaflet-svg-pin-wrapper pickup">
          <div class="leaflet-pin-dot">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10"/></svg>
          </div>
          <span>ĐÓN: ${(activeRide.pickupName || pickupLoc.name).split(',')[0]}</span>
        </div>
      `;
      const pIcon = window.L.divIcon({ html: pHtml, className: '', iconSize: [160, 36], iconAnchor: [80, 18] });
      window.L.marker([pickupLoc.lat, pickupLoc.lng], { icon: pIcon }).addTo(layerGroup);

      const dHtml = `
        <div class="leaflet-svg-pin-wrapper dropoff">
          <div class="leaflet-pin-dot">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
          </div>
          <span>TRẢ: ${(activeRide.dropoffName || dropoffLoc.name).split(',')[0]}</span>
        </div>
      `;
      const dIcon = window.L.divIcon({ html: dHtml, className: '', iconSize: [160, 36], iconAnchor: [80, 18] });
      window.L.marker([dropoffLoc.lat, dropoffLoc.lng], { icon: dIcon }).addTo(layerGroup);

      if (activeRide.state === 'ARRIVING') {
        const approachPts =
          approachPolyline.length > 1
            ? approachPolyline
            : [currentCoord, [pickupLoc.lat, pickupLoc.lng]];
        window.L.polyline(approachPts, {
          color: '#3b82f6',
          weight: 5,
          dashArray: '8, 8',
          opacity: 0.9
        }).addTo(layerGroup);
        if (shouldAutoFrameDriver) {
          map.fitBounds(
            window.L.latLngBounds([...approachPts, currentCoord, custCoord, [pickupLoc.lat, pickupLoc.lng]]),
            { padding: [55, 55], maxZoom: 16 }
          );
        }
      } else if (activeRide.state === 'IN_PROGRESS' && routeInfo.polyline && routeInfo.polyline.length > 1) {
        window.L.polyline(routeInfo.polyline, {
          color: '#00b14f',
          weight: 6,
          opacity: 0.95
        }).addTo(layerGroup);
        if (shouldAutoFrameDriver) {
          map.panTo(currentCoord, { animate: true, duration: 0.4 });
        }
      }
    }
    driverMapViewportKeyRef.current = driverViewportKey;
  }, [
    currentUser,
    activeTab,
    driverOnline,
    activeRide,
    approachStep,
    driverStepIndex,
    driverBearing,
    currentSpeedKmh,
    approachPolyline,
    routeInfo,
    driverVehicleType,
    driverGpsCoord,
    isSimulationMode
  ]);

  useEffect(() => {
    if ((!currentUser || activeTab !== 'PARTNER') && driverLeafletMapRef.current) {
      driverLeafletMapRef.current.remove();
      driverLeafletMapRef.current = null;
      driverLayerGroupRef.current = null;
      driverMapViewportKeyRef.current = '';
      driverMapUserInteractedRef.current = false;
    }
  }, [currentUser, activeTab]);

  const handleGetRealGpsLocation = () => {
    if (!navigator.geolocation) {
      alert('Trình duyệt của bạn không hỗ trợ Geolocation API.');
      return;
    }
    setIsLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setIsLocatingGps(false);
        const { latitude, longitude } = pos.coords;
        let rev = { name: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`, address: '' };
        try {
          rev = await apiRegistry.map.reverseGeocode(latitude, longitude);
        } catch (_) {}
        const realLoc = {
          id: 'real-device-gps',
          name: `📍 Vị trí GPS của bạn (${rev.name})`,
          address: rev.address,
          lat: latitude,
          lng: longitude
        };
        handleSelectSearchedLocation('PICKUP', realLoc);
        customerMapUserInteractedRef.current = false;
        customerMapViewportKeyRef.current = '';
        leafletMapRef.current?.setView([latitude, longitude], 15, { animate: true });
      },
      (err) => {
        setIsLocatingGps(false);
        console.warn('Geolocation error:', err);
        if (err.code === 1) {
          alert('Bạn đã chặn quyền truy cập vị trí trên trình duyệt. Hãy cho phép quyền vị trí trên thanh địa chỉ để định vị thực tế.');
        } else {
          alert('Không thể xác định vị trí thực tế lúc này. Hãy chọn địa điểm có sẵn trong danh sách.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  };

  const currentVehicleEstimate =
    fareEstimates.find((e) => e.vehicleCode === selectedVehicleCode) || fareEstimates[0];

  const handleBookRide = async () => {
    if (!currentVehicleEstimate) return;
    if (isBookingRideRef.current) return;

    if (paymentMethod === 'WALLET' && walletBalance < currentVehicleEstimate.finalFare) {
      alert(`⚠️ Số dư ví không đủ!\n• Số dư hiện tại: ${Math.max(0, walletBalance).toLocaleString('vi-VN')} đ\n• Cần thanh toán: ${currentVehicleEstimate.finalFare.toLocaleString('vi-VN')} đ\nVui lòng nạp thêm tiền vào ví RidePay hoặc chuyển sang thanh toán bằng Tiền mặt.`);
      return;
    }

    isBookingRideRef.current = true;
    try {
      const pickup = locationsList.find((l) => l.id === pickupId) || locationsList[0];
      const dropoff = locationsList.find((l) => l.id === dropoffId) || locationsList[1];

      let scheduledAtIso = null;
      let scheduledLabel = null;
      if (scheduledRide && scheduleDate && scheduleTime) {
        const parsed = new Date(`${scheduleDate}T${scheduleTime}:00`);
        if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now() + 15000) {
          alert('⚠️ Giờ đón đặt lịch phải nằm ở tương lai (sau thời điểm hiện tại ít nhất 1 phút).');
          return;
        }
        scheduledAtIso = parsed.toISOString();
        const [yyyy, mm, dd] = scheduleDate.split('-');
        scheduledLabel = `${dd}/${mm}/${yyyy} lúc ${scheduleTime}`;
      }

      const res = await apiRegistry.ride.bookRide({
        customer_id: currentUser?.id || 'demo-customer-001',
        pickup,
        dropoff,
        vehicleCode: currentVehicleEstimate.vehicleCode,
        fare: currentVehicleEstimate.finalFare,
        weather,
        promo_code: selectedVoucherCode || null,
        paymentMethod,
        scheduled_at: scheduledAtIso
      });
      const isFromBackend = res?._mode === 'LIVE_BACKEND';
      const verifiedFare =
        isFromBackend && res?.final_price != null && Number.isFinite(Number(res.final_price))
          ? Math.round(Number(res.final_price))
          : currentVehicleEstimate.finalFare;

      if (paymentMethod === 'WALLET' && walletBalance < verifiedFare) {
        if (isFromBackend && res?.ride_id) {
          await apiRegistry.ride.cancelRide(res.ride_id, 'Số dư ví không đủ theo giá cước mới nhất').catch(() => {});
        }
        throw new Error(
          `Số dư ví không đủ theo giá cước mới nhất (${verifiedFare.toLocaleString('vi-VN')} đ). Vui lòng nạp thêm hoặc đổi phương thức thanh toán.`
        );
      }

      let payRes;
      try {
        payRes = await apiRegistry.payment.processTransaction({
          userId: currentUser?.id || 'demo-customer-001',
          amount: verifiedFare,
          method: paymentMethod,
          referenceId: res.ride_id,
          referenceType: 'RIDE',
          holdFunds: true,
          driverId: res.driver_id || null,
          description: `Tạm giữ cước ${currentVehicleEstimate.vehicleName} (${pickup.name} → ${dropoff.name})`
        });
      } catch (payErr) {
        if (isFromBackend && res?.ride_id) {
          await apiRegistry.ride.cancelRide(res.ride_id, 'Thanh toán tạm giữ thất bại').catch(() => {});
        }
        throw payErr;
      }

      if (paymentMethod === 'WALLET') {
        setWalletBalance((prev) => {
          if (prev < verifiedFare) return prev;
          return Math.max(0, prev - verifiedFare);
        });
        setWalletHoldingBalance((prev) => prev + verifiedFare);
      }

      setTransactions((prev) => [{ ...payRes, type: 'DEBIT' }, ...prev]);
      if (currentUser?.id && !isSimulationMode) {
        syncBackendWallet(currentUser.id);
      }

      const ghosts = apiRegistry.map.generateNearbyDrivers(pickup);

      const assignedDriverId = res.driver_id || res.driver?.id || null;
      const matchedAutoDrv = assignedDriverId
        ? DEMO_DRIVER_ACCOUNTS.find((d) => d.id === assignedDriverId)
        : null;
      const initialDriver = assignedDriverId
        ? {
            id: assignedDriverId,
            name: matchedAutoDrv?.name || res.driver?.name || `Tài xế ${assignedDriverId}`,
            plate: matchedAutoDrv?.licensePlate || res.driver?.license_plate || '59-X3 888.99',
            vehicle: matchedAutoDrv?.vehicle || res.driver?.vehicle_model || 'Xe đối tác RideEat',
            rating: matchedAutoDrv?.rating || 4.98
          }
        : null;
      const isAutoAccepted = Boolean(initialDriver && (res.status === 'accepted' || res.state === 'DRIVER_ASSIGNED'));

      // Broadcast real-time ride request across event bus (to online driver tabs)
      if (!isAutoAccepted) {
        soaEventBus.publish('RIDE_REQUESTED', {
          rideId: res.ride_id,
          fromBackend: isFromBackend,
          pickupName: pickup.name,
          pickupLat: pickup.lat,
          pickupLng: pickup.lng,
          customerLat: customerLiveGps?.lat ?? pickup.lat,
          customerLng: customerLiveGps?.lng ?? pickup.lng,
          dropoffName: dropoff.name,
          dropoffLat: dropoff.lat,
          dropoffLng: dropoff.lng,
          fare: Math.round(verifiedFare * 0.8),
          customerFare: verifiedFare,
          distanceKm: routeInfo.distance_km || 3.9,
          customerName: currentUser?.name || 'Khách hàng',
          customerPhone: '0901***888',
          vehicleCode: currentVehicleEstimate.vehicleCode,
          otpCode: res.otp_code,
          paymentMethod,
          scheduledAt: scheduledAtIso,
          scheduledLabel,
          scheduleNotes: scheduledRide ? scheduleNotes : null
        });
      }

      const newCustomerRide = {
        ...res,
        stage: isAutoAccepted ? 'ARRIVING' : 'SEARCHING',
        state: isAutoAccepted ? 'ARRIVING' : 'REQUESTED',
        fromBackend: isFromBackend,
        pickupName: pickup.name,
        pickupLat: pickup.lat,
        pickupLng: pickup.lng,
        customerLat: customerLiveGps?.lat ?? pickup.lat,
        customerLng: customerLiveGps?.lng ?? pickup.lng,
        dropoffName: dropoff.name,
        dropoffLat: dropoff.lat,
        dropoffLng: dropoff.lng,
        routePolyline: routeInfo.polyline || [],
        distanceKm: routeInfo.distance_km || 3.9,
        durationMinutes: routeInfo.duration_minutes || 10,
        vehicleCode: currentVehicleEstimate.vehicleCode,
        vehicleName: currentVehicleEstimate.vehicleName,
        fare: verifiedFare,
        paymentMethod,
        deliveryMode,
        scheduledAt: scheduledAtIso,
        scheduledLabel,
        scheduleNotes: scheduledRide ? scheduleNotes : null,
        assignmentScore: res.assignment_score ?? null,
        assignmentReason: res.assignment_reason || null,
        driver: initialDriver,
        liveDriverCoord: res.current_lat != null && res.current_lng != null ? [res.current_lat, res.current_lng] : null,
        driverBearing: 0,
        currentSpeedKmh: isAutoAccepted ? 28 : 0,
        approachPolyline: [],
        nearbyRadarDrivers: ghosts,
        createdAt: Date.now()
      };

      setCustomerRides((prev) => [newCustomerRide, ...prev.filter((r) => r.ride_id !== newCustomerRide.ride_id)]);
      setFocusedCustomerRideId(newCustomerRide.ride_id);
      setRideBookingStep('TRACKING');
      if (isAutoAccepted) {
        const drvCoord =
          res.current_lat != null && res.current_lng != null
            ? { lat: res.current_lat, lng: res.current_lng }
            : { lat: pickup.lat + 0.0028, lng: pickup.lng + 0.002 };
        apiRegistry.map
          .calculateApproachRoute(drvCoord, pickup, currentVehicleEstimate.vehicleCode)
          .then((r) => {
            if (r?.polyline?.length) {
              setCustomerRides((prev) =>
                prev.map((item) => (item.ride_id === newCustomerRide.ride_id ? { ...item, approachPolyline: r.polyline } : item))
              );
            }
          })
          .catch(() => {});
      }
    } catch (err) {
      alert(`⚠️ Không thể đặt chuyến: ${err?.message || 'Vui lòng kiểm tra số dư ví hoặc thử lại.'}`);
    } finally {
      setTimeout(() => {
        isBookingRideRef.current = false;
      }, 800);
    }
  };

  // Stage Simulation Engine for Food Orders (Solo Testing Mode Only)
  useEffect(() => {
    if (!isSimulationMode || !activeFoodOrder || activeFoodOrder.state === 'DELIVERED') return;
    const currentIdx = FOOD_STATES.indexOf(activeFoodOrder.state || 'CONFIRMED');
    if (currentIdx === -1 || currentIdx >= FOOD_STATES.length - 1) return;

    const timer = setTimeout(() => {
      const nextStatus = FOOD_STATES[currentIdx + 1];
      setActiveFoodOrder((curr) => (curr ? { ...curr, state: nextStatus, status: nextStatus } : curr));
    }, 6000);

    return () => clearTimeout(timer);
  }, [activeFoodOrder?.state, isSimulationMode]);

  // Stage 1: SEARCHING Engine (~4.5s Radar Scan in Simulation Mode)
  useEffect(() => {
    if (rideStage !== 'SEARCHING' || !activeRide) return;
    if (!isSimulationMode) return; // In Live Mode, wait for real driver acceptance!
    const pickup = locationsList.find((l) => l.id === pickupId) || locationsList[0];

    const interval = setInterval(() => {
      setSearchProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          const driver = assignedDriverInfo || nearbyRadarDrivers[0] || {
            lat: pickup.lat + 0.0020,
            lng: pickup.lng + 0.0015,
            name: 'Trần Minh Tài',
            plate: '59-X3 888.99',
            vehicle: 'Honda SH 150i ABS',
            rating: 4.98
          };
          apiRegistry.map
            .calculateApproachRoute({ lat: driver.lat, lng: driver.lng }, pickup, selectedVehicleCode)
            .then((res) => {
              const poly = res?.polyline || [];
              setApproachPolyline(poly);
              setApproachStep(0);
              if (poly.length > 1) {
                const initBearing = apiRegistry.map.constructor.calculateBearing(
                  poly[0][0],
                  poly[0][1],
                  poly[1][0],
                  poly[1][1]
                );
                setDriverBearing(initBearing);
              }
              setCurrentSpeedKmh(28);
              setRideStage('ARRIVING');
              setActiveRide((curr) => (curr ? { ...curr, state: 'ARRIVING' } : curr));
            });
          return 100;
        }
        return prev + 12;
      });
    }, 450);

    return () => clearInterval(interval);
  }, [rideStage, activeRide, assignedDriverInfo, nearbyRadarDrivers, pickupId, selectedVehicleCode]);

  // Stage 2: ARRIVING Engine (Simulation Mode only - Live Mode waits for Driver actions)
  useEffect(() => {
    if (!isSimulationMode && activeRide?.fromBackend) return;
    if (rideStage !== 'ARRIVING' || !activeRide || approachPolyline.length === 0) return;
    if (activeRide.handoverRequested) return;
    if (activeRide.scheduledAt && scheduleClockNow < new Date(activeRide.scheduledAt).getTime()) return;

    const interval = setInterval(() => {
      setApproachStep((prev) => {
        const next = prev + 1;
        if (next >= approachPolyline.length) {
          clearInterval(interval);
          setCurrentSpeedKmh(0);
          setRideStage('ARRIVED');
          setActiveRide((curr) => (curr ? { ...curr, state: 'ARRIVED' } : curr));
          return approachPolyline.length - 1;
        }
        const pCurr = approachPolyline[prev];
        const pNext = approachPolyline[next];
        if (pCurr && pNext) {
          const brg = apiRegistry.map.constructor.calculateBearing(pCurr[0], pCurr[1], pNext[0], pNext[1]);
          setDriverBearing(brg);
          setCurrentSpeedKmh(Math.floor(24 + Math.random() * 8));
        }
        return next;
      });
    }, 550);

    return () => clearInterval(interval);
  }, [rideStage, activeRide, approachPolyline, isSimulationMode, scheduleClockNow]);

  // Stage 3: ARRIVED Engine (In Simulation Mode: Waiting for customer to board ~3.5s)
  useEffect(() => {
    if (rideStage !== 'ARRIVED' || !activeRide) return;
    if (!isSimulationMode) return; // In Live Mode, wait for driver to verify OTP!
    const timer = setTimeout(() => {
      setDriverStepIndex(0);
      setCurrentSpeedKmh(32);
      setRideStage('IN_PROGRESS');
      setActiveRide((curr) => (curr ? { ...curr, state: 'IN_PROGRESS' } : curr));
    }, 3800);
    return () => clearTimeout(timer);
  }, [rideStage, activeRide, isSimulationMode]);

  // Stage 4: IN_PROGRESS Engine (Simulation Mode only - Live Mode waits for Driver completeRide)
  useEffect(() => {
    if (!isSimulationMode && activeRide?.fromBackend) return;
    if (rideStage !== 'IN_PROGRESS' || !activeRide || !routeInfo.polyline || routeInfo.polyline.length === 0) return;
    const totalSteps = routeInfo.polyline.length;

    const interval = setInterval(() => {
      setDriverStepIndex((prev) => {
        const next = prev + 1;
        if (next >= totalSteps) {
          clearInterval(interval);
          setCurrentSpeedKmh(0);
          setRideStage('COMPLETED');
          setActiveRide((curr) => (curr ? { ...curr, state: 'COMPLETED' } : curr));
          if (currentUserRoleRef.current !== 'DRIVER' && currentUserRoleRef.current !== 'RESTAURANT') {
            setShowRatingModal(true);
          }
          return totalSteps - 1;
        }
        const pCurr = routeInfo.polyline[prev];
        const pNext = routeInfo.polyline[next];
        if (pCurr && pNext) {
          const brg = apiRegistry.map.constructor.calculateBearing(pCurr[0], pCurr[1], pNext[0], pNext[1]);
          setDriverBearing(brg);
          setCurrentSpeedKmh(Math.floor(28 + Math.random() * 9));
        }
        return next;
      });
    }, 450);

    return () => clearInterval(interval);
  }, [rideStage, activeRide, routeInfo.polyline]);

  const handleManualSkipStage = () => {
    if (!activeRide) return;
    const pickup = locationsList.find((l) => l.id === pickupId) || locationsList[0];

    if (rideStage === 'SEARCHING') {
      const driver = assignedDriverInfo || nearbyRadarDrivers[0] || {
        lat: pickup.lat + 0.0020,
        lng: pickup.lng + 0.0015,
        name: 'Trần Minh Tài',
        plate: '59-X3 888.99',
        vehicle: 'Honda SH 150i ABS',
        rating: 4.98
      };
      apiRegistry.map
        .calculateApproachRoute({ lat: driver.lat, lng: driver.lng }, pickup, selectedVehicleCode)
        .then((res) => {
          const poly = res?.polyline || [];
          setApproachPolyline(poly);
          setApproachStep(0);
          if (poly.length > 1) {
            const initBearing = apiRegistry.map.constructor.calculateBearing(
              poly[0][0],
              poly[0][1],
              poly[1][0],
              poly[1][1]
            );
            setDriverBearing(initBearing);
          }
          setRideStage('ARRIVING');
          setActiveRide((curr) => (curr ? { ...curr, state: 'ARRIVING' } : curr));
        });
    } else if (rideStage === 'ARRIVING') {
      setRideStage('ARRIVED');
      setActiveRide((curr) => (curr ? { ...curr, state: 'ARRIVED' } : curr));
    } else if (rideStage === 'ARRIVED') {
      setDriverStepIndex(0);
      setRideStage('IN_PROGRESS');
      setActiveRide((curr) => (curr ? { ...curr, state: 'IN_PROGRESS' } : curr));
    } else if (rideStage === 'IN_PROGRESS') {
      setDriverStepIndex((routeInfo.polyline?.length || 64) - 1);
      setRideStage('COMPLETED');
      setActiveRide((curr) => (curr ? { ...curr, state: 'COMPLETED' } : curr));
      if (currentUser?.role !== 'DRIVER' && currentUser?.role !== 'RESTAURANT') {
        setShowRatingModal(true);
      }
    }
  };

  const handleCancelCustomerRide = async (rideId) => {
    if (!rideId) return;
    const targetRide = customerRidesRef.current.find((r) => r.ride_id === rideId);
    const rideStageVal = String(targetRide?.stage || targetRide?.state || '').toUpperCase();
    if (rideStageVal === 'IN_PROGRESS' || rideStageVal === 'COMPLETED') {
      alert('⚠️ Chuyến xe đang di chuyển hoặc đã hoàn thành, không thể hủy!');
      return;
    }
    let cancelRes = null;
    if (targetRide?.fromBackend && !isSimulationMode) {
      try {
        cancelRes = await apiRegistry.ride.cancelRide(rideId, 'Cancelled by customer');
      } catch (err) {
        alert(`⚠️ Không thể hủy chuyến xe: ${err?.message || 'Vui lòng thử lại.'}`);
        return;
      }
      if (cancelRes?.wallet_balance != null) {
        setWalletBalance(Math.round(cancelRes.wallet_balance));
      }
      await syncBackendWallet(currentUser?.id);
      if (cancelRes?.refund_status === 'pending_async') {
        setTimeout(() => syncBackendWallet(currentUser?.id), 1500);
      }
    } else if (String(targetRide?.paymentMethod || '').toUpperCase() === 'WALLET' && (targetRide?.fare || 0) > 0) {
      setWalletBalance((prev) => prev + targetRide.fare);
      setWalletHoldingBalance((prev) => Math.max(0, prev - targetRide.fare));
      const refundTxn = {
        transaction_id: `RFN-${Date.now().toString().slice(-6)}`,
        invoice_number: `INV-RFN-${Math.floor(1000 + Math.random() * 9000)}`,
        amount: targetRide.fare,
        type: 'CREDIT',
        method: 'WALLET',
        description: `Hoàn tiền hủy chuyến #${String(rideId).slice(0, 8).toUpperCase()}`,
        timestamp: new Date().toLocaleTimeString('vi-VN')
      };
      setTransactions((txs) => [refundTxn, ...txs]);
      cancelRes = { refunded_amount: targetRide.fare, refund_status: 'refunded' };
    }

    const ws = customerRideWsMapRef.current.get(rideId);
    if (ws) {
      try { ws.close(); } catch (_) {}
      customerRideWsMapRef.current.delete(rideId);
    }
    setCustomerRides((prev) => prev.filter((r) => r.ride_id !== rideId));
    if (focusedCustomerRideIdRef.current === rideId) {
      setFocusedCustomerRideId(null);
      setRideBookingStep('LOCATION');
    }

    if ((cancelRes?.refunded_amount || 0) > 0) {
      alert(`✅ Đã hủy chuyến xe và hoàn ${Math.round(cancelRes.refunded_amount).toLocaleString('vi-VN')} đ về ví RideEatPay!`);
    } else if (cancelRes?.refund_status === 'pending_async') {
      alert('✅ Đã hủy chuyến xe. Hệ thống đang đồng bộ hoàn tiền về ví RideEatPay...');
    }
  };

  const handleCancelRide = async () => {
    if (focusedCustomerRideIdRef.current) {
      await handleCancelCustomerRide(focusedCustomerRideIdRef.current);
    }
  };

  const addToCart = (dish) => {
    if (menuStockStatus[dish.id] === false || dish.isAvailable === false) {
      alert(`⚠️ Món "${dish.name}" hiện đã tạm hết! Vui lòng chọn món khác.`);
      return;
    }
    const dishRestId = dish.restaurantId || selectedRestaurant?.id || null;
    setCart((prev) => {
      const sameRestaurant = prev.length === 0 || !prev[0]?.restaurantId || !dishRestId || prev[0].restaurantId === dishRestId;
      const base = sameRestaurant ? prev : [];
      const existing = base.find((item) => item.id === dish.id);
      if (existing) {
        return base.map((item) =>
          item.id === dish.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...base, { ...dish, restaurantId: dishRestId, quantity: 1 }];
    });
  };

  const updateCartQty = (id, delta) => {
    setCart((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  };

  const cartSubtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartRestId = cart[0]?.restaurantId || selectedRestaurant?.id;
  const cartRest = restaurants.find((r) => r.id === cartRestId) || selectedRestaurant;
  const cartDeliveryPoint = locationsList.find((l) => l.id === pickupId) || locationsList[0];
  const cartDistanceKm = (() => {
    if (cart.length === 0) return 0;
    if (
      cartRest?.latitude != null &&
      cartRest?.longitude != null &&
      cartDeliveryPoint?.lat != null &&
      cartDeliveryPoint?.lng != null
    ) {
      const toRad = (deg) => (deg * Math.PI) / 180;
      const dLat = toRad(cartDeliveryPoint.lat - cartRest.latitude);
      const dLng = toRad(cartDeliveryPoint.lng - cartRest.longitude);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(cartRest.latitude)) *
          Math.cos(toRad(cartDeliveryPoint.lat)) *
          Math.sin(dLng / 2) ** 2;
      return 6371.0 * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    }
    return cartRest?.distanceKm ?? 1.0;
  })();
  const deliveryFee = (() => {
    if (cart.length === 0) return 0;
    const baseFee = Number(foodDeliveryPricing?.base_delivery_fee ?? 15000);
    const baseDistKm = Number(foodDeliveryPricing?.base_distance_km ?? 2.0);
    const perKm = Number(foodDeliveryPricing?.per_km_rate ?? 4500);
    const minFee = Number(foodDeliveryPricing?.min_delivery_fee ?? 15000);
    const maxFee = Number(foodDeliveryPricing?.max_delivery_fee ?? 60000);
    const smallThresh = Number(foodDeliveryPricing?.small_order_threshold ?? 50000);
    const smallFee = Number(foodDeliveryPricing?.small_order_fee ?? 0);
    const peakFee = Number(foodDeliveryPricing?.peak_weather_surcharge ?? 0);
    const extraKm = Math.max(0, Number(cartDistanceKm || 0) - baseDistKm);
    let raw = baseFee + extraKm * perKm + peakFee;
    if (smallFee > 0 && cartSubtotal < smallThresh) raw += smallFee;
    return Math.round(Math.min(maxFee, Math.max(minFee, raw)));
  })();
  const activeVoucherObj = vouchers.find((v) => v.code === selectedVoucherCode);
  const foodDiscountResult = apiRegistry.promo.calculateDiscount(
    activeVoucherObj,
    cartSubtotal
  );
  const foodFinalTotal = Math.max(0, cartSubtotal + deliveryFee - foodDiscountResult.discountAmount);

  const handlePlaceFoodOrder = async () => {
    if (cart.length === 0) return;
    if (isPlacingFoodOrderRef.current) return;

    const orderRestId = cart[0]?.restaurantId || selectedRestaurant?.id || 'rest-pho-thin-01';
    const orderRest = restaurants.find((r) => r.id === orderRestId) || selectedRestaurant;
    if ((orderRest && orderRest.isOpen === false) || (!orderRest && !merchantOnline)) {
      alert('Quán ăn hiện đang tạm đóng cửa ngưng nhận đơn mới. Vui lòng quay lại sau ít phút!');
      return;
    }

    const soldOutInCart = cart.find((item) => {
      const liveDish = (orderRest?.menu || []).find((m) => m.id === item.id);
      return menuStockStatus[item.id] === false || item.isAvailable === false || liveDish?.isAvailable === false;
    });
    if (soldOutInCart) {
      alert(`⚠️ Món "${soldOutInCart.name}" vừa được quán báo hết món! Vui lòng bỏ món này khỏi giỏ hàng trước khi đặt.`);
      return;
    }

    if (paymentMethod === 'WALLET' && walletBalance < foodFinalTotal) {
      alert(`⚠️ Số dư ví không đủ!\n• Số dư hiện tại: ${Math.max(0, walletBalance).toLocaleString('vi-VN')} đ\n• Tổng tiền món: ${foodFinalTotal.toLocaleString('vi-VN')} đ\nVui lòng nạp thêm tiền vào ví RidePay hoặc chuyển sang thanh toán bằng Tiền mặt.`);
      return;
    }

    isPlacingFoodOrderRef.current = true;
    try {
      const deliveryPoint = locationsList.find((l) => l.id === pickupId) || locationsList[0];
      const orderRes = await apiRegistry.food.createOrder({
        restaurantId: orderRestId,
        restaurantName: orderRest?.name || 'Nhà hàng',
        deliveryAddress: deliveryPoint?.address || deliveryPoint?.name || 'Chợ Bến Thành, Quận 1, TP.HCM',
        deliveryLat: deliveryPoint?.lat ?? 10.7726,
        deliveryLng: deliveryPoint?.lng ?? 106.698,
        paymentMethod,
        items: cart,
        finalTotal: foodFinalTotal,
        voucherCode: selectedVoucherCode,
        autoConfirm: true,
        autoDispatch: true
      });

      const verifiedTotal = orderRes.total_amount != null ? Math.round(orderRes.total_amount) : foodFinalTotal;
      const resolvedRestId = orderRes.restaurant_id || orderRestId;
      const resolvedRestName = orderRes.restaurant_name || orderRest?.name || selectedRestaurant?.name || 'Nhà hàng RideEat';
      let payRes;
      try {
        payRes = await apiRegistry.payment.processTransaction({
          userId: currentUser?.id || 'demo-customer-001',
          amount: verifiedTotal,
          method: paymentMethod,
          referenceId: orderRes.order_id,
          referenceType: 'food_order',
          holdFunds: true,
          restaurantId: resolvedRestId,
          restaurantName: resolvedRestName,
          restaurantOwnerId: orderRest?.ownerId || null,
          driverId: orderRes.driver_id || null,
          description: `Tạm giữ đơn ${resolvedRestName} (${resolvedRestId})`
        });
      } catch (payErr) {
        if (orderRes?._mode === 'LIVE_BACKEND' && orderRes?.order_id) {
          await apiRegistry.food.cancelOrder(orderRes.order_id, 'Thanh toán tạm giữ thất bại').catch(() => {});
        }
        throw payErr;
      }

      if (paymentMethod === 'WALLET') {
        setWalletBalance((prev) => {
          if (prev < verifiedTotal) return prev;
          return Math.max(0, prev - verifiedTotal);
        });
        setWalletHoldingBalance((prev) => prev + verifiedTotal);
      }
      if (currentUser?.id && !isSimulationMode) {
        syncBackendWallet(currentUser.id);
      }

    const matchedFoodDrv = orderRes.driver_id
      ? DEMO_DRIVER_ACCOUNTS.find((d) => d.id === orderRes.driver_id)
      : null;
    const assignedFoodShipper = orderRes.driver_id
      ? matchedFoodDrv
        ? { id: matchedFoodDrv.id, name: matchedFoodDrv.name, phone: matchedFoodDrv.phone || '0988***456', plate: matchedFoodDrv.licensePlate }
        : orderRes.shipper || { id: orderRes.driver_id, name: `Tài xế (${orderRes.driver_id})`, plate: '59-X3 888.99' }
      : null;
    const backendFoodSt = String(orderRes.backendStatus || orderRes.status || 'confirmed').toLowerCase();

    setTransactions((prev) => [{ ...payRes, type: 'DEBIT' }, ...prev]);
    setActiveFoodOrder({
      ...orderRes,
      restaurant_id: resolvedRestId,
      restaurantId: resolvedRestId,
      restaurantName: resolvedRestName,
      backendStatus: backendFoodSt,
      paymentMethod,
      items: [...cart],
      total: verifiedTotal,
      shipper: assignedFoodShipper,
      assignmentScore: orderRes.assignment_score ?? null,
      assignmentReason: orderRes.assignment_reason || null,
      fromBackend: Boolean(orderRes.fromBackend)
    });

    // Build restaurant-scoped merchant order payload with explicit restaurantId + restaurantName
    const newMerchantOrder = {
      orderId: orderRes.order_id,
      restaurantId: resolvedRestId,
      restaurantOwnerId: orderRest?.ownerId || null,
      restaurantName: resolvedRestName,
      restaurantAddress: orderRest?.address || selectedRestaurant?.address || 'Quận 1, TP.HCM',
      deliveryAddress: deliveryPoint?.address || deliveryPoint?.name || 'Chợ Bến Thành, Quận 1, TP.HCM',
      customerName: currentUser?.name || 'Khách hàng',
      customerPhone: '0908***123',
      orderTime: 'Vừa xong',
      status: backendFoodSt === 'confirmed' ? 'CONFIRMED' : 'PENDING',
      prepMinutes: 15,
      deliveryFee: Math.round(orderRes.delivery_fee || deliveryFee),
      subtotal: Math.round(orderRes.subtotal ?? cartSubtotal),
      pickupPin:
        orderRes.pickup_pin && /^\d{4}$/.test(String(orderRes.pickup_pin))
          ? String(orderRes.pickup_pin)
          : deriveNumericPickupPin(orderRes.order_id),
      shipper: assignedFoodShipper,
      items: cart.map((c) => ({ name: c.name, qty: c.quantity, price: c.price })),
      total: verifiedTotal,
      fromBackend: Boolean(orderRes.fromBackend)
    };
    const isCurrentOwnerOfOrder =
      currentUser?.role === 'RESTAURANT' &&
      ((currentUser?.restaurantId && currentUser.restaurantId === resolvedRestId) ||
        (orderRest?.ownerId && currentUser?.id === orderRest.ownerId));
    if (isCurrentOwnerOfOrder) {
      setMerchantOrders((prev) => [newMerchantOrder, ...prev]);
      if (isSimulationMode) {
        setMerchantTodayRevenue((prev) => prev + Math.round((newMerchantOrder.subtotal || verifiedTotal) * 0.9));
      } else {
        setPartnerStatsTick((t) => t + 1);
      }
      if (merchantSoundEnabled) {
        playSoundChime('MERCHANT');
      }
    }
    // Broadcast real-time food order across tabs (only target restaurant accepts it)
    soaEventBus.publish('FOOD_ORDER_CREATED', {
      order: {
        ...orderRes,
        restaurant_id: resolvedRestId,
        restaurantName: resolvedRestName,
        items: [...cart],
        total: verifiedTotal,
        customerName: currentUser?.name || 'Khách hàng'
      },
      merchantOrder: newMerchantOrder
    });
    soaEventBus.publish('FOOD_DELIVERY_REQUESTED', {
      orderId: orderRes.order_id,
      restaurantId: resolvedRestId,
      driverId: orderRes.driver_id || null,
      assignmentScore: orderRes.assignment_score ?? null,
      assignmentReason: orderRes.assignment_reason || null,
      backendStatus: backendFoodSt,
      restaurantName: newMerchantOrder.restaurantName,
      restaurantAddress: newMerchantOrder.restaurantAddress,
      customerName: newMerchantOrder.customerName,
      customerPhone: newMerchantOrder.customerPhone,
      deliveryAddress: newMerchantOrder.deliveryAddress,
      items: newMerchantOrder.items,
      total: verifiedTotal,
      deliveryFee: newMerchantOrder.deliveryFee,
      pickupPin: newMerchantOrder.pickupPin,
      fromBackend: Boolean(orderRes.fromBackend)
    });
    setCart([]);
    } catch (err) {
      const msg = err?.message || 'Món ăn hoặc quán ăn hiện không khả dụng.';
      alert(`⚠️ Không thể đặt món: ${msg}`);
      apiRegistry.food.getRestaurants(foodSearchQuery).then((res) => {
        const list = Array.isArray(res?.restaurants) ? res.restaurants : [];
        if (list.length > 0) syncRestaurantListAndStock(list);
      }).catch(() => {});
    } finally {
      setTimeout(() => {
        isPlacingFoodOrderRef.current = false;
      }, 800);
    }
  };

  const handleCancelCustomerFoodOrder = async () => {
    const order = activeFoodOrderRef.current;
    if (!order || !order.order_id) return;
    const isRestaurantAccepted = order.backendStatus && order.backendStatus !== 'pending';
    if (isRestaurantAccepted || order.shipper) {
      alert('⚠️ Không thể hủy đơn hàng vì Quán ăn hoặc Tài xế đã nhận đơn!');
      return;
    }

    const reason = 'Khách hàng hủy trước khi quán & tài xế nhận đơn';
    let cancelRes = null;
    if (order.fromBackend && !String(order.order_id).startsWith('ORD-')) {
      try {
        cancelRes = await apiRegistry.food.cancelOrder(order.order_id, reason);
      } catch (err) {
        alert(`⚠️ Không thể hủy đơn: ${err?.message || 'Quán hoặc tài xế đã nhận đơn.'}`);
        return;
      }
      if (cancelRes?.wallet_balance != null) {
        setWalletBalance(Math.round(cancelRes.wallet_balance));
      }
      await syncBackendWallet(currentUser?.id);
      if (cancelRes?.refund_status === 'pending_async') {
        setTimeout(() => syncBackendWallet(currentUser?.id), 1500);
      }
    } else if (String(order.paymentMethod || '').toUpperCase() === 'WALLET' && (order.total || 0) > 0) {
      setWalletBalance((prev) => prev + order.total);
      setWalletHoldingBalance((prev) => Math.max(0, prev - order.total));
      const refundTxn = {
        transaction_id: `RFN-${Date.now().toString().slice(-6)}`,
        invoice_number: `INV-RFN-${Math.floor(1000 + Math.random() * 9000)}`,
        amount: order.total,
        type: 'CREDIT',
        method: 'WALLET',
        description: `Hoàn tiền hủy đơn #${String(order.order_id).slice(0, 8).toUpperCase()}`,
        timestamp: new Date().toLocaleTimeString('vi-VN')
      };
      setTransactions((txs) => [refundTxn, ...txs]);
      cancelRes = { refunded_amount: order.total, refund_status: 'refunded' };
    }

    setActiveFoodOrder((curr) =>
      curr && curr.order_id === order.order_id
        ? { ...curr, state: 'CANCELLED', status: 'CANCELLED', backendStatus: 'cancelled', cancelReason: reason }
        : curr
    );
    soaEventBus.publish('FOOD_ORDER_STATE_CHANGED', {
      orderId: order.order_id,
      nextStatus: 'CANCELLED'
    });
    if ((cancelRes?.refunded_amount || 0) > 0) {
      alert(`✅ Đã hủy đơn đồ ăn và hoàn ${Math.round(cancelRes.refunded_amount).toLocaleString('vi-VN')} đ về ví RideEatPay!`);
    }
  };

  const syncBackendWallet = async (userId) => {
    if (!userId) return;
    try {
      const [walletRes, txRes] = await Promise.all([
        apiRegistry.payment.getWallet(userId),
        apiRegistry.payment.getTransactions(userId)
      ]);
      if (walletRes?._mode === 'LIVE_BACKEND' && typeof walletRes.balance === 'number') {
        setWalletBalance(Math.round(walletRes.balance));
        if (typeof walletRes.holding_balance === 'number') {
          setWalletHoldingBalance(Math.round(walletRes.holding_balance));
        }
      }
      if (txRes?._mode === 'LIVE_BACKEND' && Array.isArray(txRes.items) && txRes.items.length > 0) {
        const mapped = txRes.items.map((t) => {
          const txType = String(t.transaction_type || '').toLowerCase();
          const isCredit = ['topup', 'refund', 'payout'].includes(txType);
          const statusTag =
            t.status === 'held'
              ? ' (Đang tạm giữ)'
              : t.status === 'settled'
              ? ' (Đã giải ngân)'
              : t.status === 'pending'
              ? ' (Đang chờ)'
              : t.status === 'failed'
              ? ' (Thất bại)'
              : t.status === 'refunded'
              ? ' (Đã hoàn tiền)'
              : '';
          const restLabel = t.restaurant_name ? ` • ${t.restaurant_name}` : '';
          return {
            transaction_id: t.id,
            invoice_number: `INV-${String(t.id).slice(-6).toUpperCase()}`,
            amount: Math.round(t.amount || 0),
            type: isCredit ? 'CREDIT' : 'DEBIT',
            method: String(t.payment_method || 'WALLET').toUpperCase(),
            description: `${t.description || t.transaction_type}${restLabel}${statusTag}`,
            timestamp: t.created_at ? new Date(t.created_at).toLocaleString('vi-VN') : 'Hôm nay'
          };
        });
        setTransactions(mapped);
      }
    } catch (_) {}
  };

  useEffect(() => {
    if (currentUser?.id) {
      syncBackendWallet(currentUser.id);
    }
  }, [currentUser?.id, activeTab === 'WALLET']);

  // Handle VNPay Sandbox browser redirect return URL (?vnpay_status=success|failed&txn_ref=...&amount=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const vpStatus = sp.get('vnpay_status');
    if (!vpStatus) return;
    const txnRef = sp.get('txn_ref') || '';
    const amountNum = Number(sp.get('amount') || '0');
    const code = sp.get('code') || '';
    const isOk = vpStatus === 'success';
    setVnpayBanner({
      ok: isOk,
      txnRef,
      amount: amountNum,
      code,
      text: isOk
        ? `Thanh toán VNPay Sandbox thành công! Mã GD #${txnRef} • +${amountNum.toLocaleString('vi-VN')} đ đã được cộng vào ví PostgreSQL.`
        : `Giao dịch VNPay Sandbox chưa hoàn tất (Mã phản hồi: ${code || '99'}, Mã GD #${txnRef}).`
    });
    if (getSavedSessionUser()) {
      setActiveTab('WALLET');
    }
    try {
      window.history.replaceState({}, '', window.location.pathname);
    } catch (_) {}
  }, []);

  const handleVnpaySandboxTopup = async (amountValue) => {
    const cleanAmt = Math.round(Number(amountValue || 0));
    if (!cleanAmt || cleanAmt < 10000) {
      alert('⚠️ Số tiền nạp qua VNPay Sandbox tối thiểu là 10.000 đ.');
      return;
    }
    if (!currentUser?.id) {
      alert('Vui lòng đăng nhập trước khi nạp tiền VNPay.');
      return;
    }
    setVnpayLoading(true);
    try {
      try {
        sessionStorage.setItem('rideeat_session_user', JSON.stringify(currentUser));
      } catch (_) {}
      const res = await apiRegistry.payment.createVnpayUrl({
        amount: cleanAmt,
        purpose: 'wallet_topup',
        description: `Nap vi RideEatPay +${cleanAmt.toLocaleString('vi-VN')} VND qua VNPay Sandbox`
      });
      if (res?.payment_url) {
        window.location.href = res.payment_url;
        return;
      }
      alert('Không nhận được đường dẫn thanh toán VNPay từ máy chủ.');
    } catch (err) {
      alert(`⚠️ Lỗi khởi tạo VNPay Sandbox: ${err?.message || 'Vui lòng thử lại.'}`);
    } finally {
      setVnpayLoading(false);
    }
  };

  const handleTopUpWallet = (amount) => {
    setWalletBalance((prev) => prev + amount);
    const txn = {
      transaction_id: `TXN-${Date.now().toString().slice(-6)}`,
      invoice_number: `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      amount,
      type: 'CREDIT',
      method: 'VNPAY',
      description: `Nạp tiền vào ví (+${amount.toLocaleString('vi-VN')}đ)`,
      timestamp: new Date().toLocaleTimeString('vi-VN')
    };
    setTransactions((prev) => [txn, ...prev]);
  };

  const handleDriverVerifyOtp = async () => {
    if (!activeRide) {
      setOtpVerifyMessage('Hiện chưa có chuyến xe nào đang chờ.');
      return;
    }
    if (activeRide.handoverRequested) {
      setOtpVerifyMessage('⚠️ Chuyến đang chờ tài xế khác nhận thay. Hãy giữ lại cuốc trước khi đón khách.');
      return;
    }
    const remMs = getScheduledRemainingMs(activeRide.scheduledAt);
    if (remMs > 0) {
      setOtpVerifyMessage(`⏳ Chưa đến giờ hẹn đón! Còn ${formatCountdownText(remMs)} mới được đón khách.`);
      return;
    }
    if (activeRide.fromBackend || !isSimulationMode) {
      try {
        await apiRegistry.ride.startRide(activeRide.ride_id, null);
      } catch (err) {
        setOtpVerifyMessage(`❌ ${err?.message || 'Không thể bắt đầu chuyến đi.'}`);
        return;
      }
      setActiveRide({ ...activeRide, state: 'IN_PROGRESS' });
      setRideStage('IN_PROGRESS');
      setDriverStepIndex(0);
      setOtpVerifyMessage('✅ Đón khách thành công! Đang thực hiện chuyến đi.');
      soaEventBus.publish('RIDE_STAGE_CHANGED', {
        rideId: activeRide.ride_id,
        stage: 'IN_PROGRESS'
      });
      return;
    }
    setActiveRide({ ...activeRide, state: 'IN_PROGRESS' });
    setRideStage('IN_PROGRESS');
    setDriverStepIndex(8);
    setOtpVerifyMessage('✅ Đón khách thành công! Đang thực hiện chuyến đi.');
    soaEventBus.publish('RIDE_STAGE_CHANGED', {
      rideId: activeRide.ride_id,
      stage: 'IN_PROGRESS'
    });
  };

  const microservicesCatalog = apiRegistry.monitor.getMicroservicesCatalog();

  // ============================================================================
  // 1. MÀN HÌNH ĐĂNG NHẬP / ĐĂNG KÝ (HIỂN THỊ ĐẦU TIÊN KHI VÀO WEB)
  // ============================================================================
  if (!currentUser) {
    return (
      <ClickSpark sparkColor={themeMode === 'dark' ? '#34d399' : '#00b14f'} sparkCount={9} sparkRadius={22}>
        <DynamicThemeBackground themeMode={themeMode} />
        <LoginForm
          authMode={authMode}
          setAuthMode={setAuthMode}
          themeMode={themeMode}
          toggleTheme={toggleTheme}
          selectedPresetRole={selectedPresetRole}
          handleSelectRolePreset={handleSelectRolePreset}
          DEMO_ACCOUNTS={DEMO_ACCOUNTS}
          DEMO_CUSTOMER_ACCOUNTS={DEMO_CUSTOMER_ACCOUNTS}
          DEMO_DRIVER_ACCOUNTS={DEMO_DRIVER_ACCOUNTS}
          DEMO_RESTAURANT_ACCOUNTS={DEMO_RESTAURANT_ACCOUNTS}
          loginEmail={loginEmail}
          setLoginEmail={setLoginEmail}
          loginPassword={loginPassword}
          setLoginPassword={setLoginPassword}
          registerName={registerName}
          setRegisterName={setRegisterName}
          registerPhone={registerPhone}
          setRegisterPhone={setRegisterPhone}
          driverCccd={driverCccd}
          setDriverCccd={setDriverCccd}
          driverVehicleType={driverVehicleType}
          setDriverVehicleType={setDriverVehicleType}
          driverLicensePlate={driverLicensePlate}
          setDriverLicensePlate={setDriverLicensePlate}
          driverLicenseNumber={driverLicenseNumber}
          setDriverLicenseNumber={setDriverLicenseNumber}
          driverLicenseImageUrl={driverLicenseImageUrl}
          setDriverLicenseImageUrl={setDriverLicenseImageUrl}
          merchantStoreName={merchantStoreName}
          setMerchantStoreName={setMerchantStoreName}
          merchantPhone={merchantPhone}
          setMerchantPhone={setMerchantPhone}
          merchantAddress={merchantAddress}
          setMerchantAddress={setMerchantAddress}
          merchantOpenHours={merchantOpenHours}
          setMerchantOpenHours={setMerchantOpenHours}
          merchantBankName={merchantBankName}
          setMerchantBankName={setMerchantBankName}
          merchantBankAccount={merchantBankAccount}
          setMerchantBankAccount={setMerchantBankAccount}
          merchantBankOwner={merchantBankOwner}
          setMerchantBankOwner={setMerchantBankOwner}
          handleAuthSubmit={handleAuthSubmit}
          handleGoogleSignIn={handleGoogleSignIn}
          firebaseLoading={firebaseLoading}
          firebaseError={firebaseError}
        />
      </ClickSpark>
    );
  }

  // ============================================================================
  // 2. GIAO DIỆN CHÍNH SAU KHI ĐĂNG NHẬP (THEO ĐÚNG VAI TRÒ CỦA USER)
  // ============================================================================
  return (
    <ClickSpark sparkColor={themeMode === 'dark' ? '#34d399' : '#00b14f'} sparkCount={9} sparkRadius={22}>
      <DynamicThemeBackground themeMode={themeMode} />
      {/* DOCKED CORNER DAY/NIGHT SWITCH (CỐ ĐỊNH Ở GÓC TRÊN MÀN HÌNH - NHỎ GỌN, KHÔNG CHE NÚT ĐĂNG XUẤT) */}
      <div
        className="docked-theme-corner"
        style={{
          position: 'fixed',
          top: '12px',
          right: '16px',
          zIndex: 10000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: themeMode === 'dark' ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.92)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          padding: '2px 4px',
          borderRadius: '12px',
          border: themeMode === 'dark' ? '1px solid rgba(255, 255, 255, 0.2)' : '1px solid rgba(0, 0, 0, 0.12)',
          boxShadow: '0 4px 14px rgba(0, 0, 0, 0.12)',
          transition: 'all 0.25s ease',
          width: '60px',
          height: '30px',
          overflow: 'hidden'
        }}
      >
        <SketchyThemeSwitch
          checked={themeMode === 'dark'}
          onChange={toggleTheme}
          style={{ transform: 'scale(0.3)', transformOrigin: 'center center' }}
          title="Chuyển đổi giao diện Sáng / Tối"
        />
      </div>

      <div
        className={`app-shell${
          currentUser.role === 'DRIVER' || currentUser.role === 'RESTAURANT' ? ' has-bottom-nav' : ''
        }${activeTab === 'FOOD' && cart.length > 0 ? ' has-floating-cart' : ''}`}
      >

        {/* SCROLL-HIDE HEADER WITH MOTION */}
      <motion.header
        className="top-header"
        animate={{
          y: headerHidden ? -140 : 0,
          opacity: headerHidden ? 0 : 1,
        }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
      >
        <div
          className="brand-box"
          onClick={() => {
            setDeliveryMode(false);
            setScheduledRide(false);
            setRidesPopoverOpen(false);
            setActiveTab(currentUser.defaultTab || 'HOME');
          }}
          style={{ cursor: 'pointer' }}
          title="Về trang chủ"
        >
          <div className="brand-logo" style={{ background: "transparent", padding: 0 }}><img src={iconBike3D} alt="RideEat" style={{ width: 32, height: 32, objectFit: "contain" }} /></div>
          <div className="brand-title">
            <h1>
              RideEat
              <span className="badge-soa">{currentUser.roleLabel}</span>
            </h1>
            <p className="brand-subtitle" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  if (!uploadingAvatar) avatarFileInputRef.current?.click();
                }}
                title="Nhấn để tải ảnh đại diện (Avatar) lên Cloudinary"
                style={{
                  position: 'relative',
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#e2e8f0',
                  border: '1.5px solid #10b981',
                  cursor: uploadingAvatar ? 'wait' : 'pointer',
                  flexShrink: 0
                }}
              >
                {currentUser.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={currentUser.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <Camera className="w-3 h-3 text-slate-600" />
                )}
              </span>
              <strong>{currentUser.name}</strong>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!uploadingAvatar) avatarFileInputRef.current?.click();
                }}
                style={{
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                  borderRadius: '999px',
                  padding: '1px 7px',
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
                title="Đổi ảnh đại diện lên Cloud Storage"
              >
                <Camera className="w-3 h-3" />
                <span>{uploadingAvatar ? 'Đang tải...' : 'Đổi avatar'}</span>
              </button>
              <input
                ref={avatarFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadAvatar}
                style={{ display: 'none' }}
              />
            </p>
          </div>
        </div>

        <div className="header-pills">
          {(currentUser.role === 'CUSTOMER' || currentUser.role === 'ADMIN') && customerRides.length > 0 && (
            <div className="header-rides-anchor" ref={ridesPopoverRef}>
              <button
                type="button"
                className={`header-rides-pill ${ridesPopoverOpen ? 'open' : ''}`}
                onClick={() => setRidesPopoverOpen((prev) => !prev)}
                title="Xem các cuốc xe đã đặt"
              >
                <img src={iconBike3D} alt="Cuốc xe" style={{ width: 18, height: 18, objectFit: 'contain' }} />
                {ongoingCustomerRides.length > 0 && <span className="rides-live-dot" />}
                <span className="rides-count-badge">{customerRides.length}</span>
              </button>

              {ridesPopoverOpen && (
                <div className="header-rides-popover">
                  <div className="header-rides-popover-head">
                    <span style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                      Cuốc xe đã đặt ({customerRides.length})
                    </span>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: '4px 10px', fontSize: '0.74rem', borderRadius: '999px' }}
                      onClick={() => {
                        setFocusedCustomerRideId(null);
                        setRideBookingStep('LOCATION');
                        setActiveTab('RIDE');
                        setRidesPopoverOpen(false);
                      }}
                    >
                      + Đặt thêm
                    </button>
                  </div>

                  <div className="header-rides-list">
                    {customerRides.map((r, idx) => {
                      const meta = getRideStageMeta(r.stage);
                      const isActiveTracking = activeTab === 'RIDE' && focusedCustomerRideId === r.ride_id;
                      const rideImg =
                        r.deliveryMode
                          ? iconExpress3D
                          : r.vehicleCode === 'CAR_4' || r.vehicleCode === 'CAR_7'
                            ? iconCar3D
                            : r.vehicleCode === 'LUXURY'
                              ? iconCrown3D
                              : iconBike3D;
                      return (
                        <div
                          key={r.ride_id}
                          className={`header-rides-item ${isActiveTracking ? 'active' : ''}`}
                          onClick={() => {
                            setFocusedCustomerRideId(r.ride_id);
                            setRideBookingStep('TRACKING');
                            setActiveTab('RIDE');
                            setRidesPopoverOpen(false);
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                            <img src={rideImg} alt={r.vehicleCode} style={{ width: 24, height: 24, objectFit: 'contain', flexShrink: 0 }} />
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontSize: '0.79rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                #{customerRides.length - idx} {(r.pickupName || '').split(',')[0]} &rarr; {(r.dropoffName || '').split(',')[0]}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px', flexWrap: 'wrap' }}>
                                <span
                                  className="header-rides-stage-tag"
                                  style={{ background: meta.bg, color: meta.color }}
                                >
                                  {meta.label}
                                </span>
                                <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#00b14f' }}>
                                  {(r.fare || 0).toLocaleString('vi-VN')} đ
                                </span>
                              </div>
                            </div>
                          </div>

                          {r.stage === 'COMPLETED' && (
                            <button
                              type="button"
                              title="Xóa khỏi danh sách"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCustomerRides((prev) => prev.filter((item) => item.ride_id !== r.ride_id));
                                if (focusedCustomerRideId === r.ride_id) {
                                  setFocusedCustomerRideId(null);
                                  setRideBookingStep('LOCATION');
                                }
                              }}
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: '#94a3b8',
                                cursor: 'pointer',
                                padding: '2px',
                                flexShrink: 0
                              }}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
          {(currentUser.role === 'CUSTOMER' || currentUser.role === 'ADMIN') && (cart.length > 0 || (activeFoodOrder && activeFoodOrder.state !== 'DELIVERED')) && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setActiveTab('CART')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: activeTab === 'CART' ? '#00b14f' : undefined,
                color: activeTab === 'CART' ? '#ffffff' : undefined,
                borderColor: activeTab === 'CART' ? '#00b14f' : undefined
              }}
            >
              <img src={iconCart3D} alt="Cart" style={{ width: 16, height: 16, objectFit: 'contain' }} />
              <span>Giỏ ({cart.reduce((s, i) => s + i.quantity, 0)})</span>
            </button>
          )}
          {currentUser.role !== 'ADMIN' && (
            <div
              className="wallet-pill"
              onClick={() => setActiveTab('WALLET')}
              style={{ cursor: 'pointer' }}
              title={walletHoldingBalance > 0 ? `Mở ví RidePay (Đang tạm giữ: ${walletHoldingBalance.toLocaleString('vi-VN')} đ)` : 'Mở ví RidePay'}
            >
              <img src={iconWallet3D} alt="Wallet" style={{ width: 18, height: 18, objectFit: 'contain' }} />
              <span className="wallet-amount">{walletBalance.toLocaleString('vi-VN')} đ</span>
              {walletHoldingBalance > 0 && (
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#d97706', marginLeft: '4px' }}>
                  (Giữ: {walletHoldingBalance.toLocaleString('vi-VN')}đ)
                </span>
              )}
            </div>
          )}
          <button type="button" className="btn-secondary" onClick={handleLogout} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <img src={iconLogout3D} alt="Logout" style={{ width: 18, height: 18, objectFit: 'contain' }} />
            <span>Đăng xuất</span>
          </button>
        </div>
      </motion.header>

      {/* 1. MÀN HÌNH CHÍNH 3D TINH GỌN (CHO KHÁCH HÀNG & ADMIN) */}
      {activeTab === 'HOME' && (
        <CustomerHome3D
          currentUser={currentUser}
          walletBalance={walletBalance}
          setActiveTab={setActiveTab}
          setSelectedVehicleCode={setSelectedVehicleCode}
          setFoodCategoryFilter={setFoodCategoryFilter}
          setDeliveryMode={setDeliveryMode}
          setScheduledRide={setScheduledRide}
          setShowAiChatModal={setAiOpen}
          rideStage={rideStage}
          customerRides={customerRides}
          onStartNewRide={() => {
            setFocusedCustomerRideId(null);
            setRideBookingStep('LOCATION');
            setActiveTab('RIDE');
          }}
          onOpenRideTracking={(rideId) => {
            setFocusedCustomerRideId(rideId);
            setRideBookingStep('TRACKING');
            setActiveTab('RIDE');
          }}
          pickupLocation={locationsList.find((l) => l.id === pickupId) || locationsList[0]}
          dropoffLocation={locationsList.find((l) => l.id === dropoffId) || locationsList[1]}
          foodCart={cart}
          themeMode={themeMode}
        />
      )}

      {/* 3. CỔNG NGHIỆP VỤ TÀI XẾ & QUÁN ĂN */}
      {(currentUser.role === 'DRIVER' || currentUser.role === 'RESTAURANT') && (
        <div className="nav-tabs" style={{ marginBottom: '18px' }}>
          {currentUser.allowedTabs.map((t) => (
            <button
              key={t}
              type="button"
              className={`nav-tab ${activeTab === t ? 'active' : ''}`}
              onClick={() => setActiveTab(t)}
            >
              {t === 'PARTNER' && <><img src={iconBike3D} alt="Driver" style={{ width: 18, height: 18, objectFit: 'contain' }} /> Cổng tài xế (HUD)</>}
              {t === 'MERCHANT' && <><img src={iconStore3D} alt="Store" style={{ width: 18, height: 18, objectFit: 'contain' }} /> Quán ăn & Bếp (Kanban)</>}
              {t === 'WALLET' && <><img src={iconWallet3D} alt="Wallet" style={{ width: 18, height: 18, objectFit: 'contain' }} /> Ví tài xế / Quán</>}
            </button>
          ))}
        </div>
      )}

      {/* MÀN HÌNH KHÁCH HÀNG: ĐẶT XE 3 BƯỚC (CHỌN ĐIỂM -> CHỌN XE -> THEO DÕI HÀNH TRÌNH ĐA CUỐC) */}
      {activeTab === 'RIDE' && (() => {
        const effectiveRideStep = focusedCustomerRide ? 'TRACKING' : rideBookingStep;
        const isTrackingStep = effectiveRideStep === 'TRACKING';
        const trackedRide = focusedCustomerRide;
        const trackedStage = trackedRide?.stage || 'IDLE';
        const pickupObj = locationsList.find((l) => l.id === pickupId) || locationsList[0];
        const dropoffObj = locationsList.find((l) => l.id === dropoffId) || locationsList[1];

        return (
        <div className={`ride-hero-container ${isTrackingStep ? 'tracking-only' : ''}`}>
          {/* CỘT TRÁI: CHỈ HIỆN Ở BƯỚC 1 (CHỌN ĐIỂM) & BƯỚC 2 (CHỌN XE) */}
          {!isTrackingStep && (
          <div className="card" style={{ padding: '20px' }}>
            {customerRides.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: '8px 10px',
                  marginBottom: '12px',
                  borderRadius: '10px',
                  background: '#ecfdf5',
                  border: '1px solid #86efac',
                  fontSize: '0.78rem'
                }}
              >
                <span style={{ color: '#065f46', fontWeight: 700 }}>
                  Đang có {ongoingCustomerRides.length > 0 ? `${ongoingCustomerRides.length} cuốc hoạt động` : `${customerRides.length} cuốc đã đặt`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFocusedCustomerRideId(customerRides[0].ride_id);
                    setRideBookingStep('TRACKING');
                  }}
                  style={{
                    background: '#00b14f',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '999px',
                    padding: '4px 10px',
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Theo dõi &rarr;
                </button>
              </div>
            )}

            {/* THANH CHỈ BÁO 3 BƯỚC ĐẶT XE */}
            <div className="ride-wizard-steps">
              {[
                { key: 'LOCATION', label: '1. Điểm đi/đến' },
                { key: 'VEHICLE', label: '2. Chọn xe' },
                { key: 'TRACKING', label: '3. Theo dõi' }
              ].map((st, idx) => {
                const order = ['LOCATION', 'VEHICLE', 'TRACKING'];
                const curIdx = order.indexOf(effectiveRideStep);
                const cls = idx < curIdx ? 'done' : idx === curIdx ? 'active' : '';
                return (
                  <div key={st.key} className={`ride-wizard-step ${cls}`}>
                    <span>{st.label}</span>
                  </div>
                );
              })}
            </div>

            {effectiveRideStep === 'LOCATION' && (
              <>
                <div className="card-header" style={{ marginBottom: '14px' }}>
                  <div className="card-title" style={{ fontSize: '1.08rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {deliveryMode ? (
                      <>
                        <img src={iconExpress3D} alt="Express" style={{ width: 22, height: 22, objectFit: 'contain' }} />
                        <span>Giao hàng</span>
                      </>
                    ) : scheduledRide ? (
                      <>
                        <img src={iconRideLater3D} alt="Ride Later" style={{ width: 22, height: 22, objectFit: 'contain' }} />
                        <span>Đặt lịch đón</span>
                      </>
                    ) : (
                      <>
                        <img src={iconBike3D} alt="Bike" style={{ width: 22, height: 22, objectFit: 'contain' }} />
                        <span>Đặt xe</span>
                      </>
                    )}
                  </div>
                  <span className="oop-tag" style={{ fontWeight: 700 }}>
                    {routeInfo.distance_km} km • {routeInfo.duration_minutes}p
                  </span>
                </div>

                {/* LỊCH HẸN ĐÓN (RIDE LATER SCHEDULE PICKER) */}
                {scheduledRide && (
                  <div
                    style={{
                      background: 'linear-gradient(135deg, #f0fdf4 0%, #ecfeff 100%)',
                      border: '1.5px solid #86efac',
                      borderRadius: '14px',
                      padding: '12px 14px',
                      marginBottom: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '0.88rem', color: '#166534' }}>
                        <Calendar className="w-4 h-4" />
                        <span>Thời gian đón hẹn trước</span>
                      </div>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#047857', background: '#d1fae5', padding: '2px 8px', borderRadius: '999px' }}>
                        {scheduleTime || '--:--'} • {scheduleDate ? scheduleDate.split('-').reverse().join('/') : '--/--/----'}
                      </span>
                    </div>

                    <div className="grid-2" style={{ gap: '10px', marginBottom: '10px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                          Ngày đón
                        </label>
                        <input
                          type="date"
                          value={scheduleDate}
                          min={new Date().toISOString().slice(0, 10)}
                          onChange={(e) => setScheduleDate(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '8px 10px',
                            borderRadius: '10px',
                            border: '1px solid #bbf7d0',
                            background: '#ffffff',
                            fontSize: '0.85rem',
                            fontWeight: 600,
                            color: '#0f172a',
                          }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                          Giờ đón dự kiến
                        </label>
                        <input
                          type="time"
                          value={scheduleTime}
                          onChange={(e) => setScheduleTime(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '8px 10px',
                            borderRadius: '10px',
                            border: '1px solid #bbf7d0',
                            background: '#ffffff',
                            fontSize: '0.85rem',
                            fontWeight: 600,
                            color: '#0f172a',
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
                      {[
                        {
                          label: '+2 phút (Demo)',
                          apply: () => {
                            const d = new Date(Date.now() + 2 * 60000);
                            setScheduleDate(d.toISOString().slice(0, 10));
                            setScheduleTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
                          },
                        },
                        {
                          label: '+30 phút',
                          apply: () => {
                            const d = new Date(Date.now() + 30 * 60000);
                            setScheduleDate(d.toISOString().slice(0, 10));
                            setScheduleTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
                          },
                        },
                        {
                          label: '+1 giờ',
                          apply: () => {
                            const d = new Date(Date.now() + 60 * 60000);
                            setScheduleDate(d.toISOString().slice(0, 10));
                            setScheduleTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
                          },
                        },
                        {
                          label: '07:30 sáng mai',
                          apply: () => {
                            const d = new Date();
                            d.setDate(d.getDate() + 1);
                            setScheduleDate(d.toISOString().slice(0, 10));
                            setScheduleTime('07:30');
                          },
                        },
                        {
                          label: '18:00 chiều nay',
                          apply: () => {
                            setScheduleDate(new Date().toISOString().slice(0, 10));
                            setScheduleTime('18:00');
                          },
                        },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={preset.apply}
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            padding: '4px 10px',
                            borderRadius: '999px',
                            border: '1px solid #86efac',
                            background: '#ffffff',
                            color: '#15803d',
                            cursor: 'pointer',
                          }}
                        >
                          🕒 {preset.label}
                        </button>
                      ))}
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                        Ghi chú cho tài xế đặt lịch (tuỳ chọn)
                      </label>
                      <input
                        type="text"
                        value={scheduleNotes}
                        onChange={(e) => setScheduleNotes(e.target.value)}
                        placeholder="VD: Đón tại cổng chính, có 2 vali lớn..."
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          borderRadius: '10px',
                          border: '1px solid #bbf7d0',
                          background: '#ffffff',
                          fontSize: '0.84rem',
                          color: '#0f172a',
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* LOCATION CONNECTED STOPS (COMPACT PROFESSIONAL PICKER) */}
                <div className="location-connect-card">
                  <div className="location-connect-grid">
                    <div className="location-stops-col">
                      <div className="stop-connector-line" />
                      <div className="location-stop-row">
                        <div className="stop-indicator pickup" />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <AddressSearchInput
                            label="Điểm đón"
                            currentLocation={pickupObj}
                            onSelectLocation={(loc) => handleSelectSearchedLocation('PICKUP', loc)}
                            placeholder="Điểm đón..."
                            disabled={false}
                            accentColor="#00b14f"
                            themeMode={themeMode}
                            extraActionBtn={
                              <button
                                type="button"
                                className="address-inline-action-btn"
                                onClick={handleGetRealGpsLocation}
                                disabled={isLocatingGps}
                                title="Lấy vị trí GPS hiện tại"
                                aria-label="Lấy vị trí GPS hiện tại"
                              >
                                <Navigation className={`w-3.5 h-3.5 ${isLocatingGps ? 'animate-spin text-emerald-600' : 'text-emerald-600'}`} />
                              </button>
                            }
                            onStartMapPick={() => {
                              setMapPickingTarget(mapPickingTarget === 'PICKUP' ? null : 'PICKUP');
                            }}
                            isMapPickingActive={mapPickingTarget === 'PICKUP'}
                          />
                        </div>
                      </div>

                      <div className="location-stop-row">
                        <div className="stop-indicator dropoff" />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <AddressSearchInput
                            label="Điểm đến"
                            currentLocation={dropoffObj}
                            onSelectLocation={(loc) => handleSelectSearchedLocation('DROPOFF', loc)}
                            placeholder="Điểm đến..."
                            disabled={false}
                            accentColor="#e11d48"
                            themeMode={themeMode}
                            onStartMapPick={() => {
                              setMapPickingTarget(mapPickingTarget === 'DROPOFF' ? null : 'DROPOFF');
                            }}
                            isMapPickingActive={mapPickingTarget === 'DROPOFF'}
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn-swap-location"
                      onClick={handleSwapLocations}
                      title="Đổi điểm đón và điểm đến"
                      aria-label="Đổi điểm"
                    >
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="quick-destination-chips" style={{ marginTop: '8px' }}>
                    {[
                      { name: 'Bến Thành', id: 'ben-thanh' },
                      { name: 'Landmark 81', id: 'landmark-81' },
                      { name: 'Tân Sơn Nhất', id: 'tan-son-nhat' },
                      { name: 'ĐH KHTN', id: 'dh-khtn' },
                      { name: 'Nguyễn Huệ', id: 'nguyen-hue' }
                    ].map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        className="quick-destination-chip"
                        onClick={() => {
                          const targetLoc = locationsList.find((l) => l.id === q.id) || HCMC_GAZETTEER.find((g) => g.id === q.id);
                          if (targetLoc) {
                            handleSelectSearchedLocation('DROPOFF', targetLoc);
                          }
                        }}
                      >
                        <span>{q.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className="btn-primary ride-submit-btn"
                  style={{
                    background: deliveryMode ? '#f97316' : scheduledRide ? '#3b82f6' : '#00b14f',
                    borderColor: deliveryMode ? '#f97316' : scheduledRide ? '#3b82f6' : '#00b14f'
                  }}
                  onClick={() => {
                    if (pickupId === dropoffId) {
                      alert('Điểm đón và điểm đến cần khác nhau.');
                      return;
                    }
                    setMapPickingTarget(null);
                    setRideBookingStep('VEHICLE');
                  }}
                >
                  Tiếp tục &rarr; Chọn xe
                </button>
              </>
            )}

            {effectiveRideStep === 'VEHICLE' && (
              <>
                <div className="card-header" style={{ marginBottom: '12px' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '6px 10px', fontSize: '0.82rem' }}
                    onClick={() => setRideBookingStep('LOCATION')}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Đổi điểm</span>
                  </button>
                  <span className="oop-tag" style={{ fontWeight: 700 }}>
                    {routeInfo.distance_km} km • {routeInfo.duration_minutes}p
                  </span>
                </div>

                <div className="info-box" style={{ marginBottom: '12px', padding: '10px 12px', fontSize: '0.82rem' }}>
                  <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 600 }}>
                    🟢 {pickupObj?.name}
                  </div>
                  <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 600, marginTop: '4px' }}>
                    🔴 {dropoffObj?.name}
                  </div>
                </div>

                {/* AUTOMATIC REAL-TIME SURGE NOTICES (ONLY SHOWN WHEN REAL RAIN OR PEAK HOUR APPLIES) */}
                {(weather === 'RAIN' || isPeakHour) && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
                    {weather === 'RAIN' && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '6px 10px',
                          borderRadius: '10px',
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          background: themeMode === 'dark' ? 'rgba(59, 130, 246, 0.16)' : '#eff6ff',
                          border: '1px solid #93c5fd',
                          color: themeMode === 'dark' ? '#93c5fd' : '#1d4ed8'
                        }}
                      >
                        <img src={iconRain3D} alt="Rain" style={{ width: 16, height: 16, objectFit: 'contain' }} />
                        <span>Khu vực đón đang có mưa — Giá tự động áp dụng phụ thu thời tiết (x1.25)</span>
                      </div>
                    )}
                    {isPeakHour && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '6px 10px',
                          borderRadius: '10px',
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          background: themeMode === 'dark' ? 'rgba(249, 115, 22, 0.16)' : '#fff7ed',
                          border: '1px solid #fdba74',
                          color: themeMode === 'dark' ? '#fdba74' : '#c2410c'
                        }}
                      >
                        <img src={iconFire3D} alt="Peak" style={{ width: 16, height: 16, objectFit: 'contain' }} />
                        <span>Đang trong giờ cao điểm (07:00–09:00 / 17:00–19:30) — Giá tự động tăng (x1.2)</span>
                      </div>
                    )}
                  </div>
                )}

                {/* VOUCHER PICKER */}
                <div className="form-group" style={{ marginBottom: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className="form-label" style={{ marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <img src={iconGift3D} alt="Voucher" style={{ width: 16, height: 16, objectFit: 'contain' }} />
                      <span>Ưu đãi & Voucher</span>
                    </label>
                    {selectedVoucherCode && (
                      <span style={{ fontSize: '0.72rem', color: '#00b14f', fontWeight: 700 }}>
                        Đã áp {selectedVoucherCode}
                      </span>
                    )}
                  </div>
                  <select
                    className="form-select"
                    value={selectedVoucherCode}
                    onChange={(e) => setSelectedVoucherCode(e.target.value)}
                  >
                    <option value="">Không dùng mã ưu đãi</option>
                    {vouchers.map((v) => (
                      <option key={v.code} value={v.code}>
                        {v.code} — {v.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* VEHICLE PICKER PRO */}
                <div className="form-label" style={{ marginBottom: '8px' }}>Chọn phương tiện</div>
                <div className="vehicle-grid-pro">
                  {fareEstimates.slice(0, 4).map((est) => {
                    const isSelected = selectedVehicleCode === est.vehicleCode;
                    const originalFare = Math.round(est.finalFare + (est.voucherDiscount || 0));
                    return (
                      <div
                        key={est.vehicleCode}
                        className={`vehicle-card-pro ${isSelected ? 'selected' : ''}`}
                        onClick={() => setSelectedVehicleCode(est.vehicleCode)}
                      >
                        <div className="vehicle-pro-left">
                          <div className="vehicle-pro-icon-box" style={{ background: 'transparent' }}>
                            {est.vehicleCode === 'BIKE' && <img src={iconBike3D} alt="Bike" style={{ width: 32, height: 32, objectFit: 'contain' }} />}
                            {est.vehicleCode === 'CAR_4' && <img src={iconCar3D} alt="Car 4" style={{ width: 34, height: 34, objectFit: 'contain' }} />}
                            {est.vehicleCode === 'CAR_7' && <img src={iconCar3D} alt="Car 7" style={{ width: 34, height: 34, objectFit: 'contain' }} />}
                            {est.vehicleCode === 'LUXURY' && <img src={iconCrown3D} alt="Luxury" style={{ width: 30, height: 30, objectFit: 'contain' }} />}
                          </div>
                          <div className="vehicle-pro-info">
                            <h4>
                              <span>{est.vehicleName}</span>
                              <span className="vehicle-eta-badge">{est.etaMinutes || '2 phút'}</span>
                            </h4>
                            <div className="price-sub" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span>{est.capacity} chỗ</span>
                              <span>•</span>
                              <span>Đón tận nơi</span>
                            </div>
                          </div>
                        </div>
                        <div className="vehicle-pro-pricing">
                          <div className="price-pro-main">{est.finalFare.toLocaleString('vi-VN')} đ</div>
                          {est.voucherDiscount > 0 && (
                            <div className="price-pro-original">{originalFare.toLocaleString('vi-VN')} đ</div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* PAYMENT METHOD SELECTOR */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', background: 'var(--bg-subtle)', padding: '8px 12px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <span className="price-sub" style={{ fontWeight: 600 }}>Thanh toán</span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className={`chip-toggle ${paymentMethod === 'WALLET' ? 'active' : ''}`}
                      onClick={() => setPaymentMethod('WALLET')}
                      style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                    >
                      <img src={iconWallet3D} alt="Wallet" style={{ width: 16, height: 16, objectFit: 'contain' }} />
                      <span>Ví ({walletBalance.toLocaleString('vi-VN')}đ)</span>
                    </button>
                    <button
                      type="button"
                      className={`chip-toggle ${paymentMethod === 'CASH' ? 'active' : ''}`}
                      onClick={() => setPaymentMethod('CASH')}
                      style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                    >
                      <img src={iconCoin3D} alt="Cash" style={{ width: 16, height: 16, objectFit: 'contain' }} />
                      <span>Tiền mặt</span>
                    </button>
                  </div>
                </div>

                {/* CẢNH BÁO SỐ DƯ VÍ KHÔNG ĐỦ */}
                {paymentMethod === 'WALLET' && walletBalance < (currentVehicleEstimate?.finalFare || 0) && (
                  <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '12px', padding: '10px 14px', margin: '8px 0', color: '#b91c1c', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" />
                    <span>Số dư ví không đủ ({Math.max(0, walletBalance).toLocaleString('vi-VN')} đ / {(currentVehicleEstimate?.finalFare || 0).toLocaleString('vi-VN')} đ). Hãy nạp thêm hoặc đổi sang Tiền mặt.</span>
                  </div>
                )}

                <button
                  type="button"
                  className="btn-primary ride-submit-btn"
                  style={{
                    background: deliveryMode ? '#f97316' : scheduledRide ? '#3b82f6' : '#00b14f',
                    borderColor: deliveryMode ? '#f97316' : scheduledRide ? '#3b82f6' : '#00b14f'
                  }}
                  onClick={handleBookRide}
                >
                  {deliveryMode ? 'Đặt giao hàng' : scheduledRide ? 'Xác nhận đặt lịch' : 'Đặt xe'} • {currentVehicleEstimate?.finalFare?.toLocaleString('vi-VN') || 0} đ
                </button>
              </>
            )}
          </div>
          )}

          {/* CỘT PHẢI: BẢN ĐỒ TOÀN CẢNH & KHUNG THEO DÕI HÀNH TRÌNH (BƯỚC 3) */}
          <div className="ride-right-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {isTrackingStep && (
              <div className="tracking-multi-bar">
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ padding: '6px 12px', fontSize: '0.8rem', fontWeight: 700 }}
                  onClick={() => {
                    setFocusedCustomerRideId(null);
                    setRideBookingStep('LOCATION');
                  }}
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Đặt thêm cuốc</span>
                </button>

                {customerRides.length > 1 && (
                  <div className="tracking-ride-chips">
                    {customerRides.map((r, idx) => {
                      const meta = getRideStageMeta(r.stage);
                      const isSel = r.ride_id === trackedRide?.ride_id;
                      return (
                        <button
                          key={r.ride_id}
                          type="button"
                          className={`tracking-ride-chip ${isSel ? 'active' : ''}`}
                          onClick={() => {
                            customerMapUserInteractedRef.current = false;
                            customerMapViewportKeyRef.current = '';
                            setFocusedCustomerRideId(r.ride_id);
                          }}
                        >
                          <span style={{ width: 7, height: 7, borderRadius: '50%', background: meta.color }} />
                          <span>#{customerRides.length - idx} {(r.dropoffName || '').split(',')[0]}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 1. BẢN ĐỒ TOÀN CẢNH */}
            <div className="ride-map-wrapper" style={{ position: 'relative' }}>
              <div ref={mapContainerRef} className="leaflet-map-hero" />
              {mapPickingTarget && !isTrackingStep && (
                <div className="map-picker-floating-banner">
                  <Compass className="w-4 h-4 animate-spin text-emerald-400" />
                  <span>
                    Chấm trên bản đồ để chọn{' '}
                    <strong style={{ color: mapPickingTarget === 'PICKUP' ? '#34d399' : '#f87171' }}>
                      {mapPickingTarget === 'PICKUP' ? 'ĐIỂM ĐÓN KHÁCH' : 'ĐIỂM ĐẾN'}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setMapPickingTarget(null)}
                    style={{
                      background: 'rgba(255,255,255,0.2)',
                      border: 'none',
                      borderRadius: '99px',
                      padding: '2px 8px',
                      color: '#ffffff',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Hủy
                  </button>
                </div>
              )}
            </div>

            {isTrackingStep && (
              <div className="map-gps-legend">
                <span className="map-gps-legend-item">
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#2563eb' }} />
                  <span>Định vị của bạn</span>
                </span>
                <span className="map-gps-legend-item">
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#00b14f' }} />
                  <span>Tài xế</span>
                </span>
                <span className="map-gps-legend-item">
                  <span style={{ width: 9, height: 9, borderRadius: '2px', background: '#e11d48' }} />
                  <span>Điểm đến</span>
                </span>
              </div>
            )}

            {/* 2. KHUNG THEO DÕI HÀNH TRÌNH CHUYẾN ĐI */}
            {trackedRide && (
              <div className="hud-standalone-card">
                <div className="hud-top-row">
                  <div>
                    {trackedStage === 'SEARCHING' && (
                      <span className="hud-state-tag searching" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <Radar className="w-4 h-4 animate-spin text-blue-600" />
                        <span>Đang tìm tài xế...</span>
                      </span>
                    )}
                    {trackedStage === 'ARRIVING' && (
                      <span className="hud-state-tag arriving" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <Bike className="w-4 h-4 text-amber-600" />
                        <span>Tài xế đang đến đón</span>
                      </span>
                    )}
                    {trackedStage === 'ARRIVED' && (
                      <span className="hud-state-tag arriving" style={{ background: '#ecfdf5', color: '#00b14f', borderColor: '#a7f3d0', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Tài xế đã đến</span>
                      </span>
                    )}
                    {trackedStage === 'IN_PROGRESS' && (
                      <span className="hud-state-tag in-progress" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <Route className="w-4 h-4 text-emerald-600 animate-pulse" />
                        <span>Đang di chuyển</span>
                      </span>
                    )}
                    {trackedStage === 'COMPLETED' && (
                      <span className="hud-state-tag completed" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <Award className="w-4 h-4 text-emerald-600" />
                        <span>Hoàn thành</span>
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {(trackedRide.scheduledLabel || trackedRide.scheduledAt) && (
                      <span className="metric-pill" style={{ background: '#ecfdf5', color: '#166534', border: '1px solid #86efac', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Hẹn đón: <strong>{trackedRide.scheduledLabel || new Date(trackedRide.scheduledAt).toLocaleString('vi-VN')}</strong></span>
                      </span>
                    )}
                    {trackedStage === 'IN_PROGRESS' && (
                      <span className="metric-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <Zap className="w-3.5 h-3.5 text-amber-500" />
                        <span>Tốc độ: <strong>{trackedRide.currentSpeedKmh || 0} km/h</strong></span>
                      </span>
                    )}
                    <span className="metric-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Compass className="w-3.5 h-3.5 text-blue-500" />
                      <span>Hướng: <strong>{trackedRide.driverBearing || 0}°</strong></span>
                    </span>
                  </div>
                </div>

                {/* TÓM TẮT LỘ TRÌNH & GIÁ CƯỚC CHUYẾN ĐANG THEO DÕI */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '10px 12px', borderRadius: '10px', background: 'var(--bg-subtle)', border: '1px solid var(--border-color)', margin: '10px 0', fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <strong>{trackedRide.pickupName}</strong> &rarr; <strong>{trackedRide.dropoffName}</strong>
                  </div>
                  <div style={{ fontWeight: 800, color: '#00b14f', whiteSpace: 'nowrap' }}>
                    {trackedRide.vehicleName || 'Xe đã chọn'} • {(trackedRide.fare || 0).toLocaleString('vi-VN')} đ
                  </div>
                </div>

                {/* HANDOVER STATUS BANNER FOR CUSTOMER */}
                {trackedRide.handoverRequested && (
                  <div
                    style={{
                      background: themeMode === 'dark' ? 'rgba(245, 158, 11, 0.16)' : '#fffbeb',
                      border: '1px solid #fcd34d',
                      color: themeMode === 'dark' ? '#fcd34d' : '#92400e',
                      borderRadius: '10px',
                      padding: '8px 12px',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      marginBottom: '10px'
                    }}
                  >
                    🔄 Tài xế hiện tại xin nhượng lịch hẹn — hệ thống vẫn giữ chuyến của bạn và đang tìm tài xế thay thế!
                  </div>
                )}

                {/* PROGRESS BAR FOR SEARCHING */}
                {trackedStage === 'SEARCHING' && (
                  <div style={{ margin: '8px 0' }}>
                    <div style={{ height: '6px', background: '#e2e8f0', borderRadius: '99px', overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          width: '65%',
                          background: 'linear-gradient(90deg, #3b82f6, #00b14f)',
                          transition: 'width 0.4s ease'
                        }}
                      />
                    </div>
                    <div className="price-sub" style={{ marginTop: '6px' }}>
                      Đang kết nối tài xế quanh {(trackedRide.pickupName || '').split(',')[0]}...
                    </div>
                  </div>
                )}

                {/* DRIVER INFO & ACTIONS (ARRIVING / ARRIVED / IN_PROGRESS / COMPLETED) */}
                {(trackedStage === 'ARRIVING' || trackedStage === 'ARRIVED' || trackedStage === 'IN_PROGRESS' || trackedStage === 'COMPLETED') && (
                  <div className="driver-sheet-card">
                    <div className="driver-sheet-left">
                      <div className="driver-avatar-circle">
                        <User className="w-5 h-5 text-slate-700" />
                        <div className="driver-verified-check">
                          <CheckCircle2 className="w-3 h-3 text-white" />
                        </div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>{trackedRide.driver?.name || 'Trần Minh Tài'}</span>
                          <span style={{ fontSize: '0.76rem', color: '#f59e0b', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <img src={iconStar3D} alt="Rating" style={{ width: 14, height: 14, objectFit: 'contain' }} /> 4.98 (1.4k+)
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                          <span className="license-plate-vn">{trackedRide.driver?.plate || trackedRide.driver?.license_plate || '59-X3 888.99'}</span>
                          <span className="price-sub">{trackedRide.driver?.vehicle || 'Honda SH 150i ABS'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="driver-sheet-actions">
                      <button
                        type="button"
                        className="btn-icon-action"
                        onClick={() => alert(`Đang kết nối cuộc gọi thoại với tài xế ${trackedRide.driver?.name || 'Trần Minh Tài'}...`)}
                        title="Gọi điện cho tài xế"
                      >
                        <Phone className="w-4 h-4 text-emerald-600" />
                      </button>
                      <button
                        type="button"
                        className="btn-icon-action"
                        style={{ position: 'relative' }}
                        onClick={() =>
                          handleOpenRideChat({
                            rideId: trackedRide.ride_id,
                            partnerName: trackedRide.driver?.name || 'Tài xế RideEat',
                            partnerRole: 'DRIVER',
                            pickupName: trackedRide.pickupName,
                            dropoffName: trackedRide.dropoffName
                          })
                        }
                        title="Nhắn tin với tài xế"
                      >
                        <MessageSquare className="w-4 h-4 text-blue-600" />
                        {(unreadChatMap[trackedRide.ride_id] || 0) > 0 && (
                          <span className="unread-chat-badge">{unreadChatMap[trackedRide.ride_id]}</span>
                        )}
                      </button>
                      <button
                        type="button"
                        className="btn-icon-action"
                        onClick={() => {
                          navigator.clipboard?.writeText(window.location.href);
                          alert('Đã sao chép liên kết lộ trình di chuyển!');
                        }}
                        title="Chia sẻ lộ trình chuyến đi"
                      >
                        <Share2 className="w-4 h-4 text-slate-600" />
                      </button>
                    </div>
                  </div>
                )}

                {/* 5-STEP TIMELINE STEPPER */}
                <div className="stepper-timeline">
                  {[
                    { key: 'REQUESTED', label: '1. Quét tìm xe' },
                    { key: 'ARRIVING', label: '2. Xe đến đón' },
                    { key: 'ARRIVED', label: '3. Xe đã đến' },
                    { key: 'IN_PROGRESS', label: '4. Đang di chuyển' },
                    { key: 'COMPLETED', label: '5. Hoàn thành' }
                  ].map((step, idx) => {
                    const stagesOrder = ['SEARCHING', 'ARRIVING', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED'];
                    const currentStageIdx = stagesOrder.indexOf(trackedStage);
                    const isDone = currentStageIdx > idx;
                    const isActive = currentStageIdx === idx;
                    return (
                      <div key={step.key} className={`stepper-step ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`}>
                        <div className="step-circle">{isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}</div>
                        <span className="step-label">{step.label}</span>
                      </div>
                    );
                  })}
                </div>

                {/* TRACKING FOOTER ACTION */}
                <div style={{ marginTop: '14px' }}>
                  {trackedStage === 'IN_PROGRESS' ? (
                    <button
                      type="button"
                      className="uiv-btn-danger"
                      disabled
                      style={{ width: '100%', opacity: 0.55, cursor: 'not-allowed' }}
                      title="Không thể hủy khi chuyến xe đang di chuyển"
                    >
                      <X className="w-4 h-4" />
                      <span>Đang di chuyển — Không thể hủy</span>
                    </button>
                  ) : trackedStage !== 'COMPLETED' ? (
                    <button
                      type="button"
                      className="uiv-btn-danger"
                      style={{ width: '100%' }}
                      onClick={() => handleCancelCustomerRide(trackedRide.ride_id)}
                    >
                      <X className="w-4 h-4" />
                      <span>Hủy chuyến</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary ride-submit-btn"
                      onClick={() => {
                        setCustomerRides((prev) => prev.filter((r) => r.ride_id !== trackedRide.ride_id));
                        setFocusedCustomerRideId(null);
                        setRideBookingStep('LOCATION');
                      }}
                    >
                      Đặt chuyến mới
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        );
      })()}

      {/* MÀN HÌNH KHÁCH HÀNG: ĐẶT ĐỒ ĂN */}
      {/* MÀN HÌNH KHÁCH HÀNG: ĐẶT ĐỒ ĂN (CHỈ HIỆN THỰC ĐƠN) */}
      {activeTab === 'FOOD' && (
        <div>
          <div className="card">
            <div className="card-header">
              <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Store className="w-5 h-5 text-emerald-600" />
                <span>Đặt đồ ăn</span>
              </div>
              <button
                type="button"
                className={cart.length > 0 ? 'btn-primary' : 'btn-secondary'}
                onClick={() => setActiveTab('CART')}
                style={{ padding: '7px 14px', fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Giỏ hàng ({cart.reduce((s, i) => s + i.quantity, 0)})</span>
              </button>
            </div>

            {activeFoodOrder && activeFoodOrder.state !== 'DELIVERED' && activeFoodOrder.state !== 'CANCELLED' && (
              <div
                onClick={() => setActiveTab('CART')}
                style={{
                  marginBottom: '14px',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  background: themeMode === 'dark' ? 'rgba(0, 177, 79, 0.16)' : '#ecfdf5',
                  border: themeMode === 'dark' ? '1px solid rgba(52, 211, 153, 0.4)' : '1px solid #86efac',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                  cursor: 'pointer'
                }}
              >
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: themeMode === 'dark' ? '#6ee7b7' : '#166534' }}>
                  Đơn #{String(activeFoodOrder.order_id).slice(0, 8).toUpperCase()} • {FOOD_STATE_LABELS[activeFoodOrder.state] || activeFoodOrder.state}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {(!activeFoodOrder.backendStatus || activeFoodOrder.backendStatus === 'pending') && !activeFoodOrder.shipper && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCancelCustomerFoodOrder();
                      }}
                      style={{
                        padding: '4px 10px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        color: '#dc2626',
                        borderColor: '#fca5a5',
                        background: themeMode === 'dark' ? 'rgba(127, 29, 29, 0.3)' : '#fef2f2'
                      }}
                    >
                      ✕ Hủy đơn
                    </button>
                  )}
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#00b14f' }}>Theo dõi →</span>
                </div>
              </div>
            )}

            {/* Tìm kiếm quán ăn hoặc món ăn bên trong Service Đặt đồ ăn */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', position: 'relative' }}>
              <div style={{ flex: 1, position: 'relative' }}>
                <Search className="w-4 h-4" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  type="text"
                  className="input-control"
                  value={foodSearchQuery}
                  onChange={(e) => setFoodSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm tên quán, khu vực hoặc món ăn (VD: Cơm Tấm, Katinat, Phở, Salad...)"
                  style={{ width: '100%', paddingLeft: '36px', paddingRight: foodSearchQuery ? '34px' : '12px' }}
                />
                {foodSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setFoodSearchQuery('')}
                    title="Xóa từ khóa tìm kiếm"
                    style={{
                      position: 'absolute',
                      right: '8px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      color: '#64748b',
                      padding: '4px'
                    }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <span className="badge-soa" style={{ fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                {foodSearchLoading ? 'Đang tìm...' : `${restaurants.length} quán`}
              </span>
            </div>

            {/* Bộ lọc bán kính khoảng cách (Haversine km từ vị trí của bạn) */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '12px', flexWrap: 'wrap' }}>
              <span className="price-sub" style={{ fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <MapPin className="w-3.5 h-3.5 text-emerald-600" /> Bán kính:
              </span>
              {[
                { val: null, label: 'Tất cả' },
                { val: 2, label: '≤ 2 km' },
                { val: 5, label: '≤ 5 km' },
                { val: 10, label: '≤ 10 km' }
              ].map((opt) => (
                <button
                  key={String(opt.val)}
                  type="button"
                  className={`chip-toggle ${foodMaxDistanceKm === opt.val ? 'active' : ''}`}
                  onClick={() => setFoodMaxDistanceKm(opt.val)}
                  style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Uiverse Category Filter Chips */}
            <div className="uiv-category-scroll">
              {FOOD_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`uiv-category-chip ${foodCategoryFilter === cat.id ? 'active' : ''}`}
                  onClick={() => {
                    setFoodCategoryFilter(cat.id);
                    const filteredRests =
                      cat.id === 'ALL'
                        ? restaurants
                        : restaurants.filter(
                            (r) =>
                              r.categoryCode === cat.id ||
                              r.categoryCode === 'ALL' ||
                              (r.menu || []).some((d) => !d.categoryCode || d.categoryCode === cat.id)
                          );
                    if (filteredRests.length > 0 && !filteredRests.find((r) => r.id === selectedRestaurant?.id)) {
                      setSelectedRestaurant(filteredRests[0]);
                    }
                  }}
                >
                  {cat.icon3d && <img src={cat.icon3d} alt={cat.label} style={{ width: 18, height: 18, objectFit: 'contain' }} />}
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>

            {/* Restaurant Selector Chips */}
            <div className="toggle-row" style={{ marginTop: 0, marginBottom: '14px' }}>
              {restaurants.map((rest) => (
                <button
                  key={rest.id}
                  type="button"
                  className={`chip-toggle ${selectedRestaurant?.id === rest.id ? 'active' : ''}`}
                  onClick={() => setSelectedRestaurant(rest)}
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>{rest.name}</span>
                  <span style={{ color: '#059669', fontSize: '0.74rem', fontWeight: 700 }}>
                    • {rest.distanceKm ?? 1.5} km
                  </span>
                  <span style={{ color: '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {rest.rating}
                  </span>
                </button>
              ))}
            </div>

            {/* Uiverse Restaurant Banner */}
            {selectedRestaurant && (
              <div className="uiv-restaurant-banner">
                <div className="uiv-restaurant-banner-left">
                  <div className="uiv-restaurant-icon-circle">
                    <Store className="w-6 h-6" />
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.98rem', color: 'var(--text-primary)' }}>
                      {selectedRestaurant.name}
                    </div>
                    <div className="uiv-restaurant-meta">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#d97706', fontWeight: 700 }}>
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {selectedRestaurant.rating}
                      </span>
                      <span>•</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <Clock className="w-3.5 h-3.5 text-slate-400" /> ~{selectedRestaurant.prepTimeMinutes || 12} phút
                      </span>
                      <span>•</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <Navigation className="w-3.5 h-3.5 text-slate-400" /> {selectedRestaurant.distanceKm || 1.4} km
                      </span>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {!merchantOnline ? (
                    <span className="badge-soa" style={{ background: '#fee2e2', color: '#dc2626', borderColor: '#fca5a5' }}>
                      🔴 Tạm đóng cửa
                    </span>
                  ) : (
                    <span className="uiv-restaurant-badge">{selectedRestaurant.badge || 'Quán chất lượng ★'}</span>
                  )}
                </div>
              </div>
            )}

            {!merchantOnline && (
              <div className="info-box" style={{ background: '#fef2f2', borderColor: '#fca5a5', marginBottom: '14px' }}>
                <div style={{ fontWeight: 700, color: '#dc2626', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Power className="w-4 h-4 text-red-600" /> Quán tạm đóng cửa
                </div>
              </div>
            )}

            {/* Uiverse Dish Cards with Custom Semantic SVG Icons */}
            {restaurants.length === 0 && !foodSearchLoading && (
              <div className="info-box" style={{ textAlign: 'center', padding: '22px', marginBottom: '12px' }}>
                <div style={{ fontWeight: 700, marginBottom: '6px' }}>
                  Không tìm thấy quán ăn phù hợp{foodSearchQuery ? ` với "${foodSearchQuery}"` : ''}{foodMaxDistanceKm ? ` trong bán kính ≤ ${foodMaxDistanceKm} km` : ''}
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setFoodSearchQuery('');
                    setFoodMaxDistanceKm(null);
                  }}
                >
                  Hiển thị lại tất cả quán
                </button>
              </div>
            )}
            {selectedRestaurant && (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {(selectedRestaurant.menu || [])
                  .filter((dish) => {
                    const q = foodSearchQuery.trim().toLowerCase();
                    if (q) {
                      const matchesRest =
                        (selectedRestaurant.name || '').toLowerCase().includes(q) ||
                        (selectedRestaurant.category || '').toLowerCase().includes(q) ||
                        (selectedRestaurant.address || '').toLowerCase().includes(q);
                      const matchesDish =
                        (dish.name || '').toLowerCase().includes(q) ||
                        (dish.desc || '').toLowerCase().includes(q);
                      if (!matchesRest && !matchesDish) return false;
                    }
                    if (foodCategoryFilter === 'ALL') return true;
                    if (dish.categoryCode) return dish.categoryCode === foodCategoryFilter;
                    return selectedRestaurant.categoryCode === foodCategoryFilter;
                  })
                  .map((dish) => {
                  const { icon, bg, border } = renderDishIcon(dish.iconCode);
                  const itemInCart = cart.find((c) => c.id === dish.id);
                  const isDishAvailable = menuStockStatus[dish.id] !== false;

                  return (
                    <div
                      key={dish.id}
                      className="uiv-dish-card"
                      style={!isDishAvailable ? { opacity: 0.65, filter: 'grayscale(0.3)' } : {}}
                    >
                      <div className="uiv-dish-main">
                        <div className="uiv-dish-media-wrapper">
                          {dish.image ? (
                            <img
                              src={dish.image}
                              alt={dish.name}
                              className="uiv-dish-photo-img"
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                                const fb = e.currentTarget.parentElement?.querySelector('.fallback-icon-box');
                                if (fb) fb.style.display = 'flex';
                              }}
                            />
                          ) : null}
                          <div
                            className={`uiv-dish-icon-box ${dish.image ? 'fallback-icon-box' : ''}`}
                            style={{
                              background: bg,
                              borderColor: border,
                              display: dish.image ? 'none' : 'flex'
                            }}
                          >
                            {icon}
                          </div>
                        </div>
                        <div className="uiv-dish-info">
                          <div className="uiv-dish-title-row">
                            <span className="uiv-dish-title">{dish.name}</span>
                            {isDishAvailable ? (
                              renderDishBadge(dish.badge)
                            ) : (
                              <span
                                className="badge-soa"
                                style={{ background: '#fee2e2', color: '#b91c1c', borderColor: '#fca5a5', fontSize: '0.72rem' }}
                              >
                                Hôm nay tạm hết
                              </span>
                            )}
                          </div>
                          {dish.desc && <div className="uiv-dish-desc">{dish.desc}</div>}
                          <div className="uiv-dish-meta-row">
                            {dish.calories && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#ea580c', fontWeight: 600 }}>
                                <Flame className="w-3 h-3" /> {dish.calories} kcal
                              </span>
                            )}
                            {dish.prepTime && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <Clock className="w-3 h-3" /> {dish.prepTime} phút
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="uiv-dish-action">
                        <span className="uiv-dish-price">{dish.price.toLocaleString('vi-VN')} đ</span>
                        {isDishAvailable && merchantOnline ? (
                          <button
                            type="button"
                            className="uiv-dish-add-btn"
                            onClick={() => addToCart(dish)}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Thêm</span>
                            {itemInCart && <span className="uiv-count-pill">{itemInCart.quantity}</span>}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="uiv-dish-add-btn"
                            style={{
                              opacity: 0.6,
                              cursor: 'not-allowed',
                              background: '#f1f5f9',
                              borderColor: '#cbd5e1',
                              color: '#64748b'
                            }}
                            disabled
                            title={!merchantOnline ? 'Quán đang đóng cửa' : 'Món này đã hết hôm nay'}
                          >
                            <span>{!merchantOnline ? 'Đóng cửa' : 'Tạm hết'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MÀN HÌNH GIỎ HÀNG & ĐƠN HÀNG ĐỒ ĂN (TRANG RIÊNG) */}
      {activeTab === 'CART' && (
        <div style={{ maxWidth: '720px', margin: '0 auto' }}>
          <div className="card" id="customer-cart-section">
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ padding: '6px 10px', fontSize: '0.82rem' }}
                  onClick={() => setActiveTab('FOOD')}
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Thực đơn</span>
                </button>
                <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <img src={iconCart3D} alt="Cart" style={{ width: 22, height: 22, objectFit: 'contain' }} />
                  <span>Giỏ hàng</span>
                </div>
              </div>
              <span className="oop-tag">{cart.reduce((s, i) => s + i.quantity, 0)} món</span>
            </div>

            {cart.length === 0 ? (
              !activeFoodOrder && (
                <div className="price-sub" style={{ padding: '32px 16px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                  <img src={iconCart3D} alt="Cart" style={{ width: 48, height: 48, objectFit: 'contain', opacity: 0.7 }} />
                  <span style={{ fontWeight: 600, color: '#64748b' }}>Giỏ hàng trống</span>
                  <button type="button" className="btn-primary" onClick={() => setActiveTab('FOOD')}>
                    Chọn món ngay
                  </button>
                </div>
              )
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '14px' }}>
                  {cart.map((item) => {
                    const { icon, bg, border } = renderDishIcon(item.iconCode);
                    return (
                      <div key={item.id} className="uiv-dish-card" style={{ padding: '10px 12px', marginBottom: '4px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
                          <div className="cart-item-thumb-box">
                            {item.image ? (
                              <img
                                src={item.image}
                                alt={item.name}
                                className="cart-item-photo"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                  const fb = e.currentTarget.nextElementSibling;
                                  if (fb) fb.style.display = 'flex';
                                }}
                              />
                            ) : null}
                            <div
                              style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '10px',
                                background: bg,
                                borderColor: border,
                                borderWidth: '1px',
                                borderStyle: 'solid',
                                display: item.image ? 'none' : 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}
                            >
                              {icon}
                            </div>
                          </div>
                          <div style={{ minWidth: 0, overflow: 'hidden' }}>
                            <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {item.name}
                            </div>
                            <div className="price-sub">
                              {item.price.toLocaleString('vi-VN')}đ
                            </div>
                          </div>
                        </div>

                        <div className="uiv-stepper">
                          <button
                            type="button"
                            className="uiv-stepper-btn"
                            onClick={() => updateCartQty(item.id, -1)}
                            title="Giảm 1"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="uiv-stepper-count">{item.quantity}</span>
                          <button
                            type="button"
                            className="uiv-stepper-btn"
                            onClick={() => updateCartQty(item.id, 1)}
                            title="Tăng 1"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-color)', background: 'var(--bg-subtle)' }}>
                  <select
                    className="form-select"
                    style={{ flex: 1, minWidth: '170px', padding: '6px 10px', fontSize: '0.82rem' }}
                    value={selectedVoucherCode}
                    onChange={(e) => setSelectedVoucherCode(e.target.value)}
                  >
                    <option value="">Không dùng mã</option>
                    {vouchers.map((v) => (
                      <option key={v.code} value={v.code}>{v.code} — {v.title}</option>
                    ))}
                  </select>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className={`chip-toggle ${paymentMethod === 'WALLET' ? 'active' : ''}`}
                      onClick={() => setPaymentMethod('WALLET')}
                      style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                    >
                      Ví ({walletBalance.toLocaleString('vi-VN')}đ)
                    </button>
                    <button
                      type="button"
                      className={`chip-toggle ${paymentMethod === 'CASH' ? 'active' : ''}`}
                      onClick={() => setPaymentMethod('CASH')}
                      style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                    >
                      Tiền mặt
                    </button>
                  </div>
                </div>

                <div className="info-box" style={{ marginBottom: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span className="price-sub">Tạm tính</span>
                    <span>{cartSubtotal.toLocaleString('vi-VN')} đ</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span className="price-sub">Phí giao hàng</span>
                    <span>{deliveryFee.toLocaleString('vi-VN')} đ</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', color: '#00b14f' }}>
                    <span>Khuyến mãi</span>
                    <span>-{foodDiscountResult.discountAmount.toLocaleString('vi-VN')} đ</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, paddingTop: '6px', borderTop: '1px solid var(--border-color)' }}>
                    <span>Tổng cộng</span>
                    <span style={{ color: '#00b14f' }}>{foodFinalTotal.toLocaleString('vi-VN')} đ</span>
                  </div>
                </div>

                {paymentMethod === 'WALLET' && walletBalance < foodFinalTotal && (
                  <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '10px', padding: '8px 12px', margin: '8px 0', color: '#b91c1c', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" />
                    <span>Số dư ví không đủ ({Math.max(0, walletBalance).toLocaleString('vi-VN')} đ / {foodFinalTotal.toLocaleString('vi-VN')} đ).</span>
                  </div>
                )}

                <button
                  type="button"
                  className="btn-primary ride-submit-btn"
                  onClick={handlePlaceFoodOrder}
                >
                  Đặt món • {foodFinalTotal.toLocaleString('vi-VN')} đ
                </button>
              </>
            )}

            {activeFoodOrder && (
              <div className="info-box" style={{ marginTop: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div>
                    <strong>Đơn #{String(activeFoodOrder.order_id).slice(0, 8).toUpperCase()}</strong>
                    {(activeFoodOrder.restaurantName || activeFoodOrder.restaurant_name || activeFoodOrder.restaurant_id) && (
                      <div className="price-sub" style={{ fontWeight: 600 }}>
                        🏪 {activeFoodOrder.restaurantName || activeFoodOrder.restaurant_name || 'Nhà hàng RideEat'}
                        {activeFoodOrder.restaurant_id ? ` • ID: ${activeFoodOrder.restaurant_id}` : ''}
                      </div>
                    )}
                      <div className="price-sub">
                      {activeFoodOrder.shipper?.name
                        ? `Tài xế: ${activeFoodOrder.shipper.name}${activeFoodOrder.shipper.plate ? ` (${activeFoodOrder.shipper.plate})` : ''}`
                        : 'Đang chờ quán & điều phối tài xế...'}
                    </div>
                  </div>
                  <span className="oop-tag">
                    {activeFoodOrder.state === 'CANCELLED' ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#dc2626' }}>
                        <X className="w-3.5 h-3.5" /> Đã hủy{activeFoodOrder.cancelReason ? ` (${activeFoodOrder.cancelReason})` : ''}
                      </span>
                    ) : activeFoodOrder.state === 'DELIVERED' ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#00b14f' }}>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Đã giao
                      </span>
                    ) : activeFoodOrder.state === 'DELIVERING' ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#0284c7' }}>
                        <Bike className="w-3.5 h-3.5" /> Đang giao
                      </span>
                    ) : activeFoodOrder.state === 'READY' ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#d97706' }}>
                        <Radar className="w-3.5 h-3.5 animate-spin" /> Tìm tài xế
                      </span>
                    ) : activeFoodOrder.state === 'PREPARING' ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#ea580c' }}>
                        <ChefHat className="w-3.5 h-3.5" /> Đang nấu
                      </span>
                    ) : (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#f59e0b' }}>
                        <Clock className="w-3.5 h-3.5" /> Đã gửi quán
                      </span>
                    )}
                  </span>
                </div>
                <div className="state-stepper">
                  {FOOD_STATES.map((st, idx) => {
                    const currentIdx = FOOD_STATES.indexOf(activeFoodOrder.state);
                    const cls = idx < currentIdx ? 'done' : idx === currentIdx ? 'current' : '';
                    return (
                      <div key={st} className={`step-pill ${cls}`}>
                        {FOOD_STATE_LABELS[st] || st}
                      </div>
                    );
                  })}
                </div>
                {activeFoodOrder.state !== 'CANCELLED' && activeFoodOrder.state !== 'DELIVERED' && (
                  <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {(!activeFoodOrder.backendStatus || activeFoodOrder.backendStatus === 'pending') && !activeFoodOrder.shipper ? (
                      <>
                        <span className="price-sub" style={{ fontSize: '0.78rem' }}>
                          Quán & Tài xế chưa nhận đơn — bạn có thể hủy miễn phí lúc này.
                        </span>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={handleCancelCustomerFoodOrder}
                          style={{
                            color: '#dc2626',
                            borderColor: '#fca5a5',
                            background: themeMode === 'dark' ? 'rgba(127, 29, 29, 0.25)' : '#fef2f2',
                            fontWeight: 700,
                            padding: '7px 14px'
                          }}
                        >
                          ✕ Hủy đơn hàng
                        </button>
                      </>
                    ) : (
                      <span className="price-sub" style={{ fontSize: '0.78rem', color: '#d97706' }}>
                        🔒 {activeFoodOrder.shipper ? 'Tài xế đã nhận đơn' : 'Quán ăn đã xác nhận đơn'} — không thể hủy đơn lúc này.
                      </span>
                    )}
                  </div>
                )}

                <div style={{ marginTop: '12px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      if (activeFoodOrder.state === 'DELIVERED' || activeFoodOrder.state === 'CANCELLED') {
                        setActiveFoodOrder(null);
                      }
                      setActiveTab('FOOD');
                    }}
                    style={{ flex: 1, minWidth: '150px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <Utensils className="w-4 h-4" />
                    <span>{activeFoodOrder.state === 'DELIVERED' || activeFoodOrder.state === 'CANCELLED' ? 'Đặt đơn mới ngay' : 'Đặt thêm món khác'}</span>
                  </button>
                  {(activeFoodOrder.state === 'DELIVERED' || activeFoodOrder.state === 'CANCELLED') && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setActiveFoodOrder(null)}
                    >
                      Đóng
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* FLOATING CART SUMMARY BAR (OPEN DEDICATED CART PAGE) */}
      {activeTab === 'FOOD' && cart.length > 0 && (
        <div
          className="food-cart-floating-bar"
          onClick={() => setActiveTab('CART')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="mobile-cart-badge">
              <img src={iconCart3D} alt="Cart" style={{ width: 18, height: 18, objectFit: 'contain' }} />
              <span className="mobile-cart-count">{cart.reduce((s, i) => s + i.quantity, 0)}</span>
            </div>
            <div>
              <div style={{ fontWeight: 800, color: '#ffffff', fontSize: '0.94rem' }}>
                {foodFinalTotal.toLocaleString('vi-VN')} đ
              </div>
              <div style={{ fontSize: '0.72rem', color: '#a7f3d0' }}>
                {cart.reduce((s, i) => s + i.quantity, 0)} món • Xem giỏ hàng
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#ffffff', fontWeight: 700, fontSize: '0.86rem' }}>
            <span>Thanh toán</span>
            <ArrowUpRight className="w-4 h-4 text-emerald-400" />
          </div>
        </div>
      )}

      {/* MÀN HÌNH TÀI XẾ: GRABDRIVER OPERATING PORTAL */}
      {activeTab === 'PARTNER' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* 1. MASTER STATUS & DISPATCH CONTROLS */}
          <div className="card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div
                  style={{
                    width: '54px',
                    height: '54px',
                    borderRadius: '16px',
                    background: themeMode === 'dark' ? (driverOnline ? 'rgba(0, 177, 79, 0.18)' : '#1e293b') : (driverOnline ? '#ecfdf5' : '#f1f5f9'),
                    border: `2px solid ${driverOnline ? '#10b981' : (themeMode === 'dark' ? '#334155' : '#cbd5e1')}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <Bike className={`w-7 h-7 ${driverOnline ? 'text-emerald-500 animate-pulse' : 'text-slate-400'}`} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h2 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                      {currentUser.name}
                    </h2>
                    <span className="badge-soa" style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }}>
                      GrabDriver Pro ★
                    </span>
                    <span
                      className="badge-soa"
                      style={
                        (currentUser.vehicleCategory || normalizeDriverVehicleCat(currentUser.vehicleType)) === 'CAR'
                          ? { background: '#eef2ff', color: '#4338ca', borderColor: '#c7d2fe' }
                          : { background: '#ecfdf5', color: '#047857', borderColor: '#a7f3d0' }
                      }
                    >
                      {(currentUser.vehicleCategory || normalizeDriverVehicleCat(currentUser.vehicleType)) === 'CAR'
                        ? '🚗 Ô tô • Chỉ đón khách Ô tô (Không giao đồ ăn)'
                        : '🛵 Xe máy • Chở khách Xe máy & Giao đồ ăn'}
                    </span>
                  </div>
                  <div className="price-sub" style={{ marginTop: '2px' }}>
                    {currentUser.vehicle || 'Honda SH 150i ABS (59-A1 123.45)'} • CCCD: {currentUser.cccd || '079201009876'}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => !uploadingDriverLicense && driverLicenseFileInputRef.current?.click()}
                      style={{ fontSize: '0.72rem', padding: '3px 9px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                    >
                      <Upload className="w-3.5 h-3.5 text-emerald-600" />
                      <span>
                        {uploadingDriverLicense
                          ? 'Đang tải ảnh GPLX...'
                          : (currentUser.licenseImageUrl || driverLicenseImageUrl)
                            ? 'Đổi ảnh GPLX (Cloudinary)'
                            : 'Tải ảnh GPLX lên Cloud'}
                      </span>
                    </button>
                    {(currentUser.licenseImageUrl || driverLicenseImageUrl) && (
                      <a
                        href={currentUser.licenseImageUrl || driverLicenseImageUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.72rem', color: '#059669', fontWeight: 600, textDecoration: 'none' }}
                      >
                        <img
                          src={currentUser.licenseImageUrl || driverLicenseImageUrl}
                          alt="Ảnh GPLX"
                          style={{ width: 32, height: 22, borderRadius: 4, objectFit: 'cover', border: '1px solid #10b981' }}
                        />
                        <span>Xem GPLX ✓</span>
                      </a>
                    )}
                    <input
                      ref={driverLicenseFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadDriverLicense}
                      style={{ display: 'none' }}
                    />
                  </div>
                </div>
              </div>

              {/* ONLINE / OFFLINE TOGGLE & SOUND */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setDriverSoundEnabled(!driverSoundEnabled)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  title="Bật/Tắt âm thanh chuông báo"
                >
                  <Volume2 className={`w-4 h-4 ${driverSoundEnabled ? 'text-emerald-600' : 'text-slate-400'}`} />
                  <span>Chuông: {driverSoundEnabled ? 'Bật' : 'Tắt'}</span>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem', color: driverOnline ? '#00b14f' : '#ef4444' }}>
                      {driverOnline ? 'ĐANG TRỰC TUYẾN' : 'ĐANG TẠM NGHỈ'}
                    </div>
                    <div className="price-sub" style={{ fontSize: '0.72rem' }}>
                      {driverOnline ? 'Sẵn sàng nhận cuốc trong 3km' : 'Tạm dừng nhận chuyến'}
                    </div>
                  </div>
                  <MotionSwitch
                    isOn={driverOnline}
                    onToggle={() => {
                      const next = !driverOnline;
                      setDriverOnline(next);
                      if (next && driverSoundEnabled) {
                        playSoundChime('DRIVER');
                      }
                    }}
                    activeColor="#00b14f"
                    inactiveColor="#94a3b8"
                    leftIcon={<Power className="w-4 h-4 text-slate-500" />}
                    rightIcon={<Zap className="w-4 h-4 text-emerald-600" />}
                    title="Gạt công tắc để Bật / Tắt trạng thái nhận cuốc"
                  />
                </div>
              </div>
            </div>

            {/* Driver GPS bar & status */}
          </div>

          {/* 2. DRIVER EARNINGS HUD */}
          <div className="grid-4" style={{ gap: '12px' }}>
            <div
              className="card"
              style={{
                padding: '16px',
                background: themeMode === 'dark' ? 'rgba(0, 177, 79, 0.14)' : 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
                borderColor: themeMode === 'dark' ? 'rgba(16, 185, 129, 0.35)' : '#bbf7d0'
              }}
            >
              <div style={{ fontSize: '0.8rem', color: themeMode === 'dark' ? '#6ee7b7' : '#166534', fontWeight: 600 }}>Thu nhập hôm nay</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: themeMode === 'dark' ? '#34d399' : '#15803d', margin: '4px 0' }}>
                {driverTodayIncome.toLocaleString('vi-VN')} đ
              </div>
              <div style={{ fontSize: '0.75rem', color: themeMode === 'dark' ? '#a7f3d0' : '#166534' }}>
                Tổng tích lũy: {driverStats.allTimeIncome.toLocaleString('vi-VN')} đ (Ride + Food)
              </div>
            </div>

            <div className="card" style={{ padding: '16px' }}>
              <div className="price-sub">Số cuốc hoàn thành hôm nay</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', margin: '4px 0' }}>
                {driverCompletedRidesCount} chuyến
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                Tổng đã hoàn thành: {driverStats.allTimeCompleted} chuyến
              </div>
            </div>

            <div className="card" style={{ padding: '16px' }}>
              <div className="price-sub">Điểm uy tín của bạn</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#d97706', margin: '4px 0', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Star className="w-5 h-5 fill-amber-400 text-amber-400" /> {(driverStats.ratingAvg ?? 5.0).toFixed(1)} ★
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                {driverStats.ratingCount > 0 ? `Từ ${driverStats.ratingCount} lượt đánh giá thực tế` : 'Chưa có lượt đánh giá mới'}
              </div>
            </div>

            <div className="card" style={{ padding: '16px' }}>
              <div className="price-sub">Tỷ lệ hoàn thành</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#2563eb', margin: '4px 0' }}>
                {driverStats.completionRate}%
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Đồng bộ trực tiếp từ DB</div>
            </div>
          </div>

          {/* DRIVER LIVE NAVIGATION MAP (GRABDRIVER HUD) */}
          <div className="card" style={{ padding: '18px' }}>
            <div className="card-header" style={{ marginBottom: '12px' }}>
              <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Compass className="w-5 h-5 text-emerald-600 animate-spin" style={{ animationDuration: '6s' }} />
                <span>Bản đồ GPS</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span
                  className="badge-soa"
                  style={{
                    background:
                      !driverOnline
                        ? '#f1f5f9'
                        : driverGpsStatus === 'ACTIVE'
                        ? '#ecfdf5'
                        : driverGpsStatus === 'LOCATING'
                        ? '#eff6ff'
                        : '#fef3c7',
                    color:
                      !driverOnline
                        ? '#64748b'
                        : driverGpsStatus === 'ACTIVE'
                        ? '#047857'
                        : driverGpsStatus === 'LOCATING'
                        ? '#1d4ed8'
                        : '#b45309',
                    borderColor:
                      !driverOnline
                        ? '#cbd5e1'
                        : driverGpsStatus === 'ACTIVE'
                        ? '#a7f3d0'
                        : driverGpsStatus === 'LOCATING'
                        ? '#bfdbfe'
                        : '#fde68a'
                  }}
                  title={driverGpsError || (driverGpsCoord ? `${driverGpsCoord.lat}, ${driverGpsCoord.lng}` : '')}
                >
                  {!driverOnline
                    ? '🔴 GPS: Tạm dừng'
                    : driverGpsStatus === 'ACTIVE' && driverGpsCoord
                    ? `🟢 GPS thực (±${driverGpsAccuracy || 15}m): ${driverGpsCoord.lat.toFixed(4)}, ${driverGpsCoord.lng.toFixed(4)}`
                    : driverGpsStatus === 'LOCATING'
                    ? '⏳ Đang xin quyền GPS...'
                    : '⚠️ GPS mặc định Q.1 (Chưa cấp quyền)'}
                </span>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={requestDriverRealGps}
                  style={{ fontSize: '0.74rem', padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  title="Tự động xin lại quyền và cập nhật tọa độ GPS hiện tại của tài xế"
                >
                  <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Định vị lại GPS</span>
                </button>
                <span className="oop-tag" style={{ color: '#2563eb' }}>
                  🧭 {driverBearing}° | ⚡ {currentSpeedKmh || 0} km/h
                </span>
              </div>
            </div>

            {/* Map Canvas */}
            <div
              style={{
                height: '360px',
                width: '100%',
                borderRadius: '14px',
                overflow: 'hidden',
                border: '1px solid var(--border-color)',
                position: 'relative'
              }}
            >
              <div ref={driverMapContainerRef} style={{ height: '100%', width: '100%' }} />
            </div>

            <div
              style={{
                marginTop: '10px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
                fontSize: '0.8rem',
                color: 'var(--text-secondary)'
              }}
            >
              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                {currentUser.vehicle || 'Honda SH 150i (59-X3 888.99)'}
              </div>
              <div className="map-gps-legend" style={{ padding: '4px 10px' }}>
                <span className="map-gps-legend-item">
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#00b14f' }} />
                  <span>Tài xế (Bạn)</span>
                </span>
                <span className="map-gps-legend-item">
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#2563eb' }} />
                  <span>Khách hàng</span>
                </span>
              </div>
            </div>
          </div>

          {/* 3. INCOMING RIDE OFFER CARD (NO AUTO-CANCEL) */}
          {incomingRideOffer && (
            <div
              className="card"
              style={{
                border: '2px solid #3b82f6',
                background: themeMode === 'dark' ? 'linear-gradient(135deg, rgba(30, 58, 138, 0.42) 0%, rgba(15, 23, 42, 0.92) 100%)' : 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
                boxShadow: '0 8px 24px rgba(59, 130, 246, 0.25)',
                padding: '20px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <Bell className="w-5 h-5 text-blue-500 animate-bounce" />
                  <span style={{ fontWeight: 800, fontSize: '1.05rem', color: themeMode === 'dark' ? '#93c5fd' : '#1e3a8a' }}>
                    {incomingRideOffer.handoverRequested
                      ? '🔄 CHUYẾN ĐẶT LỊCH CẦN TÀI XẾ NHẬN THAY!'
                      : incomingRideOffer.scheduledAt
                      ? '📅 CUỐC ĐẶT LỊCH HẸN ĐÓN MỚI!'
                      : '🚨 CUỐC XE MỚI ĐẾN TỔNG ĐÀI!'}
                  </span>
                </div>
                <div
                  style={{
                    background: incomingRideOffer.handoverRequested
                      ? '#d97706'
                      : incomingRideOffer.scheduledAt
                      ? '#059669'
                      : '#1d4ed8',
                    color: '#ffffff',
                    fontWeight: 700,
                    padding: '4px 12px',
                    borderRadius: '99px',
                    fontSize: '0.82rem'
                  }}
                >
                  {incomingRideOffer.handoverRequested
                    ? 'Đang chờ nhận thay'
                    : incomingRideOffer.scheduledAt
                    ? `Hẹn: ${incomingRideOffer.scheduledLabel || new Date(incomingRideOffer.scheduledAt).toLocaleString('vi-VN')}`
                    : 'Đang chờ nhận'}
                </div>
              </div>
              {incomingRideOffer.scheduledAt && (
                <div
                  style={{
                    background: themeMode === 'dark' ? 'rgba(5, 150, 105, 0.18)' : '#ecfdf5',
                    border: '1px solid #6ee7b7',
                    color: themeMode === 'dark' ? '#a7f3d0' : '#065f46',
                    borderRadius: '10px',
                    padding: '8px 12px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    marginBottom: '12px'
                  }}
                >
                  📅 Nhận trước ngay bây giờ • Đến giờ hẹn (<strong>{incomingRideOffer.scheduledLabel || new Date(incomingRideOffer.scheduledAt).toLocaleString('vi-VN')}</strong>) mới bấm &quot;Đã tới điểm đón&quot; &amp; &quot;Đón khách&quot;.
                  {incomingRideOffer.handoverRequested && (
                    <div style={{ marginTop: '4px', color: themeMode === 'dark' ? '#fde68a' : '#b45309' }}>
                      🔄 Tài xế cũ xin hủy lịch ({incomingRideOffer.handoverReason || 'Bận việc đột xuất'}) — bấm Chấp nhận để nhận thay ngay!
                    </div>
                  )}
                </div>
              )}

              <div className="grid-2" style={{ gap: '14px', marginBottom: '16px' }}>
                <div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: themeMode === 'dark' ? '#93c5fd' : '#1e40af' }}>Lộ trình di chuyển</div>
                  <div style={{ fontWeight: 700, fontSize: '0.98rem', color: 'var(--text-primary)', marginTop: '2px' }}>
                    📍 {incomingRideOffer.pickupName}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.98rem', color: 'var(--text-primary)', marginTop: '2px' }}>
                    🏁 {incomingRideOffer.dropoffName}
                  </div>
                  <div className="price-sub" style={{ marginTop: '4px', color: themeMode === 'dark' ? '#cbd5e1' : '#475569' }}>
                    Khoảng cách: ~{incomingRideOffer.distanceKm} km • Khách hàng: {incomingRideOffer.customerName} ({incomingRideOffer.customerPhone})
                  </div>
                </div>

                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: themeMode === 'dark' ? '#93c5fd' : '#1e40af' }}>Thu nhập tài xế thực nhận (80%)</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#00b14f' }}>
                    {incomingRideOffer.fare.toLocaleString('vi-VN')} đ
                  </div>
                  <div className="price-sub" style={{ color: themeMode === 'dark' ? '#cbd5e1' : '#475569' }}>
                    Giá khách trả: {incomingRideOffer.customerFare?.toLocaleString('vi-VN')} đ (Thanh toán: Ví RideEatPay)
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleAcceptRideOffer}
                  style={{
                    flex: 2,
                    padding: '12px',
                    fontSize: '1rem',
                    fontWeight: 800,
                    background: '#00b14f',
                    borderColor: '#00b14f'
                  }}
                >
                  <Check className="w-5 h-5" /> CHẤP NHẬN CUỐC
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleDeclineRideOffer}
                  style={{ flex: 1, padding: '12px', fontWeight: 600, color: '#dc2626' }}
                >
                  Bỏ qua cuốc
                </button>
              </div>
            </div>
          )}

          {/* 3B. INCOMING GRABFOOD DELIVERY OFFER CARD (3-ROLE FOOD WORKFLOW) */}
          {incomingFoodOffer && (
            <div
              className="card"
              style={{
                border: '2px solid #f59e0b',
                background: themeMode === 'dark' ? 'linear-gradient(135deg, rgba(146, 64, 14, 0.35) 0%, rgba(15, 23, 42, 0.92) 100%)' : 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
                boxShadow: '0 8px 24px rgba(245, 158, 11, 0.25)',
                padding: '20px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ShoppingBag className="w-5 h-5 text-amber-500 animate-bounce" />
                  <span style={{ fontWeight: 800, fontSize: '1.05rem', color: themeMode === 'dark' ? '#fcd34d' : '#92400e' }}>
                    🛵 ĐƠN GIAO ĐỒ ĂN GRABFOOD MỚI! (#{incomingFoodOffer.orderId})
                  </span>
                </div>
                <span className="badge-soa" style={{ background: '#f59e0b', color: '#ffffff', borderColor: '#f59e0b' }}>
                  Mã lấy món: {deriveNumericPickupPin(incomingFoodOffer.orderId)}
                </span>
              </div>

              <div className="grid-2" style={{ gap: '14px', marginBottom: '16px' }}>
                <div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: themeMode === 'dark' ? '#fcd34d' : '#92400e' }}>Điểm lấy món & Giao hàng</div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)', marginTop: '2px' }}>
                    🏪 {incomingFoodOffer.restaurantName} ({incomingFoodOffer.restaurantAddress})
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)', marginTop: '4px' }}>
                    📍 Giao tới: {incomingFoodOffer.deliveryAddress}
                  </div>
                  <div className="price-sub" style={{ marginTop: '4px' }}>
                    Khách hàng: {incomingFoodOffer.customerName} ({incomingFoodOffer.customerPhone}) • {(incomingFoodOffer.items || []).length} món
                  </div>
                </div>

                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: themeMode === 'dark' ? '#fcd34d' : '#92400e' }}>Thù lao giao món</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#00b14f' }}>
                    +{(incomingFoodOffer.deliveryFee || 15000).toLocaleString('vi-VN')} đ
                  </div>
                  <div className="price-sub">
                    Tổng đơn khách: {(incomingFoodOffer.total || 0).toLocaleString('vi-VN')} đ
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleAcceptFoodOffer}
                  style={{
                    flex: 2,
                    padding: '12px',
                    fontSize: '1rem',
                    fontWeight: 800,
                    background: '#d97706',
                    borderColor: '#d97706'
                  }}
                >
                  <Check className="w-5 h-5" /> NHẬN ĐƠN GIAO MÓN
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleDeclineFoodOffer}
                  style={{ flex: 1, padding: '12px', fontWeight: 600, color: '#dc2626' }}
                >
                  Bỏ qua
                </button>
              </div>
            </div>
          )}

          {/* 3C. ACTIVE GRABFOOD DELIVERY LIFECYCLE */}
          {activeFoodDelivery && (
            <div className="card" style={{ padding: '20px', border: '2px solid #f59e0b' }}>
              <div className="card-header" style={{ marginBottom: '14px' }}>
                <div>
                  <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <UtensilsCrossed className="w-5 h-5 text-amber-600" />
                    <span>Đơn GrabFood đang thực hiện: #{activeFoodDelivery.orderId}</span>
                  </div>
                  <div className="price-sub" style={{ marginTop: '2px' }}>
                    Khách nhận: <strong>{activeFoodDelivery.customerName}</strong> ({activeFoodDelivery.customerPhone})
                  </div>
                </div>
                <span
                  className="badge-soa"
                  style={{
                    background:
                      activeFoodDelivery.state === 'CANCELLED'
                        ? '#fef2f2'
                        : activeFoodDelivery.state === 'DELIVERED'
                        ? '#dcfce7'
                        : activeFoodDelivery.state === 'READY'
                        ? '#eff6ff'
                        : '#fef3c7',
                    color:
                      activeFoodDelivery.state === 'CANCELLED'
                        ? '#dc2626'
                        : activeFoodDelivery.state === 'DELIVERED'
                        ? '#15803d'
                        : activeFoodDelivery.state === 'READY'
                        ? '#1d4ed8'
                        : '#b45309'
                  }}
                >
                  {activeFoodDelivery.state === 'CANCELLED'
                    ? '✕ Đơn đã bị hủy'
                    : activeFoodDelivery.state === 'DELIVERED'
                    ? '✓ Đã giao xong'
                    : activeFoodDelivery.pickedUp
                    ? '🛵 Đang giao tới khách'
                    : activeFoodDelivery.state === 'READY'
                    ? '✅ Quán đã làm món xong • Chờ lấy món'
                    : '⏳ Quán đã nhận đơn • Chờ quán làm món xong'}
                </span>
              </div>

              <div className="grid-2" style={{ gap: '14px', marginBottom: '16px' }}>
                <div className="info-box">
                  <div style={{ fontWeight: 600, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>QUÁN LẤY MÓN</div>
                  <div style={{ fontWeight: 700, marginTop: '2px' }}>
                    🏪 {activeFoodDelivery.restaurantName}
                    {activeFoodDelivery.restaurantId && (
                      <span className="price-sub" style={{ marginLeft: '6px', fontWeight: 500 }}>
                        ({activeFoodDelivery.restaurantId})
                      </span>
                    )}
                  </div>
                  <div className="price-sub">{activeFoodDelivery.restaurantAddress}</div>
                  <div style={{ fontWeight: 600, fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '10px' }}>ĐỊA CHỈ GIAO KHÁCH</div>
                  <div style={{ fontWeight: 700, marginTop: '2px' }}>📍 {activeFoodDelivery.deliveryAddress}</div>
                </div>

                <div
                  className="info-box"
                  style={{
                    background: themeMode === 'dark' ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb',
                    borderColor: themeMode === 'dark' ? 'rgba(251, 191, 36, 0.35)' : '#fde68a'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <div>
                      <div className="price-sub">Thù lao giao hàng (90%)</div>
                      <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#00b14f' }}>
                        +{Math.round((activeFoodDelivery.deliveryFee || 15000) * 0.9).toLocaleString('vi-VN')} đ
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="price-sub">Mã lấy món tại quán</div>
                      <div className="mono" style={{ fontSize: '1.2rem', fontWeight: 800, color: themeMode === 'dark' ? '#fbbf24' : '#b45309' }}>
                        #{activeFoodDelivery.pickupPin && /^\d{4}$/.test(String(activeFoodDelivery.pickupPin)) ? activeFoodDelivery.pickupPin : deriveNumericPickupPin(activeFoodDelivery.orderId)}
                      </div>
                    </div>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: themeMode === 'dark' ? '#fde68a' : '#78350f' }}>
                    {(activeFoodDelivery.items || []).map((it, idx) => (
                      <div key={idx}>• {it.qty}x {it.name}</div>
                    ))}
                  </div>
                </div>
              </div>

              {activeFoodDelivery.state === 'CANCELLED' ? (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: '#fef2f2', borderRadius: '10px', color: '#dc2626', fontWeight: 700 }}>
                  <span>✕ Đơn hàng đã bị hủy.</span>
                  <button type="button" className="btn-secondary" onClick={() => setActiveFoodDelivery(null)}>Đóng</button>
                </div>
              ) : activeFoodDelivery.state !== 'DELIVERED' ? (
                !activeFoodDelivery.pickedUp ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={activeFoodDelivery.state === 'WAITING_KITCHEN'}
                      style={{
                        width: '100%',
                        padding: '12px',
                        background: activeFoodDelivery.state === 'WAITING_KITCHEN' ? '#94a3b8' : '#f59e0b',
                        borderColor: activeFoodDelivery.state === 'WAITING_KITCHEN' ? '#94a3b8' : '#f59e0b',
                        cursor: activeFoodDelivery.state === 'WAITING_KITCHEN' ? 'not-allowed' : 'pointer'
                      }}
                      onClick={handlePickupFoodDelivery}
                    >
                      {activeFoodDelivery.state === 'WAITING_KITCHEN'
                        ? '⏳ Quán đã nhận đơn • Chờ quán làm món xong...'
                        : `Đã lấy món (#${activeFoodDelivery.pickupPin && /^\d{4}$/.test(String(activeFoodDelivery.pickupPin)) ? activeFoodDelivery.pickupPin : deriveNumericPickupPin(activeFoodDelivery.orderId)}) • Bắt đầu giao`}
                    </button>
                    <button
                      type="button"
                      className="uiv-btn-danger"
                      style={{ width: '100%' }}
                      onClick={handleDriverRejectFoodDelivery}
                    >
                      <X className="w-4 h-4" />
                      <span>Từ chối giao (Chuyển tài xế khác)</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ width: '100%', padding: '12px', background: '#00b14f', borderColor: '#00b14f' }}
                    onClick={handleCompleteFoodDelivery}
                  >
                    Giao xong (+{Math.round((activeFoodDelivery.deliveryFee || 15000) * 0.9).toLocaleString('vi-VN')}đ)
                  </button>
                )
              ) : (
                <div style={{ textAlign: 'center', padding: '10px', color: '#00b14f', fontWeight: 700 }}>
                  ✓ Giao món thành công! Thù lao đã cộng vào ví tài xế.
                </div>
              )}
            </div>
          )}

          {/* 4. ACTIVE TRIP LIFECYCLE (ARRIVING -> ARRIVED -> IN_PROGRESS -> COMPLETED) */}
          {activeRide && (
            <div className="card" style={{ padding: '20px', border: '1px solid #10b981' }}>
              <div className="card-header" style={{ marginBottom: '14px' }}>
                <div>
                  <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Bike className="w-5 h-5 text-emerald-600" />
                    <span>Cuốc xe đang thực hiện: #{activeRide.ride_id}</span>
                  </div>
                  <div className="price-sub" style={{ marginTop: '2px' }}>
                    Khách hàng: <strong>{activeRide.customerName || 'Nguyễn Văn A'}</strong> ({activeRide.customerPhone || '0901***888'})
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{
                      position: 'relative',
                      padding: '6px 12px',
                      fontSize: '0.8rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                    onClick={() =>
                      handleOpenRideChat({
                        rideId: activeRide.ride_id,
                        partnerName: activeRide.customerName || 'Khách hàng RideEat',
                        partnerRole: 'CUSTOMER',
                        pickupName: activeRide.pickupName,
                        dropoffName: activeRide.dropoffName
                      })
                    }
                  >
                    <MessageSquare className="w-4 h-4 text-blue-600" />
                    <span>Nhắn tin khách</span>
                    {(unreadChatMap[activeRide.ride_id] || 0) > 0 && (
                      <span className="unread-chat-badge">{unreadChatMap[activeRide.ride_id]}</span>
                    )}
                  </button>
                  <span
                    className="badge-soa"
                    style={{
                      background:
                        activeRide.state === 'COMPLETED'
                          ? '#dcfce7'
                          : activeRide.state === 'IN_PROGRESS'
                          ? '#eff6ff'
                          : '#fef3c7',
                      color:
                        activeRide.state === 'COMPLETED'
                          ? '#15803d'
                          : activeRide.state === 'IN_PROGRESS'
                          ? '#1d4ed8'
                          : '#b45309'
                    }}
                  >
                    {activeRide.state === 'ARRIVING'
                      ? 'Đang tới điểm đón'
                      : activeRide.state === 'ARRIVED'
                      ? 'Đã tới nơi đón'
                      : activeRide.state === 'IN_PROGRESS'
                      ? 'Đang chở khách'
                      : 'Hoàn thành'}
                  </span>
                </div>
              </div>

              <div className="grid-2" style={{ gap: '14px', marginBottom: '16px' }}>
                <div className="info-box">
                  {(activeRide.scheduledLabel || activeRide.scheduledAt) && (
                    <div
                      style={{
                        background: themeMode === 'dark' ? 'rgba(0, 177, 79, 0.16)' : '#ecfdf5',
                        border: themeMode === 'dark' ? '1px solid rgba(52, 211, 153, 0.4)' : '1px solid #86efac',
                        color: themeMode === 'dark' ? '#6ee7b7' : '#166534',
                        borderRadius: '8px',
                        padding: '6px 10px',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        marginBottom: '10px',
                      }}
                    >
                      📅 Chuyến đặt lịch: {activeRide.scheduledLabel || new Date(activeRide.scheduledAt).toLocaleString('vi-VN')}
                      {activeRide.scheduleNotes ? (
                        <div style={{ fontWeight: 500, color: themeMode === 'dark' ? '#a7f3d0' : '#047857', marginTop: '2px' }}>📝 {activeRide.scheduleNotes}</div>
                      ) : null}
                    </div>
                  )}
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>ĐIỂM ĐÓN KHÁCH</div>
                  <div style={{ fontWeight: 700, marginTop: '2px' }}>📍 {activeRide.pickupName || 'Chợ Bến Thành, Quận 1'}</div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '10px' }}>ĐIỂM ĐẾN TRẢ KHÁCH</div>
                  <div style={{ fontWeight: 700, marginTop: '2px' }}>🏁 {activeRide.dropoffName || 'Vinhomes Landmark 81, Bình Thạnh'}</div>
                </div>

                <div
                  className="info-box"
                  style={{
                    background: themeMode === 'dark' ? 'rgba(0, 177, 79, 0.14)' : '#ecfdf5',
                    borderColor: themeMode === 'dark' ? 'rgba(16, 185, 129, 0.35)' : '#a7f3d0'
                  }}
                >
                  <div>
                    <div className="price-sub">Thu nhập chuyến xe</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#00b14f' }}>
                      {activeRide.fare?.toLocaleString('vi-VN')} đ
                    </div>
                    <div className="price-sub" style={{ marginTop: '4px' }}>
                      {activeRide.state === 'ARRIVED'
                        ? 'Khách lên xe để khởi hành'
                        : 'Cước thực nhận (80%)'}
                    </div>
                  </div>

                  {otpVerifyMessage && (
                    <div style={{ marginTop: '8px', fontSize: '0.82rem', fontWeight: 600, color: '#059669' }}>
                      {otpVerifyMessage}
                    </div>
                  )}
                </div>
              </div>

              {/* SCHEDULED TIME & HANDOVER STATUS BANNERS */}
              {activeRide.scheduledAt && (() => {
                const remMs = getScheduledRemainingMs(activeRide.scheduledAt);
                const locked = remMs > 0;
                return (
                  <div
                    style={{
                      background: locked
                        ? themeMode === 'dark'
                          ? 'rgba(245, 158, 11, 0.16)'
                          : '#fffbeb'
                        : themeMode === 'dark'
                        ? 'rgba(16, 185, 129, 0.16)'
                        : '#ecfdf5',
                      border: `1px solid ${locked ? '#fcd34d' : '#6ee7b7'}`,
                      color: locked
                        ? themeMode === 'dark'
                          ? '#fcd34d'
                          : '#92400e'
                        : themeMode === 'dark'
                        ? '#6ee7b7'
                        : '#065f46',
                      borderRadius: '10px',
                      padding: '10px 12px',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      marginBottom: '12px'
                    }}
                  >
                    {locked
                      ? `⏳ Chưa đến giờ hẹn đón (còn ${formatCountdownText(remMs)}). Đến giờ hệ thống mới mở nút "Đã tới điểm đón" và "Bắt đầu chuyến".`
                      : '✅ Đã đến giờ hẹn đón! Bạn có thể bấm "Đã tới điểm đón" và "Bắt đầu chuyến" ngay.'}
                  </div>
                );
              })()}

              {activeRide.handoverRequested && (
                <div
                  style={{
                    background: themeMode === 'dark' ? 'rgba(217, 119, 6, 0.2)' : '#fef3c7',
                    border: '1.5px solid #f59e0b',
                    color: themeMode === 'dark' ? '#fde68a' : '#92400e',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    marginBottom: '12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    flexWrap: 'wrap'
                  }}
                >
                  <span>
                    🔄 Đang chờ tài xế khác nhận thay chuyến đặt lịch này — bạn chưa thể rời chuyến cho đến khi có người thay thế!
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '6px 12px', fontSize: '0.8rem', fontWeight: 700 }}
                    onClick={handleDriverWithdrawHandover}
                  >
                    Giữ lại cuốc
                  </button>
                </div>
              )}

              {/* ACTION BUTTON TO ADVANCE STAGE */}
              {(() => {
                const remMs = getScheduledRemainingMs(activeRide.scheduledAt);
                const isTimeLocked = remMs > 0;
                const actionBlocked = isTimeLocked || Boolean(activeRide.handoverRequested);
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {activeRide.state === 'ARRIVING' && (
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={actionBlocked}
                        style={{
                          width: '100%',
                          padding: '12px',
                          opacity: actionBlocked ? 0.55 : 1,
                          cursor: actionBlocked ? 'not-allowed' : 'pointer'
                        }}
                        onClick={handleDriverAdvanceTrip}
                      >
                        {activeRide.handoverRequested
                          ? '🔒 Đang chờ tài xế khác nhận thay...'
                          : isTimeLocked
                          ? `🔒 Đã tới điểm đón (Mở sau ${formatCountdownText(remMs)})`
                          : 'Đã tới điểm đón'}
                      </button>
                    )}
                    {activeRide.state === 'ARRIVED' && (
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={actionBlocked}
                        style={{
                          width: '100%',
                          padding: '12px',
                          background: '#2563eb',
                          borderColor: '#2563eb',
                          opacity: actionBlocked ? 0.55 : 1,
                          cursor: actionBlocked ? 'not-allowed' : 'pointer'
                        }}
                        onClick={handleDriverAdvanceTrip}
                      >
                        {activeRide.handoverRequested
                          ? '🔒 Đang chờ tài xế khác nhận thay...'
                          : isTimeLocked
                          ? `🔒 Đón khách / Bắt đầu chuyến (Mở sau ${formatCountdownText(remMs)})`
                          : 'Bắt đầu chuyến'}
                      </button>
                    )}
                    {activeRide.state === 'IN_PROGRESS' && (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ width: '100%', padding: '12px', background: '#00b14f', borderColor: '#00b14f' }}
                        onClick={handleDriverAdvanceTrip}
                      >
                        Hoàn thành (+{activeRide.fare?.toLocaleString('vi-VN')}đ)
                      </button>
                    )}
                    {(activeRide.state === 'ARRIVING' || activeRide.state === 'ARRIVED') && !activeRide.handoverRequested && (
                      <button
                        type="button"
                        className="uiv-btn-danger"
                        style={{ width: '100%' }}
                        onClick={handleDriverCancelActiveRide}
                      >
                        <X className="w-4 h-4" />
                        <span>
                          {activeRide.scheduledAt
                            ? 'Xin hủy chuyến (Chờ tài xế khác nhận thay)'
                            : 'Từ chối / Chuyển tài xế khác'}
                        </span>
                      </button>
                    )}
                    {activeRide.state === 'COMPLETED' && (
                      <div style={{ textAlign: 'center', padding: '10px', color: '#00b14f', fontWeight: 700 }}>
                        ✓ Đã hoàn tất
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* MÀN HÌNH CHỦ QUÁN: GRABMERCHANT OPERATING PORTAL */}
      {activeTab === 'MERCHANT' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* 1. MASTER RESTAURANT CONTROL BAR */}
          <div className="card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div
                  style={{
                    width: '54px',
                    height: '54px',
                    borderRadius: '16px',
                    background: themeMode === 'dark' ? (merchantOnline ? 'rgba(245, 158, 11, 0.18)' : '#1e293b') : (merchantOnline ? '#fffbeb' : '#f1f5f9'),
                    border: `2px solid ${merchantOnline ? '#f59e0b' : (themeMode === 'dark' ? '#334155' : '#cbd5e1')}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <Store className={`w-7 h-7 ${merchantOnline ? 'text-amber-500' : 'text-slate-400'}`} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h2 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                      {currentUser.name}
                    </h2>
                    <span className="badge-soa" style={{ background: '#fef3c7', color: '#b45309', borderColor: '#fde68a' }}>
                      GrabMerchant Official ★
                    </span>
                  </div>
                  <div className="price-sub" style={{ marginTop: '2px' }}>
                    📍 {currentUser.address || selectedRestaurant?.address || '120 Nguyễn Thị Minh Khai, Quận 1, TP.HCM'}
                  </div>
                  <div className="price-sub" style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    💳 Quyết toán: {currentUser.bankInfo || 'Vietcombank - 0071009988776 (NGUYEN VAN CHU QUAN)'}
                  </div>
                </div>
              </div>

              {/* MASTER STORE TOGGLE & SOUND */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setMerchantSoundEnabled(!merchantSoundEnabled)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  title="Bật/Tắt chuông báo đơn mới"
                >
                  <Volume2 className={`w-4 h-4 ${merchantSoundEnabled ? 'text-amber-600' : 'text-slate-400'}`} />
                  <span>Chuông: {merchantSoundEnabled ? 'Bật' : 'Tắt'}</span>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem', color: merchantOnline ? '#00b14f' : '#dc2626' }}>
                      {merchantOnline ? 'QUÁN ĐANG MỞ CỬA' : 'QUÁN TẠM ĐÓNG CỬA'}
                    </div>
                    <div className="price-sub" style={{ fontSize: '0.72rem' }}>
                      {merchantOnline ? 'Sẵn sàng phục vụ khách' : 'Tạm ngưng nhận món'}
                    </div>
                  </div>
                  <MotionSwitch
                    isOn={merchantOnline}
                    onToggle={() => {
                      const next = !merchantOnline;
                      setMerchantOnline(next);
                      if (next && merchantSoundEnabled) {
                        playSoundChime('MERCHANT');
                      }
                    }}
                    activeColor="#00b14f"
                    inactiveColor="#94a3b8"
                    leftIcon={<Power className="w-4 h-4 text-slate-500" />}
                    rightIcon={<Store className="w-4 h-4 text-emerald-600" />}
                    title="Gạt công tắc để Mở / Đóng cửa quán ăn"
                  />
                </div>
              </div>
            </div>

          </div>

          {/* 2. MERCHANT FINANCIAL & ORDER METRICS */}
          <div className="grid-4" style={{ gap: '12px' }}>
            <div
              className="card"
              style={{
                padding: '16px',
                background: themeMode === 'dark' ? 'rgba(234, 179, 8, 0.14)' : 'linear-gradient(135deg, #fefce8 0%, #fef08a 100%)',
                borderColor: themeMode === 'dark' ? 'rgba(250, 204, 21, 0.35)' : '#fde047'
              }}
            >
              <div style={{ fontSize: '0.8rem', color: themeMode === 'dark' ? '#fde047' : '#854d0e', fontWeight: 600 }}>Doanh thu hôm nay</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: themeMode === 'dark' ? '#facc15' : '#a16207', margin: '4px 0' }}>
                {merchantTodayRevenue.toLocaleString('vi-VN')} đ
              </div>
              <div style={{ fontSize: '0.75rem', color: themeMode === 'dark' ? '#fef08a' : '#854d0e' }}>
                Tiền món thực thu • Tổng tích lũy: {merchantStats.allTimeRevenue.toLocaleString('vi-VN')} đ
              </div>
            </div>

            <div className="card" style={{ padding: '16px' }}>
              <div className="price-sub">Số đơn đã giao hôm nay</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', margin: '4px 0' }}>
                {merchantCompletedOrdersCount} đơn
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                Tỷ lệ hoàn thành: {merchantStats.completionRate}% • Tổng: {merchantStats.allTimeCompleted} đơn
              </div>
            </div>

            <div className="card" style={{ padding: '16px' }}>
              <div className="price-sub">Đánh giá quán</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#d97706', margin: '4px 0', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Star className="w-5 h-5 fill-amber-400 text-amber-400" /> {(merchantStats.ratingAvg ?? selectedRestaurant?.rating ?? 5.0).toFixed(1)} ★
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                {merchantStats.ratingCount > 0 ? `${merchantStats.ratingCount} lượt đánh giá từ khách` : 'Huy hiệu Quán Ưa Thích'}
              </div>
            </div>

            <div className="card" style={{ padding: '16px' }}>
              <div className="price-sub">Thời gian chuẩn bị</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#059669', margin: '4px 0' }}>
                12 phút
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Bếp phản hồi nhanh chóng</div>
            </div>
          </div>

          {/* 3. ORDER KANBAN & IN-STOCK MENU MANAGEMENT */}
          <div className="grid-2" style={{ gap: '16px' }}>
            {/* CỘT TRÁI: QUẢN LÝ ĐƠN HÀNG (KANBAN) */}
            <div className="card" style={{ padding: '20px' }}>
              <div className="card-header" style={{ marginBottom: '14px' }}>
                <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ShoppingBag className="w-5 h-5 text-amber-600" />
                  <span>Đơn đặt món GrabFood ({merchantOrders.filter((o) => o.status !== 'CANCELLED').length})</span>
                </div>
                <span className="badge-soa" style={{ background: merchantOnline ? '#ecfdf5' : undefined, color: merchantOnline ? '#059669' : undefined }}>
                  {merchantOnline ? '⚡ Quán mở: Tự nhận đơn' : 'Thời gian thực'}
                </span>
              </div>

              {/* Mobile / Responsive Filter Chips */}
              <div className="uiv-category-scroll" style={{ marginBottom: '12px', marginTop: '0' }}>
                {[
                  { key: 'ALL', label: `Tất cả (${merchantOrders.filter((o) => o.status !== 'CANCELLED').length})` },
                  { key: 'PENDING', label: `Đơn mới (${merchantOrders.filter((o) => o.status === 'PENDING').length})` },
                  { key: 'CONFIRMED', label: `Chờ nấu (${merchantOrders.filter((o) => o.status === 'CONFIRMED').length})` },
                  { key: 'PREPARING', label: `Đang làm món (${merchantOrders.filter((o) => o.status === 'PREPARING' || o.status === 'READY' || o.status === 'READY_FOR_PICKUP').length})` },
                  { key: 'DELIVERING', label: `Đang giao (${merchantOrders.filter((o) => o.status === 'DELIVERING').length})` },
                  { key: 'DELIVERED', label: `Đã giao (${merchantOrders.filter((o) => o.status === 'DELIVERED').length})` },
                  { key: 'CANCELLED', label: `Đã hủy (${merchantOrders.filter((o) => o.status === 'CANCELLED').length})` }
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={`uiv-category-chip ${merchantFilterStatus === f.key ? 'active' : ''}`}
                    onClick={() => setMerchantFilterStatus(f.key)}
                  >
                    <span>{f.label}</span>
                  </button>
                ))}
              </div>

              {(() => {
                const displayedOrders = merchantOrders.filter((o) => {
                  if (merchantFilterStatus === 'ALL') return o.status !== 'CANCELLED';
                  if (merchantFilterStatus === 'PREPARING') return o.status === 'PREPARING' || o.status === 'READY' || o.status === 'READY_FOR_PICKUP';
                  return o.status === merchantFilterStatus;
                });

                if (displayedOrders.length === 0) {
                  return (
                    <div className="price-sub" style={{ padding: '28px', textAlign: 'center' }}>
                      Không có đơn hàng nào trong trạng thái này.
                    </div>
                  );
                }

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {displayedOrders.map((ord) => {
                      const isPending = ord.status === 'PENDING';
                      const isConfirmed = ord.status === 'CONFIRMED';
                      const isPreparing = ord.status === 'PREPARING' || ord.status === 'READY' || ord.status === 'READY_FOR_PICKUP';
                      const isDelivering = ord.status === 'DELIVERING';
                      const isDelivered = ord.status === 'DELIVERED';
                      const isCancelled = ord.status === 'CANCELLED';
                      const hasDriver = Boolean(ord.shipper?.name);

                      return (
                        <div
                          key={ord.orderId}
                          style={{
                            background: isDelivered || isCancelled ? 'var(--bg-subtle)' : 'var(--bg-card)',
                            border: `1px solid ${isCancelled ? '#fca5a5' : isPending ? '#f59e0b' : isConfirmed ? '#0ea5e9' : isPreparing ? '#3b82f6' : isDelivering ? '#0284c7' : 'var(--border-color)'}`,
                            borderRadius: '12px',
                            padding: '14px',
                            boxShadow: '0 1px 4px rgba(0,0,0,0.04)'
                          }}
                        >
                          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                            <div style={{ minWidth: 0, maxWidth: '100%' }}>
                              <span style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--text-primary)', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
                                #{ord.orderId}
                              </span>
                              {(ord.restaurantName || ord.restaurantId) && (
                                <span
                                  className="badge-soa"
                                  style={{ marginLeft: '6px', fontSize: '0.7rem', background: '#f8fafc', color: '#334155', borderColor: '#cbd5e1' }}
                                >
                                  🏪 {ord.restaurantName || 'Quán'} {ord.restaurantId ? `(${ord.restaurantId})` : ''}
                                </span>
                              )}
                              <span className="price-sub" style={{ marginLeft: '8px' }}>
                                ({ord.orderTime || 'Vừa xong'})
                              </span>
                            </div>
                            <span
                              className="badge-soa"
                              style={{
                                background: isCancelled ? '#fef2f2' : isPending ? '#fef3c7' : isConfirmed ? '#e0f2fe' : isPreparing ? '#eff6ff' : isDelivering ? '#e0f2fe' : '#f1f5f9',
                                color: isCancelled ? '#dc2626' : isPending ? '#b45309' : isConfirmed ? '#0369a1' : isPreparing ? '#1d4ed8' : isDelivering ? '#0369a1' : '#64748b',
                                borderColor: isCancelled ? '#fecaca' : isPending ? '#fde68a' : isConfirmed ? '#bae6fd' : isPreparing ? '#bfdbfe' : isDelivering ? '#bae6fd' : '#cbd5e1'
                              }}
                            >
                              {isCancelled
                                ? '✕ Đã tự động hủy'
                                : isPending
                                ? '🔔 Đơn mới cần nhận'
                                : isConfirmed
                                ? (hasDriver ? '✅ Đủ Quán & Tài xế' : '⏳ Chờ Tài xế cùng nhận')
                                : isPreparing
                                ? '🍳 Bếp đang làm món'
                                : isDelivering
                                ? '🛵 Tài xế đang giao'
                                : '✓ Đã hoàn thành'}
                            </span>
                          </div>

                          <div className="price-sub" style={{ marginBottom: '6px' }}>
                            Khách hàng: <strong>{ord.customerName}</strong> ({ord.customerPhone})
                          </div>

                          {/* Items list */}
                          <div style={{ background: 'var(--bg-subtle)', padding: '8px 10px', borderRadius: '8px', marginBottom: '10px', color: 'var(--text-primary)' }}>
                            {ord.items.map((it, idx) => (
                              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', padding: '2px 0' }}>
                                <span>
                                  {it.qty}x {it.name}
                                </span>
                                <span style={{ fontWeight: 600 }}>{(it.price * it.qty).toLocaleString('vi-VN')} đ</span>
                              </div>
                            ))}
                            <div style={{ borderTop: '1px solid var(--border-color)', marginTop: '6px', paddingTop: '6px', display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                              <span>Tổng đơn thu khách:</span>
                              <span style={{ color: '#00b14f' }}>{ord.total.toLocaleString('vi-VN')} đ</span>
                            </div>
                          </div>

                          {/* Shipper & Pickup Pin */}
                          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#64748b', marginBottom: '10px' }}>
                            <span>
                              Shipper:{' '}
                              {hasDriver ? (
                                <strong style={{ color: '#059669' }}>✓ {ord.shipper.name}{ord.shipper.plate ? ` (${ord.shipper.plate})` : ''}</strong>
                              ) : (
                                <em style={{ color: '#d97706' }}>⏳ Chờ Tài xế nhận đơn...</em>
                              )}
                            </span>
                            <span style={{ fontWeight: 700, color: '#1d4ed8' }}>
                              Mã PIN lấy món: {ord.pickupPin && /^\d{4}$/.test(String(ord.pickupPin)) ? ord.pickupPin : deriveNumericPickupPin(ord.orderId)}
                            </span>
                          </div>

                          {/* Kanban Action Buttons */}
                          <div>
                            {isPending && (
                              <button
                                type="button"
                                className="btn-primary"
                                style={{ width: '100%', padding: '8px', background: '#f59e0b', borderColor: '#f59e0b' }}
                                onClick={() => handleUpdateOrderStatus(ord.orderId, 'CONFIRMED')}
                              >
                                ✓ Nhận đơn
                              </button>
                            )}
                            {isConfirmed && (
                              <button
                                type="button"
                                className="btn-primary"
                                disabled={!hasDriver}
                                style={{
                                  width: '100%',
                                  padding: '8px',
                                  background: hasDriver ? '#10b981' : '#94a3b8',
                                  borderColor: hasDriver ? '#10b981' : '#94a3b8',
                                  cursor: hasDriver ? 'pointer' : 'not-allowed'
                                }}
                                onClick={() => handleUpdateOrderStatus(ord.orderId, 'PREPARING')}
                              >
                                {hasDriver ? '✅ Đã làm món xong' : '⏳ Chờ Tài xế cùng nhận đơn'}
                              </button>
                            )}
                            {isPreparing && (
                              <div style={{ textAlign: 'center', padding: '8px', background: '#ecfdf5', borderRadius: '8px', fontSize: '0.82rem', color: '#047857', fontWeight: 700, border: '1px solid #a7f3d0' }}>
                                ✅ Đã làm món xong • Tài xế {ord.shipper?.name || ''} đang tới lấy
                              </div>
                            )}
                            {isDelivering && (
                              <div style={{ textAlign: 'center', padding: '8px', background: '#e0f2fe', borderRadius: '8px', fontSize: '0.82rem', color: '#0369a1', fontWeight: 700, border: '1px solid #bae6fd' }}>
                                🛵 Tài xế {ord.shipper?.name || 'GrabFood'} đang giao
                              </div>
                            )}
                            {isDelivered && (
                              <div style={{ textAlign: 'center', fontSize: '0.82rem', color: '#059669', fontWeight: 600 }}>
                                ✓ Đã giao xong
                              </div>
                            )}
                            {isCancelled && (
                              <div style={{ textAlign: 'center', fontSize: '0.82rem', color: '#dc2626', fontWeight: 600 }}>
                                ✕ {ord.cancelReason || 'Đơn đã tự động hủy'}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            {/* CỘT PHẢI: QUẢN LÝ THỰC ĐƠN & BẬT/TẮT TÌNH TRẠNG CÒN MÓN */}
            {(() => {
              const ownedRestaurants =
                currentUser?.role === 'RESTAURANT'
                  ? restaurants.filter(
                      (r) =>
                        r.ownerId === currentUser.id ||
                        (currentUser.restaurantId && r.id === currentUser.restaurantId)
                    )
                  : restaurants;
              const scopedRestaurants = ownedRestaurants.length > 0 ? ownedRestaurants : restaurants;
              const allMerchantDishes = scopedRestaurants.flatMap((r) =>
                (r.menu || []).map((d) => ({
                  ...d,
                  restaurantId: r.id,
                  restaurantName: r.name
                }))
              );
              const visibleDishes =
                merchantMenuRestFilter === 'ALL' || !scopedRestaurants.some((r) => r.id === merchantMenuRestFilter)
                  ? allMerchantDishes
                  : (scopedRestaurants.find((r) => r.id === merchantMenuRestFilter)?.menu || []).map((d) => ({
                      ...d,
                      restaurantId: merchantMenuRestFilter,
                      restaurantName: scopedRestaurants.find((r) => r.id === merchantMenuRestFilter)?.name || ''
                    }));

              return (
                <div className="card" style={{ padding: '20px' }}>
                  <div className="card-header" style={{ marginBottom: '12px' }}>
                    <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Utensils className="w-5 h-5 text-emerald-600" />
                      <span>Quản lý thực đơn ({visibleDishes.length} món)</span>
                    </div>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{
                        fontSize: '0.82rem',
                        padding: '6px 14px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        width: 'auto',
                        background: '#00b14f',
                        borderColor: '#00b14f'
                      }}
                      onClick={() => setShowAddDishModal(true)}
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Thêm món mới</span>
                    </button>
                  </div>

                  {/* Filter theo chi nhánh nếu tài khoản sở hữu nhiều hơn 1 quán */}
                  {scopedRestaurants.length > 1 && (
                    <div className="uiv-category-scroll" style={{ marginBottom: '12px', marginTop: '0' }}>
                      <button
                        type="button"
                        className={`uiv-category-chip ${merchantMenuRestFilter === 'ALL' ? 'active' : ''}`}
                        onClick={() => setMerchantMenuRestFilter('ALL')}
                      >
                        <span>Tất cả ({allMerchantDishes.length} món)</span>
                      </button>
                      {scopedRestaurants.map((rest) => (
                        <button
                          key={rest.id}
                          type="button"
                          className={`uiv-category-chip ${merchantMenuRestFilter === rest.id ? 'active' : ''}`}
                          onClick={() => {
                            setMerchantMenuRestFilter(rest.id);
                            setSelectedRestaurant(rest);
                          }}
                        >
                          <span>{(rest.name || '').split(' - ')[0]} ({rest.menu?.length || 0})</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="price-sub" style={{ marginBottom: '12px' }}>
                    Quản lý thực đơn thuộc cửa hàng của bạn. Gạt "Hết món / Mở bán" để cập nhật trạng thái tức thì.
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '560px', overflowY: 'auto', paddingRight: '4px' }}>
                    {visibleDishes.map((dish) => {
                      const isAvailable = menuStockStatus[dish.id] !== false;

                      return (
                        <div
                          key={`${dish.restaurantId}-${dish.id}`}
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            padding: '12px 14px',
                            borderRadius: '12px',
                            border: '1px solid var(--border-color)',
                            background: isAvailable ? 'var(--bg-card)' : 'var(--bg-subtle)',
                            opacity: isAvailable ? 1 : 0.75
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 180px' }}>
                            {dish.image ? (
                              <img
                                src={dish.image}
                                alt={dish.name}
                                style={{ width: '44px', height: '44px', borderRadius: '10px', objectFit: 'cover', flexShrink: 0 }}
                                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                              />
                            ) : null}
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                                {dish.name}
                              </div>
                              <div className="price-sub" style={{ marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span>
                                  Giá: <strong>{dish.price.toLocaleString('vi-VN')} đ</strong> • {dish.prepTime || 12}p
                                </span>
                                {merchantMenuRestFilter === 'ALL' && dish.restaurantName && (
                                  <span className="badge-soa" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                                    {(dish.restaurantName || '').split(' - ')[0]}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                            <span
                              className="badge-soa"
                              style={{
                                background: isAvailable ? '#ecfdf5' : '#fee2e2',
                                color: isAvailable ? '#047857' : '#b91c1c',
                                borderColor: isAvailable ? '#a7f3d0' : '#fca5a5',
                                fontSize: '0.73rem'
                              }}
                            >
                              {isAvailable ? '🟢 Còn món' : '🔴 Hết món'}
                            </span>

                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => handleToggleDishStock(dish.id, dish.restaurantId)}
                              style={{
                                padding: '6px 10px',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                background: isAvailable ? '#fee2e2' : '#ecfdf5',
                                color: isAvailable ? '#b91c1c' : '#047857',
                                borderColor: isAvailable ? '#fca5a5' : '#a7f3d0'
                              }}
                            >
                              {isAvailable ? 'Hết món' : 'Mở bán'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* MÀN HÌNH VÍ & LỊCH SỬ GIAO DỊCH */}
      {activeTab === 'WALLET' && (
        <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <div className="card-title">Ví điện tử RideEat</div>
            </div>

            <div
              className="info-box"
              style={{
                background: themeMode === 'dark' ? 'rgba(0, 177, 79, 0.14)' : '#ecfdf5',
                borderColor: themeMode === 'dark' ? 'rgba(16, 185, 129, 0.35)' : '#a7f3d0',
                marginBottom: '14px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px'
              }}
            >
              <div>
                <div className="price-sub">Số dư khả dụng</div>
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#00b14f', margin: '4px 0' }}>
                  {walletBalance.toLocaleString('vi-VN')} đ
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="price-sub">Đang tạm giữ (Escrow Holding)</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#d97706', margin: '4px 0' }}>
                  {walletHoldingBalance.toLocaleString('vi-VN')} đ
                </div>
              </div>
            </div>

            <div className="form-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
              <span>Nạp tiền qua Cổng VNPay Sandbox (IPN thật)</span>
              <span className="badge-soa" style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe', fontSize: '0.7rem' }}>
                HMAC-SHA512 • TMN 2TFJKLW2
              </span>
            </div>

            {vnpayBanner && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  marginBottom: '12px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  background: vnpayBanner.ok ? '#ecfdf5' : '#fef2f2',
                  border: `1px solid ${vnpayBanner.ok ? '#86efac' : '#fca5a5'}`,
                  color: vnpayBanner.ok ? '#047857' : '#b91c1c',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <span>{vnpayBanner.ok ? '✅' : '⚠️'} {vnpayBanner.text}</span>
                <button
                  type="button"
                  onClick={() => setVnpayBanner(null)}
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 700, color: 'inherit' }}
                >
                  ✕
                </button>
              </div>
            )}

            <div className="toggle-row" style={{ marginBottom: '10px' }}>
              <button
                type="button"
                className="btn-primary"
                disabled={vnpayLoading}
                onClick={() => handleVnpaySandboxTopup(100000)}
                style={{ background: '#005baa', borderColor: '#005baa' }}
              >
                🏦 VNPay +100.000 đ
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={vnpayLoading}
                onClick={() => handleVnpaySandboxTopup(200000)}
                style={{ background: '#005baa', borderColor: '#005baa' }}
              >
                🏦 VNPay +200.000 đ
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={vnpayLoading}
                onClick={() => handleVnpaySandboxTopup(500000)}
                style={{ background: '#005baa', borderColor: '#005baa' }}
              >
                🏦 VNPay +500.000 đ
              </button>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap' }}>
              <input
                type="number"
                min={10000}
                step={10000}
                className="input-control"
                value={vnpayCustomAmount}
                onChange={(e) => setVnpayCustomAmount(e.target.value)}
                placeholder="Nhập số tiền (>= 10.000đ)"
                style={{ flex: 1, minWidth: '140px' }}
              />
              <button
                type="button"
                className="btn-secondary"
                disabled={vnpayLoading}
                onClick={() => handleVnpaySandboxTopup(vnpayCustomAmount)}
                style={{ fontWeight: 700, color: '#005baa', borderColor: '#93c5fd', background: '#eff6ff', whiteSpace: 'nowrap' }}
              >
                {vnpayLoading ? 'Đang chuyển VNPay...' : 'Mở cổng VNPay Sandbox →'}
              </button>
            </div>

            <div className="form-label">Nạp nhanh nội bộ (Demo Offline)</div>
            <div className="toggle-row">
              <button className="btn-secondary" onClick={() => handleTopUpWallet(100000)}>+ 100.000 đ</button>
              <button className="btn-secondary" onClick={() => handleTopUpWallet(200000)}>+ 200.000 đ</button>
              <button className="btn-secondary" onClick={() => handleTopUpWallet(500000)}>+ 500.000 đ</button>
              <button className="btn-secondary" onClick={() => syncBackendWallet(currentUser?.id)} style={{ color: '#00b14f', fontWeight: 700 }} title="Đồng bộ số dư thực từ PostgreSQL">🔄 Đồng bộ ví</button>
            </div>

            <div className="form-label">Phương thức thanh toán</div>
            <div className="vehicle-list">
              {[
                { code: 'WALLET', name: 'Ví RideEatPay' },
                { code: 'VNPAY', name: 'VNPay QR' },
                { code: 'MOMO', name: 'Ví MoMo' },
                { code: 'CREDIT_CARD', name: 'Thẻ Quốc Tế' },
                { code: 'CASH', name: 'Tiền mặt' }
              ].map((pm) => (
                <div
                  key={pm.code}
                  className={`vehicle-item ${paymentMethod === pm.code ? 'selected' : ''}`}
                  onClick={() => setPaymentMethod(pm.code)}
                >
                  <div style={{ fontWeight: 600 }}>{pm.name}</div>
                  <span className="badge-soa">{paymentMethod === pm.code ? 'Đang dùng' : 'Chọn'}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Sổ cái giao dịch tài chính</div>
              <span className="oop-tag">{transactions.length} giao dịch</span>
            </div>

            <div className="vehicle-list">
              {transactions.map((tx) => (
                <div key={tx.transaction_id} className="vehicle-item" style={{ alignItems: 'center' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>{tx.description}</div>
                    <div className="price-sub">{tx.timestamp} • {tx.method}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      className="price-main"
                      style={{ color: tx.type === 'CREDIT' ? '#00b14f' : '#e11d48' }}
                    >
                      {tx.type === 'CREDIT' ? '+' : '-'}{tx.amount.toLocaleString('vi-VN')} đ
                    </div>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: '5px 10px', fontSize: '0.78rem', whiteSpace: 'nowrap' }}
                      onClick={() => handleViewInvoice(tx)}
                    >
                      <Receipt className="w-3.5 h-3.5 text-blue-600" />
                      <span>Hóa đơn VAT</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MÀN HÌNH KHUYẾN MÃI & THÀNH VIÊN LOYALTY */}
      {activeTab === 'PROMO' && (
        <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <div className="card-title">Hạng thành viên & Điểm tích lũy</div>
              <span className="badge-soa">Hạng Vàng (Gold)</span>
            </div>
            <div
              className="info-box"
              style={{
                background: themeMode === 'dark' ? 'rgba(0, 177, 79, 0.14)' : '#ecfdf5',
                borderColor: themeMode === 'dark' ? 'rgba(16, 185, 129, 0.35)' : '#a7f3d0',
                marginBottom: '16px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div className="price-sub">Điểm Loyalty khả dụng</div>
                  <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#00b14f' }}>210 Điểm</div>
                </div>
                <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <img src={iconCrown3D} alt="VIP" style={{ width: 34, height: 34, objectFit: 'contain' }} />
                </div>
              </div>
              <div style={{ marginTop: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#64748b', marginBottom: '4px' }}>
                  <span>Tiến độ thăng hạng Platinum</span>
                  <span>210 / 500 điểm</span>
                </div>
                <div style={{ width: '100%', height: '8px', background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ width: '42%', height: '100%', background: '#00b14f', borderRadius: '4px' }} />
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              <span className="badge-soa">-10% giờ cao điểm</span>
              <span className="badge-soa">Ưu tiên ghép xe</span>
              <span className="badge-soa">Freeship từ 150k</span>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Mã giảm giá khả dụng</div>
              <span className="oop-tag">{vouchers.length} ưu đãi</span>
            </div>
            <div className="vehicle-list">
              {vouchers.map((v) => (
                <div key={v.code} className="vehicle-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <TicketPercent className="w-4 h-4 text-emerald-600" />
                      <span className="badge-soa" style={{ fontWeight: 700, letterSpacing: '0.5px' }}>{v.code}</span>
                      <span style={{ fontWeight: 600 }}>{v.title}</span>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                      onClick={() => {
                        setSelectedVoucherCode(v.code);
                        setActiveTab('RIDE');
                      }}
                    >
                      Dùng ngay
                    </button>
                  </div>
                  <div className="price-sub">
                    Đơn từ {(v.minOrder || 0).toLocaleString('vi-VN')} đ
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MÀN HÌNH ĐÁNH GIÁ & XẾP HẠNG UY TÍN */}
      {activeTab === 'RATING' && currentUser?.role !== 'DRIVER' && currentUser?.role !== 'RESTAURANT' && (
        <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <div className="card-title">Đánh giá dịch vụ</div>
            </div>
            <div className="form-group">
              <label className="form-label">Đối tượng đánh giá</label>
              <select
                className="form-select"
                value={ratingTargetType}
                onChange={(e) => setRatingTargetType(e.target.value)}
              >
                <option value="driver">Tài xế - Trần Minh Tài (Honda SH 150i)</option>
                <option value="restaurant">Nhà hàng - Phở Thìn Bờ Hồ Quận 1</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Chất lượng phục vụ ({ratingStars} sao)</label>
              <div style={{ margin: '8px 0 14px' }}>
                <StarRating
                  value={ratingStars}
                  onChange={setRatingStars}
                  name="service-tab-rating"
                  size="2.2rem"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Nhận xét chi tiết</label>
              <textarea
                className="form-input"
                rows={3}
                placeholder="Chia sẻ trải nghiệm của bạn (lái xe an toàn, quán chuẩn bị món nhanh...)"
                value={ratingComment}
                onChange={(e) => setRatingComment(e.target.value)}
              />
            </div>

            <button type="button" className="btn-primary" onClick={handleSubmitRating}>
              <Star className="w-4 h-4 fill-white" />
              <span>Gửi đánh giá</span>
            </button>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Xếp hạng uy tín đối tác</div>
              <span className="badge-soa">★ 4.96 / 5.0 (128 lượt)</span>
            </div>
            <div className="vehicle-list">
              {reviewsList.map((rev) => (
                <div key={rev.id} className="vehicle-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600 }}>{rev.reviewerName}</span>
                    <span style={{ color: '#f59e0b', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {rev.stars}.0
                    </span>
                  </div>
                  <div className="price-sub">{rev.comment}</div>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{rev.time} • Đơn #{rev.refId}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MÀN HÌNH QUẢN TRỊ VIÊN (CHỈ ADMIN MỚI THẤY) */}
      {activeTab === 'ADMIN' && (
        <AdminControlCenter
          microservicesCatalog={microservicesCatalog}
          eventLogs={eventLogs}
          onVouchersChanged={() => {
            apiRegistry.promo.getVouchers().then((res) => {
              if (res?.vouchers) setVouchers(res.vouchers);
            });
          }}
          onRestaurantsChanged={() => {
            const userPoint = locationsList.find((l) => l.id === pickupId) || locationsList[0];
            apiRegistry.food
              .getRestaurants(foodSearchQuery, {
                lat: userPoint?.lat ?? 10.7726,
                lng: userPoint?.lng ?? 106.698,
                maxDistanceKm: foodMaxDistanceKm
              })
              .then((res) => {
                const list = Array.isArray(res?.restaurants) ? res.restaurants : [];
                syncRestaurantListAndStock(list);
              });
          }}
        />
      )}

      {/* FLOATING AI CHAT WIDGET */}
      <button className="ai-fab" onClick={() => setAiOpen(!aiOpen)}>
        <img src={iconAi3D} alt="AI" style={{ width: 20, height: 20, objectFit: 'contain' }} />
        <span>{aiOpen ? 'Đóng' : 'AI'}</span>
      </button>

      {aiOpen && (
        <div className="ai-chat-panel">
          <div className="ai-chat-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Bot className="w-4 h-4 text-emerald-100" />
              <span>Trợ lý AI</span>
            </div>
            <button
              type="button"
              style={{
                background: 'rgba(255,255,255,0.2)',
                border: 'none',
                color: '#fff',
                padding: '2px 8px',
                borderRadius: '6px',
                fontSize: '0.8rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              onClick={() => setAiOpen(false)}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="ai-chat-messages">
            {showAiKeyModal && (
              <div className="ai-key-modal-overlay">
                <div className="ai-key-modal-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, fontSize: '0.92rem', color: '#0f172a' }}>
                      <KeyRound className="w-4 h-4 text-emerald-600" />
                      <span>Cài đặt Gemini API Key</span>
                    </div>
                    <button
                      type="button"
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}
                      onClick={() => setShowAiKeyModal(false)}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="price-sub" style={{ margin: 0, fontSize: '0.75rem' }}>
                    Sử dụng mô hình <strong>gemini-3.5-flash</strong> từ Google AI Studio (Free Tier) để xử lý hội thoại theo thời gian thực.
                  </p>

                  <input
                    type="password"
                    className="form-input"
                    style={{ fontSize: '0.8rem', padding: '8px 10px' }}
                    placeholder="Dán API Key (AIzaSy...)..."
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                  />

                  {keyTestMsg && (
                    <div
                      style={{
                        fontSize: '0.72rem',
                        padding: '6px 8px',
                        borderRadius: '6px',
                        background: keyTestStatus === 'SUCCESS' ? '#ecfdf5' : '#fef2f2',
                        color: keyTestStatus === 'SUCCESS' ? '#059669' : '#dc2626',
                        border: `1px solid ${keyTestStatus === 'SUCCESS' ? '#a7f3d0' : '#fecaca'}`
                      }}
                    >
                      {keyTestMsg}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '6px', marginTop: '2px' }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ flex: 1, padding: '6px 8px', fontSize: '0.76rem' }}
                      onClick={handleTestAiKey}
                      disabled={keyTestStatus === 'TESTING'}
                    >
                      {keyTestStatus === 'TESTING' ? 'Đang test...' : 'Kiểm tra Key'}
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ flex: 1, padding: '6px 8px', fontSize: '0.76rem' }}
                      onClick={handleSaveAiKey}
                    >
                      Lưu Key
                    </button>
                  </div>
                </div>
              </div>
            )}

            {aiMessages.map((m, idx) => {
              const text = m.text || '';
              const showPhoBtn = m.role === 'bot' && text.includes('Phở Thìn');
              const showComBtn = m.role === 'bot' && (text.includes('Cơm Tấm') || text.includes('Ba Ghiền'));
              const showBunBtn = m.role === 'bot' && (text.includes('Bún Bò') || text.includes('Đông Ba'));
              const showKatinatBtn = m.role === 'bot' && (text.includes('Katinat') || text.includes('Trà Sữa'));
              const showBurgerBtn = m.role === 'bot' && (text.includes('Crispy Bro') || text.includes('Burger') || text.includes('Gà Rán'));
              const showGreenBtn = m.role === 'bot' && (text.includes('Green Bowl') || text.includes('Salad') || text.includes('Detox'));
              const showBikeBtn = m.role === 'bot' && (text.includes('Xe máy') || text.includes('RideBike'));
              const showCarBtn = m.role === 'bot' && (text.includes('Ô tô') || text.includes('RideCar'));

              return (
                <div key={idx} className={`ai-msg ${m.role}`}>
                  <div>{text}</div>
                  {m.role === 'bot' && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', marginTop: '4px' }}>
                      {showPhoBtn && (
                        <button
                          type="button"
                          className="ai-action-chip"
                          onClick={() => {
                            setActiveTab('FOOD');
                            setFoodCategoryFilter('NOODLE');
                          }}
                        >
                          <Soup className="w-3 h-3" />
                          <span>Xem Phở Thìn</span>
                        </button>
                      )}
                      {showComBtn && (
                        <button
                          type="button"
                          className="ai-action-chip"
                          onClick={() => {
                            setActiveTab('FOOD');
                            setFoodCategoryFilter('RICE');
                          }}
                        >
                          <Beef className="w-3 h-3" />
                          <span>Xem Cơm Ba Ghiền</span>
                        </button>
                      )}
                      {showBunBtn && (
                        <button
                          type="button"
                          className="ai-action-chip"
                          onClick={() => {
                            setActiveTab('FOOD');
                            setFoodCategoryFilter('CENTRAL');
                          }}
                        >
                          <CookingPot className="w-3 h-3" />
                          <span>Xem Bún Bò Huế</span>
                        </button>
                      )}
                      {showKatinatBtn && (
                        <button
                          type="button"
                          className="ai-action-chip"
                          onClick={() => {
                            setActiveTab('FOOD');
                            setFoodCategoryFilter('DRINK');
                          }}
                        >
                          <Coffee className="w-3 h-3" />
                          <span>Xem Katinat</span>
                        </button>
                      )}
                      {showBurgerBtn && (
                        <button
                          type="button"
                          className="ai-action-chip"
                          onClick={() => {
                            setActiveTab('FOOD');
                            setFoodCategoryFilter('FASTFOOD');
                          }}
                        >
                          <Sandwich className="w-3 h-3" />
                          <span>Xem Burger Crispy</span>
                        </button>
                      )}
                      {showGreenBtn && (
                        <button
                          type="button"
                          className="ai-action-chip"
                          onClick={() => {
                            setActiveTab('FOOD');
                            setFoodCategoryFilter('HEALTHY');
                          }}
                        >
                          <Salad className="w-3 h-3" />
                          <span>Xem Green Bowl</span>
                        </button>
                      )}
                      {showBikeBtn && (
                        <button
                          type="button"
                          className="ai-action-chip"
                          onClick={() => {
                            setActiveTab('RIDE');
                            setSelectedVehicleCode('BIKE');
                          }}
                        >
                          <Bike className="w-3 h-3" />
                          <span>Chọn Xe máy</span>
                        </button>
                      )}
                      {showCarBtn && (
                        <button
                          type="button"
                          className="ai-action-chip"
                          onClick={() => {
                            setActiveTab('RIDE');
                            setSelectedVehicleCode('CAR');
                          }}
                        >
                          <Car className="w-3 h-3" />
                          <span>Chọn Ô tô 4 chỗ</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {aiLoading && (
              <div className="ai-msg bot" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Bot className="w-4 h-4 text-emerald-500 animate-spin" />
                  <span>Trợ lý AI đang soạn câu trả lời...</span>
                </div>
                <div style={{ padding: '2px 0 4px 6px' }}>
                  <Loader text="thinking" />
                </div>
              </div>
            )}
          </div>

          <div className="ai-chat-footer">
            <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '4px' }}>
              <button
                type="button"
                className="chip-toggle"
                onClick={() => handleSendAiChat('Tư vấn giá xe cho lộ trình hiện tại')}
              >
                <Banknote className="w-3.5 h-3.5 text-emerald-600" />
                <span>Hỏi giá xe</span>
              </button>
              <button
                type="button"
                className="chip-toggle"
                onClick={() => handleSendAiChat('Gợi ý cho mình các món ăn ngon đang bán chạy?')}
              >
                <UtensilsCrossed className="w-3.5 h-3.5 text-amber-600" />
                <span>Gợi ý món ăn</span>
              </button>
              <button
                type="button"
                className="chip-toggle"
                onClick={() => handleSendAiChat('Hôm nay mình muốn ăn món Eat Clean giảm cân thanh đạm?')}
              >
                <Salad className="w-3.5 h-3.5 text-emerald-600" />
                <span>Món Healthy</span>
              </button>
              <button
                type="button"
                className="chip-toggle"
                onClick={() => handleSendAiChat('Hôm nay có những mã voucher giảm giá nào?')}
              >
                <TicketPercent className="w-3.5 h-3.5 text-blue-600" />
                <span>Mã giảm giá</span>
              </button>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                className="form-input"
                placeholder="Nhập câu hỏi cho AI..."
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendAiChat()}
              />
              <button
                className="btn-primary"
                style={{ width: '84px' }}
                onClick={() => handleSendAiChat()}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Gửi</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ĐÁNH GIÁ CHUYẾN ĐI (COMPLETED RIDE FEEDBACK & REWARD) */}
      {showRatingModal && currentUser?.role !== 'DRIVER' && currentUser?.role !== 'RESTAURANT' && (
        <div className="modal-backdrop" onClick={() => { setShowRatingModal(false); setRatingTargetRide(null); }}>
          <div className="modal-card" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ textAlign: 'center', marginBottom: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <PartyPopper className="w-8 h-8 text-emerald-600" />
                </div>
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Chuyến đi đã hoàn thành!</h3>
              <p className="price-sub" style={{ marginTop: '2px' }}>
                Bạn cảm thấy chuyến đi với tài xế <strong>{ratingTargetRide?.driver?.name || assignedDriverInfo?.name || 'Trần Minh Tài'}</strong> thế nào?
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', margin: '14px 0' }}>
              <StarRating
                value={ratingStars}
                onChange={setRatingStars}
                name="trip-completed-rating"
                size="2.4rem"
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px', justifyContent: 'center' }}>
              {['Lái xe an toàn', 'Xe êm ái', 'Rất đúng giờ', 'Thân thiện'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="chip-toggle"
                  style={{ fontSize: '0.75rem', padding: '4px 8px' }}
                  onClick={() => setRatingComment((prev) => (prev ? `${prev}, ${tag.toLowerCase()}` : tag))}
                >
                  <Plus className="w-3 h-3 text-emerald-600" /> {tag}
                </button>
              ))}
            </div>

            <textarea
              className="form-input"
              rows="3"
              placeholder="Chia sẻ thêm cảm nhận của bạn về chuyến đi..."
              value={ratingComment}
              onChange={(e) => setRatingComment(e.target.value)}
              style={{ marginBottom: '14px', fontSize: '0.88rem' }}
            />

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn-secondary"
                style={{ flex: 1 }}
                onClick={() => {
                  setShowRatingModal(false);
                  setRatingTargetRide(null);
                  const latestTx = transactions[0];
                  if (latestTx) handleViewInvoice(latestTx);
                }}
              >
                <Receipt className="w-3.5 h-3.5 text-blue-600" />
                <span>Xem hóa đơn VAT</span>
              </button>
              <button
                type="button"
                className="btn-primary"
                style={{ flex: 1.2 }}
                onClick={async () => {
                  await handleSubmitRating();
                  setShowRatingModal(false);
                  setRatingTargetRide(null);
                }}
              >
                <span>Gửi (+5.000đ vào ví)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHAT TRỰC TIẾP GIỮA KHÁCH HÀNG & TÀI XẾ */}
      {chatModalRide && (() => {
        const messages = rideChatsMap[chatModalRide.rideId] || [];
        const myRole = String(currentUser?.role || 'CUSTOMER').toUpperCase();
        const isDriverSelf = myRole === 'DRIVER';
        const quickReplies = isDriverSelf
          ? [
              'Tôi đang trên đường tới điểm đón',
              'Tôi đã tới nơi rồi ạ',
              'Bạn mặc áo màu gì để mình dễ nhận?'
            ]
          : [
              'Tôi đang đứng đợi ở điểm đón',
              'Bác tài sắp tới chưa ạ?',
              'Tôi ra ngay đây, chờ chút nhé!'
            ];

        return (
          <div className="modal-backdrop" onClick={() => setChatModalRide(null)}>
            <div className="modal-card ride-chat-modal" onClick={(e) => e.stopPropagation()}>
              <div className="ride-chat-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: '50%',
                      background: '#ecfdf5',
                      border: '1px solid #86efac',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <MessageSquare className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: '0.94rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {chatModalRide.partnerName}
                    </div>
                    <div className="price-sub" style={{ fontSize: '0.74rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {(chatModalRide.pickupName || '').split(',')[0]} &rarr; {(chatModalRide.dropoffName || '').split(',')[0]}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-icon-action"
                  onClick={() => setChatModalRide(null)}
                  title="Đóng cửa sổ chat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="ride-chat-messages">
                {messages.length === 0 ? (
                  <div style={{ textAlign: 'center', margin: 'auto 0', padding: '24px 12px', color: '#64748b', fontSize: '0.84rem' }}>
                    <MessageSquare className="w-8 h-8 text-slate-300" style={{ margin: '0 auto 8px' }} />
                    <div>Chưa có tin nhắn nào.</div>
                    <div style={{ fontSize: '0.76rem', marginTop: '4px' }}>
                      Hãy nhắn tin trực tiếp với {chatModalRide.partnerRole === 'DRIVER' ? 'tài xế' : 'khách hàng'} cho cuốc xe này.
                    </div>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isSelf =
                      (currentUser?.id && m.sender_id === currentUser.id && m.sender_role === myRole) ||
                      (m.sender_role === myRole && myRole !== 'ADMIN');
                    const timeStr = m.created_at
                      ? new Date(m.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
                      : '';
                    return (
                      <div key={m.id} className={`ride-chat-bubble-row ${isSelf ? 'self' : 'partner'}`}>
                        <div className="ride-chat-bubble">{m.content}</div>
                        <div className="ride-chat-meta">
                          {isSelf ? 'Bạn' : m.sender_name || (m.sender_role === 'DRIVER' ? 'Tài xế' : 'Khách hàng')}
                          {timeStr ? ` • ${timeStr}` : ''}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={chatListEndRef} />
              </div>

              <div className="ride-chat-quick-replies">
                {quickReplies.map((qr) => (
                  <button
                    key={qr}
                    type="button"
                    className="ride-chat-chip"
                    onClick={() => handleSendRideChat(qr)}
                  >
                    {qr}
                  </button>
                ))}
              </div>

              <form
                className="ride-chat-input-bar"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendRideChat();
                }}
              >
                <input
                  type="text"
                  className="form-input"
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value)}
                  placeholder="Nhập tin nhắn..."
                  maxLength={500}
                  style={{ flex: 1, margin: 0 }}
                />
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={chatSending || !chatDraft.trim()}
                  style={{ padding: '10px 14px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Send className="w-4 h-4" />
                  <span>Gửi</span>
                </button>
              </form>
            </div>
          </div>
        );
      })()}

      {/* MODAL XEM HÓA ĐƠN THUẾ ĐIỆN TỬ VAT 8% (OOP INVOICE GENERATOR) */}
      {selectedInvoice && (
        <div className="modal-backdrop" onClick={() => setSelectedInvoice(null)}>
          <div className="invoice-modal" onClick={(e) => e.stopPropagation()}>
            <div className="invoice-header">
              <div>
                <div className="invoice-company">{selectedInvoice.companyName}</div>
                <div className="invoice-title">Hóa đơn điện tử dịch vụ vận tải & đồ ăn</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
                  Mã số thuế: {selectedInvoice.taxId} • Ký số xác thực SHA-256
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span className="badge-soa" style={{ fontSize: '0.85rem' }}>{selectedInvoice.invoiceNumber}</span>
                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px' }}>
                  {selectedInvoice.issuedAt}
                </div>
              </div>
            </div>

            <table className="invoice-table">
              <tbody>
                <tr>
                  <th>Khách hàng / Mã định danh</th>
                  <td>{selectedInvoice.user} ({selectedInvoice.userId})</td>
                </tr>
                <tr>
                  <th>Nội dung thanh toán</th>
                  <td>{selectedInvoice.description}</td>
                </tr>
                <tr>
                  <th>Phương thức thanh toán</th>
                  <td>{selectedInvoice.paymentMethod}</td>
                </tr>
                <tr>
                  <th>Tiền cước trước thuế (Subtotal)</th>
                  <td>{selectedInvoice.subtotal.toLocaleString('vi-VN')} đ</td>
                </tr>
                <tr>
                  <th>Thuế GTGT (VAT 8%)</th>
                  <td>{selectedInvoice.vat.toLocaleString('vi-VN')} đ</td>
                </tr>
                <tr className="invoice-total-row">
                  <td>Tổng thanh toán (Đã bao gồm VAT)</td>
                  <td style={{ color: '#00b14f' }}>{selectedInvoice.total.toLocaleString('vi-VN')} đ</td>
                </tr>
              </tbody>
            </table>

            <div className="invoice-footer">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  window.print();
                }}
              >
                <Printer className="w-4 h-4 text-slate-700" />
                <span>In hóa đơn</span>
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setSelectedInvoice(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL THÊM MÓN ĂN MỚI CHO QUÁN (GRABMERCHANT DISH CREATOR) */}
      {showAddDishModal && (
        <div className="modal-backdrop" onClick={() => setShowAddDishModal(false)}>
          <div className="modal-card" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: themeMode === 'dark' ? 'rgba(0, 177, 79, 0.18)' : '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CookingPot className="w-5 h-5 text-emerald-500" />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>Thêm món ăn mới vào thực đơn</h3>
                  <p className="price-sub" style={{ margin: 0, fontSize: '0.78rem' }}>
                    Quán: <strong>{selectedRestaurant?.name || 'Gian hàng ẩm thực'}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}
                onClick={() => setShowAddDishModal(false)}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddNewDish}>
              {restaurants.length > 1 && (
                <div className="form-group">
                  <label className="form-label">Quán áp dụng</label>
                  <select
                    className="form-select"
                    value={selectedRestaurant?.id || restaurants[0]?.id || ''}
                    onChange={(e) => {
                      const picked = restaurants.find((r) => r.id === e.target.value);
                      if (picked) setSelectedRestaurant(picked);
                    }}
                  >
                    {restaurants.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Tên món ăn <span style={{ color: '#ef4444' }}>*</span></label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Ví dụ: Cơm Tấm Sườn Cọng Nướng Muối Ớt..."
                  value={newDishName}
                  onChange={(e) => setNewDishName(e.target.value)}
                  required
                />
              </div>

              <div className="grid-2" style={{ gap: '10px' }}>
                <div className="form-group">
                  <label className="form-label">Đơn giá bán (VNĐ) <span style={{ color: '#ef4444' }}>*</span></label>
                  <input
                    type="number"
                    className="form-input"
                    placeholder="75000"
                    value={newDishPrice}
                    onChange={(e) => setNewDishPrice(e.target.value)}
                    min="1000"
                    step="1000"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Biểu tượng món (Icon)</label>
                  <select
                    className="form-select"
                    value={newDishIconCode}
                    onChange={(e) => setNewDishIconCode(e.target.value)}
                  >
                    <option value="cooking-pot">🍲 Món nấu / Cơm đặc sản (Cooking Pot)</option>
                    <option value="soup">🍜 Phở / Món nước / Hủ tiếu (Soup)</option>
                    <option value="drumstick">🍗 Gà rán / Gà nướng (Drumstick)</option>
                    <option value="beef">🥩 Bò bít tết / Bò tái lăn (Beef)</option>
                    <option value="fish">🐟 Cá / Hải sản tươi (Fish)</option>
                    <option value="sandwich">🥪 Bánh mì / Burger (Sandwich)</option>
                    <option value="salad">🥗 Salad healthy / Món chay (Salad)</option>
                    <option value="coffee">☕ Cà phê / Thức uống đậm đà (Coffee)</option>
                    <option value="cup-soda">🥤 Trà sữa / Nước giải khát (Soda)</option>
                  </select>
                </div>
              </div>

              <div className="grid-3" style={{ gap: '10px' }}>
                <div className="form-group">
                  <label className="form-label">Chuẩn bị (phút)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={newDishPrepTime}
                    onChange={(e) => setNewDishPrepTime(e.target.value)}
                    min="1"
                    max="60"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Lượng calo (kcal)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={newDishCalories}
                    onChange={(e) => setNewDishCalories(e.target.value)}
                    min="10"
                    max="2000"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Nhãn nổi bật (Badge)</label>
                  <select
                    className="form-select"
                    value={newDishBadge}
                    onChange={(e) => setNewDishBadge(e.target.value)}
                  >
                    <option value="MỚI">✨ MỚI</option>
                    <option value="BESTSELLER">🔥 BESTSELLER</option>
                    <option value="THANH NHIỆT">❄️ THANH NHIỆT</option>
                    <option value="ĐẶC BIỆT">⭐ ĐẶC BIỆT</option>
                    <option value="GIẢM 20%">🏷️ GIẢM 20%</option>
                    <option value="NONE">(Không có nhãn)</option>
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Hình ảnh món ăn thực tế (Upload Cloud hoặc dán URL / chọn mẫu)</span>
                </label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => !uploadingDishImage && dishFileInputRef.current?.click()}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 12px', fontSize: '0.8rem', flexShrink: 0 }}
                  >
                    <Upload className="w-4 h-4 text-emerald-600" />
                    <span>{uploadingDishImage ? 'Đang tải...' : 'Chọn ảnh từ máy'}</span>
                  </button>
                  <input
                    ref={dishFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadDishImage}
                    style={{ display: 'none' }}
                  />
                  <input
                    type="url"
                    className="form-input"
                    placeholder="https://res.cloudinary.com/..."
                    value={newDishImage}
                    onChange={(e) => setNewDishImage(e.target.value)}
                    style={{ flex: 1, minWidth: '180px' }}
                  />
                  {newDishImage && (
                    <img
                      src={newDishImage}
                      alt="Preview"
                      style={{ width: '40px', height: '40px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0, border: '1px solid var(--border-color)' }}
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  )}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', alignSelf: 'center' }}>Gợi ý mẫu:</span>
                  {[
                    { label: '🍜 Phở bò', url: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=600&q=80', icon: 'soup' },
                    { label: '🥩 Cơm sườn', url: 'https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?auto=format&fit=crop&w=600&q=80', icon: 'beef' },
                    { label: '🍗 Gà rán', url: 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=600&q=80', icon: 'drumstick' },
                    { label: '🍔 Burger', url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80', icon: 'sandwich' },
                    { label: '🥗 Salad', url: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=80', icon: 'salad' },
                    { label: '🥤 Trà sữa', url: 'https://images.unsplash.com/photo-1558857563-b37df2dd4364?auto=format&fit=crop&w=600&q=80', icon: 'cup-soda' },
                    { label: '🥐 Bánh tươi', url: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=600&q=80', icon: 'cake' }
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      className="badge-soa"
                      style={{
                        cursor: 'pointer',
                        background: newDishImage === preset.url ? 'var(--primary-light)' : 'var(--bg-subtle)',
                        color: newDishImage === preset.url ? 'var(--primary)' : 'var(--text-primary)',
                        borderColor: newDishImage === preset.url ? 'var(--primary)' : 'var(--border-color)',
                        fontSize: '0.72rem'
                      }}
                      onClick={() => {
                        setNewDishImage(preset.url);
                        setNewDishIconCode(preset.icon);
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label className="form-label">Mô tả hương vị / Thành phần món ăn</label>
                <textarea
                  className="form-input"
                  rows="2"
                  placeholder="Thịt nướng than hoa thơm lừng ăn kèm nước mắm gia truyền..."
                  value={newDishDesc}
                  onChange={(e) => setNewDishDesc(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ flex: 1 }}
                  onClick={() => setShowAddDishModal(false)}
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ flex: 1.5, background: '#00b14f', borderColor: '#00b14f' }}
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Lưu & Mở bán món ăn ngay</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </ClickSpark>
  );
}
