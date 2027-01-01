import { expect, spyOn, test } from 'bun:test';
import { useAdminStore } from './useAdminStore';
import { useAuthStore } from './useAuthStore';

test('03-T3 kegagalan kategori tidak menimpa bingkai dan saklar gagal tetap semula', async () => {
  const auth = useAuthStore.getState();
  const admin = useAdminStore.getState();
  const fetchMock = spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
  try {
    useAuthStore.setState({ phase: 'ready', mustSetPassword: false,
      user: { role: 'admin', id: 'contoh', name: 'A', authProvider: 'local', email: 'a@example.invalid', createdAt: '' } });
    const frame = { id: '1', nama: 'Harga', teksCta: 'MENU', kode: 'menu', createdAt: '', isActive: true };
    fetchMock.mockResolvedValueOnce(Response.json({ success: true, data: [frame] }));
    await admin.fetchAdminFrames();
    await admin.fetchAdminCategories();
    expect(useAdminStore.getState()).toMatchObject({ frames: [frame], categoriesStatus: 'failed', framesStatus: 'ready' });
    expect((await admin.updateFrame(frame.id, { isActive: false })).success).toBe(false);
    expect(useAdminStore.getState().frames[0].isActive).toBe(true);
  } finally {
    fetchMock.mockRestore();
    useAuthStore.setState(auth, true);
    useAdminStore.setState(admin, true);
  }
});
