import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { BookOpen, LayoutDashboard, LibraryBig, Users, ScanLine, ClipboardList, LogOut, Menu, X, ShieldCheck, Sparkles, BarChart3, BookmarkPlus, UserRound } from 'lucide-react';
import { get, post, put } from './lib/api';
import { LoginPage, RegisterPage } from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Books from './pages/Books';
import Members from './pages/Members';
import Loans from './pages/Loans';
import ScannerPage from './pages/ScannerPage';
import Recommendations from './pages/Recommendations';
import Reports from './pages/Reports';
import Reservations from './pages/Reservations';
import Profile from './pages/Profile';
import './style.css';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
function AuthProvider({ children }) {
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem('libraqr_user') || 'null'); } catch { return null; } });
  const [loading, setLoading] = useState(!!localStorage.getItem('libraqr_token'));
  const saveSession = useCallback((result) => {
    if (result?.token && result?.user) {
      localStorage.setItem('libraqr_token', result.token);
      localStorage.setItem('libraqr_user', JSON.stringify(result.user));
      setUser(result.user);
    }
    return result;
  }, []);
  const logout = useCallback(() => { localStorage.removeItem('libraqr_token'); localStorage.removeItem('libraqr_user'); setUser(null); }, []);
  useEffect(() => {
    const fn = () => logout(); window.addEventListener('libraqr-unauthorized', fn);
    if (localStorage.getItem('libraqr_token')) get('/auth/me').then(u => { setUser(u); localStorage.setItem('libraqr_user', JSON.stringify(u)); }).catch(logout).finally(() => setLoading(false));
    return () => window.removeEventListener('libraqr-unauthorized', fn);
  }, [logout]);
  const login = async (email, password) => saveSession(await post('/auth/login', { email, password }));
  const register = async (payload) => saveSession(await post('/auth/register', payload));
  const updateProfile = async (payload) => saveSession({ user: await put('/auth/profile', payload), token: localStorage.getItem('libraqr_token') });
  return <AuthContext.Provider value={{ user, login, register, updateProfile, logout }}>{loading ? <div className="full-center"><div className="spinner"/>Đang kiểm tra phiên đăng nhập...</div> : children}</AuthContext.Provider>;
}
const nav = [{to:'/', label:'Tổng quan', icon:LayoutDashboard},{to:'/books',label:'Kho sách',icon:BookOpen},{to:'/recommendations',label:'AI gợi ý sách',icon:Sparkles},{to:'/reservations',label:'Đặt trước',icon:BookmarkPlus},{to:'/loans',label:'Phiếu mượn',icon:ClipboardList},{to:'/profile',label:'Tài khoản',icon:UserRound},{to:'/members',label:'Thành viên',icon:Users,admin:true},{to:'/scanner',label:'Quét QR mượn / trả',icon:ScanLine,admin:true},{to:'/reports',label:'Báo cáo',icon:BarChart3,admin:true}];
function Shell() {
  const { user, logout } = useAuth(); const [opened,setOpened] = useState(false); const isAdmin = user?.role === 'Admin'; const location = useLocation(); const currentPage = ({'/':'Tổng quan','/books':'Kho sách','/recommendations':'AI gợi ý sách','/reservations':'Đặt trước','/profile':'Tài khoản','/members':'Thành viên','/scanner':'Quét QR mượn / trả','/loans':'Phiếu mượn / trả','/reports':'Báo cáo'})[location.pathname] || 'Thư viện';
  const items = nav.filter(x=>!x.admin||isAdmin);
  const mobileQuickNav = items.filter(x => ['/', '/books', '/recommendations', isAdmin ? '/scanner' : '/loans'].includes(x.to));
  return <div className="shell"><div className={'overlay '+(opened?'show':'')} onClick={()=>setOpened(false)}/><aside className={'sidebar '+(opened?'open':'')}><div className="sidebar-top"><div className="brand-inline"><span className="brand-icon"><LibraryBig size={23}/></span><span>Libra<span className="brand-accent">QR</span></span></div><button className="icon-btn mobile-only" onClick={()=>setOpened(false)}><X size={20}/></button></div><p className="nav-caption">QUẢN LÝ THƯ VIỆN</p><nav>{items.map(x=><NavLink key={x.to} to={x.to} end={x.to==='/'} onClick={()=>setOpened(false)} className={({isActive})=>'nav-link '+(isActive?'active':'')}><x.icon size={19}/>{x.label}</NavLink>)}</nav><div className="sidebar-bottom"><div className="sidebar-tip"><ShieldCheck size={19}/><div><b>{isAdmin?'Thủ thư quản lý':'Tài khoản thành viên'}</b><small>{isAdmin?'Quét QR để xử lý mượn/trả':'Tra cứu sách và lịch sử của bạn'}</small></div></div><button className="nav-link logout" onClick={logout}><LogOut size={19}/>Đăng xuất</button></div></aside><div className="main-area"><header className="topbar"><div className="top-left"><button className="icon-btn mobile-only" aria-label="Mở menu" onClick={()=>setOpened(true)}><Menu size={22}/></button><span className="mobile-page-title mobile-only">{currentPage}</span><span className="top-crumb">LibraQR <span>/</span> <b>{currentPage}</b></span></div><div className="top-right"><span className="online-dot"/><span className="online-label">Hệ thống hoạt động</span><div className="user-chip"><span className="avatar">{user?.fullName?.[0]?.toUpperCase()||'U'}</span><div><b>{user?.fullName}</b><small>{isAdmin?'Quản trị viên':'Thành viên'}</small></div></div></div></header><main className="main-content"><Outlet/></main></div><nav className="mobile-bottom-nav" aria-label="Điều hướng nhanh">{mobileQuickNav.map(x=><NavLink key={x.to} to={x.to} end={x.to==='/'} className={({isActive})=>'mobile-nav-item '+(isActive?'active':'')}><x.icon size={19}/><span>{x.to==='/scanner'?'Quét QR':x.to==='/recommendations'?'AI gợi ý':x.label}</span></NavLink>)}</nav></div>;
}
function RequireLogin(){ const {user}=useAuth();return user?<Shell/>:<Navigate to="/login" replace/>; }
function RequireAdmin({children}){const {user}=useAuth();return user?.role==='Admin'?children:<Navigate to="/" replace/>;}
function App(){return <BrowserRouter><AuthProvider><Routes><Route path="/login" element={<LoginPage/>}/><Route path="/register" element={<RegisterPage/>}/><Route element={<RequireLogin/>}><Route index element={<Dashboard/>}/><Route path="books" element={<Books/>}/><Route path="recommendations" element={<Recommendations/>}/><Route path="reservations" element={<Reservations/>}/><Route path="profile" element={<Profile/>}/><Route path="members" element={<RequireAdmin><Members/></RequireAdmin>}/><Route path="scanner" element={<RequireAdmin><ScannerPage/></RequireAdmin>}/><Route path="loans" element={<Loans/>}/><Route path="reports" element={<RequireAdmin><Reports/></RequireAdmin>}/></Route><Route path="*" element={<Navigate to="/" replace/>}/></Routes></AuthProvider></BrowserRouter>}
createRoot(document.getElementById('root')).render(<App/>);
