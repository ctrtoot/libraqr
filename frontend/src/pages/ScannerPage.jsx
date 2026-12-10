import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Camera,
  Keyboard,
  ScanLine,
  RotateCcw,
  CheckCircle2,
  BookOpen,
  UserRound,
  CalendarDays,
  ImageUp,
  ArrowLeftRight,
  Search,
  Clock,
} from 'lucide-react';
import { get, post, statusVN } from '../lib/api';
import { Notice, PageHead, Pill } from '../components/UI';

export default function ScannerPage() {
  const [searchParams] = useSearchParams();
  const initialCode = (searchParams.get('code') || '').trim().toUpperCase();

  const [mode, setMode] = useState('borrow');
  const [code, setCode] = useState(initialCode);
  const [camera, setCamera] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [copy, setCopy] = useState(null);
  const [members, setMembers] = useState([]);
  const [memberFilter, setMemberFilter] = useState('');
  const [memberId, setMemberId] = useState('');
  const [days, setDays] = useState(14);
  const [busy, setBusy] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [recentActions, setRecentActions] = useState([]);

  const qrRef = useRef(null);
  const scannedRef = useRef(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    get('/members')
      .then((list) => {
        const active = list.filter((m) => m.isActive);
        setMembers(active);
        if (active.length) setMemberId(String(active[0].id));
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!camera) return;
    let cancelled = false;
    let scanner;
    scannedRef.current = false;
    (async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (cancelled) return;
        scanner = new Html5Qrcode('camera-reader');
        qrRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 230, height: 230 } },
          (text) => {
            if (scannedRef.current) return;
            scannedRef.current = true;
            setCode(text.trim().toUpperCase());
            setCamera(false);
          },
          () => {}
        );
      } catch (e) {
        if (!cancelled) {
          setCameraError(`Không thể bật camera. Cần HTTPS/localhost và quyền truy cập camera. ${e.message}`);
          setCamera(false);
        }
      }
    })();
    return () => {
      cancelled = true;
      if (scanner) {
        scanner.stop().catch(() => {}).finally(() => scanner.clear().catch(() => {}));
      }
      qrRef.current = null;
    };
  }, [camera]);

  useEffect(() => {
    setCopy(null);
    if (!code.trim()) return;
    const timeout = setTimeout(() => {
      get(`/copies/lookup/${encodeURIComponent(code.trim())}`)
        .then((res) => {
          setCopy(res);
          setError('');
        })
        .catch((e) => setError(e.message));
    }, 220);
    return () => clearTimeout(timeout);
  }, [code]);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCameraError('');
    setError('');
    setSuccess('');
    setScanBusy(true);
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const scanner = new Html5Qrcode('qr-file-reader');
      const decoded = await scanner.scanFile(file, false);
      await scanner.clear().catch(() => {});
      setCode(String(decoded).trim().toUpperCase());
    } catch {
      setCameraError('Không đọc được mã QR từ ảnh này. Hãy chọn ảnh rõ nét hơn (hoặc ảnh PNG tải từ mục Mã QR).');
    } finally {
      setScanBusy(false);
    }
  };

  const filteredMembers = members.filter((m) =>
    `${m.fullName} ${m.email} ${m.phone || ''}`.toLowerCase().includes(memberFilter.toLowerCase())
  );

  useEffect(() => {
    if (filteredMembers.length && !filteredMembers.some((m) => String(m.id) === memberId)) {
      setMemberId(String(filteredMembers[0].id));
    }
  }, [memberFilter, filteredMembers, memberId]);

  const submit = async (e) => {
    e.preventDefault();
    if (!copy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const res = mode === 'borrow'
        ? await post('/loans/borrow', { copyCode: copy.code, memberId: Number(memberId), days: Number(days) })
        : await post('/loans/return', { copyCode: copy.code });

      setSuccess(res.message);
      const selectedMember = members.find((m) => String(m.id) === memberId);
      setRecentActions((prev) => [
        {
          id: `${Date.now()}-${copy.code}`,
          mode,
          title: copy.title,
          code: copy.code,
          memberName: mode === 'borrow' ? selectedMember?.fullName : null,
          time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        },
        ...prev.slice(0, 4),
      ]);
      setCode('');
      setCopy(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const wrongModeForCopy =
    copy &&
    ((mode === 'borrow' && copy.status === 'Borrowed') ||
      (mode === 'return' && copy.status === 'Available'));

  return (
    <>
      <PageHead
        eyebrow="QUẢN LÝ GIAO DỊCH"
        title="Quét QR mượn / trả sách"
        description="Quét bằng camera, tải ảnh QR lên hoặc nhập mã thủ công để xử lý mượn trả tức thì."
      />

      <div id="qr-file-reader" style={{ display: 'none' }} />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleImageUpload}
      />

      <div className="scan-layout">
        <div className="card scan-panel">
          <div className="scan-tabs">
            <button
              type="button"
              className={mode === 'borrow' ? 'selected' : ''}
              onClick={() => { setMode('borrow'); setError(''); setSuccess(''); }}
            >
              <BookOpen size={18} /> Mượn sách
            </button>
            <button
              type="button"
              className={mode === 'return' ? 'selected' : ''}
              onClick={() => { setMode('return'); setError(''); setSuccess(''); }}
            >
              <RotateCcw size={18} /> Trả sách
            </button>
          </div>

          <div className="scan-intro">
            <div className="scan-large-icon"><ScanLine size={35} /></div>
            <h2>{mode === 'borrow' ? 'Quét sách để mượn' : 'Quét sách để trả'}</h2>
            <p className="muted">Dùng camera trực tiếp, tải ảnh tem QR hoặc nhập mã LQR bên dưới.</p>
          </div>

          <div className="camera-frame">
            {camera ? (
              <div id="camera-reader" />
            ) : (
              <div className="camera-placeholder">
                <ScanLine size={60} strokeWidth={1.2} />
                <p>Camera chưa bật</p>
              </div>
            )}
          </div>

          <div className="camera-buttons">
            <button
              className="btn primary"
              type="button"
              onClick={() => { setCameraError(''); setCamera((v) => !v); }}
            >
              <Camera size={18} /> {camera ? 'Tắt camera' : 'Bật camera quét QR'}
            </button>
            <button
              className="btn secondary"
              type="button"
              disabled={scanBusy}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImageUp size={18} /> {scanBusy ? 'Đang đọc ảnh...' : 'Quét từ ảnh'}
            </button>
          </div>

          <div className="divider-label"><span>HOẶC NHẬP MÃ QR</span></div>

          <label className="input-icon">
            <Keyboard size={18} />
            <input
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="VD: LQR-ABC123..."
              value={code}
              onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(''); setSuccess(''); }}
            />
          </label>

          <Notice message={cameraError} onClose={() => setCameraError('')} />
        </div>

        <div className="card loan-form-card">
          <h2>Thông tin giao dịch</h2>
          <p className="muted">Kiểm tra thông tin trước khi xác nhận.</p>

          <Notice message={error} onClose={() => setError('')} />
          <Notice message={success} type="success" onClose={() => setSuccess('')} />

          <div className="selected-book">
            {copy ? (
              <>
                <div className="selected-book-icon"><BookOpen size={25} /></div>
                <div>
                  <small className="muted">SÁCH ĐÃ QUÉT</small>
                  <h3>{copy.title}</h3>
                  <p>{copy.author}</p>
                  <small className="mono">{copy.code}</small>
                  <div className="spaced">
                    <Pill status={copy.status}>{statusVN[copy.status] || copy.status}</Pill>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="selected-book-icon muted-icon"><BookOpen size={24} /></div>
                <div>
                  <b>Chưa chọn sách</b>
                  <p className="muted">Vui lòng quét mã QR hoặc nhập mã để tiếp tục.</p>
                </div>
              </>
            )}
          </div>

          {wrongModeForCopy && (
            <div className="smart-switch-banner">
              <span>
                {copy.status === 'Borrowed'
                  ? 'Cuốn sách này đang được mượn.'
                  : 'Cuốn sách này đang có sẵn trong kho.'}
              </span>
              <button
                type="button"
                className="btn tiny secondary"
                onClick={() => setMode(copy.status === 'Borrowed' ? 'return' : 'borrow')}
              >
                <ArrowLeftRight size={14} />
                {copy.status === 'Borrowed' ? 'Chuyển sang Trả sách' : 'Chuyển sang Mượn sách'}
              </button>
            </div>
          )}

          <form className="stack-form" onSubmit={submit}>
            {mode === 'borrow' && (
              <>
                <label><UserRound size={17} /> Người mượn</label>
                {members.length > 4 && (
                  <div className="input-icon compact-search">
                    <Search size={15} />
                    <input
                      placeholder="Lọc nhanh tên hoặc email thành viên..."
                      value={memberFilter}
                      onChange={(e) => setMemberFilter(e.target.value)}
                    />
                  </div>
                )}
                <select value={memberId} onChange={(e) => setMemberId(e.target.value)} disabled={!filteredMembers.length}>
                  {!filteredMembers.length && <option value="">Không tìm thấy thành viên phù hợp</option>}
                  {filteredMembers.map((m) => (
                    <option key={m.id} value={m.id}>{m.fullName} — {m.email}</option>
                  ))}
                </select>

                <label><CalendarDays size={17} /> Thời hạn mượn</label>
                <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
                  <option value={7}>7 ngày</option>
                  <option value={14}>14 ngày</option>
                  <option value={21}>21 ngày</option>
                  <option value={30}>30 ngày</option>
                </select>
              </>
            )}

            <button
              className="btn primary wide big"
              disabled={
                !copy ||
                busy ||
                (mode === 'borrow' && (copy.status !== 'Available' || !memberId)) ||
                (mode === 'return' && copy.status !== 'Borrowed')
              }
            >
              {busy ? 'Đang xử lý...' : mode === 'borrow' ? 'Xác nhận cho mượn' : 'Xác nhận trả sách'}
            </button>
          </form>

          {recentActions.length > 0 && (
            <div className="scan-history">
              <div className="scan-history-head">
                <Clock size={15} />
                <b>Vừa xử lý trong phiên ({recentActions.length})</b>
              </div>
              {recentActions.map((item) => (
                <div className="scan-history-item" key={item.id}>
                  <div>
                    <b>{item.title}</b>
                    <small className="mono">{item.code}{item.memberName ? ` · ${item.memberName}` : ''}</small>
                  </div>
                  <div className="scan-history-meta">
                    <Pill status={item.mode === 'borrow' ? 'Borrowed' : 'Returned'}>
                      {item.mode === 'borrow' ? 'Cho mượn' : 'Đã trả'}
                    </Pill>
                    <small className="muted">{item.time}</small>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="scan-info">
            <CheckCircle2 size={18} />
            <span>Giao dịch được lưu trực tiếp vào database trên Backend. Thành viên có thể xem lịch sử trong tài khoản.</span>
          </div>
        </div>
      </div>
    </>
  );
}
