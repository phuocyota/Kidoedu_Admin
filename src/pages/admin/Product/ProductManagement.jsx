import axios from "axios";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import FormCreate from "./FormCreate";
import api from "../../../utils/axiosClient";
import FormEdit from "./FormEdit";
import { fetchAllProductsApiForAdmin } from "../../../services/Product";
import FormInventory from "../../../components/admin/FormInventory";
import { useDebounce } from "../../../hooks/useDebounce";
import { hasPermission } from "../../../utils/permission";
import { getAuthInfo } from "../../../utils/getAuthInfo";
import { Link, useSearchParams } from "react-router-dom";
const PLACEHOLDER_IMG = "https://placehold.co/120x120?text=No+Image";

function categoryOptions(categories, indent = "") {
    return categories.flatMap((c) => [
        {
            id: c.category_id ?? c.categoryId ?? c.id,
            label: indent + (c.categoryName ?? c.name ?? "").trim(),
        },
        ...categoryOptions(c.children ?? [], indent + "\u00a0\u00a0\u00a0\u00a0"),
    ]);
}

export default function ProductManagement() {
    const [products, setProducts] = useState([]);
    const [meta, setMeta] = useState(null);
    const [editProduct, setEditProduct] = useState(null);
    const [isOpen, setIsOpen] = useState(false);

    const [searchParams] = useSearchParams();
    const catFromUrl = searchParams.get("cat");

    const [q, setQ] = useState("");
    const debouncedQ = useDebounce(q, 500);

    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState("");
    const [revision, setRevision] = useState(0);
    const [notice, setNotice] = useState("");
    const [categories, setCategories] = useState([]);
    const [selectedCatId, setSelectedCatId] = useState(
        catFromUrl ? Number(catFromUrl) : null
    );
    const [sort, setSort] = useState("");
    const [filters, setFilters] = useState({
        status: "",
        minPrice: "",
        maxPrice: "",
        createdBy: "",
        fromDate: "",
        toDate: "",
    });

    useEffect(() => {
        const controller = new AbortController();
        axios.get(`${process.env.REACT_APP_API_URL}/categories`, { signal: controller.signal })
            .then(({ data }) => {
                const roots = (data?.data ?? data ?? []).filter((c) => c.parent == null);
                setCategories(categoryOptions(roots));
            })
            .catch(() => {
                if (!controller.signal.aborted) setCategories(null);
            });
        return () => controller.abort();
    }, []);

    const fetchProducts = useCallback(
        async (signal) => {
            setLoading(true);
            setErr("");

            try {
                const params = {
                    page,
                    limit,
                    ...(selectedCatId && { category_id: selectedCatId }),
                    ...(sort && { sort }),

                    ...(filters.status !== "" && {
                        status: Number(filters.status),
                    }),

                    ...(filters.minPrice !== "" && {
                        min_price: Number(filters.minPrice),
                    }),

                    ...(filters.maxPrice !== "" && {
                        max_price: Number(filters.maxPrice),
                    }),

                    ...(filters.createdBy && {
                        created_by: filters.createdBy,
                    }),

                    ...(filters.fromDate && {
                        from_date: filters.fromDate,
                    }),

                    ...(filters.toDate && {
                        to_date: filters.toDate,
                    }),
                };
                const res = await fetchAllProductsApiForAdmin(
                    debouncedQ.trim()
                        ? { ...params, q: debouncedQ }
                        : params,
                    signal
                );

                // ✅ SỬA: dùng setProducts thay vì setItems
                if (signal?.aborted) return;
                if (page > Math.max(1, res?.meta?.last_page || 0)) {
                    setPage(Math.max(1, res?.meta?.last_page || 0));
                    return;
                }
                setProducts(res?.data ?? []);

                setMeta({
                    page: res?.meta?.page ?? 1,
                    last_page: res?.meta?.last_page ?? 0,
                    total: res?.meta?.total ?? 0,
                    limit: res?.meta?.limit ?? limit,
                });
            } catch (e) {
                if (e.name !== "CanceledError" && e.code !== "ERR_CANCELED") {
                    setErr("Không tải được danh sách sản phẩm.");
                }
            } finally {
                if (!signal?.aborted) setLoading(false);
            }
        },
        [page, limit, debouncedQ, selectedCatId, sort, filters]);

    // ✅ SỬA: dùng AbortController đúng chuẩn
    useEffect(() => {
        const controller = new AbortController();

        fetchProducts(controller.signal);

        return () => {
            controller.abort();
        };
    }, [fetchProducts, revision]);

    const formatCurrency = (value) =>
        new Intl.NumberFormat("vi-VN", {
            style: "currency",
            currency: "VND",
        }).format(Number(value || 0));

    const priceRangeByProductId = useMemo(() => {
        const map = {};
        if (!Array.isArray(products) || products.length === 0) return map;

        for (const prod of products) {
            const variants = prod?.variants ?? [];

            const prices = variants
                .flatMap((v) => v?.prices ?? [])
                .map((p) => Number(p?.price))
                .filter((n) => Number.isFinite(n));

            if (!prices.length) continue;

            map[prod?.productId] = {
                min: Math.min(...prices),
                max: Math.max(...prices),
            };
        }

        return map;
    }, [products]);

    const handleDelete = async (id) => {
        if (!window.confirm("Bạn có chắc muốn xóa sản phẩm này?")) return;
        const deleteBy = getAuthInfo();

        try {
            await api.delete(
                `/products/${id}`,
                {
                    data: {
                        deleteBy: deleteBy.role.id
                    }
                }
            );

            setRevision((value) => value + 1);
            setNotice("Đã xóa sản phẩm.");
        } catch (err) {
            console.error("Lỗi khi xóa sản phẩm:", err);
            alert("Xóa thất bại!");
        }
    };

    const handleProductAdded = () => {
        setPage(1);
        setRevision((value) => value + 1);
        setNotice("Đã tạo sản phẩm.");
    };

    return (
        <div className="container-fluid p-3">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                <h1 className="h4 mb-0">Sản phẩm</h1>
                <div className="d-flex flex-wrap gap-2">
                    {hasPermission(["inventory.read"]) && <Link className="btn btn-outline-primary" to="/ware-house">Nhập / xuất kho</Link>}
                    {hasPermission(["product.create"]) && (
                        <button
                            type="button"
                            className="btn btn-primary"
                            data-bs-toggle="modal"
                            data-bs-target="#exampleModal"
                        >
                            Thêm sản phẩm
                        </button>
                    )}
                </div>
            </div>

            <FormCreate onProductAdded={handleProductAdded} />
            {notice && <p role="status" className="alert alert-success">{notice}</p>}

            <div className="card mb-4">
                <div className="card-header">
                    <div className="d-flex flex-wrap align-items-center gap-2">
                        <input
                            type="search"
                            className="form-control w-auto flex-grow-1"
                            aria-label="Tìm sản phẩm"
                            placeholder="Tìm sản phẩm…"
                            value={q}
                            onChange={(e) => { setQ(e.target.value); setPage(1); }}
                        />
                        <button
                            className="btn btn-outline-secondary"
                            onClick={() => {
                                setQ("");
                                setSelectedCatId(null);
                                setFilters({
                                    status: "",
                                    minPrice: "",
                                    maxPrice: "",
                                    createdBy: "",
                                    fromDate: "",
                                    toDate: "",
                                });
                                setPage(1);
                            }}
                        >
                            Xóa bộ lọc
                        </button>
                    </div>
                    <div className="row g-2 mt-2 mb-2" onChange={() => setPage(1)}>

                        {/* Danh mục */}
                        <div className="col-md-3 col-xxl-2">
                            <select
                                className="form-select"
                                aria-label="Danh mục"
                                value={selectedCatId ?? ""}
                                onChange={(e) => setSelectedCatId(e.target.value ? Number(e.target.value) : null)}
                            >
                                <option value="">Tất cả danh mục</option>
                                {selectedCatId != null && !categories?.some((c) => Number(c.id) === selectedCatId) && (
                                    <option value={selectedCatId}>Danh mục #{selectedCatId}</option>
                                )}
                                {categories?.map((c) => (
                                    <option key={c.id} value={c.id}>{c.label}</option>
                                ))}
                            </select>
                            {categories === null && <small className="text-danger">Không tải được danh mục.</small>}
                        </div>

                        {/* Status */}
                        <div className="col-md-3 col-xxl-2">
                            <select
                                className="form-select"
                                value={filters.status}
                                onChange={(e) =>
                                    setFilters(prev => ({ ...prev, status: e.target.value }))
                                }
                            >
                                <option value="">Tất cả trạng thái</option>
                                <option value="1">Mới</option>
                                <option value="2">Nổi bật</option>
                                <option value="4">Hiển thị</option>
                                <option value="0">Chưa hiển thị</option>
                            </select>
                        </div>

                        {/* Giá từ */}
                        <div className="col-md-3 col-xxl-1">
                            <input
                                type="number"
                                className="form-control"
                                placeholder="Giá từ"
                                value={filters.minPrice}
                                onChange={(e) =>
                                    setFilters(prev => ({ ...prev, minPrice: e.target.value }))
                                }
                            />
                        </div>

                        {/* Giá đến */}
                        <div className="col-md-3 col-xxl-1">
                            <input
                                type="number"
                                className="form-control"
                                placeholder="Giá đến"
                                value={filters.maxPrice}
                                onChange={(e) =>
                                    setFilters(prev => ({ ...prev, maxPrice: e.target.value }))
                                }
                            />
                        </div>

                        {/* Người tạo */}
                        <div className="col-md-4 col-xxl-2">
                            <input
                                type="text"
                                className="form-control"
                                placeholder="Người tạo"
                                value={filters.createdBy}
                                onChange={(e) =>
                                    setFilters(prev => ({ ...prev, createdBy: e.target.value }))
                                }
                            />
                        </div>

                        {/* Từ ngày */}
                        <div className="col-md-4 col-xxl-2">
                            <input
                                type="date"
                                className="form-control"
                                value={filters.fromDate}
                                onChange={(e) =>
                                    setFilters(prev => ({ ...prev, fromDate: e.target.value }))
                                }
                            />
                        </div>

                        {/* Đến ngày */}
                        <div className="col-md-4 col-xxl-2">
                            <input
                                type="date"
                                className="form-control"
                                value={filters.toDate}
                                onChange={(e) =>
                                    setFilters(prev => ({ ...prev, toDate: e.target.value }))
                                }
                            />
                        </div>

                    </div>

                </div>

                <div className="card-body p-0 table-responsive" aria-busy={loading}>
                    <table className="table mb-0" role="table">
                        <thead>
                            <tr>
                                <th
                                    style={{ width: 85 }}
                                    className="align-middle text-center"
                                >
                                    <i className="bi bi-card-image" />
                                </th>
                                <th className="align-middle">Tên sản phẩm</th>
                                <th className="align-middle">Mã sản phẩm</th>
                                <th className="">Giá</th>
                                <th className="align-middle">Tồn kho</th>
                                <th className="align-middle">Danh mục</th>
                                <th className="align-middle">Ngày tạo</th>
                                <th className="align-middle text-center">Thao tác</th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? <tr><td colSpan={8} role="status" className="text-center py-4">Đang tải sản phẩm…</td></tr>
                                : err ? <tr><td colSpan={8} role="alert" className="text-center py-4">{err}{" "}
                                    <button className="btn btn-link p-0" onClick={() => setRevision((value) => value + 1)}>Thử lại</button></td></tr>
                                    : products.length > 0 ? (
                                products.map((p) => {
                                    const thumb =
                                        p.images?.find(img => img.isPrimary)?.imageUrl ??
                                        p.imageUrl ??
                                        PLACEHOLDER_IMG;

                                    // SKU / mã
                                    const sku =
                                        p.sku ||
                                        p?.variants?.[0]?.sku ||
                                        `SP-${p?.productId}`;



                                    // Ngày tạo
                                    const createdAt = p.createdAt || p.created_at;
                                    const createdLabel = createdAt
                                        ? new Date(createdAt).toLocaleDateString("vi-VN")
                                        : "";

                                    // ✅ Lấy priceRange cho từng sản phẩm
                                    const range = priceRangeByProductId[p?.productId];
                                    const displayedPrice = range
                                        ? range.min === range.max
                                            ? formatCurrency(range.min)
                                            : `${formatCurrency(
                                                range.min
                                            )} - ${formatCurrency(range.max)}`
                                        : formatCurrency(p.price);

                                    return (
                                        <tr
                                            key={p?.productId}
                                            className={`align-middle ${((p.status & 4) === 0) ? "table-light" : ""}`}
                                        >

                                            {/* Ảnh */}
                                            <td className="text-center">
                                                <div
                                                    className="border rounded-3 shadow-sm bg-light d-flex align-items-center justify-content-center mx-auto"
                                                    style={{ width: 64, height: 64 }}
                                                >
                                                    <img
                                                        src={process.env.REACT_APP_API_URL + thumb}
                                                        alt={p.productName}
                                                        className="img-fluid"
                                                        style={{ maxHeight: 48, objectFit: "cover" }}
                                                        onError={(e) => (e.target.src = "/no-image.png")}
                                                    />
                                                </div>
                                            </td>

                                            {/* Tên sản phẩm */}
                                            <td style={{ minWidth: 240 }}>
                                                <div className="fw-semibold">
                                                    {p.productName?.length > 40
                                                        ? p.productName.slice(0, 40) + "..."
                                                        : p.productName || "(Không tên)"}
                                                </div>

                                                <div className="mt-2 d-flex flex-wrap gap-2">

                                                    {(p.status & 1) !== 0 && (
                                                        <span className="badge bg-primary">
                                                            Mới
                                                        </span>
                                                    )}

                                                    {(p.status & 2) !== 0 && (
                                                        <span className="badge bg-warning text-dark">
                                                            Nổi bật
                                                        </span>
                                                    )}
                                                    {/*  {(p.status & 7) !== 0 && (
                                                        <div>
                                                            <span className="badge bg-warning text-dark">
                                                                Nổi bật
                                                            </span>
                                                            <span className="badge bg-primary">
                                                                Mới
                                                            </span>
                                                        </div>
                                                    )} */}
                                                    {(p.status & 4) === 0 && (
                                                        <span className="badge bg-secondary">
                                                            Chưa hiển thị
                                                        </span>
                                                    )}

                                                </div>
                                            </td>

                                            {/* SKU */}
                                            <td className="text-muted">{sku}</td>

                                            {/* Giá */}
                                            <td className="fw-bold text-danger">{displayedPrice}</td>

                                            {/* Tồn kho */}
                                            <td>
                                                <FormInventory productId={p.productId} variants={p.variants} />
                                            </td>

                                            {/* Danh mục */}
                                            <td>{p.category?.categoryName || "—"}</td>

                                            {/* Ngày tạo */}
                                            <td className="text-muted">{createdLabel}</td>


                                            {/* Actions */}
                                            <td className="text-center">
                                                {hasPermission(["product.update"]) && (
                                                    <button
                                                        className="btn btn-outline-primary btn-sm me-2"
                                                        data-bs-toggle="modal"
                                                        data-bs-target="#modalEditProduct"
                                                        onClick={() => {
                                                            setEditProduct(p);
                                                            setIsOpen(true);
                                                        }}
                                                    >
                                                        Sửa
                                                    </button>
                                                )}

                                                {hasPermission(["product.delete"]) && (
                                                    <button
                                                        className="btn btn-outline-danger btn-sm"
                                                        onClick={() => handleDelete(p?.productId)}
                                                    >
                                                        Xóa
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={8} className="text-center py-3">
                                        Không có sản phẩm
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>

                </div>
                {!loading && !err && meta?.last_page > 1 && <nav className="card-footer d-flex justify-content-end align-items-center gap-2" aria-label="Phân trang sản phẩm">
                    <button className="btn btn-outline-secondary btn-sm" disabled={meta.page <= 1} onClick={() => setPage(meta.page - 1)}>Trước</button>
                    <span>Trang {meta.page} / {meta.last_page}</span>
                    <button className="btn btn-outline-secondary btn-sm" disabled={meta.page >= meta.last_page} onClick={() => setPage(meta.page + 1)}>Sau</button>
                </nav>}
            </div>
            <FormEdit
                product={editProduct}
                isOpen={isOpen}
                onClosed={() => {
                    setIsOpen(false);
                    setEditProduct(null);
                }}
                onUpdated={() => {
                    setRevision((value) => value + 1);
                    setNotice("Đã cập nhật sản phẩm.");
                }}

            />

        </div >
    );
}
