import client from '../utils/axiosClient';

/** Khuyến mãi: một bảng, type = ORDER | PRODUCT | PRODUCT_DETAIL | CATEGORY, refId = id đối tượng. */
export const PROMOTION_TYPES = {
    ORDER: 'Cả đơn hàng',
    PRODUCT: 'Sản phẩm',
    PRODUCT_DETAIL: 'SKU (phân loại)',
    CATEGORY: 'Danh mục',
};

export const getPromotions = (params) => client.get('/promotions', { params }).then((res) => res.data);
export const getPromotion = (id) => client.get(`/promotions/${id}`).then((res) => res.data);
export const createPromotion = (data) => client.post('/promotions', data);
export const updatePromotion = (id, data) => client.put(`/promotions/${id}`, data);
export const deletePromotion = (id) => client.delete(`/promotions/${id}`);
export const getHomeDataUltraFast = () => client.get('/promotions/home-promotions').then((res) => res.data);
export const applyVoucher = (data) => client.post('/promotions/apply-voucher', data);

/** Gợi ý đối tượng áp dụng theo type → [{ value, label }]. */
export async function searchPromotionTargets(type, q) {
    const term = (q || '').trim();
    if (type === 'PRODUCT_DETAIL') {
        const { data } = await client.get('/products/admin-inventory-skus', { params: { q: term, limit: 30 } });
        return (data?.data ?? []).map((s) => ({ value: s.productDetailId, label: `${s.productName} — ${s.variantName}${s.barcode ? ` · ${s.barcode}` : ''}` }));
    }
    if (type === 'PRODUCT') {
        const { data } = await client.get('/products/admin', { params: { q: term, limit: 30 } });
        return (data?.data ?? []).map((p) => ({ value: p.productId, label: p.productName }));
    }
    if (type === 'CATEGORY') {
        const { data } = await client.get('/categories');
        const flat = [];
        const walk = (list, prefix = '') => (list ?? []).forEach((c) => {
            const name = c.categoryName ?? c.name;
            flat.push({ value: c.categoryId ?? c.category_id ?? c.id, label: prefix + name });
            walk(c.children, prefix + name + ' › ');
        });
        walk((Array.isArray(data) ? data : data?.data ?? []).filter((c) => !c.parent));
        const needle = term.toLocaleLowerCase('vi');
        return flat.filter((c) => !needle || c.label.toLocaleLowerCase('vi').includes(needle)).slice(0, 50);
    }
    return [];
}
