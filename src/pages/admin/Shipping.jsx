import { Link } from 'react-router-dom';
import { hasPermission } from '../../utils/permission';

export default function Shipping() {
    return (
        <section className="card shadow-sm m-3">
            <div className="card-body p-4">
                <h1 className="h4">Vận chuyển</h1>
                <p className="text-muted">Theo dõi đơn đang giao và mở chi tiết để xem thông tin giao hàng.</p>
                {hasPermission(['order.read']) && <Link className="btn btn-primary" to="/orders?status=Shipping">Xem đơn đang giao</Link>}
            </div>
        </section>
    )
}
