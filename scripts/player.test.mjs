import {afterEach, beforeEach, expect, test, vi} from 'vitest';
import {playerFor} from '../apps/docs/site/player.js';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

// Four moments, a second apart. The third one is the fullest.
const clip = {rows: 1, text: ['one', 'two', 'three', 'four'], frames: [[0, 0, 0], [1000, 0, 1], [2000, 0, 2], [3000, 0, 3]], still: 2};

/** A player on a page, and what someone would see. */
function onPage() {
  const page = {row: undefined, state: undefined};
  const player = playerFor({
    clear: () => void (page.row = ''),
    draw: (_, text) => void (page.row = text),
    say: state => void (page.state = state),
  });
  player.show(clip);
  player.see(true);
  return {page, player};
}

test('stands on its fullest moment, plays once, and goes back to it', () => {
  const {page, player} = onPage();
  expect(page).toEqual({row: 'three', state: 'still'});
  player.play();
  expect(page).toEqual({row: 'one', state: 'playing'});
  vi.advanceTimersByTime(3000);
  expect(page).toEqual({row: 'four', state: 'playing'});
  vi.advanceTimersByTime(1500);
  expect(page).toEqual({row: 'three', state: 'over'});
  player.press();
  expect(page).toEqual({row: 'one', state: 'playing'});
});

test('waits while nobody can see it, and goes on where it was', () => {
  const {page, player} = onPage();
  player.play();
  vi.advanceTimersByTime(1500);
  player.see(false);
  vi.advanceTimersByTime(60_000);
  expect(page).toEqual({row: 'two', state: 'playing'});
  player.see(true);
  vi.advanceTimersByTime(400);
  expect(page.row).toBe('two');
  vi.advanceTimersByTime(100);
  expect(page.row).toBe('three');
});

test('a second one that is asked for pauses the first, which says so and can go on', () => {
  const [first, second] = [onPage(), onPage()];
  first.player.play();
  vi.advanceTimersByTime(1500);
  second.player.play();
  expect(first.page).toEqual({row: 'two', state: 'paused'});
  vi.advanceTimersByTime(60_000);
  expect(first.page).toEqual({row: 'two', state: 'paused'});
  expect(second.page.state).toBe('over');
  first.player.press();
  vi.advanceTimersByTime(500);
  expect(first.page).toEqual({row: 'three', state: 'playing'});
});

test('one that was out of view stays paused when someone asked for another one meanwhile', () => {
  const [first, second] = [onPage(), onPage()];
  first.player.play();
  first.player.see(false);
  second.player.play();
  vi.advanceTimersByTime(500);
  first.player.see(true);
  expect(first.page.state).toBe('paused');
  vi.advanceTimersByTime(500);
  expect(second.page).toEqual({row: 'two', state: 'playing'});
});

test('time that passed while it waited does not count when someone pauses it', () => {
  const {page, player} = onPage();
  player.play();
  vi.advanceTimersByTime(500);
  player.see(false);
  vi.advanceTimersByTime(60_000);
  player.press();
  player.see(true);
  player.press();
  expect(page).toEqual({row: 'one', state: 'playing'});
  vi.advanceTimersByTime(500);
  expect(page.row).toBe('two');
});

test('another recording takes the place of one that plays', () => {
  const {page, player} = onPage();
  player.play();
  vi.advanceTimersByTime(1500);
  player.show({...clip, still: 0});
  expect(page).toEqual({row: 'one', state: 'still'});
  vi.advanceTimersByTime(60_000);
  expect(page).toEqual({row: 'one', state: 'still'});
  player.play();
  vi.advanceTimersByTime(1000);
  expect(page).toEqual({row: 'two', state: 'playing'});
});
