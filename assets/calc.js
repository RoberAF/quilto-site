/*!
 * Quilto web calculators.
 * A line-by-line port of the QuiltMath engine used by the Quilto iOS app:
 * same formulas, same rounding (MATHSPEC §1), same defaults and presets.
 * No tracking, no cookies. Settings are kept in localStorage only.
 */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------------------
  // Rounding (Rounding.swift)
  // ---------------------------------------------------------------------------

  var EPS = 1e-9;
  var NBSP = ' ';
  var INCH = '″';
  var ROOT2 = Math.sqrt(2);

  function roundHalfAway(x) { return x < 0 ? -Math.round(-x) : Math.round(x); }

  function multiple(count, step) {
    var inverse = 1 / step;
    var whole = roundHalfAway(inverse);
    if (whole >= 1 && Math.abs(inverse - whole) < 1e-9) return count / whole;
    return count * step;
  }
  function validStep(x, step) { return isFinite(x) && isFinite(step) && step > 0; }
  function ceilTo(x, step) { return validStep(x, step) ? multiple(Math.ceil(x / step - EPS), step) : x; }
  function floorTo(x, step) { return validStep(x, step) ? multiple(Math.floor(x / step + EPS), step) : x; }
  function nearestTo(x, step) { return validStep(x, step) ? multiple(Math.floor(x / step + 0.5 + EPS), step) : x; }
  function clampedInt(v) {
    if (!isFinite(v)) return 0;
    var limit = 9007199254740992;
    var r = Math.min(Math.max(v, -limit), limit);
    return r === 0 ? 0 : r;
  }
  function ceilCount(x) { return clampedInt(Math.ceil(x - EPS)); }
  function floorCount(x) { return clampedInt(Math.floor(x + EPS)); }

  // ---------------------------------------------------------------------------
  // Errors and validation (CalcError.swift)
  // ---------------------------------------------------------------------------

  function CalcError(kind, field, code, message, min, max) {
    this.name = 'CalcError';
    this.kind = kind; // notFinite | notPositive | negative | outOfRange | constraint
    this.field = field || null;
    this.code = code || null;
    this.message = message || (kind + (field ? ': ' + field : ''));
    this.min = min; this.max = max;
  }
  CalcError.prototype = Object.create(Error.prototype);
  CalcError.prototype.constructor = CalcError;

  function constraint(code, message) { return new CalcError('constraint', null, code, message); }
  function positive(v, field) {
    if (typeof v !== 'number' || !isFinite(v)) throw new CalcError('notFinite', field);
    if (!(v > 0)) throw new CalcError('notPositive', field);
    return v;
  }
  function nonNegative(v, field) {
    if (typeof v !== 'number' || !isFinite(v)) throw new CalcError('notFinite', field);
    if (!(v >= 0)) throw new CalcError('negative', field);
    return v;
  }
  var MAX_COUNT = 1000000;
  function count(v, field, minimum, maximum) {
    if (minimum === undefined) minimum = 1;
    if (maximum === undefined) maximum = MAX_COUNT;
    if (typeof v !== 'number' || !isFinite(v) || Math.floor(v) !== v) throw new CalcError('notFinite', field);
    if (v < minimum) {
      if (minimum === 1) throw new CalcError('notPositive', field);
      if (minimum === 0) throw new CalcError('negative', field);
      throw new CalcError('outOfRange', field, null, null, minimum, maximum);
    }
    if (v > maximum) throw new CalcError('outOfRange', field, null, null, minimum, maximum);
    return v;
  }
  function fitCount(size, space, field) {
    var n = floorCount(space / size);
    if (n > MAX_COUNT) throw new CalcError('outOfRange', field, null, null, space / MAX_COUNT, space);
    return n;
  }

  // ---------------------------------------------------------------------------
  // Settings (CalcSettings.swift). Lengths in inches.
  // ---------------------------------------------------------------------------

  var QUARTER_SEAM = 0.25;
  var METRIC_SEAM = 0.75 / 2.54;

  function settings(o) {
    var s = {
      seam: QUARTER_SEAM, // seam allowance s, inches
      wof: 40,            // usable width of fabric, inches
      shrink: 0,          // shrinkage p, fraction
      yardStep: 8,        // 8 = 1/8 yd, 4 = 1/4 yd
      meterStep: 10,      // centimetres: 5, 10 or 25
      cut: 'in',          // 'in' | 'cm' (display only)
      buy: 'yd'           // 'yd' | 'm'  (display only)
    };
    if (o) for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) s[k] = o[k];
    return s;
  }
  function effectiveWidth(st) { return st.wof * (1 - st.shrink); }
  function usesQuarterSeam(st) { return Math.abs(st.seam - QUARTER_SEAM) < 1e-9; }
  function k1(st) { return st.seam * (2 + ROOT2); }
  function k2(st) { return st.seam * (2 + 2 * ROOT2); }
  function cutSize(st, finished) { return finished + 2 * st.seam; }
  function validateSettings(st) {
    nonNegative(st.seam, 'settings.seamAllowance');
    positive(st.wof, 'settings.usableWidth');
    if (!isFinite(st.shrink)) throw new CalcError('notFinite', 'settings.shrinkage');
    if (!(st.shrink >= 0 && st.shrink < 0.2)) throw new CalcError('outOfRange', 'settings.shrinkage', null, null, 0, 0.2);
  }
  function settingsWarnings(st) {
    return st.shrink > 0.1 + 1e-12
      ? [{ code: 'settings.highShrinkage', message: 'Shrinkage above 10% is unusual. Check the value.' }]
      : [];
  }
  function yardStepYards(st) { return 1 / st.yardStep; }
  function meterStepMeters(st) { return st.meterStep / 100; }
  function meterDigits(step) { return step === 10 ? 1 : 2; }

  // ---------------------------------------------------------------------------
  // Number formatting (FractionFormatter.swift, InchFraction.swift)
  // ---------------------------------------------------------------------------

  /** printf("%.Nf"): exact decimal expansion, ties to even. */
  function decimal(value, digits) {
    if (!isFinite(value)) return '0';
    var d = Math.max(0, Math.min(digits, 12));
    var neg = value < 0 || (value === 0 && 1 / value < 0);
    var a = Math.abs(value);
    var text = a.toFixed(d);
    var exact = a.toFixed(100);
    var dot = exact.indexOf('.');
    var rest = exact.slice(dot + 1 + d);
    if (/^50*$/.test(rest)) {
      // An exact tie: toFixed went away from zero; printf goes to even.
      var lastDigit = +text.charAt(text.length - 1);
      if (lastDigit % 2 === 1) {
        var truncated = exact.slice(0, d === 0 ? dot : dot + 1 + d);
        text = truncated;
      }
    }
    if (neg) text = '-' + text;
    if (text.charAt(0) === '-' && !/[1-9]/.test(text)) text = text.slice(1);
    return text;
  }

  function trimmedDecimal(value, maxDigits) {
    if (maxDigits === undefined) maxDigits = 4;
    var text = decimal(value, maxDigits);
    if (text.indexOf('.') >= 0) {
      text = text.replace(/0+$/, '');
      if (text.charAt(text.length - 1) === '.') text = text.slice(0, -1);
    }
    if (text === '-0') text = '0';
    return text;
  }

  function gcd(a, b) { while (b !== 0) { var t = a % b; a = b; b = t; } return a; }

  function inchFraction(inches, precision, rounding) {
    var steps = precision || 8;
    rounding = rounding || 'nearest';
    var scaled = isFinite(inches) ? inches * steps : 0;
    var r;
    if (rounding === 'nearest') {
      var mag = Math.floor(Math.abs(scaled) + 0.5 + EPS);
      r = scaled < 0 ? -mag : mag;
    } else if (rounding === 'up') {
      r = Math.ceil(scaled - EPS);
    } else {
      r = Math.floor(scaled + EPS);
    }
    var total = Math.min(Math.abs(r), 9007199254740992);
    var rem = total % steps;
    var divisor = rem === 0 ? steps : gcd(rem, steps);
    var f = {
      isNegative: r < 0 && total > 0,
      whole: Math.floor(total / steps),
      numerator: rem / divisor,
      denominator: steps / divisor
    };
    f.value = (f.isNegative ? -1 : 1) * (f.whole + f.numerator / f.denominator);
    var sign = f.isNegative ? '-' : '';
    if (f.numerator === 0) f.text = sign + f.whole;
    else if (f.whole === 0) f.text = sign + f.numerator + '/' + f.denominator;
    else f.text = sign + f.whole + ' ' + f.numerator + '/' + f.denominator;
    return f;
  }

  var ROLE_ROUNDING = { cut: 'up', finished: 'nearest', fits: 'down' };

  function roundedCentimeters(cm, rounding) {
    if (!isFinite(cm)) return 0;
    if (rounding === 'up') return ceilTo(cm, 0.1);
    if (rounding === 'down') return floorTo(cm, 0.1);
    return cm < 0 ? -nearestTo(-cm, 0.1) : nearestTo(cm, 0.1);
  }
  function roundedCentimetersFromInches(inches, rounding) { return roundedCentimeters(inches * 2.54, rounding); }

  /** "5 3/8″" or "13.7 cm", rounded by role; spaces are non-breaking. */
  function measure(inches, unit, role) {
    var rounding = ROLE_ROUNDING[role || 'finished'];
    var text = unit === 'cm'
      ? decimal(roundedCentimetersFromInches(inches, rounding), 1) + ' cm'
      : inchFraction(inches, 8, rounding).text + INCH;
    return text.replace(/ /g, NBSP);
  }
  function size(w, l, unit, role) { return measure(w, unit, role) + ' × ' + measure(l, unit, role); }

  function yardsText(yards) { return inchFraction(yards, 8, 'nearest').text + ' yd'; }
  function metersText(meters, step) {
    var tenths = meters * 10;
    var onTenths = !isFinite(meters) || Math.abs(tenths - roundHalfAway(tenths)) < 1e-6;
    var digits = onTenths ? meterDigits(step) : Math.max(2, meterDigits(step));
    return decimal(meters, digits) + ' m';
  }

  // ---------------------------------------------------------------------------
  // Working steps (WorkingStep.swift)
  // ---------------------------------------------------------------------------

  // Tokens: a plain number is .number, L(x) a length, C(i, c) a conversion,
  // a string a symbol.
  function L(v) { return { l: v }; }
  function C(i, c) { return { ci: i, cc: c }; }

  var NOUN = {};
  [['strips', 'strip'], ['panels', 'panel'], ['pieces', 'piece'], ['squares', 'square'],
    ['rectangles', 'rectangle'], ['triangles', 'triangle'], ['blocks', 'block'], ['pairs', 'pair'],
    ['units', 'unit'], ['seams', 'seam'], ['rows', 'row'], ['columns', 'column'],
    ['cornerstones', 'cornerstone'], ['precuts', 'precut'], ['geese', 'goose']].forEach(function (p) {
    NOUN[p[0]] = { s: p[1], p: p[0] };
  });

  var Qty = {
    num: function (v) { return { v: v, u: 'none' }; },
    inches: function (v, rounding) { return { v: v, u: 'in', r: rounding || null }; },
    grid: function (grid, raw, rounding) { return { v: grid, u: 'in', r: rounding, raw: raw }; },
    sq: function (v) { return { v: v, u: 'sqin' }; },
    yards: function (v, rounding) { return { v: v, u: 'yd', r: rounding || null }; },
    meters: function (v, step) { return { v: v, u: 'm', fd: step ? meterDigits(step) : null }; },
    count: function (n, noun) { return { v: n, u: noun || 'none' }; }
  };

  function step(key, label, expr, result, rounded, note, labelNumber) {
    return { key: key, label: label, expr: expr || [], result: result, rounded: rounded || null,
      note: note || null, labelNumber: labelNumber == null ? null : labelNumber };
  }

  function plain(value, maxDigits) {
    var text = trimmedDecimal(value, maxDigits === undefined ? 4 : maxDigits);
    return text.charAt(0) === '-' ? '−' + text.slice(1) : text;
  }

  function renderTokens(tokens, unit) {
    var line = '';
    var previous = null;
    tokens.forEach(function (t) {
      var piece;
      if (typeof t === 'string') piece = t;
      else if (typeof t === 'number') piece = plain(t);
      else if (t.l !== undefined) piece = plain(unit === 'cm' ? t.l * 2.54 : t.l);
      else piece = plain(unit === 'cm' ? t.cc : t.ci);
      var glued = previous === null || previous === '(' || previous === '√' || piece === ')';
      line += glued ? piece : ' ' + piece;
      previous = piece;
    });
    return line;
  }

  function renderQty(q, unit) {
    var v = q.v;
    switch (q.u) {
      case 'none': return plain(v);
      case 'in':
        if (unit !== 'cm') return (q.r ? inchFraction(v, 8, q.r).text : plain(v)) + ' in';
        if (!q.r) return plain(v * 2.54) + ' cm';
        return decimal(roundedCentimetersFromInches(q.raw != null ? q.raw : v, q.r), 1) + ' cm';
      case 'sqin':
        return unit !== 'cm' ? plain(v, 2) + ' sq in' : plain(v * 2.54 * 2.54, 1) + ' sq cm';
      case 'yd': return (q.r ? inchFraction(v, 8, 'nearest').text : plain(v)) + ' yd';
      case 'm': return (q.fd != null ? decimal(v, q.fd) : plain(v)) + ' m';
      default: {
        var noun = NOUN[q.u];
        var word = Math.abs(v - 1) < 1e-9 ? noun.s : noun.p;
        return plain(v) + ' ' + word;
      }
    }
  }

  /** "(60 + 72) × 2 + 20 = 284 in" in the cutting unit. */
  function stepText(s, unit) {
    var line = renderTokens(s.expr, unit);
    var value = renderQty(s.result, unit);
    line = line === '' ? value : line + ' = ' + value;
    if (s.rounded) line += ' → ' + renderQty(s.rounded, unit);
    return line;
  }

  // ---------------------------------------------------------------------------
  // Purchase (Purchase.swift): F1
  // ---------------------------------------------------------------------------

  function purchase(needed, st) {
    validateSettings(st);
    nonNegative(needed, 'neededInches');
    var raw = needed / (1 - st.shrink);
    var rawYards = raw / 36;
    var rawMeters = raw * 0.0254;
    return {
      neededInches: needed, rawInches: raw, rawYards: rawYards, rawMeters: rawMeters,
      yards: ceilTo(rawYards, yardStepYards(st)), meters: ceilTo(rawMeters, meterStepMeters(st)),
      shrinkage: st.shrink, meterStep: st.meterStep
    };
  }
  function purchaseText(p, buy) {
    return (buy === 'm' ? metersText(p.meters, p.meterStep) : yardsText(p.yards)).replace(/ /g, NBSP);
  }
  function purchaseSteps(p, buy, keyPrefix, label) {
    var prefix = keyPrefix ? keyPrefix + '.' : '';
    label = label || 'Fabric to buy';
    var out = [];
    if (p.shrinkage > 0) {
      out.push(step(prefix + 'shrinkage', 'Allow for shrinkage',
        [L(p.neededInches), '/', '(', 1, '−', p.shrinkage, ')'], Qty.inches(p.rawInches)));
    }
    if (buy === 'm') {
      out.push(step(prefix + 'purchase', label, [L(p.rawInches), '×', C(0.0254, 0.01)],
        Qty.meters(p.rawMeters), Qty.meters(p.meters, p.meterStep)));
    } else {
      out.push(step(prefix + 'purchase', label, [L(p.rawInches), '/', C(36, 36 * 2.54)],
        Qty.yards(p.rawYards), Qty.yards(p.yards, 'nearest')));
    }
    return out;
  }
  function effectiveWidthSteps(st, keyPrefix) {
    if (!(st.shrink > 0)) return [];
    return [step(keyPrefix + '.effectiveWidth', 'Usable width after shrinkage',
      [L(st.wof), '×', '(', 1, '−', st.shrink, ')'], Qty.inches(effectiveWidth(st)))];
  }

  // ---------------------------------------------------------------------------
  // F7 Binding (BindingCalc.swift)
  // ---------------------------------------------------------------------------

  function binding(input, st) {
    st = st || settings();
    validateSettings(st);
    var width = positive(input.width, 'width');
    var length = positive(input.length, 'length');
    var stripWidth = positive(input.stripWidth == null ? 2.5 : input.stripWidth, 'stripWidth');
    var extra = nonNegative(input.extra == null ? 20 : input.extra, 'extra');
    var usable = effectiveWidth(st);
    if (!(stripWidth < usable)) throw constraint('binding.stripWiderThanFabric', 'The strip is wider than the fabric.');

    var perimeter = 2 * (width + length);
    var total = perimeter + extra;
    var strips = ceilCount(total / usable);
    var fabric = strips * stripWidth;
    var p = purchase(fabric, st);
    var joined = strips * (usable - stripWidth);
    var isTight = joined < perimeter + 10 - EPS;

    var steps = effectiveWidthSteps(st, 'binding').concat([
      step('binding.totalLength', 'Total length', ['(', L(width), '+', L(length), ')', '×', 2, '+', L(extra)],
        Qty.inches(total)),
      step('binding.strips', 'Strips', [L(total), '/', L(usable)], Qty.num(total / usable), Qty.count(strips, 'strips')),
      step('binding.fabric', 'Fabric length', [strips, '×', L(stripWidth)], Qty.inches(fabric))
    ]).concat(purchaseSteps(p, st.buy, 'binding'));

    var warnings = settingsWarnings(st);
    if (extra < 10 - EPS) warnings.push({ code: 'binding.extraBelowTen' });
    if (isTight) warnings.push({ code: 'binding.tight' });
    return { perimeter: perimeter, totalLength: total, strips: strips, stripWidth: stripWidth, fabricInches: fabric,
      joinedLength: joined, isTight: isTight, purchase: p, steps: steps, warnings: warnings };
  }
  binding.stripWidthPresets = [2.25, 2.5];

  // ---------------------------------------------------------------------------
  // F5 Backing (BackingCalc.swift)
  // ---------------------------------------------------------------------------

  var SEAM_LOSS = 1;
  function backingPanels(span, usable) {
    positive(span, 'span');
    positive(usable, 'usableWidth');
    if (!(usable > SEAM_LOSS)) throw constraint('backing.fabricTooNarrow', 'The fabric is too narrow to piece a backing.');
    if (span <= usable + EPS) return 1;
    return ceilCount((span - SEAM_LOSS) / (usable - SEAM_LOSS));
  }
  function backingLayout(orientation, bw, bl, usable, st) {
    var span = orientation === 'vertical' ? bw : bl;
    var panelLength = orientation === 'vertical' ? bl : bw;
    var n = backingPanels(span, usable);
    var fabric = n * panelLength;
    return { orientation: orientation, panels: n, panelLength: panelLength, fabricInches: fabric, purchase: purchase(fabric, st) };
  }
  function backingSingle(orientation, length, st) {
    return { orientation: orientation, panels: 1, panelLength: length, fabricInches: length, purchase: purchase(length, st) };
  }
  function backingLayoutSteps(layout, span, usable, keyPrefix, name) {
    var panelStep;
    if (layout.panels === 1 && span <= usable + EPS) {
      panelStep = step(keyPrefix + '.panels', name + ': panels', [], Qty.count(1, 'panels'), null, 'Fits in one width of fabric.');
    } else {
      panelStep = step(keyPrefix + '.panels', name + ': panels',
        ['(', L(span), '−', L(SEAM_LOSS), ')', '/', '(', L(usable), '−', L(SEAM_LOSS), ')'],
        Qty.num((span - SEAM_LOSS) / (usable - SEAM_LOSS)), Qty.count(layout.panels, 'panels'));
    }
    return [panelStep, step(keyPrefix + '.fabric', name + ': fabric length',
      [layout.panels, '×', L(layout.panelLength)], Qty.inches(layout.fabricInches))];
  }

  function backing(input, st) {
    st = st || settings();
    validateSettings(st);
    var width = positive(input.width, 'width');
    var length = positive(input.length, 'length');
    var overage = nonNegative(input.overage == null ? 4 : input.overage, 'overage');
    var allowRotation = input.allowRotation !== false;
    var usable = effectiveWidth(st);
    if (!(usable > SEAM_LOSS)) throw constraint('backing.fabricTooNarrow', 'The fabric is too narrow to piece a backing.');

    var bw = width + 2 * overage;
    var bl = length + 2 * overage;
    var vertical = backingLayout('vertical', bw, bl, usable, st);
    var horizontal = backingLayout('horizontal', bw, bl, usable, st);
    var chosen = horizontal.fabricInches < vertical.fabricInches - EPS ? horizontal : vertical;

    var steps = [
      step('backing.width', 'Backing width', [L(width), '+', 2, '×', L(overage)], Qty.inches(bw)),
      step('backing.length', 'Backing length', [L(length), '+', 2, '×', L(overage)], Qty.inches(bl))
    ].concat(effectiveWidthSteps(st, 'backing'))
      .concat(backingLayoutSteps(vertical, bw, usable, 'backing.vertical', 'Vertical seams'))
      .concat(backingLayoutSteps(horizontal, bl, usable, 'backing.horizontal', 'Horizontal seams'));
    steps.push(step('backing.chosen', 'Least fabric', [], Qty.inches(chosen.fabricInches), null,
      chosen.orientation === 'vertical' ? 'Vertical seams.' : 'Horizontal seams.'));
    steps = steps.concat(purchaseSteps(chosen.purchase, st.buy, 'backing'));

    var warnings = settingsWarnings(st);
    if (chosen.panels > 4) warnings.push({ code: 'backing.manyPanels' });

    var wideBack = null;
    if (input.wideBackUsableWidth != null) {
      var u = positive(input.wideBackUsableWidth, 'wideBackUsableWidth');
      var ueff = u * (1 - st.shrink);
      if (!(ueff > SEAM_LOSS)) throw constraint('backing.fabricTooNarrow', 'The fabric is too narrow to piece a backing.');
      var unrotated = bw <= ueff + EPS ? backingSingle('vertical', bl, st) : null;
      var rotated = bl <= ueff + EPS ? backingSingle('horizontal', bw, st) : null;
      var usableRotated = allowRotation ? rotated : null;
      var pieced = null;
      var wChosen;
      var isRotated = false;
      if (unrotated && usableRotated) {
        isRotated = usableRotated.fabricInches < unrotated.fabricInches - EPS;
        wChosen = isRotated ? usableRotated : unrotated;
      } else if (unrotated) {
        wChosen = unrotated;
      } else if (usableRotated) {
        wChosen = usableRotated;
        isRotated = true;
      } else {
        var v = backingLayout('vertical', bw, bl, ueff, st);
        var best = v;
        if (allowRotation) {
          var h = backingLayout('horizontal', bw, bl, ueff, st);
          if (h.fabricInches < v.fabricInches - EPS) best = h;
        }
        pieced = best;
        wChosen = best;
      }
      wideBack = { usableWidth: u, unrotated: unrotated, rotated: rotated, pieced: pieced, chosen: wChosen, isRotated: isRotated };
      if (st.shrink > 0) {
        steps.push(step('backing.wideBack.effectiveWidth', 'Wide back width after shrinkage',
          [L(u), '×', '(', 1, '−', st.shrink, ')'], Qty.inches(ueff)));
      }
      if (pieced) {
        var span = wChosen.orientation === 'vertical' ? bw : bl;
        steps = steps.concat(backingLayoutSteps(wChosen, span, ueff, 'backing.wideBack', 'Wide back'));
      } else {
        steps.push(step('backing.wideBack.fabric', 'Wide back length', [], Qty.inches(wChosen.fabricInches), null,
          isRotated ? 'One piece, turned a quarter turn.' : 'One piece.'));
      }
      steps = steps.concat(purchaseSteps(wChosen.purchase, st.buy, 'backing.wideBack'));
    }
    return { backingWidth: bw, backingLength: bl, vertical: vertical, horizontal: horizontal, chosen: chosen,
      purchase: chosen.purchase, wideBack: wideBack, steps: steps, warnings: warnings };
  }
  backing.overagePresets = [2, 4, 6, 8];
  backing.wideBackNominalWidths = [90, 108, 118];
  backing.wideBackUsableWidth = function (nominal) { return nominal - 4; };

  // ---------------------------------------------------------------------------
  // F6 Batting (BattingCalc.swift)
  // ---------------------------------------------------------------------------

  var STANDARD_PACKAGES = [
    { name: 'Craft', width: 36, length: 45 },
    { name: 'Crib', width: 45, length: 60 },
    { name: 'Throw', width: 60, length: 60 },
    { name: 'Twin', width: 72, length: 90 },
    { name: 'Full', width: 81, length: 96 },
    { name: 'Queen', width: 90, length: 108 },
    { name: 'King', width: 120, length: 120 }
  ];
  function packageFits(pk, w, l) {
    return (w <= pk.width + EPS && l <= pk.length + EPS) || (w <= pk.length + EPS && l <= pk.width + EPS);
  }

  function batting(input, st) {
    st = st || settings();
    validateSettings(st);
    var width = positive(input.width, 'width');
    var length = positive(input.length, 'length');
    var margin = nonNegative(input.margin == null ? 4 : input.margin, 'margin');
    var packages = input.packages || STANDARD_PACKAGES;
    packages.forEach(function (pk, i) {
      positive(pk.width, 'packages[' + i + '].width');
      positive(pk.length, 'packages[' + i + '].length');
    });
    var needW = width + 2 * margin;
    var needL = length + 2 * margin;
    var best = null;
    packages.forEach(function (pk) {
      if (!packageFits(pk, needW, needL)) return;
      if (best && pk.width * pk.length >= best.width * best.length - EPS) return;
      best = pk;
    });
    var steps = [
      step('batting.width', 'Batting width', [L(width), '+', 2, '×', L(margin)], Qty.inches(needW)),
      step('batting.length', 'Batting length', [L(length), '+', 2, '×', L(margin)], Qty.inches(needL))
    ];
    var warnings = settingsWarnings(st);
    if (best) {
      steps.push(step('batting.package', 'Smallest package that fits', [L(best.width), '×', L(best.length)],
        Qty.sq(best.width * best.length), null, best.name));
    } else if (packages.length) {
      warnings.push({ code: 'batting.noPackageFits' });
    }
    var roll = null;
    if (input.rollWidth != null) {
      var r = positive(input.rollWidth, 'rollWidth');
      var straight = needW <= r + EPS ? needL : null;
      var turned = needL <= r + EPS ? needW : null;
      var cut = null;
      var isTurned = false;
      if (straight != null && turned != null) {
        isTurned = turned < straight - EPS;
        cut = isTurned ? turned : straight;
      } else if (straight != null) {
        cut = straight;
      } else if (turned != null) {
        cut = turned;
        isTurned = true;
      }
      if (cut != null) {
        // Batting has no shrinkage term (F6): buy from the roll without it.
        var bst = settings(st);
        bst.shrink = 0;
        var p = purchase(cut, bst);
        steps.push(step('batting.rollLength', 'Length from the roll', [], Qty.inches(cut), null,
          isTurned ? 'Quilt length across the roll.' : 'Quilt width across the roll.'));
        steps = steps.concat(purchaseSteps(p, st.buy, 'batting', 'Batting to buy'));
        roll = { width: r, fits: true, isTurned: isTurned, lengthInches: cut, purchase: p };
      } else {
        warnings.push({ code: 'batting.rollTooNarrow' });
        roll = { width: r, fits: false, isTurned: false, lengthInches: null, purchase: null };
      }
    }
    return { neededWidth: needW, neededLength: needL, package: best, roll: roll, steps: steps, warnings: warnings };
  }
  batting.standardPackages = STANDARD_PACKAGES;
  batting.rollWidths = [90, 96, 120];

  // ---------------------------------------------------------------------------
  // F4 Bed size (BedSizeCalc.swift)
  // ---------------------------------------------------------------------------

  function bedSize(input, st) {
    st = st || settings();
    validateSettings(st);
    var mw = positive(input.mattressWidth, 'mattressWidth');
    var ml = positive(input.mattressLength, 'mattressLength');
    var steps = [];
    var drop;
    var d = input.drop || { style: 'custom', value: 12 };
    if (d.style === 'coverlet') {
      var depth = positive(d.mattressDepth, 'drop.mattressDepth');
      var foundation = nonNegative(d.foundationDepth, 'drop.foundationDepth');
      drop = depth + foundation;
      steps.push(step('bedSize.drop', 'Drop', [L(depth), '+', L(foundation)], Qty.inches(drop)));
    } else if (d.style === 'bedspread') {
      drop = positive(d.heightToFloor, 'drop.heightToFloor');
    } else {
      drop = nonNegative(d.value, 'drop');
    }
    var footDrop = nonNegative(input.footDrop == null ? drop : input.footDrop, 'footDrop');
    var tuck = nonNegative(input.pillowTuck || 0, 'pillowTuck');
    var width = mw + 2 * drop;
    var length = ml + footDrop + tuck;
    steps.push(step('bedSize.width', 'Quilt width', [L(mw), '+', 2, '×', L(drop)], Qty.inches(width)));
    var lt = [L(ml), '+', L(footDrop)];
    if (tuck > 0) lt = lt.concat(['+', L(tuck)]);
    steps.push(step('bedSize.length', 'Quilt length', lt, Qty.inches(length)));
    return { width: width, length: length, drop: drop, footDrop: footDrop, pillowTuck: tuck, steps: steps,
      warnings: settingsWarnings(st) };
  }
  bedSize.defaultDrop = 12;
  bedSize.standardPillowTuck = 10;

  // ---------------------------------------------------------------------------
  // F8 Borders (BordersCalc.swift)
  // ---------------------------------------------------------------------------

  function borders(input, st) {
    st = st || settings();
    validateSettings(st);
    var width = positive(input.width, 'width');
    var length = positive(input.length, 'length');
    var list = input.borders || [];
    if (!(list.length >= 1 && list.length <= 3)) throw new CalcError('outOfRange', 'borders', null, null, 1, 3);
    var usable = effectiveWidth(st);
    var seams = 2 * st.seam;
    var steps = effectiveWidthSteps(st, 'borders');
    var out = [];
    var totalFabric = 0;
    list.forEach(function (value, index) {
      var n = index + 1;
      var key = 'borders.b' + n;
      var name = 'Border ' + n;
      var b = positive(value, 'borders[' + index + ']');
      var cw = b + seams;
      if (!(cw <= usable + EPS)) throw constraint('borders.widerThanFabric', 'Border ' + n + ' is wider than the fabric.');
      var side = length + seams;
      var topBottom = width + 2 * b + seams;
      var total = 2 * side + 2 * topBottom;
      var strips = ceilCount(total / usable);
      var fabric = strips * cw;
      var p = purchase(fabric, st);
      var s = [
        step(key + '.cutWidth', name + ' cut width', [L(b), '+', 2, '×', L(st.seam)], Qty.inches(cw), Qty.inches(cw, 'up')),
        step(key + '.sideLength', name + ' sides', [L(length), '+', 2, '×', L(st.seam)], Qty.inches(side), Qty.inches(side, 'up')),
        step(key + '.topBottomLength', name + ' top and bottom',
          [L(width), '+', 2, '×', L(b), '+', 2, '×', L(st.seam)], Qty.inches(topBottom), Qty.inches(topBottom, 'up')),
        step(key + '.totalLength', name + ' total length', [2, '×', L(side), '+', 2, '×', L(topBottom)], Qty.inches(total)),
        step(key + '.strips', name + ' strips', [L(total), '/', L(usable)], Qty.num(total / usable), Qty.count(strips, 'strips')),
        step(key + '.fabric', name + ' fabric length', [strips, '×', L(cw)], Qty.inches(fabric))
      ].concat(purchaseSteps(p, st.buy, key));
      s.forEach(function (x) { x.labelNumber = n; });
      steps = steps.concat(s);
      width += 2 * b;
      length += 2 * b;
      totalFabric += fabric;
      out.push({ number: n, finishedWidth: b, cutWidth: cw, sideLength: side, topBottomLength: topBottom,
        totalLength: total, strips: strips, fabricInches: fabric, purchase: p, quiltWidth: width, quiltLength: length });
    });
    return { borders: out, finishedWidth: width, finishedLength: length, totalFabricInches: totalFabric,
      combinedPurchase: purchase(totalFabric, st), steps: steps, warnings: settingsWarnings(st) };
  }

  // ---------------------------------------------------------------------------
  // F2 Layout and sashing, F3 fit (LayoutCalc.swift, FitCalc.swift)
  // ---------------------------------------------------------------------------

  var LAYOUT_MAX = 1000;
  function layoutSize(n, block, sashing, outer, bordersTotal) {
    return n * block + (n - 1) * sashing + (outer ? 2 * sashing : 0) + 2 * bordersTotal;
  }
  function layoutJoins(length, weff) { return Math.max(0, ceilCount(length / weff) - 1); }
  function bordersTotalOf(list) {
    var t = 0;
    list.forEach(function (b, i) { t += positive(b, 'borders[' + i + ']'); });
    return t;
  }
  function borderTokens(list, sign) {
    sign = sign || '+';
    if (!list.length) return [];
    if (list.length === 1) return [sign, 2, '×', L(list[0])];
    var t = [sign, 2, '×', '('];
    list.forEach(function (b, i) { if (i > 0) t.push('+'); t.push(L(b)); });
    t.push(')');
    return t;
  }
  function sizeTokens(n, block, sashing, outer, list) {
    var t = [n, '×', L(block)];
    if (sashing > 0) {
      t = t.concat(['+', '(', n, '−', 1, ')', '×', L(sashing)]);
      if (outer) t = t.concat(['+', 2, '×', L(sashing)]);
    }
    return t.concat(borderTokens(list));
  }

  function layout(input, st) {
    st = st || settings();
    validateSettings(st);
    var bW = positive(input.blockWidth, 'blockWidth');
    var bH = positive(input.blockHeight, 'blockHeight');
    var cols = count(input.columns, 'columns', 1, LAYOUT_MAX);
    var rows = count(input.rows, 'rows', 1, LAYOUT_MAX);
    var S = nonNegative(input.sashing || 0, 'sashing');
    var list = input.borders || [];
    var bt = bordersTotalOf(list);
    var hasSashing = S > 0;
    var outer = hasSashing && !!input.outerSashing;
    var seam = st.seam;
    var seams = 2 * seam;
    var weff = effectiveWidth(st);
    var centerW = layoutSize(cols, bW, S, outer, 0);
    var centerL = layoutSize(rows, bH, S, outer, 0);
    var quiltW = centerW + 2 * bt;
    var quiltL = centerL + 2 * bt;
    var topW = quiltW + seams;
    var topL = quiltL + seams;
    var blockCount = cols * rows;

    var steps = [
      step('layout.blocks', 'Blocks', [cols, '×', rows], Qty.count(blockCount, 'blocks')),
      step('layout.centerWidth', 'Center width', sizeTokens(cols, bW, S, outer, []), Qty.inches(centerW)),
      step('layout.centerLength', 'Center length', sizeTokens(rows, bH, S, outer, []), Qty.inches(centerL))
    ];
    if (list.length) {
      steps.push(step('layout.quiltWidth', 'Quilt width', [L(centerW)].concat(borderTokens(list)), Qty.inches(quiltW)));
      steps.push(step('layout.quiltLength', 'Quilt length', [L(centerL)].concat(borderTokens(list)), Qty.inches(quiltL)));
    }
    steps.push(step('layout.topCutWidth', 'Top before binding, width', [L(quiltW), '+', 2, '×', L(seam)],
      Qty.inches(topW), Qty.inches(topW, 'up')));
    steps.push(step('layout.topCutLength', 'Top before binding, length', [L(quiltL), '+', 2, '×', L(seam)],
      Qty.inches(topL), Qty.inches(topL, 'up')));

    var style = 'none';
    var vertical = null, horizontal = null, stones = null;
    if (hasSashing) {
      style = input.cornerstones ? 'cornerstones' : 'continuous';
      var cut = S + seams;
      var acrossGaps = outer ? cols + 1 : cols - 1;
      var downGaps = outer ? rows + 1 : rows - 1;
      var sign = outer ? '+' : '−';
      steps.push(step('layout.sashingCutWidth', 'Sashing cut width', [L(S), '+', 2, '×', L(seam)],
        Qty.inches(cut), Qty.inches(cut, 'up')));
      var vLen = bH + seams;
      var vCount = rows * acrossGaps;
      if (vCount > 0) {
        vertical = { count: vCount, width: cut, length: vLen, joins: layoutJoins(vLen, weff) };
        steps.push(step('layout.verticalStrips', 'Vertical strips', [rows, '×', '(', cols, sign, 1, ')'],
          Qty.count(vCount, 'strips')));
        steps.push(step('layout.verticalStripLength', 'Vertical strip length', [L(bH), '+', 2, '×', L(seam)],
          Qty.inches(vLen), Qty.inches(vLen, 'up')));
      }
      if (input.cornerstones) {
        var hLen = bW + seams;
        var hCount = cols * downGaps;
        if (hCount > 0) {
          horizontal = { count: hCount, width: cut, length: hLen, joins: layoutJoins(hLen, weff) };
          steps.push(step('layout.horizontalStrips', 'Horizontal strips', [cols, '×', '(', rows, sign, 1, ')'],
            Qty.count(hCount, 'strips')));
          steps.push(step('layout.horizontalStripLength', 'Horizontal strip length', [L(bW), '+', 2, '×', L(seam)],
            Qty.inches(hLen), Qty.inches(hLen, 'up')));
        }
        var stoneCount = acrossGaps * downGaps;
        if (stoneCount > 0) {
          stones = { count: stoneCount, width: cut, length: cut, joins: 0 };
          steps.push(step('layout.cornerstones', 'Cornerstones', ['(', cols, sign, 1, ')', '×', '(', rows, sign, 1, ')'],
            Qty.count(stoneCount, 'cornerstones')));
        }
      } else if (downGaps > 0) {
        var longLength = centerW + seams;
        var joins = layoutJoins(longLength, weff);
        horizontal = { count: downGaps, width: cut, length: longLength, joins: joins };
        steps.push(step('layout.longStrips', 'Long strips', [rows, sign, 1], Qty.count(downGaps, 'strips')));
        steps.push(step('layout.longStripLength', 'Long strip length', [L(centerW), '+', 2, '×', L(seam)],
          Qty.inches(longLength), Qty.inches(longLength, 'up')));
        steps.push(step('layout.longStripPieces', 'Fabric strips per long strip', [L(longLength), '/', L(weff)],
          Qty.num(longLength / weff), Qty.count(joins + 1, 'strips'), joins === 0 ? 'One strip is long enough.' : null));
        steps.push(step('layout.longStripJoins', 'Joins per long strip', [joins + 1, '−', 1], Qty.count(joins, 'seams')));
      }
    }
    return { centerWidth: centerW, centerLength: centerL, quiltWidth: quiltW, quiltLength: quiltL,
      topCutWidth: topW, topCutLength: topL, blockCount: blockCount, blockCutWidth: bW + seams, blockCutHeight: bH + seams,
      bordersTotal: bt, sashingStyle: style, verticalStrips: vertical, horizontalStrips: horizontal, cornerstones: stones,
      steps: steps, warnings: settingsWarnings(st) };
  }

  function sashing(input, st) {
    positive(input.sashing, 'sashing');
    return layout(input, st);
  }

  function fit(input, st) {
    st = st || settings();
    validateSettings(st);
    var tW = positive(input.targetWidth, 'targetWidth');
    var tL = positive(input.targetLength, 'targetLength');
    var bW = positive(input.blockWidth, 'blockWidth');
    var bH = positive(input.blockHeight, 'blockHeight');
    var S = nonNegative(input.sashing || 0, 'sashing');
    var list = input.borders || [];
    var bt = bordersTotalOf(list);
    var outer = S > 0 && !!input.outerSashing;
    var steps = [];
    var warnings = settingsWarnings(st);

    function axis(target, block, name, noun, tooSmallCode) {
      var available = target - 2 * bt - (outer ? 2 * S : 0);
      var exact = (available + S) / (block + S);
      if (!(exact <= LAYOUT_MAX)) throw constraint('fit.tooManyBlocks', 'The target needs more than ' + LAYOUT_MAX + ' ' + name + '.');
      var nDown = Math.max(1, floorCount(exact));
      var nUp = Math.max(1, ceilCount(exact));
      function option(n) { return { count: n, size: layoutSize(n, block, S, outer, bt) }; }
      var down = option(nDown);
      var up = option(nUp);
      var preferred = Math.abs(target - down.size) < Math.abs(up.size - target) - EPS ? down : up;
      var at = [L(target)].concat(borderTokens(list, '−'));
      if (outer) at = at.concat(['−', 2, '×', L(S)]);
      steps.push(step('fit.' + name + 'Available', 'Room for blocks, ' + name, at, Qty.inches(available)));
      var et = S > 0 ? ['(', L(available), '+', L(S), ')', '/', '(', L(block), '+', L(S), ')'] : [L(available), '/', L(block)];
      steps.push(step('fit.' + name + 'Exact', 'Blocks that fit, ' + name, et, Qty.num(exact),
        down.count === up.count ? Qty.count(down.count, noun) : null,
        down.count === up.count ? null : 'Between ' + down.count + ' and ' + up.count + '.'));
      function counted(n) { return n + ' ' + (n === 1 ? NOUN[noun].s : NOUN[noun].p); }
      steps.push(step('fit.' + name + 'Down', counted(down.count), sizeTokens(down.count, block, S, outer, list),
        Qty.inches(down.size), null, null, down.count));
      if (up.count !== down.count) {
        steps.push(step('fit.' + name + 'Up', counted(up.count), sizeTokens(up.count, block, S, outer, list),
          Qty.inches(up.size), null, null, up.count));
      }
      if (available < block - EPS) warnings.push({ code: tooSmallCode });
      var isExact = down.count === up.count;
      return { target: target, available: available, exact: exact, down: down, up: up, preferred: preferred,
        isExact: isExact, options: isExact ? [down] : [down, up] };
    }
    var columns = axis(tW, bW, 'columns', 'columns', 'fit.widthTooSmall');
    var rows = axis(tL, bH, 'rows', 'rows', 'fit.lengthTooSmall');
    return { columns: columns, rows: rows, bordersTotal: bt, steps: steps, warnings: warnings };
  }

  // ---------------------------------------------------------------------------
  // F9 Pieces from fabric (PiecesCalc.swift)
  // ---------------------------------------------------------------------------

  function pieces(input, st) {
    st = st || settings();
    validateSettings(st);
    var a = positive(input.pieceWidth, 'pieceWidth');
    var b = positive(input.pieceLength, 'pieceLength');
    var quantity = count(input.quantity, 'quantity');
    var usable = effectiveWidth(st);
    function option(n, stripWidth, along, field) {
      var perStrip = fitCount(along, usable, field);
      if (perStrip < 1) return null;
      var strips = ceilCount(quantity / perStrip);
      var fabric = strips * stripWidth;
      return { number: n, stripWidth: stripWidth, pieceAlongStrip: along, piecesPerStrip: perStrip, strips: strips,
        fabricInches: fabric, leftoverPieces: strips * perStrip - quantity, purchase: purchase(fabric, st) };
    }
    var first = option(1, b, a, 'pieceWidth');
    var second = Math.abs(a - b) < EPS ? null : option(2, a, b, 'pieceLength');
    var chosen;
    if (first && second) chosen = second.fabricInches < first.fabricInches - EPS ? second : first;
    else if (first) chosen = first;
    else if (second) chosen = second;
    else throw constraint('pieces.largerThanFabric', 'The piece is larger than the usable width of the fabric.');

    var steps = effectiveWidthSteps(st, 'pieces');
    [first, second].forEach(function (c) {
      if (!c) return;
      var key = 'pieces.option' + c.number;
      var name = 'Option ' + c.number;
      [
        step(key + '.stripWidth', name + ': strip width', [], Qty.inches(c.stripWidth, 'up')),
        step(key + '.perStrip', name + ': pieces per strip', [L(usable), '/', L(c.pieceAlongStrip)],
          Qty.num(usable / c.pieceAlongStrip), Qty.count(c.piecesPerStrip, 'pieces')),
        step(key + '.strips', name + ': strips', [quantity, '/', c.piecesPerStrip],
          Qty.num(quantity / c.piecesPerStrip), Qty.count(c.strips, 'strips')),
        step(key + '.fabric', name + ': fabric length', [c.strips, '×', L(c.stripWidth)], Qty.inches(c.fabricInches))
      ].forEach(function (s) { s.labelNumber = c.number; steps.push(s); });
    });
    steps = steps.concat(purchaseSteps(chosen.purchase, st.buy, 'pieces'));
    return { option1: first, option2: second, chosen: chosen, purchase: chosen.purchase, steps: steps,
      warnings: settingsWarnings(st) };
  }

  // ---------------------------------------------------------------------------
  // F10 Precuts (PrecutsCalc.swift)
  // ---------------------------------------------------------------------------

  var PRECUTS = [
    { id: 'fatQuarter18x21', name: 'Fat quarter', width: 18, length: 21, one: 'fat quarter', many: 'fat quarters' },
    { id: 'fatQuarter18x22', name: 'Fat quarter, wide', width: 18, length: 22, one: 'fat quarter', many: 'fat quarters' },
    { id: 'fatEighth9x21', name: 'Fat eighth', width: 9, length: 21, one: 'fat eighth', many: 'fat eighths' },
    { id: 'fatQuarter50x56cm', name: 'Fat quarter, metric', width: 50 / 2.54, length: 56 / 2.54, one: 'fat quarter', many: 'fat quarters' },
    { id: 'square5', name: '5-inch squares', width: 5, length: 5, one: '5-inch square', many: '5-inch squares' },
    { id: 'square10', name: '10-inch squares', width: 10, length: 10, one: '10-inch square', many: '10-inch squares' },
    { id: 'strip2_5x40', name: '2.5-inch strips', width: 2.5, length: 40, one: '2.5-inch strip', many: '2.5-inch strips' }
  ];

  function precuts(input, st) {
    st = st || settings();
    validateSettings(st);
    var pw = positive(input.precutWidth, 'precutWidth');
    var ph = positive(input.precutLength, 'precutLength');
    var a = positive(input.pieceWidth, 'pieceWidth');
    var b = positive(input.pieceLength, 'pieceLength');
    var quantity = input.quantity == null ? null : count(input.quantity, 'quantity');
    var sA = fitCount(a, pw, 'pieceWidth');
    var sD = fitCount(b, ph, 'pieceLength');
    var tA = fitCount(b, pw, 'pieceLength');
    var tD = fitCount(a, ph, 'pieceWidth');
    var straight = sA * sD;
    var turned = tA * tD;
    var isTurned = turned > straight;
    var fits = Math.max(straight, turned);
    var steps = [
      step('precuts.across', 'Across', [L(pw), '/', L(a)], Qty.num(pw / a), Qty.count(sA)),
      step('precuts.down', 'Down', [L(ph), '/', L(b)], Qty.num(ph / b), Qty.count(sD)),
      step('precuts.straight', 'Pieces', [sA, '×', sD], Qty.count(straight, 'pieces'))
    ];
    if (Math.abs(a - b) >= EPS) {
      steps.push(step('precuts.turnedAcross', 'Across, piece turned', [L(pw), '/', L(b)], Qty.num(pw / b), Qty.count(tA)));
      steps.push(step('precuts.turnedDown', 'Down, piece turned', [L(ph), '/', L(a)], Qty.num(ph / a), Qty.count(tD)));
      steps.push(step('precuts.turned', 'Pieces, piece turned', [tA, '×', tD], Qty.count(turned, 'pieces')));
    }
    var warnings = settingsWarnings(st);
    var needed = null;
    if (fits === 0) {
      warnings.push({ code: 'precuts.doesNotFit' });
    } else if (quantity != null) {
      needed = ceilCount(quantity / fits);
      steps.push(step('precuts.needed', 'Pre-cuts needed', [quantity, '/', fits], Qty.num(quantity / fits),
        Qty.count(needed, 'precuts')));
    }
    return { straightAcross: sA, straightDown: sD, turnedAcross: tA, turnedDown: tD, straightCount: straight,
      turnedCount: turned, piecesPerPrecut: fits, isTurned: isTurned, precutsNeeded: needed,
      sparePieces: needed == null ? null : needed * fits - quantity, steps: steps, warnings: warnings };
  }
  precuts.presets = PRECUTS;

  // ---------------------------------------------------------------------------
  // F11–F13 Half-square triangles (HSTCalc.swift)
  // ---------------------------------------------------------------------------

  var HST_PER_PAIR = { twoAtATime: 2, fourAtATime: 4, eightAtATime: 8 };

  function hst(input, st) {
    st = st || settings();
    validateSettings(st);
    var f = positive(input.finishedSize, 'finishedSize');
    var n = count(input.count == null ? 1 : input.count, 'count');
    var method = input.method || 'twoAtATime';
    var over = !!input.oversized;
    if (method === 'fourAtATime' && f > 200 + EPS) throw new CalcError('outOfRange', 'finishedSize', null, null, 0, 200);
    var s = st.seam;
    var published = usesQuarterSeam(st);
    var per = HST_PER_PAIR[method];
    var pairs = ceilCount(n / per);
    var unitsMade = pairs * per;
    var trim = cutSize(st, f);
    var standard, oversized, rawStd = null, rawOver = null, minimum, term = null;
    var steps = [];
    var add;
    if (method === 'twoAtATime') {
      add = published ? 0.875 : k1(st);
      minimum = f + k1(st);
      standard = f + add;
      oversized = standard + 0.125;
      var shownAdd = over ? add + 0.125 : add;
      steps.push(step('hst.cut', 'Cut size', [L(f), '+', L(shownAdd)], Qty.inches(f + shownAdd), Qty.inches(f + shownAdd, 'up')));
    } else if (method === 'fourAtATime') {
      minimum = ROOT2 * f + k2(st);
      var rs = published ? 1.414 * f + 1.25 : minimum;
      standard = published ? ceilTo(rs, 0.125) : rs;
      var rawTerm = (f + 2 * s) / 0.64 + 0.25;
      var roundedTerm = published ? ceilTo(rawTerm, 0.25) : rawTerm;
      term = roundedTerm;
      oversized = Math.max(standard, roundedTerm);
      rawStd = rs;
      rawOver = Math.max(rs, rawTerm);
      var expression = published ? [1.414, '×', L(f), '+', L(1.25)] : ['√', 2, '×', L(f), '+', L(k2(st))];
      steps.push(step(over ? 'hst.standardCut' : 'hst.cut', over ? 'Standard cut size' : 'Cut size', expression,
        Qty.inches(rs), Qty.inches(rs, 'up')));
      if (over) {
        steps.push(step('hst.oversizedTerm', 'Oversized formula',
          ['(', L(f), '+', L(2 * s), ')', '/', 0.64, '+', L(0.25)], Qty.inches(rawTerm), Qty.grid(roundedTerm, rawTerm, 'up')));
        steps.push(step('hst.cut', 'Cut size', [], Qty.grid(oversized, Math.max(rs, rawTerm), 'up'), null,
          'The larger of the two, so the square is never below the standard size.'));
      }
    } else {
      add = published ? 0.875 : k1(st);
      minimum = 2 * (f + k1(st));
      standard = 2 * (f + add);
      oversized = standard + 0.25;
      var ex = [2, '×', '(', L(f), '+', L(add), ')'];
      if (over) ex = ex.concat(['+', L(0.25)]);
      var value = over ? oversized : standard;
      steps.push(step('hst.cut', 'Cut size', ex, Qty.inches(value), Qty.inches(value, 'up')));
    }
    steps.push(step('hst.pairs', 'Pairs of squares', [n, '/', per], Qty.num(n / per), Qty.count(pairs, 'pairs')));
    steps.push(step('hst.units', 'Units made', [pairs, '×', per], Qty.count(unitsMade, 'units')));
    steps.push(step('hst.trim', 'Trim size', [L(f), '+', 2, '×', L(s)], Qty.inches(trim), Qty.inches(trim, 'up')));
    return {
      cutSize: over ? oversized : standard, standardCutSize: standard, oversizedCutSize: oversized,
      cutSizeRaw: over ? (rawOver != null ? rawOver : oversized) : (rawStd != null ? rawStd : standard),
      standardCutRaw: rawStd != null ? rawStd : standard, oversizedCutRaw: rawOver != null ? rawOver : oversized,
      exactMinimum: minimum, oversizedTerm: term, pairs: pairs, unitsMade: unitsMade, trimSize: trim,
      steps: steps, warnings: settingsWarnings(st)
    };
  }

  // ---------------------------------------------------------------------------
  // F14 Quarter-square triangles (QSTCalc.swift)
  // ---------------------------------------------------------------------------

  function qst(input, st) {
    st = st || settings();
    validateSettings(st);
    var f = positive(input.finishedSize, 'finishedSize');
    var n = count(input.count == null ? 1 : input.count, 'count');
    var over = !!input.oversized;
    var add = usesQuarterSeam(st) ? 1.25 : k2(st);
    var standard = f + add;
    var oversized = standard + 0.25;
    var pairs = ceilCount(n / 2);
    var unitsMade = pairs * 2;
    var trim = cutSize(st, f);
    var shownAdd = over ? add + 0.25 : add;
    var cut = over ? oversized : standard;
    var steps = [
      step('qst.cut', 'Cut size', [L(f), '+', L(shownAdd)], Qty.inches(cut), Qty.inches(cut, 'up')),
      step('qst.pairs', 'Pairs of squares', [n, '/', 2], Qty.num(n / 2), Qty.count(pairs, 'pairs'), 'Two-fabric units only.'),
      step('qst.units', 'Units made', [pairs, '×', 2], Qty.count(unitsMade, 'units')),
      step('qst.trim', 'Trim size', [L(f), '+', 2, '×', L(st.seam)], Qty.inches(trim), Qty.inches(trim, 'up'))
    ];
    return { cutSize: cut, standardCutSize: standard, oversizedCutSize: oversized, exactMinimum: f + k2(st),
      pairs: pairs, unitsMade: unitsMade, trimSize: trim, steps: steps, warnings: settingsWarnings(st) };
  }

  // ---------------------------------------------------------------------------
  // F15 Flying geese (FlyingGeeseCalc.swift)
  // ---------------------------------------------------------------------------

  function flyingGeese(input, st) {
    st = st || settings();
    validateSettings(st);
    var w = positive(input.finishedWidth, 'finishedWidth');
    var h = positive(input.finishedHeight, 'finishedHeight');
    var n = count(input.count == null ? 1 : input.count, 'count');
    if (!(Math.abs(w - 2 * h) < 1e-6)) {
      throw constraint('flyingGeese.widthMustBeTwiceHeight', 'The finished width must be twice the finished height.');
    }
    var s = st.seam;
    var tw = cutSize(st, w);
    var th = cutSize(st, h);
    var steps;
    if ((input.method || 'oneAtATime') === 'oneAtATime') {
      var squares = 2 * n;
      steps = [
        step('flyingGeese.rectangleWidth', 'Rectangle width', [L(w), '+', 2, '×', L(s)], Qty.inches(tw), Qty.inches(tw, 'up')),
        step('flyingGeese.rectangleHeight', 'Rectangle height', [L(h), '+', 2, '×', L(s)], Qty.inches(th), Qty.inches(th, 'up')),
        step('flyingGeese.rectangles', 'Rectangles', [], Qty.count(n, 'rectangles')),
        step('flyingGeese.squareSize', 'Square size', [L(h), '+', 2, '×', L(s)], Qty.inches(th), Qty.inches(th, 'up')),
        step('flyingGeese.squares', 'Squares', [n, '×', 2], Qty.count(squares, 'squares'))
      ];
      return { gooseCutWidth: tw, gooseCutHeight: th, goosePieces: n, skySquareSize: th, skySquares: squares,
        unitsMade: n, trimWidth: tw, trimHeight: th, steps: steps, warnings: settingsWarnings(st) };
    }
    var published = usesQuarterSeam(st);
    var over = !!input.oversized;
    var largeAdd = (published ? 1.25 : k2(st)) + (over ? 0.25 : 0);
    var smallAdd = (published ? 0.875 : k1(st)) + (over ? 0.125 : 0);
    var large = w + largeAdd;
    var small = h + smallAdd;
    var sets = ceilCount(n / 4);
    var smallSquares = 4 * sets;
    steps = [
      step('flyingGeese.largeSquareSize', 'Large square', [L(w), '+', L(largeAdd)], Qty.inches(large), Qty.inches(large, 'up')),
      step('flyingGeese.smallSquareSize', 'Small square', [L(h), '+', L(smallAdd)], Qty.inches(small), Qty.inches(small, 'up')),
      step('flyingGeese.largeSquares', 'Large squares', [n, '/', 4], Qty.num(n / 4), Qty.count(sets, 'squares')),
      step('flyingGeese.smallSquares', 'Small squares', [sets, '×', 4], Qty.count(smallSquares, 'squares')),
      step('flyingGeese.units', 'Units made', [sets, '×', 4], Qty.count(4 * sets, 'geese'))
    ];
    return { gooseCutWidth: large, gooseCutHeight: large, goosePieces: sets, skySquareSize: small,
      skySquares: smallSquares, unitsMade: 4 * sets, trimWidth: tw, trimHeight: th, steps: steps,
      warnings: settingsWarnings(st) };
  }

  // ---------------------------------------------------------------------------
  // F16 On-point setting (OnPointCalc.swift)
  // ---------------------------------------------------------------------------

  function onPoint(input, st) {
    st = st || settings();
    validateSettings(st);
    var block = positive(input.blockSize, 'blockSize');
    var across = count(input.blocksAcross == null ? 1 : input.blocksAcross, 'blocksAcross');
    var down = count(input.blocksDown == null ? 1 : input.blocksDown, 'blocksDown');
    var sash = nonNegative(input.sashing || 0, 'sashing');
    var unit = block + sash;
    if (!(block <= 200 + EPS)) throw new CalcError('outOfRange', 'blockSize', null, null, 0, 200);
    if (!(unit <= 200 + EPS)) throw new CalcError('outOfRange', 'sashing', null, null, 0, 200 - block);
    var published = usesQuarterSeam(st);
    var extra = input.floating ? 0.5 : 0;
    var diagonal = unit * ROOT2;
    var cw = across * diagonal;
    var cl = down * diagonal;
    var primary = across * down;
    var secondary = (across - 1) * (down - 1);
    var sideTriangles = 2 * (across - 1) + 2 * (down - 1);
    var sideSquares = ceilCount(sideTriangles / 4);
    var rawSide = published ? 1.414 * unit + 1.25 : ROOT2 * unit + k2(st);
    var rawCorner = published ? unit / 1.414 + 0.875 : unit / ROOT2 + k1(st);
    var side = (published ? ceilTo(rawSide, 0.125) : rawSide) + extra;
    var corner = (published ? ceilTo(rawCorner, 0.125) : rawCorner) + extra;

    var unitTokens = sash > 0 ? ['(', L(block), '+', L(sash), ')'] : [L(block)];
    var steps = [
      step('onPoint.diagonal', 'Block diagonal', unitTokens.concat(['×', '√', 2]), Qty.inches(diagonal), Qty.inches(diagonal, 'nearest')),
      step('onPoint.centerWidth', 'Width', [across, '×', L(diagonal)], Qty.inches(cw), Qty.inches(cw, 'nearest')),
      step('onPoint.centerLength', 'Length', [down, '×', L(diagonal)], Qty.inches(cl), Qty.inches(cl, 'nearest')),
      step('onPoint.blocks', 'Blocks', [across, '×', down, '+', across - 1, '×', down - 1], Qty.count(primary + secondary, 'blocks')),
      step('onPoint.sideTriangles', 'Side triangles', [2, '×', across - 1, '+', 2, '×', down - 1], Qty.count(sideTriangles, 'triangles')),
      step('onPoint.sideSquares', 'Squares for side triangles', [sideTriangles, '/', 4], Qty.num(sideTriangles / 4), Qty.count(sideSquares, 'squares'))
    ];
    var sideTokens = published ? [1.414, '×', L(unit), '+', L(1.25)] : ['√', 2, '×', L(unit), '+', L(k2(st))];
    var cornerTokens = published ? [L(unit), '/', 1.414, '+', L(0.875)] : [L(unit), '/', '√', 2, '+', L(k1(st))];
    if (input.floating) {
      sideTokens = sideTokens.concat(['+', L(extra)]);
      cornerTokens = cornerTokens.concat(['+', L(extra)]);
    }
    steps.push(step('onPoint.sideSquareSize', 'Side square, cut twice diagonally', sideTokens,
      Qty.inches(rawSide + extra), Qty.inches(rawSide + extra, 'up')));
    steps.push(step('onPoint.cornerSquareSize', 'Corner square, cut once diagonally', cornerTokens,
      Qty.inches(rawCorner + extra), Qty.inches(rawCorner + extra, 'up'), 'Cut 2 squares for the 4 corners.'));
    return { diagonal: diagonal, centerWidth: cw, centerLength: cl, primaryBlocks: primary, secondaryBlocks: secondary,
      blocks: primary + secondary, sideTriangles: sideTriangles, sideSquares: sideSquares, sideSquareSize: side,
      sideSquareRaw: rawSide + extra, cornerTriangles: 4, cornerSquares: 2, cornerSquareSize: corner,
      cornerSquareRaw: rawCorner + extra, steps: steps, warnings: settingsWarnings(st) };
  }

  // ---------------------------------------------------------------------------
  // Measurement parser (MeasurementParser.swift), en-US locale
  // ---------------------------------------------------------------------------

  var UNIT_IN = { inches: 1, centimeters: 1 / 2.54, yards: 36, meters: 100 / 2.54 };
  var VULGAR = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8',
    '⅞': '7/8', '⅓': '1/3', '⅔': '2/3' };
  var SUFFIXES = [
    ['″', 'inches'], ['"', 'inches'], ['”', 'inches'], ['“', 'inches'], ["''", 'inches'], ['′′', 'inches'],
    ['in', 'inches'], ['in.', 'inches'], ['inch', 'inches'], ['inches', 'inches'],
    ['pulg', 'inches'], ['pulg.', 'inches'], ['pulgada', 'inches'], ['pulgadas', 'inches'],
    ['cm', 'centimeters'], ['cm.', 'centimeters'], ['cms', 'centimeters'], ['centimeter', 'centimeters'],
    ['centimeters', 'centimeters'], ['centimetre', 'centimeters'], ['centimetres', 'centimeters'],
    ['centímetro', 'centimeters'], ['centímetros', 'centimeters'],
    ['yd', 'yards'], ['yd.', 'yards'], ['yds', 'yards'], ['yard', 'yards'], ['yards', 'yards'], ['yarda', 'yards'], ['yardas', 'yards'],
    ['m', 'meters'], ['m.', 'meters'], ['meter', 'meters'], ['meters', 'meters'], ['metre', 'meters'], ['metres', 'meters'],
    ['metro', 'meters'], ['metros', 'meters']
  ].sort(function (x, y) { return y[0].length - x[0].length; });

  function ParseError(kind) { this.kind = kind; }

  function normalize(text) {
    var out = '';
    var s = String(text).replace(/[！-～]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
    }).replace(/　/g, ' ').toLowerCase();
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (/\s/.test(c) || c === ' ' || c === ' ' || c === ' ') out += ' ';
      else if (VULGAR[c]) out += ' ' + VULGAR[c];
      else if (c === '⁄' || c === '∕' || c === '／') out += '/';
      else if ('‐‑‒–−'.indexOf(c) >= 0) out += '-';
      else out += c;
    }
    return out.trim();
  }
  function ungrouped(text, sep) {
    var groups = text.split(sep);
    if (groups.length < 2) return null;
    var first = groups[0];
    if (first.length < 1 || first.length > 3 || first.charAt(0) === '0') return null;
    for (var i = 1; i < groups.length; i++) if (groups[i].length !== 3) return null;
    for (var j = 0; j < groups.length; j++) if (!/^[0-9]*$/.test(groups[j])) return null;
    return groups.join('');
  }
  function dbl(whole, fraction) {
    if (whole === '' && fraction === '') return null;
    return Number((whole === '' ? '0' : whole) + '.' + (fraction === '' ? '0' : fraction));
  }
  function plainDecimal(text) {
    if (!/^[0-9.,]+$/.test(text) || !/[0-9]/.test(text)) return null;
    var dots = (text.match(/\./g) || []).length;
    var commas = (text.match(/,/g) || []).length;
    if (dots === 0 && commas === 0) return Number(text);
    if (dots > 0 && commas > 0) {
      var dec = text.lastIndexOf('.') > text.lastIndexOf(',') ? '.' : ',';
      var grp = dec === '.' ? ',' : '.';
      if (text.split(dec).length - 1 !== 1) return null;
      var parts = text.split(dec);
      var whole = ungrouped(parts[0], grp);
      if (whole === null) return null;
      return dbl(whole, parts[1]);
    }
    var sep = dots > 0 ? '.' : ',';
    if (Math.max(dots, commas) > 1) {
      var u = ungrouped(text, sep);
      return u === null ? null : Number(u);
    }
    var p = text.split(sep);
    return dbl(p[0], p[1]);
  }
  function parseNumber(body) {
    var negative = false;
    if (body.charAt(0) === '-') { negative = true; body = body.slice(1); } else if (body.charAt(0) === '+') body = body.slice(1);
    var unsigned = body.trim();
    if (!unsigned) throw new ParseError('invalidFormat');
    var magnitude;
    var decimalComma = null;
    if (unsigned.indexOf('/') >= 0) {
      var m = /^(?:([0-9]+)(?:\s*-\s*|\s+))?([0-9]+)\s*\/\s*([0-9]+)$/.exec(unsigned);
      if (!m) throw new ParseError('invalidFormat');
      var den = Number(m[3]);
      if (den === 0) throw new ParseError('divisionByZero');
      magnitude = (m[1] ? Number(m[1]) : 0) + Number(m[2]) / den;
    } else {
      // A lone comma in en-US groups thousands: 1,250 is 1250 (1.25 the other reading).
      if (/^[0-9,]+$/.test(unsigned) && (unsigned.match(/,/g) || []).length === 1) {
        var g = ungrouped(unsigned, ',');
        if (g !== null) {
          var parts = unsigned.split(',');
          magnitude = Number(g);
          decimalComma = dbl(parts[0], parts[1]);
        }
      }
      if (magnitude === undefined) {
        magnitude = plainDecimal(unsigned);
        if (magnitude === null || isNaN(magnitude)) throw new ParseError('invalidFormat');
      }
    }
    if (!isFinite(magnitude)) throw new ParseError('notFinite');
    if (negative || !(magnitude > 0)) throw new ParseError('notPositive');
    return { value: magnitude, decimalComma: decimalComma };
  }
  /** {value, unit, inches}; throws ParseError. */
  function parseMeasurement(text, defaultUnit) {
    var body = normalize(text);
    if (!body) throw new ParseError('empty');
    var unit = defaultUnit || 'inches';
    var explicit = false;
    for (var i = 0; i < SUFFIXES.length; i++) {
      var sfx = SUFFIXES[i][0];
      if (body.length >= sfx.length && body.slice(-sfx.length) === sfx) {
        body = body.slice(0, -sfx.length).trim();
        unit = SUFFIXES[i][1];
        explicit = true;
        if (!body) throw new ParseError('invalidFormat');
        break;
      }
    }
    var n = parseNumber(body);
    var value = n.value;
    // preferringDecimalComma(aboveInches: 1000)
    if (n.decimalComma != null && value * UNIT_IN[unit] > 1000) value = n.decimalComma;
    return { value: value, unit: unit, explicit: explicit, inches: value * UNIT_IN[unit] };
  }

  /** The text a field shows for a value in inches (MeasurementEntry.editingText). */
  function editingText(inches, unit, cmRounding) {
    if (unit === 'cm') return trimmedDecimal(roundedCentimetersFromInches(inches, cmRounding || 'nearest'), 1);
    var sixteenths = inches * 16;
    if (Math.abs(sixteenths - roundHalfAway(sixteenths)) < 1e-6) return inchFraction(inches, 16, 'nearest').text;
    return trimmedDecimal(inches, 4);
  }

  // ---------------------------------------------------------------------------
  // Presentations: what the result card shows (the app's <Name>CalculatorModel.Presentation)
  // ---------------------------------------------------------------------------

  function mathLines(steps, unit) {
    return steps.map(function (s) { return { key: s.key, label: s.label, text: stepText(s, unit) }; });
  }
  var GENERIC_WARNINGS = {
    'settings.highShrinkage': 'Shrinkage above 10% is unusual. Check the value.',
    'backing.manyPanels': 'More than 4 panels – consider a wide back.',
    'precuts.doesNotFit': 'The piece is larger than the precut. Check the sizes.',
    'batting.noPackageFits': 'No packaged size is large enough. Use a roll or join two pieces.',
    'batting.rollTooNarrow': 'The roll is too narrow for this quilt. Join two widths.',
    'fit.widthTooSmall': 'The target width leaves no room for one whole block.',
    'fit.lengthTooSmall': 'The target length leaves no room for one whole block.',
    'binding.extraBelowTen': 'Very little extra for joins and corners. 10 in (25 cm) or more is safer.'
  };
  function warningText(w) { return GENERIC_WARNINGS[w.code] || 'Check this result before you cut.'; }
  function seamText(st, unit) {
    return unit === 'cm' ? trimmedDecimal(st.seam * 2.54, 3) + ' cm' : inchFraction(st.seam, 16, 'nearest').text + INCH;
  }
  function plural(n, one, many) { return n === 1 ? one : many; }

  var present = {};

  present.binding = function (input, r, st) {
    var u = st.cut;
    return {
      title: 'Binding for a ' + size(input.width, input.length, u) + ' quilt',
      headline: 'Buy ' + purchaseText(r.purchase, st.buy),
      details: ['Cut ' + r.strips + ' strips ' + measure(r.stripWidth, u, 'cut') + ' × width of fabric'],
      facts: [['Around the quilt', measure(r.perimeter, u, 'finished')], ['Binding to make', measure(r.totalLength, u, 'cut')]],
      warnings: r.warnings.map(function (w) {
        return w.code === 'binding.tight' ? 'Tight – consider ' + (r.strips + 1) + ' strips.' : warningText(w);
      }),
      footnote: 'Usable fabric width: ' + measure(st.wof, u, 'finished'),
      math: mathLines(r.steps, u)
    };
  };

  present.backing = function (input, r, st, wideNominal) {
    var u = st.cut;
    function m(x, role) { return measure(x, u, role); }
    function panelLine(layout) {
      var len = m(layout.panelLength, 'cut');
      return layout.panels === 1 ? 'Cut 1 piece ' + len + ' long – no seams' : 'Cut ' + layout.panels + ' panels ' + len + ' long × width of fabric';
    }
    function seamLine(o) { return o === 'vertical' ? 'Sew with vertical seams' : 'Sew with horizontal seams'; }
    var regular = r.chosen;
    var regularAmount = purchaseText(regular.purchase, st.buy);
    var wideName = wideNominal != null ? m(wideNominal, 'finished') + ' wide back' : null;
    var details = [];
    var facts = [['Backing size', size(r.backingWidth, r.backingLength, u, 'cut')]];
    var headline;
    if (r.wideBack && wideName) {
      var wide = r.wideBack;
      headline = 'Buy ' + purchaseText(wide.chosen.purchase, st.buy) + ' of ' + wideName;
      if (wide.pieced) {
        details.push(panelLine(wide.chosen));
        details.push(seamLine(wide.chosen.orientation));
      } else {
        details.push('Cut 1 piece ' + m(wide.chosen.fabricInches, 'cut') + ' long – no seams');
        if (wide.isRotated) details.push('Turned a quarter turn');
      }
      facts.push(['Regular-width fabric instead', regularAmount]);
    } else {
      headline = 'Buy ' + regularAmount;
      details.push(panelLine(regular));
      if (regular.panels > 1) details.push(seamLine(regular.orientation));
    }
    var options = [r.vertical, r.horizontal].map(function (l) {
      return { name: l.orientation === 'vertical' ? 'Vertical seams' : 'Horizontal seams', panels: l.panels,
        length: m(l.panelLength, 'cut'), amount: purchaseText(l.purchase, st.buy), best: l === regular };
    });
    if (r.wideBack && wideName) {
      var c = r.wideBack.chosen;
      options.push({ name: wideName, panels: c.panels, length: m(c.panelLength, 'cut'), amount: purchaseText(c.purchase, st.buy), best: false });
    }
    return {
      title: 'Backing for a ' + size(input.width, input.length, u) + ' quilt',
      headline: headline, details: details, facts: facts, options: options,
      warnings: r.warnings.map(warningText),
      footnote: 'Usable fabric width: ' + m(st.wof, 'finished'),
      math: mathLines(r.steps, u)
    };
  };

  present.batting = function (input, r, st) {
    var u = st.cut;
    function m(x, role) { return measure(x, u, role || 'finished'); }
    var facts = [['Batting size', size(r.neededWidth, r.neededLength, u, 'cut')]];
    var details = [];
    var headline;
    var pk = r.package;
    var pkSize = pk ? size(pk.width, pk.length, u) : null;
    if (r.roll && r.roll.fits) {
      headline = 'Buy ' + purchaseText(r.roll.purchase, st.buy) + ' from a ' + m(r.roll.width) + ' roll';
      details.push('Cut ' + m(r.roll.lengthInches, 'cut') + ' off the roll');
      details.push(r.roll.isTurned ? 'Quilt length runs across the roll' : 'Quilt width runs across the roll');
      if (pk) facts.push(['Or a package', pk.name + ', ' + pkSize]);
    } else if (pk) {
      headline = 'Buy ' + pk.name + ' batting';
      details.push('Package size ' + pkSize);
      details.push('Trim to ' + size(r.neededWidth, r.neededLength, u, 'cut'));
    } else {
      headline = 'No package is big enough';
      details.push('You need ' + size(r.neededWidth, r.neededLength, u, 'cut'));
    }
    return {
      title: 'Batting for a ' + size(input.width, input.length, u) + ' quilt',
      headline: headline, details: details, facts: facts,
      warnings: r.warnings.map(warningText),
      footnote: 'Batting is not adjusted for fabric shrinkage.',
      math: mathLines(r.steps, u)
    };
  };

  present.bedSize = function (input, r, st) {
    var u = st.cut;
    function m(x) { return measure(x, u, 'finished'); }
    var details = [];
    if (Math.abs(r.footDrop - r.drop) < 1e-9) details.push('Hangs ' + m(r.drop) + ' over each side and the foot');
    else details.push('Hangs ' + m(r.drop) + ' over each side and ' + m(r.footDrop) + ' over the foot');
    if (r.pillowTuck > 0) details.push('Includes ' + m(r.pillowTuck) + ' to tuck under the pillows');
    return {
      title: 'Quilt for a ' + size(input.mattressWidth, input.mattressLength, u) + ' mattress',
      headline: 'Quilt ' + size(r.width, r.length, u),
      details: details,
      facts: [['Mattress top', size(input.mattressWidth, input.mattressLength, u)]],
      warnings: r.warnings.map(warningText),
      footnote: 'This is the finished quilt size. Use it in the binding, backing and batting calculators.',
      math: mathLines(r.steps, u)
    };
  };

  present.borders = function (input, r, st, sameFabric) {
    var u = st.cut;
    function m(x, role) { return measure(x, u, role || 'cut'); }
    var combined = sameFabric || r.borders.length === 1;
    var headline = combined
      ? 'Buy ' + purchaseText(r.combinedPurchase, st.buy)
      : 'Buy ' + r.borders.map(function (b) { return purchaseText(b.purchase, st.buy); }).join(' + ');
    var details = [];
    var facts = [];
    r.borders.forEach(function (b) {
      var n = b.number;
      details.push(combined
        ? 'Border ' + n + ': cut ' + b.strips + ' strips ' + m(b.cutWidth) + ' × width of fabric'
        : 'Border ' + n + ': buy ' + purchaseText(b.purchase, st.buy) + ', cut ' + b.strips + ' strips ' + m(b.cutWidth) + ' × width of fabric');
      facts.push(['Border ' + n + ' sides', '2 × ' + m(b.sideLength)]);
      facts.push(['Border ' + n + ' top and bottom', '2 × ' + m(b.topBottomLength)]);
    });
    facts.push(['Finished quilt', size(r.finishedWidth, r.finishedLength, u)]);
    var steps = r.steps;
    if (combined && r.borders.length > 1) {
      steps = steps.concat(purchaseSteps(r.combinedPurchase, st.buy, 'borders.combined', 'All borders from one fabric'));
    }
    return {
      title: 'Borders for a ' + size(input.width, input.length, u) + ' quilt center',
      headline: headline, details: details, facts: facts,
      warnings: r.warnings.map(warningText),
      footnote: 'Usable fabric width: ' + m(st.wof, 'finished') + '. Strip joins are not deducted.',
      math: mathLines(steps, u)
    };
  };

  function sashingLines(r, u) {
    function m(x) { return measure(x, u, 'cut'); }
    function joined(p) { return p.joins > 0 ? ', each from ' + (p.joins + 1) + ' strips joined end to end' : ''; }
    var lines = [];
    if (r.sashingStyle === 'cornerstones') {
      if (r.verticalStrips) {
        var v = r.verticalStrips;
        lines.push('Cut ' + v.count + ' sashing strips ' + m(v.width) + ' × ' + m(v.length) + ' to go between blocks' + joined(v));
      }
      if (r.horizontalStrips) {
        var h = r.horizontalStrips;
        lines.push('Cut ' + h.count + ' sashing strips ' + m(h.width) + ' × ' + m(h.length) + ' to go between rows' + joined(h));
      }
      if (r.cornerstones) {
        var c = r.cornerstones;
        lines.push('Cut ' + c.count + ' cornerstones ' + m(c.width) + ' × ' + m(c.length));
      }
    } else if (r.sashingStyle === 'continuous') {
      if (r.verticalStrips) {
        var vs = r.verticalStrips;
        lines.push('Cut ' + vs.count + ' short sashing strips ' + m(vs.width) + ' × ' + m(vs.length) + joined(vs));
      }
      if (r.horizontalStrips) {
        var hs = r.horizontalStrips;
        lines.push('Cut ' + hs.count + ' long sashing strips ' + m(hs.width) + ' × ' + m(hs.length) + joined(hs));
      }
    }
    return lines;
  }
  function blockLine(r, u) {
    return r.blockCount + ' blocks, ' + measure(r.blockCutWidth, u, 'cut') + ' × ' + measure(r.blockCutHeight, u, 'cut') + ' unfinished';
  }

  present.layout = function (r, cols, rows, fitResult, st) {
    var u = st.cut;
    function m(x) { return measure(x, u, 'finished'); }
    var details = [];
    var title;
    if (fitResult) {
      title = 'Blocks to fit a ' + size(fitResult.columns.target, fitResult.rows.target, u) + ' quilt';
      details.push(cols + ' blocks across × ' + rows + ' down');
      [[fitResult.columns, cols, true], [fitResult.rows, rows, false]].forEach(function (x) {
        var axis = x[0], chosen = x[1], isCols = x[2];
        var dir = isCols ? 'Across' : 'Down';
        if (axis.isExact) {
          details.push(dir + ': ' + axis.down.count + ' blocks make ' + m(axis.down.size) + ', the exact ' + (isCols ? 'width' : 'length'));
        } else {
          var picked = axis.down.count === chosen ? axis.down : axis.up;
          var other = axis.down.count === chosen ? axis.up : axis.down;
          details.push(dir + ': ' + picked.count + ' blocks make ' + m(picked.size) + '; ' + other.count + ' would make ' + m(other.size));
        }
      });
    } else {
      title = 'Quilt from ' + cols + ' × ' + rows + ' blocks';
    }
    details.push(blockLine(r, u));
    details = details.concat(sashingLines(r, u));
    var facts = [];
    if (r.bordersTotal > 0) facts.push(['Center without borders', size(r.centerWidth, r.centerLength, u)]);
    facts.push(['Top before binding', size(r.topCutWidth, r.topCutLength, u, 'cut')]);
    var steps = (fitResult ? fitResult.steps : []).concat(r.steps);
    var warnings = (fitResult ? fitResult.warnings : r.warnings).map(warningText);
    return {
      title: title, headline: 'Quilt ' + size(r.quiltWidth, r.quiltLength, u), details: details, facts: facts,
      warnings: warnings, footnote: 'Seam allowance: ' + seamText(st, u), math: mathLines(steps, u)
    };
  };

  present.sashing = function (input, r, st) {
    var u = st.cut;
    var stripWidth = (r.verticalStrips || r.horizontalStrips || { width: cutSize(st, input.sashing) }).width;
    var lines = sashingLines(r, u);
    var note = 'This calculator does not work out how much sashing fabric to buy.';
    var details = lines.length ? lines.concat([note])
      : ['No sashing is needed: there is only one block and no outer sashing.', note];
    return {
      title: 'Sashing for ' + input.columns + ' × ' + input.rows + ' blocks',
      headline: 'Cut sashing ' + measure(stripWidth, u, 'cut') + ' wide',
      details: details,
      facts: [['Quilt center with sashing', size(r.centerWidth, r.centerLength, u)]],
      warnings: r.warnings.map(warningText),
      footnote: 'Usable fabric width: ' + measure(st.wof, u, 'finished'),
      math: mathLines(r.steps, u)
    };
  };

  present.pieces = function (input, r, st) {
    var u = st.cut;
    function m(x) { return measure(x, u, 'cut'); }
    var c = r.chosen;
    var pieceSize = size(input.pieceWidth, input.pieceLength, u, 'cut');
    var subcut = size(c.stripWidth, c.pieceAlongStrip, u, 'cut');
    var facts = [['Fabric length', m(c.fabricInches)], ['Spare pieces', String(c.leftoverPieces)]];
    var other = [r.option1, r.option2].filter(function (o) { return o && o !== c; })[0];
    if (other) facts.push(['Strips ' + m(other.stripWidth) + ' wide instead', purchaseText(other.purchase, st.buy)]);
    return {
      title: input.quantity === 1 ? '1 piece ' + pieceSize : input.quantity + ' pieces ' + pieceSize,
      headline: 'Buy ' + purchaseText(c.purchase, st.buy),
      details: [
        c.strips === 1 ? 'Cut 1 strip ' + m(c.stripWidth) + ' × width of fabric' : 'Cut ' + c.strips + ' strips ' + m(c.stripWidth) + ' × width of fabric',
        c.piecesPerStrip === 1 ? 'Subcut 1 piece ' + subcut + ' from each strip' : 'Subcut each strip into ' + c.piecesPerStrip + ' pieces ' + subcut
      ],
      facts: facts,
      warnings: r.warnings.map(warningText),
      footnote: 'Usable fabric width: ' + measure(st.wof, u, 'finished'),
      math: mathLines(r.steps, u)
    };
  };

  function matchingPreset(pw, ph) {
    for (var i = 0; i < PRECUTS.length; i++) {
      if (Math.abs(PRECUTS[i].width - pw) < 1e-6 && Math.abs(PRECUTS[i].length - ph) < 1e-6) return PRECUTS[i];
    }
    return null;
  }
  present.precuts = function (input, r, st) {
    var u = st.cut;
    var preset = matchingPreset(input.precutWidth, input.precutLength);
    var across = r.isTurned ? r.turnedAcross : r.straightAcross;
    var down = r.isTurned ? r.turnedDown : r.straightDown;
    var pa = r.isTurned ? input.pieceLength : input.pieceWidth;
    var pd = r.isTurned ? input.pieceWidth : input.pieceLength;
    var precutSize = size(input.precutWidth, input.precutLength, u);
    var pieceSize = size(input.pieceWidth, input.pieceLength, u, 'cut');
    var laidOut = size(pa, pd, u, 'cut');
    var each = preset ? 'each ' + preset.one : 'each precut';
    var per = r.piecesPerPrecut;
    var perLine = per === 1 ? '1 piece from ' + each : per + ' pieces from ' + each;
    var layoutLine = 'Cut ' + across + ' across × ' + down + ' down, each ' + laidOut;
    var details = [];
    var facts = [['Precut size', precutSize]];
    var headline;
    if (per === 0) {
      headline = "The piece doesn't fit";
      details.push('A piece ' + pieceSize + ' is larger than the precut.');
    } else if (r.precutsNeeded != null) {
      var n = r.precutsNeeded;
      var countText = preset ? n + ' ' + plural(n, preset.one, preset.many) : n + ' ' + plural(n, 'precut', 'precuts');
      headline = 'Buy ' + countText;
      details = [perLine, layoutLine];
      facts.push(['Spare pieces', String(r.sparePieces)]);
    } else {
      headline = perLine;
      details = [layoutLine];
    }
    if (per > 0 && r.isTurned) details.push('Pieces turned a quarter turn fit more');
    return {
      title: 'Pieces ' + pieceSize + ' from precuts ' + precutSize,
      headline: headline, details: details, facts: facts,
      warnings: r.warnings.map(warningText),
      footnote: preset ? 'Precut: ' + preset.name + ', ' + precutSize : '',
      math: mathLines(r.steps, u)
    };
  };

  function triangleCut(rounded, raw, u) { return measure(u === 'in' ? rounded : raw, u, 'cut'); }
  var HST_METHOD_NAMES = { twoAtATime: '2 at a time', fourAtATime: '4 at a time', eightAtATime: '8 at a time' };

  present.hst = function (input, r, st) {
    var u = st.cut;
    var sizeText = measure(input.finishedSize, u, 'finished');
    return {
      title: 'Half-square triangles: ' + input.count + ' units, ' + sizeText + ' finished, ' + HST_METHOD_NAMES[input.method],
      headline: 'Cut squares ' + triangleCut(r.cutSize, r.cutSizeRaw, u),
      details: [
        r.pairs === 1 ? 'Cut 1 square from each of 2 fabrics' : 'Cut ' + r.pairs + ' squares from each of 2 fabrics',
        'Makes ' + r.unitsMade + ' units',
        'Trim each unit to ' + measure(r.trimSize, u, 'cut')
      ],
      facts: [['Standard square', triangleCut(r.standardCutSize, r.standardCutRaw, u)],
        ['Oversized square', triangleCut(r.oversizedCutSize, r.oversizedCutRaw, u)], ['Finished unit', sizeText]],
      warnings: r.warnings.map(warningText),
      footnote: 'Seam allowance: ' + seamText(st, u),
      math: mathLines(r.steps, u)
    };
  };

  present.qst = function (input, r, st) {
    var u = st.cut;
    var sizeText = measure(input.finishedSize, u, 'finished');
    return {
      title: 'Quarter-square triangles: ' + input.count + ' units, ' + sizeText + ' finished',
      headline: 'Cut squares ' + measure(r.cutSize, u, 'cut'),
      details: [
        r.pairs === 1 ? 'Cut 1 square from each of 2 fabrics' : 'Cut ' + r.pairs + ' squares from each of 2 fabrics',
        'Makes ' + r.unitsMade + ' units',
        'Trim each unit to ' + measure(r.trimSize, u, 'cut')
      ],
      facts: [['Standard square', measure(r.standardCutSize, u, 'cut')], ['Oversized square', measure(r.oversizedCutSize, u, 'cut')],
        ['Finished unit', sizeText]],
      warnings: r.warnings.map(warningText),
      footnote: 'Seam allowance: ' + seamText(st, u),
      math: mathLines(r.steps, u)
    };
  };

  present.flyingGeese = function (input, r, st) {
    var u = st.cut;
    var finished = size(input.finishedWidth, input.finishedHeight, u);
    var trim = size(r.trimWidth, r.trimHeight, u, 'cut');
    var sky = measure(r.skySquareSize, u, 'cut');
    var n = r.goosePieces;
    var headline, details;
    var makes = r.unitsMade === 1 ? 'Makes 1 goose' : 'Makes ' + r.unitsMade + ' geese';
    if ((input.method || 'oneAtATime') === 'oneAtATime') {
      var rect = size(r.gooseCutWidth, r.gooseCutHeight, u, 'cut');
      headline = n === 1 ? 'Cut 1 rectangle ' + rect : 'Cut ' + n + ' rectangles ' + rect;
      details = ['Cut ' + r.skySquares + ' squares ' + sky + ' for the sky', makes,
        'Each unit measures ' + trim + ' before it is sewn in'];
    } else {
      var large = measure(r.gooseCutWidth, u, 'cut');
      headline = n === 1 ? 'Cut 1 large square ' + large : 'Cut ' + n + ' large squares ' + large;
      details = ['Cut ' + r.skySquares + ' small squares ' + sky + ' for the sky', makes, 'Trim each unit to ' + trim];
    }
    return {
      title: 'Flying geese: ' + input.count + ' units, ' + finished + ' finished, ' +
        ((input.method || 'oneAtATime') === 'oneAtATime' ? 'One at a time' : 'No-waste, 4 at a time'),
      headline: headline, details: details, facts: [['Finished unit', finished]],
      warnings: r.warnings.map(warningText),
      footnote: 'Seam allowance: ' + seamText(st, u),
      math: mathLines(r.steps, u)
    };
  };

  present.onPoint = function (input, r, st) {
    var u = st.cut;
    var side = triangleCut(r.sideSquareSize, r.sideSquareRaw, u);
    var corner = triangleCut(r.cornerSquareSize, r.cornerSquareRaw, u);
    var details = [r.blocks === 1 ? 'Make 1 block' : 'Make ' + r.blocks + ' blocks'];
    if (r.sideSquares > 0) {
      details.push(r.sideSquares === 1
        ? 'Side triangles: cut 1 square ' + side + ', then cut it twice on the diagonal'
        : 'Side triangles: cut ' + r.sideSquares + ' squares ' + side + ', then cut each twice on the diagonal');
    }
    details.push('Corner triangles: cut ' + r.cornerSquares + ' squares ' + corner + ', then cut each once on the diagonal');
    return {
      title: 'On-point setting: ' + input.blocksAcross + ' × ' + input.blocksDown + ' blocks of ' + measure(input.blockSize, u, 'finished'),
      headline: 'Quilt center ' + size(r.centerWidth, r.centerLength, u),
      details: details,
      facts: [['Block diagonal', measure(r.diagonal, u, 'finished')], ['Side triangles', String(r.sideTriangles)],
        ['Corner triangles', String(r.cornerTriangles)]],
      warnings: r.warnings.map(warningText),
      footnote: 'Seam allowance: ' + seamText(st, u),
      math: mathLines(r.steps, u)
    };
  };

  // ---------------------------------------------------------------------------
  // Converter (ConverterCalculatorModel.swift): no engine calculator, only
  // the parser, UnitConversion and FractionFormatter.
  // ---------------------------------------------------------------------------

  var CONVERTER_MODES = {
    length: { first: { unit: 'inches', style: 'auto' }, second: { unit: 'centimeters', style: 'decimal' } },
    fabric: { first: { unit: 'yards', style: 'auto' }, second: { unit: 'meters', style: 'decimal' } },
    fraction: { first: { unit: 'inches', style: 'decimal' }, second: { unit: 'inches', style: 'fraction' } }
  };
  var UNIT_SYMBOL = { inches: 'in', centimeters: 'cm', yards: 'yd', meters: 'm' };
  function valueIn(inches, unit) { return inches / UNIT_IN[unit]; }
  function gridPrecision(unit) { return unit === 'inches' ? 16 : unit === 'yards' ? 8 : null; }
  function converterNumber(value, unit, style) {
    if (style === 'decimal') return trimmedDecimal(value, 5);
    if (style === 'fraction') return inchFraction(value, 8, 'nearest').text;
    var p = gridPrecision(unit);
    if (p) {
      var steps = value * p;
      if (Math.abs(steps - roundHalfAway(steps)) < 1e-6) return inchFraction(value, p, 'nearest').text;
    }
    return trimmedDecimal(value, 5);
  }
  function written(number, unit) {
    if (unit === 'inches') return number + INCH;
    if (unit === 'centimeters') return number + ' cm';
    if (unit === 'yards') return number + ' yd';
    return number + ' m';
  }
  function metersPerUnit(unit) { return { inches: 0.0254, centimeters: 0.01, yards: 0.9144, meters: 1 }[unit]; }
  function factorText(source, target) {
    var ratio = metersPerUnit(source) / metersPerUnit(target);
    function exact(x) {
      var t = trimmedDecimal(x, 6);
      return Math.abs(Number(t) - x) < 1e-9 * Math.max(1, x) ? t : null;
    }
    var mul = exact(ratio);
    var div = exact(1 / ratio);
    if (mul && div) return ratio >= 1 ? '× ' + mul : '/ ' + div;
    if (mul) return '× ' + mul;
    if (div) return '/ ' + div;
    return '× ' + trimmedDecimal(ratio, 6);
  }
  function nearestWritten(value, unit, style) {
    var rv, num;
    if (unit === 'inches' && style === 'decimal') {
      rv = nearestTo(value, 0.00001);
      num = trimmedDecimal(value, 5);
    } else if (unit === 'inches' || unit === 'yards') {
      var f = inchFraction(value, 8, 'nearest');
      rv = f.value; num = f.text;
    } else if (unit === 'centimeters') {
      rv = roundedCentimeters(value, 'nearest'); num = decimal(rv, 1);
    } else {
      rv = nearestTo(value, 0.01); num = decimal(rv, 2);
    }
    return { value: rv, number: num, text: written(num, unit) };
  }

  /** mode: length|fabric|fraction; side: first|second; text as typed. */
  function convert(mode, side, text, st) {
    st = st || settings();
    var pair = CONVERTER_MODES[mode];
    var src = pair[side];
    var tgt = pair[side === 'first' ? 'second' : 'first'];
    var parsed = parseMeasurement(text, src.unit);
    var value = valueIn(parsed.inches, tgt.unit);
    var otherText = converterNumber(value, tgt.unit, tgt.style);
    var sourceNumber = converterNumber(parsed.value, parsed.unit, src.style === 'decimal' ? 'decimal' : 'auto');
    var sourceText = written(sourceNumber, parsed.unit);
    var rawNumber = converterNumber(value, tgt.unit, 'decimal');
    var rawText = written(rawNumber, tgt.unit);
    var rounded = nearestWritten(value, tgt.unit, tgt.style);
    var isExact = Math.abs(rounded.value - value) < 1e-9;
    var headline = sourceText.replace(/ /g, NBSP) + ' ' + (isExact ? '=' : '≈') + ' ' + rounded.text.replace(/ /g, NBSP);
    var showsRaw = !isExact && rawText !== rounded.text;
    var facts = [];
    function add(label, number, unit) { facts.push([label, written(number, unit).replace(/ /g, NBSP)]); }
    if (tgt.unit === 'inches' && tgt.style === 'decimal') {
      add('In centimeters', decimal(roundedCentimetersFromInches(parsed.inches, 'nearest'), 1), 'centimeters');
    } else if (tgt.unit === 'inches') {
      add('Rounded up, for cutting', inchFraction(value, 8, 'up').text, 'inches');
      add('Rounded down, to fit', inchFraction(value, 8, 'down').text, 'inches');
    } else if (tgt.unit === 'centimeters') {
      add('Rounded up, for cutting', decimal(roundedCentimeters(value, 'up'), 1), 'centimeters');
      add('Rounded down, to fit', decimal(roundedCentimeters(value, 'down'), 1), 'centimeters');
    } else if (tgt.unit === 'yards') {
      add('Rounded up, to buy', inchFraction(ceilTo(value, yardStepYards(st)), 8, 'nearest').text, 'yards');
    } else {
      var mv = ceilTo(value, meterStepMeters(st));
      add('Rounded up, to buy', metersText(mv, st.meterStep).replace(/ m$/, ''), 'meters');
    }
    var lines = [];
    if (parsed.unit !== tgt.unit) {
      lines.push({ key: 'converter.convert', label: 'Convert',
        text: sourceNumber + ' ' + factorText(parsed.unit, tgt.unit) + ' = ' + rawNumber + ' ' + UNIT_SYMBOL[tgt.unit] });
    } else if (sourceNumber !== rawNumber) {
      lines.push({ key: 'converter.decimal', label: 'As a decimal', text: sourceNumber + ' = ' + rawNumber + ' ' + UNIT_SYMBOL[tgt.unit] });
    }
    if (tgt.unit === 'inches' && tgt.style === 'decimal') {
      // nothing more
    } else if (tgt.unit === 'inches' || tgt.unit === 'yards') {
      var eighths = value * 8;
      var c = Math.floor(eighths + 0.5 + EPS);
      lines.push({ key: 'converter.eighths', label: 'Nearest eighth',
        text: rawNumber + ' × 8 = ' + trimmedDecimal(eighths, 4) + ' → ' + c + '/8 = ' + rounded.text });
    } else if (tgt.unit === 'centimeters') {
      lines.push({ key: 'converter.millimeter', label: 'Nearest millimeter', text: rawText + ' → ' + rounded.text });
    } else {
      lines.push({ key: 'converter.centimeter', label: 'Nearest centimeter', text: rawText + ' → ' + rounded.text });
    }
    var titles = { length: 'Inches and centimeters', fabric: 'Yards and meters', fraction: 'Decimal inches and fractions' };
    var footnotes = { length: '1 inch is exactly 2.54 cm.', fabric: '1 yard is exactly 0.9144 m (36 inches).',
      fraction: 'Fractions are rounded to the nearest 1/8 inch.' };
    return {
      otherSide: side === 'first' ? 'second' : 'first', otherText: otherText,
      presentation: {
        title: titles[mode], headline: headline,
        details: showsRaw ? ['Before rounding: ' + rawText.replace(/ /g, NBSP)] : [],
        facts: facts, warnings: [], footnote: footnotes[mode], math: lines
      }
    };
  }

  var Q = {
    EPS: EPS, NBSP: NBSP, INCH: INCH, CalcError: CalcError, ParseError: ParseError,
    ceilTo: ceilTo, floorTo: floorTo, nearestTo: nearestTo, ceilCount: ceilCount, floorCount: floorCount,
    decimal: decimal, trimmedDecimal: trimmedDecimal, inchFraction: inchFraction, measure: measure, size: size,
    roundedCentimeters: roundedCentimeters, yardsText: yardsText, metersText: metersText,
    settings: settings, purchase: purchase, purchaseText: purchaseText, stepText: stepText,
    binding: binding, backing: backing, batting: batting, bedSize: bedSize, borders: borders,
    layout: layout, sashing: sashing, fit: fit, pieces: pieces, precuts: precuts,
    hst: hst, qst: qst, flyingGeese: flyingGeese, onPoint: onPoint,
    parseMeasurement: parseMeasurement, editingText: editingText, convert: convert,
    converterModes: CONVERTER_MODES, present: present, warningText: warningText, METRIC_SEAM: METRIC_SEAM
  };

  if (typeof module === 'object' && module.exports) module.exports = Q;
  else global.QuiltMath = Q;

  // ---------------------------------------------------------------------------
  // Browser UI
  // ---------------------------------------------------------------------------

  if (typeof document === 'undefined') return;

  var PARSE_MESSAGES = {
    invalidFormat: 'Enter a number like 60, 5 3/8 or 13.5.',
    divisionByZero: "A fraction can't have zero on the bottom.",
    notPositive: 'Enter a number greater than zero.',
    notFinite: 'That number is too large.'
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function store(key, value) {
    try {
      if (value === undefined) return JSON.parse(localStorage.getItem(key) || 'null');
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { return null; }
    return null;
  }

  function isZeroText(text) { return /^0+(?:[.,]0*)?\s*[^\d\s.,\/-]*\.?$/.test(text.trim()); }

  function Calculator(form) {
    this.form = form;
    this.name = form.getAttribute('data-calc');
    this.key = 'quilto.calc.' + this.name;
    this.result = document.getElementById('result');
    this.values = {};
    this.extra = {};
    this.unit = 'in';
    this.init();
  }

  Calculator.prototype.init = function () {
    var self = this;
    var saved = store(this.key) || {};
    this.extra = saved.extra || {};
    this.unit = saved.unit === 'cm' ? 'cm' : 'in';
    var unitRadio = $('input[name="unit"][value="' + this.unit + '"]', this.form);
    if (unitRadio) unitRadio.checked = true;
    $all('input[name][type="radio"]:not([name="unit"]), input[type="checkbox"][name], select[name]', this.form).forEach(function (el) {
      var v = saved.choices && saved.choices[el.name];
      if (v === undefined) return;
      if (el.type === 'radio') el.checked = el.value === v;
      else if (el.type === 'checkbox') el.checked = !!v;
      else el.value = v;
    });
    $all('input[data-len]', this.form).forEach(function (el) {
      var has = saved.len && Object.prototype.hasOwnProperty.call(saved.len, el.name);
      var inches = has ? saved.len[el.name] : (el.hasAttribute('data-default') ? Number(el.getAttribute('data-default')) : null);
      self.values[el.name] = inches;
      el.value = inches == null ? '' : editingText(inches, self.unit, el.hasAttribute('data-cmup') ? 'up' : 'nearest');
    });
    $all('input[data-count], input[data-text]', this.form).forEach(function (el) {
      var v = saved.text && saved.text[el.name];
      if (v !== undefined) el.value = v;
      else if (el.hasAttribute('data-default')) el.value = el.getAttribute('data-default');
    });

    this.form.addEventListener('input', function (e) { self.onInput(e.target); });
    this.form.addEventListener('change', function (e) { self.onInput(e.target); });
    this.form.addEventListener('submit', function (e) { e.preventDefault(); });
    $all('[data-preset]', this.form).forEach(function (btn) {
      btn.addEventListener('click', function () { self.applyPreset(JSON.parse(btn.getAttribute('data-preset'))); });
    });
    var reset = $('[data-reset]', this.form);
    if (reset) reset.addEventListener('click', function () {
      try { localStorage.removeItem(self.key); } catch (e) { /* private mode */ }
      window.location.reload();
    });
    if (this.result) {
      this.result.addEventListener('click', function (e) {
        var t = e.target.closest ? e.target.closest('[data-pick],[data-copy]') : null;
        if (!t) return;
        if (t.hasAttribute('data-copy')) { self.copy(t); return; }
        var pick = t.getAttribute('data-pick').split(':');
        self.extra[pick[0]] = Number(pick[1]);
        self.update();
      });
    }
    this.renderUnits();
    this.update();
  };

  Calculator.prototype.onInput = function (el) {
    if (!el || !el.name) return;
    if (el.name === 'unit') {
      this.unit = el.value === 'cm' ? 'cm' : 'in';
      var self = this;
      $all('input[data-len]', this.form).forEach(function (f) {
        var v = self.values[f.name];
        if (v != null && !f.getAttribute('aria-invalid')) {
          f.value = editingText(v, self.unit, f.hasAttribute('data-cmup') ? 'up' : 'nearest');
        }
      });
      this.renderUnits();
    } else if (el.hasAttribute('data-len')) {
      this.readLength(el);
    } else if (el.name === 'mode' || el.name === 'borderCount' || el.name === 'sashingStyle') {
      this.extra = {};
    }
    this.update();
  };

  Calculator.prototype.readLength = function (el) {
    var text = el.value;
    var err = document.getElementById(el.id + '-err');
    var message = '';
    if (!text.trim()) {
      this.values[el.name] = null;
    } else {
      try {
        this.values[el.name] = parseMeasurement(text, this.unit === 'cm' ? 'centimeters' : 'inches').inches;
      } catch (e) {
        if (el.hasAttribute('data-zero') && e.kind === 'notPositive' && isZeroText(text)) {
          this.values[el.name] = 0;
        } else {
          this.values[el.name] = undefined; // invalid
          message = PARSE_MESSAGES[e.kind] || PARSE_MESSAGES.invalidFormat;
        }
      }
    }
    if (message) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    if (err) err.textContent = message;
  };

  Calculator.prototype.applyPreset = function (preset) {
    var self = this;
    Object.keys(preset).forEach(function (name) {
      // Not form.elements[name]: a field called "length" would return the element count.
      var el = $('[name="' + name + '"]', self.form);
      if (!el) return;
      if (el.hasAttribute && el.hasAttribute('data-len')) {
        self.values[name] = preset[name];
        el.value = editingText(preset[name], self.unit, el.hasAttribute('data-cmup') ? 'up' : 'nearest');
        el.removeAttribute('aria-invalid');
        var err = document.getElementById(el.id + '-err');
        if (err) err.textContent = '';
      } else if (el.type === 'radio') {
        $all('input[name="' + name + '"]', self.form).forEach(function (r) { r.checked = r.value === String(preset[name]); });
      } else {
        el.value = preset[name];
      }
    });
    this.update();
  };

  Calculator.prototype.renderUnits = function () {
    var u = this.unit;
    $all('[data-um]', this.form).forEach(function (s) { s.textContent = u === 'cm' ? 'cm' : 'in'; });
    $all('[data-m]', this.form).forEach(function (s) {
      var parts = s.getAttribute('data-m').split(',').map(Number);
      var role = s.getAttribute('data-role') || 'finished';
      if (parts.length === 2) {
        s.textContent = u === 'cm' ? size(parts[0], parts[1], 'cm', role) : parts.map(function (x) {
          return inchFraction(x, 8, 'nearest').text;
        }).join(' × ') + INCH;
      } else {
        s.textContent = measure(parts[0], u, role);
      }
    });
  };

  // Form state helpers for adapters.
  Calculator.prototype.choice = function (name) {
    var el = $('input[name="' + name + '"]:checked', this.form);
    if (el) return el.value;
    var sel = $('select[name="' + name + '"]', this.form);
    return sel ? sel.value : null;
  };
  Calculator.prototype.checked = function (name) {
    var el = $('input[type="checkbox"][name="' + name + '"]', this.form);
    return !!(el && el.checked);
  };
  Calculator.prototype.countValue = function (name) {
    var el = $('[name="' + name + '"]', this.form);
    if (!el) return null;
    var text = el.value.trim();
    var err = document.getElementById(el.id + '-err');
    var message = '';
    var value = null;
    if (text) {
      if (/^[0-9]+$/.test(text) && Number(text) >= 1) value = Number(text);
      else { value = undefined; message = 'Enter a whole number, 1 or more.'; }
    }
    if (err) err.textContent = message;
    if (message) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    return value;
  };

  Calculator.prototype.visible = function () {
    var self = this;
    $all('[data-show-if]', this.form).forEach(function (el) {
      var rule = el.getAttribute('data-show-if').split('=');
      var name = rule[0];
      var allowed = rule[1].split('|');
      var current;
      var box = $('input[type="checkbox"][name="' + name + '"]', self.form);
      if (box) current = box.checked ? 'on' : 'off';
      else current = self.choice(name);
      if (name.charAt(0) === '>') { // numeric: >borderCount=2 means borderCount >= 2
        current = Number(self.choice(name.slice(1))) >= Number(allowed[0]) ? allowed[0] : '';
      }
      el.hidden = allowed.indexOf(current) < 0;
    });
  };

  Calculator.prototype.settings = function () {
    var wof = Number(this.choice('wof')) || 40;
    return settings({ cut: this.unit, buy: this.unit === 'cm' ? 'm' : 'yd', wof: wof });
  };

  Calculator.prototype.save = function () {
    var self = this;
    var data = { unit: this.unit, len: {}, text: {}, choices: {}, extra: this.extra };
    $all('input[data-len]', this.form).forEach(function (el) {
      var v = self.values[el.name];
      if (v !== undefined) data.len[el.name] = v;
    });
    $all('input[data-count], input[data-text]', this.form).forEach(function (el) { data.text[el.name] = el.value; });
    $all('input[name][type="radio"]:not([name="unit"]):checked, select[name]', this.form).forEach(function (el) {
      data.choices[el.name] = el.value;
    });
    $all('input[type="checkbox"][name]', this.form).forEach(function (el) { data.choices[el.name] = el.checked; });
    store(this.key, data);
  };

  Calculator.prototype.update = function () {
    this.visible();
    var adapter = ADAPTERS[this.name];
    var out;
    try {
      out = adapter(this);
    } catch (e) {
      if (e instanceof CalcError) out = { error: errorMessage(e, this) };
      else throw e;
    }
    this.render(out || { hint: '' });
    this.save();
  };

  function errorMessage(e, calc) {
    var u = calc.unit;
    if (e.code === 'flyingGeese.widthMustBeTwiceHeight') {
      var w = calc.values.finishedWidth;
      var half = w / 2;
      var text = u === 'cm' ? trimmedDecimal(half * 2.54, 2) + ' cm' : inchFraction(half, 16, 'nearest').text + INCH;
      return 'The finished width must be twice the height. For a width of ' + measure(w, u, 'finished') + ', use a height of ' + text + '.';
    }
    var known = {
      'binding.stripWiderThanFabric': 'The strip is wider than the usable fabric width.',
      'backing.fabricTooNarrow': 'The fabric is too narrow to piece a backing.',
      'borders.widerThanFabric': 'A border is wider than your fabric. Enter a narrower border or a wider usable fabric width.',
      'fit.tooManyBlocks': 'That size needs more than 1000 blocks across or down. Enter a bigger block or a smaller quilt.',
      'pieces.largerThanFabric': 'The piece is larger than the usable width of your fabric. Enter a smaller piece.'
    };
    if (e.code && known[e.code]) return known[e.code];
    if (e.kind === 'outOfRange' && /finishedSize|blockSize|sashing/.test(e.field || '')) {
      return 'This method works for sizes up to ' + measure(e.max, u, 'finished') + '. Enter a smaller size.';
    }
    return 'Check the numbers above and try again.';
  }

  Calculator.prototype.render = function (out) {
    if (!this.result) return;
    if (out.hint !== undefined || out.error !== undefined) {
      this.result.innerHTML = '<div class="r-empty' + (out.error ? ' r-error' : '') + '" role="status"><p>' +
        esc(out.error || out.hint) + '</p></div>';
      this.lastText = '';
      return;
    }
    var p = out.presentation;
    var h = [];
    h.push('<div class="r-card">');
    h.push('<p class="r-title">' + esc(p.title) + '</p>');
    h.push('<p class="r-headline" role="status">' + esc(p.headline) + '</p>');
    if (p.details && p.details.length) {
      h.push('<ul class="r-details">' + p.details.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul>');
    }
    if (out.picks) h.push(out.picks);
    if (p.facts && p.facts.length) {
      h.push('<dl class="r-facts">' + p.facts.map(function (f) {
        return '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>';
      }).join('') + '</dl>');
    }
    if (p.options && p.options.length) {
      h.push('<table class="r-options"><caption>Ways to piece it</caption><thead><tr><th scope="col">Layout</th><th scope="col">Panels</th><th scope="col">Each</th><th scope="col">Buy</th></tr></thead><tbody>' +
        p.options.map(function (o) {
          return '<tr' + (o.best ? ' class="best"' : '') + '><th scope="row">' + esc(o.name) + (o.best ? ' <span class="tag">least fabric</span>' : '') +
            '</th><td>' + o.panels + '</td><td>' + esc(o.length) + '</td><td>' + esc(o.amount) + '</td></tr>';
        }).join('') + '</tbody></table>');
    }
    if (p.warnings && p.warnings.length) {
      h.push('<ul class="r-warnings">' + p.warnings.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>');
    }
    if (p.math && p.math.length) {
      var open = this.mathOpen ? ' open' : '';
      h.push('<details class="r-math"' + open + '><summary>Show the math</summary><ol>' + p.math.map(function (m) {
        return '<li><span class="m-label">' + esc(m.label) + '</span><span class="m-text">' + esc(m.text) + '</span></li>';
      }).join('') + '</ol>' + (p.footnote ? '<p class="r-foot">' + esc(p.footnote) + '</p>' : '') + '</details>');
    } else if (p.footnote) {
      h.push('<p class="r-foot">' + esc(p.footnote) + '</p>');
    }
    h.push('<p class="r-actions"><button type="button" class="btn-small" data-copy>Copy result</button></p>');
    h.push('</div>');
    var details = $('details.r-math', this.result);
    if (details) this.mathOpen = details.open;
    this.result.innerHTML = h.join('');
    var self = this;
    var d2 = $('details.r-math', this.result);
    if (d2) d2.addEventListener('toggle', function () { self.mathOpen = d2.open; });
    this.lastText = [p.title, p.headline].concat(p.details || []).concat((p.facts || []).map(function (f) { return f[0] + ': ' + f[1]; }))
      .concat(p.warnings || []).concat(p.math && p.math.length ? ['', 'Show the math:'].concat(p.math.map(function (m) {
        return m.label + ': ' + m.text;
      })) : []).concat(p.footnote ? [p.footnote] : []).join('\n').replace(/ /g, ' ') +
      '\n\nWorked out with Quilto: ' + window.location.href.split('#')[0];
  };

  Calculator.prototype.copy = function (btn) {
    var text = this.lastText || '';
    var done = function () { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy result'; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {});
  };

  // ---------------------------------------------------------------------------
  // Adapters: read the form, call the engine, return {presentation} or {hint}.
  // ---------------------------------------------------------------------------

  function need(calc, names) {
    var missing = [];
    for (var i = 0; i < names.length; i++) {
      var v = calc.values[names[i]];
      if (v === undefined) return 'invalid';
      if (v === null) missing.push(names[i]);
    }
    return missing;
  }
  var INVALID = { hint: 'Check the highlighted field above.' };

  var ADAPTERS = {
    binding: function (c) {
      var m = need(c, ['width', 'length', 'extra']);
      if (m === 'invalid') return INVALID;
      if (m.length) {
        return { hint: m.length === 1 && m[0] === 'extra'
          ? 'Enter the extra for joins and corners to see the result. 20 in (50 cm) is usual; 0 is allowed.'
          : "Enter your quilt's width and length to see how much binding to buy and cut." };
      }
      var st = c.settings();
      var input = { width: c.values.width, length: c.values.length, stripWidth: Number(c.choice('stripWidth')) || 2.5, extra: c.values.extra };
      return { presentation: present.binding(input, binding(input, st), st) };
    },
    backing: function (c) {
      var m = need(c, ['width', 'length']);
      if (m === 'invalid') return INVALID;
      if (m.length) return { hint: "Enter your quilt's width and length to see how much backing fabric to buy." };
      var st = c.settings();
      var nominal = c.choice('wideBack') ? Number(c.choice('wideBack')) : null;
      var input = { width: c.values.width, length: c.values.length, overage: Number(c.choice('overage')),
        wideBackUsableWidth: nominal ? backing.wideBackUsableWidth(nominal) : null, allowRotation: !c.checked('directional') };
      return { presentation: present.backing(input, backing(input, st), st, nominal) };
    },
    batting: function (c) {
      var m = need(c, ['width', 'length', 'margin']);
      if (m === 'invalid') return INVALID;
      if (m.length) {
        return { hint: m.length === 1 && m[0] === 'margin'
          ? 'Enter the extra on each side to see the result. 4 in (10 cm) is usual; 0 is allowed.'
          : "Enter your quilt's width and length to see which batting to buy." };
      }
      var st = c.settings();
      var input = { width: c.values.width, length: c.values.length, margin: c.values.margin,
        rollWidth: c.choice('roll') ? Number(c.choice('roll')) : null };
      return { presentation: present.batting(input, batting(input, st), st) };
    },
    bedSize: function (c) {
      var style = c.choice('dropStyle') || 'custom';
      var names = ['mattressWidth', 'mattressLength'];
      if (style === 'custom') names.push('drop');
      if (style === 'coverlet') names.push('mattressDepth', 'foundationDepth');
      if (style === 'bedspread') names.push('heightToFloor');
      if (c.checked('hasFootDrop')) names.push('footDrop');
      if (c.checked('hasPillowTuck')) names.push('pillowTuck');
      var m = need(c, names);
      if (m === 'invalid') return INVALID;
      if (m.length) {
        return { hint: m.indexOf('mattressWidth') >= 0 || m.indexOf('mattressLength') >= 0
          ? 'Enter the mattress width and length, or pick a mattress above, to see the quilt size.'
          : 'Enter how far the quilt should hang down to see its size.' };
      }
      var v = c.values;
      var drop = style === 'coverlet' ? { style: 'coverlet', mattressDepth: v.mattressDepth, foundationDepth: v.foundationDepth }
        : style === 'bedspread' ? { style: 'bedspread', heightToFloor: v.heightToFloor } : { style: 'custom', value: v.drop };
      var input = { mattressWidth: v.mattressWidth, mattressLength: v.mattressLength, drop: drop,
        footDrop: c.checked('hasFootDrop') ? v.footDrop : null, pillowTuck: c.checked('hasPillowTuck') ? v.pillowTuck : 0 };
      var st = c.settings();
      return { presentation: present.bedSize(input, bedSize(input, st), st) };
    },
    layout: function (c) {
      var mode = c.choice('mode') || 'fromBlocks';
      var nb = Number(c.choice('borderCount')) || 0;
      var names = ['blockWidth', 'blockHeight', 'sashing'];
      if (mode === 'fitToSize') names.unshift('targetWidth', 'targetLength');
      for (var i = 1; i <= nb; i++) names.push('border' + i);
      var m = need(c, names);
      var cols = mode === 'fromBlocks' ? c.countValue('columns') : 1;
      var rows = mode === 'fromBlocks' ? c.countValue('rows') : 1;
      if (m === 'invalid' || cols === undefined || rows === undefined) return INVALID;
      if (m.length || cols == null || rows == null) {
        return { hint: mode === 'fitToSize'
          ? 'Enter the quilt size you want and your block size to see how many blocks fit.'
          : 'Enter your block size and how many blocks across and down to see the quilt size.' };
      }
      var v = c.values;
      var list = [];
      for (var j = 1; j <= nb; j++) list.push(v['border' + j]);
      var st = c.settings();
      var base = { blockWidth: v.blockWidth, blockHeight: v.blockHeight, sashing: v.sashing,
        cornerstones: c.checked('cornerstones'), outerSashing: c.checked('outerSashing'), borders: list };
      if (mode === 'fromBlocks') {
        var li = Object.assign({ columns: cols, rows: rows }, base);
        return { presentation: present.layout(layout(li, st), cols, rows, null, st) };
      }
      var fi = Object.assign({ targetWidth: v.targetWidth, targetLength: v.targetLength }, base);
      var fr = fit(fi, st);
      function pick(chosen, axis) {
        if (chosen != null && axis.options.some(function (o) { return o.count === chosen; })) return chosen;
        return axis.preferred.count;
      }
      var pc = pick(c.extra.cols, fr.columns);
      var pr = pick(c.extra.rows, fr.rows);
      var lr = layout(Object.assign({}, base, { columns: pc, rows: pr }), st);
      var picks = [];
      [['cols', fr.columns, pc, 'across'], ['rows', fr.rows, pr, 'down']].forEach(function (x) {
        if (x[1].isExact) return;
        x[1].options.forEach(function (o) {
          if (o.count === x[2]) return;
          picks.push('<button type="button" class="btn-small" data-pick="' + x[0] + ':' + o.count + '">Use ' + o.count + ' ' + x[3] + '</button>');
        });
      });
      return { presentation: present.layout(lr, pc, pr, fr, st), picks: picks.length ? '<p class="r-picks">' + picks.join(' ') + '</p>' : '' };
    },
    borders: function (c) {
      var nb = Number(c.choice('borderCount')) || 1;
      var names = ['width', 'length'];
      for (var i = 1; i <= nb; i++) names.push('border' + i);
      var m = need(c, names);
      if (m === 'invalid') return INVALID;
      if (m.length) return { hint: 'Enter the size of your quilt center and the finished width of each border.' };
      var list = [];
      for (var j = 1; j <= nb; j++) list.push(c.values['border' + j]);
      var st = c.settings();
      var input = { width: c.values.width, length: c.values.length, borders: list };
      return { presentation: present.borders(input, borders(input, st), st, c.checked('sameFabric')) };
    },
    sashing: function (c) {
      var m = need(c, ['blockWidth', 'blockHeight', 'sashing']);
      var cols = c.countValue('columns');
      var rows = c.countValue('rows');
      if (m === 'invalid' || cols === undefined || rows === undefined) return INVALID;
      if (m.length || cols == null || rows == null) {
        return { hint: 'Enter your block size, how many blocks across and down, and the sashing width.' };
      }
      var v = c.values;
      var input = { blockWidth: v.blockWidth, blockHeight: v.blockHeight, columns: cols, rows: rows, sashing: v.sashing,
        cornerstones: c.checked('cornerstones'), outerSashing: c.checked('outerSashing') };
      var st = c.settings();
      return { presentation: present.sashing(input, sashing(input, st), st) };
    },
    hst: function (c) {
      var m = need(c, ['finishedSize']);
      var n = c.countValue('count');
      if (m === 'invalid' || n === undefined) return INVALID;
      if (m.length || n == null) return { hint: 'Enter the finished size of one unit and how many you need.' };
      var st = c.settings();
      var input = { finishedSize: c.values.finishedSize, count: n, method: c.choice('method') || 'twoAtATime',
        oversized: c.checked('oversized') };
      return { presentation: present.hst(input, hst(input, st), st) };
    },
    qst: function (c) {
      var m = need(c, ['finishedSize']);
      var n = c.countValue('count');
      if (m === 'invalid' || n === undefined) return INVALID;
      if (m.length || n == null) return { hint: 'Enter the finished size of one unit and how many you need.' };
      var st = c.settings();
      var input = { finishedSize: c.values.finishedSize, count: n, oversized: c.checked('oversized') };
      return { presentation: present.qst(input, qst(input, st), st) };
    },
    flyingGeese: function (c) {
      var m = need(c, ['finishedWidth', 'finishedHeight']);
      var n = c.countValue('count');
      if (m === 'invalid' || n === undefined) return INVALID;
      if (m.length || n == null) {
        return { hint: m.length ? 'Enter the finished width and height of one goose, or pick a size above.' : 'Enter how many geese you need to see what to cut.' };
      }
      var method = c.choice('method') || 'oneAtATime';
      var st = c.settings();
      var input = { finishedWidth: c.values.finishedWidth, finishedHeight: c.values.finishedHeight, count: n, method: method,
        oversized: method === 'noWaste' && c.checked('oversized') };
      return { presentation: present.flyingGeese(input, flyingGeese(input, st), st) };
    },
    onPoint: function (c) {
      var m = need(c, ['blockSize', 'sashing']);
      var a = c.countValue('blocksAcross');
      var d = c.countValue('blocksDown');
      if (m === 'invalid' || a === undefined || d === undefined) return INVALID;
      if (m.length || a == null || d == null) return { hint: 'Enter your finished block size and how many blocks across and down.' };
      var st = c.settings();
      var input = { blockSize: c.values.blockSize, blocksAcross: a, blocksDown: d, sashing: c.values.sashing, floating: c.checked('floating') };
      return { presentation: present.onPoint(input, onPoint(input, st), st) };
    },
    pieces: function (c) {
      var m = need(c, ['pieceWidth', 'pieceLength']);
      var n = c.countValue('quantity');
      if (m === 'invalid' || n === undefined) return INVALID;
      if (m.length || n == null) return { hint: 'Enter the cut size of your piece and how many you need.' };
      var st = c.settings();
      var input = { pieceWidth: c.values.pieceWidth, pieceLength: c.values.pieceLength, quantity: n };
      return { presentation: present.pieces(input, pieces(input, st), st) };
    },
    precuts: function (c) {
      var m = need(c, ['precutWidth', 'precutLength', 'pieceWidth', 'pieceLength']);
      var n = c.countValue('quantity');
      if (m === 'invalid' || n === undefined) return INVALID;
      if (m.length) {
        return { hint: m.indexOf('precutWidth') >= 0 || m.indexOf('precutLength') >= 0
          ? 'Choose a precut or enter its size, then the cut size of the piece you want.'
          : 'Enter the cut size of the piece you want to see how many fit in one precut.' };
      }
      var st = c.settings();
      var input = { precutWidth: c.values.precutWidth, precutLength: c.values.precutLength,
        pieceWidth: c.values.pieceWidth, pieceLength: c.values.pieceLength, quantity: n };
      return { presentation: present.precuts(input, precuts(input, st), st) };
    }
  };

  // ---------------------------------------------------------------------------
  // Converter page: two boxes per mode, live both ways.
  // ---------------------------------------------------------------------------

  function Converter(form) {
    var key = 'quilto.calc.converter';
    var result = document.getElementById('result');
    var saved = store(key) || {};
    var calcLike = Object.create(Calculator.prototype);
    calcLike.result = result;
    var mode = saved.mode || 'length';
    var source = saved.source || null;
    var texts = saved.texts || {};
    function boxes() { return { first: form.elements['first-' + mode], second: form.elements['second-' + mode] }; }
    function show() {
      $all('[data-mode-panel]', form).forEach(function (p) { p.hidden = p.getAttribute('data-mode-panel') !== mode; });
    }
    function run(side) {
      var b = boxes();
      var el = b[side];
      var other = b[side === 'first' ? 'second' : 'first'];
      var err = document.getElementById(el.id + '-err');
      texts[el.name] = el.value;
      source = side;
      if (!el.value.trim()) {
        other.value = '';
        if (err) err.textContent = '';
        el.removeAttribute('aria-invalid');
        calcLike.render({ hint: 'Type a number in either box. The other one updates as you type.' });
      } else {
        try {
          var out = convert(mode, side, el.value);
          other.value = out.otherText;
          if (err) err.textContent = '';
          el.removeAttribute('aria-invalid');
          calcLike.render({ presentation: out.presentation });
        } catch (e) {
          if (!(e instanceof ParseError)) throw e;
          other.value = '';
          if (err) err.textContent = PARSE_MESSAGES[e.kind] || PARSE_MESSAGES.invalidFormat;
          el.setAttribute('aria-invalid', 'true');
          calcLike.render({ hint: 'Check the number you typed.' });
        }
      }
      texts[other.name] = other.value;
      store(key, { mode: mode, source: source, texts: texts });
    }
    Object.keys(texts).forEach(function (n) { if (form.elements[n]) form.elements[n].value = texts[n]; });
    var r = $('input[name="mode"][value="' + mode + '"]', form);
    if (r) r.checked = true;
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    form.addEventListener('input', function (e) {
      var t = e.target;
      if (t.name === 'mode') { mode = t.value; show(); run(boxes()[source || 'first'] && boxes()[source || 'first'].value ? (source || 'first') : 'first'); return; }
      var m = /^(first|second)-/.exec(t.name || '');
      if (m) run(m[1]);
    });
    $all('[data-fill]', form).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var f = btn.getAttribute('data-fill').split('=');
        var el = form.elements[f[0]];
        el.value = f[1];
        run(/^first/.test(f[0]) ? 'first' : 'second');
      });
    });
    result.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-copy]') : null;
      if (t) calcLike.copy(t);
    });
    show();
    run(source || 'first');
  }

  function start() {
    $all('form[data-calc]').forEach(function (form) {
      if (form.getAttribute('data-calc') === 'converter') Converter(form);
      else new Calculator(form);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(typeof window !== 'undefined' ? window : this);
