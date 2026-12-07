import { useCallback, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { FormField, RequestState } from '../../../components/admin/AdminUI';
import { attributeApi, errorMessage, isConflict } from './attributeApi';
import { ActionDialog, dataTypes, hasOptions, ItemStatus, moveItem, OrderButtons, useRequest } from './AttributeUI';

const empty = { name: '', code: '', dataType: 'TEXT', unit: '', description: '', status: 1 };
const sortedOptions = (options = []) => [...options].sort((a, b) =>
    a.sortOrder - b.sortOrder || a.optionId - b.optionId);
const editableOption = (option) => ({ ...option, key: option.optionId, status: Number(option.status) });
const normalizeFields = (form) => ({
    name: form.name.trim(),
    dataType: form.dataType,
    unit: form.unit?.trim() || null,
    description: form.description?.trim() || null,
    status: Number(form.status),
});
const changes = (before, after) => Object.fromEntries(Object.entries(after).filter(([key, value]) => before[key] !== value));

function OptionRows({ options, setOptions, onAdd }) {
    const update = (key, change) => setOptions(options.map((option) => option.key === key ? { ...option, ...change } : option));

    return <section className="mt-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
            <h3 className="h6 mb-0">Giá trị option</h3>
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onAdd}>
                <Plus size={15} /> Thêm giá trị
            </button>
        </div>
        <p className="small text-muted">Thay đổi giá trị được gửi khi bấm Lưu.</p>
        {options.length === 0 && <p className="text-muted mb-0">Chưa có giá trị option.</p>}
        {options.map((option, index) => {
            const label = option.label || `giá trị ${index + 1}`;
            const shortColor = option.colorHex?.match(/^#([\da-f])([\da-f])([\da-f])$/i);
            const pickerColor = shortColor ? '#' + shortColor.slice(1).map((digit) => digit.repeat(2)).join('')
                : /^#[\da-f]{6}/i.test(option.colorHex) ? option.colorHex.slice(0, 7) : '#000000';
            return <div key={option.key} className="border rounded p-2 mb-2">
                <div className="row g-2 align-items-end">
                    <div className="col-sm">
                        <FormField label={`Nhãn giá trị ${index + 1}`}>
                            <input className="form-control" required maxLength={100} value={option.label}
                                onChange={(event) => update(option.key, { label: event.target.value })} />
                        </FormField>
                    </div>
                    {option.colorHex && <div className="col-auto">
                        <FormField label={`Màu của giá trị ${index + 1}`}>
                            <input type="color" className="form-control form-control-color" value={pickerColor}
                                onChange={(event) => update(option.key, { colorHex: event.target.value })} />
                        </FormField>
                    </div>}
                    <div className="col-auto">
                        {option.colorHex ? <button type="button" className="btn btn-sm btn-outline-secondary"
                            aria-label={`Bỏ màu của ${label}`} onClick={() => update(option.key, { colorHex: null })}>Bỏ màu</button>
                            : <button type="button" className="btn btn-sm btn-outline-secondary"
                                aria-label={`Đặt màu cho ${label}`} onClick={() => update(option.key, { colorHex: '#000000' })}>Đặt màu</button>}
                    </div>
                </div>
                <div className="d-flex align-items-center gap-2 flex-wrap mt-2">
                    <select className="form-select form-select-sm w-auto" aria-label={`Trạng thái của ${label}`}
                        value={option.status} onChange={(event) => update(option.key, { status: Number(event.target.value) })}>
                        <option value={1}>Đang dùng</option>
                        <option value={0}>Ngừng dùng</option>
                    </select>
                    <OrderButtons label={label} index={index} count={options.length}
                        onMove={(direction) => setOptions(moveItem(options, index, direction))} />
                    <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`Xoá ${label}`}
                        onClick={() => setOptions(options.filter((item) => item.key !== option.key))}>Xoá</button>
                </div>
            </div>;
        })}
    </section>;
}

function EditorForm({ attribute, canManage, onClose, onRefresh, onSaved }) {
    const [form, setForm] = useState(attribute ?? empty);
    const [options, setOptions] = useState(() => sortedOptions(attribute?.options).map(editableOption));
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const nextKey = useRef(0);
    const saved = useRef(attribute ? { ...attribute, options: attribute.options?.map((option) => ({ ...option })) } : null);
    const update = (key, value) => setForm((state) => ({ ...state, [key]: value }));
    const selecting = hasOptions(form.dataType);

    async function save() {
        if (!canManage || pending) return;
        const fields = normalizeFields(form);
        if (!fields.name || (selecting && options.some((option) => !option.label.trim()))) {
            setError('Hãy nhập tên thuộc tính và nhãn cho từng giá trị option.');
            return;
        }

        setPending(true);
        setError('');
        let changed = false;
        let context = '';
        const next = options.map((option) => ({ ...option }));
        try {
            if (!saved.current) {
                const code = form.code.trim();
                saved.current = await attributeApi.create({
                    name: fields.name,
                    dataType: fields.dataType,
                    unit: fields.unit,
                    description: fields.description,
                    ...(code ? { code } : {}),
                    ...(selecting && next.length ? { options: next.map(({ label, colorHex }, sortOrder) => ({
                        label: label.trim(), colorHex: colorHex || undefined, sortOrder,
                    })) } : {}),
                });
                changed = true;
                sortedOptions(saved.current.options).forEach((option, index) => { next[index].optionId = option.optionId; });
            }

            const persisted = saved.current;
            const id = persisted.attributeId;
            const patch = changes(normalizeFields(persisted), fields);
            if (Object.keys(patch).length) {
                await attributeApi.update(id, patch);
                Object.assign(persisted, fields);
                changed = true;
            }
            if (selecting) {
                const previous = sortedOptions(persisted.options);
                const known = new Map(previous.map((option) => [option.optionId, option]));
                const orderChanged = next.length !== previous.length ||
                    next.some((option, index) => option.optionId !== previous[index].optionId);
                for (const [index, current] of previous.entries()) {
                    if (next.some((option) => option.optionId === current.optionId)) continue;
                    context = `Xoá giá trị “${current.label}”`;
                    try {
                        await attributeApi.removeOption(id, current.optionId);
                    } catch (err) {
                        if (isConflict(err)) {
                            next.splice(index, 0, editableOption(current));
                            context += '. Có thể chọn Ngừng dùng cho giá trị này';
                        }
                        throw err;
                    }
                    persisted.options = persisted.options.filter((option) => option.optionId !== current.optionId);
                    changed = true;
                }

                for (const [index, option] of next.entries()) {
                    const current = known.get(option.optionId);
                    const payload = {
                        label: option.label.trim(),
                        colorHex: option.colorHex ?? null,
                        sortOrder: orderChanged ? index : current.sortOrder,
                        status: option.status,
                    };
                    context = `Lưu giá trị “${payload.label}”`;
                    if (!current) {
                        const added = await attributeApi.addOption(id, payload);
                        option.optionId = added.optionId;
                        persisted.options = [...(persisted.options ?? []), added];
                        changed = true;
                        continue;
                    }
                    const patch = changes({ ...current, colorHex: current.colorHex ?? null, status: Number(current.status) }, payload);
                    if (Object.keys(patch).length) {
                        await attributeApi.updateOption(id, current.optionId, patch);
                        Object.assign(current, patch);
                        changed = true;
                    }
                }
            }
            onSaved(attribute ? 'Đã cập nhật thuộc tính.' : 'Đã tạo thuộc tính.');
        } catch (err) {
            setOptions(next);
            if (changed) onRefresh();
            const message = errorMessage(err, 'Không lưu được thuộc tính.');
            setError([changed && 'Một phần thay đổi đã được lưu.', context && `${context}.`, message].filter(Boolean).join(' '));
        } finally {
            setPending(false);
        }
    }

    return <ActionDialog title={saved.current ? 'Chỉnh sửa thuộc tính' : 'Thêm thuộc tính'} maxWidth="md"
        pending={pending} error={error} onClose={onClose} onSubmit={save} submitLabel="Lưu">
        <div className="row g-3">
            <FormField label="Tên thuộc tính" className="col-sm-6">
                <input className="form-control" required maxLength={100} value={form.name}
                    onChange={(event) => update('name', event.target.value)} />
            </FormField>
            {!saved.current && <FormField label="Mã" className="col-sm-6">
                <input className="form-control" maxLength={64} value={form.code}
                    aria-describedby="attribute-code-hint" onChange={(event) => update('code', event.target.value)} />
                <span id="attribute-code-hint" className="form-text">Để trống để tự tạo mã từ tên.</span>
            </FormField>}
            <FormField label="Kiểu dữ liệu" className="col-sm-6">
                <select className="form-select" value={form.dataType} onChange={(event) => update('dataType', event.target.value)}>
                    {Object.entries(dataTypes).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                </select>
            </FormField>
            <FormField label="Đơn vị" className="col-sm-6">
                <input className="form-control" maxLength={20} value={form.unit ?? ''}
                    onChange={(event) => update('unit', event.target.value)} />
            </FormField>
            <FormField label="Trạng thái" className="col-sm-6">
                <select className="form-select" value={form.status} onChange={(event) => update('status', Number(event.target.value))}>
                    <option value={1}>Đang dùng</option>
                    <option value={0}>Ngừng dùng</option>
                </select>
            </FormField>
            <FormField label="Mô tả" className="col-12">
                <textarea className="form-control" rows={2} value={form.description ?? ''}
                    onChange={(event) => update('description', event.target.value)} />
            </FormField>
        </div>
        {selecting && <OptionRows options={options} setOptions={setOptions} onAdd={() => {
            const key = `new-${nextKey.current++}`;
            setOptions([...options, { key, label: '', colorHex: null, status: 1 }]);
        }} />}
        {!selecting && options.length > 0 && <p className="form-text mt-3 mb-0">
            Chọn kiểu Chọn một hoặc Chọn nhiều để lưu thay đổi giá trị option.
        </p>}
    </ActionDialog>;
}

export default function AttributeEditor({ id, ...props }) {
    const load = useCallback((signal) => id == null ? Promise.resolve(null) : attributeApi.get(id, signal), [id]);
    const request = useRequest(load, 'Không tải được chi tiết thuộc tính.');
    if (request.loading || request.error) {
        return <ActionDialog title={id == null ? 'Thêm thuộc tính' : 'Chi tiết thuộc tính'} onClose={props.onClose}>
            <RequestState {...request} />
        </ActionDialog>;
    }
    if (!props.canManage) {
        const { name, code, dataType, unit, description, status, options } = request.data;
        return <ActionDialog title={name} onClose={props.onClose}>
            <dl className="row mb-0">
                <dt className="col-sm-4">Mã</dt><dd className="col-sm-8">{code}</dd>
                <dt className="col-sm-4">Kiểu dữ liệu</dt><dd className="col-sm-8">{dataTypes[dataType]}</dd>
                <dt className="col-sm-4">Đơn vị</dt><dd className="col-sm-8">{unit || '—'}</dd>
                <dt className="col-sm-4">Mô tả</dt><dd className="col-sm-8 text-break">{description || '—'}</dd>
                <dt className="col-sm-4">Trạng thái</dt><dd className="col-sm-8"><ItemStatus status={status} /></dd>
            </dl>
            {hasOptions(dataType) && <section>
                <h3 className="h6">Giá trị option</h3>
                {options?.length ? <ul className="mb-0">{sortedOptions(options).map((option) => <li key={option.optionId}>
                    {option.label} {option.colorHex && <span className="text-muted">({option.colorHex})</span>}{' '}
                    <ItemStatus status={option.status} />
                </li>)}</ul> : <p className="text-muted mb-0">Chưa có giá trị option.</p>}
            </section>}
        </ActionDialog>;
    }
    return <EditorForm attribute={request.data} {...props} />;
}
