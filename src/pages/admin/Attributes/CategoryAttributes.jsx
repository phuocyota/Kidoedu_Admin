import { useCallback, useState } from 'react';
import { Plus } from 'lucide-react';
import { DataTable, FormField, RequestState } from '../../../components/admin/AdminUI';
import { attributeApi, errorMessage } from './attributeApi';
import { dataTypes, moveItem, OrderButtons, useRequest } from './AttributeUI';

const categoryKey = (category) => category.categoryId ?? category.category_id ?? category.id;

function categoryChoices(rows = []) {
    const fullRows = new Map(rows.map((row) => [categoryKey(row), row]));
    const seen = new Set();
    function walk(categories, prefix = '') {
        return (categories ?? []).flatMap((category) => {
            const id = categoryKey(category);
            if (seen.has(id)) return [];
            seen.add(id);
            const row = fullRows.get(id) ?? category;
            const name = prefix + (row.categoryName ?? row.name);
            return [{ id, name }, ...walk(row.children, name + ' › ')];
        });
    }
    return [...walk(rows.filter((row) => !row.parent)), ...walk(rows)];
}

const choicesLoad = (signal) => attributeApi.categories(signal).then(
    (categories) => categoryChoices(categories ?? []),
);

const flags = [
    ['isRequired', 'Bắt buộc'],
    ['isFilterable', 'Cho phép lọc'],
    ['isVariantAxis', 'Dùng làm nhóm option'],
];

const rowId = (row) => row.attribute_id ?? row.attributeId;

export default function CategoryAttributes({ canManage, revision }) {
    const categories = useRequest(choicesLoad, 'Không tải được danh sách danh mục.');
    const [categoryId, setCategoryId] = useState('');
    const [choice, setChoice] = useState('');
    const [draft, setDraft] = useState(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const load = useCallback((signal) => categoryId
        ? attributeApi.category(categoryId, signal) : Promise.resolve([]), [categoryId, revision]);
    const assignments = useRequest(load, 'Không tải được thuộc tính của danh mục.');
    const needsLibrary = canManage && Boolean(categoryId);
    const loadLibrary = useCallback((signal) => needsLibrary
        ? attributeApi.list(undefined, signal) : Promise.resolve([]), [needsLibrary, revision]);
    const library = useRequest(loadLibrary, 'Không tải được thư viện thuộc tính.');
    const rows = draft ?? assignments.data ?? [];
    const available = (library.data ?? []).filter((attribute) =>
        !rows.some((row) => String(rowId(row)) === String(attribute.attributeId)));

    function chooseCategory(value) {
        if (draft && !window.confirm('Bỏ thay đổi chưa lưu của danh mục này?')) return;
        setCategoryId(value);
        setChoice('');
        setDraft(null);
        setError('');
        setNotice('');
    }

    function changeRows(next) {
        setDraft(next);
        setError('');
        setNotice('');
    }

    function changeRow(row, changes) {
        changeRows(rows.map((item) => item === row ? { ...item, ...changes } : item));
    }

    function add() {
        const attribute = available.find((item) => String(item.attributeId) === choice);
        if (!canManage || !attribute) return;
        changeRows([...rows, { attributeId: attribute.attributeId, attribute,
            isRequired: false, isFilterable: false, isVariantAxis: false, groupName: '' }]);
        setChoice('');
    }

    async function save() {
        if (!canManage || pending || !draft || !categoryId) return;
        setPending(true);
        setError('');
        setNotice('');
        try {
            await attributeApi.saveCategory(categoryId, rows.map((row, sortOrder) => ({
                attributeId: rowId(row),
                isVariantAxis: Boolean(row.isVariantAxis),
                isRequired: Boolean(row.isRequired || row.isVariantAxis),
                isFilterable: Boolean(row.isFilterable),
                sortOrder,
                groupName: row.groupName?.trim() || null,
            })));
            setDraft(null);
            setNotice('Đã lưu thuộc tính của danh mục.');
            assignments.retry();
        } catch (err) {
            setError(errorMessage(err, 'Không lưu được thuộc tính của danh mục.'));
        } finally {
            setPending(false);
        }
    }

    const columns = [
        { key: 'attribute', label: 'Thuộc tính', render: ({ attribute }) => <>
            <strong>{attribute.name}</strong>
            <div className="small text-muted">{dataTypes[attribute.dataType]}</div>
        </> },
        ...flags.map(([key, label]) => ({
            key, label, render: (row) => canManage ? <input type="checkbox" className="form-check-input"
                aria-label={`${label} cho ${row.attribute.name}`} checked={Boolean(row[key])}
                disabled={(key === 'isVariantAxis' && row.attribute.dataType !== 'SELECT') || (key === 'isRequired' && row.isVariantAxis)}
                onChange={(event) => {
                    const checked = event.target.checked;
                    changeRow(row, { [key]: checked, ...(key === 'isVariantAxis' && checked ? { isRequired: true } : {}) });
                }} /> : row[key] ? 'Có' : 'Không',
        })),
        { key: 'groupName', label: 'Tên nhóm', render: (row) => canManage ? <input className="form-control" size={14}
            aria-label={`Tên nhóm của ${row.attribute.name}`} value={row.groupName ?? ''} maxLength={100}
            onChange={(event) => changeRow(row, { groupName: event.target.value })} /> : row.groupName || '—' },
        ...(canManage ? [{ key: 'actions', label: 'Thao tác', render: (row) => {
            const index = rows.indexOf(row);
            return <div className="d-flex flex-wrap gap-2">
                <OrderButtons label={row.attribute.name} index={index} count={rows.length}
                    onMove={(direction) => changeRows(moveItem(rows, index, direction))} />
                <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`Bỏ ${row.attribute.name} khỏi danh mục`}
                    onClick={() => changeRows(rows.filter((item) => item !== row))}>Bỏ</button>
            </div>;
        } }] : []),
    ];

    return <section className="card mt-4">
        <div className="card-body">
            <h2 className="h5 mb-3">Thuộc tính theo danh mục</h2>
            <div className="row">
                <div className="col-md-6">
                    <FormField label="Danh mục">
                        <select className="form-select" value={categoryId} disabled={pending || categories.loading || Boolean(categories.error)}
                            onChange={(event) => chooseCategory(event.target.value)}>
                            <option value="">Chọn danh mục</option>
                            {categories.data?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                        </select>
                    </FormField>
                </div>
            </div>
            <RequestState {...categories} empty={categories.data?.length === 0 && 'Chưa có danh mục.'} />
            {categoryId && <RequestState {...assignments} />}
            {notice && <div className="alert alert-success my-3" role="status">{notice}</div>}
            {error && <div className="alert alert-danger my-3" role="alert">{error}</div>}
        </div>
        {categoryId && assignments.data && <fieldset disabled={pending}>
            <DataTable columns={columns} rows={rows} rowKey={rowId} empty="Danh mục chưa có thuộc tính." />
            {canManage && <div className="card-body">
                <RequestState {...library} />
                {library.data && <div className="d-flex align-items-end flex-wrap gap-2 mb-3">
                    <FormField label="Thuộc tính từ thư viện">
                        <select className="form-select" value={choice} onChange={(event) => setChoice(event.target.value)}>
                            <option value="">{available.length ? 'Chọn thuộc tính' : 'Không còn thuộc tính để thêm'}</option>
                            {available.map((attribute) => <option key={attribute.attributeId} value={attribute.attributeId}>
                                {attribute.name} ({dataTypes[attribute.dataType]}){Number(attribute.status) === 0 ? ' · Ngừng dùng' : ''}
                            </option>)}
                        </select>
                    </FormField>
                    <button type="button" className="btn btn-outline-secondary" disabled={!available.some((attribute) => String(attribute.attributeId) === choice)}
                        onClick={add}><Plus size={16} /> Thêm</button>
                </div>}
                <div className="d-flex flex-wrap gap-2">
                    <button type="button" className="btn btn-accent" disabled={!draft || pending} onClick={save}>
                        {pending ? 'Đang lưu…' : 'Lưu'}
                    </button>
                    {draft && <button type="button" className="btn btn-outline-secondary" onClick={() => changeRows(null)}>Bỏ thay đổi</button>}
                </div>
            </div>}
        </fieldset>}
    </section>;
}
