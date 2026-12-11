import { useState } from "react";
import { buildOrderCode } from "../../../utils/orderCode";
import { getOrderShipping } from "../../../utils/orderShipping";

const BUYER_TYPE_LABELS = { company: "Công ty", individual: "Cá nhân" };

function InvoiceDetails({ order }) {
    const [copyStatus, setCopyStatus] = useState("");
    const invoice = order.invoice;
    const name = order.invoiceName ?? invoice?.name;
    const taxCode = order.invoiceTaxCode ?? invoice?.taxCode;
    const fields = [
        ["Loại", BUYER_TYPE_LABELS[order.invoiceBuyerType ?? invoice?.buyerType]],
        ["Tên", name],
        ["MST", taxCode],
        ["Địa chỉ", order.invoiceAddress ?? invoice?.address],
        ["Email nhận hoá đơn", order.invoiceEmail ?? invoice?.email],
        ["Người mua hàng", order.invoiceBuyerName ?? invoice?.buyerName],
    ];

    async function copyText(text, successMessage) {
        try {
            await navigator.clipboard.writeText(text);
            setCopyStatus(successMessage);
        } catch {
            setCopyStatus("Không thể sao chép. Hãy kiểm tra quyền clipboard của trình duyệt.");
        }
    }

    function copyInvoice() {
        const text = fields.filter(([, value]) => value)
            .map(([label, value]) => `${label}: ${value}`)
            .join("\n");
        copyText(text, "Đã sao chép thông tin hoá đơn.");
    }

    return (
        <section className="border-top pt-3 mt-3">
            <h6 className="fw-bold mb-2">Xuất hoá đơn VAT</h6>
            {name ? (
                <>
                    {fields.map(([label, value]) => (
                        <p className="mb-1" key={label}>
                            <strong>{label}:</strong> {value || "—"}
                            {label === "MST" && taxCode && (
                                <button type="button" className="btn btn-sm btn-outline-secondary ms-2"
                                    onClick={() => copyText(taxCode, "Đã sao chép MST.")}>
                                    Sao chép MST
                                </button>
                            )}
                        </p>
                    ))}
                    <button type="button" className="btn btn-sm btn-outline-secondary mt-2" onClick={copyInvoice}>
                        Sao chép thông tin hoá đơn
                    </button>
                    <div role="status" className={copyStatus ? "small mt-2" : "visually-hidden"}>{copyStatus}</div>
                </>
            ) : <p className="mb-0 text-muted">Khách không lấy hoá đơn</p>}
        </section>
    );
}

export default function OrderDetailModal({ show, onClose, order }) {
    if (!show || !order) return null;
    const business = order.user?.business;
    const shipping = getOrderShipping(order);

    return (
        <div className="modal fade show d-block bg-dark bg-opacity-50" role="dialog" aria-modal="true" aria-labelledby="order-detail-title" tabIndex="-1">
            <div className="modal-dialog modal-lg modal-dialog-scrollable">
                <div className="modal-content">

                    <div className="modal-header">
                        <h5 className="modal-title" id="order-detail-title">
                            Chi tiết đơn hàng {buildOrderCode(order.orderId)}
                        </h5>
                        <button className="btn-close" aria-label="Đóng chi tiết đơn" onClick={onClose}></button>
                    </div>

                    <div className="modal-body">

                        <section>
                            <h6 className="fw-bold mb-2">Giao hàng</h6>
                            <p className="mb-1"><strong>Người nhận:</strong> {shipping.name || order.user?.username || "Khách lẻ"}</p>
                            <p className="mb-1"><strong>SĐT:</strong> {shipping.phone || "—"}</p>
                            <p className="mb-0"><strong>Địa chỉ:</strong> {shipping.address || "—"}</p>
                        </section>

                        <InvoiceDetails key={order.orderId} order={order} />

                        <section className="border-top pt-3 mt-3">
                            <h6 className="fw-bold mb-2">Thông tin khách hàng</h6>
                            {order.companyName && <p className="mb-1">{order.companyName}</p>}
                            {business?.businessEmail ? (<p className="mb-1"><strong>Email công ty:</strong> {business.businessEmail}</p>) : (<p className="mb-1"><strong>Email:</strong> {order.user?.email || "—"}</p>)}
                            {business?.taxId && <p className="mb-0"><strong>MST:</strong> {business.taxId}</p>}
                        </section>
                        {/* Sản phẩm */}
                        <h6 className="fw-bold mt-3">Danh sách sản phẩm</h6>
                        <div className="table-responsive"><table className="table">
                            <thead>
                                <tr>
                                    <th>Sản phẩm</th>
                                    <th className="text-center">SL</th>
                                    <th className="text-end">Giá</th>
                                    <th className="text-end">Thành tiền</th>
                                </tr>
                            </thead>
                            <tbody>
                                {order.items?.map((item) => (
                                    <tr key={item.orderItemId ?? item.itemId}>
                                        <td>{item.productName} {item.variantName}</td>
                                        <td className="text-center">{item.quantity}</td>
                                        <td className="text-end">
                                            {new Intl.NumberFormat("vi-VN").format(item.pricePerUnit)} đ
                                        </td>
                                        <td className="text-end">
                                            {new Intl.NumberFormat("vi-VN").format(item.pricePerUnit * item.quantity)} đ
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table></div>

                        {/* Tổng tiền */}
                        <h5 className="text-end fw-bold">
                            Tổng cộng:{" "}
                            {new Intl.NumberFormat("vi-VN").format(order.totalAmount)} đ
                        </h5>
                    </div>

                    <div className="modal-footer">
                        <button className="btn btn-secondary" onClick={onClose}>
                            Đóng
                        </button>
                    </div>

                </div>
            </div>
        </div>
    );
}

