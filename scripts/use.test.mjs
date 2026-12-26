import {expect, test} from 'vitest';
import {fillIn, usualOf} from '../apps/docs/site/code.js';
import {options} from '../registry/examples/options.ts';
import {pieceOf} from './pages.mjs';

test('the piece of an example that uses the part, without the rest of it', () => {
  expect(pieceOf('loader', 'Loader')).toBe('<Loader kind={kind} label={label} speed={speed} />');
  expect(pieceOf('dot-title', 'DotTitle')).toBe('<DotTitle texture={texture} height={height} shine={shine}>{children}</DotTitle>');
  expect(pieceOf('confirm', 'Confirm')).toBe(`<Confirm
  message={message}
  danger={danger} // starts on "Keep it"
  yes={yes}
  no={no}
  flag="--force"
  onConfirm={() => {
    setIsGone(true);
    exit();
  }}
  onCancel={() => exit(1)}
/>`);
  expect(pieceOf('table', 'Table')).toContain('onSelect={open}');
  expect(pieceOf('field', 'Field')).toContain('hint={addressOf(name)}');
  expect(pieceOf('wizard', 'Wizard')).toMatch(/^<Wizard<Project>\n {2}title=/);
});

test('with what someone chose', () => {
  expect(fillIn('<Loader kind={kind} label={label} speed={speed} />', {kind: 'bars', label: 'Say "hi"', speed: 'fast'})).toBe('<Loader kind="bars" label={"Say \\"hi\\""} speed="fast" />');
  expect(fillIn('<A shine={shine} height={height}>{children}</A>', {shine: true, height: 5, children: '$& <b>'})).toBe('<A shine height={5}>{"$& <b>"}</A>');
  expect(fillIn('<A shine={shine} />', {shine: false})).toBe('<A shine={false} />');
});

test('every option of every part ends up in its code', () => {
  for (const [name, all] of Object.entries(options)) {
    const title = name.replaceAll(/(^|-)(.)/g, (_, __, letter) => letter.toUpperCase());
    const code = fillIn(pieceOf(name, title), usualOf(all));
    for (const prop of Object.keys(all)) expect(code, name).not.toContain(`{${prop}}`);
  }
});

test('a part without a component of its own name shows another one from its file', () => {
  expect(pieceOf('toast', 'Toast', ['Toasts'])).toBe('<Toasts />');
  expect(pieceOf('states', 'States', ['Skeleton', 'EmptyState'])).toBe('<Skeleton rows={3} />');
});
