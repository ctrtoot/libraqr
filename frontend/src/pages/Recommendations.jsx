import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, History, Sparkles, Wand2, ArrowRight, CheckCircle2 } from 'lucide-react';
import { get } from '../lib/api';
import { Empty, Loading, Notice, PageHead, Pill } from '../components/UI';

export default function Recommendations() {
  const [searchParams] = useSearchParams();
  const initialBookId = searchParams.get('bookId') || '';
  const [books, setBooks] = useState([]);
  const [selectedBookId, setSelectedBookId] = useState(initialBookId);
  const [data, setData] = useState(null);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    get('/books')
      .then((list) => {
        setBooks(list);
        if (initialBookId && list.some((b) => String(b.id) === String(initialBookId))) {
          setSelectedBookId(String(initialBookId));
        } else if (list.length) {
          setSelectedBookId(String(list[0].id));
        }
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoadingBooks(false));
  }, [initialBookId]);

  useEffect(() => {
    if (!initialBookId) return;
    fetchSuggestions(`/recommendations?bookId=${encodeURIComponent(initialBookId)}`);
  }, [initialBookId]);

  const fetchSuggestions = async (path) => {
    setBusy(true);
    setError('');
    try {
      const res = await get(path);
      setData(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const suggestByBook = (e) => {
    e.preventDefault();
    if (!selectedBookId) return setError('Vui lòng chọn một sách mẫu.');
    fetchSuggestions(`/recommendations?bookId=${encodeURIComponent(selectedBookId)}`);
  };

  const suggestByHistory = () => {
    fetchSuggestions('/recommendations');
  };

  return (
    <>
      <PageHead
        eyebrow="ML.NET CONTENT-BASED AI"
        title="AI gợi ý sách"
        description="Phân tích tiêu đề, tác giả, thể loại và mô tả bằng TF-IDF & Cosine Similarity để gợi ý đầu sách còn sẵn."
      >
        <Link className="btn secondary" to="/books">
          <BookOpen size={17} /> Xem kho sách
        </Link>
      </PageHead>

      <Notice message={error} onClose={() => setError('')} />

      <div className="card rec-panel">
        <form className="rec-controls" onSubmit={suggestByBook}>
          <div className="field">
            <label htmlFor="rec-book-select">Chọn một cuốn sách mẫu bạn thích</label>
            <select
              id="rec-book-select"
              value={selectedBookId}
              onChange={(e) => setSelectedBookId(e.target.value)}
              disabled={loadingBooks || !books.length}
            >
              {loadingBooks && <option value="">Đang tải danh mục sách...</option>}
              {!loadingBooks && !books.length && <option value="">Chưa có sách trong kho</option>}
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} — {b.category} ({b.available} bản sẵn)
                </option>
              ))}
            </select>
          </div>
          <div className="rec-actions">
            <button type="submit" className="btn primary" disabled={busy || loadingBooks || !selectedBookId}>
              <Wand2 size={17} /> {busy ? 'Đang phân tích...' : 'Gợi ý theo sách đã chọn'}
            </button>
            <button type="button" className="btn secondary" onClick={suggestByHistory} disabled={busy}>
              <History size={17} /> Gợi ý theo lịch sử mượn
            </button>
          </div>
        </form>

        {data && (
          <div className="rec-summary">
            <CheckCircle2 size={17} />
            <div>
              {data.sourceBooks?.length > 0 && (
                <b>Sách tham chiếu: {data.sourceBooks.join(', ')}. </b>
              )}
              <span>{data.message}</span>
            </div>
          </div>
        )}
      </div>

      {busy ? (
        <div className="card rec-state"><Loading text="AI đang tính toán độ tương đồng sách..." /></div>
      ) : !data ? (
        <div className="card rec-state">
          <Empty
            title="Chọn sách mẫu hoặc dùng lịch sử mượn"
            description="Hệ thống chỉ gợi ý những đầu sách hiện đang còn ít nhất 1 bản sẵn có trong kho."
          />
        </div>
      ) : data.recommendations?.length === 0 ? (
        <div className="card rec-state">
          <Empty
            title="Chưa có gợi ý phù hợp"
            description={data.message || 'Hãy thử chọn một cuốn sách khác hoặc thêm mô tả cho sách trong kho.'}
          />
        </div>
      ) : (
        <div className="rec-grid">
          {data.recommendations.map((book, idx) => (
            <article className="card rec-card" key={book.id}>
              <div className="rec-card-top">
                <span className="rec-rank">Gợi ý #{idx + 1}</span>
                <Pill status="Available">{book.score.toFixed(1)}% tương đồng</Pill>
              </div>
              <div className="book-category">{book.category}</div>
              <h3>{book.title}</h3>
              <p className="rec-author muted">{book.author}</p>
              <p className="rec-desc">{book.description || 'Chưa có mô tả chi tiết cho đầu sách này.'}</p>
              <div className="rec-foot">
                <span className="muted">{book.available} bản còn sẵn</span>
                <Link className="text-link" to="/books">
                  Xem trong kho <ArrowRight size={15} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
