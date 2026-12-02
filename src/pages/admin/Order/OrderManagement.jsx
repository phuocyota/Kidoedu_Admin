import React, { useEffect, useState } from "react";
import api from "../../../utils/axiosClient";
import { parseInventoryError } from "../../../utils/inventoryHelpers";
import OrderDetailModal from "./OrderDetailModal";
import ExportSlipModal from "./ExportSlipModal";
import CreateOrderModal from "./CreateOrderModal";
import "../../../components/admin/css/statusSelect.css";
import { hasPermission } from "../../../utils/permission";
import { getAuthInfo } from "../../../utils/getAuthInfo";
import { useSearchParams } from "react-router-dom";
import vietqr from '../../../assets/admin/vietqr.png';

const API_BASE = process.env.REACT_APP_API_URL;

/* ======================= Helpers ======================= */
const formatCurrency = (v) =>
    `${new Intl.NumberFormat("vi-VN").format(Number(v))} đ`;

const formatDate = (v) =>
    v ? new Date(v).toLocaleString("vi-VN") : "";

const buildOrderCode = (id) =>
    `DH${String(id).padStart(4, "0")}`;

const getCustomerName = (o) =>
    o.user?.fullName || o.user?.username || "Khách lẻ";
const ROW_STATUS_CLASS = {
    Pending: "table-warning",
    Confirmed: "table-info",
    Shipping: "table-primary",
    Completed: "table-success",
    Cancelled: "table-danger",
};
const orderLabels = { Pending: "Chờ xác nhận", Confirmed: "Đã xác nhận", Shipping: "Đang giao", Completed: "Hoàn tất", Cancelled: "Đã hủy" };

/* ======================= Component ======================= */
export default function OrderManager() {
    const [searchParams] = useSearchParams();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(false);
    const [listError, setListError] = useState("");
    const [q, setQ] = useState(""); // search local
    const [showCreate, setShowCreate] = useState(false);
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(20);
    const [meta, setMeta] = useState({
        totalItems: 0,
        totalPages: 0,
        page: 1,
        limit: 20,
    });
    const [filters, setFilters] = useState({
        status: searchParams.get("status") || "",
        paymentStatus: searchParams.get("paymentStatus") || "",
        fromDate: "",
        toDate: "",
        minTotal: "",
        maxTotal: "",
    });
    const [showCostModal, setShowCostModal] = useState(false);
    const [confirmOrder, setConfirmOrder] = useState(null);
    const [costItems, setCostItems] = useState([]);
    const [confirmPending, setConfirmPending] = useState(false);
    const [confirmError, setConfirmError] = useState("");
    /* ======================= API ======================= */
    const updateFilter = (key, value) => {
        setPage(1);
        setFilters((current) => ({ ...current, [key]: value }));
    };
    const fetchOrders = async (signal) => {
        setLoading(true);
        setListError("");
        try {
            const params = {
                page,
                limit,
                ...(filters.status && { status: filters.status }),
                ...(filters.paymentStatus && { payment_status: filters.paymentStatus }),
                ...(filters.fromDate && { from_date: filters.fromDate }),
                ...(filters.toDate && { to_date: filters.toDate }),
                ...(filters.minTotal !== "" && { min_total: Number(filters.minTotal) }),
                ...(filters.maxTotal !== "" && { max_total: Number(filters.maxTotal) }),
                ...(q.trim() && { q: q.trim() }),
            };
            const res = await api.get(`${API_BASE}/orders`, { params, signal });
            if (signal?.aborted) return;
            if (page > Math.max(1, res?.data?.meta?.totalPages || 0)) {
                setPage(Math.max(1, res?.data?.meta?.totalPages || 0));
                return;
            }
            setOrders(res?.data?.data || []);

            setMeta({
                totalItems: res?.data?.meta?.totalItems || 0,
                totalPages: res?.data?.meta?.totalPages || 0,
                page: res?.data?.meta?.page || 1,
                limit: res?.data?.meta?.limit || 20,
            });
        } catch (err) {
            if (!signal?.aborted) setListError("Không tải được danh sách đơn hàng.");
        } finally {
            if (!signal?.aborted) setLoading(false);
        }
    };
    useEffect(() => {
        const controller = new AbortController();
        const timeout = setTimeout(() => {
            fetchOrders(controller.signal);
        }, 400);

        return () => {
            clearTimeout(timeout);
            controller.abort();
        };
    }, [page, filters, q]);



    const deleteOrder = async (id) => {
        if (!window.confirm("Bạn chắc chắn muốn xóa đơn hàng này?")) return;

        try {
            await api.delete(`${API_BASE}/orders/${id}`);
            await fetchOrders();
        } catch (err) {
            console.error("Lỗi xoá đơn:", err);
            alert(err.response?.data?.message || "Không xóa được đơn hàng.");
        }
    };

    const updateStatus = async (id, status) => {

        if (status === "Confirmed") {
            setConfirmError("");

            try {

                const res = await api.get(`${API_BASE}/orders/${id}`);

                const order = res.data;

                const items = await Promise.all(
                    order.items.map(async (i) => {

                        const res = await api.get(
                            `${API_BASE}/orders/batches/${i.variantId}`
                        );

                        return {
                            variantId: i.variantId,
                            quantity: i.quantity,
                            batches: res.data,
                            unitCost: res.data?.[0]?.unit_cost || 0,
                            batchId: res.data?.[0]?.batch_id || null,
                            productName: i.variant?.product?.productName || "",
                            variantName: i.variant?.variantName || `Biến thể #${i.variantId}`
                        };
                    })
                );
                setCostItems(items);
                setConfirmOrder(order);
                setShowCostModal(true);

                return;

            } catch (err) {

                alert("Không tải được chi tiết đơn");

                return;
            }
        }

        try {

            const adminId = getAuthInfo()?.sub;

            await api.patch(`${API_BASE}/orders/${id}/status`, {
                status,
                adminId,
            });

            setOrders(prev =>
                prev.map(o =>
                    o.orderId === id ? { ...o, status } : o
                )
            );

        } catch (err) {

            alert(parseInventoryError(err, orders.find((order) => order.orderId === id)?.items?.map((item) => ({
                variantId: item.variantId, variantName: item.variant?.variantName,
            }))));

        }
    };
    const submitConfirmOrder = async () => {
        if (confirmPending || !costItems.length || costItems.some((item) => !item.batchId)) return;
        setConfirmPending(true);
        setConfirmError("");
        try {

            await api.post(`${API_BASE}/orders/confirm/${confirmOrder.orderId}`, {
                items: costItems.map(({ variantId, quantity, batchId }) => ({ variantId, quantity, batchId })),
            });

            setOrders(prev =>
                prev.map(o =>
                    o.orderId === confirmOrder.orderId
                        ? { ...o, status: "Confirmed" }
                        : o
                )
            );

            setShowCostModal(false);
            setConfirmOrder(null);

        } catch (err) {

            setConfirmError(parseInventoryError(err, costItems, "Không xác nhận được đơn."));

        } finally {
            setConfirmPending(false);
        }
    };

    /* ======================= FILTER ======================= */




    /* ======================= Order Detail ======================= */
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [showModal, setShowModal] = useState(false);

    const openDetail = (order) => {
        setSelectedOrder(order);
        setShowModal(true);
    };

    const closeDetail = () => {
        setShowModal(false);
        setSelectedOrder(null);
    };
    /* ======================= Export Slip ======================= */
    const [showExport, setShowExport] = useState(false);
    const [exportOrder, setExportOrder] = useState(null);

    const openExportSlip = async (orderId) => {
        try {
            const res = await api.get(`${API_BASE}/orders/${orderId}`);

            setExportOrder(res.data);
            setShowExport(true);
        } catch (err) {
            console.error("Lỗi tải phiếu xuất kho:", err);
            alert("Không thể mở phiếu xuất kho!");
        }
    };

    const closeExportSlip = () => {
        setShowExport(false);
        setExportOrder(null);
    };
    const PAYMENT_STATUS_MAP = {
        Pending: { label: "Chờ thanh toán", color: "warning" },
        Paid: { label: "Đã thanh toán", color: "success" },
        Failed: { label: "Thanh toán thất bại", color: "danger" },
        Cancelled: { label: "Đã hủy", color: "secondary" },
        Expired: { label: "Hết hạn", color: "dark" },
    };
    const PAYMENT_METHOD_MAP = {
        momo: {
            label: "MoMo",
            icon: "https://homepage.momocdn.net/fileuploads/svg/momo-file-240411162904.svg",
        },
        vnpay: {
            label: "VNPay",
            icon: "https://stcd02206177151.cloud.edgevnpay.vn/assets/images/logo-icon/logo-primary.svg",
        },
        vietqr: {
            label: "VietQR",
            icon: vietqr,
        },
        cod: {
            label: "COD",
            icon: "https://cdn-icons-png.flaticon.com/512/1041/1041872.png",
        },
    };

    /* ======================= RENDER ======================= */
    return (
        <div className="card shadow-sm">
            <div className="card-body">

                {/* Header */}
                <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
                    <button
                        className="btn btn-success"
                        onClick={() => setShowCreate(true)}
                    >
                        + Tạo đơn hàng
                    </button>

                    <div className="kido-order-filters">
                        <label>Tìm kiếm
                        <input
                            type="search"
                            aria-label="Tìm kiếm đơn hàng"
                            className="form-control"
                            placeholder="Mã đơn, khách hàng"
                            value={q}
                            onChange={(e) => { setQ(e.target.value); setPage(1); }}
                        />
                        </label>



                        <label>Trạng thái đơn
                        <select className="form-select" aria-label="Trạng thái đơn hàng"
                            value={filters.status} onChange={(e) => updateFilter("status", e.target.value)}>
                            <option value="">Tất cả</option>
                            {Object.entries(orderLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
                        </select>
                        </label>
                        <label>Thanh toán
                        <select
                            aria-label="Trạng thái thanh toán"
                            className="form-select"
                            value={filters.paymentStatus}
                            onChange={(e) =>
                                updateFilter("paymentStatus", e.target.value)
                            }
                        >
                            <option value="">Tất cả</option>
                            <option value="Pending">Chờ thanh toán</option>
                            <option value="Paid">Đã thanh toán</option>
                            <option value="Failed">Thất bại</option>
                            <option value="Expired">Hết hạn</option>
                        </select>
                        </label>
                        <label>Từ ngày
                        <input
                            type="date"
                            aria-label="Từ ngày"
                            className="form-control"
                            value={filters.fromDate}
                            onChange={(e) =>
                                updateFilter("fromDate", e.target.value)
                            }
                        />
                        </label>

                        <label>Đến ngày
                        <input
                            type="date"
                            aria-label="Đến ngày"
                            className="form-control"
                            value={filters.toDate}
                            onChange={(e) =>
                                updateFilter("toDate", e.target.value)
                            }
                        />
                        </label>

                        <label>Tổng tiền từ
                        <input
                            type="number"
                            aria-label="Tổng tiền từ"
                            min={0}
                            className="form-control"
                            placeholder="₫"
                            value={filters.minTotal}
                            onChange={(e) =>
                                updateFilter("minTotal", e.target.value)
                            }
                        />
                        </label>

                        <label>Tổng tiền đến
                        <input
                            type="number"
                            aria-label="Tổng tiền đến"
                            min={0}
                            className="form-control"
                            placeholder="₫"
                            value={filters.maxTotal}
                            onChange={(e) =>
                                updateFilter("maxTotal", e.target.value)
                            }
                        />
                        </label>
                        <button
                            className="btn btn-outline-secondary"
                            onClick={() => {
                                setQ("");
                                setPage(1);
                                setFilters({
                                    status: "",
                                    paymentStatus: "",
                                    fromDate: "",
                                    toDate: "",
                                    minTotal: "",
                                    maxTotal: "",
                                });
                            }}
                        >
                            Xóa bộ lọc
                        </button>

                    </div>

                </div>

                {/* Table */}
                <div className="table-responsive">
                    <table className="table align-middle table-hover kido-orders-table">
                        <thead className="table-light">
                            <tr>
                                <th>Mã đơn</th>
                                <th>Khách hàng</th>
                                {/* <th>Email</th>
                                <th>SĐT</th> */}
                                <th>Ngày đặt</th>
                                <th>Trạng thái</th>
                                <th>Phương thức</th>
                                <th>Thanh toán</th>
                                <th>Giảm giá</th>
                                <th className="text-end">Tổng tiền</th>
                                <th className="text-center">Thao tác</th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading && (
                                <tr>
                                    <td colSpan={9} className="text-center py-4" role="status">
                                        Đang tải...
                                    </td>
                                </tr>
                            )}

                            {!loading && listError && <tr><td colSpan={9} className="text-center py-4" role="alert">
                                {listError} <button type="button" className="btn btn-link p-0" onClick={() => fetchOrders()}>Thử lại</button>
                            </td></tr>}
                            {!loading && !listError && orders.length === 0 && (
                                <tr>
                                    <td colSpan={9} className="text-center py-4">
                                        Không có đơn hàng nào.
                                    </td>
                                </tr>
                            )}

                            {!loading && !listError &&
                                orders.map((o) => (
                                    <tr
                                        key={o.orderId}
                                        className={ROW_STATUS_CLASS[o.status] || ""}
                                    >

                                        <td>
                                                <button
                                                    className={`btn btn-link p-0 fw-semibold ${o.user?.customerType === "business" ? "text-danger" : ""}`}
                                                    onClick={() => openDetail(o)}
                                                    style={{ textDecoration: "none" }}
                                                >
                                                    {buildOrderCode(o.orderId)}
                                                </button>
                                        </td>


                                        <td>{getCustomerName(o)}</td>

                                        {/* 
                                        <td>{o.user?.email || ""}</td>
                                        <td>{o.shippingAddress?.phone_number || ""}</td>
                                        */}

                                        <td>{formatDate(o.orderDate)}</td>


                                        <td>
                                            {hasPermission(["order.update"]) ? (
                                                <select
                                                    className="form-select status-select"
                                                    aria-label={`Trạng thái ${buildOrderCode(o.orderId)}`}
                                                    value={o.status}
                                                    onChange={(e) => updateStatus(o.orderId, e.target.value)}
                                                >
                                                    {Object.entries(orderLabels).map(([key, label]) => <option key={key} value={key} className={`opt-${key.toLowerCase()}`}>{label}</option>)}
                                                </select>
                                            ) : (
                                                <span>{orderLabels[o.status] || o.status}</span>
                                            )}
                                        </td>

                                        <td className="text-start fw-semibold align-middle">
                                            <div className="d-flex align-items-center gap-2">
                                                {PAYMENT_METHOD_MAP[o.paymentMethod]?.icon && (
                                                    <img
                                                        src={PAYMENT_METHOD_MAP[o.paymentMethod].icon}
                                                        alt={o.paymentMethod}
                                                        style={{ width: 24, height: 24, objectFit: "contain" }}
                                                    />
                                                )}
                                                <span>
                                                    {PAYMENT_METHOD_MAP[o.paymentMethod]?.label || "Không xác định"}
                                                </span>
                                            </div>
                                        </td>


                                        <td className="text-start fw-semibold ">
                                            <span className={`align-middle badge bg-${PAYMENT_STATUS_MAP[o.paymentStatus]?.color || "dark"}`}>
                                                {PAYMENT_STATUS_MAP[o.paymentStatus]?.label || "Không xác định"}
                                            </span>
                                        </td>
                                        <td className="fw-semibold">
                                            {o.promotion?.discount_value != null ? (
                                                <span className="badge bg-success">
                                                    {o.promotion.name}
                                                </span>
                                            ) : (
                                                <span>{o.discountAmount > 0 ? formatCurrency(o.discountAmount) : "—"}</span>
                                            )}
                                        </td>

                                        <td className="text-end fw-semibold">
                                            {formatCurrency(o.totalAmount ?? o.subtotal)}
                                        </td>


                                        <td className="text-center">
                                            <button
                                                className="btn btn-sm btn-primary me-2"
                                                onClick={() => openExportSlip(o.orderId)}
                                            >
                                                Phiếu XK
                                            </button>

                                            {hasPermission(["order.delete"]) && (
                                                <button
                                                    className="btn btn-sm btn-danger"
                                                    onClick={() => deleteOrder(o.orderId)}
                                                >
                                                    Xoá
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
                {!listError && meta.totalPages > 1 && <nav aria-label="Phân trang đơn hàng" className="d-flex gap-2 justify-content-end align-items-center">
                    <button type="button" className="btn btn-outline-secondary" disabled={page <= 1}
                        onClick={() => setPage((current) => current - 1)}>Trước</button>
                    <span>Trang {page} / {meta.totalPages}</span>
                    <button type="button" className="btn btn-outline-secondary" disabled={page >= meta.totalPages}
                        onClick={() => setPage((current) => current + 1)}>Sau</button>
                </nav>}
                <OrderDetailModal
                    show={showModal}
                    onClose={closeDetail}
                    order={selectedOrder}
                />
                <ExportSlipModal
                    show={showExport}
                    onClose={closeExportSlip}
                    order={exportOrder}
                />
                {showCreate && <CreateOrderModal
                    show={showCreate}
                    onClose={() => setShowCreate(false)}
                    onCreated={() => {
                        if (page === 1) fetchOrders();
                        else setPage(1);
                    }}
                />}
                {showCostModal && (

                    <div className="modal fade show" style={{ display: "block" }}>
                        <div className="modal-dialog modal-lg">
                            <div className="modal-content">

                                <div className="modal-header">
                                    <h5 className="modal-title">
                                        Chọn giá nhập để xác nhận đơn
                                    </h5>

                                    <button
                                        className="btn-close"
                                        aria-label="Đóng xác nhận đơn"
                                        disabled={confirmPending}
                                        onClick={() => setShowCostModal(false)}
                                    />
                                </div>

                                <div className="modal-body">
                                    <p className="small text-muted">Kho sẽ được trừ khi chuyển sang Đang vận chuyển</p>

                                    <table className="table">
                                        <thead>
                                            <tr>
                                                <th>Sản phẩm</th>
                                                <th>Biến thể</th>
                                                <th>Số lượng</th>
                                                <th>Giá nhập</th>
                                            </tr>
                                        </thead>

                                        <tbody>

                                            {costItems.map((item, index) => (
                                                <tr key={index}>

                                                    <td>{item.productName}</td>

                                                    <td>{item.variantName}</td>

                                                    <td>{item.quantity}</td>

                                                    <td>

                                                        <select
                                                            className="form-select"
                                                            aria-label={`Lô cho ${item.variantName}`}
                                                            disabled={confirmPending}
                                                            value={item.batchId ?? ""}
                                                            onChange={(e) => {
                                                                const batchId = Number(e.target.value);
                                                                if (batchId) setCostItems((current) => current.map((row, rowIndex) =>
                                                                    rowIndex === index ? { ...row, batchId } : row));
                                                            }}
                                                        >
                                                            {!item.batches.length && <option value="">Không có lô còn tồn</option>}
                                                            {item.batches.map(b => (
                                                                <option key={b.batch_id} value={b.batch_id}>
                                                                    {Number(b.unit_cost).toLocaleString("vi-VN")} đ
                                                                    · {b.warehouse_name || "Kho chưa xác định"} · Tồn {b.remaining_quantity}
                                                                </option>
                                                            ))}
                                                        </select>

                                                    </td>

                                                </tr>
                                            ))}

                                        </tbody>
                                    </table>

                                </div>

                                <div className="modal-footer">
                                    {confirmError && <p role="alert" className="alert alert-danger w-100 mb-0" style={{ whiteSpace: "pre-line" }}>{confirmError}</p>}

                                    <button
                                        className="btn btn-secondary"
                                        disabled={confirmPending}
                                        onClick={() => setShowCostModal(false)}
                                    >
                                        Huỷ
                                    </button>

                                    <button
                                        className="btn btn-success"
                                        disabled={confirmPending || !costItems.length || costItems.some((item) => !item.batchId)}
                                        onClick={submitConfirmOrder}
                                    >
                                        {confirmPending ? "Đang xác nhận…" : "Xác nhận đơn"}
                                    </button>

                                </div>

                            </div>
                        </div>
                    </div>

                )}
            </div >
        </div >
    );
}
