import { Outlet } from 'react-router-dom';
import { MousePointerClick, Wallet } from 'lucide-react';
import { PageHeader, Tabs } from '../../components/admin/AdminUI';

const tabs = [
    { path: '/reports', label: 'Thu chi', icon: Wallet, exact: true },
    { path: '/reports/behavior', label: 'Hành vi khách', icon: MousePointerClick },
];

export default function ReportsAnalytics() {
    return (
        <div className="container-fluid p-3 p-lg-4">
            <PageHeader title="Báo cáo">
                <Tabs items={tabs} label="Loại báo cáo" />
            </PageHeader>
            <Outlet />
        </div>
    );
}
