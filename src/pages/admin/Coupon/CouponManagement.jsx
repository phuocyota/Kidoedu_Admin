import React, { useEffect, useState } from 'react';
import { getPromotions } from '../../../services/promotion';
import PromotionTab from './PromotionTab';
import PromotionBannerTab from './PromotionBannerTab';

export default function CouponManagement() {
    const [activeTab, setActiveTab] = useState('promotion');
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    const load = async () => {
        setLoading(true);
        setError(false);
        try {
            setData(await getPromotions());
        } catch {
            setError(true);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    return (
        <div className="container mt-4">

            {/* Tabs */}
            <ul className="nav nav-tabs mb-3">
                <li className="nav-item">
                    <button
                        className={`nav-link ${activeTab === 'promotion' ? 'active' : ''}`}
                        onClick={() => setActiveTab('promotion')}
                    >
                        Quản lý khuyến mãi
                    </button>
                </li>

                <li className="nav-item">
                    <button
                        className={`nav-link ${activeTab === 'banner' ? 'active' : ''}`}
                        onClick={() => setActiveTab('banner')}
                    >
                        Banner khuyến mãi
                    </button>
                </li>
            </ul>

            {/* Content */}
            {loading && <p role="status">Đang tải khuyến mãi…</p>}
            {error && <p className="alert alert-danger" role="alert">Không tải được danh sách khuyến mãi.{' '}
                <button type="button" className="btn btn-link p-0" onClick={load}>Thử lại</button></p>}
            {!error && activeTab === 'promotion' && (
                <PromotionTab data={data} reload={load} />
            )}

            {!error && !loading && activeTab === 'banner' && (
                <PromotionBannerTab promotions={data} />
            )}
        </div>
    );
}
