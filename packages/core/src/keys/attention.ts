import type {KeyPress} from './press.js';
import {holdMs, type Layer, type Scope, type Target} from './router.js';

/** Nobody has touched a key for this long, so nobody is about to type. */
const quietMs = 500;
/** A key meant for what was there before never answers. */
const guardMs = 300;
/** An answered card that is still there after this is asking again. */
const againMs = 400;

export interface Card {
  target: Target;
}

export interface PromptSide {
  target: Target;
  isEmpty(): boolean;
  type(press: KeyPress): void;
  /** Stops the agent, when it's working. */
  interrupt(): void;
}

/** Between what someone types and the cards that need an answer: who has the keys, and since when. */
export class Attention {
  private readonly attached = new Set<Card>();
  /** The line. */
  private cards: Card[] = [];
  private prompt: PromptSide | undefined;
  private active: Card | undefined;
  /** What had the focus before the card took the keys. It gets them back. */
  private before: Target | undefined;
  /** The last key, or the moment a card took the keys. */
  private since = 0;
  private armed = false;
  /** The last key before a card took the keys. It could still be down, and then it never answers. */
  private held: {name: string; at: number} | undefined;
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly scope: Scope) {}

  /** Its place in the line, from 1. Only the first is shown. 0 means it isn't waiting. */
  placeOf(card: Card): number {
    return this.cards.indexOf(card) + 1;
  }

  get count(): number {
    return this.cards.length;
  }

  hasKeys = (card: Card): boolean => this.active === card;

  /** A card is where the prompt was. */
  coversPrompt = (): boolean => this.active !== undefined;

  /** Enter, Esc and the arrows count. */
  get isArmed(): boolean {
    return this.armed;
  }

  get hasPrompt(): boolean {
    return this.prompt !== undefined && !this.prompt.target.disabled;
  }

  /** Where someone types: the field that has the focus, or had it before the card. Or the prompt. */
  private get field(): Pick<Layer, 'target' | 'type' | 'isEmpty'> | undefined {
    const {router} = this.scope;
    return router.fieldOf(this.active ? this.before : router.focused(this.scope)) ?? (this.hasPrompt ? this.prompt : undefined);
  }

  /** Letters belong there, and not to a card. */
  get hasField(): boolean {
    return this.field !== undefined;
  }

  /** Nothing is written there. */
  get isDraftEmpty(): boolean {
    return this.field?.isEmpty?.() ?? true;
  }

  setPrompt(prompt: PromptSide): () => void {
    this.prompt = prompt;
    this.check();
    return () => {
      this.prompt = undefined;
      this.check();
    };
  }

  /** The card is on screen, or could be. */
  attach(card: Card): () => void {
    this.attached.add(card);
    this.join(card);
    return () => {
      this.attached.delete(card);
      this.leave(card);
    };
  }

  /** It asks something new now. A key meant for the last question can't answer it. */
  renew(card: Card): void {
    if (!this.cards.includes(card)) this.join(card);
    else if (this.active === card) this.disarm();
  }

  /** If the app keeps the card, it's asking again. Then it comes back at the end of the line. */
  answered(card: Card): void {
    this.leave(card);
    setTimeout(() => {
      if (this.attached.has(card) && !this.cards.includes(card)) this.join(card);
    }, againMs).unref();
  }

  private join(card: Card): void {
    this.cards = [...this.cards, card];
    this.check();
    this.scope.router.changed();
  }

  private leave(card: Card): void {
    this.cards = this.cards.filter(other => other !== card);
    if (this.active === card) {
      this.release();
      // The next one is already where the person is looking.
      this.check(true);
    }
    this.scope.router.changed();
  }

  beforePress({name}: KeyPress): void {
    const now = Date.now();
    const isHeld = this.held?.name === name && now - this.held.at < holdMs;
    if (now - this.since >= guardMs && !isHeld) this.armed = true;
    this.since = now;
    this.held = undefined; // someone who presses it again means it
  }

  /** From now on, a key has to wait for a quiet moment again. */
  disarm(): void {
    this.armed = false;
    this.since = Date.now();
    this.held = this.scope.router.last;
  }

  /** Tab, where someone types. */
  answer(): boolean {
    const card = this.cards[0];
    if (!card || this.active) return false;
    this.take(card);
    return true;
  }

  /** Someone types while a card has the keys. They meant the field, or the prompt. */
  typed(press: KeyPress): void {
    const {field} = this;
    this.release();
    if (field?.target) this.scope.router.focus(field.target);
    field?.type?.(press);
  }

  interrupt(): void {
    this.prompt?.interrupt();
  }

  /** Gives the first card the keys, once nobody is typing. */
  check(atOnce = false): void {
    clearTimeout(this.timer);
    const card = this.cards[0];
    if (!card || this.active) return;
    if (this.hasField) {
      if (!this.isDraftEmpty) return; // asked again after the next key
      const quiet = Date.now() - this.scope.router.last.at;
      if (!atOnce && quiet < quietMs) {
        this.timer = setTimeout(() => this.check(), quietMs - quiet).unref();
        return;
      }
    }
    this.take(card);
  }

  private take(card: Card): void {
    this.before = this.scope.router.focused(this.scope);
    this.active = card;
    this.disarm();
    card.target.disabled = false;
    this.scope.router.focus(card.target);
  }

  private release(): void {
    if (this.active) this.active.target.disabled = true;
    this.active = undefined;
    const back = this.before && !this.before.disabled ? this.before : this.prompt?.target;
    if (back) this.scope.router.focus(back);
  }
}
