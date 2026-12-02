import client from '../utils/axiosClient';

export const financeApi = {
    summary: (params, signal) => client.get('/finance/summary', { params, signal }),
    vouchers: (params, signal) => client.get('/finance/money-vouchers', { params, signal }),
};
