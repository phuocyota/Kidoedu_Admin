import client from '../utils/axiosClient';

export const paymentMethodsApi = {
    list: (signal) => client.get('/payment-methods', { signal }),
    setEnabled: (code, enabled) => client.patch(`/payment-methods/${encodeURIComponent(code)}`, { enabled }),
};
