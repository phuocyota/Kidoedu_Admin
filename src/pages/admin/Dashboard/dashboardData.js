import { useEffect, useState } from 'react';
import axios from 'axios';

export const businessTimeZone = 'Asia/Ho_Chi_Minh';
export const formatNumber = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format;
export const formatMoney = new Intl.NumberFormat('vi-VN', {
    style: 'currency', currency: 'VND',
}).format;
export const formatPercent = new Intl.NumberFormat('vi-VN', {
    style: 'percent', maximumFractionDigits: 1,
}).format;

export function businessDate(offset = 0) {
    const today = new Intl.DateTimeFormat('sv-SE', {
        timeZone: businessTimeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date());
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
}

export function shortDate(date) {
    const [, month, day] = String(date).slice(0, 10).split('-');
    return day && month ? `${day}/${month}` : date;
}

export function useDashboardData(path, range) {
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState();
    const requestKey = `${path}:${range ?? ''}:${attempt}`;

    useEffect(() => {
        const controller = new AbortController();
        const token = localStorage.getItem('access_token');
        const to = businessDate();
        const starts = {
            '7days': businessDate(-6),
            '30days': businessDate(-29),
            month: `${to.slice(0, 7)}-01`,
            year: `${to.slice(0, 4)}-01-01`,
        };

        axios.get(`${process.env.REACT_APP_API_URL}/${path}`, {
            params: range ? { from: starts[range], to } : undefined,
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
            signal: controller.signal,
            timeout: 12000,
        }).then(({ data }) => {
            if (!controller.signal.aborted) {
                setResult({ requestKey, data, error: !data || typeof data !== 'object' });
            }
        }).catch(() => {
            if (!controller.signal.aborted) setResult({ requestKey, error: true });
        });

        return () => controller.abort();
    }, [path, range, requestKey]);

    return {
        data: result?.requestKey === requestKey ? result.data : undefined,
        error: result?.requestKey === requestKey && result.error,
        loading: result?.requestKey !== requestKey,
        retry: () => setAttempt((value) => value + 1),
    };
}
