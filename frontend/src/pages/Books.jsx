
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Plus,
    QrCode,
    Pencil,
    Trash2,
    BookOpen,
    Printer,
    Download,
    Copy,
    MapPin,
    Eye,
    Sparkles,
    ChevronLeft,
    ChevronRight,
    Building2,
    Hash,
    Layers
} from 'lucide-react';

import { QRCodeSVG } from 'qrcode.react';

import {
    get,
    post,
    put,
    del,
    exportCsv,
    statusVN
} from '../lib/api';

import { useAuth } from '../main';

import {
    Empty,
    Loading,
    Modal,
    Notice,
    PageHead,
    Pill,
    SearchBox
} from '../components/UI';

const emptyBook = {
    title: '',
    author: '',
    isbn: '',
    category: 'Văn học',
    publisher: '',
    shelf: '',
    coverUrl: '',
    description: '',
    quantity: 1
};

const cats = [
    'Văn học',
    'Kỹ năng',
    'Công nghệ',
    'Kinh tế',
    'Lịch sử',
    'Khoa học',
    'Phát triển bản thân',
    'Thiếu nhi',
    'Khác'
];

export default function Books() {
    const { user } = useAuth();
    const admin = user.role === 'Admin';

    const [books, setBooks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');

    const [editing, setEditing] = useState(null);
    const [qrBook, setQrBook] = useState(null);
    const [detailBook, setDetailBook] = useState(null);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(8);
    const [form, setForm] = useState(emptyBook);
    const [busy, setBusy] = useState(false);

    // Tải danh sách sách
    const load = useCallback(async () => {
        try {
            setBooks(await get('/books'));
            setError('');
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        setPage(1);
    }, [search, category, pageSize]);

    // Lọc sách theo thể loại và từ khóa
    const filtered = books.filter(b =>
        (!category || b.category === category) &&
        `${b.title} ${b.author} ${b.isbn || ''}`
            .toLowerCase()
            .includes(search.toLowerCase())
    );

    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const currentPage = Math.min(page, totalPages);
    const startIndex = (currentPage - 1) * pageSize;
    const paged = filtered.slice(startIndex, startIndex + pageSize);

    // Mở form thêm hoặc chỉnh sửa sách
    const openForm = b => {
        setEditing(b || {});
        setForm(
            b
                ? { ...b, quantity: 1 }
                : { ...emptyBook }
        );
        setError('');
    };

    // Lưu thông tin sách
    const save = async e => {
        e.preventDefault();
        setBusy(true);

        try {
            if (editing?.id) {
                await put(`/books/${editing.id}`, form);
            } else {
                await post('/books', form);
            }

            setEditing(null);

            setSuccess(
                editing?.id
                    ? 'Đã cập nhật sách.'
                    : 'Đã thêm sách và tạo QR.'
            );

            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    };

    // Xóa sách
    const remove = async b => {
        if (
            !confirm(
                `Xóa sách "${b.title}"? Sách có lịch sử mượn sẽ không thể xóa.`
            )
        ) {
            return;
        }

        try {
            await del(`/books/${b.id}`);
            setSuccess('Đã xóa sách.');
            load();
        } catch (e) {
            setError(e.message);
        }
    };

    // Thêm bản sách mới
    const addCopy = async b => {
        try {
            await post(`/books/${b.id}/copies`, {});

            setSuccess(
                'Đã tạo thêm một bản sách có QR riêng.'
            );

            const updated = await get('/books');

            setBooks(updated);
            setQrBook(
                updated.find(x => x.id === b.id)
            );
        } catch (e) {
            setError(e.message);
        }
    };

    // Xuất danh sách sách ra CSV
    const exportBooks = () => {
        exportCsv(
            books.map(b => ({
                ID: b.id,
                Title: b.title,
                Author: b.author,
                Category: b.category,
                ISBN: b.isbn,
                Shelf: b.shelf,
                Total: b.total,
                Available: b.available
            })),
            'libraqr-books.csv'
        );
    };

    // In tem QR
    const printQr = () => {
        const el = document.getElementById('qr-print-area');

        if (!el) return;

        const win = window.open('', '_blank');

        if (!win) {
            setError('Trình duyệt đang chặn popup in QR.');
            return;
        }

        win.document.write(`
            <html>
                <head>
                    <title>In tem QR sách</title>

                    <style>
                        body {
                            font-family: Arial, sans-serif;
                        }

                        .sheet {
                            display: grid;
                            grid-template-columns: repeat(3, 1fr);
                            gap: 12px;
                        }

                        .label {
                            border: 1px dashed #aaa;
                            padding: 15px;
                            text-align: center;
                            break-inside: avoid;
                            border-radius: 8px;
                        }

                        .label svg {
                            width: 120px;
                            height: 120px;
                        }

                        .label strong {
                            display: block;
                            font-size: 13px;
                            margin: 6px 0;
                        }

                        .label small {
                            display: block;
                            font-size: 10px;
                        }

                        @media print {
                            .sheet {
                                grid-template-columns: repeat(3, 1fr);
                            }
                        }
                    </style>
                </head>

                <body>
                    <div class="sheet">
                        ${el.innerHTML}
                    </div>
                </body>
            </html>
        `);

        win.document.close();
        win.focus();

        setTimeout(() => win.print(), 250);
    };

    return (
        <>
            {/* Tiêu đề trang */}
            <PageHead
                eyebrow="DANH MỤC THƯ VIỆN"
                title="Kho sách"
                description="Quản lý sách, theo dõi từng bản và tạo tem QR riêng."
            >
                {admin && (
                    <button
                        className="btn primary"
                        onClick={() => openForm(null)}
                    >
                        <Plus size={18} />
                        Thêm sách
                    </button>
                )}

                <button
                    className="btn secondary"
                    onClick={exportBooks}
                >
                    <Download size={17} />
                    Xuất CSV
                </button>
            </PageHead>

            {/* Thông báo */}
            <Notice
                message={error}
                onClose={() => setError('')}
            />

            <Notice
                message={success}
                type="success"
                onClose={() => setSuccess('')}
            />

            {/* Danh sách sách */}
            <div className="card">
                <div className="toolbar">
                    <SearchBox
                        value={search}
                        onChange={setSearch}
                        placeholder="Tìm tên sách, tác giả, ISBN..."
                    />

                    <select
                        value={category}
                        onChange={e => setCategory(e.target.value)}
                    >
                        <option value="">Tất cả thể loại</option>

                        {cats.map(c => (
                            <option key={c}>{c}</option>
                        ))}
                    </select>

                    <span className="muted count-label">
                        {filtered.length} đầu sách
                    </span>
                </div>

                {loading ? (
                    <Loading />
                ) : filtered.length === 0 ? (
                    <Empty
                        title="Không tìm thấy sách"
                        description="Hãy thay đổi bộ lọc hoặc thêm đầu sách mới."
                    />
                ) : (
                    <>
                        <div className="book-grid">
                            {paged.map(b => (
                                <article
                                    className="book-card"
                                    key={b.id}
                                >
                                    <div
                                        className="book-cover book-clickable"
                                        onClick={() => setDetailBook(b)}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && setDetailBook(b)}
                                        title="Xem chi tiết sách"
                                    >
                                        {b.coverUrl ? (
                                            <img
                                                src={b.coverUrl}
                                                alt={b.title}
                                                onError={e =>
                                                    e.currentTarget.style.display = 'none'
                                                }
                                            />
                                        ) : (
                                            <>
                                                <BookOpen size={48} />
                                                <span>LibraQR</span>
                                            </>
                                        )}
                                    </div>

                                    <div className="book-card-body">
                                        <div className="book-category">
                                            {b.category}
                                        </div>

                                        <h3
                                            className="book-clickable"
                                            title={b.title}
                                            onClick={() => setDetailBook(b)}
                                        >
                                            {b.title}
                                        </h3>

                                        <p className="muted book-author">
                                            {b.author}
                                        </p>

                                        <div className="book-meta">
                                            <span>
                                                <MapPin size={13} />
                                                {b.shelf || 'Chưa xếp kệ'}
                                            </span>

                                            <Pill
                                                status={
                                                    b.available
                                                        ? 'Available'
                                                        : 'Borrowed'
                                                }
                                            >
                                                {b.available}/{b.total} có sẵn
                                            </Pill>
                                        </div>

                                        <div className="book-card-actions">
                                            <button
                                                onClick={() => setDetailBook(b)}
                                                className="btn tiny secondary"
                                                title="Xem chi tiết"
                                            >
                                                <Eye size={15} />
                                                Chi tiết
                                            </button>

                                            <button
                                                onClick={() => setQrBook(b)}
                                                className="btn tiny secondary"
                                            >
                                                <QrCode size={16} />
                                                QR ({b.total})
                                            </button>

                                            {admin && (
                                                <>
                                                    <button
                                                        title="Sửa"
                                                        className="icon-btn"
                                                        onClick={() => openForm(b)}
                                                    >
                                                        <Pencil size={17} />
                                                    </button>

                                                    <button
                                                        title="Xóa"
                                                        className="icon-btn danger-text"
                                                        onClick={() => remove(b)}
                                                    >
                                                        <Trash2 size={17} />
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>

                        <div className="pagination-bar">
                            <span className="muted pagination-info">
                                Hiển thị {startIndex + 1}–{Math.min(startIndex + paged.length, filtered.length)} trên {filtered.length} đầu sách
                            </span>

                            <div className="pagination-controls">
                                <select
                                    aria-label="Số sách mỗi trang"
                                    value={pageSize}
                                    onChange={e => setPageSize(Number(e.target.value))}
                                >
                                    <option value={8}>8 / trang</option>
                                    <option value={12}>12 / trang</option>
                                    <option value={24}>24 / trang</option>
                                </select>

                                <div className="page-buttons">
                                    <button
                                        type="button"
                                        className="page-btn"
                                        disabled={currentPage <= 1}
                                        onClick={() => setPage(currentPage - 1)}
                                        aria-label="Trang trước"
                                    >
                                        <ChevronLeft size={16} />
                                    </button>

                                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(n => (
                                        <button
                                            key={n}
                                            type="button"
                                            className={`page-btn ${n === currentPage ? 'active' : ''}`}
                                            onClick={() => setPage(n)}
                                        >
                                            {n}
                                        </button>
                                    ))}

                                    <button
                                        type="button"
                                        className="page-btn"
                                        disabled={currentPage >= totalPages}
                                        onClick={() => setPage(currentPage + 1)}
                                        aria-label="Trang sau"
                                    >
                                        <ChevronRight size={16} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Modal thêm / chỉnh sửa sách */}
            {editing && (
                <Modal
                    title={
                        editing.id
                            ? 'Chỉnh sửa thông tin sách'
                            : 'Thêm đầu sách mới'
                    }
                    onClose={() => setEditing(null)}
                >
                    <form
                        className="form-grid"
                        onSubmit={save}
                    >
                        <div className="field full">
                            <label>Tên sách *</label>

                            <input
                                required
                                value={form.title}
                                onChange={e =>
                                    setForm({
                                        ...form,
                                        title: e.target.value
                                    })
                                }
                            />
                        </div>

                        <div className="field full">
                            <label>Tác giả *</label>

                            <input
                                required
                                value={form.author}
                                onChange={e =>
                                    setForm({
                                        ...form,
                                        author: e.target.value
                                    })
                                }
                            />
                        </div>

                        <div className="field">
                            <label>Thể loại</label>

                            <select
                                value={form.category}
                                onChange={e =>
                                    setForm({
                                        ...form,
                                        category: e.target.value
                                    })
                                }
                            >
                                {cats.map(c => (
                                    <option key={c}>{c}</option>
                                ))}
                            </select>
                        </div>

                        <div className="field">
                            <label>Mã ISBN</label>

                            <input
                                value={form.isbn || ''}
                                onChange={e =>
                                    setForm({
                                        ...form,
                                        isbn: e.target.value
                                    })
                                }
                            />
                        </div>

                        <div className="field">
                            <label>Nhà xuất bản</label>

                            <input
                                value={form.publisher || ''}
                                onChange={e =>
                                    setForm({
                                        ...form,
                                        publisher: e.target.value
                                    })
                                }
                            />
                        </div>

                        <div className="field">
                            <label>Vị trí kệ</label>

                            <input
                                placeholder="VD: A1"
                                value={form.shelf || ''}
                                onChange={e =>
                                    setForm({
                                        ...form,
                                        shelf: e.target.value
                                    })
                                }
                            />
                        </div>

                        <div className="field full">
                            <label>URL ảnh bìa</label>

                            <input
                                type="url"
                                placeholder="https://..."
                                value={form.coverUrl || ''}
                                onChange={e =>
                                    setForm({
                                        ...form,
                                        coverUrl: e.target.value
                                    })
                                }
                            />
                        </div>

                        {!editing.id && (
                            <div className="field full">
                                <label>
                                    Số bản sách cần tạo QR *
                                </label>

                                <input
                                    type="number"
                                    min="1"
                                    max="500"
                                    required
                                    value={form.quantity}
                                    onChange={e =>
                                        setForm({
                                            ...form,
                                            quantity: Number(e.target.value)
                                        })
                                    }
                                />
                            </div>
                        )}

                        <div className="field full">
                            <label>Mô tả</label>

                            <textarea
                                rows="3"
                                value={form.description || ''}
                                onChange={e =>
                                    setForm({
                                        ...form,
                                        description: e.target.value
                                    })
                                }
                            />
                        </div>

                        <div className="form-actions full">
                            <button
                                type="button"
                                className="btn secondary"
                                onClick={() => setEditing(null)}
                            >
                                Hủy
                            </button>

                            <button
                                className="btn primary"
                                disabled={busy}
                            >
                                {busy ? 'Đang lưu...' : 'Lưu sách'}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Modal hiển thị QR */}
            {qrBook && (
                <Modal
                    title={`Mã QR – ${qrBook.title}`}
                    onClose={() => setQrBook(null)}
                    wide
                >
                    <p
                        className="muted"
                        style={{ marginBottom: 16 }}
                    >
                        Mỗi bản sách có một mã QR duy nhất.
                        In tem và dán vào cuốn sách tương ứng.
                    </p>

                    <div className="qr-head">
                        <b>{qrBook.copies.length} bản sách</b>

                        <div>
                            {admin && (
                                <button
                                    className="btn secondary"
                                    onClick={() => addCopy(qrBook)}
                                >
                                    <Plus size={16} />
                                    Thêm bản
                                </button>
                            )}

                            <button
                                className="btn primary"
                                onClick={printQr}
                            >
                                <Printer size={16} />
                                In QR
                            </button>
                        </div>
                    </div>

                    <div
                        id="qr-print-area"
                        className="qr-grid"
                    >
                        {qrBook.copies.map(c => (
                            <div
                                className="label qr-label"
                                key={c.id}
                            >
                                <QRCodeSVG
                                    value={c.code}
                                    size={135}
                                    includeMargin
                                />

                                <strong>{qrBook.title}</strong>

                                <small>{c.code}</small>

                                <Pill status={c.status}>
                                    {statusVN[c.status] || c.status}
                                </Pill>
                            </div>
                        ))}
                    </div>
                </Modal>
            )}

            {/* Modal chi tiết sách */}
            {detailBook && (
                <Modal
                    title={detailBook.title}
                    wide
                    onClose={() => setDetailBook(null)}
                >
                    <div className="book-detail-layout">
                        <div className="book-detail-cover">
                            {detailBook.coverUrl ? (
                                <img
                                    src={detailBook.coverUrl}
                                    alt={detailBook.title}
                                    onError={e =>
                                        e.currentTarget.style.display = 'none'
                                    }
                                />
                            ) : (
                                <>
                                    <BookOpen size={54} />
                                    <span>LibraQR</span>
                                </>
                            )}
                        </div>

                        <div className="book-detail-info">
                            <div className="book-detail-badges">
                                <span className="book-category">{detailBook.category}</span>
                                <Pill status={detailBook.available ? 'Available' : 'Borrowed'}>
                                    {detailBook.available}/{detailBook.total} bản sẵn có
                                </Pill>
                            </div>

                            <h2 className="book-detail-title">{detailBook.title}</h2>
                            <p className="muted book-detail-author">Tác giả: <b>{detailBook.author}</b></p>

                            <div className="book-detail-specs">
                                <div>
                                    <Hash size={15} />
                                    <span>ISBN: <b>{detailBook.isbn || 'Chưa cập nhật'}</b></span>
                                </div>
                                <div>
                                    <Building2 size={15} />
                                    <span>NXB: <b>{detailBook.publisher || 'Chưa cập nhật'}</b></span>
                                </div>
                                <div>
                                    <MapPin size={15} />
                                    <span>Vị trí kệ: <b>{detailBook.shelf || 'Chưa xếp kệ'}</b></span>
                                </div>
                                <div>
                                    <Layers size={15} />
                                    <span>Đang mượn: <b>{detailBook.borrowed ?? 0} bản</b></span>
                                </div>
                            </div>

                            <div className="book-detail-desc">
                                <b>Mô tả nội dung</b>
                                <p>{detailBook.description || 'Chưa có mô tả chi tiết cho đầu sách này.'}</p>
                            </div>
                        </div>
                    </div>

                    <div className="book-detail-copies">
                        <div className="book-detail-copies-head">
                            <b>Danh sách bản sách vật lý ({detailBook.copies?.length || 0})</b>
                        </div>
                        <div className="copy-chips">
                            {(detailBook.copies || []).map(c => (
                                <div className="copy-chip" key={c.id}>
                                    <span className="mono">{c.code}</span>
                                    <Pill status={c.status}>
                                        {statusVN[c.status] || c.status}
                                    </Pill>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="book-detail-actions">
                        <Link
                            className="btn secondary"
                            to={`/recommendations?bookId=${detailBook.id}`}
                            onClick={() => setDetailBook(null)}
                        >
                            <Sparkles size={16} /> AI gợi ý tương tự
                        </Link>

                        <button
                            type="button"
                            className="btn secondary"
                            onClick={() => {
                                setQrBook(detailBook);
                                setDetailBook(null);
                            }}
                        >
                            <QrCode size={16} /> Xem QR & In tem
                        </button>

                        {admin && (
                            <button
                                type="button"
                                className="btn primary"
                                onClick={() => {
                                    openForm(detailBook);
                                    setDetailBook(null);
                                }}
                            >
                                <Pencil size={16} /> Chỉnh sửa
                            </button>
                        )}
                    </div>
                </Modal>
            )}
        </>
    );
}
