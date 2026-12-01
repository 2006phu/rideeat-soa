import React, { useState } from 'react';
import styled from 'styled-components';
import {
  Bike,
  User,
  Store,
  ShieldCheck,
  Sun,
  Moon,
  AlertTriangle,
  Lock,
  Mail,
  Info,
  Upload,
  CheckCircle2
} from 'lucide-react';
import SketchyThemeSwitch from './SketchyThemeSwitch.jsx';
import Loader from './Loader.jsx';
import { uploadImageToCloud } from '../services/cloudStorage.js';
import { apiRegistry } from '../services/ApiClient.js';
import iconBike3D from '../assets/icons3d/bike.png';
import iconStore3D from '../assets/icons3d/store3d.png';
import iconShield3D from '../assets/icons3d/shield3d.png';
import iconCrown3D from '../assets/icons3d/crown3d.png';

const LoginForm = ({
  authMode,
  setAuthMode,
  themeMode,
  toggleTheme,
  selectedPresetRole,
  handleSelectRolePreset,
  DEMO_ACCOUNTS,
  DEMO_CUSTOMER_ACCOUNTS = [],
  DEMO_DRIVER_ACCOUNTS = [],
  DEMO_RESTAURANT_ACCOUNTS = [],
  loginEmail,
  setLoginEmail,
  loginPassword,
  setLoginPassword,
  registerName,
  setRegisterName,
  registerPhone,
  setRegisterPhone,
  driverCccd,
  setDriverCccd,
  driverVehicleType,
  setDriverVehicleType,
  driverLicensePlate,
  setDriverLicensePlate,
  driverLicenseNumber,
  setDriverLicenseNumber,
  driverLicenseImageUrl,
  setDriverLicenseImageUrl,
  merchantStoreName,
  setMerchantStoreName,
  merchantPhone,
  setMerchantPhone,
  merchantAddress,
  setMerchantAddress,
  merchantOpenHours,
  setMerchantOpenHours,
  merchantBankName,
  setMerchantBankName,
  merchantBankAccount,
  setMerchantBankAccount,
  merchantBankOwner,
  setMerchantBankOwner,
  handleAuthSubmit,
  handleGoogleSignIn,
  firebaseLoading,
  firebaseError
}) => {
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotStep, setForgotStep] = useState(1);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotStatusMsg, setForgotStatusMsg] = useState('');
  const [forgotErrorMsg, setForgotErrorMsg] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [uploadingGplx, setUploadingGplx] = useState(false);
  const isDark = themeMode === 'dark';

  const handleUploadDriverGplx = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingGplx(true);
    try {
      const uploaded = await uploadImageToCloud(file, 'licenses');
      setDriverLicenseImageUrl?.(uploaded.url);
    } catch (err) {
      alert(`⚠️ ${err?.message || 'Không thể tải ảnh GPLX lên Cloud.'}`);
    } finally {
      setUploadingGplx(false);
      e.target.value = '';
    }
  };

  return (
    <StyledWrapper>
      <div className="form-container">
        {/* Top Controls: Role Brand & Theme Switcher */}
        <div className="top-bar">
          <div className="brand-badge">
            <img src={iconBike3D} alt="RideEat" style={{ width: 26, height: 26, objectFit: 'contain' }} />
            <span className="brand-name">RideEat</span>
          </div>
          <div className="theme-toggle-box" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', height: '36px', overflow: 'visible' }}>
            <SketchyThemeSwitch
              checked={themeMode === "dark"}
              onChange={toggleTheme}
              style={{ transform: "scale(0.3)", transformOrigin: "right center", margin: "-14px 0" }}
              title="Chuyển đổi giao diện Sáng / Tối"
            />
          </div>
        </div>

        {/* Title */}
        <p className="title">{authMode === 'LOGIN' ? 'Welcome back' : 'Create Account'}</p>
        <p className="sub-title">
          {authMode === 'LOGIN' ? 'RideEat Super-App' : 'Tạo tài khoản mới'}
        </p>

        {/* Quick Role Preset Pills */}
        <div className="role-pills-row">
          {Object.values(DEMO_ACCOUNTS)
            .filter((acc) => authMode === 'LOGIN' || acc.role !== 'ADMIN')
            .map((acc) => {
              const isActive = selectedPresetRole === acc.role;
              return (
                <button
                  key={acc.role}
                  type="button"
                  className={`role-pill ${isActive ? 'active' : ''}`}
                  onClick={() => handleSelectRolePreset(acc.role)}
                  title={`Chọn tài khoản mẫu: ${acc.roleLabel}`}
                >
                  {acc.role === 'CUSTOMER' && <img src={iconCrown3D} alt="User" style={{ width: 16, height: 16, objectFit: 'contain' }} />}
                  {acc.role === 'DRIVER' && <img src={iconBike3D} alt="Driver" style={{ width: 16, height: 16, objectFit: 'contain' }} />}
                  {acc.role === 'RESTAURANT' && <img src={iconStore3D} alt="Store" style={{ width: 16, height: 16, objectFit: 'contain' }} />}
                  {acc.role === 'ADMIN' && <img src={iconShield3D} alt="Admin" style={{ width: 16, height: 16, objectFit: 'contain' }} />}
                  <span>{acc.role === 'CUSTOMER' ? 'Khách' : acc.role === 'DRIVER' ? 'Tài xế' : acc.role === 'RESTAURANT' ? 'Quán' : 'Admin'}</span>
                </button>
              );
            })}
        </div>

        {/* Sub-account quick selector when LOGIN with CUSTOMER (3), DRIVER (4), or RESTAURANT (4) */}
        {authMode === 'LOGIN' && selectedPresetRole === 'CUSTOMER' && DEMO_CUSTOMER_ACCOUNTS.length > 1 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '12px' }}>
            {DEMO_CUSTOMER_ACCOUNTS.map((cust) => {
              const active = loginEmail.trim().toLowerCase() === cust.email.toLowerCase();
              return (
                <button
                  key={cust.email}
                  type="button"
                  onClick={() => {
                    setLoginEmail(cust.email);
                    setLoginPassword('Password123!');
                  }}
                  style={{
                    padding: '6px 6px',
                    borderRadius: '10px',
                    border: `1.5px solid ${active ? '#00b14f' : (isDark ? '#334155' : '#cbd5e1')}`,
                    background: active ? (isDark ? 'rgba(0,177,79,0.2)' : '#ecfdf5') : 'transparent',
                    color: active ? (isDark ? '#6ee7b7' : '#047857') : (isDark ? '#cbd5e1' : '#475569'),
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    textAlign: 'center',
                    lineHeight: 1.2
                  }}
                >
                  <div>{cust.shortLabel}</div>
                  <div style={{ fontSize: '0.62rem', fontWeight: 500, opacity: 0.85, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {cust.email.split('@')[0]}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {authMode === 'LOGIN' && selectedPresetRole === 'DRIVER' && DEMO_DRIVER_ACCOUNTS.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '12px' }}>
            {DEMO_DRIVER_ACCOUNTS.map((drv) => {
              const active = loginEmail.trim().toLowerCase() === drv.email.toLowerCase();
              return (
                <button
                  key={drv.email}
                  type="button"
                  onClick={() => {
                    setLoginEmail(drv.email);
                    setLoginPassword('Password123!');
                  }}
                  style={{
                    padding: '7px 8px',
                    borderRadius: '12px',
                    border: `1.5px solid ${active ? '#00b14f' : (isDark ? '#334155' : '#cbd5e1')}`,
                    background: active ? (isDark ? 'rgba(0,177,79,0.2)' : '#ecfdf5') : 'transparent',
                    color: active ? (isDark ? '#6ee7b7' : '#047857') : (isDark ? '#cbd5e1' : '#475569'),
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    textAlign: 'left',
                    lineHeight: 1.3
                  }}
                >
                  <div>{drv.icon} {drv.shortLabel}</div>
                  <div style={{ fontSize: '0.66rem', fontWeight: 500, opacity: 0.85 }}>{drv.capabilityHint}</div>
                </button>
              );
            })}
          </div>
        )}

        {authMode === 'LOGIN' && selectedPresetRole === 'RESTAURANT' && DEMO_RESTAURANT_ACCOUNTS.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '12px' }}>
            {DEMO_RESTAURANT_ACCOUNTS.map((rst) => {
              const active = loginEmail.trim().toLowerCase() === rst.email.toLowerCase();
              return (
                <button
                  key={rst.email}
                  type="button"
                  onClick={() => {
                    setLoginEmail(rst.email);
                    setLoginPassword('Password123!');
                  }}
                  style={{
                    padding: '7px 8px',
                    borderRadius: '12px',
                    border: `1.5px solid ${active ? '#f59e0b' : (isDark ? '#334155' : '#cbd5e1')}`,
                    background: active ? (isDark ? 'rgba(245,158,11,0.2)' : '#fffbeb') : 'transparent',
                    color: active ? (isDark ? '#fcd34d' : '#b45309') : (isDark ? '#cbd5e1' : '#475569'),
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    textAlign: 'left',
                    lineHeight: 1.25
                  }}
                >
                  <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {rst.icon} {rst.shortLabel}
                  </div>
                  <div style={{ fontSize: '0.65rem', fontWeight: 500, opacity: 0.85, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {rst.email}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Form Body */}
        <form className="form" onSubmit={handleAuthSubmit}>
          {/* REGISTER FIELDS: CUSTOMER */}
          {authMode === 'REGISTER' && selectedPresetRole === 'CUSTOMER' && (
            <>
              <input
                type="text"
                className="input"
                placeholder="Họ và tên của bạn"
                value={registerName}
                onChange={(e) => setRegisterName(e.target.value)}
                required
              />
              <input
                type="tel"
                className="input"
                placeholder="Số điện thoại di động"
                value={registerPhone}
                onChange={(e) => setRegisterPhone(e.target.value)}
                required
              />
            </>
          )}

          {/* REGISTER FIELDS: DRIVER */}
          {authMode === 'REGISTER' && selectedPresetRole === 'DRIVER' && (
            <>
              <input
                type="text"
                className="input"
                placeholder="Họ và tên tài xế"
                value={registerName}
                onChange={(e) => setRegisterName(e.target.value)}
                required
              />
              <input
                type="tel"
                className="input"
                placeholder="Số điện thoại liên hệ"
                value={registerPhone}
                onChange={(e) => setRegisterPhone(e.target.value)}
                required
              />
              <input
                type="text"
                className="input"
                placeholder="Số CCCD / CMND"
                value={driverCccd}
                onChange={(e) => setDriverCccd(e.target.value)}
                required
              />
              <select
                className="input select-input"
                value={driverVehicleType}
                onChange={(e) => setDriverVehicleType(e.target.value)}
              >
                <option value="BIKE">Xe máy (RideBike)</option>
                <option value="CAR">Ô tô 4 chỗ (RideCar)</option>
              </select>
              <input
                type="text"
                className="input"
                placeholder="Biển số xe (59-X3 888.99)"
                value={driverLicensePlate}
                onChange={(e) => setDriverLicensePlate(e.target.value)}
                required
              />
              <input
                type="text"
                className="input"
                placeholder="Số bằng lái xe GPLX"
                value={driverLicenseNumber}
                onChange={(e) => setDriverLicenseNumber(e.target.value)}
                required
              />
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  border: '1px dashed rgba(16, 185, 129, 0.55)',
                  background: isDark ? 'rgba(16, 185, 129, 0.08)' : '#f0fdf4',
                  cursor: uploadingGplx ? 'wait' : 'pointer',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: isDark ? '#a7f3d0' : '#047857'
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  {driverLicenseImageUrl ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  {uploadingGplx
                    ? 'Đang tải ảnh GPLX lên Cloud...'
                    : driverLicenseImageUrl
                      ? 'Đã tải ảnh GPLX lên Cloudinary'
                      : 'Tải ảnh bằng lái xe GPLX (Cloud)'}
                </span>
                {driverLicenseImageUrl && (
                  <img
                    src={driverLicenseImageUrl}
                    alt="GPLX"
                    style={{ width: 32, height: 22, borderRadius: 4, objectFit: 'cover' }}
                  />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadDriverGplx}
                  disabled={uploadingGplx}
                  style={{ display: 'none' }}
                />
              </label>
            </>
          )}

          {/* REGISTER FIELDS: RESTAURANT */}
          {authMode === 'REGISTER' && selectedPresetRole === 'RESTAURANT' && (
            <>
              <input
                type="text"
                className="input"
                placeholder="Tên quán ăn / Nhà hàng"
                value={merchantStoreName}
                onChange={(e) => setMerchantStoreName(e.target.value)}
                required
              />
              <input
                type="tel"
                className="input"
                placeholder="Hotline đặt món quán"
                value={merchantPhone}
                onChange={(e) => setMerchantPhone(e.target.value)}
                required
              />
              <input
                type="text"
                className="input"
                placeholder="Địa chỉ quán (số nhà, phường, quận)"
                value={merchantAddress}
                onChange={(e) => setMerchantAddress(e.target.value)}
                required
              />
              <input
                type="text"
                className="input"
                placeholder="Giờ mở cửa (06:30 - 22:30)"
                value={merchantOpenHours}
                onChange={(e) => setMerchantOpenHours(e.target.value)}
                required
              />
              <select
                className="input select-input"
                value={merchantBankName}
                onChange={(e) => setMerchantBankName(e.target.value)}
              >
                <option value="Vietcombank">Vietcombank</option>
                <option value="Techcombank">Techcombank</option>
                <option value="MBBank">MB Bank</option>
                <option value="ACB">ACB</option>
                <option value="BIDV">BIDV</option>
              </select>
              <input
                type="text"
                className="input"
                placeholder="Số tài khoản nhận tiền quyết toán"
                value={merchantBankAccount}
                onChange={(e) => setMerchantBankAccount(e.target.value)}
                required
              />
              <input
                type="text"
                className="input"
                placeholder="Tên chủ tài khoản ngân hàng"
                value={merchantBankOwner}
                onChange={(e) => setMerchantBankOwner(e.target.value)}
                required
              />
            </>
          )}

          {/* Main Credentials */}
          <input
            type="email"
            className="input"
            placeholder={
              authMode === 'REGISTER' && selectedPresetRole === 'RESTAURANT'
                ? 'Email quản trị quán'
                : authMode === 'REGISTER' && selectedPresetRole === 'DRIVER'
                ? 'Email tài xế đăng ký'
                : 'Email'
            }
            value={loginEmail}
            onChange={(e) => setLoginEmail(e.target.value)}
            required
            autoComplete="username"
          />

          <input
            type="password"
            className="input"
            placeholder="Password"
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
            required
            autoComplete="current-password"
          />

          {authMode === 'LOGIN' && (
            <p className="page-link">
              <span
                className="page-link-label"
                onClick={() => {
                  setForgotEmail(loginEmail || '');
                  setForgotOtp('');
                  setForgotNewPassword('');
                  setForgotStatusMsg('');
                  setForgotErrorMsg('');
                  setForgotStep(1);
                  setShowForgotModal(true);
                }}
              >
                Forgot Password?
              </span>
            </p>
          )}

          <button type="submit" className="form-btn">
            {authMode === 'LOGIN'
              ? `Log in (${DEMO_ACCOUNTS[selectedPresetRole]?.name?.split(' ')[0] || 'User'})`
              : 'Sign up'}
          </button>
        </form>

        {/* Toggle Login / Register */}
        <p className="sign-up-label">
          {authMode === 'LOGIN' ? (
            <>
              Don't have an account?
              <span className="sign-up-link" onClick={() => setAuthMode('REGISTER')}>
                Sign up
              </span>
            </>
          ) : (
            <>
              Already have an account?
              <span className="sign-up-link" onClick={() => setAuthMode('LOGIN')}>
                Log in
              </span>
            </>
          )}
        </p>

        {/* Social Login Buttons Container */}
        <div className="buttons-container">
          {selectedPresetRole !== 'CUSTOMER' ? (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '14px',
                border: isDark ? '1px solid rgba(248, 113, 113, 0.35)' : '1px solid #fecaca',
                background: isDark ? 'rgba(127, 29, 29, 0.28)' : '#fef2f2',
                color: isDark ? '#fca5a5' : '#b91c1c',
                fontSize: '0.8rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                lineHeight: 1.4,
              }}
            >
              <ShieldCheck className="w-4 h-4 text-rose-500" style={{ flexShrink: 0 }} />
              <span>
                {selectedPresetRole === 'ADMIN'
                  ? 'Admin chỉ đăng nhập bằng Email & Mật khẩu.'
                  : 'Tài xế & Quán chỉ đăng nhập bằng Email & Mật khẩu (Google/Firebase chỉ dành cho Khách hàng).'}
              </span>
            </div>
          ) : (
            <div
              className="google-login-button"
              onClick={handleGoogleSignIn}
              title="Đăng nhập tự động qua Google (Firebase Authentication)"
            >
              <svg
                stroke="currentColor"
                fill="currentColor"
                strokeWidth={0}
                version="1.1"
                x="0px"
                y="0px"
                className="google-icon"
                viewBox="0 0 48 48"
                height="1em"
                width="1em"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  fill="#FFC107"
                  d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12
                c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24
                c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"
                />
                <path
                  fill="#FF3D00"
                  d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657
                C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"
                />
                <path
                  fill="#4CAF50"
                  d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36
                c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"
                />
                <path
                  fill="#1976D2"
                  d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571
                c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z"
                />
              </svg>
              <span>{firebaseLoading ? 'Connecting Google...' : 'Log in with Google'}</span>
            </div>
          )}
        </div>

        {/* Loading Spinner Indicator */}
        {firebaseLoading && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: '16px' }}>
            <Loader text="loading" />
          </div>
        )}

        {/* Error Alert Box */}
        {firebaseError && (
          <div className="error-alert">
            <AlertTriangle className="w-4 h-4 text-rose-500" style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{firebaseError}</span>
          </div>
        )}

        {/* Forgot Password 3-Step Minimalist Modal (1: Email -> 2: Verify OTP -> 3: New Password) */}
        {showForgotModal && (
          <div className="modal-backdrop" onClick={() => setShowForgotModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h4 style={{ fontWeight: 800, fontSize: '1.05rem', marginBottom: '6px' }}>
                {forgotStep === 1
                  ? 'Quên mật khẩu'
                  : forgotStep === 2
                    ? 'Nhập mã OTP'
                    : 'Đặt mật khẩu mới'}
              </h4>

              {forgotStep === 2 && forgotStatusMsg && (
                <p className="modal-desc" style={{ marginBottom: '10px', color: '#047857', fontWeight: 600 }}>
                  {forgotStatusMsg}
                </p>
              )}

              {forgotErrorMsg && (
                <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', color: '#b91c1c', borderRadius: '10px', padding: '7px 10px', fontSize: '0.78rem', fontWeight: 600, marginBottom: '10px' }}>
                  {forgotErrorMsg}
                </div>
              )}

              {forgotStep === 1 && (
                <input
                  type="email"
                  className="input"
                  placeholder="Nhập email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  style={{ width: '100%', marginBottom: '12px', boxSizing: 'border-box' }}
                />
              )}

              {forgotStep === 2 && (
                <input
                  type="text"
                  className="input"
                  placeholder="Mã OTP 6 số"
                  maxLength={6}
                  value={forgotOtp}
                  onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  style={{ width: '100%', marginBottom: '12px', boxSizing: 'border-box', letterSpacing: '4px', fontWeight: 800, textAlign: 'center', fontSize: '1.05rem' }}
                />
              )}

              {forgotStep === 3 && (
                <input
                  type="password"
                  className="input"
                  placeholder="Mật khẩu mới (từ 6 ký tự)"
                  value={forgotNewPassword}
                  onChange={(e) => setForgotNewPassword(e.target.value)}
                  style={{ width: '100%', marginBottom: '12px', boxSizing: 'border-box' }}
                />
              )}

              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                {forgotStep === 2 && (
                  <button
                    type="button"
                    className="modal-cancel-btn"
                    onClick={() => {
                      setForgotStep(1);
                      setForgotOtp('');
                      setForgotErrorMsg('');
                    }}
                    disabled={forgotLoading}
                  >
                    Gửi lại
                  </button>
                )}
                <button
                  type="button"
                  className="modal-cancel-btn"
                  onClick={() => setShowForgotModal(false)}
                  disabled={forgotLoading}
                >
                  Đóng
                </button>
                {forgotStep === 1 && (
                  <button
                    type="button"
                    className="form-btn"
                    style={{ padding: '8px 16px', fontSize: '13px' }}
                    disabled={forgotLoading || !forgotEmail.trim()}
                    onClick={async () => {
                      setForgotErrorMsg('');
                      setForgotStatusMsg('');
                      setForgotLoading(true);
                      try {
                        const resp = await apiRegistry.auth.forgotPassword(forgotEmail);
                        setForgotStatusMsg(resp?.message || 'Đã gửi mã OTP');
                        setForgotStep(2);
                      } catch (err) {
                        setForgotErrorMsg(err?.message || 'Không gửi được OTP');
                      } finally {
                        setForgotLoading(false);
                      }
                    }}
                  >
                    {forgotLoading ? 'Đang gửi...' : 'Gửi mã'}
                  </button>
                )}
                {forgotStep === 2 && (
                  <button
                    type="button"
                    className="form-btn"
                    style={{ padding: '8px 16px', fontSize: '13px' }}
                    disabled={forgotLoading || forgotOtp.length !== 6}
                    onClick={async () => {
                      setForgotErrorMsg('');
                      setForgotLoading(true);
                      try {
                        await apiRegistry.auth.verifyResetOtp({
                          email: forgotEmail,
                          otpCode: forgotOtp
                        });
                        setForgotErrorMsg('');
                        setForgotStep(3);
                      } catch (err) {
                        setForgotErrorMsg(err?.message || 'Mã OTP không đúng');
                      } finally {
                        setForgotLoading(false);
                      }
                    }}
                  >
                    {forgotLoading ? 'Đang kiểm tra...' : 'Xác nhận'}
                  </button>
                )}
                {forgotStep === 3 && (
                  <button
                    type="button"
                    className="form-btn"
                    style={{ padding: '8px 16px', fontSize: '13px' }}
                    disabled={forgotLoading || forgotNewPassword.length < 6}
                    onClick={async () => {
                      setForgotErrorMsg('');
                      setForgotLoading(true);
                      try {
                        await apiRegistry.auth.resetPassword({
                          email: forgotEmail,
                          otpCode: forgotOtp,
                          newPassword: forgotNewPassword
                        });
                        setLoginEmail(forgotEmail.trim());
                        setLoginPassword(forgotNewPassword);
                        setShowForgotModal(false);
                        alert('✅ Đổi mật khẩu thành công!');
                      } catch (err) {
                        setForgotErrorMsg(err?.message || 'Đổi mật khẩu thất bại');
                      } finally {
                        setForgotLoading(false);
                      }
                    }}
                  >
                    {forgotLoading ? 'Đang lưu...' : 'Lưu mật khẩu'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </StyledWrapper>
  );
};

const StyledWrapper = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  padding: 24px 16px;
  background: var(--bg-main, #f8fafc);
  transition: background-color 0.25s ease;

  .form-container {
    width: 380px;
    max-width: 100%;
    min-height: 480px;
    background-color: var(--bg-card, #ffffff);
    box-shadow: rgba(0, 0, 0, 0.25) 0px 8px 32px;
    border-radius: 18px;
    box-sizing: border-box;
    padding: 24px 28px 28px;
    border: 1px solid var(--border-color, #e2e8f0);
    position: relative;
    transition: background-color 0.25s ease, border-color 0.25s ease;
  }

  .top-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
  }

  .brand-badge {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .brand-icon {
    width: 20px;
    height: 20px;
    color: #00b14f;
  }

  .brand-name {
    font-weight: 800;
    font-size: 1rem;
    color: var(--text-primary, #0f172a);
    letter-spacing: -0.5px;
  }

  .title {
    text-align: center;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    margin: 8px 0 2px 0;
    font-size: 26px;
    font-weight: 800;
    color: var(--text-primary, #0f172a);
    letter-spacing: -0.5px;
  }

  .sub-title {
    text-align: center;
    font-size: 11px;
    color: var(--text-secondary, #64748b);
    margin: 0 0 16px 0;
  }

  .role-pills-row {
    display: flex;
    justify-content: center;
    gap: 6px;
    margin-bottom: 18px;
    flex-wrap: wrap;
  }

  .role-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 6px 12px;
    border-radius: 99px;
    font-size: 11px;
    font-weight: 600;
    border: 1.5px solid var(--border-color, #cbd5e1);
    background: transparent;
    color: var(--text-secondary, #64748b);
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .role-pill:hover {
    border-color: #00b14f;
    color: #00b14f;
  }

  .role-pill.active {
    background: #00b14f;
    border-color: #00b14f;
    color: #ffffff;
    box-shadow: 0 4px 12px rgba(0, 177, 79, 0.25);
  }

  .form {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 14px;
  }

  .input {
    border-radius: 20px;
    border: 1.5px solid var(--border-color, #cbd5e1);
    outline: 0 !important;
    box-sizing: border-box;
    padding: 12px 16px;
    font-size: 13.5px;
    background: var(--input-bg, #ffffff);
    color: var(--text-primary, #0f172a);
    transition: all 0.2s ease;
  }

  .input:focus {
    border-color: #00b14f;
    box-shadow: 0 0 0 3px rgba(0, 177, 79, 0.15);
  }

  .select-input {
    cursor: pointer;
  }

  .page-link {
    text-decoration: underline;
    margin: -2px 0 2px;
    text-align: end;
    color: #747474;
    text-decoration-color: #747474;
  }

  .page-link-label {
    cursor: pointer;
    font-size: 11px;
    font-weight: 700;
    color: var(--text-secondary, #64748b);
    transition: color 0.15s ease;
  }

  .page-link-label:hover {
    color: #00b14f;
  }

  .form-btn {
    padding: 11px 16px;
    font-size: 14px;
    font-weight: 700;
    border-radius: 20px;
    border: 0 !important;
    outline: 0 !important;
    background: #00b14f;
    color: white;
    cursor: pointer;
    box-shadow: rgba(0, 177, 79, 0.35) 0px 4px 14px;
    transition: all 0.18s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .form-btn:hover {
    background: #009944;
    transform: translateY(-1px);
    box-shadow: rgba(0, 177, 79, 0.45) 0px 6px 18px;
  }

  .form-btn:active {
    transform: scale(0.98);
    box-shadow: none;
  }

  .sign-up-label {
    margin: 4px 0 0 0;
    font-size: 11.5px;
    color: var(--text-secondary, #64748b);
    text-align: center;
  }

  .sign-up-link {
    margin-left: 5px;
    font-size: 12px;
    text-decoration: underline;
    text-decoration-color: #00b14f;
    color: #00b14f;
    cursor: pointer;
    font-weight: 800;
  }

  .buttons-container {
    width: 100%;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    margin-top: 18px;
    gap: 10px;
  }

  .google-login-button {
    border-radius: 20px;
    box-sizing: border-box;
    padding: 10px 16px;
    box-shadow: rgba(0, 0, 0, 0.08) 0px 4px 16px;
    cursor: pointer;
    display: flex;
    justify-content: center;
    align-items: center;
    font-size: 12px;
    font-weight: 600;
    gap: 8px;
    transition: transform 0.15s ease, box-shadow 0.15s ease;
    user-select: none;
  }

  .google-login-button:hover {
    transform: translateY(-1.5px);
  }


  .google-login-button {
    background-color: var(--bg-card, #ffffff);
    color: var(--text-primary, #0f172a);
    border: 1.5px solid var(--border-color, #cbd5e1);
  }

  .google-icon {
    font-size: 18px;
  }

  .error-alert {
    margin-top: 12px;
    font-size: 12px;
    color: #ef4444;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 12px;
    padding: 10px;
    line-height: 1.4;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .modal-backdrop {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(4px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 99999;
    padding: 16px;
  }

  .modal-content {
    background: var(--bg-card, #ffffff);
    border: 1px solid var(--border-color, #e2e8f0);
    border-radius: 18px;
    padding: 24px;
    width: 340px;
    max-width: 100%;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
  }

  .modal-desc {
    font-size: 12px;
    color: var(--text-secondary, #64748b);
    line-height: 1.5;
    margin-bottom: 14px;
  }

  .modal-cancel-btn {
    padding: 8px 14px;
    border-radius: 12px;
    border: 1px solid var(--border-color, #cbd5e1);
    background: transparent;
    color: var(--text-secondary, #64748b);
    cursor: pointer;
    font-size: 12px;
    font-weight: 600;
  }
`;

export default LoginForm;
