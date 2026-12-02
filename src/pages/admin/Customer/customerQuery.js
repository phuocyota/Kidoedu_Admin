import { useEffect, useState } from 'react';

export function useCustomerQuery(load, fallback, notFound) {
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        load(controller.signal).then(({ data }) => {
            if (!controller.signal.aborted) setResult({ load, attempt, data });
        }).catch((requestError) => {
            if (controller.signal.aborted) return;
            const status = requestError.response?.status;
            const missing = status === 404 && Boolean(notFound);
            const error = status === 403 ? 'Bạn không có quyền xem thông tin khách hàng.'
                : missing ? notFound : fallback;
            setResult({ load, attempt, error, canRetry: status !== 403 && !missing });
        });
        return () => controller.abort();
    }, [load, fallback, notFound, attempt]);

    const current = result?.load === load && result.attempt === attempt ? result : null;
    return {
        data: current?.data,
        loading: !current,
        error: current?.error,
        retry: current?.canRetry ? () => setAttempt((value) => value + 1) : undefined,
    };
}
