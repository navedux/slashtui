import type {Step} from '@slashtui/core';
import type {ComponentType} from 'react';
import blocks from '../../../registry/blocks/registry.json' with {type: 'json'};
import {plays} from '../../../registry/examples/plays.js';
import ui from '../../../registry/ui/registry.json' with {type: 'json'};

export interface Part {
  /** What it's called in the registry: "prompt-box". */
  name: string;
  /** What it's called in code: "PromptBox". */
  title: string;
  group: string;
  /** What it's for, in one sentence. */
  line: string;
  Demo: ComponentType;
  /** What it does by itself. Empty for a still picture. */
  play: readonly Step[];
  /** It's an app that takes the whole window. */
  fillsWindow: boolean;
}

const groups: Record<string, string> = {blocks: 'Whole screens', agent: 'Agent', inputs: 'Questions', data: 'Data', layout: 'Layout', basics: 'Basics', support: 'To build your own'};

/** Every part there is. A new one in the registry is here by itself. */
export const parts: readonly Part[] = await Promise.all(
  [...blocks.items, ...ui.items].map(async ({name, title, description, categories: [group = '']}) => {
    const isBlock = group === 'blocks';
    const file = `../../../registry/${isBlock ? 'blocks' : 'examples'}/${name}.js`;
    const module = (await import(file)) as Record<string, ComponentType>;
    return {
      name,
      title,
      group: groups[group] ?? group,
      line: description.split(/(?<=\.) /)[0]!,
      Demo: module[isBlock ? title : `${title}Demo`]!,
      play: plays[name] ?? [],
      fillsWindow: name === 'app-shell',
    };
  }),
);

export const addCommand = (name: string) => `npx shadcn@latest add https://slashui.dev/r/${name}.json`;
