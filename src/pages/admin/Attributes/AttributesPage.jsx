import { useState } from 'react';
import { PageHeader } from '../../../components/admin/AdminUI';
import { hasPermission } from '../../../utils/permission';
import AttributeTab from './AttributeTab';
import TagTab from './TagTab';

const tabs = [{ id: 'attribute', label: 'Thuộc tính' }, { id: 'tag', label: 'Tag' }];

export default function AttributesPage() {
    const [active, setActive] = useState('attribute');
    const [openedTags, setOpenedTags] = useState(false);
    const canManage = hasPermission(['product.attribute.manage']);

    return <section className="admin-page">
        <PageHeader title="Thuộc tính & Tag" />
        <nav className="nav nav-tabs mb-3" aria-label="Quản lý thuộc tính và Tag">
            {tabs.map(({ id, label }) => <button key={id} type="button" aria-pressed={active === id}
                className={`nav-link${active === id ? ' active' : ''}`} onClick={() => {
                    setActive(id);
                    if (id === 'tag') setOpenedTags(true);
                }}>{label}</button>)}
        </nav>
        <div hidden={active !== 'attribute'}><AttributeTab canManage={canManage} /></div>
        {openedTags && <div hidden={active !== 'tag'}><TagTab canManage={canManage} /></div>}
    </section>;
}
