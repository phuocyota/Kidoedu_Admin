import React, { useState } from "react";
import { inventoryApi } from "../../../services/inventory";

const EMPTY_FORM = { supplierName: "", phone: "", email: "", address: "", note: "" };
const toForm = (supplier) => Object.fromEntries(Object.keys(EMPTY_FORM).map((key) => [key, supplier?.[key] ?? ""]));

/** Thêm mới, hoặc sửa khi truyền `supplier`. */
export default function SupplierCreateModal({ show, onClose, onSaved, supplier = null }) {
    const editing = Boolean(supplier?.supplierId);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [form, setForm] = useState(() => toForm(supplier));

    const update = (key, value) => {
        setForm((prev) => ({ ...prev, [key]: value }));
    };

    const save = async () => {
        if (saving) return;
        setError("");
        if (!form.supplierName.trim()) {
            setError("Hãy nhập tên nhà cung cấp.");
            return;
        }
        setSaving(true);
        try {
            const trimmed = Object.entries(form).map(([key, value]) => [key, String(value ?? "").trim()]);
            // Khi sửa gửi cả trường rỗng để xoá giá trị cũ; khi tạo bỏ trường rỗng.
            const payload = Object.fromEntries(editing ? trimmed : trimmed.filter(([, value]) => value !== ""));
            const { data } = editing
                ? await inventoryApi.updateSupplier(supplier.supplierId, payload)
                : await inventoryApi.createSupplier(payload);
            onSaved?.(data);
            setForm(EMPTY_FORM);
            onClose();
        } catch (err) {
            const message = err.response?.data?.message;
            setError(Array.isArray(message) ? message.join(". ") : message || "Không thể lưu nhà cung cấp.");
        } finally {
            setSaving(false);
        }
    };

    if (!show) return null;

    return (
        <div
            className="modal fade show"
            role="dialog"
            aria-modal="true"
            aria-label={editing ? "Sửa nhà cung cấp" : "Thêm nhà cung cấp"}
            style={{ display: "block", background: "var(--kido-backdrop)" }}
        >
            <div className="modal-dialog modal-lg">
                <div className="modal-content">

                    {/* HEADER */}
                    <div className="modal-header">
                        <h5 className="modal-title fw-semibold">
                            {editing ? `Sửa nhà cung cấp: ${supplier.supplierName}` : "Thêm nhà cung cấp"}
                        </h5>
                        <button className="btn-close" aria-label="Đóng nhà cung cấp" disabled={saving} onClick={onClose}></button>
                    </div>

                    {/* BODY */}
                    <div className="modal-body">

                        <div className="row g-3">

                            {/* TÊN + SĐT */}
                            <div className="col-md-6">
                                <label className="form-label fw-semibold">
                                    Tên nhà cung cấp <span className="text-danger">*</span>
                                </label>
                                <input
                                    className="form-control"
                                    placeholder="VD: Công ty TNHH Simple"
                                    value={form.supplierName}
                                    onChange={(e) =>
                                        update("supplierName", e.target.value)
                                    }
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label fw-semibold">Số điện thoại</label>
                                <input
                                    className="form-control"
                                    placeholder="VD: 0909 123 456"
                                    value={form.phone}
                                    onChange={(e) => update("phone", e.target.value)}
                                />
                            </div>

                            {/* EMAIL + MÃ THAM CHIẾU */}
                            <div className="col-md-6">
                                <label className="form-label fw-semibold">Email</label>
                                <input
                                    className="form-control"
                                    placeholder="VD: contact@simpleh.vn"
                                    value={form.email}
                                    onChange={(e) => update("email", e.target.value)}
                                />
                            </div>

                            {/* ĐỊA CHỈ */}
                            <div className="col-6">
                                <label className="form-label fw-semibold">Địa chỉ</label>
                                <input
                                    className="form-control"
                                    placeholder="VD: 256/10, Phường X, Quận Y, TP.HCM"
                                    value={form.address}
                                    onChange={(e) => update("address", e.target.value)}
                                />
                            </div>

                            {/* GHI CHÚ */}
                            <div className="col-12">
                                <label className="form-label fw-semibold">Ghi chú</label>
                                <textarea
                                    className="form-control"
                                    rows="3"
                                    placeholder="Thêm thông tin về công nợ, người liên hệ, giờ làm việc..."
                                    value={form.note}
                                    onChange={(e) => update("note", e.target.value)}
                                ></textarea>
                            </div>
                        </div>
                    </div>

                    {/* FOOTER */}
                    <div className="modal-footer">
                        {error && <p className="alert alert-danger w-100 mb-0" role="alert">{error}</p>}
                        <button type="button" className="btn btn-light" disabled={saving} onClick={onClose}>
                            Hủy
                        </button>
                        <button type="button" className="btn btn-primary" disabled={saving} onClick={save}>
                            {saving ? "Đang lưu…" : "Lưu nhà cung cấp"}
                        </button>
                    </div>

                </div>
            </div>
        </div>
    );
}
