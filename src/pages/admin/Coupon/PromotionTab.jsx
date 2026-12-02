import React, { useState } from 'react';
import {
    createPromotion,
    updatePromotion,
    deletePromotion,
    applyPromotion,
    createVoucher
} from '../../../services/promotion';

import PromotionsTable from '../../../components/admin/CouponManagement/PromotionsTable';
import PromotionForm from '../../../components/admin/CouponManagement/PromotionForm';
import PromotionApplyForm from '../../../components/admin/CouponManagement/PromotionApplyForm';
import PromotionScopeModal from '../../../components/admin/CouponManagement/PromotionScopeModal';
import CreateVoucherModal from '../../../components/admin/CouponManagement/CreateVoucherModal';

export default function PromotionTab({ data, reload }) {
    const [editing, setEditing] = useState(null);
    const [applying, setApplying] = useState(null);
    const [scopePromo, setScopePromo] = useState(null);
    const [selectedPromotion, setSelectedPromotion] = useState(null);
    const [showVoucherModal, setShowVoucherModal] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    return (
        <>
            <button
                className="btn btn-success mb-2"
                onClick={() => { setError(''); setEditing({}); }}
            >
                + Tạo khuyến mãi
            </button>

            <PromotionsTable
                data={data}
                onEdit={(promotion) => { setError(''); setEditing(promotion); }}
                onApply={setScopePromo}
                onDelete={async (id) => {
                    setError('');
                    try { await deletePromotion(id); await reload(); }
                    catch { setError('Không xóa được khuyến mãi.'); }
                }}
                onCreateVoucher={(promo) => {
                    setSelectedPromotion(promo);
                    setShowVoucherModal(true);
                }}
            />

            <PromotionForm
                open={editing !== null}
                initial={editing}
                pending={saving}
                error={error}
                onClose={() => setEditing(null)}
                onSubmit={async (form) => {
                    if (saving) return;
                    setSaving(true);
                    setError('');
                    const action = editing?.id
                        ? updatePromotion(editing.id, form)
                        : createPromotion(form);

                    try {
                        await action;
                        setEditing(null);
                        await reload();
                    } catch {
                        setError('Không lưu được khuyến mãi. Vui lòng thử lại.');
                    } finally {
                        setSaving(false);
                    }
                }}
            />
            {!editing && error && <p className="alert alert-danger" role="alert">{error}</p>}

            <PromotionApplyForm
                open={!!applying}
                onClose={() => setApplying(null)}
                onSubmit={(body) => {
                    applyPromotion(applying.id, body).then(() => {
                        setApplying(null);
                        reload();
                    });
                }}
            />

            <PromotionScopeModal
                open={!!scopePromo}
                promotion={scopePromo}
                onClose={() => setScopePromo(null)}
            />

            <CreateVoucherModal
                show={showVoucherModal}
                promotion={selectedPromotion}
                onClose={() => setShowVoucherModal(false)}
                onSubmit={async (payload) => {
                    try {
                        await createVoucher({
                            id: payload.id,
                            code: payload.voucherCode,
                            usageLimit: Number(payload.quantity),
                        });

                        alert('🎉 Tạo voucher thành công');
                        setShowVoucherModal(false);
                        reload();
                    } catch (err) {
                        alert(err.response?.data?.message || 'Tạo voucher thất bại');
                    }
                }}
            />
        </>
    );
}
