import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, NavLink, Outlet, Route, Routes, useNavigate, useLocation } from 'react-router-dom';
import { BookOpen, LayoutDashboard, LibraryBig, Users, ScanLine, ClipboardList, LogOut, Menu, X, Search, ShieldCheck, UserRound, Bell } from 'lucide-react';
import { get, post } from './lib/api';
import Dashboard from './pages/Dashboard';
import Books from './pages/Books';
import Members from './pages/Members';
import Loans from './pages/Loans';
import ScannerPage from './pages/ScannerPage';
import './style.css';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
function AuthProvider({ children }) {
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem('libraqr_user') || 'null'); } catch { return null; } });
  const [loading, setLoading] = useState(!!localStorage.getItem('libraqr_token'));
  const logout = useCallback(() => { localStorage.removeItem('libraqr_token'); localStorage.removeItem('libraqr_user'); setUser(null); }, []);
  useEffect(() => {
    const fn = () => logout(); window.addEventListener('libraqr-unauthorized', fn);
    if (localStorage.getItem('libraqr_token')) get('/auth/me').then(u => { setUser(u); localStorage.setItem('libraqr_user', JSON.stringify(u)); }).catch(logout).finally(() => setLoading(false));
    return () => window.removeEventListener('libraqr-unauthorized', fn);
  }, [logout]);
  const login = async (email, password) => { const result = await post('/auth/login', { email, password }); localStorage.setItem('libraqr_token', result.token); localStorage.setItem('libraqr_user', JSON.stringify(result.user)); setUser(result.user); };
  return <AuthContext.Provider value={{ user, login, logout }}>{loading ? <div className="full-center"><div className="spinner"/>Đang kiểm tra phiên đăng nhập...</div> : children}</AuthContext.Provider>;
}
function Login() {
  const { login } = useAuth(); const navigate = useNavigate();
  const [email, setEmail] = useState('admin@libraqr.local'); const [password, setPassword] = useState('Admin@123456');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const submit = async e => { e.preventDefault(); setBusy(true); setError(''); try { await login(email, password); navigate('/'); } catch(e) { setError(e.message); } finally { setBusy(false); } };
  return <div className="login-bg"><div className="login-illustration"><div className="login-mark"><LibraryBig size={38}/></div><h1>Thư viện gọn gàng.<br/>Mượn trả thật dễ dàng.</h1><p>Quản lý từng cuốn sách bằng mã QR, mọi giao dịch tập trung trong một hệ thống.</p><div className="login-ornament"><BookOpen size={150} strokeWidth={1}/></div></div><div className="login-side"><form className="login-card" onSubmit={submit}><div className="brand-inline"><span className="brand-icon"><LibraryBig size={24}/></span><span>Libra<span className="brand-accent">QR</span></span></div><h2>Chào mừng trở lại 👋</h2><p className="muted">Đăng nhập để quản lý thư viện của bạn</p>{error && <div className="alert error">{error}</div>}<label>Email</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="name@example.com"/><label>Mật khẩu</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/><button className="btn primary wide" disabled={busy}>{busy ? 'Đang đăng nhập...' : 'Đăng nhập'}</button><p className="auth-switch">Chưa có tài khoản? <Link to="/register">Đăng ký ngay</Link></p><div className="demo-accounts"><b>Tài khoản demo</b><button type="button" onClick={()=>{setEmail('admin@libraqr.local');setPassword('Admin@123456');}}>Admin</button><button type="button" onClick={()=>{setEmail('member@libraqr.local');setPassword('Member@123456');}}>Thành viên</button></div><small className="muted">Chỉ dùng tài khoản demo trong môi trường phát triển.</small></form></div></div>;
}
function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName:'', email:'', password:'', confirmPassword:'' });
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const submit = async e => { e.preventDefault(); if (form.password !== form.confirmPassword) return setError('Xác nhận mật khẩu không khớp.'); setBusy(true); setError(''); try { await post('/auth/register', form); navigate('/login'); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  return <div className="login-bg"><div className="login-illustration"><div className="login-mark"><LibraryBig size={38}/></div><h1>Tham gia thư viện.<br/>Khám phá sách hay.</h1><p>Tạo tài khoản thành viên để theo dõi lịch sử mượn và tra cứu kho sách.</p><div className="login-ornament"><BookOpen size={150} strokeWidth={1}/></div></div><div className="login-side"><form className="login-card" onSubmit={submit}><div className="brand-inline"><span className="brand-icon"><LibraryBig size={24}/></span><span>Libra<span className="brand-accent">QR</span></span></div><h2>Tạo tài khoản</h2><p className="muted">Đăng ký tài khoản thành viên mới</p>{error && <div className="alert error">{error}</div>}<label>Họ tên</label><input value={form.fullName} onChange={e=>setForm({...form,fullName:e.target.value})} required maxLength="200" autoComplete="name"/><label>Email</label><input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required autoComplete="email"/><label>Mật khẩu</label><input type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} required minLength="8" autoComplete="new-password"/><label>Xác nhận mật khẩu</label><input type="password" value={form.confirmPassword} onChange={e=>setForm({...form,confirmPassword:e.target.value})} required minLength="8" autoComplete="new-password"/><button className="btn primary wide" disabled={busy}>{busy ? 'Đang tạo tài khoản...' : 'Đăng ký'}</button><p className="auth-switch">Đã có tài khoản? <Link to="/login">Quay lại đăng nhập</Link></p></form></div></div>;
}
const nav = [{to:'/', label:'Tổng quan', icon:LayoutDashboard},{to:'/books',label:'Kho sách',icon:BookOpen},{to:'/members',label:'Thành viên',icon:Users,admin:true},{to:'/scanner',label:'Quét QR mượn / trả',icon:ScanLine,admin:true},{to:'/loans',label:'Phiếu mượn',icon:ClipboardList}];
function Shell() {
  const { user, logout } = useAuth(); const [opened,setOpened] = useState(false); const isAdmin = user?.role === 'Admin'; const location = useLocation(); const currentPage = ({'/':'Tổng quan','/books':'Kho sách','/members':'Thành viên','/scanner':'Quét QR mượn / trả','/loans':'Phiếu mượn / trả'})[location.pathname] || 'Thư viện';
  const items = nav.filter(x=>!x.admin||isAdmin);
  return <div className="shell"><div className={'overlay '+(opened?'show':'')} onClick={()=>setOpened(false)}/><aside className={'sidebar '+(opened?'open':'')}><div className="sidebar-top"><div className="brand-inline"><span className="brand-icon"><LibraryBig size={23}/></span><span>Libra<span className="brand-accent">QR</span></span></div><button className="icon-btn mobile-only" onClick={()=>setOpened(false)}><X size={20}/></button></div><p className="nav-caption">QUẢN LÝ THƯ VIỆN</p><nav>{items.map(x=><NavLink key={x.to} to={x.to} end={x.to==='/'} onClick={()=>setOpened(false)} className={({isActive})=>'nav-link '+(isActive?'active':'')}><x.icon size={19}/>{x.label}</NavLink>)}</nav><div className="sidebar-bottom"><div className="sidebar-tip"><ShieldCheck size={19}/><div><b>{isAdmin?'Thủ thư quản lý':'Tài khoản thành viên'}</b><small>{isAdmin?'Quét QR để xử lý mượn/trả':'Tra cứu sách và lịch sử của bạn'}</small></div></div><button className="nav-link logout" onClick={logout}><LogOut size={19}/>Đăng xuất</button></div></aside><div className="main-area"><header className="topbar"><div className="top-left"><button className="icon-btn mobile-only" onClick={()=>setOpened(true)}><Menu size={22}/></button><span className="top-crumb">LibraQR <span>/</span> <b>{currentPage}</b></span></div><div className="top-right"><span className="online-dot"/><span className="online-label">Hệ thống hoạt động</span><div className="user-chip"><span className="avatar">{user?.fullName?.[0]?.toUpperCase()||'U'}</span><div><b>{user?.fullName}</b><small>{isAdmin?'Quản trị viên':'Thành viên'}</small></div></div></div></header><main className="main-content"><Outlet/></main></div></div>;
}
function RequireLogin(){ const {user}=useAuth();return user?<Shell/>:<Navigate to="/login" replace/>; }
function RequireAdmin({children}){const {user}=useAuth();return user?.role==='Admin'?children:<Navigate to="/" replace/>;}
function App(){return <BrowserRouter><AuthProvider><Routes><Route path="/login" element={<Login/>}/><Route path="/register" element={<Register/>}/><Route element={<RequireLogin/>}><Route index element={<Dashboard/>}/><Route path="books" element={<Books/>}/><Route path="members" element={<RequireAdmin><Members/></RequireAdmin>}/><Route path="scanner" element={<RequireAdmin><ScannerPage/></RequireAdmin>}/><Route path="loans" element={<Loans/>}/></Route><Route path="*" element={<Navigate to="/" replace/>}/></Routes></AuthProvider></BrowserRouter>}
createRoot(document.getElementById('root')).render(<App/>);
