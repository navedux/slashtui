// slashtui update-card-demo 0.1.0 https://slashui.dev/docs/update-card
import {useExit} from '@slashtui/core';
import {useEffect, useState} from 'react';
import {Text} from '../ui/text.js';
import {UpdateCard, type UpdateCardProps} from '../ui/update-card.js';

export function UpdateCardDemo({texture = 'slashes'}: Partial<UpdateCardProps>) {
  const exit = useExit();
  const [megabytes, setMegabytes] = useState<number>();
  const [said, setSaid] = useState('');
  // Your download says how far it is. Here a timer does.
  useEffect(() => {
    if (megabytes === undefined || megabytes >= 31) return;
    const timer = setTimeout(() => setMegabytes(megabytes + 1), 110);
    return () => clearTimeout(timer);
  }, [megabytes]);
  const leave = (words: string) => {
    setSaid(words);
    exit();
  };

  if (said) return <Text>{said}</Text>;
  return (
    <UpdateCard
      name="atlas"
      version="1.4.0"
      texture={texture}
      progress={megabytes === undefined ? undefined : megabytes / 31}
      note={`${megabytes} of 31 MB`}
      onUpdate={() => setMegabytes(0)}
      onRestart={() => leave('atlas 1.4.0 is running')}
      onLater={() => leave('atlas asks again tomorrow')}
    />
  );
}
