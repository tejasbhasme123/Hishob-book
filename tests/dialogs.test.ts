import { afterEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ Platform: { OS: 'web' }, Alert: { alert: vi.fn() } }));
vi.mock('react-native', () => native);
import { confirmDeletion, showMessage } from '../src/utils/dialogs';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.clearAllMocks(); native.Platform.OS = 'web'; });

describe('platform dialogs', () => {
  it('does not delete when browser confirmation is cancelled', () => {
    vi.stubGlobal('confirm', vi.fn(() => false));
    const remove = vi.fn();
    confirmDeletion('Delete?', 'TEST only', remove);
    expect(remove).not.toHaveBeenCalled();
  });
  it('defers confirmed deletion until the caller releases its lock', () => {
    vi.useFakeTimers();
    vi.stubGlobal('confirm', vi.fn(() => true));
    const remove = vi.fn();
    confirmDeletion('Delete?', 'TEST only', remove);
    expect(remove).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(remove).toHaveBeenCalledOnce();
  });
  it('shows linked-category messages in the browser', () => {
    const alert = vi.fn();
    vi.stubGlobal('alert', alert);
    showMessage('Category in use', 'Cannot delete.');
    expect(alert).toHaveBeenCalledWith('Category in use\n\nCannot delete.');
  });
  it('preserves native cancel and destructive Alert actions', () => {
    native.Platform.OS = 'ios';
    const remove = vi.fn();
    confirmDeletion('Delete?', 'TEST only', remove);
    expect(native.Alert.alert).toHaveBeenCalledWith('Delete?', 'TEST only', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: remove },
    ]);
    showMessage('Protected', 'Cannot delete.');
    expect(native.Alert.alert).toHaveBeenLastCalledWith('Protected', 'Cannot delete.');
  });
});