
import React, { useCallback, useEffect, useState } from 'react';
import {
    Plus,
    QrCode,
    Pencil,
    Trash2,
    BookOpen,
    Printer,
    Download,
    Copy,
    MapPin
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

    // Lọc sách theo thể loại và từ khóa
    const filtered = books.filter(b =>
        (!category || b.category === category) &&
        `${b.title} ${b.author} ${b.isbn || ''}`
            .toLowerCase()
            .includes(search.toLowerCase())
    );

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
                    <div className="book-grid">
                        {filtered.map(b => (
                            <article
                                className="book-card"
                                key={b.id}
                            >
                                <div className="book-cover">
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

                                    <h3 title={b.title}>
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
        </>
    );
}
