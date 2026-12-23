import React, { useCallback, useEffect, useState } from 'react';
import AsyncSelect from 'react-select/async';
import { PROMOTION_TYPES, searchPromotionTargets } from '../../../services/promotion';

const localDateTime = (value) => {
    const date = new Date(value);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
};

const empty = {
    name: '', description: '', type: 'ORDER', ref: null, code: '',
    discountType: 'percentage', discountValue: 0, startDate: '', endDate: '',
    quantity: '', minOrderValue: '', isActive: true,
};

/** Tạo / sửa khuyến mãi: loại áp dụng + đối tượng (ref_id), mã voucher, số lượng, thời gian. */
export default function PromotionForm({ open, initial, onClose, onSubmit, pending, error }) {
    const [validation, setValidation] = useState('');
    const [form, setForm] = useState(empty);

    useEffect(() => {
        setValidation('');
        setForm(initial ? {
            name: initial.name ?? '',
            description: initial.description ?? '',
            type: initial.type ?? 'ORDER',
            ref: initial.refId ? { value: initial.refId, label: initial.refName || `#${initial.refId}` } : null,
            code: initial.code ?? '',
            discountType: initial.discountType ?? 'percentage',
            discountValue: Number(initial.discountValue ?? 0),
            startDate: initial.startDate ? localDateTime(initial.startDate) : '',
            endDate: initial.endDate ? localDateTime(initial.endDate) : '',
            quantity: initial.quantity ?? '',
            minOrderValue: initial.minOrderValue ?? '',
            isActive: initial.isActive ?? true,
        } : empty);
    }, [initial]);

    const loadTargets = useCallback((q) => searchPromotionTargets(form.type, q).catch(() => []), [form.type]);

    if (!open) return null;
    const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

    const handleSubmit = () => {
        setValidation('');
        if (!form.name.trim()) return setValidation('Hãy nhập tên khuyến mãi.');
        const discountValue = Number(form.discountValue);
        if (!Number.isFinite(discountValue) || discountValue <= 0 || (form.discountType === 'percentage' && discountValue > 100)) {
            return setValidation('Nhập giá trị giảm hợp lệ. Mức giảm theo phần trăm nằm trong khoảng trên 0 đến 100%.');
        }
        if (form.type !== 'ORDER' && !form.ref) return setValidation(`Hãy chọn ${PROMOTION_TYPES[form.type].toLowerCase()} được áp dụng.`);
        if (form.quantity !== '' && (!Number.isInteger(Number(form.quantity)) || Number(form.quantity) < 0)) {
            return setValidation('Số lượng phải là số nguyên từ 0 trở lên (để trống = không giới hạn).');
        }
        if (!form.startDate || !form.endDate) return setValidation('Vui lòng chọn đầy đủ ngày bắt đầu và kết thúc.');
        const start = new Date(form.startDate);
        const end = new Date(form.endDate);
        if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return setValidation('Ngày kết thúc phải sau ngày bắt đầu.');

        onSubmit({
            name: form.name.trim(),
            description: form.description,
            type: form.type,
            refId: form.type === 'ORDER' ? null : Number(form.ref.value),
            code: form.code.trim().toUpperCase() || null,
            discountType: form.discountType,
            discountValue,
            startDate: start.toISOString(),
            endDate: end.toISOString(),
            quantity: form.quantity === '' ? null : Number(form.quantity),
            minOrderValue: form.minOrderValue === '' ? null : Number(form.minOrderValue),
            isActive: form.isActive,
        });
    };

    return (
        <div className="modal d-block bg-dark bg-opacity-50" role="dialog" aria-modal="true" aria-label="Khuyến mãi">
            <div className="modal-dialog modal-lg">
                <div className="modal-content p-3">
                    <h5>{initial?.id ? 'Sửa' : 'Tạo'} khuyến mãi</h5>
                    {(validation || error) && <p className="alert alert-danger" role="alert">{validation || error}</p>}

                    <label className="form-label mt-2">Tên khuyến mãi</label>
                    <input className="form-control" value={form.name} onChange={(e) => set('name', e.target.value)} />

                    <label className="form-label mt-2">Mô tả</label>
                    <textarea className="form-control" value={form.description} onChange={(e) => set('description', e.target.value)} />

                    <div className="row g-2 mt-1">
                        <div className="col-md-4">
                            <label className="form-label">Áp dụng cho</label>
                            <select className="form-select" value={form.type}
                                onChange={(e) => setForm((current) => ({ ...current, type: e.target.value, ref: null }))}>
                                {Object.entries(PROMOTION_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </select>
                        </div>
                        <div className="col-md-8">
                            <label className="form-label">Đối tượng</label>
                            {form.type === 'ORDER'
                                ? <input className="form-control" disabled value="Toàn bộ đơn hàng" />
                                : <AsyncSelect classNamePrefix="admin-select" key={form.type} cacheOptions defaultOptions loadOptions={loadTargets}
                                    value={form.ref} onChange={(option) => set('ref', option)} isClearable
                                    placeholder={form.type === 'PRODUCT_DETAIL' ? 'Tìm SKU: tên, màu, size… (VD: iphone đỏ)' : `Tìm ${PROMOTION_TYPES[form.type].toLowerCase()}…`}
                                    noOptionsMessage={() => 'Không tìm thấy'} loadingMessage={() => 'Đang tìm…'} />}
                        </div>
                    </div>

                    <div className="row g-2 mt-1">
                        <div className="col-md-4">
                            <label className="form-label">Loại giảm</label>
                            <select className="form-select" value={form.discountType} onChange={(e) => set('discountType', e.target.value)}>
                                <option value="percentage">Giảm %</option>
                                <option value="fixed_amount">Giảm tiền</option>
                            </select>
                        </div>
                        <div className="col-md-4">
                            <label className="form-label">Giá trị giảm</label>
                            <input type="number" className="form-control" value={form.discountValue} onChange={(e) => set('discountValue', e.target.value)} />
                        </div>
                        <div className="col-md-4">
                            <label className="form-label">Mã voucher <span className="text-muted small">(trống = không cần mã)</span></label>
                            <input className="form-control" placeholder="VD: KM10OFF" value={form.code}
                                onChange={(e) => set('code', e.target.value.toUpperCase())} />
                        </div>
                    </div>

                    <div className="row g-2 mt-1">
                        <div className="col-md-3">
                            <label className="form-label">Ngày bắt đầu</label>
                            <input type="datetime-local" className="form-control" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} />
                        </div>
                        <div className="col-md-3">
                            <label className="form-label">Ngày kết thúc</label>
                            <input type="datetime-local" className="form-control" value={form.endDate} onChange={(e) => set('endDate', e.target.value)} />
                        </div>
                        <div className="col-md-3">
                            <label className="form-label">Số lượng <span className="text-muted small">(trống = ∞)</span></label>
                            <input type="number" min={0} step={1} className="form-control" value={form.quantity} onChange={(e) => set('quantity', e.target.value)} />
                        </div>
                        <div className="col-md-3">
                            <label className="form-label">Đơn tối thiểu (₫)</label>
                            <input type="number" min={0} className="form-control" value={form.minOrderValue} onChange={(e) => set('minOrderValue', e.target.value)} />
                        </div>
                    </div>

                    <div className="form-check mt-3">
                        <input id="promotion-active" type="checkbox" className="form-check-input" checked={form.isActive} onChange={(e) => set('isActive', e.target.checked)} />
                        <label htmlFor="promotion-active" className="form-check-label">Hoạt động</label>
                    </div>

                    <div className="mt-4 text-end">
                        <button className="btn btn-secondary me-2" onClick={onClose}>Hủy</button>
                        <button className="btn btn-primary" disabled={pending} onClick={handleSubmit}>Lưu</button>
                    </div>
                </div>
            </div>
        </div>
    );
}
