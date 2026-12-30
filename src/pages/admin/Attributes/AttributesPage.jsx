import { useState } from 'react';
import { PageHeader } from '../../../components/admin/AdminUI';
import { hasPermission } from '../../../utils/permission';
import AttributeTab from './AttributeTab';
import TagTab from './TagTab';
import BrandTab from './BrandTab';

const tabs = [
    { id: 'attribute', label: 'Thuộc tính', Tab: AttributeTab },
    { id: 'tag', label: 'Tag', Tab: TagTab },
    { id: 'brand', label: 'Thương hiệu', Tab: BrandTab },
];

export default function AttributesPage() {
    const [active, setActive] = useState('attribute');
    const [opened, setOpened] = useState({ attribute: true });
    const canManage = hasPermission(['product.attribute.manage']);

    return <section className="admin-page">
        <PageHeader title="Thuộc tính, Tag & Thương hiệu" />
        <nav className="nav nav-tabs mb-3" aria-label="Thuộc tính, Tag & Thương hiệu">
            {tabs.map(({ id, label }) => <button key={id} type="button" aria-pressed={active === id}
                className={`nav-link${active === id ? ' active' : ''}`} onClick={() => {
                    setActive(id);
                    if (!opened[id]) setOpened({ ...opened, [id]: true });
                }}>{label}</button>)}
        </nav>
        {tabs.map(({ id, Tab }) => opened[id] && <div key={id} hidden={active !== id}>
            <Tab canManage={canManage} />
        </div>)}
    </section>;
}
