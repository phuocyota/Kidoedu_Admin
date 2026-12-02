import { useEffect, useRef, useState } from 'react';
import { createIdempotencyKey, parseInventoryError } from '../../../utils/inventoryHelpers';

// Bind results to the current query so a route or filter change never renders stale rows.
export function useInventoryQuery(load, queryKey) {
    const [version, setVersion] = useState(0);
    const [state, setState] = useState(null);
    const key = JSON.stringify([queryKey, version]);
    useEffect(() => {
        const controller = new AbortController();
        if (queryKey == null) return undefined;
        load(controller.signal).then(({ data }) => {
            if (!controller.signal.aborted) setState({ key, data });
        }).catch((error) => {
            if (!controller.signal.aborted) setState({ key, error: parseInventoryError(error, [], 'Không tải được dữ liệu kho.') });
        });
        return () => controller.abort();
    }, [key, load, queryKey]);
    const current = state?.key === key ? state : null;
    return { data: current?.data, error: current?.error, loading: queryKey != null && !current, retry: () => setVersion((value) => value + 1) };
}

export function useInventoryAction() {
    const busy = useRef(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const run = async (action, { items, fallback, warehouses } = {}) => {
        if (busy.current) return false;
        busy.current = true;
        setPending(true);
        setError('');
        try {
            await action();
            return true;
        } catch (requestError) {
            setError(parseInventoryError(requestError, items, fallback || 'Không thể lưu thao tác kho. Vui lòng thử lại.', warehouses));
            return false;
        } finally {
            busy.current = false;
            setPending(false);
        }
    };
    return { run, pending, error, setError };
}

export function useDocumentKey() {
    const [key, setKey] = useState(createIdempotencyKey);
    return { key, renew: () => setKey(createIdempotencyKey()) };
}

export function useCursorPagination() {
    const [cursors, setCursors] = useState([null]);
    return {
        cursor: cursors.at(-1),
        page: cursors.length,
        reset: () => setCursors([null]),
        previous: () => setCursors((current) => current.length > 1 ? current.slice(0, -1) : current),
        next: (cursor) => setCursors((current) => [...current, cursor]),
    };
}

// A counts submission may be retried after a network failure. A changed draft is a new update.
export function useCountsKey() {
    const last = useRef(null);
    return {
        forPayload: (payload) => {
            const signature = JSON.stringify(payload);
            if (last.current?.signature !== signature) last.current = { signature, key: createIdempotencyKey() };
            return last.current.key;
        },
        reset: () => { last.current = null; },
    };
}
