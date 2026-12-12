import React, { useMemo, useState } from 'react';
import {
  Bell, CalendarClock, CheckCircle2, Clock3, Eye, EyeOff, Hash,
  KeyRound, LockKeyhole, Mail, Phone, RefreshCw, Save, ShieldCheck,
  UserRound
} from 'lucide-react';
import { get } from '../lib/api';
import { useAuth } from '../main';
import { Empty, Loading, Notice, PageHead, Pill } from '../components/UI';

const initialsFromName = (name = '') => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'U';
  return (parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : parts[0].slice(0, 2)).toUpperCase();
};

const formatDateTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  }).format(date);
};

function PasswordField({ id, label, value, onChange, visible, onToggle, autoComplete, hint }) {
  return (
    <div className="field profile-field">
      <label htmlFor={id}>{label}</label>
      <div className="profile-password-input">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          minLength={id === 'profile-current-password' ? undefined : 8}
        />
        <button
          className="profile-visibility-btn"
          type="button"
          onClick={onToggle}
          aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          title={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {hint ? <small className="profile-field-hint">{hint}</small> : null}
    </div>
  );
}

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || ''
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '', newPassword: '', confirmNewPassword: ''
  });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [notifications, setNotifications] = useState(null);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [showPasswords, setShowPasswords] = useState({ current: false, next: false, confirm: false });

  const initials = useMemo(() => initialsFromName(user?.fullName), [user?.fullName]);
  const isAdmin = user?.role === 'Admin';
  const passwordStrength = useMemo(() => {
    const value = passwordForm.newPassword;
    if (!value) return { score: 0, label: 'Chưa nhập mật khẩu', tone: 'empty' };
    let score = 0;
    if (value.length >= 8) score += 1;
    if (value.length >= 12) score += 1;
    if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
    if (/\d/.test(value)) score += 1;
    if (/[^A-Za-z0-9]/.test(value)) score += 1;
    if (score <= 2) return { score, label: 'Mật khẩu còn yếu', tone: 'weak' };
    if (score <= 3) return { score, label: 'Mật khẩu trung bình', tone: 'medium' };
    return { score, label: 'Mật khẩu tốt', tone: 'strong' };
  }, [passwordForm.newPassword]);

  const saveProfile = async (event) => {
    event.preventDefault();
    setBusy('profile'); setError(''); setSuccess('');
    try {
      const result = await updateProfile({ fullName: profileForm.fullName, phone: profileForm.phone });
      setProfileForm({ fullName: result.user?.fullName || profileForm.fullName, phone: result.user?.phone || '' });
      setSuccess(result.message || 'Đã cập nhật thông tin cá nhân.');
    } catch (err) {
      setError(err.message || 'Không thể cập nhật hồ sơ.');
    } finally {
      setBusy('');
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setError(''); setSuccess('');
    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmNewPassword) {
      setError('Vui lòng nhập đầy đủ ba trường mật khẩu.');
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      setError('Mật khẩu mới phải có ít nhất 8 ký tự.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmNewPassword) {
      setError('Xác nhận mật khẩu mới không khớp.');
      return;
    }
    setBusy('password');
    try {
      const result = await updateProfile({
        fullName: profileForm.fullName,
        phone: profileForm.phone,
        ...passwordForm
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      setShowPasswords({ current: false, next: false, confirm: false });
      setSuccess(result.message || 'Đã đổi mật khẩu thành công.');
    } catch (err) {
      setError(err.message || 'Không thể đổi mật khẩu.');
    } finally {
      setBusy('');
    }
  };

  const loadNotifications = async () => {
    setLoadingNotes(true);
    setError('');
    try {
      const result = await get('/notifications?take=30');
      setNotifications(Array.isArray(result) ? result : []);
    } catch (err) {
      setError(err.message || 'Không thể tải thông báo.');
    } finally {
      setLoadingNotes(false);
    }
  };

  return (
    <div className="profile-page">
      <PageHead
        eyebrow="TÀI KHOẢN CÁ NHÂN"
        title="Hồ sơ của tôi"
        description="Quản lý thông tin cá nhân, bảo mật và thông báo của tài khoản."
      />

      <Notice message={error} onClose={() => setError('')} />
      <Notice message={success} type="success" onClose={() => setSuccess('')} />

      <section className="profile-hero card" aria-label="Tổng quan tài khoản">
        <div className="profile-hero-main">
          <div className="profile-avatar" aria-hidden="true">{initials}</div>
          <div className="profile-identity">
            <span className="profile-overline">TÀI KHOẢN LIBRAQR</span>
            <h2>{user?.fullName || 'Người dùng'}</h2>
            <div className="profile-email"><Mail size={14} />{user?.email || 'Chưa có email'}</div>
            <div className="profile-badges">
              <Pill status={isAdmin ? 'Borrowed' : 'Available'}>{isAdmin ? 'Quản trị viên' : 'Thành viên'}</Pill>
              <span className="profile-session"><span /> Tài khoản đang đăng nhập</span>
            </div>
          </div>
        </div>
        <div className="profile-account-meta">
          <div className="profile-meta-item">
            <span><Hash size={14} /> Mã tài khoản</span>
            <b>{user?.id ? `#${user.id}` : '—'}</b>
          </div>
          <div className="profile-meta-item">
            <span><ShieldCheck size={14} /> Vai trò</span>
            <b>{isAdmin ? 'Admin' : 'Member'}</b>
          </div>
        </div>
      </section>

      <div className="profile-content-grid">
        <section className="card profile-panel">
          <div className="profile-panel-head">
            <div className="profile-panel-icon profile-icon-violet"><UserRound size={19} /></div>
            <div>
              <h2>Thông tin cá nhân</h2>
              <p>Email đăng nhập được giữ cố định để bảo vệ tài khoản.</p>
            </div>
          </div>
          <form className="profile-form" onSubmit={saveProfile}>
            <div className="field profile-field">
              <label htmlFor="profile-full-name">Họ và tên *</label>
              <input
                id="profile-full-name"
                required
                maxLength={200}
                value={profileForm.fullName}
                onChange={(event) => setProfileForm({ ...profileForm, fullName: event.target.value })}
                autoComplete="name"
              />
            </div>
            <div className="field profile-field">
              <label htmlFor="profile-email">Email</label>
              <div className="profile-readonly-input"><Mail size={16} /><input id="profile-email" disabled value={user?.email || ''} /></div>
              <small className="profile-field-hint">Liên hệ quản trị viên nếu cần thay đổi email.</small>
            </div>
            <div className="field profile-field">
              <label htmlFor="profile-phone">Số điện thoại</label>
              <div className="profile-readonly-input"><Phone size={16} /><input id="profile-phone" maxLength={30} value={profileForm.phone} onChange={(event) => setProfileForm({ ...profileForm, phone: event.target.value })} autoComplete="tel" placeholder="Chưa cập nhật" /></div>
            </div>
            <div className="profile-form-footer">
              <span className="profile-save-note">Thông tin sẽ được cập nhật trong hồ sơ của bạn.</span>
              <button className="btn primary" type="submit" disabled={!!busy}>
                <Save size={16} />{busy === 'profile' ? 'Đang lưu...' : 'Lưu thông tin'}
              </button>
            </div>
          </form>
        </section>

        <section className="card profile-panel">
          <div className="profile-panel-head">
            <div className="profile-panel-icon profile-icon-blue"><LockKeyhole size={19} /></div>
            <div>
              <h2>Bảo mật tài khoản</h2>
              <p>Đổi mật khẩu định kỳ để bảo vệ tài khoản.</p>
            </div>
          </div>
          <form className="profile-form" onSubmit={changePassword}>
            <PasswordField
              id="profile-current-password" label="Mật khẩu hiện tại"
              value={passwordForm.currentPassword}
              onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })}
              visible={showPasswords.current}
              onToggle={() => setShowPasswords({ ...showPasswords, current: !showPasswords.current })}
              autoComplete="current-password"
            />
            <PasswordField
              id="profile-new-password" label="Mật khẩu mới"
              value={passwordForm.newPassword}
              onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })}
              visible={showPasswords.next}
              onToggle={() => setShowPasswords({ ...showPasswords, next: !showPasswords.next })}
              autoComplete="new-password"
              hint="Tối thiểu 8 ký tự. Nên kết hợp chữ hoa, chữ thường, số và ký tự đặc biệt."
            />
            {passwordForm.newPassword ? (
              <div className={`profile-strength ${passwordStrength.tone}`} aria-live="polite">
                <div className="profile-strength-bars">
                  {[1, 2, 3, 4, 5].map((item) => <span key={item} className={item <= passwordStrength.score ? 'filled' : ''} />)}
                </div>
                <small>{passwordStrength.label}</small>
              </div>
            ) : null}
            <PasswordField
              id="profile-confirm-password" label="Xác nhận mật khẩu mới"
              value={passwordForm.confirmNewPassword}
              onChange={(event) => setPasswordForm({ ...passwordForm, confirmNewPassword: event.target.value })}
              visible={showPasswords.confirm}
              onToggle={() => setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })}
              autoComplete="new-password"
            />
            <div className="profile-security-note"><ShieldCheck size={16} /><span>Mật khẩu được xử lý và lưu dưới dạng mã băm ở máy chủ.</span></div>
            <div className="profile-form-footer">
              <span className="profile-save-note">Không cần đổi thì để trống.</span>
              <button className="btn primary" type="submit" disabled={!!busy}>
                <KeyRound size={16} />{busy === 'password' ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
              </button>
            </div>
          </form>
        </section>
      </div>

      <section className="card profile-notifications">
        <div className="profile-panel-head profile-notifications-head">
          <div className="profile-panel-icon profile-icon-amber"><Bell size={19} /></div>
          <div className="profile-notification-title">
            <h2>Thông báo tài khoản</h2>
            <p>Thông báo liên quan đến phiếu mượn và hoạt động thư viện.</p>
          </div>
          <button className="btn secondary tiny" type="button" onClick={loadNotifications} disabled={loadingNotes}>
            <RefreshCw size={14} className={loadingNotes ? 'spin' : ''} />
            {loadingNotes ? 'Đang tải...' : notifications === null ? 'Tải thông báo' : 'Làm mới'}
          </button>
        </div>
        <div className="profile-notification-body">
          {loadingNotes ? <Loading text="Đang tải thông báo..." /> : notifications === null ? (
            <div className="profile-notification-empty"><CalendarClock size={23} /><span>Nhấn “Tải thông báo” để xem các cập nhật mới nhất.</span></div>
          ) : notifications.length === 0 ? (
            <Empty title="Chưa có thông báo" description="Khi có cập nhật liên quan đến tài khoản, thông báo sẽ xuất hiện tại đây." icon={Bell} />
          ) : (
            <div className="profile-notification-list">
              {notifications.map((notification) => (
                <article className="profile-notification-item" key={notification.id}>
                  <div className="profile-notification-symbol"><Bell size={16} /></div>
                  <div className="profile-notification-copy">
                    <div className="profile-notification-topline">
                      <b>{notification.subject || 'Thông báo LibraQR'}</b>
                      <span>{notification.channel === 'Email' ? 'Email' : 'Hệ thống'}</span>
                    </div>
                    <p>{notification.message}</p>
                    <small><Clock3 size={12} />{formatDateTime(notification.createdAtUtc)}</small>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
