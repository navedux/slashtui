import {defineTheme} from '@slashtui/core';
import {keys, openApp, runAsLog, type OpenApp} from '@slashtui/core/testing';
import {useState} from 'react';
import {afterEach, describe, expect, test, vi} from 'vitest';
import {noop} from '../states/kit.js';
import {theme as highContrast} from '../themes/high-contrast.js';
import {DotTitle} from '../ui/dot-title.js';
import {Loader} from '../ui/loader.js';
import {Spinner} from '../ui/spinner.js';
import {UpdateCard} from '../ui/update-card.js';

let app: OpenApp;
afterEach(() => app?.stop());

describe('an update', () => {
  function Example({done}: {done(): void}) {
    const [share, setShare] = useState<number>();
    return <UpdateCard name="atlas" version="1.4.0" progress={share} note="1 of 2 MB" onUpdate={() => { setShare(0.5); setTimeout(() => setShare(1), 400); }} onRestart={done} />;
  }

  test('asks, shows how far it is, and asks to restart', async () => {
    const done = vi.fn();
    app = await openApp(<Example done={done} />);
    expect(app.text()).toContain('atlas 1.4.0 is available');
    await app.press(800, keys.enter, 100);
    expect(app.text()).toContain('Updating to 1.4.0');
    expect(app.text()).toContain('50%');
    await app.press(500);
    expect(app.text()).toContain('atlas 1.4.0 is ready');
    expect(done).not.toHaveBeenCalled();
    await app.press(800, keys.enter, 60);
    expect(done).toHaveBeenCalledOnce();
  });

  test('esc is later, and release notes leave the question open', async () => {
    const [onLater, onNotes, onUpdate] = [vi.fn(), vi.fn(), vi.fn()];
    app = await openApp(<UpdateCard name="atlas" version="1.4.0" onUpdate={onUpdate} onNotes={onNotes} onLater={onLater} />);
    await app.press(800, keys.right, keys.enter, 60);
    expect(onNotes).toHaveBeenCalledOnce();
    expect(app.text()).toContain('atlas 1.4.0 is available');
    await app.press(keys.esc, 60);
    expect(onLater).toHaveBeenCalledOnce();
    expect(onUpdate).not.toHaveBeenCalled();
  });

  test('never updates by itself in a log', async () => {
    const onUpdate = vi.fn();
    const {out, err} = await runAsLog(<UpdateCard name="atlas" version="1.4.0" onUpdate={onUpdate} />, {ms: 100});
    expect(out + err).toContain('[info] atlas 1.4.0 is available');
    expect(onUpdate).not.toHaveBeenCalled();
  });

  test.each([[Number.NaN, 0], [Infinity, 0], [-Infinity, 0], [-0.2, 0], [0.42, 42]])('a progress of %d is %d%%, and never ready', async (progress, percent) => {
    const card = <UpdateCard name="atlas" version="1.4.0" progress={progress} onUpdate={noop} onRestart={noop} />;
    app = await openApp(card);
    expect(app.text()).toContain('Updating to 1.4.0');
    expect(app.text()).toMatch(new RegExp(`(^|[^-\\d])${percent}%`));
    const {out, err} = await runAsLog(card, {ms: 60});
    expect(out + err).toContain('[info] Updating atlas to 1.4.0');
  });

  test('has no picture in a low window, so the question always fits', async () => {
    app = await openApp(<UpdateCard name="atlas" version="1.4.0" onUpdate={noop} />, {size: [60, 12]});
    expect(app.text()).not.toMatch(/╱{3}/);
    expect(app.text()).toContain('Later');
  });
});

describe('big lettering', () => {
  test.each(['日本語テスト', 'café 日本', 'hello*'])('%s has a sign without a drawing, so it stays normal text', async words => {
    app = await openApp(<DotTitle>{words}</DotTitle>);
    expect(app.text().trim()).toBe(words);
  });

  test('accents are fine, they are left out', async () => {
    app = await openApp(<DotTitle>café</DotTitle>);
    expect(app.text()).toMatch(/[⣿⡿]/);
  });

  test('out of slashes it needs nothing but plain characters, with softer ones at the edges', async () => {
    app = await openApp(<DotTitle texture="slashes" height={16} shine={false}>slashui</DotTitle>, {size: [140, 30]});
    expect(Math.max(...app.text().split('\n').map(row => row.trimEnd().length))).toBeGreaterThan(120); // wider than text gets
    expect(app.text().trim()).toMatch(/^[ /.,:'"\n]+$/);
    expect(app.text()).toMatch(/\/{8}/);
    expect(app.text()).toMatch(/[.,'"]/);
  });
});

test.each(['shimmer', 'slashes', 'hexagon', 'bars', 'spinner'] as const)('a %s moves, and stands still for someone who asked for that', async kind => {
  app = await openApp(<Loader kind={kind} label="Working" />);
  const before = app.bytes().length;
  // The slashes rest for almost a second in every round, so it gets a whole round to move in.
  await vi.waitFor(() => expect(app.bytes().length).toBeGreaterThan(before), {timeout: 4000});
  await app.stop();
  app = await openApp(<Loader kind={kind} label="Working" />, {reducedMotion: true});
  const still = app.bytes().length;
  await app.press(700);
  expect(app.bytes().length).toBe(still);
  expect(app.text()).toContain('Working');
});

describe('the square of the theme', () => {
  /** Everything the first sign of a row was, for a little longer than one round. */
  async function seen(x = 0) {
    const cells: string[] = [];
    for (let ms = 0; ms < 1500; ms += 60) {
      const cell = app.emulator.buffer.active.getLine(0)!.getCell(x)!;
      cells.push(`${cell.getChars()} ${cell.isDim() ? 'dim' : cell.isBold() ? 'bold' : cell.getFgColor().toString(16)}`);
      await app.press(60);
    }
    return [...new Set(cells)].toSorted();
  }

  test('gets brighter and darker', async () => {
    app = await openApp(<Spinner label="Working" />);
    expect(app.rows()[0]).toBe('■ Working');
    expect(await seen()).toEqual(['■ 464646', '■ 6b6b69', '■ adadab', '■ f4f4f2']);
  });

  test('without colour it still does', async () => {
    app = await openApp(<Spinner label="Working" />, {color: 'none'});
    expect(await seen()).toEqual(['■ -1', '■ bold', '■ dim']);
  });

  test('a loader with it does the same', async () => {
    app = await openApp(<Loader kind="spinner" label="Working" />);
    expect(await seen(2)).toEqual(['■ 464646', '■ 6b6b69', '■ adadab', '■ f4f4f2']);
  });

  test('where there is one brightness only, it is full and empty in turns', async () => {
    app = await openApp(<Spinner label="Working" />, {theme: highContrast});
    expect((await seen()).map(cell => cell[0])).toEqual(['■', '□']);
    await app.stop();
    app = await openApp(<Spinner label="Working" tone="warning" />);
    expect(await seen()).toEqual(['■ ff9f45', '□ ff9f45']);
  });

  test('another theme has its own, and plain characters turn', async () => {
    app = await openApp(<Spinner label="Working" />, {theme: defineTheme({name: 'mine', spinner: 'corner'})});
    expect((await seen()).map(cell => cell[0])).toEqual(['▖', '▗', '▘', '▝']);
    await app.stop();
    app = await openApp(<Spinner label="Working" />, {ascii: true});
    expect((await seen()).map(cell => cell[0])).toEqual(['-', '/', '\\', '|']);
  });
});

test.each(['hexagon', 'bars', 'spinner'] as const)('a loader has the bright colour, because nothing is done yet: %s', async kind => {
  app = await openApp(<Loader kind={kind} label="Working" />, {reducedMotion: true});
  expect(app.emulator.buffer.active.getLine(0)!.getCell(2)!.getFgColor()).toBe(0xf4_f4_f2);
});
