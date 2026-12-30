import { useState } from 'react';
import { DataTable, FormField, RequestState } from '../../../components/admin/AdminUI';
import { brandApi, errorMessage } from './attributeApi';
import { ActionDialog, ItemStatus, ListFilters, useRequest } from './AttributeUI';

const titles = { create: 'Thêm thương hiệu', rename: 'Đổi tên thương hiệu', remove: 'Xoá thương hiệu' };
const labels = { create: 'Thêm thương hiệu', rename: 'Lưu tên', remove: 'Xoá' };

export default function BrandTab({ canManage }) {
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState('');
    const [action, setAction] = useState(null);
    const [name, setName] = useState('');
    const [pending, setPending] = useState(false);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const request = useRequest(brandApi.list, 'Không tải được danh sách thương hiệu.');
    const search = query.toLocaleLowerCase('vi');
    const rows = (request.data ?? []).filter((row) =>
        (status === '' || String(row.status) === status) && row.name.toLocaleLowerCase('vi').includes(search));

    function open(type, brand) {
        setNotice('');
        setError('');
        setName(brand?.name ?? '');
        setAction({ type, brand });
    }

    function close() {
        setAction(null);
        setError('');
    }

    async function save(operation, message) {
        if (!canManage || pending) return;
        setPending(true);
        setNotice('');
        setError('');
        try {
            await operation();
            setAction(null);
            setNotice(message);
            request.retry();
        } catch (err) {
            setError(errorMessage(err, 'Không xử lý được thương hiệu.'));
        } finally {
            setPending(false);
        }
    }

    function submit() {
        const { type, brand } = action;
        if (type === 'remove') return save(() => brandApi.remove(brand.id), 'Đã xoá thương hiệu.');
        if (type === 'create') return save(() => brandApi.create(name.trim()), 'Đã thêm thương hiệu.');
        return save(() => brandApi.update(brand.id, { name: name.trim() }), 'Đã đổi tên thương hiệu.');
    }

    const columns = [
        { key: 'name', label: 'Tên', render: (row) => <strong>{row.name}</strong> },
        { key: 'productCount', label: 'Sản phẩm đang hiển thị', render: (row) => Number(row.productCount ?? 0).toLocaleString('vi-VN') },
        { key: 'status', label: 'Trạng thái', render: (row) => <ItemStatus status={row.status} inactive="Đã ẩn" /> },
    ];
    if (canManage) columns.push({
        key: 'actions', label: 'Thao tác', render: (row) => {
            const active = Number(row.status) === 1;
            const toggleLabel = active ? 'Ẩn' : 'Hiện';
            return <div className="d-flex flex-wrap gap-2">
                <button type="button" className="btn btn-sm btn-outline-secondary" disabled={pending}
                    aria-label={`Đổi tên thương hiệu ${row.name}`} onClick={() => open('rename', row)}>Đổi tên</button>
                <button type="button" className="btn btn-sm btn-outline-secondary" disabled={pending}
                    aria-label={`${toggleLabel} thương hiệu ${row.name}`}
                    onClick={() => save(() => brandApi.update(row.id, { status: active ? 0 : 1 }),
                        active ? 'Đã ẩn thương hiệu.' : 'Đã hiện thương hiệu.')}>{toggleLabel}</button>
                <button type="button" className="btn btn-sm btn-outline-danger" disabled={pending}
                    aria-label={`Xoá thương hiệu ${row.name}`} onClick={() => open('remove', row)}>Xoá</button>
            </div>;
        },
    });

    return <>
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {!action && error && <div className="alert alert-danger" role="alert">{error}</div>}
        <div className="card">
            <ListFilters label="Tìm thương hiệu" placeholder="Tìm theo tên thương hiệu" inactiveLabel="Đã ẩn"
                status={status} setStatus={setStatus} setQuery={setQuery}>
                {canManage && <button type="button" className="btn btn-primary" disabled={pending}
                    onClick={() => open('create')}>Thêm thương hiệu</button>}
            </ListFilters>
            <RequestState {...request} />
            {request.data && <DataTable columns={columns} rows={rows} rowKey={(row) => row.id} empty="Không tìm thấy thương hiệu." />}
        </div>
        {canManage && action && <ActionDialog title={titles[action.type]} submitLabel={labels[action.type]}
            onClose={close} onSubmit={submit} pending={pending} error={error} danger={action.type === 'remove'}
            submitDisabled={action.type !== 'remove' && !name.trim()}>
            {action.type === 'remove' ? <p className="mb-0">Xoá thương hiệu <strong>{action.brand.name}</strong>?</p>
                : <FormField label="Tên thương hiệu">
                    <input className="form-control" maxLength={100} required autoFocus value={name} onChange={(event) => {
                        setName(event.target.value);
                        setError('');
                    }} />
                </FormField>}
        </ActionDialog>}
    </>;
}
