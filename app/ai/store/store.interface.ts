export interface StoreKey { namespace: string; key: string }
export interface StoreProvider { get<T>(key: StoreKey): Promise<T | undefined>; set<T>(key: StoreKey, value: T): Promise<void>; delete(key: StoreKey): Promise<void> }
