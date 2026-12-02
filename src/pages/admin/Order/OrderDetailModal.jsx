import { buildOrderCode } from "../../../utils/orderCode";
export default function OrderDetailModal({ show, onClose, order }) {
    if (!show || !order) return null;
    const business = order.user?.business;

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

                        {/* Thông tin khách */}
                        <h6 className="fw-bold mb-2">Thông tin khách hàng</h6>
                        <p className="mb-1"><strong>Họ tên:</strong> {order.shippingAddress?.fullName || order.user?.username || "Khách lẻ"}</p>
                        <p className="mb-3"><strong>SĐT:</strong> {order.shippingAddress?.phoneNumber}</p>
                        <p className="mb-3"><strong>Địa chỉ:</strong> {order.shippingAddress?.street} {order.shippingAddress?.ward} {order.shippingAddress?.district} {order.shippingAddress?.city}</p>
                        <p className="mb-3">{order?.companyName}</p>
                        {business?.businessEmail ? (<p className="mb-3"><strong>Email công ty:</strong> {business.businessEmail}</p>) : (<p className="mb-3"><strong>Email:</strong> {order.user?.email || "—"}</p>)}
                        {business?.taxId && <p className="mb-3"><strong>MST:</strong> {business.taxId}</p>}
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

