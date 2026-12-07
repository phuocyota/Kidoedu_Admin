import api from '../../../utils/axiosClient';

const unwrap = (res) => res.data?.data ?? res.data;
const list = (path, params, signal) => api.get(path, { params, signal }).then(unwrap);
const attributes = '/attributes';
const options = (id) => `${attributes}/${id}/options`;
const categoryAttributes = (id) => `/categories/${id}/attributes`;
const tags = '/tags';

export const attributeApi = {
    list: (params, signal) => list(attributes, params, signal),
    get: (id, signal) => list(`${attributes}/${id}`, undefined, signal),
    create: (data) => api.post(attributes, data).then(unwrap),
    update: (id, data) => api.patch(`${attributes}/${id}`, data).then(unwrap),
    remove: (id) => api.delete(`${attributes}/${id}`).then(unwrap),
    addOption: (id, data) => api.post(options(id), data).then(unwrap),
    updateOption: (id, optionId, data) => api.patch(`${options(id)}/${optionId}`, data).then(unwrap),
    removeOption: (id, optionId) => api.delete(`${options(id)}/${optionId}`).then(unwrap),
    categories: (signal) => list('/categories', undefined, signal),
    category: (id, signal) => list(categoryAttributes(id), undefined, signal),
    saveCategory: (id, data) => api.put(categoryAttributes(id), { attributes: data }).then(unwrap),
};

export const tagApi = {
    list: (q, signal) => list(tags, { q: q || undefined, status: 'all' }, signal),
    create: (name) => api.post(tags, { name }).then(unwrap),
    update: (id, data) => api.patch(`${tags}/${id}`, data).then(unwrap),
    remove: (id) => api.delete(`${tags}/${id}`).then(unwrap),
    merge: (id, targetId) => api.post(`${tags}/${id}/merge`, { targetId }).then(unwrap),
    split: (id, names) => api.post(`${tags}/${id}/split`, { names }).then(unwrap),
};

export const errorMessage = (error, fallback) => {
    const message = error.response?.data?.message;
    return (Array.isArray(message) ? message.filter(Boolean).join(' · ') : message) || fallback;
};
export const isConflict = (error) => error.response?.status === 409;
