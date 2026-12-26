import {splitCharacters} from '../text/width.js';
import {Attention} from './attention.js';
import {typed, type KeyPress} from './press.js';

export interface KeyBinding<Command extends string = string> {
  /** Any of these. The first one is shown in hints. */
  keys: readonly string[];
  command: Command;
  /** Asked when the key arrives. */
  when?(): boolean;
  /** Shown in hints and help. */
  description?: string;
  /** Shown in help only: for a key that needs no hint, or to say more there. */
  help?: string;
  /** Single letters are text where there's a text field. This one stays a key. */
  allowInTextEntry?: boolean;
}

export interface Hint {
  keys: string | readonly string[];
  label: string;
  /** Works wherever the focus is. These can go first when there's little room. */
  everywhere?: boolean;
}

/** A part of the app with its own keys. The app itself is one. */
export class Scope {
  modal = false;
  active = true;
  /** One of the parts next to each other. Its keys work only while it has the focus, and Tab goes there even if nothing in it takes any. */
  pane = false;
  /** The pane inside this one that has the focus, or had it last. */
  lastPane: Scope | undefined;
  onEscape: (() => void) | undefined;
  /** What had the focus last. */
  chosen: Target | undefined;
  readonly attention: Attention;

  constructor(
    readonly order: number,
    readonly router: Router,
    readonly parent?: Scope,
  ) {
    this.attention = new Attention(this);
  }

  /** Keys never cross the edge of a region: the nearest modal scope, or the whole app. */
  get region(): Scope {
    return this.modal || !this.parent ? this : this.parent.region;
  }

  get works(): boolean {
    return this.active && (this.parent?.works ?? true);
  }
}

/** Something that can have the focus. */
export interface Target {
  order: number;
  scope: Scope;
  disabled: boolean;
  /** A pane itself. It has the focus only when nothing in it can. */
  isPane?: boolean;
}

/** The keys of one component. */
export interface Layer {
  order: number;
  scope: Scope;
  target?: Target;
  active: boolean;
  bindings: readonly KeyBinding[];
  run(command: string, press: KeyPress): void;
  /** Takes typed and pasted text. */
  type?(press: KeyPress): void;
  /** Gets every key before anyone else, for an app inside this one. False when it had no use for it. */
  take?(press: KeyPress): boolean;
  /** Nothing has been typed yet, so ? can still mean help. */
  isEmpty?(): boolean;
  /** Hints for what isn't a key, like typing a slash. */
  extraHints?: readonly Hint[];
}

/** These do something once, however long they're down. */
const once = new Set(['enter', 'esc']);
/** Keyboards wait up to this long before they repeat a key that's held down… */
export const holdMs = 700;
/** … and then repeat it every 30 to 90 ms. */
const repeatMs = 100;

const byOrder = (a: {order: number}, b: {order: number}) => a.order - b.order;
const isInside = (inner: Scope | undefined, scope: Scope): boolean => inner !== undefined && (inner === scope || isInside(inner.parent, scope));

/** Decides who gets a key. Everything it knows is current the moment a key arrives, whatever React has drawn. */
export class Router {
  private orders = 0;
  readonly root = new Scope(this.nextOrder(), this);
  private readonly scopes = new Set<Scope>();
  private readonly targets = new Set<Target>();
  private readonly layers = new Set<Layer>();
  private readonly listeners = new Set<() => void>();
  private shown: readonly Hint[] = [];
  private lastRegion = this.root;
  /** Keys nobody else wanted. */
  globals: Record<string, () => void> = {};
  /** The last key in the whole app, and what had the focus then. It could still be down when something else takes the keys. */
  last: {name: string; at: number; target?: Target} = {name: '', at: 0};

  /** `onNew` hears of everything new that can take keys. It may look different then, so it has to be drawn again. */
  constructor(private readonly onNew: () => void = () => {}) {}

  /** Handed out while drawing, so it follows the order on screen. */
  nextOrder(): number {
    return ++this.orders;
  }

  add(kind: 'scopes' | 'targets' | 'layers', item: Scope | Target | Layer): () => void {
    const set = this[kind] as Set<unknown>;
    set.add(item);
    this.changed();
    this.onNew();
    return () => {
      set.delete(item);
      if (item instanceof Scope && item.parent?.lastPane === item) item.parent.lastPane = undefined;
      this.changed();
    };
  }

  disable(target: Target, disabled: boolean): void {
    if (target.disabled === disabled) return;
    target.disabled = disabled;
    this.changed();
  }

  update(scope: Scope, change: Partial<Pick<Scope, 'modal' | 'active' | 'pane' | 'onEscape'>>): void {
    Object.assign(scope, change);
    this.changed();
  }

  focus(target: Target): void {
    target.scope.region.chosen = target;
    this.changed();
  }

  /** Gives the focus to the first place inside this scope. */
  focusFirst(scope: Scope): void {
    const first = this.targetsIn(scope.region).find(target => isInside(target.scope, scope));
    if (first) this.focus(first);
  }

  /** The region that has the keys right now: the modal scope on top, or the app. */
  region(): Scope {
    return [...this.scopes].filter(scope => scope.modal && scope.works).toSorted(byOrder).at(-1) ?? this.root;
  }

  focused(region = this.region()): Target | undefined {
    const targets = this.targetsIn(region);
    return targets.find(target => target === region.chosen) ?? targets[0];
  }

  /** Where someone types, if this is a place for that. */
  fieldOf(target: Target | undefined): Layer | undefined {
    return target && this.layersIn(target.scope.region).find(layer => layer.type && layer.target === target);
  }

  /** Is what has the focus inside this one? */
  holdsFocus(scope: Scope): boolean {
    return isInside(this.focused(scope.region)?.scope, scope);
  }

  /** The pane to show when there's only room for one. */
  isCurrentPane(scope: Scope): boolean {
    const last = scope.parent?.lastPane ?? [...this.scopes].filter(({pane, parent}) => pane && parent === scope.parent).toSorted(byOrder)[0];
    return last === scope;
  }

  hints = (): readonly Hint[] => this.shown;

  private statusRows = 0;

  get hasStatusRow(): boolean {
    return this.statusRows > 0;
  }

  /** Someone shows the hints now. Returns the way to say they stopped. */
  showsHints(): () => void {
    this.statusRows++;
    this.changed();
    return () => {
      this.statusRows--;
      this.changed();
    };
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  changed(): void {
    const region = this.region();
    // A card may be under what just closed. A key meant for that can't answer it.
    if (region !== this.lastRegion) region.attention.disarm();
    this.lastRegion = region;
    region.attention.check();
    for (let scope = this.focused(region)?.scope; scope?.parent; scope = scope.parent) if (scope.pane) scope.parent.lastPane = scope;
    const hints = this.list(region, ({description}) => description);
    if (JSON.stringify(hints) !== JSON.stringify(this.shown)) this.shown = hints;
    for (const listener of this.listeners) listener();
  }

  /** False when nobody had a use for it. */
  press(press: KeyPress): boolean {
    const region = this.region();
    const target = this.focused(region);
    region.attention.beforePress(press);
    const isDown = this.isDown(press.name, target);
    this.last = {name: press.name, at: Date.now(), target};
    if (isDown) return true;
    const isUsed = this.dispatch(press, region);
    this.changed();
    return isUsed;
  }

  /** An Enter that closed a palette or answered a question isn't meant for what has the keys now. Pressed again, it is. */
  private isDown(name: string, target: Target | undefined): boolean {
    const {last} = this;
    return once.has(name) && name === last.name && Date.now() - last.at < (target === last.target ? repeatMs : holdMs);
  }

  private dispatch(press: KeyPress, region: Scope): boolean {
    const layers = this.reachable(region);
    if (layers.find(layer => layer.take)?.take!(press)) return true;
    const field = layers.find(layer => layer.type);
    if (press.text && !press.name && !press.pasted && !field) {
      let isUsed = false;
      for (const character of splitCharacters(press.text)) isUsed = this.dispatch(typed(character), this.region()) || isUsed;
      return isUsed;
    }
    const isKey = this.isKey(press, region, field);
    for (const layer of layers) {
      const binding = layer.bindings.find(
        ({keys, when, allowInTextEntry}) => keys.includes(press.name) && (isKey || allowInTextEntry === true) && (when?.() ?? true),
      );
      if (binding) {
        layer.run(binding.command, press);
        return true;
      }
    }
    if (press.text) field?.type!(press);
    if (press.text) return field !== undefined;
    if (press.name === 'tab') return region.attention.answer() || this.move(region, 1);
    if (press.name === 'shift+tab') return this.move(region, -1);
    if (press.name === 'esc' && this.escape(region)) return true;
    this.globals[press.name]?.();
    return press.name in this.globals;
  }

  /** Letters and numbers are keys only where nobody can type. */
  private isKey(press: KeyPress, region: Scope, field: Layer | undefined): boolean {
    if (!press.text) return true;
    if (press.name === '?' && field?.isEmpty?.()) return true;
    if (field) return false;
    return press.name === 'space' || !this.layersIn(region).some(layer => layer.type);
  }

  private move(region: Scope, by: 1 | -1): boolean {
    const targets = this.targetsIn(region);
    if (targets.length < 2) return false;
    this.focus(targets[(targets.indexOf(this.focused(region)!) + by + targets.length) % targets.length]!);
    return true;
  }

  private escape(region: Scope): boolean {
    let scope: Scope | undefined = this.focused(region)?.scope ?? region;
    while (scope && !scope.onEscape && scope !== region) scope = scope.parent;
    scope?.onEscape?.();
    return scope?.onEscape !== undefined;
  }

  private targetsIn(region: Scope): Target[] {
    const all = [...this.targets].filter(({scope, disabled}) => !disabled && scope.works && scope.region === region).toSorted(byOrder);
    return all.filter(({isPane, scope}) => !isPane || !all.some(other => !other.isPane && isInside(other.scope, scope)));
  }

  private layersIn(region: Scope): Layer[] {
    return [...this.layers].filter(({scope, active}) => active && scope.works && scope.region === region).toSorted(byOrder);
  }

  /** Who may take a key: first whatever has the focus, then the rest of the region, innermost first. */
  private reachable(region: Scope): Layer[] {
    const target = this.focused(region);
    const works = (scope: Scope): boolean => (!scope.pane || isInside(target?.scope, scope)) && (!scope.parent || works(scope.parent));
    const layers = this.layersIn(region).filter(({scope}) => works(scope));
    return [
      ...layers.filter(layer => layer.target && layer.target === target),
      ...layers.filter(layer => !layer.target).toSorted((a, b) => b.scope.order - a.scope.order || a.order - b.order),
    ];
  }

  /** Every key that works here right now, and what it does. */
  keysIn(region: Scope): Hint[] {
    const layers = this.reachable(region);
    const isFree = (key: string) => !layers.some(({bindings}) => bindings.some(({keys, when}) => keys.includes(key) && (when?.() ?? true)));
    return [
      ...this.list(region, ({help, description}) => help ?? description),
      ...(this.targetsIn(region).length > 1 && isFree('tab') ? [{keys: ['tab', 'shift+tab'], label: 'move between parts', everywhere: true}] : []),
      ...(isFree('ctrl+c') ? [{keys: ['ctrl+c'], label: 'leave', everywhere: true}] : []),
    ];
  }

  private list(region: Scope, labelOf: (binding: KeyBinding) => string | undefined): Hint[] {
    const found = new Map<string, {keys: Set<string>; everywhere: boolean}>();
    const add = (label: string, keys: readonly string[], everywhere: boolean) => {
      const known = found.get(label) ?? {keys: new Set(), everywhere};
      for (const key of keys) known.keys.add(key);
      found.set(label, known);
    };
    const layers = this.reachable(region);
    const field = layers.find(layer => layer.type);
    const isText = (key: string) => field !== undefined && splitCharacters(key).length === 1 && !(key === '?' && field.isEmpty?.());
    for (const {bindings, extraHints = [], target} of layers) {
      for (const {label, keys} of extraHints) add(label, [keys].flat(), !target);
      for (const binding of bindings) {
        const {keys, when, allowInTextEntry} = binding;
        const label = labelOf(binding);
        if (label && (when?.() ?? true) && (allowInTextEntry || !isText(keys[0]!))) add(label, keys.slice(0, 1), !target);
      }
    }
    return Array.from(found, ([label, {keys, everywhere}]) => ({keys: [...keys], label, ...(everywhere && {everywhere})}));
  }
}
