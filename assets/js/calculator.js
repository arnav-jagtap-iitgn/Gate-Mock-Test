/* GATE-style virtual scientific calculator: an engine (testable in Node) and a draggable UI. */
(function (root) {
  'use strict';

  const PREC = { '+': 1, '-': 1, '*': 2, '/': 2, mod: 2, '^': 3, yroot: 3, logbase: 3, Exp: 4 };
  const OP_TEXT = { yroot: ' yroot ', logbase: ' logBase ', mod: ' mod ', Exp: 'e' };

  function fail() { throw new Error('Invalid input'); }
  function check(x) { return Number.isFinite(x) ? x : fail(); }
  /* Hides floating point dust such as sin(180deg) = 1.2e-16. */
  function snap(x) { return Math.abs(x) < 1e-15 ? 0 : x; }

  function apply(op, a, b) {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return a / b;
      case 'mod': return a % b;
      case '^': return Math.pow(a, b);
      case 'yroot': return a < 0 && Math.abs(b % 2) === 1 ? -Math.pow(-a, 1 / b) : Math.pow(a, 1 / b);
      case 'logbase': return Math.log(a) / Math.log(b);
      case 'Exp': return Number(a + 'e' + b) || a * Math.pow(10, b);
    }
    return fail();
  }

  /** Left-associative evaluation of [num, op, num, …] with normal precedence. */
  function evaluate(list) {
    const nums = [], ops = [];
    function reduce() {
      const b = nums.pop(), a = nums.pop();
      nums.push(check(apply(ops.pop(), a, b)));
    }
    list.forEach(function (t) {
      if (typeof t === 'number') { nums.push(t); return; }
      while (ops.length && PREC[ops[ops.length - 1]] >= PREC[t]) reduce();
      ops.push(t);
    });
    while (ops.length) reduce();
    return nums[0];
  }

  function factorial(n) {
    if (n < 0 || n % 1 !== 0 || n > 170) fail();
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  }

  function format(x) {
    return String(parseFloat(x.toPrecision(14)));
  }

  class Engine {
    constructor() { this.memory = 0; this.deg = true; this.clear(); }

    clear() {
      this.frames = [[]];   // one token list per open parenthesis
      this.texts = [''];    // matching expression text
      this.value = 0;       // current operand; null just after an operator or "("
      this.valueText = '';
      this.entry = null;    // digits being typed, or null
      this.display = '0';
      this.error = false;
      this.done = false;
    }

    get expression() { return this.texts.join('(') + this.valueText; }

    setValue(x, text) {
      this.value = x;
      this.entry = null;
      this.valueText = text;
      this.display = format(x);
    }

    typeDigit(d) {
      if (this.done) this.clear();
      let e = this.entry === null ? '' : this.entry;
      if (d === '.' && e.includes('.')) return;
      if (e.replace(/\D/g, '').length >= 16) return;
      if (d === '.' && e === '') e = '0';
      e = d === '.' ? e + d : e.replace(/^(-?)0$/, '$1') + d;
      this.setEntry(e);
    }

    setEntry(e) {
      this.entry = e;
      this.value = Number(e);
      this.valueText = e;
      this.display = e;
    }

    operand() {
      if (this.value === null) return Number(this.display) || 0;
      return this.value;
    }

    unary(name) {
      const x = this.operand();
      const text = this.valueText || format(x);
      const toRad = this.deg ? Math.PI / 180 : 1;
      const fns = {
        sin: () => snap(Math.sin(x * toRad)),
        cos: () => snap(Math.cos(x * toRad)),
        tan: () => Math.abs(Math.cos(x * toRad)) < 1e-15 ? fail() : snap(Math.tan(x * toRad)),
        asin: () => Math.asin(x) / toRad,
        acos: () => Math.acos(x) / toRad,
        atan: () => Math.atan(x) / toRad,
        sinh: () => Math.sinh(x), cosh: () => Math.cosh(x), tanh: () => Math.tanh(x),
        asinh: () => Math.asinh(x), acosh: () => Math.acosh(x), atanh: () => Math.atanh(x),
        log2: () => Math.log2(x), ln: () => Math.log(x), log: () => Math.log10(x),
        exp: () => Math.exp(x), pow10: () => Math.pow(10, x),
        cube: () => x * x * x, sqr: () => x * x,
        sqrt: () => Math.sqrt(x), cuberoot: () => Math.cbrt(x),
        abs: () => Math.abs(x), fact: () => factorial(x), inv: () => 1 / x,
        percent: () => x / 100
      };
      this.setValue(check(fns[name]()), name + '(' + text + ')');
      this.done = false;
    }

    negate() {
      if (this.entry !== null) {
        this.setEntry(this.entry[0] === '-' ? this.entry.slice(1) : '-' + this.entry);
        return;
      }
      const x = this.operand();
      this.setValue(x === 0 ? 0 : -x, 'negate(' + (this.valueText || format(x)) + ')');
      this.done = false;
    }

    binary(op) {
      const f = this.frames.length - 1, frame = this.frames[f];
      if (this.value === null && frame.length) {           // change of mind: replace the operator
        const old = frame.pop();
        this.texts[f] = this.texts[f].slice(0, -(OP_TEXT[old] || old).length);
      } else {
        const x = this.operand();
        frame.push(x);
        this.texts[f] += this.valueText || format(x);
      }
      frame.push(op);
      this.texts[f] += OP_TEXT[op] || op;
      this.display = format(evaluate(this.settled(frame)));
      this.value = null; this.valueText = ''; this.entry = null; this.done = false;
    }

    /* The part of the frame already decided by precedence, shown as a running result. */
    settled(frame) {
      const p = PREC[frame[frame.length - 1]];
      let start = frame.length - 2;
      while (start >= 2 && PREC[frame[start - 1]] >= p) start -= 2;
      return frame.slice(start, -1);
    }

    open() {
      if (this.done) this.clear();
      if (this.value !== null && this.valueText) this.binary('*');
      this.frames.push([]);
      this.texts.push('');
      this.value = null; this.valueText = ''; this.entry = null;
      this.display = '0';
    }

    close() {
      if (this.frames.length < 2) return;
      const frame = this.frames.pop();
      const x = this.operand();
      const text = this.texts.pop() + (this.valueText || format(x));
      this.setValue(evaluate(frame.concat(x)), '(' + text + ')');
    }

    equals() {
      while (this.frames.length > 1) this.close();
      const x = this.operand();
      const text = this.texts[0] + (this.valueText || format(x));
      const result = evaluate(this.frames[0].concat(x));
      this.frames = [[]];
      this.texts = [''];
      this.setValue(result, format(result));
      this.lastExpression = text;
      this.done = true;
    }

    back() {
      if (this.entry === null) return;
      const e = this.entry.slice(0, -1);
      this.setEntry(e === '' || e === '-' ? '0' : e);
    }

    press(key) {
      if (this.error && !['C', 'deg', 'rad'].includes(key)) return;
      try {
        if (/^[0-9.]$/.test(key)) this.typeDigit(key);
        else if (key in PREC) this.binary(key);
        else if (key === 'C') this.clear();
        else if (key === 'back') this.back();
        else if (key === '(') this.open();
        else if (key === ')') this.close();
        else if (key === '=') this.equals();
        else if (key === 'neg') this.negate();
        else if (key === 'pi' || key === 'e' || key === 'MR') {
          if (this.done) this.clear();
          const x = key === 'pi' ? Math.PI : key === 'e' ? Math.E : this.memory;
          this.setValue(x, key === 'MR' ? format(x) : key);
        }
        else if (key === 'deg' || key === 'rad') this.deg = key === 'deg';
        else if (key === 'MC') this.memory = 0;
        else if (key === 'MS') this.memory = this.operand();
        else if (key === 'M+') this.memory += this.operand();
        else if (key === 'M-') this.memory -= this.operand();
        else this.unary(key);
      } catch (err) {
        this.error = true;
        this.display = 'Invalid Input';
      }
    }
  }

  /* ---------- UI ---------- */

  // [key, label, extra class]; rows fill an 11-column grid.
  const KEYS = [
    ['sinh', 'sinh'], ['cosh', 'cosh'], ['tanh', 'tanh'], ['Exp', 'Exp'], ['(', '('], [')', ')'],
    ['back', '&larr;', 'w2 red'], ['C', 'C', 'red'], ['neg', '+/-', 'red'], ['sqrt', '&radic;'],

    ['asinh', 'sinh<sup>-1</sup>'], ['acosh', 'cosh<sup>-1</sup>'], ['atanh', 'tanh<sup>-1</sup>'],
    ['log2', 'log<sub>2</sub>x'], ['ln', 'ln'], ['log', 'log'],
    ['7', '7', 'num'], ['8', '8', 'num'], ['9', '9', 'num'], ['/', '/'], ['percent', '%'],

    ['pi', '&pi;'], ['e', 'e'], ['fact', 'n!'], ['logbase', 'log<sub>y</sub>x'], ['exp', 'e<sup>x</sup>'], ['pow10', '10<sup>x</sup>'],
    ['4', '4', 'num'], ['5', '5', 'num'], ['6', '6', 'num'], ['*', '*'], ['inv', '1/x'],

    ['sin', 'sin'], ['cos', 'cos'], ['tan', 'tan'], ['^', 'x<sup>y</sup>'], ['cube', 'x<sup>3</sup>'], ['sqr', 'x<sup>2</sup>'],
    ['1', '1', 'num'], ['2', '2', 'num'], ['3', '3', 'num'], ['-', '-'], ['=', '=', 'tall green'],

    ['asin', 'sin<sup>-1</sup>'], ['acos', 'cos<sup>-1</sup>'], ['atan', 'tan<sup>-1</sup>'], ['yroot', '<sup>y</sup>&radic;x'], ['cuberoot', '<sup>3</sup>&radic;'], ['abs', '|x|'],
    ['0', '0', 'num w2'], ['.', '.', 'num'], ['+', '+']
  ];

  const HELP =
    '<p>Use the mouse only; keyboard entry is disabled, as in the exam.</p>' +
    '<ul><li><b>Functions</b> (sin, ln, &radic;, x<sup>2</sup>, n! &hellip;): enter the number first, then press the function. 30 then sin gives 0.5 in Deg mode.</li>' +
    '<li><b>x<sup>y</sup></b>: 2, x<sup>y</sup>, 10, =</li>' +
    '<li><b><sup>y</sup>&radic;x</b>: enter x, press the key, enter y, then =</li>' +
    '<li><b>log<sub>y</sub>x</b>: enter x, press the key, enter the base y, then =</li>' +
    '<li><b>Exp</b>: 5, Exp, 3 is 5 &times; 10<sup>3</sup></li>' +
    '<li><b>MS, M+, M-</b> store, add to and subtract from memory. <b>MR</b> recalls it and <b>MC</b> clears it.</li>' +
    '<li>After &ldquo;Invalid Input&rdquo;, press C.</li></ul>';

  function mount(host) {
    const engine = new Engine();
    const btn = (k) => '<button type="button" class="ck ' + (k[2] || '') + '" data-k="' + k[0] + '">' + k[1] + '</button>';
    const el = document.createElement('div');
    el.className = 'calc';
    el.hidden = true;
    el.innerHTML =
      '<div class="calc-head"><span>Scientific Calculator</span>' +
      '<button type="button" data-act="help">Help</button>' +
      '<button type="button" data-act="min" aria-label="Minimise">&minus;</button>' +
      '<button type="button" data-act="close" aria-label="Close">&times;</button></div>' +
      '<div class="calc-body"><input class="calc-expr" readonly tabindex="-1" aria-label="Expression">' +
      '<div class="calc-disp"><span class="calc-m"></span><input class="calc-val" readonly tabindex="-1" aria-label="Result"></div>' +
      '<div class="calc-top">' + btn(['mod', 'mod']) +
      '<span class="calc-angle"><label><input type="radio" name="calc-angle" value="deg" checked>Deg</label>' +
      '<label><input type="radio" name="calc-angle" value="rad">Rad</label></span>' +
      ['MC', 'MR', 'MS', 'M+', 'M-'].map((k) => btn([k, k])).join('') + '</div>' +
      '<div class="calc-keys">' + KEYS.map(btn).join('') + '</div>' +
      '<div class="calc-help" hidden>' + HELP + '<button type="button" class="ck" data-act="help">Back</button></div></div>';
    host.appendChild(el);

    const expr = el.querySelector('.calc-expr'), val = el.querySelector('.calc-val');
    const help = el.querySelector('.calc-help'), body = el.querySelector('.calc-body');
    function draw() {
      expr.value = engine.done ? engine.lastExpression : engine.expression;
      expr.scrollLeft = expr.scrollWidth;
      val.value = engine.display;
      el.querySelector('.calc-m').textContent = engine.memory ? 'M' : '';
    }
    el.addEventListener('click', function (ev) {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.k) { engine.press(b.dataset.k); draw(); }
      if (b.dataset.act === 'close') el.hidden = true;
      if (b.dataset.act === 'min') body.hidden = !body.hidden;
      if (b.dataset.act === 'help') { body.hidden = false; help.hidden = !help.hidden; }
    });
    el.addEventListener('change', function (ev) { engine.press(ev.target.value); });
    el.addEventListener('keydown', function (ev) {      // mouse only, like the real one
      if (ev.key !== 'Tab') ev.preventDefault();
    });

    const head = el.querySelector('.calc-head');
    head.addEventListener('pointerdown', function (ev) {
      if (ev.target.closest('button')) return;
      const r = el.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
      head.setPointerCapture(ev.pointerId);
      function move(e) {
        el.style.left = Math.max(0, Math.min(innerWidth - 80, e.clientX - dx)) + 'px';
        el.style.top = Math.max(0, Math.min(innerHeight - 30, e.clientY - dy)) + 'px';
        el.style.right = 'auto';
      }
      head.addEventListener('pointermove', move);
      head.addEventListener('lostpointercapture', function () { head.removeEventListener('pointermove', move); }, { once: true });
    });

    draw();
    return { toggle: function () { el.hidden = !el.hidden; body.hidden = false; } };
  }

  const api = { Engine, mount };
  root.Calculator = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
