import React, { useEffect, useState } from 'react';
import {
    getApplicability,
    addApplicability,
    removeApplicability,
} from '../../../services/promotion';

export default function PromotionScopeModal({ open, promotion, onClose }) {
    const [list, setList] = useState([]);
    const [productId, setProductId] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [error, setError] = useState('');
    const [pending, setPending] = useState(false);
    const promotionId = promotion?.id;

    useEffect(() => {
        if (!open || !promotionId) return undefined;
        let active = true;
        setList([]);
        setError('');
        setPending(true);
        getApplicability(promotionId).then((items) => { if (active) setList(items); })
            .catch(() => { if (active) setError('Không tải được phạm vi.'); })
            .finally(() => { if (active) setPending(false); });
        return () => { active = false; };
    }, [open, promotionId]);

    if (!open || !promotion) return null;

    const updateScope = async (action) => {
        if (pending) return;
        setPending(true);
        setError('');
        try {
            await action();
            setList(await getApplicability(promotionId));
            setProductId('');
            setCategoryId('');
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Không cập nhật được phạm vi.');
        } finally {
            setPending(false);
        }
    };

    const submit = () => {
        const numericId = Number(productId || categoryId);
        if (!!productId === !!categoryId || !Number.isInteger(numericId) || numericId < 1) {
            setError('Chỉ nhập một mã sản phẩm hoặc mã danh mục hợp lệ.');
            return;
        }

        updateScope(() => addApplicability(promotionId, productId ? { productId: numericId } : { categoryId: numericId }));
    };

    return (
        <div className="modal d-block bg-dark bg-opacity-50" role="dialog" aria-modal="true" aria-label="Phạm vi áp dụng">
            <div className="modal-dialog">
                <div className="modal-content p-3">
                    <h5>Phạm vi áp dụng – {promotion.name}</h5>
                    {error && <p className="alert alert-danger" role="alert">{error}</p>}
                    {pending && <p role="status" className="text-muted">Đang xử lý…</p>}

                    <ul className="list-group mb-3">
                        {list.map(a => (
                            <li
                                key={a.id}
                                className="list-group-item d-flex justify-content-between"
                            >
                                <span>
                                    {a.product && `Sản phẩm #${a.product.productId}`}
                                    {a.category && `Danh mục #${a.category.categoryId}`}
                                </span>
                                <button
                                    className="btn btn-sm btn-outline-danger"
                                    disabled={pending}
                                    onClick={() => updateScope(() => removeApplicability(promotionId, a.id))}
                                >
                                    Xoá
                                </button>
                            </li>
                        ))}
                    </ul>

                    <input
                        className="form-control mb-2"
                        type="number"
                        min={1}
                        aria-label="Mã sản phẩm"
                        placeholder="Mã sản phẩm"
                        value={productId}
                        onChange={e => setProductId(e.target.value)}
                    />

                    <input
                        className="form-control mb-2"
                        type="number"
                        min={1}
                        aria-label="Mã danh mục"
                        placeholder="Mã danh mục"
                        value={categoryId}
                        onChange={e => setCategoryId(e.target.value)}
                    />

                    <small className="text-muted">Chỉ nhập 1 trong 2</small>

                    <div className="mt-3 text-end">
                        <button className="btn btn-secondary me-2" disabled={pending} onClick={onClose}>
                            Đóng
                        </button>
                        <button className="btn btn-primary" disabled={pending} onClick={submit}>
                            Thêm
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
