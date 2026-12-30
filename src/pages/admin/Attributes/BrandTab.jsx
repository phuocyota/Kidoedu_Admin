import { useEffect, useRef, useState } from 'react';
import { DataTable, FormField, RequestState } from '../../../components/admin/AdminUI';
import { brandApi, errorMessage } from './attributeApi';
import { ActionDialog, ItemStatus, ListFilters, useRequest } from './AttributeUI';

const titles = { create: 'Thêm thương hiệu', edit: 'Sửa thương hiệu', remove: 'Xoá thương hiệu' };
const labels = { create: 'Thêm thương hiệu', edit: 'Lưu', remove: 'Xoá' };
const logoTypes = ['image/png', 'image/jpeg', 'image/webp'];

function BrandLogo({ src }) {
    if (!src) return <span className="text-muted">Chưa có</span>;
    const url = /^(data:|blob:|https?:\/\/)/i.test(src) ? src : `${process.env.REACT_APP_API_URL || ''}${src}`;
    return <img src={url} alt="Logo thương hiệu" className="bg-white border rounded"
        width={72} height={36} style={{ objectFit: 'contain' }} />;
}

export default function BrandTab({ canManage }) {
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState('');
    const [action, setAction] = useState(null);
    const [name, setName] = useState('');
    const logoInput = useRef(null);
    const [logo, setLogo] = useState(null);
    const [removeLogo, setRemoveLogo] = useState(false);
    const preview = logo?.url || (!removeLogo && action?.brand?.logoUrl);
    useEffect(() => () => {
        if (logo) URL.revokeObjectURL(logo.url);
    }, [logo]);
    const [pending, setPending] = useState(false);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const request = useRequest(brandApi.list, 'Không tải được danh sách thương hiệu.');
    const search = query.toLocaleLowerCase('vi');
    const rows = (request.data ?? []).filter((row) =>
        (status === '' || String(row.status) === status) && row.name.toLocaleLowerCase('vi').includes(search));

    function chooseLogo(event) {
        const file = event.target.files[0];
        if (!file) return;
        setError('');
        if (!logoTypes.includes(file.type) || file.size > 2 * 1024 * 1024) {
            event.target.value = '';
            setLogo(null);
            setError('Vui lòng chọn ảnh PNG, JPG hoặc WebP có dung lượng tối đa 2MB.');
            return;
        }
        setRemoveLogo(false);
        setLogo({ file, url: URL.createObjectURL(file) });
    }

    function open(type, brand) {
        setNotice('');
        setError('');
        setName(brand?.name ?? '');
        setAction({ type, brand });
    }

    function close() {
        setAction(null);
        setLogo(null);
        setRemoveLogo(false);
        setError('');
    }

    async function save(operation, message) {
        if (!canManage || pending) return;
        setPending(true);
        setNotice('');
        setError('');
        try {
            await operation();
            close();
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
        const nextName = name.trim();
        return save(async () => {
            let saved = brand;
            if (type === 'create') saved = await brandApi.create(nextName);
            else if (nextName !== brand.name) {
                await brandApi.update(brand.id, { name: nextName });
                saved = { ...brand, name: nextName };
            }
            try {
                if (logo) await brandApi.uploadLogo(saved.id, logo.file);
                else if (removeLogo && saved.logoUrl) await brandApi.removeLogo(saved.id);
            } catch (err) {
                if (saved !== brand) {
                    setAction({ type: 'edit', brand: saved });
                    request.retry();
                }
                throw err;
            }
        }, type === 'create' ? 'Đã thêm thương hiệu.' : 'Đã cập nhật thương hiệu.');
    }

    const columns = [
        { key: 'logoUrl', label: 'Logo', render: (row) => <BrandLogo src={row.logoUrl} /> },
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
                    aria-label={`Sửa thương hiệu ${row.name}`} onClick={() => open('edit', row)}>Sửa</button>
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
                : <>
                    <FormField label="Tên thương hiệu">
                        <input className="form-control" maxLength={100} required autoFocus value={name} onChange={(event) => {
                            setName(event.target.value);
                            setError('');
                        }} />
                    </FormField>
                    <FormField label="Logo (không bắt buộc)" className="mt-3">
                        <input ref={logoInput} className="form-control" type="file" accept={logoTypes.join(',')} onChange={chooseLogo} />
                    </FormField>
                    <div className="form-text">PNG, JPG hoặc WebP, tối đa 2MB. Nên dùng ảnh ngang, nền trong suốt hoặc trắng.</div>
                    {preview && <div className="d-flex align-items-center gap-2 mt-2">
                        <BrandLogo src={preview} />
                        <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => {
                            logoInput.current.value = '';
                            setLogo(null);
                            setRemoveLogo(true);
                            setError('');
                        }}>Gỡ logo</button>
                    </div>}
                </>}
        </ActionDialog>}
    </>;
}
