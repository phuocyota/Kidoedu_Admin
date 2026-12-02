import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable, PageHeader, RequestState, StatusBadge } from '../../components/admin/AdminUI';
import { paymentMethodsApi } from '../../services/paymentMethods';
import { hasPermission } from '../../utils/permission';

const errorMessage = (err, fallback) => err?.response?.data?.message || fallback;

export default function Payment() {
    const [methods, setMethods] = useState([]);
    const [request, setRequest] = useState({ loading: true, error: '' });
    const [saving, setSaving] = useState('');
    const [notice, setNotice] = useState(null);

    const load = useCallback((signal) => {
        setRequest({ loading: true, error: '' });
        paymentMethodsApi.list(signal)
            .then(({ data }) => {
                setMethods(Array.isArray(data) ? data : []);
                setRequest({ loading: false, error: '' });
            })
            .catch((err) => {
                if (signal?.aborted) return;
                setRequest({ loading: false, error: errorMessage(err, 'Không tải được danh sách phương thức thanh toán.') });
            });
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        load(controller.signal);
        return () => controller.abort();
    }, [load]);

    const toggle = async (method) => {
        const enabled = !method.enabled;
        setSaving(method.code);
        setNotice(null);
        try {
            const { data } = await paymentMethodsApi.setEnabled(method.code, enabled);
            setMethods((list) => list.map((m) => (m.code === method.code ? { ...m, enabled: data.enabled } : m)));
            setNotice({ tone: 'success', text: `Đã ${data.enabled ? 'bật' : 'tắt'} "${method.label}".` });
        } catch (err) {
            setNotice({ tone: 'danger', text: errorMessage(err, 'Cập nhật thất bại, vui lòng thử lại.') });
        } finally {
            setSaving('');
        }
    };

    const enabledCount = methods.filter((m) => m.enabled).length;

    const columns = [
        { key: 'label', label: 'Phương thức', render: (m) => <span className="fw-semibold">{m.label}</span> },
        { key: 'code', label: 'Mã', render: (m) => <code>{m.code}</code> },
        {
            key: 'status',
            label: 'Trạng thái',
            render: (m) => <StatusBadge tone={m.enabled ? 'positive' : 'neutral'}>{m.enabled ? 'Đang bật' : 'Đã tắt'}</StatusBadge>,
        },
        {
            key: 'toggle',
            label: 'Hiển thị cho khách',
            className: 'text-end',
            render: (m) => (
                <div className="form-check form-switch d-inline-flex justify-content-end m-0">
                    <input
                        className="form-check-input"
                        type="checkbox"
                        role="switch"
                        aria-label={`${m.enabled ? 'Tắt' : 'Bật'} ${m.label}`}
                        checked={m.enabled}
                        disabled={saving !== '' || (m.enabled && enabledCount <= 1)}
                        title={m.enabled && enabledCount <= 1 ? 'Phải bật ít nhất một phương thức' : undefined}
                        onChange={() => toggle(m)}
                    />
                </div>
            ),
        },
    ];

    return (
        <>
            <PageHeader
                title="Thanh toán"
                description="Bật hoặc tắt các phương thức thanh toán khách hàng thấy khi đặt hàng."
                actions={hasPermission(['order.read']) && (
                    <Link className="btn btn-outline-primary" to="/orders?paymentStatus=Pending">Xem đơn chờ thanh toán</Link>
                )}
            />
            {notice && (
                <div className={`alert alert-${notice.tone} py-2`} role="status">{notice.text}</div>
            )}
            <div className="card">
                {request.loading || request.error
                    ? <RequestState {...request} retry={() => load()} />
                    : <DataTable columns={columns} rows={methods} rowKey={(m) => m.code} empty="Chưa có phương thức thanh toán." />}
            </div>
        </>
    );
}
