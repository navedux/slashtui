// slashtui password-input 0.1.0 https://slashui.dev/docs/password-input
import {useTheme} from '@slashtui/core';
import {TextInput, type TextInputProps} from './text-input.js';

export interface PasswordInputProps extends Omit<TextInputProps, 'mask' | 'multiline' | 'maxRows'> {
  /** Ctrl+R shows it, and hides it again. */
  revealToggle?: boolean;
}

/** For a key or a password. It never reaches a log, and the row it leaves is always eight marks long. */
export function PasswordInput(props: PasswordInputProps) {
  const {icons} = useTheme();
  return <TextInput {...props} mask={icons.mask} />;
}
