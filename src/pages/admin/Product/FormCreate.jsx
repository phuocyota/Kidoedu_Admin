import React, { useState } from "react";
import { Modal } from "bootstrap/dist/js/bootstrap.bundle.min.js";
import api from "../../../utils/axiosClient";

import BrandSelect from "../../../components/admin/Brands/BrandSelect";
import CategorySelect from "../../../components/admin/Categories/CategorySelect";
import ProductImages from "../../../components/admin/FormEdit/ProductImages";
import RichTextEditor from "../../../components/admin/RichTextEditor";
import HighlightTagsInput from "../../../components/admin/ProductTags/HighlightTagsInput";
import ProductOptionsSection from "../../../components/admin/ProductOptions/ProductOptionsSection";
import { buildDetailsPayload, emptyOptionsState, validateOptionsState } from "../../../components/admin/ProductOptions/optionModel";

import { getAuthInfo } from "../../../utils/getAuthInfo";
import { hasPermission } from "../../../utils/permission";
import "./css/ProductForm.css";

/* =========================================================================
   HELPERS
   ========================================================================= */

const MODAL_ID = "exampleModal";
const NAME_MAX = 200;

const STATUS_OPTIONS = [
    { val: 4, label: "Hiển thị", hint: "Khách thấy sản phẩm trên cửa hàng" },
    { val: 1, label: "Mới", hint: "Gắn nhãn hàng mới" },
    { val: 2, label: "Nổi bật", hint: "Đưa vào mục nổi bật" },
];

const DETAIL_TABS = [
    { key: "longDescription", label: "Mô tả chi tiết" },
    { key: "userManual", label: "Hướng dẫn sử dụng" },
    { key: "cautionNotes", label: "Lưu ý / cảnh báo" },
];

const splitLines = (text = "") =>
    text
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

// Nội dung chữ thật của HTML từ RichTextEditor (Quill để "<p><br></p>" khi trống).
const plainText = (html = "") => String(html).replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").trim();

const emptyForm = { productName: "", shortDescription: "", longDescription: "", tags: [], images: [], userManual: "", cautionNotes: "" };

/* =========================================================================
   SMALL PIECES
   ========================================================================= */

function Section({ step, title, hint, children, aside }) {
    return (
        <section className="card pf-section">
            <div className="card-header d-flex align-items-center gap-2">
                {step && <span className="pf-step">{step}</span>}
                <div className="me-auto">
                    <h6 className="mb-0 fw-bold">{title}</h6>
                    {hint && <div className="small text-muted">{hint}</div>}
                </div>
                {aside}
            </div>
            <div className="card-body">{children}</div>
        </section>
    );
}

function Checklist({ items }) {
    return (
        <ul className="pf-checklist list-unstyled d-flex flex-wrap gap-3 mb-0 me-auto" aria-label="Trường bắt buộc">
            {items.map((it) => (
                <li key={it.label} className={it.done ? "is-done" : ""}>
                    <i className={`bi ${it.done ? "bi-check-circle-fill" : "bi-circle"}`} aria-hidden="true" /> {it.label}
                </li>
            ))}
        </ul>
    );
}

/* =========================================================================
   COMPONENT
   ========================================================================= */

export default function FormCreate({ onProductAdded }) {
    const [brandId, setBrandId] = useState(null);
    const [categoryId, setCategoryId] = useState(null);
    const [statusCreate, setStatusCreate] = useState(0);
    const [optionsState, setOptionsState] = useState(() => emptyOptionsState());
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [touched, setTouched] = useState(false);
    const [detailTab, setDetailTab] = useState(DETAIL_TABS[0].key);
    const [formVersion, setFormVersion] = useState(0);
    const [form, setForm] = useState(emptyForm);

    const setField = (key) => (value) => setForm((p) => ({ ...p, [key]: value }));
    const canEditStatus = hasPermission(["product.status"]);

    const nameOk = !!form.productName.trim();
    const shortOk = !!plainText(form.shortDescription);
    const unitOk = !!optionsState.unitId;

    const resetAll = () => {
        setForm(emptyForm);
        setCategoryId(null);
        setBrandId(null);
        setStatusCreate(0);
        setOptionsState(emptyOptionsState());
        setTouched(false);
        setDetailTab(DETAIL_TABS[0].key);
        setFormVersion((value) => value + 1);
    };

    /* =========================================================================
       SUBMIT
       ========================================================================= */

    const validateForm = () => {
        if (!nameOk) return "Tên sản phẩm không được để trống";
        if (!shortOk) return "Mô tả ngắn không được để trống";
        if (!categoryId) return "Hãy chọn danh mục";
        return validateOptionsState(optionsState);
    };

    const save = async (keepOpen) => {
        if (isSaving) return;
        setError("");
        setNotice("");
        setTouched(true);

        const errorMessage = validateForm();
        if (errorMessage) {
            setError(errorMessage);
            return;
        }

        setIsSaving(true);

        try {
            const formData = new FormData();
            const auth = getAuthInfo();

            formData.append("productName", form.productName.trim());
            formData.append("shortDescription", form.shortDescription || "");
            formData.append("longDescription", form.longDescription || "");
            formData.append("tags", JSON.stringify(form.tags));
            formData.append("status", String(statusCreate));
            if (categoryId) formData.append("categoryId", String(categoryId));
            formData.append("brandId", String(brandId ?? ""));
            formData.append("createdBy", String(auth.role.id));

            // ===== ẢNH =====
            form.images.forEach((img) => {
                if (img.file instanceof File) formData.append("newImages", img.file);
            });
            formData.append("primaryImageIndex", String(form.images.findIndex((img) => img.isPrimary)));

            // ===== OPTION (tổ hợp) =====
            formData.append("variants", JSON.stringify(buildDetailsPayload(optionsState).details));

            // ===== HƯỚNG DẪN / LƯU Ý: mỗi dòng một mục =====
            formData.append("userManual", JSON.stringify({ pdf: null, video: null, steps: splitLines(form.userManual) }));
            formData.append("cautionNotes", JSON.stringify(splitLines(form.cautionNotes)));

            const res = await api.post("/products", formData);

            onProductAdded?.(res.data?.data ?? res.data);
            const savedName = form.productName.trim();
            resetAll();
            if (keepOpen) {
                setNotice(`Đã tạo "${savedName}". Nhập tiếp sản phẩm mới.`);
                document.querySelector(`#${MODAL_ID} .modal-body`)?.scrollTo({ top: 0 });
            } else {
                Modal.getInstance(document.getElementById(MODAL_ID))?.hide();
            }
        } catch (err) {
            const message = err.response?.data?.message;
            setError(Array.isArray(message) ? message.join(". ") : message || "Không tạo được sản phẩm. Vui lòng thử lại.");
        } finally {
            setIsSaving(false);
        }
    };

    const onSubmit = (e) => {
        e.preventDefault();
        save(false);
    };

    /* =========================================================================
       RENDER
       ========================================================================= */

    const lineCount = (text) => splitLines(text).length;

    return (
        <div
            className="modal fade product-form-modal"
            id={MODAL_ID}
            tabIndex={-1}
            aria-labelledby="new-product-title"
            data-bs-backdrop="static"
            data-bs-keyboard={!isSaving}
        >
            <div className="modal-dialog modal-xl modal-dialog-scrollable modal-fullscreen-lg-down">
                <form className="modal-content" onSubmit={onSubmit} key={formVersion} noValidate>
                    <div className="modal-header">
                        <div>
                            <h5 className="modal-title" id="new-product-title">Thêm sản phẩm mới</h5>
                            <div className="small text-muted">
                                Chỉ cần <strong>tên</strong>, <strong>mô tả ngắn</strong> và <strong>đơn vị tính</strong> — các phần khác có thể bổ sung sau.
                            </div>
                        </div>
                        <button type="button" className="btn-close" aria-label="Đóng tạo sản phẩm" data-bs-dismiss="modal" disabled={isSaving} />
                    </div>

                    <div className="modal-body pf-body">
                        {notice && (
                            <div className="alert alert-success d-flex align-items-center gap-2 py-2" role="status">
                                <i className="bi bi-check-circle-fill" aria-hidden="true" /> {notice}
                            </div>
                        )}

                        <div className="row g-3">
                            {/* ================= LEFT ================= */}
                            <div className="col-12 col-lg-8 d-flex flex-column gap-3">
                                <Section step="1" title="Thông tin cơ bản">
                                    <div className="mb-3">
                                        <div className="d-flex justify-content-between">
                                            <label className="form-label" htmlFor="new-product-name">
                                                Tên sản phẩm <span className="text-danger">*</span>
                                            </label>
                                            <span className="small text-muted">{form.productName.length}/{NAME_MAX}</span>
                                        </div>
                                        <input
                                            id="new-product-name"
                                            className={`form-control form-control-lg${touched && !nameOk ? " is-invalid" : ""}`}
                                            placeholder="VD: Bộ xếp hình gỗ 100 chi tiết"
                                            maxLength={NAME_MAX}
                                            autoComplete="off"
                                            value={form.productName}
                                            disabled={isSaving}
                                            onChange={(e) => setField("productName")(e.target.value)}
                                        />
                                        <div className="invalid-feedback">Hãy nhập tên sản phẩm.</div>
                                    </div>

                                    <div>
                                        <label className="form-label">
                                            Mô tả ngắn <span className="text-danger">*</span>
                                        </label>
                                        <div className={`pf-editor${touched && !shortOk ? " is-invalid" : ""}`}>
                                            <RichTextEditor value={form.shortDescription} onChange={setField("shortDescription")} />
                                        </div>
                                        {touched && !shortOk ? (
                                            <div className="small text-danger mt-1">Hãy nhập mô tả ngắn.</div>
                                        ) : (
                                            <div className="form-text">Vài dòng nổi bật hiển thị cạnh ảnh sản phẩm.</div>
                                        )}
                                    </div>
                                </Section>

                                <Section step="2" title="Đơn vị tính, option & giá bán" hint="Thêm nhóm option (Màu, Size…) nếu sản phẩm bán theo nhiều loại.">
                                    <ProductOptionsSection value={optionsState} onChange={setOptionsState} disabled={isSaving} promo={false} barcode={false} />
                                </Section>

                                <Section step="3" title="Nội dung chi tiết" hint="Không bắt buộc">
                                    <ul className="nav nav-pills pf-tabs mb-3" role="tablist">
                                        {DETAIL_TABS.map((t) => {
                                            const filled = t.key === "longDescription" ? !!plainText(form[t.key]) : lineCount(form[t.key]) > 0;
                                            return (
                                                <li key={t.key} className="nav-item" role="presentation">
                                                    <button
                                                        type="button"
                                                        role="tab"
                                                        aria-selected={detailTab === t.key}
                                                        className={`nav-link${detailTab === t.key ? " active" : ""}`}
                                                        onClick={() => setDetailTab(t.key)}
                                                    >
                                                        {t.label}
                                                        {filled && <i className="bi bi-dot text-success" aria-label="đã nhập" />}
                                                    </button>
                                                </li>
                                            );
                                        })}
                                    </ul>

                                    {/* Giữ editor luôn mount để Quill không mất nội dung khi đổi tab */}
                                    <div role="tabpanel" hidden={detailTab !== "longDescription"}>
                                        <div className="pf-editor">
                                            <RichTextEditor value={form.longDescription} onChange={setField("longDescription")} />
                                        </div>
                                    </div>
                                    <div role="tabpanel" hidden={detailTab !== "userManual"}>
                                        <textarea
                                            className="form-control"
                                            rows={6}
                                            aria-label="Hướng dẫn sử dụng"
                                            placeholder={"Mỗi dòng là một bước, VD:\nMở hộp và kiểm tra đủ chi tiết\nLắp theo hình minh hoạ"}
                                            value={form.userManual}
                                            disabled={isSaving}
                                            onChange={(e) => setField("userManual")(e.target.value)}
                                        />
                                        <div className="form-text">{lineCount(form.userManual)} bước · mỗi dòng là một bước.</div>
                                    </div>
                                    <div role="tabpanel" hidden={detailTab !== "cautionNotes"}>
                                        <textarea
                                            className="form-control"
                                            rows={6}
                                            aria-label="Lưu ý / cảnh báo"
                                            placeholder={"Mỗi dòng là một lưu ý, VD:\nKhông dành cho trẻ dưới 3 tuổi\nCó chi tiết nhỏ, tránh nuốt"}
                                            value={form.cautionNotes}
                                            disabled={isSaving}
                                            onChange={(e) => setField("cautionNotes")(e.target.value)}
                                        />
                                        <div className="form-text">{lineCount(form.cautionNotes)} lưu ý · mỗi dòng là một lưu ý.</div>
                                    </div>
                                </Section>
                            </div>

                            {/* ================= RIGHT ================= */}
                            <div className="col-12 col-lg-4">
                                <div className="pf-aside d-flex flex-column gap-3">
                                    <Section title="Hình ảnh" hint="Bấm vào ảnh nhỏ để chọn ảnh chính">
                                        <ProductImages form={form} setForm={setForm} hideTitle />
                                    </Section>

                                    <Section title="Phân loại & hiển thị">
                                        <div className="mb-3">
                                            <CategorySelect
                                                value={categoryId}
                                                onChange={setCategoryId}
                                                disabled={isSaving}
                                                required
                                                error={touched && !categoryId ? "Hãy chọn danh mục." : undefined}
                                            />
                                        </div>
                                        <div className="mb-3">
                                            <BrandSelect
                                                value={brandId}
                                                onChange={setBrandId}
                                                disabled={isSaving}
                                            />
                                        </div>

                                        <div className={canEditStatus ? "mb-3" : ""}>
                                            <HighlightTagsInput value={form.tags} onChange={setField("tags")} disabled={isSaving} />
                                        </div>

                                        {canEditStatus && (
                                            <fieldset>
                                                <legend className="form-label mb-2">Trạng thái</legend>
                                                <div className="d-flex flex-column gap-2">
                                                    {STATUS_OPTIONS.map((opt) => (
                                                        <div key={opt.val} className="form-check form-switch pf-switch">
                                                            <input
                                                                id={`new-product-status-${opt.val}`}
                                                                type="checkbox"
                                                                role="switch"
                                                                className="form-check-input"
                                                                checked={(statusCreate & opt.val) !== 0}
                                                                disabled={isSaving}
                                                                onChange={() => setStatusCreate((prev) => prev ^ opt.val)}
                                                            />
                                                            <label className="form-check-label" htmlFor={`new-product-status-${opt.val}`}>
                                                                {opt.label}
                                                                <span className="d-block small text-muted fw-normal">{opt.hint}</span>
                                                            </label>
                                                        </div>
                                                    ))}
                                                </div>
                                            </fieldset>
                                        )}
                                    </Section>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="modal-footer pf-footer">
                        {error && <p role="alert" className="alert alert-danger w-100 mb-2 py-2">{error}</p>}
                        <Checklist
                            items={[
                                { label: "Tên sản phẩm", done: nameOk },
                                { label: "Mô tả ngắn", done: shortOk },
                                { label: "Danh mục", done: !!categoryId },
                                { label: "Đơn vị tính", done: unitOk },
                            ]}
                        />
                        <button type="button" className="btn btn-outline-secondary" data-bs-dismiss="modal" disabled={isSaving}>
                            Đóng
                        </button>
                        <button type="button" className="btn btn-outline-primary" disabled={isSaving} onClick={() => save(true)}>
                            Lưu & thêm tiếp
                        </button>
                        <button type="submit" className="btn btn-primary" disabled={isSaving}>
                            {isSaving ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                                    Đang lưu…
                                </>
                            ) : (
                                "Lưu sản phẩm"
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
