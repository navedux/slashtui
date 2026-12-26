// slashtui toast-demo 0.1.0 https://slashui.dev/docs/toast
import {useExit, useHints, useKeys, useToast} from '@slashtui/core';
import {KeyHints} from '../ui/key-hints.js';
import {Toasts} from '../ui/toast.js';

export function ToastDemo() {
  const exit = useExit();
  const show = useToast(); // works anywhere in the app
  useKeys(
    [
      {keys: ['s'], command: 'save', description: 'save'},
      {keys: ['d'], command: 'delete', description: 'delete a branch'},
      {keys: ['q'], command: 'quit', description: 'quit'},
    ],
    command => {
      if (command === 'quit') exit();
      else if (command === 'save') show({message: 'Saved', tone: 'success'});
      else {
        const undo = () => show({message: 'pay/refunds is back', tone: 'success'});
        show({message: 'Deleted the branch pay/refunds', action: {label: 'undo', key: 'ctrl+z', run: undo}});
      }
    },
  );
  return (
    <>
      <KeyHints hints={useHints()} />
      <Toasts />
    </>
  );
}
