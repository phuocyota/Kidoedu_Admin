import client from '../utils/axiosClient';

export const customersApi = {
    list: (params, signal) => client.get('/customers', { params, signal }),
    detail: (id, signal) => client.get(`/customers/${encodeURIComponent(id)}`, { signal }),
};
