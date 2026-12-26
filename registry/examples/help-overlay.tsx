// slashtui help-overlay-demo 0.1.0 https://slashui.dev/docs/help-overlay
import {useHints} from '@slashtui/core';
import {HelpOverlay} from '../ui/help-overlay.js';
import {PromptBox} from '../ui/prompt-box.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';

export function HelpOverlayDemo() {
  return (
    <>
      <PromptBox placeholder="Press ? for every key" onSubmit={() => {}} />
      <HelpOverlay />
      <TokenStatusBar hints={useHints()} />
    </>
  );
}
