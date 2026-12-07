import { useCallback, useState } from 'react';
import { Plus } from 'lucide-react';
import { DataTable, RequestState } from '../../../components/admin/AdminUI';
import AttributeEditor from './AttributeEditor';
import CategoryAttributes from './CategoryAttributes';
import { attributeApi, errorMessage, isConflict } from './attributeApi';
import { ActionDialog, dataTypes, ItemStatus, ListFilters, useRequest } from './AttributeUI';

const columns = [
    { key: 'name', label: 'Tên', render: ({ name }) => <strong>{name}</strong> },
    { key: 'code', label: 'Mã' },
    { key: 'dataType', label: 'Kiểu dữ liệu', render: ({ dataType }) => dataTypes[dataType] },
    { key: 'unit', label: 'Đơn vị', render: ({ unit }) => unit || '—' },
    { key: 'options', label: 'Số giá trị option', render: ({ options }) => options?.length ?? 0 },
    { key: 'status', label: 'Trạng thái', render: ({ status }) => <ItemStatus status={status} /> },
];

function DeleteAttribute({ attribute, canManage, onClose, onSaved }) {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const [used, setUsed] = useState(false);

    async function submit(deactivate) {
        if (!canManage || pending) return;
        setPending(true);
        setError('');
        try {
            if (deactivate) await attributeApi.update(attribute.attributeId, { status: 0 });
            else await attributeApi.remove(attribute.attributeId);
            onSaved(deactivate ? 'Đã ngừng dùng thuộc tính.' : 'Đã xoá thuộc tính.');
        } catch (err) {
            if (!deactivate) setUsed(isConflict(err));
            const fallback = isConflict(err) ? 'Thuộc tính đang được sản phẩm sử dụng. Hãy chọn Ngừng dùng.'
                : 'Không xử lý được thuộc tính.';
            setError(errorMessage(err, fallback));
        } finally {
            setPending(false);
        }
    }

    return <ActionDialog title="Xoá thuộc tính" pending={pending} error={error} onClose={onClose} danger
        onSubmit={used ? undefined : () => submit(false)} submitLabel="Xoá"
        extraActions={used && Number(attribute.status) !== 0 && <button type="button" className="btn btn-primary"
            disabled={pending} onClick={() => submit(true)}>{pending ? 'Đang xử lý…' : 'Ngừng dùng'}</button>}>
        <p className="mb-0">Xoá thuộc tính <strong>{attribute.name}</strong> và các giá trị option của thuộc tính này?</p>
        {used && Number(attribute.status) === 0 && <p className="mt-2 mb-0">Thuộc tính hiện đã ngừng dùng.</p>}
    </ActionDialog>;
}

export default function AttributeTab({ canManage }) {
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState('');
    const [editor, setEditor] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [notice, setNotice] = useState('');
    const [revision, setRevision] = useState(0);
    const load = useCallback((signal) => attributeApi.list({
        q: query || undefined, status: status === '' ? undefined : Number(status),
    }, signal), [query, status]);
    const request = useRequest(load, 'Không tải được danh sách thuộc tính.');

    function refresh() {
        request.retry();
        setRevision((value) => value + 1);
    }

    function saved(message) {
        setEditor(null);
        setDeleting(null);
        setNotice(message);
        refresh();
    }

    const tableColumns = [...columns, {
        key: 'actions', label: 'Thao tác', render: (row) => <div className="d-flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm btn-outline-secondary"
                aria-label={`${canManage ? 'Sửa' : 'Xem'} thuộc tính ${row.name}`}
                onClick={() => { setNotice(''); setEditor({ id: row.attributeId }); }}>{canManage ? 'Sửa' : 'Xem'}</button>
            {canManage && <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`Xoá thuộc tính ${row.name}`}
                onClick={() => { setNotice(''); setDeleting(row); }}>Xoá</button>}
        </div>,
    }];

    return <>
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        <div className="card">
            <ListFilters label="Tìm thuộc tính" placeholder="Tìm theo tên hoặc mã" inactiveLabel="Ngừng dùng"
                status={status} setStatus={setStatus} setQuery={setQuery}>
                {canManage && <button type="button" className="btn btn-accent"
                    onClick={() => { setNotice(''); setEditor({}); }}><Plus size={16} /> Thêm thuộc tính</button>}
            </ListFilters>
            <RequestState {...request} />
            {request.data && <DataTable columns={tableColumns} rows={request.data} rowKey={(row) => row.attributeId}
                empty="Không tìm thấy thuộc tính." />}
        </div>
        <CategoryAttributes canManage={canManage} revision={revision} />
        {editor && <AttributeEditor id={editor.id} canManage={canManage}
            onClose={() => setEditor(null)} onRefresh={refresh} onSaved={saved} />}
        {canManage && deleting && <DeleteAttribute attribute={deleting} canManage={canManage}
            onClose={() => setDeleting(null)} onSaved={saved} />}
    </>;
}
