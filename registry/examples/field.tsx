// slashtui field-demo 0.1.0 https://slashui.dev/docs/field
import {useExit, useTextEntry, type InputOptions} from '@slashtui/core';
import {useState} from 'react';
import {useInside} from '../ui/box.js';
import {Field, Typed} from '../ui/field.js';
import {Text} from '../ui/text.js';

const addressOf = (name: string) => `https://${name || 'my-team'}.example.com`;

/** Your own input. useTextEntry() has the keys, Field has the look, and you draw what's inside. */
function AddressInput(options: InputOptions<string>) {
  const [name, setName] = useState('');
  const entry = useTextEntry({...options, width: useInside() - 2, onChange: setName});
  return (
    <Field label={options.label} question={entry} hint={addressOf(name)}>
      <Typed entry={entry} placeholder="my-team" />
    </Field>
  );
}

export function FieldDemo() {
  const exit = useExit();
  const [team, setTeam] = useState<string>();
  const send = (name: string) => {
    setTeam(name);
    exit();
  };
  return (
    <>
      <AddressInput label="Address of your team" flag="--team" onSubmit={send} />
      {team && <Text tone="muted">{`  ${addressOf(team)} is yours`}</Text>}
    </>
  );
}
