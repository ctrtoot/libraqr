import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  LibraryBig,
  Lock,
  Mail,
  Phone,
  QrCode,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../main';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AuthInput({ label, icon: Icon, rightSlot, hint, ...props }) {
  return (
    <div className="auth-field">
      <label>{label}</label>
      <div className="auth-input-wrap">
        {Icon && <Icon size={17} className="auth-input-icon" />}
        <input {...props} />
        {rightSlot}
      </div>
      {hint && <small className="auth-hint">{hint}</small>}
    </div>
  );
}

function PasswordInput({ label, value, onChange, shown, onToggle, ...props }) {
  return (
    <AuthInput
      label={label}
      icon={Lock}
      type={shown ? 'text' : 'password'}
      value={value}
      onChange={onChange}
      rightSlot={
        <button
          type="button"
          className="eye-btn"
          onClick={onToggle}
          aria-label={shown ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          title={shown ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        >
          {shown ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      }
      {...props}
    />
  );
}

function AuthLayout({ mode, title, subtitle, children }) {
  const isLogin = mode === 'login';
  return (
    <div className="login-bg">
      <div className="login-illustration">
        <div className="login-mark"><LibraryBig size={36} /></div>
        <h1>
          {isLogin ? (
            <>Thư viện gọn gàng.<br />Mượn trả thật dễ dàng.</>
          ) : (
            <>Tham gia thư viện.<br />Khám phá kho sách số.</>
          )}
        </h1>
        <p>
          {isLogin
            ? 'Quản lý từng cuốn sách bằng mã QR, theo dõi phiếu mượn và hạn trả tập trung trong một hệ thống.'
            : 'Tạo tài khoản thành viên miễn phí để tra cứu sách sẵn có và theo dõi lịch sử mượn trả của bạn.'}
        </p>

        <div className="auth-features">
          <div className="auth-feature">
            <QrCode size={18} />
            <div>
              <b>Định danh từng bản sách</b>
              <small>Mỗi cuốn sách có mã QR riêng để quét mượn/trả nhanh.</small>
            </div>
          </div>
          <div className="auth-feature">
            <ShieldCheck size={18} />
            <div>
              <b>Phân quyền rõ ràng</b>
              <small>Thủ thư quản lý kho & giao dịch; thành viên theo dõi lịch sử cá nhân.</small>
            </div>
          </div>
        </div>

        <div className="login-ornament"><BookOpen size={140} strokeWidth={1} /></div>
      </div>

      <div className="login-side">
        <div className="login-card">
          <div className="brand-inline">
            <span className="brand-icon"><LibraryBig size={24} /></span>
            <span>Libra<span className="brand-accent">QR</span></span>
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Chuyển đổi đăng nhập và đăng ký">
            <Link to="/login" className={`auth-tab ${isLogin ? 'active' : ''}`} role="tab" aria-selected={isLogin}>
              Đăng nhập
            </Link>
            <Link to="/register" className={`auth-tab ${!isLogin ? 'active' : ''}`} role="tab" aria-selected={!isLogin}>
              Đăng ký
            </Link>
          </div>

          <div className="auth-heading">
            <h2>{title}</h2>
            <p className="muted">{subtitle}</p>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}

function useSlowBackendNotice(busy) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) { setSlow(false); return; }
    const timer = setTimeout(() => setSlow(true), 3500);
    return () => clearTimeout(timer);
  }, [busy]);
  return slow;
}

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(() => location.state?.email || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(() => location.state?.notice || '');
  const slowNotice = useSlowBackendNotice(busy);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!EMAIL_REGEX.test(cleanEmail)) return setError('Vui lòng nhập địa chỉ email hợp lệ.');
    if (!password) return setError('Vui lòng nhập mật khẩu.');

    setBusy(true);
    setError('');
    setNotice('');
    try {
      await login(cleanEmail, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const fillDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
  };

  return (
    <AuthLayout mode="login" title="Chào mừng trở lại" subtitle="Đăng nhập để tiếp tục vào hệ thống thư viện">
      <form className="auth-form" onSubmit={submit} noValidate>
        {notice && <div className="alert success"><CheckCircle2 size={17} /><span>{notice}</span></div>}
        {error && <div className="alert error"><AlertCircle size={17} /><span>{error}</span></div>}
        {slowNotice && (
          <div className="alert info">
            <div className="spinner tiny-spin" />
            <span>Máy chủ Backend đang khởi động từ trạng thái nghỉ (có thể mất 20–50 giây), vui lòng đợi...</span>
          </div>
        )}

        <AuthInput
          label="Email"
          icon={Mail}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@example.com"
          autoComplete="email"
          required
        />

        <PasswordInput
          label="Mật khẩu"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          shown={showPassword}
          onToggle={() => setShowPassword((v) => !v)}
          placeholder="Nhập mật khẩu"
          autoComplete="current-password"
          required
        />

        <button className="btn primary wide big" disabled={busy}>
          {busy ? 'Đang đăng nhập...' : <>Đăng nhập <ArrowRight size={17} /></>}
        </button>

        <p className="auth-switch">
          Chưa có tài khoản? <Link to="/register">Đăng ký thành viên ngay</Link>
        </p>

        <div className="demo-accounts">
          <b>Điền nhanh demo</b>
          <button type="button" onClick={() => fillDemo('admin@libraqr.local', 'Admin@123456')}>Admin</button>
          <button type="button" onClick={() => fillDemo('member@libraqr.local', 'Member@123456')}>Thành viên</button>
        </div>
        <small className="muted">Tài khoản demo dùng để trải nghiệm nhanh trên môi trường thử nghiệm.</small>
      </form>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const slowNotice = useSlowBackendNotice(busy);

  if (user) return <Navigate to="/" replace />;

  const hasMinLen = form.password.length >= 8;
  const passwordsMatch = form.confirmPassword.length > 0 && form.password === form.confirmPassword;

  const submit = async (e) => {
    e.preventDefault();
    const fullName = form.fullName.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();

    if (!fullName) return setError('Vui lòng nhập họ và tên.');
    if (fullName.length > 200) return setError('Họ và tên tối đa 200 ký tự.');
    if (!EMAIL_REGEX.test(email)) return setError('Vui lòng nhập địa chỉ email hợp lệ.');
    if (phone.length > 30) return setError('Số điện thoại tối đa 30 ký tự.');
    if (form.password.length < 8) return setError('Mật khẩu phải có ít nhất 8 ký tự.');
    if (form.password !== form.confirmPassword) return setError('Xác nhận mật khẩu không khớp.');

    setBusy(true);
    setError('');
    try {
      const result = await register({
        fullName,
        email,
        phone: phone || null,
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      if (result?.token) {
        navigate('/', { replace: true });
      } else {
        navigate('/login', {
          replace: true,
          state: { email, notice: 'Đăng ký thành công! Vui lòng đăng nhập bằng tài khoản vừa tạo.' },
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout mode="register" title="Tạo tài khoản mới" subtitle="Đăng ký tài khoản thành viên thư viện LibraQR">
      <form className="auth-form" onSubmit={submit} noValidate>
        {error && <div className="alert error"><AlertCircle size={17} /><span>{error}</span></div>}
        {slowNotice && (
          <div className="alert info">
            <div className="spinner tiny-spin" />
            <span>Máy chủ Backend đang khởi động từ trạng thái nghỉ (có thể mất 20–50 giây), vui lòng đợi...</span>
          </div>
        )}

        <AuthInput
          label="Họ và tên *"
          icon={UserRound}
          value={form.fullName}
          onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          placeholder="Nguyễn Văn A"
          maxLength={200}
          autoComplete="name"
          required
        />

        <div className="auth-row-2">
          <AuthInput
            label="Email *"
            icon={Mail}
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="name@example.com"
            autoComplete="email"
            required
          />
          <AuthInput
            label="Số điện thoại"
            icon={Phone}
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="0901234567"
            maxLength={30}
            autoComplete="tel"
          />
        </div>

        <PasswordInput
          label="Mật khẩu *"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          shown={showPassword}
          onToggle={() => setShowPassword((v) => !v)}
          placeholder="Tối thiểu 8 ký tự"
          minLength={8}
          autoComplete="new-password"
          required
        />

        <PasswordInput
          label="Xác nhận mật khẩu *"
          value={form.confirmPassword}
          onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
          shown={showConfirm}
          onToggle={() => setShowConfirm((v) => !v)}
          placeholder="Nhập lại mật khẩu"
          minLength={8}
          autoComplete="new-password"
          required
        />

        <div className="password-checks" aria-live="polite">
          <span className={`pw-rule ${hasMinLen ? 'ok' : ''}`}>
            <CheckCircle2 size={14} /> Ít nhất 8 ký tự
          </span>
          <span className={`pw-rule ${passwordsMatch ? 'ok' : ''}`}>
            <CheckCircle2 size={14} /> Mật khẩu xác nhận khớp
          </span>
        </div>

        <button className="btn primary wide big" disabled={busy}>
          {busy ? 'Đang tạo tài khoản...' : <>Tạo tài khoản <ArrowRight size={17} /></>}
        </button>

        <p className="auth-switch">
          Đã có tài khoản? <Link to="/login">Đăng nhập ngay</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
