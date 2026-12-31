import { loadStoreAsync, saveStoreAsync } from './store.ts';

export async function keepAliveDatabase(): Promise<boolean> {
  try {
    const store = await loadStoreAsync();
    // Touch store to refresh updated_at timestamp in Postgres daily
    await saveStoreAsync(store);
    console.log('Database keep-alive ping successful at', new Date().toISOString());
    return true;
  } catch (err) {
    console.error('Database keep-alive ping failed:', err);
    return false;
  }
}
