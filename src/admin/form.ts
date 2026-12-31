/** Form fields with inline messages, and the bar with the save buttons. */
import { StoreError } from '../club/store';
import { el } from './dom';
import { guardUnsaved, say } from './shell';

/** Something to fix; `key` is the key of the field it belongs to. */
export interface Problem {
  key: string;
  message: string;
}

interface FieldOptions {
  value: string | number;
  set: (value: string) => void;
  type?: 'text' | 'date' | 'time' | 'number' | 'textarea' | 'select';
  options?: [value: string, label: string][];
  hint?: string;
  rows?: number;
  min?: number;
  step?: number;
  optional?: boolean;
  class?: string;
}

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

export class Form {
  private controls = new Map<string, Control>();
  private messages = new Map<string, string>();

  constructor(private onChange: () => void) {}

  field(key: string, label: string, o: FieldOptions): HTMLElement {
    const id = `f-${key.replace(/[^\w-]/g, '-')}`;
    const type = o.type ?? 'text';
    const props = { id, class: 'adm-input', 'aria-describedby': `${o.hint ? `${id}-hint ` : ''}${id}-error` };
    let control: Control;
    if (type === 'textarea') control = el('textarea', { ...props, rows: o.rows ?? 3 });
    else if (type === 'select') control = el('select', props, (o.options ?? []).map(([value, text]) => el('option', { value }, text)));
    else control = el('input', { ...props, type, min: o.min, step: o.step, autocomplete: 'off' });
    control.value = typeof o.value === 'number' && Number.isNaN(o.value) ? '' : String(o.value);
    control.addEventListener('input', () => {
      o.set(control.value);
      this.messages.delete(key);
      this.paint(key);
      this.onChange();
    });
    this.controls.set(key, control);

    const field = el('div', { class: `adm-field ${o.class ?? ''}` },
      el('label', { for: id }, label, o.optional && el('span', { class: 'adm-optional' }, ' (optional)')),
      o.hint && el('p', { id: `${id}-hint`, class: 'adm-hint' }, o.hint),
      control,
      el('p', { id: `${id}-error`, class: 'adm-error' }));
    this.paint(key, field);
    return field;
  }

  /** Changes a field's value from code (e.g. the web address that follows the title). */
  setValue(key: string, value: string | number): void {
    const control = this.controls.get(key);
    if (control) control.value = String(value);
  }

  has(key: string): boolean {
    return !!this.controls.get(key)?.isConnected;
  }

  focus(key: string): void {
    this.controls.get(key)?.focus();
  }

  /** Fields where the browser holds something unfinished, such as half a date. */
  unfinished(): Problem[] {
    return [...this.controls]
      .filter(([, c]) => c.isConnected && c.validity.badInput)
      .map(([key]) => ({ key, message: 'Finish this field or clear it.' }));
  }

  /** Shows the messages next to their fields and moves to the first one. */
  show(problems: Problem[]): void {
    const before = [...this.messages.keys()];
    this.messages = new Map([...problems].reverse().map((p) => [p.key, p.message]));
    for (const key of new Set([...before, ...this.messages.keys()])) this.paint(key);
    const first = [...this.controls.entries()]
      .filter(([key, c]) => this.messages.has(key) && c.isConnected)
      .map(([, c]) => c)
      .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0];
    first?.focus();
  }

  private paint(key: string, within?: HTMLElement): void {
    const control = this.controls.get(key);
    if (!control) return;
    const message = this.messages.get(key) ?? '';
    const line = (within ?? control.parentElement)?.querySelector('.adm-error');
    if (line) line.textContent = message;
    if (message) control.setAttribute('aria-invalid', 'true');
    else control.removeAttribute('aria-invalid');
  }
}

export interface SaveAction {
  label: string;
  kind?: 'primary' | 'quiet';
  run: () => void | Promise<void>;
}

/** The bar at the bottom of an edit page. */
export class SaveBar {
  readonly node: HTMLElement;
  private state = el('p', { class: 'adm-savestate' });
  private alert = el('p', { class: 'adm-savealert', role: 'alert' });
  private buttons = el('div', { class: 'button-row' });
  private busy = false;

  constructor(private isDirty: () => boolean, private savedText: () => string) {
    this.node = el('div', { class: 'adm-savebar' }, el('div', { class: 'adm-savebar-text' }, this.state, this.alert), this.buttons);
    guardUnsaved(isDirty);
  }

  actions(list: SaveAction[]): void {
    const used = this.buttons.contains(document.activeElement) ? document.activeElement!.textContent : null;
    this.buttons.replaceChildren(...list.map((a) =>
      el('button', {
        type: 'button',
        class: `button ${a.kind === 'primary' ? 'button--primary' : a.kind === 'quiet' ? 'adm-quiet' : ''}`,
        onclick: async () => {
          if (this.busy) return;
          this.busy = true;
          try { await a.run(); } finally { this.busy = false; }
        },
      }, a.label)));
    // The button that was just used is replaced: keep the keyboard focus here.
    if (used !== null) {
      const buttons = [...this.buttons.querySelectorAll('button')];
      (buttons.find((b) => b.textContent === used) ?? buttons[buttons.length - 1])?.focus();
    }
  }

  refresh(): void {
    const dirty = this.isDirty();
    this.state.textContent = dirty ? 'Unsaved changes' : this.savedText();
    this.state.classList.toggle('is-dirty', dirty);
  }

  problem(message: string): void {
    this.alert.textContent = message;
  }

  /** Checks, saves and reports. Returns true when the item was saved. */
  async save(form: Form, problems: Problem[], store: () => Promise<void>, done: string): Promise<boolean> {
    const all = [...form.unfinished(), ...problems];
    if (all.length) {
      const loose = all.filter((p) => !form.has(p.key)).map((p) => p.message);
      this.problem(all.length === 1
        ? `Not saved: ${all[0].message}`
        : [`Not saved: ${all.length} things need your attention, marked above.`, ...loose].join(' '));
      form.show(all);
      return false;
    }
    form.show([]);
    this.problem('');
    try {
      await store();
    } catch (error) {
      if (error instanceof StoreError) {
        this.problem(`Not saved: ${error.message}`);
        if (error.code === 'duplicate') form.show([{ key: 'slug', message: error.message }]);
      } else {
        this.problem('Not saved: this browser did not accept the change. Its storage may be full or turned off.');
      }
      return false;
    }
    say(done);
    return true;
  }
}

export const slugProblem = (slug: string): Problem[] =>
  /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)
    ? []
    : [{ key: 'slug', message: 'Use small letters, numbers and hyphens, for example club-meet-2027.' }];
