import React, { useCallback, useEffect, useState } from 'react';
import { Download, ScanLine, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { get, post, exportCsv, dateVN } from '../lib/api';
import { useAuth } from '../main';
import { Empty, Loading, Notice, PageHead, Pill, SearchBox } from '../components/UI';

export default function Loans() {
  const { user } = useAuth(); const admin = user.role === 'Admin';
  const [loans, setLoans] = useState([]); const [search, setSearch] = useState(''); const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [success, setSuccess] = useState(''); const [renewing, setRenewing] = useState(null);
  const load = useCallback(() => get('/loans').then(setLoans).catch(e => setError(e.message)).finally(() => setLoading(false)), []);
  // Do not return the load() Promise from useEffect; React expects a cleanup function or undefined.
  useEffect(() => { void load(); }, [load]);
  const renew = async (loan) => {
    setRenewing(loan.id); setError(''); setSuccess('');
    try { const result = await post(`/loans/${loan.id}/renew`, { days: 14 }); setSuccess(result.message); load(); }
    catch (e) { setError(e.message); } finally { setRenewing(null); }
  };
  const shown = loans.filter(l => `${l.bookTitle} ${l.memberName} ${l.code}`.toLowerCase().includes(search.toLowerCase()) && (!status || (status === 'overdue' ? l.isOverdue : status === l.status)));
  return <>
    <PageHead eyebrow="LỊCH SỬ GIAO DỊCH" title="Phiếu mượn / trả" description={admin ? 'Theo dõi giao dịch, quá hạn và gia hạn sách.' : 'Lịch sử mượn sách, hạn trả và yêu cầu gia hạn của bạn.'}>
      {admin && <Link className="btn primary" to="/scanner"><ScanLine size={18} /> Quét QR</Link>}
      <button className="btn secondary" onClick={() => exportCsv(shown.map(l => ({ Id: l.id, Book: l.bookTitle, Code: l.code, Member: l.memberName, Borrowed: dateVN(l.borrowedAtUtc), Due: dateVN(l.dueAtUtc), Returned: dateVN(l.returnedAtUtc), Status: l.isOverdue ? 'Overdue' : l.status })), 'libraqr-loans.csv')}><Download size={17} /> Xuất CSV</button>
    </PageHead>
    <Notice message={error} onClose={() => setError('')} /><Notice message={success} type="success" onClose={() => setSuccess('')} />
    <div className="card"><div className="toolbar"><SearchBox value={search} onChange={setSearch} placeholder="Tìm sách, người mượn, mã QR..." /><select value={status} onChange={e => setStatus(e.target.value)}><option value="">Tất cả</option><option value="Borrowed">Đang mượn</option><option value="Returned">Đã trả</option><option value="overdue">Quá hạn</option></select><span className="muted count-label">{shown.length} giao dịch</span></div>
      {loading ? <Loading /> : shown.length === 0 ? <Empty title="Chưa có phiếu mượn" description="Sau khi thủ thư quét QR mượn sách, giao dịch sẽ hiển thị tại đây." /> : <div className="table-wrap"><table><thead><tr><th>Sách / mã QR</th>{admin && <th>Thành viên</th>}<th>Ngày mượn</th><th>Hạn trả</th><th>Ngày trả</th><th>Trạng thái</th><th></th></tr></thead><tbody>{shown.map(l => <tr key={l.id}><td><b>{l.bookTitle}</b><small className="muted block">{l.code}</small></td>{admin && <td>{l.memberName}</td>}<td>{dateVN(l.borrowedAtUtc)}</td><td>{dateVN(l.dueAtUtc)}{l.renewalCount > 0 && <small className="muted block">Đã gia hạn {l.renewalCount}/2</small>}</td><td>{dateVN(l.returnedAtUtc)}</td><td><Pill status={l.isOverdue ? 'overdue' : l.status}>{l.isOverdue ? 'Quá hạn' : l.status === 'Borrowed' ? 'Đang mượn' : 'Đã trả'}</Pill></td><td>{l.status === 'Borrowed' && !l.isOverdue && l.renewalCount < 2 && <button className="btn tiny secondary" disabled={renewing === l.id} onClick={() => renew(l)}><RefreshCw size={14} /> {renewing === l.id ? 'Đang gia hạn' : 'Gia hạn'}</button>}</td></tr>)}</tbody></table></div>}
    </div>
  </>;
}
