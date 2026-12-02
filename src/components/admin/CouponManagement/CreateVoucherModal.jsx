import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const CreateVoucherModal = ({ show, onClose, onSubmit, promotion }) => {
    const [voucherCode, setVoucherCode] = useState("");
    const [quantity, setQuantity] = useState(100);
    const [pending, setPending] = useState(false);

    useEffect(() => {
        if (!show) {
            setVoucherCode("");
            setQuantity(100);
        }
    }, [show]);

    if (!show) return null;

    return createPortal(
        <>
            <div className="modal fade show d-block" style={{ zIndex: 1055 }} role="dialog" aria-modal="true" aria-label="Tạo voucher">
                <div className="modal-dialog modal-md modal-dialog-centered">
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title">Tạo voucher</h5>
                            <button className="btn-close" disabled={pending} aria-label="Đóng tạo voucher" onClick={onClose} />
                        </div>

                        <div className="modal-body">
                            <div className="alert alert-light border">
                                <b>{promotion?.name}</b>
                                <div className="text-muted small">
                                    {promotion?.description}
                                </div>
                            </div>

                            <input
                                className="form-control mb-2"
                                aria-label="Mã voucher"
                                placeholder="VD: KM10OFF"
                                value={voucherCode}
                                onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                            />

                            <input
                                type="number"
                                min={1}
                                step={1}
                                aria-label="Giới hạn lượt dùng"
                                className="form-control mb-2"
                                value={quantity}
                                onChange={(e) => setQuantity(e.target.value)}
                            />
                        </div>

                        <div className="modal-footer">
                            <button className="btn btn-secondary" disabled={pending} onClick={onClose}>
                                Huỷ
                            </button>
                            <button
                                className="btn btn-success"
                                disabled={pending || !voucherCode.trim() || !Number.isInteger(Number(quantity)) || Number(quantity) < 1}
                                onClick={async () => {
                                    setPending(true);
                                    try { await onSubmit({
                                        id: promotion.id,
                                        voucherCode: voucherCode.trim(),
                                        quantity,
                                    }); } finally { setPending(false); }
                                }}
                            >
                                {pending ? "Đang tạo…" : "Tạo voucher"}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="modal-backdrop fade show" style={{ zIndex: 1050 }} />
        </>,
        document.body
    );
};

export default CreateVoucherModal;
