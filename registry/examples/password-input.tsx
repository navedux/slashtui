// slashtui password-input-demo 0.1.0 https://slashui.dev/docs/password-input
import {useExit} from '@slashtui/core';
import {PasswordInput} from '../ui/password-input.js';

export function PasswordInputDemo() {
  const exit = useExit();
  return (
    <PasswordInput
      label="Access token"
      hint="From your account page"
      revealToggle
      flag="--token"
      validate={token => (token.startsWith('atl_') ? undefined : 'A token starts with atl_')}
      onSubmit={() => exit()} // it gets the token. It's never on screen after this, or in a log
    />
  );
}
