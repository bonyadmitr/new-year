const memory = (fn) => { try { return fn(); } catch { return null; } };
const SHOWN = 2600;

/**
 * Листок "чем заняться": открывается кнопкой, сделанное зачёркивается и помнится.
 * items: [[ключ, текст], ...]. onAll зовётся один раз, когда зачёркнуто всё; с encore его можно позвать снова кнопкой с этим текстом.
 */
export class TodoList {
  constructor({ key, title, items, onAll, encore }) {
    Object.assign(this, { key, items, onAll });
    const known = new Set(items.map(([id]) => id));
    const saved = memory(() => JSON.parse(localStorage.getItem(key)));
    this.ready = new Set(Array.isArray(saved) ? saved.filter((id) => known.has(id)) : []);

    const el = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
    this.button = Object.assign(el('button', 'deeds-open'), { type: 'button' });
    this.button.setAttribute('aria-haspopup', 'dialog');
    this.label = el('span', '');
    this.button.append(this.label);
    this.sheet = el('dialog', 'deeds');
    this.sheet.setAttribute('aria-label', title);
    const page = el('div', 'deeds-page');
    // Иначе браузер сам обводит первую кнопку, а это "стереть всё".
    page.tabIndex = -1;
    page.autofocus = true;
    const list = el('ul', '');
    this.rows = new Map(items.map(([id, text]) => {
      const li = el('li', '');
      li.append(el('span', '', text));
      list.append(li);
      return [id, li];
    }));
    this.again = Object.assign(el('button', 'deeds-again', 'Стереть и начать заново'), { type: 'button' });
    const close = Object.assign(el('button', 'deeds-close'), { type: 'button' });
    close.setAttribute('aria-label', 'Закрыть');
    this.encore = Object.assign(el('button', 'deeds-again', encore), { type: 'button' });
    this.encore.addEventListener('click', () => { this.close(); this.onAll(); });
    page.append(el('h2', '', title), list, ...(encore ? [this.encore] : []), this.again, close);
    this.sheet.append(page);
    document.body.append(this.button, this.sheet);

    this.button.addEventListener('click', () => this.open());
    close.addEventListener('click', () => this.close());
    this.sheet.addEventListener('click', (e) => { if (e.target === this.sheet) this.close(); });
    this.again.addEventListener('click', () => { this.ready.clear(); this.save(); this.draw(); });
    // Сцена под листком слушает всё окно: жест по листку до неё доходить не должен, а сам листок листается.
    for (const node of [this.button, this.sheet]) {
      for (const type of ['pointerdown', 'pointermove', 'touchstart', 'touchmove', 'wheel']) {
        node.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
      }
    }
    this.draw();
  }

  get complete() { return this.ready.size === this.items.length; }

  open() {
    this.button.classList.remove('news');
    this.sheet.showModal();
  }

  close() { this.sheet.close(); }

  save() { memory(() => localStorage.setItem(this.key, JSON.stringify([...this.ready]))); }

  draw() {
    for (const [id, li] of this.rows) li.classList.toggle('ready', this.ready.has(id));
    this.again.hidden = !this.ready.size;
    this.encore.hidden = !this.complete;
    this.tell();
  }

  tell() {
    clearTimeout(this.timer);
    this.button.classList.remove('news');
    this.label.textContent = this.complete ? 'Всё сделано' : `Чем заняться: ${this.ready.size} из ${this.items.length}`;
  }

  /** Можно звать сколько угодно раз: считается только первый. */
  done(id) {
    if (!this.rows.has(id) || this.ready.has(id)) return;
    this.ready.add(id);
    this.save();
    this.draw();
    this.label.textContent = this.rows.get(id).textContent;
    this.button.classList.add('news');
    this.timer = setTimeout(() => this.tell(), SHOWN);
    if (this.complete) setTimeout(() => this.onAll?.(), SHOWN);
  }
}
