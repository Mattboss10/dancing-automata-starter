// The four machines. Pure logic: no audio, no drawing, no clock.
// Beat symbols: K kick, S snare, H hat, '.' rest.

/* Level 3, regular. Accepts when the beats heard since the last rest end in
   kick-snare-kick-snare, ignoring hats: /KH*SH*KH*SH*$/. The state number is how
   much of that pattern has been matched. */
export const DFA_TABLE = [
  //        K  S  H  .
  /* q0 */ { K: 1, S: 0, H: 0, '.': 0 },
  /* q1 */ { K: 1, S: 2, H: 1, '.': 0 },
  /* q2 */ { K: 3, S: 0, H: 2, '.': 0 },
  /* q3 */ { K: 1, S: 4, H: 3, '.': 0 },
  /* q4 */ { K: 3, S: 0, H: 4, '.': 0 },
];
export class BeatDFA {
  constructor() { this.state = 0; }
  get accepting() { return this.state === 4; }
  step(symbol) {
    const from = this.state;
    this.state = DFA_TABLE[from][symbol];
    return { from, to: this.state, symbol };
  }
}

/* Level 2, context-free. Reads section labels. A new section is pushed; hearing an
   open section again pops everything stacked on top of it, so A B C B A nests. */
export class SectionPDA {
  constructor() { this.stack = []; }
  get top() { return this.stack.at(-1); }
  step(label) {
    if (label === this.top) return { op: 'stay', popped: [] };
    if (!this.stack.includes(label)) {
      this.stack.push(label);
      return { op: 'push', popped: [] };
    }
    const popped = [];
    while (this.top !== label) popped.push(this.stack.pop());
    return { op: 'pop', popped };
  }
}

/* Level 1, context-sensitive. Decides the copy language { ww }: does the second half
   of the tape repeat the first? No pushdown automaton can decide this. The head never
   leaves the input, and it only writes marks on cells it was given.
   Marks: a = first half, b = second half, x = compared. */
export class RiffLBA {
  constructor(input) {
    this.tape = [...input].map(s => ({ s, m: '' }));
    this.head = 0;
    this.state = 'markLeft';
    this.carry = null;      // one symbol, held in finite control
    this.result = null;     // null while running, then true or false
    this.steps = 0;
  }
  step() {
    if (this.result !== null) return false;
    this.steps++;
    const cell = this.tape[this.head];   // undefined at either end marker
    const go = (state, move) => { this.state = state; this.head += move; };
    switch (this.state) {
      // Phase 1: mark one cell from each end until they meet. That finds the middle.
      case 'markLeft':
        if (!cell || cell.m) go('toLeftEnd', -1);
        else { cell.m = 'a'; go('toRight', 1); }
        break;
      case 'toRight':
        go(!cell || cell.m ? 'markRight' : 'toRight', !cell || cell.m ? -1 : 1);
        break;
      case 'markRight':
        if (cell.m) this.result = false;             // odd length
        else { cell.m = 'b'; go('toLeft', -1); }
        break;
      case 'toLeft':
        go(cell.m === 'a' ? 'markLeft' : 'toLeft', cell.m === 'a' ? 1 : -1);
        break;
      // Phase 2: carry each symbol of the first half across and compare.
      case 'toLeftEnd':
        go(cell ? 'toLeftEnd' : 'pick', cell ? -1 : 1);
        break;
      case 'pick':
        if (!cell) this.result = true;               // empty tape
        else { this.carry = cell.s; cell.m = 'x'; go('carry', 1); }
        break;
      case 'carry':
        if (cell.m !== 'b') go('carry', 1);
        else if (cell.s !== this.carry) this.result = false;
        else { cell.m = 'x'; go('backOverDone', -1); }
        break;
      case 'backOverDone':
        if (!cell) this.result = true;               // nothing left to compare
        else go(cell.m === 'a' ? 'backToDone' : 'backOverDone', -1);
        break;
      case 'backToDone':
        go(cell && cell.m === 'a' ? 'backToDone' : 'pick', cell && cell.m === 'a' ? -1 : 1);
        break;
    }
    return true;
  }
  run() { while (this.step()); return this.result; }
}

/* Level 0, unrestricted. A turmite: a Turing machine whose tape is an endless grid.
   Its control is the direction it faces. It reads a cell, writes the next colour, turns
   and moves. The rule word gives the turn for each colour ("RL" is Langton's ant). */
export const TURMITE_RULES = ['LLRR', 'RLLR', 'LRRL', 'RRLL'];
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export class Turmite {
  constructor(rule = TURMITE_RULES[0]) {
    this.rule = rule; this.tape = new Map();
    this.x = 0; this.y = 0; this.dir = 0; this.steps = 0;
    this.box = [0, 0, 0, 0];       // left, right, top, bottom of everything written
  }
  step(onWrite) {
    const key = this.x + ',' + this.y;
    const colour = this.tape.get(key) ?? 0;
    const next = (colour + 1) % this.rule.length;
    this.tape.set(key, next);
    onWrite?.(this.x, this.y, next);
    const b = this.box;
    if (this.x < b[0]) b[0] = this.x; else if (this.x > b[1]) b[1] = this.x;
    if (this.y < b[2]) b[2] = this.y; else if (this.y > b[3]) b[3] = this.y;
    this.dir = (this.dir + (this.rule[colour] === 'R' ? 1 : 3)) % 4;
    this.x += DX[this.dir]; this.y += DY[this.dir];
    this.steps++;
  }
}
