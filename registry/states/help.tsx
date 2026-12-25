import {useHints} from '@slashtui/core';
import {HelpOverlay} from '../ui/help-overlay.js';
import {PromptBox} from '../ui/prompt-box.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
import {noop, type States} from './kit.js';

function Screen() {
  return (
    <>
      <PromptBox
        placeholder="Ask for a change, or type / for commands"
        commands={[{id: 'review', label: 'Review'}]}
        mentions={() => []}
        modes={[{id: 'ask', label: 'ask first'}, {id: 'auto', label: 'auto'}]}
        history={['Fix the payment test']}
        onSubmit={noop}
      />
      <HelpOverlay />
      <TokenStatusBar hints={useHints()} model="atlas-2" contextUsed={48_000} contextLimit={200_000} />
    </>
  );
}

export const states: States = {
  help: {part: 'help-overlay', app: <Screen />, press: ['?'], keeps: ['delete a word']},
  'help without a status row': {part: 'help-overlay', app: <><PromptBox onSubmit={noop} /><HelpOverlay /></>, press: ['?'], keeps: ['esc close']},
};
