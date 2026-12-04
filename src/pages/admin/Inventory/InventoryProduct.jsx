import React, { useCallback, useEffect, useState } from "react";
import { fetchAllProductsApiForAdminInventerProduct } from "../../../services/Product";
import { EmptyState, RequestState, SearchField, Toolbar } from "../../../components/admin/AdminUI";
import { useDebounce } from "../../../hooks/useDebounce";
import { useSearchParams } from "react-router-dom";
import "./css/InventoryProduct.css";
import { getInventoryStock, inventoryApi } from "../../../services/inventory";
import { formatDateTime } from "./inventoryFormData";

const PLACEHOLDER_IMG = "https://placehold.co/120x120?text=No+Image";
const movementLabels = { IMPORT: "Nhập kho", EXPORT: "Xuất kho", TRANSFER: "Chuyển kho", ADJUSTMENT: "Điều chỉnh", TRANSFER_OUT: "Chuyển đi", TRANSFER_IN: "Nhận chuyển", RETURN: "Hoàn trả", OPENING: "Tồn đầu kỳ" };

export default function ProductManagement() {

    const [products, setProducts] = useState([]);
    const [meta, setMeta] = useState(null);

    const [searchParams, setSearchParams] = useSearchParams();
    const catFromUrl = searchParams.get("cat");
    const warehouseId = Number(searchParams.get("warehouseId")) || undefined;

    const [warehouses, setWarehouses] = useState([]);
    useEffect(() => {
        const controller = new AbortController();
        inventoryApi.getWarehouses(controller.signal)
            .then(({ data }) => { if (!controller.signal.aborted) setWarehouses(Array.isArray(data) ? data : []); })
            .catch(() => {});
        return () => controller.abort();
    }, []);
    const changeWarehouse = (value) => {
        const next = new URLSearchParams(searchParams);
        if (value) next.set("warehouseId", value); else next.delete("warehouseId");
        setSearchParams(next, { replace: true });
    };
    const warehouseName = (id) => warehouses.find((row) => Number(row.warehouseId) === Number(id))?.warehouseName ?? `#${id}`;

    const [q, setQ] = useState("");
    const debouncedQ = useDebounce(q, 500);

    const [page, setPage] = useState(1);
    const [limit] = useState(12);

    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState("");

    const [selectedCatId] = useState(catFromUrl ? Number(catFromUrl) : null);

    const [openProduct, setOpenProduct] = useState(null);

    const [selectedVariant, setSelectedVariant] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [history, setHistory] = useState(null);
    const [historyError, setHistoryError] = useState(false);
    const [historyVersion, setHistoryVersion] = useState(0);
    const selectedVariantId = selectedVariant?.variantId;

    const fetchProducts = useCallback(async (signal) => {

        setLoading(true);
        setErr("");

        try {

            const params = {
                page,
                limit,
                ...(selectedCatId && { category_id: selectedCatId })
            };

            const res = await fetchAllProductsApiForAdminInventerProduct(
                debouncedQ ? { ...params, q: debouncedQ } : params,
                signal
            );

            setProducts(res?.data ?? []);

            setMeta({
                page: res?.meta?.page ?? 1,
                last_page: res?.meta?.last_page ?? 1,
                total: res?.meta?.total ?? 0
            });

        } catch (e) {

            if (e.name !== "CanceledError") {
                setErr("Lỗi tải sản phẩm");
            }

        } finally {
            if (!signal?.aborted) setLoading(false);
        }

    }, [page, limit, debouncedQ, selectedCatId]);



    useEffect(() => {

        const controller = new AbortController();
        fetchProducts(controller.signal);
        return () => controller.abort();

    }, [fetchProducts]);

    useEffect(() => {
        if (!showModal || !selectedVariantId) return undefined;
        const controller = new AbortController();
        setHistory(null);
        setHistoryError(false);
        inventoryApi.history(selectedVariantId, warehouseId, controller.signal).then(({ data }) => {
            if (!controller.signal.aborted) setHistory(data);
        }).catch(() => {
            if (!controller.signal.aborted) setHistoryError(true);
        });
        return () => controller.abort();
    }, [showModal, selectedVariantId, warehouseId, historyVersion]);



    const toggleProduct = (index) => {
        setOpenProduct(openProduct === index ? null : index);
    };

    const openStockModal = (variant) => {
        setSelectedVariant(variant);
        setHistory(null);
        setHistoryError(false);
        setShowModal(true);
    };



    return (

        <div className="pt-1">

            <div className="card shadow-sm">

                <Toolbar>
                    <SearchField label="Tìm sản phẩm trong kho" placeholder="Tìm sản phẩm…"
                        value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} />
                    <select className="form-select" aria-label="Kho" value={warehouseId ?? ""}
                        onChange={(event) => changeWarehouse(event.target.value)}>
                        <option value="">Tất cả kho</option>
                        {warehouses.map((warehouse) => <option key={warehouse.warehouseId} value={warehouse.warehouseId}>{warehouse.warehouseName}</option>)}
                    </select>
                </Toolbar>

                <div className="card-body">

                    {/* LOADING */}

                    {loading && (

                        <div className="row">

                            {[...Array(6)].map((_, i) => (

                                <div key={i} className="col-md-4 mb-3">
                                    <div className="skeleton"></div>
                                </div>

                            ))}

                        </div>

                    )}



                    {!loading && <RequestState error={err} retry={() => fetchProducts()} />}
                    {!loading && !err && products.length === 0 && <EmptyState>Không có sản phẩm.</EmptyState>}

                    <div className="row g-3">

                        {!loading && !err && products.map((p, index) => {

                            const variantStocks = (p.variants || []).map((variant) => getInventoryStock(variant, warehouseId));
                            const totalStock = variantStocks.includes(null) ? null : variantStocks.reduce((sum, stock) => sum + stock, 0);

                            const thumb = p.image
                                ? process.env.REACT_APP_API_URL + p.image
                                : PLACEHOLDER_IMG;

                            return (

                                <div key={p.productId} className="col-xl-3 col-lg-4 col-md-6">

                                    <button type="button"
                                        className="card product-card shadow-sm w-100"
                                        aria-expanded={openProduct === index}
                                        onClick={() => toggleProduct(index)}
                                    >

                                        <div className="text-center bg-light p-3">

                                            <img
                                                src={thumb}
                                                alt={p.productName}
                                                style={{ height: 120, objectFit: "contain" }}
                                            />

                                        </div>

                                        <div className="card-body text-center">

                                            <h6 className="fw-semibold mb-2">
                                                {p.productName}
                                            </h6>

                                            <div className="d-flex justify-content-center gap-2">

                                                <span className="badge bg-light text-dark">
                                                    {p.variants?.length || 0} option
                                                </span>

                                                <span
                                                    className={`badge ${totalStock === null ? "bg-secondary" : totalStock <= 0
                                                        ? "bg-danger"
                                                        : totalStock < 5
                                                            ? "bg-warning text-dark"
                                                            : "bg-success"
                                                        }`}
                                                >
                                                    Tồn: {totalStock ?? "—"}
                                                </span>

                                            </div>

                                        </div>

                                    </button>



                                    {openProduct === index && (

                                        <div className="variant-box mt-2">

                                            {p.variants?.map((v, i) => (

                                                <div
                                                    key={i}
                                                    className="variant-row d-flex justify-content-between align-items-center"
                                                >

                                                    <div>

                                                        <div className="fw-semibold">
                                                            {v.variantName}
                                                        </div>

                                                        <small className="text-muted">
                                                            SKU: {v.sku}
                                                        </small>

                                                    </div>

                                                    <button type="button"
                                                        aria-label={`Xem tồn kho ${v.variantName}`}
                                                        className={`badge border-0 ${variantStocks[i] === null ? "bg-secondary" : variantStocks[i] <= 0
                                                            ? "bg-danger"
                                                            : variantStocks[i] < 5
                                                                ? "bg-warning text-dark"
                                                                : "bg-success"
                                                            }`}
                                                        style={{ cursor: "pointer" }}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            openStockModal(v);
                                                        }}
                                                    >
                                                        {variantStocks[i] ?? "—"}
                                                    </button>

                                                </div>

                                            ))}

                                        </div>

                                    )}

                                </div>

                            )

                        })}

                    </div>

                </div>



                {/* PAGINATION */}

                {!loading && !err && meta && (

                    <div className="card-footer">

                        <ul className="pagination justify-content-center mb-0">

                            <li className={`page-item ${meta.page <= 1 ? "disabled" : ""}`}>
                                <button
                                    className="page-link"
                                    onClick={() => setPage(meta.page - 1)}
                                >
                                    «
                                </button>
                            </li>

                            {[...Array(meta.last_page)].map((_, i) => (

                                <li
                                    key={i}
                                    className={`page-item ${meta.page === i + 1 ? "active" : ""}`}
                                >

                                    <button
                                        className="page-link"
                                        onClick={() => setPage(i + 1)}
                                    >
                                        {i + 1}
                                    </button>

                                </li>

                            ))}

                            <li className={`page-item ${meta.page >= meta.last_page ? "disabled" : ""}`}>
                                <button
                                    className="page-link"
                                    onClick={() => setPage(meta.page + 1)}
                                >
                                    »
                                </button>
                            </li>

                        </ul>

                    </div>

                )}

            </div>



            {/* MODAL */}

            {showModal && selectedVariant && (

                <div className="modal fade show d-block bg-dark bg-opacity-50" role="dialog" aria-modal="true" aria-labelledby="inventory-history-title">

                    <div className="modal-dialog modal-lg modal-dialog-scrollable">

                        <div className="modal-content">

                            <div className="modal-header">

                                <h5 className="modal-title" id="inventory-history-title">
                                    Lịch sử tồn kho · {selectedVariant.variantName}
                                </h5>

                                <button
                                    className="btn-close"
                                    aria-label="Đóng lịch sử tồn kho"
                                    onClick={() => setShowModal(false)}
                                />

                            </div>

                            <div className="modal-body">
                                {historyError ? <p className="alert alert-danger" role="alert">Không tải được lịch sử tồn kho.{" "}
                                    <button className="btn btn-link p-0" onClick={() => setHistoryVersion((value) => value + 1)}>Thử lại</button></p>
                                    : history === null ? <p role="status">Đang tải lịch sử…</p>
                                        : history.length === 0 ? <p className="text-muted">Chưa có biến động tồn kho.</p>
                                            : <div className="table-responsive"><table className="table table-bordered">
                                                <thead><tr><th>Thời gian</th>{!warehouseId && <th>Kho</th>}<th>Loại</th><th>Số lô</th><th>Chứng từ</th><th>Số lượng</th><th>Tồn trước</th><th>Tồn sau</th></tr></thead>
                                                <tbody>{history.map((movement) => (
                                                    <tr key={movement.transactionId}>
                                                        <td className="text-nowrap">{formatDateTime(movement.createdAt)}</td>
                                                        {!warehouseId && <td>{warehouseName(movement.warehouseId)}</td>}
                                                        <td>{movementLabels[movement.transactionType] || movement.transactionType}</td>
                                                        <td>{movement.batchNumber ?? "—"}</td>
                                                        <td>{movement.referenceNo ?? "—"}</td>
                                                        <td>{movement.quantity > 0 ? "+" : ""}{movement.quantity}</td>
                                                        <td>{movement.stockBefore}</td><td>{movement.stockAfter}</td>
                                                    </tr>
                                                ))}</tbody>
                                            </table></div>}
                            </div>

                        </div>

                    </div>

                </div>

            )}

        </div>

    );

}
