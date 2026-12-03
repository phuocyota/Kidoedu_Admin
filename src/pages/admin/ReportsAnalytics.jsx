import CashFlowReport from './Finance/CashFlowReport';

export default function ReportsAnalytics() {
    return (
        <div className="container-fluid p-3 p-lg-4">
            <h1 className="h4 mb-3">Báo cáo</h1>
            <CashFlowReport />
        </div>
    );
}
