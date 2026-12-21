import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { ReaderController } from '../../../../src/module/reader/reader.controller.js';

describe('ReaderController cancellation', () => {
  function setup() {
    let finish!: () => void;
    let signal!: AbortSignal;
    const explain = vi.fn((_text: string, current: AbortSignal) => {
      signal = current;
      return new Promise<void>((resolve) => {
        finish = resolve;
      });
    });
    const controller = new ReaderController({ explain } as never);
    const response = Object.assign(new EventEmitter(), {
      writableFinished: false,
      destroyed: false,
    });
    const request = {
      authUser: { userId: 'user-1' },
      aborted: false,
      request_id: 'req-1',
    };
    const pending = controller.explain(request as never, response as never, {
      text: 'はい',
    });
    return { response, pending, signal, finish, explain };
  }

  it('aborts when the response connection closes early', async () => {
    const { response, pending, signal, finish } = setup();
    response.emit('close');
    expect(signal.aborted).toBe(true);
    finish();
    await pending;
    expect(response.listenerCount('close')).toBe(0);
  });

  it('cleans up after a successful response', async () => {
    const { response, pending, signal, finish, explain } = setup();
    expect(explain).toHaveBeenCalledWith('はい', signal, 'req-1');
    finish();
    await pending;
    response.writableFinished = true;
    response.emit('close');
    expect(signal.aborted).toBe(false);
    expect(response.listenerCount('close')).toBe(0);
  });
});
