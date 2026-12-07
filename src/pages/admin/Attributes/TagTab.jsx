import { useCallback, useEffect, useId, useState } from 'react';
import { DataTable, FormField, RequestState, StatusBadge } from '../../../components/admin/AdminUI';
import { errorMessage, isConflict, tagApi } from './attributeApi';
import { ActionDialog, ItemStatus, ListFilters, useRequest } from './AttributeUI';

const tagNameMax = 100;
const cleanName = (name) => name.replace(/\s+/g, ' ').trim();
const nameKey = (name) => cleanName(name).toLocaleLowerCase('vi');
const splitNames = (raw) => {
    const names = raw.split(/[,;\n]/).map(cleanName).filter(Boolean);
    return names.filter((name, index) => names.findIndex((item) => nameKey(item) === nameKey(name)) === index);
};
const productNumber = (count) => Number(count ?? 0).toLocaleString('vi-VN');

function CreateTagDialog({ onClose, onSaved }) {
    const hintId = useId();
    const [name, setName] = useState('');
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const preview = splitNames(name);

    async function submit() {
        setPending(true);
        setError('');
        try {
            const created = await tagApi.create(name);
            onSaved(`Đã thêm ${created.length} Tag.`);
        } catch (err) {
            setError(errorMessage(err, 'Không thêm được Tag.'));
        } finally {
            setPending(false);
        }
    }

    return <ActionDialog title="Thêm Tag" onClose={onClose} onSubmit={submit} submitLabel="Thêm Tag"
        pending={pending} error={error} submitDisabled={!preview.length}>
        <FormField label="Tên Tag">
            <textarea className="form-control" rows={2} maxLength={1000} autoFocus value={name}
                aria-describedby={hintId} onChange={(event) => {
                    setName(event.target.value);
                    setError('');
                }} />
        </FormField>
        <p className="form-text mb-0" id={hintId}>Có thể nhập nhiều tag, cách nhau bằng dấu phẩy</p>
        <div className="bg-light rounded p-3 mt-3">
            <h3 className="h6">Xem trước</h3>
            <div className="d-flex flex-wrap gap-2" aria-live="polite">
                {preview.map((part) => <span className="badge text-bg-secondary text-wrap" key={part}>{part}</span>)}
            </div>
        </div>
    </ActionDialog>;
}

function MergeTarget({ source, target, setTarget }) {
    const [search, setSearch] = useState('');
    const [query, setQuery] = useState('');
    useEffect(() => {
        const timeout = setTimeout(() => setQuery(search.trim()), 250);
        return () => clearTimeout(timeout);
    }, [search]);
    const request = useRequest(useCallback((signal) => tagApi.list(query, signal), [query]), 'Không tải được Tag đích.');
    const candidates = (request.data ?? []).filter((item) => item.id !== source.id && item.id !== target?.id);
    if (target) candidates.unshift(target);

    return <>
        <p>Các sản phẩm đang có Tag <strong>{source.name}</strong> sẽ chuyển sang Tag đích. Tag này sẽ bị xoá.</p>
        <FormField label="Tìm Tag đích" className="mb-3">
            <input type="search" className="form-control" placeholder="Nhập tên Tag" value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }} />
        </FormField>
        <RequestState {...request} />
        <FormField label="Tag đích">
            <select className="form-select" value={target?.id ?? ''} required
                onChange={(event) => setTarget(candidates.find((item) => String(item.id) === event.target.value) ?? null)}>
                <option value="">{request.data && !candidates.length ? 'Không tìm thấy Tag đích' : 'Chọn Tag đích'}</option>
                {candidates.map((item) => <option key={item.id} value={item.id}>
                    {item.name}{Number(item.status) === 0 ? ' · Đã ẩn' : ''}
                </option>)}
            </select>
        </FormField>
        {Number(target?.status) === 0 && <p className="form-text mb-0">Tag đích sẽ được hiện lại sau khi gộp.</p>}
    </>;
}

function SplitInputs({ inputs, setInputs, preview, productCount }) {
    return <>
        <p>Các sản phẩm đang có Tag này sẽ nhận những Tag dưới đây. Tên đã có sẽ được dùng lại. Tag gốc sẽ bị xoá.</p>
        {inputs.map((value, index) => <div className="d-flex align-items-end gap-2 mb-2" key={index}>
            <FormField label={`Tên Tag ${index + 1}`} className="flex-grow-1">
                <input className="form-control" value={value} maxLength={tagNameMax}
                    onChange={(event) => setInputs(inputs.map((name, i) => i === index ? event.target.value : name))} />
            </FormField>
            <button type="button" className="btn btn-outline-danger" aria-label={`Bỏ tên Tag ${index + 1}`}
                onClick={() => setInputs(inputs.filter((_, i) => i !== index))}>Bỏ</button>
        </div>)}
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setInputs([...inputs, ''])}>Thêm tên</button>
        <div className="bg-light rounded p-3 mt-3">
            <h3 className="h6">Xem trước</h3>
            <p className="mb-2">{preview.length} Tag · {productNumber(productCount)} sản phẩm</p>
            <div className="d-flex flex-wrap gap-2" aria-live="polite">
                {preview.map((name) => <span className="badge text-bg-secondary text-wrap" key={name}>{name}</span>)}
            </div>
            {preview.length < 2 && <p className="small mb-0 mt-2">Cần ít nhất hai tên Tag khác nhau.</p>}
        </div>
    </>;
}

const titles = { rename: 'Đổi tên Tag', remove: 'Xoá Tag', split: 'Tách Tag', merge: 'Gộp Tag' };
const labels = { rename: 'Lưu tên', remove: 'Xoá', split: 'Tách', merge: 'Gộp Tag' };

function TagAction({ action, allTags, canManage, onClose, onMerge, onSaved }) {
    const { type, tag } = action;
    const [name, setName] = useState(tag.name);
    const [inputs, setInputs] = useState(() => {
        const parts = splitNames(tag.name);
        return parts.length < 2 ? [...parts, ''] : parts;
    });
    const [target, setTarget] = useState(action.target ?? null);
    const [conflict, setConflict] = useState(null);
    const [error, setError] = useState('');
    const [pending, setPending] = useState(false);
    const preview = splitNames(inputs.join(','));
    const originalInSplit = preview.some((part) => nameKey(part) === nameKey(tag.name));

    async function submit() {
        if (!canManage || pending) return;
        setPending(true);
        setError('');
        setConflict(null);
        try {
            if (type === 'rename') {
                await tagApi.update(tag.id, { name: cleanName(name) });
                onSaved('Đã đổi tên Tag.');
            } else if (type === 'merge') {
                const result = await tagApi.merge(tag.id, target.id);
                onSaved(`Đã gộp vào Tag “${result.target?.name ?? target.name}”, cập nhật ${productNumber(result.products)} sản phẩm.`);
            } else if (type === 'split') {
                const result = await tagApi.split(tag.id, preview);
                onSaved(`Đã tách thành ${result.tags?.length ?? preview.length} Tag, cập nhật ${productNumber(result.products)} sản phẩm.`);
            } else {
                const result = await tagApi.remove(tag.id);
                onSaved(`Đã xoá Tag khỏi ${productNumber(result.removedFromProducts)} sản phẩm.`);
            }
        } catch (err) {
            setError(errorMessage(err, 'Không xử lý được Tag.'));
            if (type === 'rename' && isConflict(err)) {
                const match = (item) => item.id !== tag.id && nameKey(item.name) === nameKey(name);
                let duplicate = allTags.find(match);
                if (!duplicate) {
                    try {
                        duplicate = (await tagApi.list(cleanName(name))).find(match);
                    } catch {
                        // Keep the conflict visible and allow selecting a target manually.
                    }
                }
                setConflict({ target: duplicate ?? null });
            }
        } finally {
            setPending(false);
        }
    }

    return <ActionDialog title={titles[type]} onClose={onClose} onSubmit={submit} submitLabel={labels[type]} pending={pending}
        error={error} danger={type === 'remove'}
        submitDisabled={(type === 'rename' && (!cleanName(name) || Boolean(conflict))) ||
            (type === 'merge' && !target) || (type === 'split' && (preview.length < 2 || originalInSplit))}
        extraActions={conflict && <button type="button" className="btn btn-outline-secondary"
            onClick={() => onMerge(conflict.target)}>Gộp vào…</button>}>
        {type === 'rename' && <FormField label="Tên Tag">
            <input className="form-control" maxLength={tagNameMax} required value={name} onChange={(event) => {
                setName(event.target.value);
                setConflict(null);
                setError('');
            }} />
        </FormField>}
        {type === 'merge' && <MergeTarget source={tag} target={target} setTarget={setTarget} />}
        {type === 'split' && <>
            <p className="fw-semibold">{tag.name}</p>
            <SplitInputs inputs={inputs} setInputs={setInputs} preview={preview} productCount={tag.productCount} />
            {originalInSplit && <p className="small text-danger mt-2 mb-0">Tên mới phải khác tên Tag đang tách.</p>}
        </>}
        {type === 'remove' && <p className="mb-0">
            Xoá Tag <strong>{tag.name}</strong> và gỡ Tag này khỏi <strong>{productNumber(tag.productCount)} sản phẩm</strong>?
        </p>}
    </ActionDialog>;
}

export default function TagTab({ canManage }) {
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState('');
    const [action, setAction] = useState(null);
    const [pending, setPending] = useState(false);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const load = useCallback((signal) => tagApi.list(query, signal), [query]);
    const request = useRequest(load, 'Không tải được danh sách Tag.');
    const rows = (request.data ?? []).filter((row) => status === '' || Number(row.status) === Number(status));

    function saved(message) {
        setAction(null);
        setNotice(message);
        request.retry();
    }

    function open(type, tag) {
        if (!canManage || pending) return;
        setNotice('');
        setError('');
        setAction({ type, tag });
    }

    async function toggle(tag) {
        if (!canManage || pending) return;
        const active = Number(tag.status) === 1;
        setPending(true);
        setNotice('');
        setError('');
        try {
            await tagApi.update(tag.id, { status: active ? 0 : 1 });
            saved(active ? 'Đã ẩn Tag.' : 'Đã hiện Tag.');
        } catch (err) {
            setError(errorMessage(err, 'Không đổi được trạng thái Tag.'));
        } finally {
            setPending(false);
        }
    }

    const columns = [
        { key: 'name', label: 'Tên', render: (row) => <div className="d-flex flex-wrap gap-2 align-items-center">
            <strong>{row.name}</strong>
            {/[,;]/.test(row.name) && <StatusBadge tone="warning">Nên tách</StatusBadge>}
        </div> },
        { key: 'productCount', label: 'Số sản phẩm', render: (row) => productNumber(row.productCount) },
        { key: 'status', label: 'Trạng thái', render: (row) => <ItemStatus status={row.status} inactive="Đã ẩn" /> },
    ];
    if (canManage) columns.push({
        key: 'actions', label: 'Thao tác', render: (row) => {
            const toggleLabel = Number(row.status) === 1 ? 'Ẩn' : 'Hiện';
            return <div className="d-flex flex-wrap gap-2">
                <button type="button" className="btn btn-sm btn-outline-secondary" disabled={pending}
                    aria-label={`Đổi tên Tag ${row.name}`} onClick={() => open('rename', row)}>Đổi tên</button>
                <button type="button" className="btn btn-sm btn-outline-secondary" disabled={pending}
                    aria-label={`${toggleLabel} Tag ${row.name}`} onClick={() => toggle(row)}>{toggleLabel}</button>
                <button type="button" className="btn btn-sm btn-outline-secondary" disabled={pending}
                    aria-label={`Gộp Tag ${row.name} vào Tag khác`} onClick={() => open('merge', row)}>Gộp vào…</button>
                <button type="button" className={`btn btn-sm ${/[,;]/.test(row.name) ? 'btn-accent' : 'btn-outline-secondary'}`}
                    disabled={pending} aria-label={`Tách Tag ${row.name}`} onClick={() => open('split', row)}>Tách</button>
                <button type="button" className="btn btn-sm btn-outline-danger" disabled={pending}
                    aria-label={`Xoá Tag ${row.name}`} onClick={() => open('remove', row)}>Xoá</button>
            </div>;
        },
    });

    return <>
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <div className="card">
            <ListFilters label="Tìm Tag" placeholder="Tìm theo tên Tag" inactiveLabel="Đã ẩn"
                status={status} setStatus={setStatus} setQuery={setQuery}>
                {canManage && <button type="button" className="btn btn-primary" disabled={pending}
                    onClick={() => open('create')}>Thêm Tag</button>}
            </ListFilters>
            <RequestState {...request} />
            {request.data && <DataTable columns={columns} rows={rows} rowKey={(row) => row.id} empty="Không tìm thấy Tag." />}
        </div>
        {canManage && action && (action.type === 'create'
            ? <CreateTagDialog onClose={() => setAction(null)} onSaved={saved} />
            : <TagAction key={action.type} action={action} allTags={request.data ?? []} canManage={canManage}
                onClose={() => setAction(null)} onSaved={saved} onMerge={(target) => setAction({ ...action, type: 'merge', target })} />)}
    </>;
}
