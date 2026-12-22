/* Formulas: a tiny converter from a short, LaTeX-like notation to native MathML, which every current browser draws
   by itself (radicals, fractions, scripts). Write the formula as text inside an element with class "m":

     <span class="m">v = sqrt(2 g d)</span>
     <p class="eq"><span class="m">p_1 + 1/2 ρ v_1^2 + ρ g h_1</span></p>

   At load time the text becomes MathML; the original text is kept in data-src (and read aloud by screen readers).

   Notation:
     g d   ρgh     a Latin letter is an italic variable; letters written together are separate variables too (ρgh = ρ·g·h)
     ρ η Δ  rho    Greek letters, typed directly or by name (rho, eta, Delta, …); drawn upright, as in the rest of the site
     a_b  a^b      subscript and superscript; letters in a script are an upright label (F_A, v_lim, ρ_fluido)
     x'            prime (x′)
     a/b           fraction of the term right before and the term right after the slash; brackets around a numerator
                   or a denominator only group and are not drawn: (m_2 - m_1)/(m_1 + m_2); letters written together
                   are one term: ΔV/Δt
     a // b        a slash written as it is, for divisions inside a line of text: sqrt(2 * 1,0 "m" // 0,89 "m/s²")
     sqrt(…)       square root
     vec(F)        vector, with the arrow above
     sin cos tan   function names, upright
     "text"        words or units, upright: 9,8 "m/s²"
     * - <= >= ~   become · − ≤ ≥ ≈ ; any other symbol (= + ⟹ ⊥ Σ …) is kept as it is
   ½ is a number, the same size as the text: ½ρv^2.
   Numbers use the decimal comma and a thin or no-break space between thousands: 13&thinsp;600.

   Inline formulas are split after = + − and similar signs, so that a long formula can wrap onto the next line
   (MathML never breaks a line by itself). The look is set in css/style.css (section "formulas"). */
(() => {
  const NS = 'http://www.w3.org/1998/Math/MathML';
  const GREEK = { alpha:'α', beta:'β', gamma:'γ', delta:'δ', epsilon:'ε', eta:'η', theta:'θ', lambda:'λ', mu:'μ',
    nu:'ν', pi:'π', rho:'ρ', sigma:'σ', tau:'τ', phi:'φ', omega:'ω', Delta:'Δ', Omega:'Ω', Phi:'Φ' };
  const FUNCS = new Set(['sin', 'cos', 'tan', 'log', 'ln']);
  const OPS = { '*':'·', '-':'−', '<=':'≤', '>=':'≥', '~':'≈', '//':'/' };
  // signs after which an inline formula may wrap
  const BREAK_AFTER = new Set(['=', '+', '−', '≤', '≥', '≈', '<', '>', '⟹', '⟺']);
  const isGreek = ch => /[\u0370-\u03ff]/.test(ch);

  // split the source into tokens: quoted text, numbers, letter runs, two-character operators, single characters
  function tokenize(src) {
    const re = /\s*("[^"]*"|\d{1,3}(?:[\u00a0\u2009\u202f]\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?|½|[A-Za-z\u0370-\u03ff]+|<=|>=|\/\/|\S)/gy;
    const out = [];
    let m;
    while ((m = re.exec(src)) && m[1]) out.push(m[1]);
    return out;
  }

  // create a MathML element with children (nodes or strings) and optional attributes
  function el(name, kids = [], attrs = {}) {
    const e = document.createElementNS(NS, name);
    for (const k of kids) e.append(k);
    for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, v);
    return e;
  }

  // one identifier. mathvariant="normal" stops the browser from swapping the letter for a math-italic code point,
  // so the letters stay in the site font; italic variables get the class "v" (see the CSS)
  const ident = (text, cls) => el('mi', [text], cls ? { mathvariant: 'normal', class: cls } : { mathvariant: 'normal' });

  // a letter run: a Greek name, a function name, a word (in a script) or one identifier per letter
  function letters(word, inScript) {
    if (GREEK[word]) return [ident(GREEK[word], 'gr')];
    if (FUNCS.has(word)) { // a thin space on both sides: F cos α
      const gap = () => el('mspace', [], { width: '0.17em' });
      return [gap(), ident(word), gap()];
    }
    // in a script a letter run is a label, upright, like the subscripts of the site: v_lim, ρ_fluido, F_A
    if (inScript) return [ident(word)];
    return [...word].map(ch => ch === 'Σ' ? el('mo', [ch]) : ident(ch, isGreek(ch) ? 'gr' : 'v'));
  }

  // Recursive-descent parser. Grammar:
  //   row     := item*                       (until ")" or end)
  //   item    := script ("/" script)?        (fraction)
  //   script  := atom ("'")? ("_" atom)? ("^" atom)?
  //   atom    := number | "text" | letters | sqrt(row) | vec(row) | (row) | operator
  // Every function returns an array of nodes.
  function parse(tokens) {
    let i = 0;
    const peek = () => tokens[i];
    const group = nodes => nodes.length === 1 ? nodes[0] : el('mrow', nodes);

    function row() {
      const items = [];
      while (i < tokens.length && peek() !== ')') items.push(...item());
      return items;
    }

    function item() {
      const left = script();
      if (peek() !== '/') return left;
      i++;
      return [el('mfrac', [group(left), group(script())])];
    }

    function script() {
      const nodes = atom(false);
      // a prime, a subscript or a superscript attaches to the last node only (ρgh_1: the 1 goes to h)
      // the prime glyph is already raised: it follows the letter, with no extra space
      if (peek() === "'") { i++; nodes.push(el('mo', ['′'], { lspace: '0', rspace: '0' })); }
      let sub = null, sup = null;
      if (peek() === '_') { i++; sub = group(atom(true)); }
      if (peek() === '^') { i++; sup = group(atom(true)); }
      if (sub && sup) nodes.push(el('msubsup', [nodes.pop(), sub, sup]));
      else if (sub) nodes.push(el('msub', [nodes.pop(), sub]));
      else if (sup) nodes.push(el('msup', [nodes.pop(), sup]));
      return nodes;
    }

    // a bracketed group: read up to the closing bracket
    function inner() {
      i++; // opening "("
      const nodes = row();
      i++; // closing ")"
      return nodes;
    }

    function atom(inScript) {
      const before = tokens[i - 1];
      const t = tokens[i++];
      if (t === undefined) return [];
      if (t[0] === '"') return [el('mtext', [t.slice(1, -1).replace(/^ | $/g, '\u00a0')])];
      if (/^[\d½]/.test(t)) return [el('mn', [t.replace('.', ',')])]; // Italian decimal comma
      if (t === 'sqrt' && peek() === '(') return [el('msqrt', inner())];
      if (t === 'vec' && peek() === '(') return [el('mover', [group(inner()), el('mo', ['\u20d7'])], { accent: 'true' })];
      if (/^[A-Za-z\u0370-\u03ff]/.test(t)) return letters(t, inScript);
      if (t === '(') {
        i--;
        const nodes = inner();
        // brackets only group when the group is a script, a numerator (followed by "/") or a denominator
        // (preceded by "/"): then they are not drawn
        if (inScript || peek() === '/' || before === '/') return nodes;
        // drawn brackets grow only around tall content (fractions, roots); otherwise they keep the text size
        const tall = nodes.some(n => /^(mfrac|msqrt)$/.test(n.localName) || n.querySelector('mfrac, msqrt'));
        const b = ch => el('mo', [ch], tall ? {} : { stretchy: 'false' });
        return [b('('), ...nodes, b(')')];
      }
      return [el('mo', [OPS[t] || t])];
    }

    return row();
  }

  // replace the text of every .m element inside root with its MathML
  function render(root = document) {
    for (const span of root.querySelectorAll('.m')) {
      if (!span.dataset.src) span.dataset.src = span.textContent.trim();
      const nodes = parse(tokenize(span.dataset.src));
      // one <math> per piece, with a possible line break (<wbr>) after each piece
      const pieces = [[]];
      for (const n of nodes) {
        pieces[pieces.length - 1].push(n);
        if (n.localName === 'mo' && BREAK_AFTER.has(n.textContent)) pieces.push([]);
      }
      const out = [];
      for (const p of pieces) if (p.length) out.push(el('math', [el('mrow', p)]), document.createElement('wbr'));
      out.pop();
      // screen readers: read the formula once, as a whole, instead of piece by piece
      if (out.length > 1) {
        span.setAttribute('role', 'math');
        span.setAttribute('aria-label', span.dataset.src.replace(/"/g, ''));
      }
      span.replaceChildren(...out);
    }
  }

  window.MathShort = { render };
  render();
})();
