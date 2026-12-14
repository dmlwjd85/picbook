import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('checks once per launch, with no timer or focus and network retries during study', async () => {
  vi.useFakeTimers();
  const saved = { schema: 1, version: 7, entries: { 수水: { grade: 1, color: '#FF716E', hun: '물' } } };
  const setItem = vi.fn();
  const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  const tab = new EventTarget();
  vi.stubGlobal('window', tab);
  vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(saved), setItem });
  vi.stubGlobal('fetch', fetch);
  const feed = await import('./malbitFeed');
  const started = feed.startFeed();
  expect(feed.approved('수', '水')?.hun).toBe('물');
  await started;
  await feed.startFeed();
  tab.dispatchEvent(new Event('focus'));
  tab.dispatchEvent(new Event('online'));
  document.dispatchEvent(new Event('visibilitychange'));
  await vi.advanceTimersByTimeAsync(3600000);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][0]).toMatch(/current\.json\?since=7$/);
  expect(setItem).not.toHaveBeenCalled();
  expect(feed.feedVersion()).toBe(7);
});

it('installs a new snapshot in one request and reuses it on offline launches', async () => {
  let stored = 'broken';
  const next = { schema: 1, version: 3, entries: { 수水: { grade: 1, color: '#FF716E', hun: '물' } } };
  vi.stubGlobal('localStorage', {
    getItem: () => stored,
    setItem: (_key: string, value: string) => { stored = value; },
  });
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json(next))
    .mockRejectedValueOnce(Error('offline'))
    .mockResolvedValueOnce(Response.json({ schema: 1, version: 4, entries: {} }));
  vi.stubGlobal('fetch', fetch);
  for (const expected of [3, 3, 4]) {
    vi.resetModules();
    const feed = await import('./malbitFeed');
    await feed.startFeed();
    expect(feed.feedVersion()).toBe(expected);
    expect(feed.approved('수', '水')?.hun).toBe(expected === 4 ? undefined : '물');
  }
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(fetch.mock.calls[0][0]).toMatch(/current\.json\?since=1$/);
  expect(fetch.mock.calls[2][0]).toMatch(/current\.json\?since=3$/);
  expect(JSON.parse(stored).version).toBe(4);
});

it('shows the bundled approved colours on first paint, even with a stale cache and no network', async () => {
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ schema: 1, version: 0, entries: {} }) });
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error('offline')));
  const feed = await import('./malbitFeed');
  const { malbitLine } = await import('./lib/malbit');
  const { reviewed } = await import('./data/bookRoots');
  const text = Object.keys(reviewed['science-6']).find(t => t.startsWith('지구가'))!;
  const started = feed.startFeed();
  const line = malbitLine('science-6', text)!;
  expect(line.marks.get(0)).toBe('#FF716E');
  expect(line.marks.get(1)).toBe('#59BEFF');
  expect(line.marks.has(2)).toBe(false);
  expect(line.terms[0].parts[1]?.meaning).toBe('공');
  await started;
  expect(feed.feedVersion()).toBe(1);
  expect(malbitLine('science-6', text)).toEqual(line);
});
