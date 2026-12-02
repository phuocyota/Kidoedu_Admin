import { Link } from 'react-router-dom';
import { hasPermission } from '../../utils/permission';

export default function Payment() {
    return (
        <section className="card shadow-sm m-3">
            <div className="card-body p-4">
                <h1 className="h4">Thanh toán</h1>
                <p className="text-muted">Theo dõi phương thức và trạng thái thanh toán của từng đơn hàng.</p>
                {hasPermission(['order.read']) && <Link className="btn btn-primary" to="/orders?paymentStatus=Pending">Xem đơn chờ thanh toán</Link>}
            </div>
        </section>
    )
}
