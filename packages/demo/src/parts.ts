import type {Step} from '@slashtui/core';
import type {ComponentType} from 'react';
import blocks from '../../../registry/blocks/registry.json' with {type: 'json'};
import {plays} from '../../../registry/examples/plays.js';
import groups from '../../../registry/groups.json' with {type: 'json'};
import ui from '../../../registry/ui/registry.json' with {type: 'json'};

export interface Part {
  /** What it's called in the registry: "prompt-box". */
  name: string;
  /** What it's called in code: "PromptBox". */
  title: string;
  group: string;
  /** What it's for, in one sentence. */
  line: string;
  /** What else people call it. */
  words: string;
  Demo: ComponentType;
  /** What it does by itself. Empty for a still picture. */
  play: readonly Step[];
  /** It's an app that takes the whole window. */
  fillsWindow: boolean;
}

const nameOfGroup: Record<string, string> = groups;

/** Every part there is. A new one in the registry is here by itself. */
export const parts: readonly Part[] = await Promise.all(
  [...blocks.items, ...ui.items].map(async ({name, title, description, categories: [group = ''], meta: {words}}) => {
    const isBlock = group === 'blocks';
    const file = `../../../registry/${isBlock ? 'blocks' : 'examples'}/${name}.js`;
    const module = (await import(file)) as Record<string, ComponentType>;
    return {
      name,
      title,
      group: nameOfGroup[group] ?? group,
      line: description.split(/(?<=\.) /)[0]!,
      words,
      Demo: module[isBlock ? title : `${title}Demo`]!,
      play: plays[name] ?? [],
      fillsWindow: name === 'app-shell',
    };
  }),
);

export const addCommand = (name: string) => `npx shadcn@latest add https://slashui.dev/r/${name}.json`;
