import { createContext, useContext, useEffect, useState } from 'react';
import { inventoryNavigation, inventoryPermissions } from '../../../constants/inventoryNavigation';
import { inventoryApi } from '../../../services/inventory';
import { hasPermission } from '../../../utils/permission';

const InventoryPlatformContext = createContext(false);

export function InventoryPlatformProvider({ children }) {
    const [legacy, setLegacy] = useState(false);

    useEffect(() => {
        if (!hasPermission(['inventory.read'])) return undefined;
        const controller = new AbortController();
        inventoryApi.documents({ limit: 1 }, controller.signal).catch((error) => {
            if (!controller.signal.aborted && error.response?.data?.code === 'INVENTORY_PLATFORM_DISABLED') setLegacy(true);
        });
        return () => controller.abort();
    }, []);

    return <InventoryPlatformContext.Provider value={legacy}>{children}</InventoryPlatformContext.Provider>;
}

export const useLegacyInventory = () => useContext(InventoryPlatformContext);

export function useInventoryNavigation() {
    const legacy = useLegacyInventory();
    return inventoryNavigation.filter(({ permissions, platform }) =>
        (!platform || !legacy) && hasPermission(permissions ?? inventoryPermissions.read));
}
