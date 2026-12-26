import {Box, Text} from 'ink';
import {useState} from 'react';
import {describe, expect, test} from 'vitest';
import {useSelect, type SelectOptions} from '../src/input/select.js';
import {useSteps, type StepOf, type StepsOptions} from '../src/input/steps.js';
import {useTextEntry, type TextEntryOptions} from '../src/input/text-entry.js';
import {useHints} from '../src/keys/hooks.js';
import {keys, open, runAsLog, wait} from './app.js';

interface Project {
  name: string;
  template: string;
  region: string;
}
type Say = (line: string) => void;

function Entry(options: Omit<TextEntryOptions, 'width'>) {
  const entry = useTextEntry({width: 30, ...options});
  if (entry.hidden) return null;
  if (entry.answer !== undefined) return <Text>✓{options.label} {entry.answer}</Text>;
  return <Text>❯{options.label} {entry.rows.join('/')}{entry.error ? ` (${entry.error})` : ''}</Text>;
}
function Choice(options: Omit<SelectOptions<string>, 'options'>) {
  const select = useSelect({options: [{value: 'next', label: 'Next.js'}, {value: 'astro', label: 'Astro'}], ...options});
  if (select.hidden) return null;
  if (select.answer !== undefined) return <Text>✓{options.label} {select.answer}</Text>;
  return <Text>❯{options.label} {select.rows.map(({option, focused}) => (focused ? `[${option.label}]` : option.label)).join(' ')}</Text>;
}
const steps: StepOf<Project>[] = [
  {id: 'name', title: 'Name', flag: '--name', render: field => <Entry {...field} />},
  {id: 'template', title: 'Template', flag: '--template', render: field => <Choice {...field} />},
  {id: 'region', title: 'Region', optional: true, render: field => <Entry {...field} />},
];

function Flow({say, ...more}: Partial<StepsOptions<Project>> & {say: Say}) {
  const flow = useSteps<Project>({steps, onComplete: answers => say(JSON.stringify(answers)), ...more});
  const hints = useHints();
  return (
    <Box flexDirection="column">
      {!flow.review.visible && <Text>Step {flow.at} of {flow.count}</Text>}
      {flow.shown.map(({key, title, content, skipped}) => (skipped ? <Text key={key}>✓{title} skipped</Text> : <Box key={key}>{content}</Box>))}
      {flow.review.visible && <Text>Right? {flow.review.options.map(({option, focused}) => (focused ? `[${option.label}]` : option.label)).join(' ')}</Text>}
      <Text>keys: {hints.map(({label}) => label).join(', ')}</Text>
    </Box>
  );
}
const listen = () => {
  const said: string[] = [];
  return {said, say: (line: string) => void said.push(line)};
};
const {enter, esc, tab, down} = keys;
/** The review takes no key in its first moment, nor one that's held down. */
const calm = 750;

describe.concurrent('questions one after the other', () => {
  test('each answer stays above the next question, and a review ends it', async () => {
    const {said, say} = listen();
    const app = await open(<Flow say={say} />);
    expect(app.rows()).toEqual(['Step 1 of 3', '❯Name', 'keys: confirm']);
    await app.press('atlas', enter);
    expect(app.rows()).toEqual(['Step 2 of 3', '✓Name atlas', '❯Template [Next.js] Astro', 'keys: choose, confirm, back']);
    await app.press(down, enter, 150, 'eu', enter);
    expect(app.rows().slice(0, 4)).toEqual(['✓Name atlas', '✓Template Astro', '✓Region eu', 'Right? [Yes] No, go back']);
    expect(said).toEqual([]);
    await app.press(calm, enter);
    expect(said).toEqual(['{"name":"atlas","template":"astro","region":"eu"}']);
    await app.stop();
  });

  test('going back keeps every answer, and what was half typed', async () => {
    const {said, say} = listen();
    const app = await open(<Flow say={say} />);
    await app.press('atlas', enter, down, 150, enter, 'half', esc, 60);
    expect(app.rows().slice(0, 3)).toEqual(['Step 2 of 3', '✓Name atlas', '❯Template Next.js [Astro]']);
    await app.press(calm, esc, 60);
    expect(app.rows().slice(0, 2)).toEqual(['Step 1 of 3', '❯Name atlas']);
    await app.press('2', enter, calm, enter);
    expect(app.rows().slice(0, 4)).toEqual(['Step 3 of 3', '✓Name atlas2', '✓Template Astro', '❯Region half']);
    await app.press(calm, enter, calm, enter);
    expect(said).toEqual(['{"name":"atlas2","template":"astro","region":"half"}']);
    await app.stop();
  });

  test('a question that needs an answer says so, an optional one can be left out with Tab or empty', async () => {
    const {said, say} = listen();
    const app = await open(<Flow say={say} />);
    await app.press(enter);
    expect(app.rows()[1]).toBe('❯Name  (Needs an answer)');
    await app.press('a', 150, enter, calm, enter);
    expect(app.text()).toContain('keys: confirm, skip, back');
    await app.press(tab);
    expect(app.rows()[2]).toBe('✓Region skipped');
    await app.press(calm, enter);
    expect(said).toEqual(['{"name":"a","template":"next"}']);
    await app.stop();
    const empty = await open(<Flow say={say} answers={{name: 'a', template: 'next'}} />);
    await empty.press(enter);
    expect(empty.rows()[2]).toBe('✓Region skipped');
    await empty.stop();
  });

  test('back from the review opens the last question again', async () => {
    const {said, say} = listen();
    const app = await open(<Flow say={say} answers={{name: 'a', template: 'next'}} />);
    await app.press('eu', enter, calm, keys.right, enter);
    expect(app.rows().slice(0, 4)).toEqual(['Step 3 of 3', '✓Name a', '✓Template Next.js', '❯Region eu']);
    await app.press('!', enter, calm, esc, 60);
    expect(app.rows()[3]).toBe('❯Region eu!');
    expect(said).toEqual([]);
    await app.stop();
  });

  test('Enter held down answers one question, and never the review', async () => {
    const {said, say} = listen();
    const same = (id: 'name' | 'template' | 'region'): StepOf<Project> => ({id, title: id, render: field => <Choice {...field} />});
    const app = await open(<Flow say={say} steps={[same('name'), same('template'), same('region')]} />);
    for (let i = 0; i < 20; i++) {
      void app.type(enter);
      await wait(40);
    }
    await app.settle();
    expect(app.rows().slice(0, 3)).toEqual(['Step 2 of 3', '✓name Next.js', '❯template [Next.js] Astro']);
    expect(said).toEqual([]);
    await app.stop();
  });

  test('Esc on the first question cancels', async () => {
    const {said, say} = listen();
    const app = await open(<Flow say={say} onCancel={() => say('cancelled')} />);
    expect(app.text()).toContain('keys: confirm, cancel');
    await app.press(esc, 60);
    expect(said).toEqual(['cancelled']);
    await app.stop();
  });

  test('a question that depends on an answer comes and goes with it', async () => {
    const {said, say} = listen();
    const some: StepOf<Project>[] = [steps[1]!, {id: 'region', title: 'Region', when: ({template}) => template === 'next', render: field => <Entry {...field} />}, steps[0]!];
    const app = await open(<Flow say={say} steps={some} />);
    await app.press(enter, calm);
    expect(app.rows().slice(0, 3)).toEqual(['Step 2 of 3', '✓Template Next.js', '❯Region']);
    await app.press('eu', enter, 'atlas', esc, 60, 400);
    expect(app.rows()[2]).toBe('❯Region eu');
    await app.press(400, esc, 60, down, enter);
    expect(app.rows().slice(0, 3)).toEqual(['Step 2 of 2', '✓Template Astro', '❯Name atlas']);
    await app.press(calm, enter, calm, enter);
    // What was said to a question that isn't asked any more is no answer.
    expect(said).toEqual(['{"template":"astro","name":"atlas"}']);
    await app.stop();
  });

  test('steps that the app changes on the way: none is left out', async () => {
    const {said, say} = listen();
    function Changing() {
      const [list, setList] = useState([steps[0]!, steps[1]!]);
      const first: StepOf<Project> = {
        id: 'name',
        title: 'Name',
        render: field => <Entry {...field} onSubmit={name => (field.onSubmit(name), setList([first, {id: 'region', title: 'Region', render: one => <Entry {...one} />}, steps[1]!]))} />,
      };
      return <Flow say={say} steps={[list[0]!.id === 'name' ? first : list[0]!, ...list.slice(1)]} />;
    }
    const app = await open(<Changing />);
    await app.press('atlas', enter, 'eu', enter, calm, enter, calm, enter);
    expect(said).toEqual(['{"name":"atlas","region":"eu","template":"next"}']);
    await app.stop();
  });

  test('an answer the app already has stands there, and can be changed', async () => {
    const {said, say} = listen();
    const app = await open(<Flow say={say} answers={{name: 'atlas', template: 'astro', region: 'eu'}} />);
    expect(app.rows().slice(0, 4)).toEqual(['✓Name atlas', '✓Template Astro', '✓Region eu', 'Right? [Yes] No, go back']);
    await app.press(400, esc, 60);
    expect(app.rows().slice(0, 4)).toEqual(['Step 3 of 3', '✓Name atlas', '✓Template Astro', '❯Region eu']);
    await app.press('!', enter, calm, enter);
    expect(said).toEqual(['{"name":"atlas","template":"astro","region":"eu!"}']);
    await app.stop();
  });

  test('leaving one out keeps what was typed there', async () => {
    const {say} = listen();
    const app = await open(<Flow say={say} answers={{name: 'a', template: 'next'}} />);
    await app.press('a long story', tab);
    expect(app.rows()[2]).toBe('✓Region skipped');
    await app.press(400, esc, 60);
    expect(app.rows()[3]).toBe('❯Region a long story');
    await app.stop();
  });

  test('an answer the app already has is not asked, unless it is wrong', async () => {
    const {say} = listen();
    const strict = steps.map(step => (step.id === 'name' ? {...step, validate: (name: string) => (name === 'x' ? 'Taken' : undefined)} : step)) as StepOf<Project>[];
    const app = await open(<Flow say={say} steps={strict} answers={{name: 'x', template: 'astro'}} />);
    expect(app.rows().slice(0, 2)).toEqual(['Step 1 of 3', '❯Name x']);
    await app.press(enter);
    expect(app.rows()[1]).toBe('❯Name x (Taken)');
    await app.stop();
  });
});

// One after the other: a process has one exit code.
describe('questions one after the other, in a log', () => {
  test('take the answers they get', async () => {
    const {said, say} = listen();
    const {err, code} = await runAsLog(<Flow say={say} answers={{name: 'atlas', template: 'astro'}} />);
    expect(err).toBe('Name: atlas\nTemplate\n  1. Next.js (next)\n  2. Astro (astro)\nTemplate: Astro\n');
    expect(err).not.toContain('Region');
    expect(said).toEqual(['{"name":"atlas","template":"astro"}']);
    expect(code).toBeUndefined();
  });

  test('stop at the first one that is missing', async () => {
    const {said, say} = listen();
    const {err, code} = await runAsLog(<Flow say={say} answers={{name: 'atlas'}} />);
    expect(err).toContain('[waiting] Template needs an answer. Run this in a terminal, or pass --template.\n');
    expect(code).toBe(1);
    expect(said).toEqual([]);
  });
});
