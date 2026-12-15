import { describe, expect, it, vi } from 'vitest';
import {
  createArtifactDictation,
  createWebSpeechDictation,
  type ArtifactDictation,
} from './dictation';

describe('createArtifactDictation', () => {
  it('passes text through and reports why listening stopped', () => {
    const handlers: Record<string, (e: never) => void> = {};
    const start = vi.fn(() => Promise.resolve());
    const fake: ArtifactDictation = {
      start,
      stop: () => Promise.resolve(),
      onPartial: (h) => ((handlers.partial = h as never), () => undefined),
      onFinal: (h) => ((handlers.final = h as never), () => undefined),
      onState: (h) => ((handlers.state = h as never), () => undefined),
    };
    const events = { partial: vi.fn(), final: vi.fn(), state: vi.fn() };
    const dictation = createArtifactDictation(fake);
    dictation.subscribe(events);
    void dictation.start('es');
    expect(start).toHaveBeenCalledWith({ language: 'es' });

    handlers.partial?.({ text: 'llamar' } as never);
    handlers.final?.({ text: ' llamar al banco' } as never);
    handlers.state?.({ state: 'listening' } as never);
    handlers.state?.({ state: 'idle', reason: 'not_granted' } as never);
    handlers.state?.({ state: 'idle', reason: 'viewer_stopped' } as never);
    expect(events.partial).toHaveBeenCalledWith('llamar');
    expect(events.final).toHaveBeenCalledWith(' llamar al banco');
    expect(events.state.mock.calls).toEqual([
      [true, undefined],
      [false, 'denied'],
      [false, undefined],
    ]);
  });
});

describe('createWebSpeechDictation', () => {
  interface Result {
    isFinal: boolean;
    0: { transcript: string };
  }
  interface Fake {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onresult: ((e: { resultIndex: number; results: Result[] }) => void) | null;
    onend: (() => void) | null;
    onerror: ((e: { error: string }) => void) | null;
    start: () => void;
    stop: () => void;
  }

  it('turns recognition results into partial and final text', async () => {
    const created: Fake[] = [];
    function FakeRecognition(this: Fake) {
      Object.assign(this, {
        lang: '',
        continuous: false,
        interimResults: false,
        onresult: null,
        onend: null,
        onerror: null,
        start: () => undefined,
        stop: () => {
          this.onend?.();
        },
      });
      created.push(this);
    }
    const events = { partial: vi.fn(), final: vi.fn(), state: vi.fn() };
    const dictation = createWebSpeechDictation(
      FakeRecognition as unknown as Parameters<typeof createWebSpeechDictation>[0],
    );
    dictation.subscribe(events);
    await dictation.start('en');
    const recognition = created[0];
    expect(recognition?.lang).toBe('en');
    recognition?.onresult?.({
      resultIndex: 0,
      results: [
        { isFinal: true, 0: { transcript: 'call mom ' } },
        { isFinal: false, 0: { transcript: 'tomorrow' } },
      ],
    });
    expect(events.final).toHaveBeenCalledWith(' call mom');
    expect(events.partial).toHaveBeenLastCalledWith('tomorrow');
    await dictation.stop();
    expect(events.state).toHaveBeenLastCalledWith(false, undefined);
  });
});
