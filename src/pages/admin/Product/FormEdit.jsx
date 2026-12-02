import React, { useEffect, useState } from "react";
import api from "../../../utils/axiosClient";
import ProductImages from "../../../components/admin/FormEdit/ProductImages";
import RichTextEditor from "../../../components/admin/RichTextEditor";
import Category from "../../../components/admin/Categories/Category";
import VariantFormEdit from "../../../components/admin/FormEdit/VariantFormEdit";
import { hasPermission } from "../../../utils/permission";
import { getAuthInfo } from "../../../utils/getAuthInfo";

const MODAL_ID = "modalEditProduct";

// ================= HELPER =================

const STATUS_OPTIONS_BITMASK = [
    { label: "Mới", val: 1, color: "primary" },
    { label: "Nổi bật", val: 2, color: "success" },
    { label: "Hiển thị", val: 4, color: "danger" },
];
function base64ToFile(base64, filename) {
    const arr = base64.split(",");
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);

    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }

    return new File([u8arr], filename, { type: mime });
}

// ================= MODAL COMPONENT =================
export default function ModalEditProduct({
    product,
    onUpdated,
    isOpen,
    onClosed,
}) {
    const [form, setForm] = useState({
        productName: "",
        categoryId: "",
        price: "",
        shortDescription: "",
        longDescription: "",
        variants: [],
        images: [],
    });
    const [price, setPrice] = useState("");
    const [variantsFromForm, setVariantsFromForm] = useState([]);
    const [categoryId, setCategoryId] = useState(null);
    const [statusEdu, setStatusEdu] = useState(0);
    const [origin, setOrigin] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    // ================= SYNC PRODUCT -> FORM =================
    const resetForm = () => {
        setForm({
            origin: product?.origin ?? "",
            productName: product.productName ?? "",
            categoryId: product.category?.categoryId ?? "",
            price: product.price ?? "",
            shortDescription: product.shortDescription ?? "",
            longDescription: product.longDescription ?? "",
            variants: product.variants ?? [],
            images: product.images ?? [],
        });
        setPrice(product.price ?? "");
        setVariantsFromForm(product.variants ?? []);
        setCategoryId(product.category?.categoryId ?? null);
        setOrigin(product.origin ?? "");
        setStatusEdu(product.status ?? 0);
    };

    useEffect(() => {
        if (!product) return;

        setForm({
            origin: product.origin || "",
            productName: product.productName || "",
            categoryId: product.category?.categoryId || "",
            price: product.price || "",
            shortDescription: product.shortDescription || "",
            longDescription: product.longDescription || "",
            variants: product.variants || [],
            images: product.images || [],
        });

        setPrice(product.price || "");
        setVariantsFromForm(product.variants || []);
        setCategoryId(product.category?.categoryId || null);
        setOrigin(product.origin || "");
        setStatusEdu(product.status || 0);
    }, [product]);

    // ================= HANDLE INPUT =================
    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleDescriptionChange = (field, value) => {
        setForm((prev) => ({ ...prev, [field]: value }));
    };

    const toggleStatus = (value) => {
        setStatusEdu((prev) => (prev & value ? prev & ~value : prev | value));
    };

    // ================= SUBMIT =================
    const handleSubmit = async () => {
        if (!product?.productId || isLoading) return;
        setError("");
        if (!form.productName.trim()) return setError("Hãy nhập tên sản phẩm.");
        const auth = getAuthInfo();
        if (!auth) return setError("Vui lòng đăng nhập lại để cập nhật sản phẩm.");
        setIsLoading(true);

        const formData = new FormData();
        // === 1. Thông tin cơ bản ===
        formData.append("productName", (form.productName || "").trim());
        formData.append("category_id", categoryId ? String(categoryId) : "");
        formData.append("price", String(Number(price) || 0));
        formData.append("origin", (origin || "").trim());
        formData.append("status", String(statusEdu));
        formData.append("shortDescription", form.shortDescription || "");
        formData.append("longDescription", form.longDescription || "");
        formData.append("updatedBy", String(auth.role.id));

        // === 2. Ảnh sản phẩm chung ===
        let newImageIndex = 0;
        const imageManifest = form.images.map((img, sortOrder) => {
            let file = img.file instanceof File ? img.file : null;

            // Giữ tương thích với dữ liệu base64 cũ không có thuộc tính file.
            if (!file && img.src?.startsWith("data:image")) {
                file = base64ToFile(
                    img.src,
                    `product_${Date.now()}_${sortOrder}.png`,
                );
            }

            const metadata = {
                altText: img.altText || "",
                isPrimary: !!img.isPrimary,
                sortOrder,
            };

            if (file) {
                formData.append("newImages", file);
                return { ...metadata, newImageIndex: newImageIndex++ };
            }

            return { ...metadata, imageId: Number(img.imageId) };
        });

        // Luôn gửi manifest, kể cả [] để backend biết người dùng đã xóa hết ảnh.
        formData.append("imageManifest", JSON.stringify(imageManifest));

        // === 3. XỬ LÝ BIẾN THỂ + ẢNH BIẾN THỂ ===
        const processedVariants = variantsFromForm.map((variant, index) => {
            const sku = (variant.sku || "").trim() || `temp_${variant.id}`;
            if (variant.imageFile) {
                formData.append(`variantImage_${index}`, variant.imageFile);
            }

            return {
                variantId: variant.variantId || null,
                sku: sku,
                variantName: (variant.variantName || "").trim(),
                barcode: variant.barcode || "",
                attributes: variant.attributes || {},
                specs: variant.specs || [],
                prices: variant.prices || [],

                imageUrl: variant.imageFile ? "" : variant.imageUrl || "",
            };
        });
        formData.append("variants", JSON.stringify(processedVariants));

        try {
            const res = await api.put(`/products/${product.productId}`, formData);

            onUpdated?.(res.data?.data ?? res.data);
            document.getElementById("btnCloseModalEdit")?.click();
        } catch (err) {
            const message = err.response?.data?.message;
            setError(
                Array.isArray(message)
                    ? message.join(". ")
                    : message || "Không cập nhật được sản phẩm.",
            );
        } finally {
            setIsLoading(false);
        }
    };

    // ================= RENDER STATUS CHECKBOXES =================
    const RenderStatusCheckboxes = () => (
        <div className="d-flex gap-2">
            {STATUS_OPTIONS_BITMASK.map((opt) => (
                <div key={opt.val} className="form-check form-check-inline">
                    <input
                        className="form-check-input"
                        type="checkbox"
                        id={`status_opt_${opt.val}`}
                        checked={(statusEdu & opt.val) !== 0}
                        onChange={() => toggleStatus(opt.val)}
                    />
                    <label
                        className={`form-check-label text-${opt.color}`}
                        htmlFor={`status_opt_${opt.val}`}
                    >
                        {opt.label}
                    </label>
                </div>
            ))}
        </div>
    );
    useEffect(() => {
        const modalEl = document.getElementById(MODAL_ID);

        const handleHidden = () => {
            setError("");
            resetForm();
            onClosed?.(); // 🔥 callback báo modal cha
        };
        modalEl.addEventListener("hidden.bs.modal", handleHidden);

        return () => {
            modalEl.removeEventListener("hidden.bs.modal", handleHidden);
        };
    }, [product]);

    // ================= RENDER =================
    return (
        <div
            className="modal fade"
            id={MODAL_ID}
            tabIndex="-1"
            aria-hidden="true"
        >
            <div className="modal-dialog modal-xl modal-dialog-centered">
                <div className="modal-content">
                    {/* Header */}
                    <div className="modal-header">
                        <h5 className="modal-title">Chỉnh sửa sản phẩm</h5>
                        <button
                            type="button"
                            className="btn-close"
                            disabled={isLoading}
                            data-bs-dismiss="modal"
                            aria-label="Đóng chỉnh sửa sản phẩm"
                        />
                    </div>

                    {/* Body */}
                    <div className="modal-body">
                        <div className="row">
                            {/* LEFT */}
                            <div className="col-lg-8 col-md-12">
                                <div className="mb-3">
                                    <label
                                        className="form-label"
                                        htmlFor="edit-product-name"
                                    >
                                        Tên sản phẩm
                                    </label>
                                    <input
                                        id="edit-product-name"
                                        type="text"
                                        name="productName"
                                        className="form-control"
                                        value={form.productName}
                                        onChange={handleChange}
                                    />
                                </div>

                                <div className="mb-3">
                                    <label className="form-label">
                                        Mô tả ngắn
                                    </label>
                                    <RichTextEditor
                                        key={
                                            product?.productId + "_short" ??
                                            "empty"
                                        }
                                        value={form.shortDescription}
                                        onChange={(val) =>
                                            handleDescriptionChange(
                                                "shortDescription",
                                                val,
                                            )
                                        }
                                        isOpen={isOpen}
                                    />
                                </div>

                                <div className="mb-3">
                                    <label className="form-label">
                                        Mô tả dài
                                    </label>
                                    <RichTextEditor
                                        key={
                                            product?.productId + "_long" ??
                                            "empty"
                                        }
                                        value={form.longDescription}
                                        onChange={(val) =>
                                            handleDescriptionChange(
                                                "longDescription",
                                                val,
                                            )
                                        }
                                        isOpen={isOpen}
                                    />
                                </div>

                                <hr />

                                {/* Tab Panel: Biến thể / Kho / Thuộc tính */}
                                <div className="d-flex align-items-start border border-2">
                                    <div className="nav flex-column nav-pills w-25 ">
                                        <a
                                            className="nav-link active"
                                            data-bs-toggle="pill"
                                            data-bs-target="#variantsedit"
                                        >
                                            Biến thể sản phẩm
                                        </a>
                                    </div>

                                    <div className="tab-content w-75 p-2">
                                        <div
                                            className="tab-pane fade show active"
                                            id="variantsedit"
                                        >
                                            <VariantFormEdit
                                                data={variantsFromForm}
                                                onChange={setVariantsFromForm}
                                                disabled={
                                                    Number(
                                                        form.price ||
                                                            product?.price,
                                                    ) > 0
                                                }
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* RIGHT */}
                            <div className="col-lg-4 col-md-12">
                                <ProductImages form={form} setForm={setForm} />
                                <div className="mb-3">
                                    <Category
                                        categoryId={categoryId}
                                        onChange={setCategoryId}
                                    />
                                </div>
                                {hasPermission(["product.status"]) && (
                                    <div className="mb-3">
                                        <label className="form-label">
                                            Trạng thái
                                        </label>
                                        <RenderStatusCheckboxes />
                                    </div>
                                )}

                                <div className="mb-3 text-start">
                                    <label className="form-label">
                                        Xuất xứ
                                    </label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        value={origin}
                                        onChange={(e) =>
                                            setOrigin(e.target.value)
                                        }
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Footer */}
                    <button
                        type="button"
                        id="btnCloseModalEdit"
                        style={{ display: "none" }}
                        data-bs-dismiss="modal"
                    ></button>

                    <div className="modal-footer">
                        {error && (
                            <p
                                role="alert"
                                className="alert alert-danger w-100 mb-0"
                            >
                                {error}
                            </p>
                        )}
                        <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={isLoading}
                            data-bs-dismiss="modal"
                        >
                            Hủy
                        </button>
                        {/*  <button type="button" className="btn btn-primary" disabled={isLoading} onClick={handleSubmit}>
                            {isLoading ? "Đang lưu..." : "Lưu thay đổi"}
                        </button> */}
                        <button
                            type="button"
                            className="btn btn-primary"
                            onClick={handleSubmit}
                            disabled={isLoading}
                        >
                            {isLoading ? "Đang lưu…" : "Lưu thay đổi"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
