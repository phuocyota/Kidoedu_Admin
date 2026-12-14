import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { PageHeader, RequestState } from '../../../components/admin/AdminUI';
import { getWarehouseOverview } from '../../../services/warehouse';
import WarehouseOverviewDashboard from './WarehouseOverviewDashboard';
import './css/InventoryManager.css';
import './css/WarehouseOverview.css';

const businessDay = (offset = 0) => {
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
    const day = new Date(`${today}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + offset);
    return day.toISOString().slice(0, 10);
};

export default function WareHouse() {
    const [days, setDays] = useState(30);
    const [overview, setOverview] = useState(null);
    const [overviewLoading, setOverviewLoading] = useState(true);
    const [overviewError, setOverviewError] = useState('');
    const [overviewVersion, setOverviewVersion] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        setOverviewLoading(true);
        setOverviewError('');
        getWarehouseOverview({ from: businessDay(1 - days), to: businessDay(), }, controller.signal)
            .then((data) => setOverview(data))
            .catch((error) => {
                if (!controller.signal.aborted) setOverviewError(error.response?.data?.message || 'Không tải được số liệu tổng quan kho.');
            })
            .finally(() => { if (!controller.signal.aborted) setOverviewLoading(false); });
        return () => controller.abort();
    }, [days, overviewVersion]);

    return (
        <section className="admin-page">
            <PageHeader title="Tổng quan kho" description="Số dư, biến động nhập xuất và cảnh báo, cộng gộp tất cả kho."
                actions={<>
                    <select className="form-select w-auto" aria-label="Khoảng thời gian biểu đồ" value={days} onChange={(event) => setDays(Number(event.target.value))}>
                        <option value={7}>7 ngày</option>
                        <option value={30}>30 ngày</option>
                        <option value={90}>90 ngày</option>
                    </select>
                    <button type="button" className="btn btn-outline-secondary" onClick={() => setOverviewVersion((value) => value + 1)} disabled={overviewLoading}><RefreshCw size={16} /> Làm mới</button>
                </>} />
            {overview
                ? <div aria-busy={overviewLoading} className={overviewLoading ? 'warehouse-refreshing' : undefined}>
                    <WarehouseOverviewDashboard data={overview} />
                </div>
                : <div className="card mb-3"><RequestState loading={overviewLoading} error={overviewError}
                    retry={() => setOverviewVersion((value) => value + 1)} /></div>}
            {overview && overviewError && <div className="alert alert-warning mt-2" role="alert">{overviewError}</div>}
        </section>
    );
}
