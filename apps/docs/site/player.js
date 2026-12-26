// Plays recordings: one at a time, only while someone can see it, and once.
// How that looks is the page's business: site.js gives `clear`, `draw` and `say`.
const endStays = 1500; // then the fullest moment comes back
const players = [];

export function playerFor({clear, draw, say}) {
  let clip;
  let state = 'still'; // or playing, paused, over
  let isSeen = false;
  let isMoving = false; // it plays, and someone can see it
  let at = 0;
  let passed = 0;
  let began = 0;
  let timer;

  const become = next => {
    state = next;
    say(state);
  };
  const apply = ([, ...changes]) => {
    for (let i = 0; i < changes.length; i += 2) draw(changes[i], clip.text[changes[i + 1]]);
  };
  const stand = () => {
    clear(clip.rows);
    clip.frames.slice(0, clip.still + 1).forEach(apply);
  };
  const halt = () => {
    if (!isMoving) return;
    isMoving = false;
    clearTimeout(timer);
    passed = performance.now() - began;
  };
  const end = () => {
    halt();
    stand();
    become('over');
  };
  const tick = () => {
    const now = performance.now() - began;
    while (at < clip.frames.length && clip.frames[at][0] <= now) apply(clip.frames[at++]);
    timer = at < clip.frames.length ? setTimeout(tick, clip.frames[at][0] - now) : setTimeout(end, endStays);
  };
  const move = () => {
    if (state !== 'playing' || !isSeen || isMoving) return;
    isMoving = true;
    began = performance.now() - passed;
    tick();
  };

  const player = {
    /** Another recording, on its fullest moment. */
    show(next) {
      halt();
      clip = next;
      stand();
      become('still');
    },
    /** From its start, or from where it was paused. Whatever else plays is paused, until someone asks for it again. */
    play() {
      for (const other of players) if (other !== player) other.pause();
      if (state !== 'paused') {
        [at, passed] = [0, 0];
        clear(clip.rows);
      }
      become('playing');
      move();
    },
    pause() {
      if (state !== 'playing') return;
      halt();
      become('paused');
    },
    press() {
      if (state === 'playing') player.pause();
      else player.play();
    },
    /** It came into view, or went out of it. */
    see(isInView) {
      isSeen = isInView;
      if (isSeen) move();
      else halt();
    },
  };
  players.push(player);
  return player;
}
