// slashtui confirm-demo 0.1.0 https://slashui.dev/docs/confirm
import {useExit} from '@slashtui/core';
import {useState} from 'react';
import {Confirm} from '../ui/confirm.js';
import {Text} from '../ui/text.js';

export function ConfirmDemo() {
  const exit = useExit();
  const [isGone, setIsGone] = useState(false);
  return (
    <>
      <Confirm
        message="Delete the branch pay/charge-twice?"
        danger // starts on "Keep it"
        yes="Delete"
        no="Keep it"
        flag="--force"
        onConfirm={() => {
          setIsGone(true);
          exit();
        }}
        onCancel={() => exit(1)}
      />
      {isGone && <Text tone="muted">  Deleted pay/charge-twice</Text>}
    </>
  );
}
