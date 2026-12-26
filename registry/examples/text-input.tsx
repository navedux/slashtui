// slashtui text-input-demo 0.1.0 https://slashui.dev/docs/text-input
import {useExit} from '@slashtui/core';
import {useState} from 'react';
import {TextInput, type TextInputProps} from '../ui/text-input.js';
import {Text} from '../ui/text.js';

export function TextInputDemo({label = 'Project name', placeholder = 'my-app', hint = 'Also the name of the folder'}: Partial<TextInputProps>) {
  const exit = useExit();
  const [name, setName] = useState<string>();
  return (
    <>
      <TextInput
        label={label}
        placeholder={placeholder}
        hint={hint}
        flag="--name" // a log says to pass this, because nobody can type there
        validate={text => (/^[a-z][a-z0-9-]*$/.test(text) ? undefined : 'Small letters, numbers and dashes only')}
        onSubmit={text => {
          setName(text);
          exit();
        }}
      />
      {name && <Text tone="muted">{`  Next: cd ${name}`}</Text>}
    </>
  );
}
