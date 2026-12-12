import React, { useEffect, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import { get, dateVN } from '../lib/api';
import { Loading, Notice, PageHead } from '../components/UI';

const isoDate = (date) => date.toISOString().slice(0, 10);

export default function Reports() {
  const [from, setFrom] = useState(() => isoDate(new Date(Date.now() - 30 * 86400000)));
  const [to, setTo] = useState(() => isoDate(new Date()));
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = async () => {
    setError(''); setData(null);
    try { setData(await get(`/reports/statistics?from=${from}&to=${to}`)); }
    catch (e) { setError(e.message); }
  };
  useEffect(() => { load(); }, []);
  return <>
    <PageHead eyebrow="BÁO CÁO VẬN HÀNH" title="Thống kê mượn trả" description="Theo dõi lượt mượn, khoản đang mượn và quá hạn theo khoảng thời gian." />
    <Notice message={error} onClose={() => setError('')} />
    <div className="card report-filter"><label>Từ ngày<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label>Đến ngày<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label><button className="btn primary" onClick={load}><RefreshCw size={17} /> Xem báo cáo</button></div>
    {!data ? <Loading /> : <>
      <div className="metrics"><div className="metric card"><BarChart3 size={21}/><div className="metric-number">{data.totalLoans}</div><div className="metric-name">Lượt mượn</div></div><div className="metric card"><BarChart3 size={21}/><div className="metric-number">{data.activeLoans}</div><div className="metric-name">Đang mượn</div></div><div className="metric card"><BarChart3 size={21}/><div className="metric-number">{data.overdueLoans}</div><div className="metric-name">Quá hạn</div></div></div>
      <div className="card"><div className="section-head"><div><h2>Mượn theo thể loại</h2><p className="muted">{dateVN(data.from)} – {dateVN(data.to)}</p></div></div><div className="table-wrap"><table><thead><tr><th>Thể loại</th><th>Lượt mượn</th><th>Đã trả</th></tr></thead><tbody>{data.byCategory.length ? data.byCategory.map(x => <tr key={x.category}><td>{x.category}</td><td>{x.loans}</td><td>{x.returned}</td></tr>) : <tr><td colSpan="3">Chưa có giao dịch trong khoảng này.</td></tr>}</tbody></table></div></div>
    </>}
  </>;
}
