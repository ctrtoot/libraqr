import React, { useCallback, useEffect, useState } from 'react';
import { BookmarkPlus, XCircle } from 'lucide-react';
import { del, get, post, dateVN } from '../lib/api';
import { Empty, Loading, Notice, PageHead, Pill } from '../components/UI';

export default function Reservations() {
  const [reservations, setReservations] = useState([]); const [books, setBooks] = useState([]); const [bookId, setBookId] = useState('');
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [success, setSuccess] = useState('');
  const load = useCallback(() => Promise.all([get('/reservations'), get('/books')]).then(([r, b]) => { setReservations(r); setBooks(b.filter(x => x.available === 0)); }).catch(e => setError(e.message)).finally(() => setLoading(false)), []);
  // Do not return the load() Promise from useEffect; React expects a cleanup function or undefined.
  useEffect(() => { void load(); }, [load]);
  const reserve = async () => { if (!bookId) return; setBusy(true); setError(''); try { const result = await post('/reservations', { bookId: Number(bookId) }); setSuccess(result.message); setBookId(''); load(); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const cancel = async (id) => { setBusy(true); setError(''); try { await del(`/reservations/${id}`); setSuccess('Đã hủy yêu cầu đặt trước.'); load(); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  return <>
    <PageHead eyebrow="DANH SÁCH CHỜ" title="Đặt trước sách" description="Đặt trước khi toàn bộ bản sách đang được mượn. Thủ thư sẽ thấy yêu cầu khi có sách trả về." />
    <Notice message={error} onClose={() => setError('')} /><Notice message={success} type="success" onClose={() => setSuccess('')} />
    <div className="card report-filter"><label>Sách đang hết<select value={bookId} onChange={e => setBookId(e.target.value)} disabled={!books.length}><option value="">{books.length ? 'Chọn đầu sách' : 'Không có sách đang hết'}</option>{books.map(b => <option key={b.id} value={b.id}>{b.title} — {b.author}</option>)}</select></label><button className="btn primary" disabled={busy || !bookId} onClick={reserve}><BookmarkPlus size={17}/> Đặt trước</button></div>
    <div className="card">{loading ? <Loading /> : !reservations.length ? <Empty title="Chưa có yêu cầu đặt trước" description="Khi sách hết, bạn có thể đăng ký vào danh sách chờ tại đây." /> : <div className="table-wrap"><table><thead><tr><th>Sách</th><th>Trạng thái</th><th>Ngày tạo</th><th>Sẵn sàng đến</th><th></th></tr></thead><tbody>{reservations.map(r => <tr key={r.id}><td><b>{r.bookTitle}</b></td><td><Pill status={r.status === 'Ready' ? 'Available' : r.status === 'Waiting' ? 'Borrowed' : 'Lost'}>{r.status === 'Waiting' ? 'Đang chờ' : r.status === 'Ready' ? 'Đã sẵn sàng' : r.status === 'Fulfilled' ? 'Đã nhận' : 'Đã hủy'}</Pill></td><td>{dateVN(r.createdAtUtc)}</td><td>{dateVN(r.expiresAtUtc)}</td><td>{(r.status === 'Waiting' || r.status === 'Ready') && <button className="btn tiny secondary" disabled={busy} onClick={() => cancel(r.id)}><XCircle size={14}/> Hủy</button>}</td></tr>)}</tbody></table></div>}</div>
  </>;
}
