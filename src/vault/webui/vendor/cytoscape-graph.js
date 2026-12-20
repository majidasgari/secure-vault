function Jo(t, e) {
  (e == null || e > t.length) && (e = t.length);
  for (var r = 0, a = Array(e); r < e; r++) a[r] = t[r];
  return a;
}
function Ch(t) {
  if (Array.isArray(t)) return t;
}
function Sh(t) {
  if (Array.isArray(t)) return Jo(t);
}
function Mr(t, e) {
  if (!(t instanceof e)) throw new TypeError("Cannot call a class as a function");
}
function Ah(t, e) {
  for (var r = 0; r < e.length; r++) {
    var a = e[r];
    a.enumerable = a.enumerable || !1, a.configurable = !0, "value" in a && (a.writable = !0), Object.defineProperty(t, Sf(a.key), a);
  }
}
function Rr(t, e, r) {
  return e && Ah(t.prototype, e), Object.defineProperty(t, "prototype", {
    writable: !1
  }), t;
}
function kt(t, e) {
  var r = typeof Symbol < "u" && t[Symbol.iterator] || t["@@iterator"];
  if (!r) {
    if (Array.isArray(t) || (r = ms(t)) || e) {
      r && (t = r);
      var a = 0, n = function() {
      };
      return {
        s: n,
        n: function() {
          return a >= t.length ? {
            done: !0
          } : {
            done: !1,
            value: t[a++]
          };
        },
        e: function(l) {
          throw l;
        },
        f: n
      };
    }
    throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`);
  }
  var i, o = !0, s = !1;
  return {
    s: function() {
      r = r.call(t);
    },
    n: function() {
      var l = r.next();
      return o = l.done, l;
    },
    e: function(l) {
      s = !0, i = l;
    },
    f: function() {
      try {
        o || r.return == null || r.return();
      } finally {
        if (s) throw i;
      }
    }
  };
}
function Cf(t, e, r) {
  return (e = Sf(e)) in t ? Object.defineProperty(t, e, {
    value: r,
    enumerable: !0,
    configurable: !0,
    writable: !0
  }) : t[e] = r, t;
}
function Dh(t) {
  if (typeof Symbol < "u" && t[Symbol.iterator] != null || t["@@iterator"] != null) return Array.from(t);
}
function Lh(t, e) {
  var r = t == null ? null : typeof Symbol < "u" && t[Symbol.iterator] || t["@@iterator"];
  if (r != null) {
    var a, n, i, o, s = [], l = !0, u = !1;
    try {
      if (i = (r = r.call(t)).next, e === 0) {
        if (Object(r) !== r) return;
        l = !1;
      } else for (; !(l = (a = i.call(r)).done) && (s.push(a.value), s.length !== e); l = !0) ;
    } catch (f) {
      u = !0, n = f;
    } finally {
      try {
        if (!l && r.return != null && (o = r.return(), Object(o) !== o)) return;
      } finally {
        if (u) throw n;
      }
    }
    return s;
  }
}
function Mh() {
  throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`);
}
function Rh() {
  throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`);
}
function ht(t, e) {
  return Ch(t) || Lh(t, e) || ms(t, e) || Mh();
}
function zn(t) {
  return Sh(t) || Dh(t) || ms(t) || Rh();
}
function Nh(t, e) {
  if (typeof t != "object" || !t) return t;
  var r = t[Symbol.toPrimitive];
  if (r !== void 0) {
    var a = r.call(t, e);
    if (typeof a != "object") return a;
    throw new TypeError("@@toPrimitive must return a primitive value.");
  }
  return String(t);
}
function Sf(t) {
  var e = Nh(t, "string");
  return typeof e == "symbol" ? e : e + "";
}
function gt(t) {
  "@babel/helpers - typeof";
  return gt = typeof Symbol == "function" && typeof Symbol.iterator == "symbol" ? function(e) {
    return typeof e;
  } : function(e) {
    return e && typeof Symbol == "function" && e.constructor === Symbol && e !== Symbol.prototype ? "symbol" : typeof e;
  }, gt(t);
}
function ms(t, e) {
  if (t) {
    if (typeof t == "string") return Jo(t, e);
    var r = {}.toString.call(t).slice(8, -1);
    return r === "Object" && t.constructor && (r = t.constructor.name), r === "Map" || r === "Set" ? Array.from(t) : r === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r) ? Jo(t, e) : void 0;
  }
}
var ct = typeof window > "u" ? null : window, Ys = ct ? ct.navigator : null;
ct && ct.document;
var Ph = gt(""), Af = gt({}), Oh = gt(function() {
}), Ih = typeof HTMLElement > "u" ? "undefined" : gt(HTMLElement), _a = function(e) {
  return e && e.instanceString && ot(e.instanceString) ? e.instanceString() : null;
}, Ne = function(e) {
  return e != null && gt(e) == Ph;
}, ot = function(e) {
  return e != null && gt(e) === Oh;
}, et = function(e) {
  return !Vt(e) && (Array.isArray ? Array.isArray(e) : e != null && e instanceof Array);
}, Ye = function(e) {
  return e != null && gt(e) === Af && !et(e) && e.constructor === Object;
}, Bh = function(e) {
  return e != null && gt(e) === Af;
}, Te = function(e) {
  return e != null && gt(e) === gt(1) && !isNaN(e);
}, Vn = function(e) {
  return Te(e) && Math.floor(e) === e;
}, Gn = function(e) {
  if (Ih !== "undefined")
    return e != null && e instanceof HTMLElement;
}, Vt = function(e) {
  return Za(e) || Df(e);
}, Za = function(e) {
  return _a(e) === "collection" && e._private.single;
}, Df = function(e) {
  return _a(e) === "collection" && !e._private.single;
}, bs = function(e) {
  return _a(e) === "core";
}, Lf = function(e) {
  return _a(e) === "stylesheet";
}, Fh = function(e) {
  return _a(e) === "event";
}, Tr = function(e) {
  return e == null ? !0 : !!(e === "" || e.match(/^\s+$/));
}, kh = function(e) {
  return typeof HTMLElement > "u" ? !1 : e instanceof HTMLElement;
}, zh = function(e) {
  return Ye(e) && Te(e.x1) && Te(e.x2) && Te(e.y1) && Te(e.y2);
}, Vh = function(e) {
  return Bh(e) && ot(e.then);
}, Gh = function() {
  return Ys && Ys.userAgent.match(/msie|trident|edge/i);
}, ha = function(e, r) {
  r || (r = function() {
    if (arguments.length === 1)
      return arguments[0];
    if (arguments.length === 0)
      return "undefined";
    for (var i = [], o = 0; o < arguments.length; o++)
      i.push(arguments[o]);
    return i.join("$");
  });
  var a = function() {
    var i = this, o = arguments, s, l = r.apply(i, o), u = a.cache;
    return (s = u[l]) || (s = u[l] = e.apply(i, o)), s;
  };
  return a.cache = {}, a;
}, ws = ha(function(t) {
  return t.replace(/([A-Z])/g, function(e) {
    return "-" + e.toLowerCase();
  });
}), ri = ha(function(t) {
  return t.replace(/(-\w)/g, function(e) {
    return e[1].toUpperCase();
  });
}), Mf = ha(function(t, e) {
  return t + e[0].toUpperCase() + e.substring(1);
}, function(t, e) {
  return t + "$" + e;
}), Ws = function(e) {
  return Tr(e) ? e : e.charAt(0).toUpperCase() + e.substring(1);
}, br = function(e, r) {
  return e.slice(-1 * r.length) === r;
}, dt = "(?:[-+]?(?:(?:\\d+|\\d*\\.\\d+)(?:[Ee][+-]?\\d+)?))", Uh = "rgb[a]?\\((" + dt + "[%]?)\\s*,\\s*(" + dt + "[%]?)\\s*,\\s*(" + dt + "[%]?)(?:\\s*,\\s*(" + dt + "))?\\)", Hh = "rgb[a]?\\((?:" + dt + "[%]?)\\s*,\\s*(?:" + dt + "[%]?)\\s*,\\s*(?:" + dt + "[%]?)(?:\\s*,\\s*(?:" + dt + "))?\\)", qh = "hsl[a]?\\((" + dt + ")\\s*,\\s*(" + dt + "[%])\\s*,\\s*(" + dt + "[%])(?:\\s*,\\s*(" + dt + "))?\\)", Yh = "hsl[a]?\\((?:" + dt + ")\\s*,\\s*(?:" + dt + "[%])\\s*,\\s*(?:" + dt + "[%])(?:\\s*,\\s*(?:" + dt + "))?\\)", Wh = "\\#[0-9a-fA-F]{3}", Xh = "\\#[0-9a-fA-F]{6}", Rf = function(e, r) {
  return e < r ? -1 : e > r ? 1 : 0;
}, Kh = function(e, r) {
  return -1 * Rf(e, r);
}, Ie = Object.assign != null ? Object.assign.bind(Object) : function(t) {
  for (var e = arguments, r = 1; r < e.length; r++) {
    var a = e[r];
    if (a != null)
      for (var n = Object.keys(a), i = 0; i < n.length; i++) {
        var o = n[i];
        t[o] = a[o];
      }
  }
  return t;
}, $h = function(e) {
  if (!(!(e.length === 4 || e.length === 7) || e[0] !== "#")) {
    var r = e.length === 4, a, n, i, o = 16;
    return r ? (a = parseInt(e[1] + e[1], o), n = parseInt(e[2] + e[2], o), i = parseInt(e[3] + e[3], o)) : (a = parseInt(e[1] + e[2], o), n = parseInt(e[3] + e[4], o), i = parseInt(e[5] + e[6], o)), [a, n, i];
  }
}, _h = function(e) {
  var r, a, n, i, o, s, l, u;
  function f(c, p, y) {
    return y < 0 && (y += 1), y > 1 && (y -= 1), y < 1 / 6 ? c + (p - c) * 6 * y : y < 1 / 2 ? p : y < 2 / 3 ? c + (p - c) * (2 / 3 - y) * 6 : c;
  }
  var v = new RegExp("^" + qh + "$").exec(e);
  if (v) {
    if (a = parseInt(v[1]), a < 0 ? a = (360 - -1 * a % 360) % 360 : a > 360 && (a = a % 360), a /= 360, n = parseFloat(v[2]), n < 0 || n > 100 || (n = n / 100, i = parseFloat(v[3]), i < 0 || i > 100) || (i = i / 100, o = v[4], o !== void 0 && (o = parseFloat(o), o < 0 || o > 1)))
      return;
    if (n === 0)
      s = l = u = Math.round(i * 255);
    else {
      var d = i < 0.5 ? i * (1 + n) : i + n - i * n, h = 2 * i - d;
      s = Math.round(255 * f(h, d, a + 1 / 3)), l = Math.round(255 * f(h, d, a)), u = Math.round(255 * f(h, d, a - 1 / 3));
    }
    r = [s, l, u, o];
  }
  return r;
}, Zh = function(e) {
  var r, a = new RegExp("^" + Uh + "$").exec(e);
  if (a) {
    r = [];
    for (var n = [], i = 1; i <= 3; i++) {
      var o = a[i];
      if (o[o.length - 1] === "%" && (n[i] = !0), o = parseFloat(o), n[i] && (o = o / 100 * 255), o < 0 || o > 255)
        return;
      r.push(Math.floor(o));
    }
    var s = n[1] || n[2] || n[3], l = n[1] && n[2] && n[3];
    if (s && !l)
      return;
    var u = a[4];
    if (u !== void 0) {
      if (u = parseFloat(u), u < 0 || u > 1)
        return;
      r.push(u);
    }
  }
  return r;
}, Qh = function(e) {
  return Jh[e.toLowerCase()];
}, Nf = function(e) {
  return (et(e) ? e : null) || Qh(e) || $h(e) || Zh(e) || _h(e);
}, Jh = {
  // special colour names
  transparent: [0, 0, 0, 0],
  // NB alpha === 0
  // regular colours
  aliceblue: [240, 248, 255],
  antiquewhite: [250, 235, 215],
  aqua: [0, 255, 255],
  aquamarine: [127, 255, 212],
  azure: [240, 255, 255],
  beige: [245, 245, 220],
  bisque: [255, 228, 196],
  black: [0, 0, 0],
  blanchedalmond: [255, 235, 205],
  blue: [0, 0, 255],
  blueviolet: [138, 43, 226],
  brown: [165, 42, 42],
  burlywood: [222, 184, 135],
  cadetblue: [95, 158, 160],
  chartreuse: [127, 255, 0],
  chocolate: [210, 105, 30],
  coral: [255, 127, 80],
  cornflowerblue: [100, 149, 237],
  cornsilk: [255, 248, 220],
  crimson: [220, 20, 60],
  cyan: [0, 255, 255],
  darkblue: [0, 0, 139],
  darkcyan: [0, 139, 139],
  darkgoldenrod: [184, 134, 11],
  darkgray: [169, 169, 169],
  darkgreen: [0, 100, 0],
  darkgrey: [169, 169, 169],
  darkkhaki: [189, 183, 107],
  darkmagenta: [139, 0, 139],
  darkolivegreen: [85, 107, 47],
  darkorange: [255, 140, 0],
  darkorchid: [153, 50, 204],
  darkred: [139, 0, 0],
  darksalmon: [233, 150, 122],
  darkseagreen: [143, 188, 143],
  darkslateblue: [72, 61, 139],
  darkslategray: [47, 79, 79],
  darkslategrey: [47, 79, 79],
  darkturquoise: [0, 206, 209],
  darkviolet: [148, 0, 211],
  deeppink: [255, 20, 147],
  deepskyblue: [0, 191, 255],
  dimgray: [105, 105, 105],
  dimgrey: [105, 105, 105],
  dodgerblue: [30, 144, 255],
  firebrick: [178, 34, 34],
  floralwhite: [255, 250, 240],
  forestgreen: [34, 139, 34],
  fuchsia: [255, 0, 255],
  gainsboro: [220, 220, 220],
  ghostwhite: [248, 248, 255],
  gold: [255, 215, 0],
  goldenrod: [218, 165, 32],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  green: [0, 128, 0],
  greenyellow: [173, 255, 47],
  honeydew: [240, 255, 240],
  hotpink: [255, 105, 180],
  indianred: [205, 92, 92],
  indigo: [75, 0, 130],
  ivory: [255, 255, 240],
  khaki: [240, 230, 140],
  lavender: [230, 230, 250],
  lavenderblush: [255, 240, 245],
  lawngreen: [124, 252, 0],
  lemonchiffon: [255, 250, 205],
  lightblue: [173, 216, 230],
  lightcoral: [240, 128, 128],
  lightcyan: [224, 255, 255],
  lightgoldenrodyellow: [250, 250, 210],
  lightgray: [211, 211, 211],
  lightgreen: [144, 238, 144],
  lightgrey: [211, 211, 211],
  lightpink: [255, 182, 193],
  lightsalmon: [255, 160, 122],
  lightseagreen: [32, 178, 170],
  lightskyblue: [135, 206, 250],
  lightslategray: [119, 136, 153],
  lightslategrey: [119, 136, 153],
  lightsteelblue: [176, 196, 222],
  lightyellow: [255, 255, 224],
  lime: [0, 255, 0],
  limegreen: [50, 205, 50],
  linen: [250, 240, 230],
  magenta: [255, 0, 255],
  maroon: [128, 0, 0],
  mediumaquamarine: [102, 205, 170],
  mediumblue: [0, 0, 205],
  mediumorchid: [186, 85, 211],
  mediumpurple: [147, 112, 219],
  mediumseagreen: [60, 179, 113],
  mediumslateblue: [123, 104, 238],
  mediumspringgreen: [0, 250, 154],
  mediumturquoise: [72, 209, 204],
  mediumvioletred: [199, 21, 133],
  midnightblue: [25, 25, 112],
  mintcream: [245, 255, 250],
  mistyrose: [255, 228, 225],
  moccasin: [255, 228, 181],
  navajowhite: [255, 222, 173],
  navy: [0, 0, 128],
  oldlace: [253, 245, 230],
  olive: [128, 128, 0],
  olivedrab: [107, 142, 35],
  orange: [255, 165, 0],
  orangered: [255, 69, 0],
  orchid: [218, 112, 214],
  palegoldenrod: [238, 232, 170],
  palegreen: [152, 251, 152],
  paleturquoise: [175, 238, 238],
  palevioletred: [219, 112, 147],
  papayawhip: [255, 239, 213],
  peachpuff: [255, 218, 185],
  peru: [205, 133, 63],
  pink: [255, 192, 203],
  plum: [221, 160, 221],
  powderblue: [176, 224, 230],
  purple: [128, 0, 128],
  red: [255, 0, 0],
  rosybrown: [188, 143, 143],
  royalblue: [65, 105, 225],
  saddlebrown: [139, 69, 19],
  salmon: [250, 128, 114],
  sandybrown: [244, 164, 96],
  seagreen: [46, 139, 87],
  seashell: [255, 245, 238],
  sienna: [160, 82, 45],
  silver: [192, 192, 192],
  skyblue: [135, 206, 235],
  slateblue: [106, 90, 205],
  slategray: [112, 128, 144],
  slategrey: [112, 128, 144],
  snow: [255, 250, 250],
  springgreen: [0, 255, 127],
  steelblue: [70, 130, 180],
  tan: [210, 180, 140],
  teal: [0, 128, 128],
  thistle: [216, 191, 216],
  tomato: [255, 99, 71],
  turquoise: [64, 224, 208],
  violet: [238, 130, 238],
  wheat: [245, 222, 179],
  white: [255, 255, 255],
  whitesmoke: [245, 245, 245],
  yellow: [255, 255, 0],
  yellowgreen: [154, 205, 50]
}, Pf = function(e) {
  for (var r = e.map, a = e.keys, n = a.length, i = 0; i < n; i++) {
    var o = a[i];
    if (Ye(o))
      throw Error("Tried to set map with object key");
    i < a.length - 1 ? (r[o] == null && (r[o] = {}), r = r[o]) : r[o] = e.value;
  }
}, Of = function(e) {
  for (var r = e.map, a = e.keys, n = a.length, i = 0; i < n; i++) {
    var o = a[i];
    if (Ye(o))
      throw Error("Tried to get map with object key");
    if (r = r[o], r == null)
      return r;
  }
  return r;
}, vn = typeof globalThis < "u" ? globalThis : typeof window < "u" ? window : typeof global < "u" ? global : typeof self < "u" ? self : {};
function Qa(t) {
  return t && t.__esModule && Object.prototype.hasOwnProperty.call(t, "default") ? t.default : t;
}
var xi, Xs;
function Ja() {
  if (Xs) return xi;
  Xs = 1;
  function t(e) {
    var r = typeof e;
    return e != null && (r == "object" || r == "function");
  }
  return xi = t, xi;
}
var Ti, Ks;
function jh() {
  if (Ks) return Ti;
  Ks = 1;
  var t = typeof vn == "object" && vn && vn.Object === Object && vn;
  return Ti = t, Ti;
}
var Ci, $s;
function ai() {
  if ($s) return Ci;
  $s = 1;
  var t = jh(), e = typeof self == "object" && self && self.Object === Object && self, r = t || e || Function("return this")();
  return Ci = r, Ci;
}
var Si, _s;
function ec() {
  if (_s) return Si;
  _s = 1;
  var t = ai(), e = function() {
    return t.Date.now();
  };
  return Si = e, Si;
}
var Ai, Zs;
function tc() {
  if (Zs) return Ai;
  Zs = 1;
  var t = /\s/;
  function e(r) {
    for (var a = r.length; a-- && t.test(r.charAt(a)); )
      ;
    return a;
  }
  return Ai = e, Ai;
}
var Di, Qs;
function rc() {
  if (Qs) return Di;
  Qs = 1;
  var t = tc(), e = /^\s+/;
  function r(a) {
    return a && a.slice(0, t(a) + 1).replace(e, "");
  }
  return Di = r, Di;
}
var Li, Js;
function Es() {
  if (Js) return Li;
  Js = 1;
  var t = ai(), e = t.Symbol;
  return Li = e, Li;
}
var Mi, js;
function ac() {
  if (js) return Mi;
  js = 1;
  var t = Es(), e = Object.prototype, r = e.hasOwnProperty, a = e.toString, n = t ? t.toStringTag : void 0;
  function i(o) {
    var s = r.call(o, n), l = o[n];
    try {
      o[n] = void 0;
      var u = !0;
    } catch {
    }
    var f = a.call(o);
    return u && (s ? o[n] = l : delete o[n]), f;
  }
  return Mi = i, Mi;
}
var Ri, el;
function nc() {
  if (el) return Ri;
  el = 1;
  var t = Object.prototype, e = t.toString;
  function r(a) {
    return e.call(a);
  }
  return Ri = r, Ri;
}
var Ni, tl;
function If() {
  if (tl) return Ni;
  tl = 1;
  var t = Es(), e = ac(), r = nc(), a = "[object Null]", n = "[object Undefined]", i = t ? t.toStringTag : void 0;
  function o(s) {
    return s == null ? s === void 0 ? n : a : i && i in Object(s) ? e(s) : r(s);
  }
  return Ni = o, Ni;
}
var Pi, rl;
function ic() {
  if (rl) return Pi;
  rl = 1;
  function t(e) {
    return e != null && typeof e == "object";
  }
  return Pi = t, Pi;
}
var Oi, al;
function ja() {
  if (al) return Oi;
  al = 1;
  var t = If(), e = ic(), r = "[object Symbol]";
  function a(n) {
    return typeof n == "symbol" || e(n) && t(n) == r;
  }
  return Oi = a, Oi;
}
var Ii, nl;
function oc() {
  if (nl) return Ii;
  nl = 1;
  var t = rc(), e = Ja(), r = ja(), a = NaN, n = /^[-+]0x[0-9a-f]+$/i, i = /^0b[01]+$/i, o = /^0o[0-7]+$/i, s = parseInt;
  function l(u) {
    if (typeof u == "number")
      return u;
    if (r(u))
      return a;
    if (e(u)) {
      var f = typeof u.valueOf == "function" ? u.valueOf() : u;
      u = e(f) ? f + "" : f;
    }
    if (typeof u != "string")
      return u === 0 ? u : +u;
    u = t(u);
    var v = i.test(u);
    return v || o.test(u) ? s(u.slice(2), v ? 2 : 8) : n.test(u) ? a : +u;
  }
  return Ii = l, Ii;
}
var Bi, il;
function sc() {
  if (il) return Bi;
  il = 1;
  var t = Ja(), e = ec(), r = oc(), a = "Expected a function", n = Math.max, i = Math.min;
  function o(s, l, u) {
    var f, v, d, h, c, p, y = 0, g = !1, b = !1, m = !0;
    if (typeof s != "function")
      throw new TypeError(a);
    l = r(l) || 0, t(u) && (g = !!u.leading, b = "maxWait" in u, d = b ? n(r(u.maxWait) || 0, l) : d, m = "trailing" in u ? !!u.trailing : m);
    function w(I) {
      var E = f, C = v;
      return f = v = void 0, y = I, h = s.apply(C, E), h;
    }
    function x(I) {
      return y = I, c = setTimeout(M, l), g ? w(I) : h;
    }
    function S(I) {
      var E = I - p, C = I - y, A = l - E;
      return b ? i(A, d - C) : A;
    }
    function T(I) {
      var E = I - p, C = I - y;
      return p === void 0 || E >= l || E < 0 || b && C >= d;
    }
    function M() {
      var I = e();
      if (T(I))
        return O(I);
      c = setTimeout(M, S(I));
    }
    function O(I) {
      return c = void 0, m && f ? w(I) : (f = v = void 0, h);
    }
    function P() {
      c !== void 0 && clearTimeout(c), y = 0, f = p = v = c = void 0;
    }
    function B() {
      return c === void 0 ? h : O(e());
    }
    function R() {
      var I = e(), E = T(I);
      if (f = arguments, v = this, p = I, E) {
        if (c === void 0)
          return x(p);
        if (b)
          return clearTimeout(c), c = setTimeout(M, l), w(p);
      }
      return c === void 0 && (c = setTimeout(M, l)), h;
    }
    return R.cancel = P, R.flush = B, R;
  }
  return Bi = o, Bi;
}
var lc = sc(), en = /* @__PURE__ */ Qa(lc), Fi = ct ? ct.performance : null, Bf = Fi && Fi.now ? function() {
  return Fi.now();
} : function() {
  return Date.now();
}, uc = (function() {
  if (ct) {
    if (ct.requestAnimationFrame)
      return function(t) {
        ct.requestAnimationFrame(t);
      };
    if (ct.mozRequestAnimationFrame)
      return function(t) {
        ct.mozRequestAnimationFrame(t);
      };
    if (ct.webkitRequestAnimationFrame)
      return function(t) {
        ct.webkitRequestAnimationFrame(t);
      };
    if (ct.msRequestAnimationFrame)
      return function(t) {
        ct.msRequestAnimationFrame(t);
      };
  }
  return function(t) {
    t && setTimeout(function() {
      t(Bf());
    }, 1e3 / 60);
  };
})(), Un = function(e) {
  return uc(e);
}, ur = Bf, zr = 9261, Ff = 65599, na = 5381, kf = function(e) {
  for (var r = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : zr, a = r, n; n = e.next(), !n.done; )
    a = a * Ff + n.value | 0;
  return a;
}, ka = function(e) {
  var r = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : zr;
  return r * Ff + e | 0;
}, za = function(e) {
  var r = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : na;
  return (r << 5) + r + e | 0;
}, fc = function(e, r) {
  return e * 2097152 + r;
}, gr = function(e) {
  return e[0] * 2097152 + e[1];
}, hn = function(e, r) {
  return [ka(e[0], r[0]), za(e[1], r[1])];
}, Hn = function(e, r) {
  var a = {
    value: 0,
    done: !1
  }, n = 0, i = e.length, o = {
    next: function() {
      return n < i ? a.value = e[n++] : a.done = !0, a;
    }
  };
  return kf(o, r);
}, Hr = function(e, r) {
  var a = {
    value: 0,
    done: !1
  }, n = 0, i = e.length, o = {
    next: function() {
      return n < i ? a.value = e.charCodeAt(n++) : a.done = !0, a;
    }
  };
  return kf(o, r);
}, zf = function() {
  return vc(arguments);
}, vc = function(e) {
  for (var r, a = 0; a < e.length; a++) {
    var n = e[a];
    a === 0 ? r = Hr(n) : r = Hr(n, r);
  }
  return r;
};
function hc(t, e, r, a, n) {
  var i = n * Math.PI / 180, o = Math.cos(i) * (t - r) - Math.sin(i) * (e - a) + r, s = Math.sin(i) * (t - r) + Math.cos(i) * (e - a) + a;
  return {
    x: o,
    y: s
  };
}
var cc = function(e, r, a, n, i, o) {
  return {
    x: (e - a) * i + a,
    y: (r - n) * o + n
  };
};
function dc(t, e, r) {
  if (r === 0) return t;
  var a = (e.x1 + e.x2) / 2, n = (e.y1 + e.y2) / 2, i = e.w / e.h, o = 1 / i, s = hc(t.x, t.y, a, n, r), l = cc(s.x, s.y, a, n, i, o);
  return {
    x: l.x,
    y: l.y
  };
}
var ol = !0, gc = console.warn != null, pc = console.trace != null, xs = Number.MAX_SAFE_INTEGER || 9007199254740991, Vf = function() {
  return !0;
}, qn = function() {
  return !1;
}, sl = function() {
  return 0;
}, Ts = function() {
}, at = function(e) {
  throw new Error(e);
}, Gf = function(e) {
  if (e !== void 0)
    ol = !!e;
  else
    return ol;
}, Ze = function(e) {
  Gf() && (gc ? console.warn(e) : (console.log(e), pc && console.trace()));
}, yc = function(e) {
  return Ie({}, e);
}, ar = function(e) {
  return e == null ? e : et(e) ? e.slice() : Ye(e) ? yc(e) : e;
}, mc = function(e) {
  return e.slice();
}, Uf = function(e, r) {
  for (
    // loop :)
    r = e = "";
    // b - result , a - numeric letiable
    e++ < 36;
    //
    r += e * 51 & 52 ? (
      //  return a random number or 4
      (e ^ 15 ? (
        // generate a random number from 0 to 15
        8 ^ Math.random() * (e ^ 20 ? 16 : 4)
      ) : 4).toString(16)
    ) : "-"
  ) ;
  return r;
}, bc = {}, Hf = function() {
  return bc;
}, xt = function(e) {
  var r = Object.keys(e);
  return function(a) {
    for (var n = {}, i = 0; i < r.length; i++) {
      var o = r[i], s = a?.[o];
      n[o] = s === void 0 ? e[o] : s;
    }
    return n;
  };
}, Cr = function(e, r, a) {
  for (var n = e.length - 1; n >= 0; n--)
    e[n] === r && e.splice(n, 1);
}, Cs = function(e) {
  e.splice(0, e.length);
}, wc = function(e, r) {
  for (var a = 0; a < r.length; a++) {
    var n = r[a];
    e.push(n);
  }
}, Ct = function(e, r, a) {
  return a && (r = Mf(a, r)), e[r];
}, rr = function(e, r, a, n) {
  a && (r = Mf(a, r)), e[r] = n;
}, Ec = /* @__PURE__ */ (function() {
  function t() {
    Mr(this, t), this._obj = {};
  }
  return Rr(t, [{
    key: "set",
    value: function(r, a) {
      return this._obj[r] = a, this;
    }
  }, {
    key: "delete",
    value: function(r) {
      return this._obj[r] = void 0, this;
    }
  }, {
    key: "clear",
    value: function() {
      this._obj = {};
    }
  }, {
    key: "has",
    value: function(r) {
      return this._obj[r] !== void 0;
    }
  }, {
    key: "get",
    value: function(r) {
      return this._obj[r];
    }
  }]);
})(), lr = typeof Map < "u" ? Map : Ec, xc = "undefined", Tc = /* @__PURE__ */ (function() {
  function t(e) {
    if (Mr(this, t), this._obj = /* @__PURE__ */ Object.create(null), this.size = 0, e != null) {
      var r;
      e.instanceString != null && e.instanceString() === this.instanceString() ? r = e.toArray() : r = e;
      for (var a = 0; a < r.length; a++)
        this.add(r[a]);
    }
  }
  return Rr(t, [{
    key: "instanceString",
    value: function() {
      return "set";
    }
  }, {
    key: "add",
    value: function(r) {
      var a = this._obj;
      a[r] !== 1 && (a[r] = 1, this.size++);
    }
  }, {
    key: "delete",
    value: function(r) {
      var a = this._obj;
      a[r] === 1 && (a[r] = 0, this.size--);
    }
  }, {
    key: "clear",
    value: function() {
      this._obj = /* @__PURE__ */ Object.create(null);
    }
  }, {
    key: "has",
    value: function(r) {
      return this._obj[r] === 1;
    }
  }, {
    key: "toArray",
    value: function() {
      var r = this;
      return Object.keys(this._obj).filter(function(a) {
        return r.has(a);
      });
    }
  }, {
    key: "forEach",
    value: function(r, a) {
      return this.toArray().forEach(r, a);
    }
  }]);
})(), fr = (typeof Set > "u" ? "undefined" : gt(Set)) !== xc ? Set : Tc, ni = function(e, r) {
  var a = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : !0;
  if (e === void 0 || r === void 0 || !bs(e)) {
    at("An element must have a core reference and parameters set");
    return;
  }
  var n = r.group;
  if (n == null && (r.data && r.data.source != null && r.data.target != null ? n = "edges" : n = "nodes"), n !== "nodes" && n !== "edges") {
    at("An element must be of type `nodes` or `edges`; you specified `" + n + "`");
    return;
  }
  this.length = 1, this[0] = this;
  var i = this._private = {
    cy: e,
    single: !0,
    // indicates this is an element
    data: r.data || {},
    // data object
    position: r.position || {
      x: 0,
      y: 0
    },
    // (x, y) position pair
    autoWidth: void 0,
    // width and height of nodes calculated by the renderer when set to special 'auto' value
    autoHeight: void 0,
    autoPadding: void 0,
    compoundBoundsClean: !1,
    // whether the compound dimensions need to be recalculated the next time dimensions are read
    listeners: [],
    // array of bound listeners
    group: n,
    // string; 'nodes' or 'edges'
    style: {},
    // properties as set by the style
    rstyle: {},
    // properties for style sent from the renderer to the core
    styleCxts: [],
    // applied style contexts from the styler
    styleKeys: {},
    // per-group keys of style property values
    removed: !0,
    // whether it's inside the vis; true if removed (set true here since we call restore)
    selected: !!r.selected,
    // whether it's selected
    selectable: r.selectable === void 0 ? !0 : !!r.selectable,
    // whether it's selectable
    locked: !!r.locked,
    // whether the element is locked (cannot be moved)
    grabbed: !1,
    // whether the element is grabbed by the mouse; renderer sets this privately
    grabbable: r.grabbable === void 0 ? !0 : !!r.grabbable,
    // whether the element can be grabbed
    pannable: r.pannable === void 0 ? n === "edges" : !!r.pannable,
    // whether the element has passthrough panning enabled
    active: !1,
    // whether the element is active from user interaction
    classes: new fr(),
    // map ( className => true )
    animation: {
      // object for currently-running animations
      current: [],
      queue: []
    },
    rscratch: {},
    // object in which the renderer can store information
    scratch: r.scratch || {},
    // scratch objects
    edges: [],
    // array of connected edges
    children: [],
    // array of children
    parent: r.parent && r.parent.isNode() ? r.parent : null,
    // parent ref
    traversalCache: {},
    // cache of output of traversal functions
    backgrounding: !1,
    // whether background images are loading
    bbCache: null,
    // cache of the current bounding box
    bbCacheShift: {
      x: 0,
      y: 0
    },
    // shift applied to cached bb to be applied on next get
    bodyBounds: null,
    // bounds cache of element body, w/o overlay
    overlayBounds: null,
    // bounds cache of element body, including overlay
    labelBounds: {
      // bounds cache of labels
      all: null,
      source: null,
      target: null,
      main: null
    },
    arrowBounds: {
      // bounds cache of edge arrows
      source: null,
      target: null,
      "mid-source": null,
      "mid-target": null
    }
  };
  if (i.position.x == null && (i.position.x = 0), i.position.y == null && (i.position.y = 0), r.renderedPosition) {
    var o = r.renderedPosition, s = e.pan(), l = e.zoom();
    i.position = {
      x: (o.x - s.x) / l,
      y: (o.y - s.y) / l
    };
  }
  var u = [];
  et(r.classes) ? u = r.classes : Ne(r.classes) && (u = r.classes.split(/\s+/));
  for (var f = 0, v = u.length; f < v; f++) {
    var d = u[f];
    !d || d === "" || i.classes.add(d);
  }
  this.createEmitter(), (a === void 0 || a) && this.restore();
  var h = r.style || r.css;
  h && (Ze("Setting a `style` bypass at element creation should be done only when absolutely necessary.  Try to use the stylesheet instead."), this.style(h));
}, ll = function(e) {
  return e = {
    bfs: e.bfs || !e.dfs,
    dfs: e.dfs || !e.bfs
  }, function(a, n, i) {
    var o;
    Ye(a) && !Vt(a) && (o = a, a = o.roots || o.root, n = o.visit, i = o.directed), i = arguments.length === 2 && !ot(n) ? n : i, n = ot(n) ? n : function() {
    };
    for (var s = this._private.cy, l = a = Ne(a) ? this.filter(a) : a, u = [], f = [], v = {}, d = {}, h = {}, c = 0, p, y = this.byGroup(), g = y.nodes, b = y.edges, m = 0; m < l.length; m++) {
      var w = l[m], x = w.id();
      w.isNode() && (u.unshift(w), e.bfs && (h[x] = !0, f.push(w)), d[x] = 0);
    }
    for (var S = function() {
      var I = e.bfs ? u.shift() : u.pop(), E = I.id();
      if (e.dfs) {
        if (h[E])
          return 0;
        h[E] = !0, f.push(I);
      }
      var C = d[E], A = v[E], D = A != null ? A.source() : null, L = A != null ? A.target() : null, z = A == null ? void 0 : I.same(D) ? L[0] : D[0], F;
      if (F = n(I, A, z, c++, C), F === !0)
        return p = I, 1;
      if (F === !1)
        return 1;
      for (var k = I.connectedEdges().filter(function(X) {
        return (!i || X.source().same(I)) && b.has(X);
      }), U = 0; U < k.length; U++) {
        var Y = k[U], Z = Y.connectedNodes().filter(function(X) {
          return !X.same(I) && g.has(X);
        }), W = Z.id();
        Z.length !== 0 && !h[W] && (Z = Z[0], u.push(Z), e.bfs && (h[W] = !0, f.push(Z)), v[W] = Y, d[W] = d[E] + 1);
      }
    }, T; u.length !== 0 && (T = S(), !(T !== 0 && T === 1)); )
      ;
    for (var M = s.collection(), O = 0; O < f.length; O++) {
      var P = f[O], B = v[P.id()];
      B != null && M.push(B), M.push(P);
    }
    return {
      path: s.collection(M),
      found: s.collection(p)
    };
  };
}, Va = {
  breadthFirstSearch: ll({
    bfs: !0
  }),
  depthFirstSearch: ll({
    dfs: !0
  })
};
Va.bfs = Va.breadthFirstSearch;
Va.dfs = Va.depthFirstSearch;
var Cn = { exports: {} }, Cc = Cn.exports, ul;
function Sc() {
  return ul || (ul = 1, (function(t, e) {
    (function() {
      var r, a, n, i, o, s, l, u, f, v, d, h, c, p, y;
      n = Math.floor, v = Math.min, a = function(g, b) {
        return g < b ? -1 : g > b ? 1 : 0;
      }, f = function(g, b, m, w, x) {
        var S;
        if (m == null && (m = 0), x == null && (x = a), m < 0)
          throw new Error("lo must be non-negative");
        for (w == null && (w = g.length); m < w; )
          S = n((m + w) / 2), x(b, g[S]) < 0 ? w = S : m = S + 1;
        return [].splice.apply(g, [m, m - m].concat(b)), b;
      }, s = function(g, b, m) {
        return m == null && (m = a), g.push(b), p(g, 0, g.length - 1, m);
      }, o = function(g, b) {
        var m, w;
        return b == null && (b = a), m = g.pop(), g.length ? (w = g[0], g[0] = m, y(g, 0, b)) : w = m, w;
      }, u = function(g, b, m) {
        var w;
        return m == null && (m = a), w = g[0], g[0] = b, y(g, 0, m), w;
      }, l = function(g, b, m) {
        var w;
        return m == null && (m = a), g.length && m(g[0], b) < 0 && (w = [g[0], b], b = w[0], g[0] = w[1], y(g, 0, m)), b;
      }, i = function(g, b) {
        var m, w, x, S, T, M;
        for (b == null && (b = a), S = (function() {
          M = [];
          for (var O = 0, P = n(g.length / 2); 0 <= P ? O < P : O > P; 0 <= P ? O++ : O--)
            M.push(O);
          return M;
        }).apply(this).reverse(), T = [], w = 0, x = S.length; w < x; w++)
          m = S[w], T.push(y(g, m, b));
        return T;
      }, c = function(g, b, m) {
        var w;
        if (m == null && (m = a), w = g.indexOf(b), w !== -1)
          return p(g, 0, w, m), y(g, w, m);
      }, d = function(g, b, m) {
        var w, x, S, T, M;
        if (m == null && (m = a), x = g.slice(0, b), !x.length)
          return x;
        for (i(x, m), M = g.slice(b), S = 0, T = M.length; S < T; S++)
          w = M[S], l(x, w, m);
        return x.sort(m).reverse();
      }, h = function(g, b, m) {
        var w, x, S, T, M, O, P, B, R;
        if (m == null && (m = a), b * 10 <= g.length) {
          if (S = g.slice(0, b).sort(m), !S.length)
            return S;
          for (x = S[S.length - 1], P = g.slice(b), T = 0, O = P.length; T < O; T++)
            w = P[T], m(w, x) < 0 && (f(S, w, 0, null, m), S.pop(), x = S[S.length - 1]);
          return S;
        }
        for (i(g, m), R = [], M = 0, B = v(b, g.length); 0 <= B ? M < B : M > B; 0 <= B ? ++M : --M)
          R.push(o(g, m));
        return R;
      }, p = function(g, b, m, w) {
        var x, S, T;
        for (w == null && (w = a), x = g[m]; m > b; ) {
          if (T = m - 1 >> 1, S = g[T], w(x, S) < 0) {
            g[m] = S, m = T;
            continue;
          }
          break;
        }
        return g[m] = x;
      }, y = function(g, b, m) {
        var w, x, S, T, M;
        for (m == null && (m = a), x = g.length, M = b, S = g[b], w = 2 * b + 1; w < x; )
          T = w + 1, T < x && !(m(g[w], g[T]) < 0) && (w = T), g[b] = g[w], b = w, w = 2 * b + 1;
        return g[b] = S, p(g, M, b, m);
      }, r = (function() {
        g.push = s, g.pop = o, g.replace = u, g.pushpop = l, g.heapify = i, g.updateItem = c, g.nlargest = d, g.nsmallest = h;
        function g(b) {
          this.cmp = b ?? a, this.nodes = [];
        }
        return g.prototype.push = function(b) {
          return s(this.nodes, b, this.cmp);
        }, g.prototype.pop = function() {
          return o(this.nodes, this.cmp);
        }, g.prototype.peek = function() {
          return this.nodes[0];
        }, g.prototype.contains = function(b) {
          return this.nodes.indexOf(b) !== -1;
        }, g.prototype.replace = function(b) {
          return u(this.nodes, b, this.cmp);
        }, g.prototype.pushpop = function(b) {
          return l(this.nodes, b, this.cmp);
        }, g.prototype.heapify = function() {
          return i(this.nodes, this.cmp);
        }, g.prototype.updateItem = function(b) {
          return c(this.nodes, b, this.cmp);
        }, g.prototype.clear = function() {
          return this.nodes = [];
        }, g.prototype.empty = function() {
          return this.nodes.length === 0;
        }, g.prototype.size = function() {
          return this.nodes.length;
        }, g.prototype.clone = function() {
          var b;
          return b = new g(), b.nodes = this.nodes.slice(0), b;
        }, g.prototype.toArray = function() {
          return this.nodes.slice(0);
        }, g.prototype.insert = g.prototype.push, g.prototype.top = g.prototype.peek, g.prototype.front = g.prototype.peek, g.prototype.has = g.prototype.contains, g.prototype.copy = g.prototype.clone, g;
      })(), (function(g, b) {
        return t.exports = b();
      })(this, function() {
        return r;
      });
    }).call(Cc);
  })(Cn)), Cn.exports;
}
var ki, fl;
function Ac() {
  return fl || (fl = 1, ki = Sc()), ki;
}
var Dc = Ac(), tn = /* @__PURE__ */ Qa(Dc), Lc = xt({
  root: null,
  weight: function(e) {
    return 1;
  },
  directed: !1
}), Mc = {
  dijkstra: function(e) {
    if (!Ye(e)) {
      var r = arguments;
      e = {
        root: r[0],
        weight: r[1],
        directed: r[2]
      };
    }
    var a = Lc(e), n = a.root, i = a.weight, o = a.directed, s = this, l = i, u = Ne(n) ? this.filter(n)[0] : n[0], f = {}, v = {}, d = {}, h = this.byGroup(), c = h.nodes, p = h.edges;
    p.unmergeBy(function(C) {
      return C.isLoop();
    });
    for (var y = function(A) {
      return f[A.id()];
    }, g = function(A, D) {
      f[A.id()] = D, b.updateItem(A);
    }, b = new tn(function(C, A) {
      return y(C) - y(A);
    }), m = 0; m < c.length; m++) {
      var w = c[m];
      f[w.id()] = w.same(u) ? 0 : 1 / 0, b.push(w);
    }
    for (var x = function(A, D) {
      for (var L = (o ? A.edgesTo(D) : A.edgesWith(D)).intersect(p), z = 1 / 0, F, k = 0; k < L.length; k++) {
        var U = L[k], Y = l(U);
        (Y < z || !F) && (z = Y, F = U);
      }
      return {
        edge: F,
        dist: z
      };
    }; b.size() > 0; ) {
      var S = b.pop(), T = y(S), M = S.id();
      if (d[M] = T, T !== 1 / 0)
        for (var O = S.neighborhood().intersect(c), P = 0; P < O.length; P++) {
          var B = O[P], R = B.id(), I = x(S, B), E = T + I.dist;
          E < y(B) && (g(B, E), v[R] = {
            node: S,
            edge: I.edge
          });
        }
    }
    return {
      distanceTo: function(A) {
        var D = Ne(A) ? c.filter(A)[0] : A[0];
        return d[D.id()];
      },
      pathTo: function(A) {
        var D = Ne(A) ? c.filter(A)[0] : A[0], L = [], z = D, F = z.id();
        if (D.length > 0)
          for (L.unshift(D); v[F]; ) {
            var k = v[F];
            L.unshift(k.edge), L.unshift(k.node), z = k.node, F = z.id();
          }
        return s.spawn(L);
      }
    };
  }
}, Rc = {
  // kruskal's algorithm (finds min spanning tree, assuming undirected graph)
  // implemented from pseudocode from wikipedia
  kruskal: function(e) {
    e = e || function(m) {
      return 1;
    };
    var r = this.byGroup(), a = r.nodes, n = r.edges;
    n = n.filter(function(m) {
      return a.has(m.source()) && a.has(m.target());
    });
    for (var i = a.length, o = new Array(i), s = a, l = function(w) {
      for (var x = 0; x < o.length; x++) {
        var S = o[x];
        if (S.has(w))
          return x;
      }
    }, u = 0; u < i; u++)
      o[u] = this.spawn(a[u]);
    for (var f = n.sort(function(m, w) {
      return e(m) - e(w);
    }), v = 0; v < f.length; v++) {
      var d = f[v], h = d.source()[0], c = d.target()[0], p = l(h), y = l(c), g = o[p], b = o[y];
      p !== y && (s.merge(d), g.merge(b), o.splice(y, 1));
    }
    return s;
  }
}, Nc = xt({
  root: null,
  goal: null,
  weight: function(e) {
    return 1;
  },
  heuristic: function(e) {
    return 0;
  },
  directed: !1
}), Pc = {
  // Implemented from pseudocode from wikipedia
  aStar: function(e) {
    var r = this.cy(), a = Nc(e), n = a.root, i = a.goal, o = a.heuristic, s = a.directed, l = a.weight;
    n = r.collection(n)[0], i = r.collection(i)[0];
    var u = n.id(), f = i.id(), v = {}, d = {}, h = {}, c = new tn(function(F, k) {
      return d[F.id()] - d[k.id()];
    }), p = new fr(), y = {}, g = {}, b = function(k, U) {
      c.push(k), p.add(U);
    }, m, w, x = function() {
      m = c.pop(), w = m.id(), p.delete(w);
    }, S = function(k) {
      return p.has(k);
    };
    b(n, u), v[u] = 0, d[u] = o(n);
    for (var T = 0; c.size() > 0; ) {
      if (x(), T++, w === f) {
        for (var M = [], O = i, P = f, B = g[P]; M.unshift(O), B != null && M.unshift(B), O = y[P], O != null; )
          P = O.id(), B = g[P];
        return {
          found: !0,
          distance: v[w],
          path: this.spawn(M),
          steps: T
        };
      }
      h[w] = !0;
      for (var R = m._private.edges, I = 0; I < R.length; I++) {
        var E = R[I];
        if (this.hasElementWithId(E.id()) && !(s && E.data("source") !== w)) {
          var C = E.source(), A = E.target(), D = C.id() !== w ? C : A, L = D.id();
          if (this.hasElementWithId(L) && !h[L]) {
            var z = v[w] + l(E);
            if (!S(L)) {
              v[L] = z, d[L] = z + o(D), b(D, L), y[L] = m, g[L] = E;
              continue;
            }
            z < v[L] && (v[L] = z, d[L] = z + o(D), c.updateItem(D), y[L] = m, g[L] = E);
          }
        }
      }
    }
    return {
      found: !1,
      distance: void 0,
      path: void 0,
      steps: T
    };
  }
}, Oc = xt({
  weight: function(e) {
    return 1;
  },
  directed: !1
}), Ic = {
  // Implemented from pseudocode from wikipedia
  floydWarshall: function(e) {
    for (var r = this.cy(), a = Oc(e), n = a.weight, i = a.directed, o = n, s = this.byGroup(), l = s.nodes, u = s.edges, f = l.length, v = f * f, d = function(Y) {
      return l.indexOf(Y);
    }, h = function(Y) {
      return l[Y];
    }, c = new Array(v), p = 0; p < v; p++) {
      var y = p % f, g = (p - y) / f;
      g === y ? c[p] = 0 : c[p] = 1 / 0;
    }
    for (var b = new Array(v), m = new Array(v), w = 0; w < u.length; w++) {
      var x = u[w], S = x.source()[0], T = x.target()[0];
      if (S !== T) {
        var M = d(S), O = d(T), P = M * f + O, B = o(x);
        if (c[P] > B && (c[P] = B, b[P] = O, m[P] = x), !i) {
          var R = O * f + M;
          !i && c[R] > B && (c[R] = B, b[R] = M, m[R] = x);
        }
      }
    }
    for (var I = 0; I < f; I++)
      for (var E = 0; E < f; E++)
        for (var C = E * f + I, A = 0; A < f; A++) {
          var D = E * f + A, L = I * f + A;
          c[C] + c[L] < c[D] && (c[D] = c[C] + c[L], b[D] = b[C]);
        }
    var z = function(Y) {
      return (Ne(Y) ? r.filter(Y) : Y)[0];
    }, F = function(Y) {
      return d(z(Y));
    }, k = {
      distance: function(Y, Z) {
        var W = F(Y), X = F(Z);
        return c[W * f + X];
      },
      path: function(Y, Z) {
        var W = F(Y), X = F(Z), ee = h(W);
        if (W === X)
          return ee.collection();
        if (b[W * f + X] == null)
          return r.collection();
        var re = r.collection(), V = W, G;
        for (re.merge(ee); W !== X; )
          V = W, W = b[W * f + X], G = m[V * f + W], re.merge(G), re.merge(h(W));
        return re;
      }
    };
    return k;
  }
  // floydWarshall
}, Bc = xt({
  weight: function(e) {
    return 1;
  },
  directed: !1,
  root: null
}), Fc = {
  // Implemented from pseudocode from wikipedia
  bellmanFord: function(e) {
    var r = this, a = Bc(e), n = a.weight, i = a.directed, o = a.root, s = n, l = this, u = this.cy(), f = this.byGroup(), v = f.edges, d = f.nodes, h = d.length, c = new lr(), p = !1, y = [];
    o = u.collection(o)[0], v.unmergeBy(function(pe) {
      return pe.isLoop();
    });
    for (var g = v.length, b = function(le) {
      var ve = c.get(le.id());
      return ve || (ve = {}, c.set(le.id(), ve)), ve;
    }, m = function(le) {
      return (Ne(le) ? u.$(le) : le)[0];
    }, w = function(le) {
      return b(m(le)).dist;
    }, x = function(le) {
      for (var ve = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : o, ue = m(le), ye = [], we = ue; ; ) {
        if (we == null)
          return r.spawn();
        var be = b(we), Ce = be.edge, Le = be.pred;
        if (ye.unshift(we[0]), we.same(ve) && ye.length > 0)
          break;
        Ce != null && ye.unshift(Ce), we = Le;
      }
      return l.spawn(ye);
    }, S = 0; S < h; S++) {
      var T = d[S], M = b(T);
      T.same(o) ? M.dist = 0 : M.dist = 1 / 0, M.pred = null, M.edge = null;
    }
    for (var O = !1, P = function(le, ve, ue, ye, we, be) {
      var Ce = ye.dist + be;
      Ce < we.dist && !ue.same(ye.edge) && (we.dist = Ce, we.pred = le, we.edge = ue, O = !0);
    }, B = 1; B < h; B++) {
      O = !1;
      for (var R = 0; R < g; R++) {
        var I = v[R], E = I.source(), C = I.target(), A = s(I), D = b(E), L = b(C);
        P(E, C, I, D, L, A), i || P(C, E, I, L, D, A);
      }
      if (!O)
        break;
    }
    if (O)
      for (var z = [], F = 0; F < g; F++) {
        var k = v[F], U = k.source(), Y = k.target(), Z = s(k), W = b(U).dist, X = b(Y).dist;
        if (W + Z < X || !i && X + Z < W)
          if (p || (Ze("Graph contains a negative weight cycle for Bellman-Ford"), p = !0), e.findNegativeWeightCycles !== !1) {
            var ee = [];
            W + Z < X && ee.push(U), !i && X + Z < W && ee.push(Y);
            for (var re = ee.length, V = 0; V < re; V++) {
              var G = ee[V], H = [G];
              H.push(b(G).edge);
              for (var K = b(G).pred; H.indexOf(K) === -1; )
                H.push(K), H.push(b(K).edge), K = b(K).pred;
              H = H.slice(H.indexOf(K));
              for (var te = H[0].id(), ae = 0, me = 2; me < H.length; me += 2)
                H[me].id() < te && (te = H[me].id(), ae = me);
              H = H.slice(ae).concat(H.slice(0, ae)), H.push(H[0]);
              var Ae = H.map(function(pe) {
                return pe.id();
              }).join(",");
              z.indexOf(Ae) === -1 && (y.push(l.spawn(H)), z.push(Ae));
            }
          } else
            break;
      }
    return {
      distanceTo: w,
      pathTo: x,
      hasNegativeWeightCycle: p,
      negativeWeightCycles: y
    };
  }
  // bellmanFord
}, kc = Math.sqrt(2), zc = function(e, r, a) {
  a.length === 0 && at("Karger-Stein must be run on a connected (sub)graph");
  for (var n = a[e], i = n[1], o = n[2], s = r[i], l = r[o], u = a, f = u.length - 1; f >= 0; f--) {
    var v = u[f], d = v[1], h = v[2];
    (r[d] === s && r[h] === l || r[d] === l && r[h] === s) && u.splice(f, 1);
  }
  for (var c = 0; c < u.length; c++) {
    var p = u[c];
    p[1] === l ? (u[c] = p.slice(), u[c][1] = s) : p[2] === l && (u[c] = p.slice(), u[c][2] = s);
  }
  for (var y = 0; y < r.length; y++)
    r[y] === l && (r[y] = s);
  return u;
}, zi = function(e, r, a, n) {
  for (; a > n; ) {
    var i = Math.floor(Math.random() * r.length);
    r = zc(i, e, r), a--;
  }
  return r;
}, Vc = {
  // Computes the minimum cut of an undirected graph
  // Returns the correct answer with high probability
  kargerStein: function() {
    var e = this, r = this.byGroup(), a = r.nodes, n = r.edges;
    n.unmergeBy(function(L) {
      return L.isLoop();
    });
    var i = a.length, o = n.length, s = Math.ceil(Math.pow(Math.log(i) / Math.LN2, 2)), l = Math.floor(i / kc);
    if (i < 2) {
      at("At least 2 nodes are required for Karger-Stein algorithm");
      return;
    }
    for (var u = [], f = 0; f < o; f++) {
      var v = n[f];
      u.push([f, a.indexOf(v.source()), a.indexOf(v.target())]);
    }
    for (var d = 1 / 0, h = [], c = new Array(i), p = new Array(i), y = new Array(i), g = function(z, F) {
      for (var k = 0; k < i; k++)
        F[k] = z[k];
    }, b = 0; b <= s; b++) {
      for (var m = 0; m < i; m++)
        p[m] = m;
      var w = zi(p, u.slice(), i, l), x = w.slice();
      g(p, y);
      var S = zi(p, w, l, 2), T = zi(y, x, l, 2);
      S.length <= T.length && S.length < d ? (d = S.length, h = S, g(p, c)) : T.length <= S.length && T.length < d && (d = T.length, h = T, g(y, c));
    }
    for (var M = this.spawn(h.map(function(L) {
      return n[L[0]];
    })), O = this.spawn(), P = this.spawn(), B = c[0], R = 0; R < c.length; R++) {
      var I = c[R], E = a[R];
      I === B ? O.merge(E) : P.merge(E);
    }
    var C = function(z) {
      var F = e.spawn();
      return z.forEach(function(k) {
        F.merge(k), k.connectedEdges().forEach(function(U) {
          e.contains(U) && !M.contains(U) && F.merge(U);
        });
      }), F;
    }, A = [C(O), C(P)], D = {
      cut: M,
      components: A,
      // n.b. partitions are included to be compatible with the old api spec
      // (could be removed in a future major version)
      partition1: O,
      partition2: P
    };
    return D;
  }
}, Vi, Gc = function(e) {
  return {
    x: e.x,
    y: e.y
  };
}, ii = function(e, r, a) {
  return {
    x: e.x * r + a.x,
    y: e.y * r + a.y
  };
}, qf = function(e, r, a) {
  return {
    x: (e.x - a.x) / r,
    y: (e.y - a.y) / r
  };
}, ia = function(e) {
  return {
    x: e[0],
    y: e[1]
  };
}, Uc = function(e) {
  for (var r = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 0, a = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : e.length, n = 1 / 0, i = r; i < a; i++) {
    var o = e[i];
    isFinite(o) && (n = Math.min(o, n));
  }
  return n;
}, Hc = function(e) {
  for (var r = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 0, a = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : e.length, n = -1 / 0, i = r; i < a; i++) {
    var o = e[i];
    isFinite(o) && (n = Math.max(o, n));
  }
  return n;
}, qc = function(e) {
  for (var r = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 0, a = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : e.length, n = 0, i = 0, o = r; o < a; o++) {
    var s = e[o];
    isFinite(s) && (n += s, i++);
  }
  return n / i;
}, Yc = function(e) {
  var r = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 0, a = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : e.length, n = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : !0, i = arguments.length > 4 && arguments[4] !== void 0 ? arguments[4] : !0, o = arguments.length > 5 && arguments[5] !== void 0 ? arguments[5] : !0;
  n ? e = e.slice(r, a) : (a < e.length && e.splice(a, e.length - a), r > 0 && e.splice(0, r));
  for (var s = 0, l = e.length - 1; l >= 0; l--)
    isFinite(e[l]) || (o ? (e[l] = -1 / 0, s++) : e.splice(l, 1));
  i && e.sort(function(v, d) {
    return v - d;
  });
  var u = e.length - s, f = Math.floor(u / 2) + s;
  return u % 2 !== 0 ? e[f] : (e[f - 1] + e[f]) / 2;
}, Yf = function(e, r) {
  return r === 0 ? e : Yf(r, e % r);
}, vl = function(e) {
  for (var r = e[0], a = 0; a < e.length; a++)
    if (Vn(e[a]))
      a > 0 && (r = Yf(r, e[a]));
    else return 0;
  return r;
}, hl = function(e, r) {
  var a = e / r, n = Math.round(a);
  return n >= 1 && Math.abs(a - n) < 1e-6;
}, Wc = function(e) {
  return Math.PI * e / 180;
}, cn = function(e, r) {
  return Math.atan2(r, e) - Math.PI / 2;
}, Ss = Math.log2 || function(t) {
  return Math.log(t) / Math.log(2);
}, Yn = function(e) {
  return e > 0 ? 1 : e < 0 ? -1 : 0;
}, qr = function(e, r) {
  return Math.sqrt(Fr(e, r));
}, Fr = function(e, r) {
  var a = r.x - e.x, n = r.y - e.y;
  return a * a + n * n;
}, Xc = function(e) {
  for (var r = e.length, a = 0, n = 0; n < r; n++)
    a += e[n];
  for (var i = 0; i < r; i++)
    e[i] = e[i] / a;
  return e;
}, yt = function(e, r, a, n) {
  return (1 - n) * (1 - n) * e + 2 * (1 - n) * n * r + n * n * a;
}, la = function(e, r, a, n) {
  return {
    x: yt(e.x, r.x, a.x, n),
    y: yt(e.y, r.y, a.y, n)
  };
}, Kc = function(e, r, a, n) {
  var i = {
    x: r.x - e.x,
    y: r.y - e.y
  }, o = qr(e, r), s = {
    x: i.x / o,
    y: i.y / o
  };
  return a = a ?? 0, n = n ?? a * o, {
    x: e.x + s.x * n,
    y: e.y + s.y * n
  };
}, Ga = function(e, r, a) {
  return Math.max(e, Math.min(a, r));
}, St = function(e) {
  if (e == null)
    return {
      x1: 1 / 0,
      y1: 1 / 0,
      x2: -1 / 0,
      y2: -1 / 0,
      w: 0,
      h: 0
    };
  if (e.x1 != null && e.y1 != null) {
    if (e.x2 != null && e.y2 != null && e.x2 >= e.x1 && e.y2 >= e.y1)
      return {
        x1: e.x1,
        y1: e.y1,
        x2: e.x2,
        y2: e.y2,
        w: e.x2 - e.x1,
        h: e.y2 - e.y1
      };
    if (e.w != null && e.h != null && e.w >= 0 && e.h >= 0)
      return {
        x1: e.x1,
        y1: e.y1,
        x2: e.x1 + e.w,
        y2: e.y1 + e.h,
        w: e.w,
        h: e.h
      };
  }
}, $c = function(e) {
  return {
    x1: e.x1,
    x2: e.x2,
    w: e.w,
    y1: e.y1,
    y2: e.y2,
    h: e.h
  };
}, _c = function(e) {
  e.x1 = 1 / 0, e.y1 = 1 / 0, e.x2 = -1 / 0, e.y2 = -1 / 0, e.w = 0, e.h = 0;
}, Zc = function(e, r) {
  e.x1 = Math.min(e.x1, r.x1), e.x2 = Math.max(e.x2, r.x2), e.w = e.x2 - e.x1, e.y1 = Math.min(e.y1, r.y1), e.y2 = Math.max(e.y2, r.y2), e.h = e.y2 - e.y1;
}, Wf = function(e, r, a) {
  e.x1 = Math.min(e.x1, r), e.x2 = Math.max(e.x2, r), e.w = e.x2 - e.x1, e.y1 = Math.min(e.y1, a), e.y2 = Math.max(e.y2, a), e.h = e.y2 - e.y1;
}, Sn = function(e) {
  var r = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 0;
  return e.x1 -= r, e.x2 += r, e.y1 -= r, e.y2 += r, e.w = e.x2 - e.x1, e.h = e.y2 - e.y1, e;
}, An = function(e) {
  var r = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : [0], a, n, i, o;
  if (r.length === 1)
    a = n = i = o = r[0];
  else if (r.length === 2)
    a = i = r[0], o = n = r[1];
  else if (r.length === 4) {
    var s = ht(r, 4);
    a = s[0], n = s[1], i = s[2], o = s[3];
  }
  return e.x1 -= o, e.x2 += n, e.y1 -= a, e.y2 += i, e.w = e.x2 - e.x1, e.h = e.y2 - e.y1, e;
}, cl = function(e, r) {
  e.x1 = r.x1, e.y1 = r.y1, e.x2 = r.x2, e.y2 = r.y2, e.w = e.x2 - e.x1, e.h = e.y2 - e.y1;
}, As = function(e, r) {
  return !(e.x1 > r.x2 || r.x1 > e.x2 || e.x2 < r.x1 || r.x2 < e.x1 || e.y2 < r.y1 || r.y2 < e.y1 || e.y1 > r.y2 || r.y1 > e.y2);
}, Gr = function(e, r, a) {
  return e.x1 <= r && r <= e.x2 && e.y1 <= a && a <= e.y2;
}, dl = function(e, r) {
  return Gr(e, r.x, r.y);
}, Xf = function(e, r) {
  return Gr(e, r.x1, r.y1) && Gr(e, r.x2, r.y2);
}, Qc = (Vi = Math.hypot) !== null && Vi !== void 0 ? Vi : function(t, e) {
  return Math.sqrt(t * t + e * e);
};
function Jc(t, e) {
  if (t.length < 3)
    throw new Error("Need at least 3 vertices");
  var r = function(M, O) {
    return {
      x: M.x + O.x,
      y: M.y + O.y
    };
  }, a = function(M, O) {
    return {
      x: M.x - O.x,
      y: M.y - O.y
    };
  }, n = function(M, O) {
    return {
      x: M.x * O,
      y: M.y * O
    };
  }, i = function(M, O) {
    return M.x * O.y - M.y * O.x;
  }, o = function(M) {
    var O = Qc(M.x, M.y);
    return O === 0 ? {
      x: 0,
      y: 0
    } : {
      x: M.x / O,
      y: M.y / O
    };
  }, s = function(M) {
    for (var O = 0, P = 0; P < M.length; P++) {
      var B = M[P], R = M[(P + 1) % M.length];
      O += B.x * R.y - R.x * B.y;
    }
    return O / 2;
  }, l = function(M, O, P, B) {
    var R = a(O, M), I = a(B, P), E = i(R, I);
    if (Math.abs(E) < 1e-9)
      return r(M, n(R, 0.5));
    var C = i(a(P, M), I) / E;
    return r(M, n(R, C));
  }, u = t.map(function(T) {
    return {
      x: T.x,
      y: T.y
    };
  });
  s(u) < 0 && u.reverse();
  for (var f = u.length, v = [], d = 0; d < f; d++) {
    var h = u[d], c = u[(d + 1) % f], p = a(c, h), y = o({
      x: p.y,
      y: -p.x
    });
    v.push(y);
  }
  for (var g = v.map(function(T, M) {
    var O = r(u[M], n(T, e)), P = r(u[(M + 1) % f], n(T, e));
    return {
      p1: O,
      p2: P
    };
  }), b = [], m = 0; m < f; m++) {
    var w = g[(m - 1 + f) % f], x = g[m], S = l(w.p1, w.p2, x.p1, x.p2);
    b.push(S);
  }
  return b;
}
function jc(t, e, r, a, n, i) {
  var o = nd(t, e, r, a, n), s = Jc(o, i), l = St();
  return s.forEach(function(u) {
    return Wf(l, u.x, u.y);
  }), l;
}
var Kf = function(e, r, a, n, i, o, s) {
  var l = arguments.length > 7 && arguments[7] !== void 0 ? arguments[7] : "auto", u = l === "auto" ? Sr(i, o) : l, f = i / 2, v = o / 2;
  u = Math.min(u, f, v);
  var d = u !== f, h = u !== v, c;
  if (d) {
    var p = a - f + u - s, y = n - v - s, g = a + f - u + s, b = y;
    if (c = wr(e, r, a, n, p, y, g, b, !1), c.length > 0)
      return c;
  }
  if (h) {
    var m = a + f + s, w = n - v + u - s, x = m, S = n + v - u + s;
    if (c = wr(e, r, a, n, m, w, x, S, !1), c.length > 0)
      return c;
  }
  if (d) {
    var T = a - f + u - s, M = n + v + s, O = a + f - u + s, P = M;
    if (c = wr(e, r, a, n, T, M, O, P, !1), c.length > 0)
      return c;
  }
  if (h) {
    var B = a - f - s, R = n - v + u - s, I = B, E = n + v - u + s;
    if (c = wr(e, r, a, n, B, R, I, E, !1), c.length > 0)
      return c;
  }
  var C;
  {
    var A = a - f + u, D = n - v + u;
    if (C = Ra(e, r, a, n, A, D, u + s), C.length > 0 && C[0] <= A && C[1] <= D)
      return [C[0], C[1]];
  }
  {
    var L = a + f - u, z = n - v + u;
    if (C = Ra(e, r, a, n, L, z, u + s), C.length > 0 && C[0] >= L && C[1] <= z)
      return [C[0], C[1]];
  }
  {
    var F = a + f - u, k = n + v - u;
    if (C = Ra(e, r, a, n, F, k, u + s), C.length > 0 && C[0] >= F && C[1] >= k)
      return [C[0], C[1]];
  }
  {
    var U = a - f + u, Y = n + v - u;
    if (C = Ra(e, r, a, n, U, Y, u + s), C.length > 0 && C[0] <= U && C[1] >= Y)
      return [C[0], C[1]];
  }
  return [];
}, $f = function(e, r, a, n, i, o, s) {
  var l = s, u = Math.min(a, i), f = Math.max(a, i), v = Math.min(n, o), d = Math.max(n, o);
  return u - l <= e && e <= f + l && v - l <= r && r <= d + l;
}, _f = function(e, r, a, n, i, o, s, l, u) {
  var f = {
    x1: Math.min(a, s, i) - u,
    x2: Math.max(a, s, i) + u,
    y1: Math.min(n, l, o) - u,
    y2: Math.max(n, l, o) + u
  };
  return !(e < f.x1 || e > f.x2 || r < f.y1 || r > f.y2);
}, ed = function(e, r, a, n) {
  a -= n;
  var i = r * r - 4 * e * a;
  if (i < 0)
    return [];
  var o = Math.sqrt(i), s = 2 * e, l = (-r + o) / s, u = (-r - o) / s;
  return [l, u];
}, td = function(e, r, a, n, i) {
  var o = 1e-5;
  e === 0 && (e = o), r /= e, a /= e, n /= e;
  var s, l, u, f, v, d, h, c;
  if (l = (3 * a - r * r) / 9, u = -(27 * n) + r * (9 * a - 2 * (r * r)), u /= 54, s = l * l * l + u * u, i[1] = 0, h = r / 3, s > 0) {
    v = u + Math.sqrt(s), v = v < 0 ? -Math.pow(-v, 1 / 3) : Math.pow(v, 1 / 3), d = u - Math.sqrt(s), d = d < 0 ? -Math.pow(-d, 1 / 3) : Math.pow(d, 1 / 3), i[0] = -h + v + d, h += (v + d) / 2, i[4] = i[2] = -h, h = Math.sqrt(3) * (-d + v) / 2, i[3] = h, i[5] = -h;
    return;
  }
  if (i[5] = i[3] = 0, s === 0) {
    c = u < 0 ? -Math.pow(-u, 1 / 3) : Math.pow(u, 1 / 3), i[0] = -h + 2 * c, i[4] = i[2] = -(c + h);
    return;
  }
  l = -l, f = l * l * l, f = Math.acos(u / Math.sqrt(f)), c = 2 * Math.sqrt(l), i[0] = -h + c * Math.cos(f / 3), i[2] = -h + c * Math.cos((f + 2 * Math.PI) / 3), i[4] = -h + c * Math.cos((f + 4 * Math.PI) / 3);
}, Zf = function(e, r, a, n, i, o, s, l) {
  var u = 1 * a * a - 4 * a * i + 2 * a * s + 4 * i * i - 4 * i * s + s * s + n * n - 4 * n * o + 2 * n * l + 4 * o * o - 4 * o * l + l * l, f = 9 * a * i - 3 * a * a - 3 * a * s - 6 * i * i + 3 * i * s + 9 * n * o - 3 * n * n - 3 * n * l - 6 * o * o + 3 * o * l, v = 3 * a * a - 6 * a * i + a * s - a * e + 2 * i * i + 2 * i * e - s * e + 3 * n * n - 6 * n * o + n * l - n * r + 2 * o * o + 2 * o * r - l * r, d = 1 * a * i - a * a + a * e - i * e + n * o - n * n + n * r - o * r, h = [];
  td(u, f, v, d, h);
  for (var c = 1e-7, p = [], y = 0; y < 6; y += 2)
    Math.abs(h[y + 1]) < c && h[y] >= 0 && h[y] <= 1 && p.push(h[y]);
  p.push(1), p.push(0);
  for (var g = -1, b, m, w, x = 0; x < p.length; x++)
    b = Math.pow(1 - p[x], 2) * a + 2 * (1 - p[x]) * p[x] * i + p[x] * p[x] * s, m = Math.pow(1 - p[x], 2) * n + 2 * (1 - p[x]) * p[x] * o + p[x] * p[x] * l, w = Math.pow(b - e, 2) + Math.pow(m - r, 2), g >= 0 ? w < g && (g = w) : g = w;
  return g;
}, Qf = function(e, r, a, n, i, o) {
  var s = [e - a, r - n], l = [i - a, o - n], u = l[0] * l[0] + l[1] * l[1], f = s[0] * s[0] + s[1] * s[1], v = s[0] * l[0] + s[1] * l[1], d = v * v / u;
  return v < 0 ? f : d > u ? (e - i) * (e - i) + (r - o) * (r - o) : f - d;
}, Ft = function(e, r, a) {
  for (var n, i, o, s, l, u = 0, f = 0; f < a.length / 2; f++)
    if (n = a[f * 2], i = a[f * 2 + 1], f + 1 < a.length / 2 ? (o = a[(f + 1) * 2], s = a[(f + 1) * 2 + 1]) : (o = a[(f + 1 - a.length / 2) * 2], s = a[(f + 1 - a.length / 2) * 2 + 1]), !(n == e && o == e)) if (n >= e && e >= o || n <= e && e <= o)
      l = (e - n) / (o - n) * (s - i) + i, l > r && u++;
    else
      continue;
  return u % 2 !== 0;
}, vr = function(e, r, a, n, i, o, s, l, u) {
  var f = new Array(a.length), v;
  l[0] != null ? (v = Math.atan(l[1] / l[0]), l[0] < 0 ? v = v + Math.PI / 2 : v = -v - Math.PI / 2) : v = l;
  for (var d = Math.cos(-v), h = Math.sin(-v), c = 0; c < f.length / 2; c++)
    f[c * 2] = o / 2 * (a[c * 2] * d - a[c * 2 + 1] * h), f[c * 2 + 1] = s / 2 * (a[c * 2 + 1] * d + a[c * 2] * h), f[c * 2] += n, f[c * 2 + 1] += i;
  var p;
  if (u > 0) {
    var y = Xn(f, -u);
    p = Wn(y);
  } else
    p = f;
  return Ft(e, r, p);
}, rd = function(e, r, a, n, i, o, s, l) {
  for (var u = new Array(a.length * 2), f = 0; f < l.length; f++) {
    var v = l[f];
    u[f * 4 + 0] = v.startX, u[f * 4 + 1] = v.startY, u[f * 4 + 2] = v.stopX, u[f * 4 + 3] = v.stopY;
    var d = Math.pow(v.cx - e, 2) + Math.pow(v.cy - r, 2);
    if (d <= Math.pow(v.radius, 2))
      return !0;
  }
  return Ft(e, r, u);
}, Wn = function(e) {
  for (var r = new Array(e.length / 2), a, n, i, o, s, l, u, f, v = 0; v < e.length / 4; v++) {
    a = e[v * 4], n = e[v * 4 + 1], i = e[v * 4 + 2], o = e[v * 4 + 3], v < e.length / 4 - 1 ? (s = e[(v + 1) * 4], l = e[(v + 1) * 4 + 1], u = e[(v + 1) * 4 + 2], f = e[(v + 1) * 4 + 3]) : (s = e[0], l = e[1], u = e[2], f = e[3]);
    var d = wr(a, n, i, o, s, l, u, f, !0);
    r[v * 2] = d[0], r[v * 2 + 1] = d[1];
  }
  return r;
}, Xn = function(e, r) {
  for (var a = new Array(e.length * 2), n, i, o, s, l = 0; l < e.length / 2; l++) {
    n = e[l * 2], i = e[l * 2 + 1], l < e.length / 2 - 1 ? (o = e[(l + 1) * 2], s = e[(l + 1) * 2 + 1]) : (o = e[0], s = e[1]);
    var u = s - i, f = -(o - n), v = Math.sqrt(u * u + f * f), d = u / v, h = f / v;
    a[l * 4] = n + d * r, a[l * 4 + 1] = i + h * r, a[l * 4 + 2] = o + d * r, a[l * 4 + 3] = s + h * r;
  }
  return a;
}, ad = function(e, r, a, n, i, o) {
  var s = a - e, l = n - r;
  s /= i, l /= o;
  var u = Math.sqrt(s * s + l * l), f = u - 1;
  if (f < 0)
    return [];
  var v = f / u;
  return [(a - e) * v + e, (n - r) * v + r];
}, Ur = function(e, r, a, n, i, o, s) {
  return e -= i, r -= o, e /= a / 2 + s, r /= n / 2 + s, e * e + r * r <= 1;
}, Ra = function(e, r, a, n, i, o, s) {
  var l = [a - e, n - r], u = [e - i, r - o], f = l[0] * l[0] + l[1] * l[1], v = 2 * (u[0] * l[0] + u[1] * l[1]), d = u[0] * u[0] + u[1] * u[1] - s * s, h = v * v - 4 * f * d;
  if (h < 0)
    return [];
  var c = (-v + Math.sqrt(h)) / (2 * f), p = (-v - Math.sqrt(h)) / (2 * f), y = Math.min(c, p), g = Math.max(c, p), b = [];
  if (y >= 0 && y <= 1 && b.push(y), g >= 0 && g <= 1 && b.push(g), b.length === 0)
    return [];
  var m = b[0] * l[0] + e, w = b[0] * l[1] + r;
  if (b.length > 1) {
    if (b[0] == b[1])
      return [m, w];
    var x = b[1] * l[0] + e, S = b[1] * l[1] + r;
    return [m, w, x, S];
  } else
    return [m, w];
}, Gi = function(e, r, a) {
  return r <= e && e <= a || a <= e && e <= r ? e : e <= r && r <= a || a <= r && r <= e ? r : a;
}, wr = function(e, r, a, n, i, o, s, l, u) {
  var f = e - i, v = a - e, d = s - i, h = r - o, c = n - r, p = l - o, y = d * h - p * f, g = v * h - c * f, b = p * v - d * c;
  if (b !== 0) {
    var m = y / b, w = g / b, x = 1e-3, S = 0 - x, T = 1 + x;
    return S <= m && m <= T && S <= w && w <= T ? [e + m * v, r + m * c] : u ? [e + m * v, r + m * c] : [];
  } else
    return y === 0 || g === 0 ? Gi(e, a, s) === s ? [s, l] : Gi(e, a, i) === i ? [i, o] : Gi(i, s, a) === a ? [a, n] : [] : [];
}, nd = function(e, r, a, n, i) {
  var o = [], s = n / 2, l = i / 2, u = r, f = a;
  o.push({
    x: u + s * e[0],
    y: f + l * e[1]
  });
  for (var v = 1; v < e.length / 2; v++)
    o.push({
      x: u + s * e[v * 2],
      y: f + l * e[v * 2 + 1]
    });
  return o;
}, Ua = function(e, r, a, n, i, o, s, l) {
  var u = [], f, v = new Array(a.length), d = !0;
  o == null && (d = !1);
  var h;
  if (d) {
    for (var c = 0; c < v.length / 2; c++)
      v[c * 2] = a[c * 2] * o + n, v[c * 2 + 1] = a[c * 2 + 1] * s + i;
    if (l > 0) {
      var p = Xn(v, -l);
      h = Wn(p);
    } else
      h = v;
  } else
    h = a;
  for (var y, g, b, m, w = 0; w < h.length / 2; w++)
    y = h[w * 2], g = h[w * 2 + 1], w < h.length / 2 - 1 ? (b = h[(w + 1) * 2], m = h[(w + 1) * 2 + 1]) : (b = h[0], m = h[1]), f = wr(e, r, n, i, y, g, b, m), f.length !== 0 && u.push(f[0], f[1]);
  return u;
}, id = function(e, r, a, n, i, o, s, l, u) {
  var f = [], v, d = new Array(a.length * 2);
  u.forEach(function(b, m) {
    m === 0 ? (d[d.length - 2] = b.startX, d[d.length - 1] = b.startY) : (d[m * 4 - 2] = b.startX, d[m * 4 - 1] = b.startY), d[m * 4] = b.stopX, d[m * 4 + 1] = b.stopY, v = Ra(e, r, n, i, b.cx, b.cy, b.radius), v.length !== 0 && f.push(v[0], v[1]);
  });
  for (var h = 0; h < d.length / 4; h++)
    v = wr(e, r, n, i, d[h * 4], d[h * 4 + 1], d[h * 4 + 2], d[h * 4 + 3], !1), v.length !== 0 && f.push(v[0], v[1]);
  if (f.length > 2) {
    for (var c = [f[0], f[1]], p = Math.pow(c[0] - e, 2) + Math.pow(c[1] - r, 2), y = 1; y < f.length / 2; y++) {
      var g = Math.pow(f[y * 2] - e, 2) + Math.pow(f[y * 2 + 1] - r, 2);
      g <= p && (c[0] = f[y * 2], c[1] = f[y * 2 + 1], p = g);
    }
    return c;
  }
  return f;
}, dn = function(e, r, a) {
  var n = [e[0] - r[0], e[1] - r[1]], i = Math.sqrt(n[0] * n[0] + n[1] * n[1]), o = (i - a) / i;
  return o < 0 && (o = 1e-5), [r[0] + o * n[0], r[1] + o * n[1]];
}, Rt = function(e, r) {
  var a = jo(e, r);
  return a = Jf(a), a;
}, Jf = function(e) {
  for (var r, a, n = e.length / 2, i = 1 / 0, o = 1 / 0, s = -1 / 0, l = -1 / 0, u = 0; u < n; u++)
    r = e[2 * u], a = e[2 * u + 1], i = Math.min(i, r), s = Math.max(s, r), o = Math.min(o, a), l = Math.max(l, a);
  for (var f = 2 / (s - i), v = 2 / (l - o), d = 0; d < n; d++)
    r = e[2 * d] = e[2 * d] * f, a = e[2 * d + 1] = e[2 * d + 1] * v, i = Math.min(i, r), s = Math.max(s, r), o = Math.min(o, a), l = Math.max(l, a);
  if (o < -1)
    for (var h = 0; h < n; h++)
      a = e[2 * h + 1] = e[2 * h + 1] + (-1 - o);
  return e;
}, jo = function(e, r) {
  var a = 1 / e * 2 * Math.PI, n = e % 2 === 0 ? Math.PI / 2 + a / 2 : Math.PI / 2;
  n += r;
  for (var i = new Array(e * 2), o, s = 0; s < e; s++)
    o = s * a + n, i[2 * s] = Math.cos(o), i[2 * s + 1] = Math.sin(-o);
  return i;
}, Sr = function(e, r) {
  return Math.min(e / 4, r / 4, 8);
}, jf = function(e, r) {
  return Math.min(e / 10, r / 10, 8);
}, Ds = function() {
  return 8;
}, od = function(e, r, a) {
  return [e - 2 * r + a, 2 * (r - e), e];
}, es = function(e, r) {
  return {
    heightOffset: Math.min(15, 0.05 * r),
    widthOffset: Math.min(100, 0.25 * e),
    ctrlPtOffsetPct: 0.05
  };
}, ev = function(e, r, a, n, i, o, s) {
  var l = e.x1 - s - i, u = e.x2 + s - i, f = e.y1 - s - o, v = e.y2 + s - o;
  if (n) {
    var d = Math.cos(n), h = Math.sin(n), c = function(y, g) {
      return y = y - r, g = g - a, {
        x: y * d - g * h + r + i,
        y: y * h + g * d + a + o
      };
    };
    return [c(l, f), c(u, f), c(u, v), c(l, v)];
  } else
    return [{
      x: l + i,
      y: f + o
    }, {
      x: u + i,
      y: f + o
    }, {
      x: u + i,
      y: v + o
    }, {
      x: l + i,
      y: v + o
    }];
};
function Oa(t, e) {
  function r(v) {
    for (var d = [], h = 0; h < v.length; h++) {
      var c = v[h], p = v[(h + 1) % v.length], y = {
        x: p.x - c.x,
        y: p.y - c.y
      }, g = {
        x: -y.y,
        y: y.x
      }, b = Math.sqrt(g.x * g.x + g.y * g.y);
      d.push({
        x: g.x / b,
        y: g.y / b
      });
    }
    return d;
  }
  function a(v, d) {
    var h = 1 / 0, c = -1 / 0, p = kt(v), y;
    try {
      for (p.s(); !(y = p.n()).done; ) {
        var g = y.value, b = g.x * d.x + g.y * d.y;
        h = Math.min(h, b), c = Math.max(c, b);
      }
    } catch (m) {
      p.e(m);
    } finally {
      p.f();
    }
    return {
      min: h,
      max: c
    };
  }
  function n(v, d) {
    return !(v.max < d.min || d.max < v.min);
  }
  var i = [].concat(zn(r(t)), zn(r(e))), o = kt(i), s;
  try {
    for (o.s(); !(s = o.n()).done; ) {
      var l = s.value, u = a(t, l), f = a(e, l);
      if (!n(u, f))
        return !1;
    }
  } catch (v) {
    o.e(v);
  } finally {
    o.f();
  }
  return !0;
}
function sd(t, e, r, a) {
  function n(i, o, s) {
    return (s.y - i.y) * (o.x - i.x) > (o.y - i.y) * (s.x - i.x);
  }
  return n(t, r, a) !== n(e, r, a) && n(t, e, r) !== n(t, e, a);
}
function ld(t, e) {
  for (var r = !1, a = 0, n = e.length - 1; a < e.length; n = a++) {
    var i = e[a], o = e[n], s = i.y > t.y != o.y > t.y && t.x < (o.x - i.x) * (t.y - i.y) / (o.y - i.y) + i.x;
    s && (r = !r);
  }
  return r;
}
function ud(t, e, r) {
  if (ld(t, r))
    return !0;
  for (var a = 0; a < r.length; a++) {
    var n = r[a], i = r[(a + 1) % r.length];
    if (sd(t, e, n, i))
      return !0;
  }
  return !1;
}
var fd = xt({
  dampingFactor: 0.8,
  precision: 1e-6,
  iterations: 200,
  weight: function(e) {
    return 1;
  }
}), vd = {
  pageRank: function(e) {
    for (var r = fd(e), a = r.dampingFactor, n = r.precision, i = r.iterations, o = r.weight, s = this._private.cy, l = this.byGroup(), u = l.nodes, f = l.edges, v = u.length, d = v * v, h = f.length, c = new Array(d), p = new Array(v), y = (1 - a) / v, g = 0; g < v; g++) {
      for (var b = 0; b < v; b++) {
        var m = g * v + b;
        c[m] = 0;
      }
      p[g] = 0;
    }
    for (var w = 0; w < h; w++) {
      var x = f[w], S = x.data("source"), T = x.data("target");
      if (S !== T) {
        var M = u.indexOfId(S), O = u.indexOfId(T), P = o(x), B = O * v + M;
        c[B] += P, p[M] += P;
      }
    }
    for (var R = a / v + y, I = 0; I < v; I++)
      if (p[I] === 0)
        for (var E = 0; E < v; E++) {
          var C = E * v + I;
          c[C] = R;
        }
      else
        for (var A = 0; A < v; A++) {
          var D = A * v + I;
          c[D] = a * c[D] / p[I] + y;
        }
    for (var L = new Array(v), z = new Array(v), F, k = 0; k < v; k++)
      L[k] = 1;
    for (var U = 0; U < i; U++) {
      for (var Y = 0; Y < v; Y++)
        z[Y] = 0;
      for (var Z = 0; Z < v; Z++)
        for (var W = 0; W < v; W++) {
          var X = Z * v + W;
          z[Z] += c[X] * L[W];
        }
      Xc(z), F = L, L = z, z = F;
      for (var ee = 0, re = 0; re < v; re++) {
        var V = F[re] - L[re];
        ee += V * V;
      }
      if (ee < n)
        break;
    }
    var G = {
      rank: function(K) {
        return K = s.collection(K)[0], L[u.indexOf(K)];
      }
    };
    return G;
  }
  // pageRank
}, gl = xt({
  root: null,
  weight: function(e) {
    return 1;
  },
  directed: !1,
  alpha: 0
}), ua = {
  degreeCentralityNormalized: function(e) {
    e = gl(e);
    var r = this.cy(), a = this.nodes(), n = a.length;
    if (e.directed) {
      for (var f = {}, v = {}, d = 0, h = 0, c = 0; c < n; c++) {
        var p = a[c], y = p.id();
        e.root = p;
        var g = this.degreeCentrality(e);
        d < g.indegree && (d = g.indegree), h < g.outdegree && (h = g.outdegree), f[y] = g.indegree, v[y] = g.outdegree;
      }
      return {
        indegree: function(m) {
          return d == 0 ? 0 : (Ne(m) && (m = r.filter(m)), f[m.id()] / d);
        },
        outdegree: function(m) {
          return h === 0 ? 0 : (Ne(m) && (m = r.filter(m)), v[m.id()] / h);
        }
      };
    } else {
      for (var i = {}, o = 0, s = 0; s < n; s++) {
        var l = a[s];
        e.root = l;
        var u = this.degreeCentrality(e);
        o < u.degree && (o = u.degree), i[l.id()] = u.degree;
      }
      return {
        degree: function(m) {
          return o === 0 ? 0 : (Ne(m) && (m = r.filter(m)), i[m.id()] / o);
        }
      };
    }
  },
  // degreeCentralityNormalized
  // Implemented from the algorithm in Opsahl's paper
  // "Node centrality in weighted networks: Generalizing degree and shortest paths"
  // check the heading 2 "Degree"
  degreeCentrality: function(e) {
    e = gl(e);
    var r = this.cy(), a = this, n = e, i = n.root, o = n.weight, s = n.directed, l = n.alpha;
    if (i = r.collection(i)[0], s) {
      for (var h = i.connectedEdges(), c = h.filter(function(S) {
        return S.target().same(i) && a.has(S);
      }), p = h.filter(function(S) {
        return S.source().same(i) && a.has(S);
      }), y = c.length, g = p.length, b = 0, m = 0, w = 0; w < c.length; w++)
        b += o(c[w]);
      for (var x = 0; x < p.length; x++)
        m += o(p[x]);
      return {
        indegree: Math.pow(y, 1 - l) * Math.pow(b, l),
        outdegree: Math.pow(g, 1 - l) * Math.pow(m, l)
      };
    } else {
      for (var u = i.connectedEdges().intersection(a), f = u.length, v = 0, d = 0; d < u.length; d++)
        v += o(u[d]);
      return {
        degree: Math.pow(f, 1 - l) * Math.pow(v, l)
      };
    }
  }
  // degreeCentrality
};
ua.dc = ua.degreeCentrality;
ua.dcn = ua.degreeCentralityNormalised = ua.degreeCentralityNormalized;
var pl = xt({
  harmonic: !0,
  weight: function() {
    return 1;
  },
  directed: !1,
  root: null
}), fa = {
  closenessCentralityNormalized: function(e) {
    for (var r = pl(e), a = r.harmonic, n = r.weight, i = r.directed, o = this.cy(), s = {}, l = 0, u = this.nodes(), f = this.floydWarshall({
      weight: n,
      directed: i
    }), v = 0; v < u.length; v++) {
      for (var d = 0, h = u[v], c = 0; c < u.length; c++)
        if (v !== c) {
          var p = f.distance(h, u[c]);
          a ? d += 1 / p : d += p;
        }
      a || (d = 1 / d), l < d && (l = d), s[h.id()] = d;
    }
    return {
      closeness: function(g) {
        return l == 0 ? 0 : (Ne(g) ? g = o.filter(g)[0].id() : g = g.id(), s[g] / l);
      }
    };
  },
  // Implemented from pseudocode from wikipedia
  closenessCentrality: function(e) {
    var r = pl(e), a = r.root, n = r.weight, i = r.directed, o = r.harmonic;
    a = this.filter(a)[0];
    for (var s = this.dijkstra({
      root: a,
      weight: n,
      directed: i
    }), l = 0, u = this.nodes(), f = 0; f < u.length; f++) {
      var v = u[f];
      if (!v.same(a)) {
        var d = s.distanceTo(v);
        o ? l += 1 / d : l += d;
      }
    }
    return o ? l : 1 / l;
  }
  // closenessCentrality
};
fa.cc = fa.closenessCentrality;
fa.ccn = fa.closenessCentralityNormalised = fa.closenessCentralityNormalized;
var hd = xt({
  weight: null,
  directed: !1
}), ts = {
  // Implemented from the algorithm in the paper "On Variants of Shortest-Path Betweenness Centrality and their Generic Computation" by Ulrik Brandes
  betweennessCentrality: function(e) {
    for (var r = hd(e), a = r.directed, n = r.weight, i = n != null, o = this.cy(), s = this.nodes(), l = {}, u = {}, f = 0, v = {
      set: function(m, w) {
        u[m] = w, w > f && (f = w);
      },
      get: function(m) {
        return u[m];
      }
    }, d = 0; d < s.length; d++) {
      var h = s[d], c = h.id();
      a ? l[c] = h.outgoers().nodes() : l[c] = h.openNeighborhood().nodes(), v.set(c, 0);
    }
    for (var p = function() {
      for (var m = s[y].id(), w = [], x = {}, S = {}, T = {}, M = new tn(function(Z, W) {
        return T[Z] - T[W];
      }), O = 0; O < s.length; O++) {
        var P = s[O].id();
        x[P] = [], S[P] = 0, T[P] = 1 / 0;
      }
      for (S[m] = 1, T[m] = 0, M.push(m); !M.empty(); ) {
        var B = M.pop();
        if (w.push(B), i)
          for (var R = 0; R < l[B].length; R++) {
            var I = l[B][R], E = o.getElementById(B), C = void 0;
            E.edgesTo(I).length > 0 ? C = E.edgesTo(I)[0] : C = I.edgesTo(E)[0];
            var A = n(C);
            I = I.id(), T[I] > T[B] + A && (T[I] = T[B] + A, M.nodes.indexOf(I) < 0 ? M.push(I) : M.updateItem(I), S[I] = 0, x[I] = []), T[I] == T[B] + A && (S[I] = S[I] + S[B], x[I].push(B));
          }
        else
          for (var D = 0; D < l[B].length; D++) {
            var L = l[B][D].id();
            T[L] == 1 / 0 && (M.push(L), T[L] = T[B] + 1), T[L] == T[B] + 1 && (S[L] = S[L] + S[B], x[L].push(B));
          }
      }
      for (var z = {}, F = 0; F < s.length; F++)
        z[s[F].id()] = 0;
      for (; w.length > 0; ) {
        for (var k = w.pop(), U = 0; U < x[k].length; U++) {
          var Y = x[k][U];
          z[Y] = z[Y] + S[Y] / S[k] * (1 + z[k]);
        }
        k != s[y].id() && v.set(k, v.get(k) + z[k]);
      }
    }, y = 0; y < s.length; y++)
      p();
    var g = {
      betweenness: function(m) {
        var w = o.collection(m).id();
        return v.get(w);
      },
      betweennessNormalized: function(m) {
        if (f == 0)
          return 0;
        var w = o.collection(m).id();
        return v.get(w) / f;
      }
    };
    return g.betweennessNormalised = g.betweennessNormalized, g;
  }
  // betweennessCentrality
};
ts.bc = ts.betweennessCentrality;
var cd = xt({
  expandFactor: 2,
  // affects time of computation and cluster granularity to some extent: M * M
  inflateFactor: 2,
  // affects cluster granularity (the greater the value, the more clusters): M(i,j) / E(j)
  multFactor: 1,
  // optional self loops for each node. Use a neutral value to improve cluster computations.
  maxIterations: 20,
  // maximum number of iterations of the MCL algorithm in a single run
  attributes: [
    // attributes/features used to group nodes, ie. similarity values between nodes
    function(t) {
      return 1;
    }
  ]
}), dd = function(e) {
  return cd(e);
}, gd = function(e, r) {
  for (var a = 0, n = 0; n < r.length; n++)
    a += r[n](e);
  return a;
}, pd = function(e, r, a) {
  for (var n = 0; n < r; n++)
    e[n * r + n] = a;
}, tv = function(e, r) {
  for (var a, n = 0; n < r; n++) {
    a = 0;
    for (var i = 0; i < r; i++)
      a += e[i * r + n];
    for (var o = 0; o < r; o++)
      e[o * r + n] = e[o * r + n] / a;
  }
}, yd = function(e, r, a) {
  for (var n = new Array(a * a), i = 0; i < a; i++) {
    for (var o = 0; o < a; o++)
      n[i * a + o] = 0;
    for (var s = 0; s < a; s++)
      for (var l = 0; l < a; l++)
        n[i * a + l] += e[i * a + s] * r[s * a + l];
  }
  return n;
}, md = function(e, r, a) {
  for (var n = e.slice(0), i = 1; i < a; i++)
    e = yd(e, n, r);
  return e;
}, bd = function(e, r, a) {
  for (var n = new Array(r * r), i = 0; i < r * r; i++)
    n[i] = Math.pow(e[i], a);
  return tv(n, r), n;
}, wd = function(e, r, a, n) {
  for (var i = 0; i < a; i++) {
    var o = Math.round(e[i] * Math.pow(10, n)) / Math.pow(10, n), s = Math.round(r[i] * Math.pow(10, n)) / Math.pow(10, n);
    if (o !== s)
      return !1;
  }
  return !0;
}, Ed = function(e, r, a, n) {
  for (var i = [], o = 0; o < r; o++) {
    for (var s = [], l = 0; l < r; l++)
      Math.round(e[o * r + l] * 1e3) / 1e3 > 0 && s.push(a[l]);
    s.length !== 0 && i.push(n.collection(s));
  }
  return i;
}, xd = function(e) {
  var r = new fr();
  return e.filter(function(a) {
    var n = JSON.stringify(a.map(function(i) {
      return i.id();
    }));
    return r.has(n) ? !1 : (r.add(n), !0);
  });
}, yl = function(e) {
  for (var r = this.nodes(), a = this.edges(), n = this.cy(), i = dd(e), o = {}, s = 0; s < r.length; s++)
    o[r[s].id()] = s;
  for (var l = r.length, u = l * l, f = new Array(u), v, d = 0; d < u; d++)
    f[d] = 0;
  for (var h = 0; h < a.length; h++) {
    var c = a[h], p = o[c.source().id()], y = o[c.target().id()], g = gd(c, i.attributes);
    f[p * l + y] += g, f[y * l + p] += g;
  }
  pd(f, l, i.multFactor), tv(f, l);
  for (var b = !0, m = 0; b && m < i.maxIterations; )
    b = !1, v = md(f, l, i.expandFactor), f = bd(v, l, i.inflateFactor), wd(f, v, u, 4) || (b = !0), m++;
  var w = Ed(f, l, r, n);
  return w = xd(w), w;
}, Td = {
  markovClustering: yl,
  mcl: yl
}, Cd = function(e) {
  return e;
}, rv = function(e, r) {
  return Math.abs(r - e);
}, ml = function(e, r, a) {
  return e + rv(r, a);
}, bl = function(e, r, a) {
  return e + Math.pow(a - r, 2);
}, Sd = function(e) {
  return Math.sqrt(e);
}, Ad = function(e, r, a) {
  return Math.max(e, rv(r, a));
}, Ca = function(e, r, a, n, i) {
  for (var o = arguments.length > 5 && arguments[5] !== void 0 ? arguments[5] : Cd, s = n, l, u, f = 0; f < e; f++)
    l = r(f), u = a(f), s = i(s, l, u);
  return o(s);
}, ca = {
  euclidean: function(e, r, a) {
    return e >= 2 ? Ca(e, r, a, 0, bl, Sd) : Ca(e, r, a, 0, ml);
  },
  squaredEuclidean: function(e, r, a) {
    return Ca(e, r, a, 0, bl);
  },
  manhattan: function(e, r, a) {
    return Ca(e, r, a, 0, ml);
  },
  max: function(e, r, a) {
    return Ca(e, r, a, -1 / 0, Ad);
  }
};
ca["squared-euclidean"] = ca.squaredEuclidean;
ca.squaredeuclidean = ca.squaredEuclidean;
function oi(t, e, r, a, n, i) {
  var o;
  return ot(t) ? o = t : o = ca[t] || ca.euclidean, e === 0 && ot(t) ? o(n, i) : o(e, r, a, n, i);
}
var Dd = xt({
  k: 2,
  m: 2,
  sensitivityThreshold: 1e-4,
  distance: "euclidean",
  maxIterations: 10,
  attributes: [],
  testMode: !1,
  testCentroids: null
}), Ls = function(e) {
  return Dd(e);
}, Kn = function(e, r, a, n, i) {
  var o = i !== "kMedoids", s = o ? function(v) {
    return a[v];
  } : function(v) {
    return n[v](a);
  }, l = function(d) {
    return n[d](r);
  }, u = a, f = r;
  return oi(e, n.length, s, l, u, f);
}, Ui = function(e, r, a) {
  for (var n = a.length, i = new Array(n), o = new Array(n), s = new Array(r), l = null, u = 0; u < n; u++)
    i[u] = e.min(a[u]).value, o[u] = e.max(a[u]).value;
  for (var f = 0; f < r; f++) {
    l = [];
    for (var v = 0; v < n; v++)
      l[v] = Math.random() * (o[v] - i[v]) + i[v];
    s[f] = l;
  }
  return s;
}, av = function(e, r, a, n, i) {
  for (var o = 1 / 0, s = 0, l = 0; l < r.length; l++) {
    var u = Kn(a, e, r[l], n, i);
    u < o && (o = u, s = l);
  }
  return s;
}, nv = function(e, r, a) {
  for (var n = [], i = null, o = 0; o < r.length; o++)
    i = r[o], a[i.id()] === e && n.push(i);
  return n;
}, Ld = function(e, r, a) {
  return Math.abs(r - e) <= a;
}, Md = function(e, r, a) {
  for (var n = 0; n < e.length; n++)
    for (var i = 0; i < e[n].length; i++) {
      var o = Math.abs(e[n][i] - r[n][i]);
      if (o > a)
        return !1;
    }
  return !0;
}, Rd = function(e, r, a) {
  for (var n = 0; n < a; n++)
    if (e === r[n]) return !0;
  return !1;
}, wl = function(e, r) {
  var a = new Array(r);
  if (e.length < 50)
    for (var n = 0; n < r; n++) {
      for (var i = e[Math.floor(Math.random() * e.length)]; Rd(i, a, n); )
        i = e[Math.floor(Math.random() * e.length)];
      a[n] = i;
    }
  else
    for (var o = 0; o < r; o++)
      a[o] = e[Math.floor(Math.random() * e.length)];
  return a;
}, El = function(e, r, a) {
  for (var n = 0, i = 0; i < r.length; i++)
    n += Kn("manhattan", r[i], e, a, "kMedoids");
  return n;
}, Nd = function(e) {
  var r = this.cy(), a = this.nodes(), n = null, i = Ls(e), o = new Array(i.k), s = {}, l;
  i.testMode ? typeof i.testCentroids == "number" ? (i.testCentroids, l = Ui(a, i.k, i.attributes)) : gt(i.testCentroids) === "object" ? l = i.testCentroids : l = Ui(a, i.k, i.attributes) : l = Ui(a, i.k, i.attributes);
  for (var u = !0, f = 0; u && f < i.maxIterations; ) {
    for (var v = 0; v < a.length; v++)
      n = a[v], s[n.id()] = av(n, l, i.distance, i.attributes, "kMeans");
    u = !1;
    for (var d = 0; d < i.k; d++) {
      var h = nv(d, a, s);
      if (o[d] = h, h.length !== 0) {
        for (var c = i.attributes.length, p = l[d], y = new Array(c), g = new Array(c), b = 0; b < c; b++) {
          g[b] = 0;
          for (var m = 0; m < h.length; m++)
            n = h[m], g[b] += i.attributes[b](n);
          y[b] = g[b] / h.length, Ld(y[b], p[b], i.sensitivityThreshold) || (u = !0);
        }
        l[d] = y;
      }
    }
    f++;
  }
  return Array.from(o, function(w) {
    return r.collection(w);
  });
}, Pd = function(e) {
  var r = this.cy(), a = this.nodes(), n = null, i = Ls(e);
  i.k > a.length && at("kMedoids: k (".concat(i.k, ") cannot exceed the number of nodes (").concat(a.length, ")."));
  var o = new Array(i.k), s, l = {}, u, f = new Array(i.k);
  i.testMode ? typeof i.testCentroids == "number" || (gt(i.testCentroids) === "object" ? s = i.testCentroids : s = wl(a, i.k)) : s = wl(a, i.k);
  for (var v = !0, d = 0; v && d < i.maxIterations; ) {
    for (var h = 0; h < a.length; h++)
      n = a[h], l[n.id()] = av(n, s, i.distance, i.attributes, "kMedoids");
    v = !1;
    for (var c = 0; c < s.length; c++) {
      var p = nv(c, a, l);
      if (o[c] = p, p.length !== 0) {
        f[c] = El(s[c], p, i.attributes);
        for (var y = 0; y < p.length; y++)
          u = El(p[y], p, i.attributes), u < f[c] && (f[c] = u, s[c] = p[y], v = !0);
      }
    }
    d++;
  }
  return Array.from(o, function(g) {
    return r.collection(g);
  });
}, Od = function(e, r, a, n, i) {
  for (var o, s, l = 0; l < r.length; l++)
    for (var u = 0; u < e.length; u++)
      n[l][u] = Math.pow(a[l][u], i.m);
  for (var f = 0; f < e.length; f++)
    for (var v = 0; v < i.attributes.length; v++) {
      o = 0, s = 0;
      for (var d = 0; d < r.length; d++)
        o += n[d][f] * i.attributes[v](r[d]), s += n[d][f];
      e[f][v] = o / s;
    }
}, Id = function(e, r, a, n, i) {
  for (var o = 0; o < e.length; o++)
    r[o] = e[o].slice();
  for (var s, l, u, f = 2 / (i.m - 1), v = 0; v < a.length; v++)
    for (var d = 0; d < n.length; d++) {
      s = 0;
      for (var h = 0; h < a.length; h++)
        l = Kn(i.distance, n[d], a[v], i.attributes, "cmeans"), u = Kn(i.distance, n[d], a[h], i.attributes, "cmeans"), s += Math.pow(l / u, f);
      e[d][v] = 1 / s;
    }
}, Bd = function(e, r, a, n) {
  for (var i = new Array(a.k), o = 0; o < i.length; o++)
    i[o] = [];
  for (var s, l, u = 0; u < r.length; u++) {
    s = -1 / 0, l = -1;
    for (var f = 0; f < r[0].length; f++)
      r[u][f] > s && (s = r[u][f], l = f);
    i[l].push(e[u]);
  }
  for (var v = 0; v < i.length; v++)
    i[v] = n.collection(i[v]);
  return i;
}, xl = function(e) {
  var r = this.cy(), a = this.nodes(), n = Ls(e), i, o, s, l, u;
  l = new Array(a.length);
  for (var f = 0; f < a.length; f++)
    l[f] = new Array(n.k);
  s = new Array(a.length);
  for (var v = 0; v < a.length; v++)
    s[v] = new Array(n.k);
  for (var d = 0; d < a.length; d++) {
    for (var h = 0, c = 0; c < n.k; c++)
      s[d][c] = Math.random(), h += s[d][c];
    for (var p = 0; p < n.k; p++)
      s[d][p] = s[d][p] / h;
  }
  o = new Array(n.k);
  for (var y = 0; y < n.k; y++)
    o[y] = new Array(n.attributes.length);
  u = new Array(a.length);
  for (var g = 0; g < a.length; g++)
    u[g] = new Array(n.k);
  for (var b = !0, m = 0; b && m < n.maxIterations; )
    b = !1, Od(o, a, s, u, n), Id(s, l, o, a, n), Md(s, l, n.sensitivityThreshold) || (b = !0), m++;
  return i = Bd(a, s, n, r), {
    clusters: i,
    degreeOfMembership: s
  };
}, Fd = {
  kMeans: Nd,
  kMedoids: Pd,
  fuzzyCMeans: xl,
  fcm: xl
}, kd = xt({
  distance: "euclidean",
  // distance metric to compare nodes
  linkage: "min",
  // linkage criterion : how to determine the distance between clusters of nodes
  mode: "threshold",
  // mode:'threshold' => clusters must be threshold distance apart
  threshold: 1 / 0,
  // the distance threshold
  // mode:'dendrogram' => the nodes are organised as leaves in a tree (siblings are close), merging makes clusters
  addDendrogram: !1,
  // whether to add the dendrogram to the graph for viz
  dendrogramDepth: 0,
  // depth at which dendrogram branches are merged into the returned clusters
  attributes: []
  // array of attr functions
}), zd = {
  single: "min",
  complete: "max"
}, Vd = function(e) {
  var r = kd(e), a = zd[r.linkage];
  return a != null && (r.linkage = a), r;
}, Tl = function(e, r, a, n, i) {
  for (var o = 0, s = 1 / 0, l, u = i.attributes, f = function(O, P) {
    return oi(i.distance, u.length, function(B) {
      return u[B](O);
    }, function(B) {
      return u[B](P);
    }, O, P);
  }, v = 0; v < e.length; v++) {
    var d = e[v].key, h = a[d][n[d]];
    h < s && (o = d, s = h);
  }
  if (i.mode === "threshold" && s >= i.threshold || i.mode === "dendrogram" && e.length === 1)
    return !1;
  var c = r[o], p = r[n[o]], y;
  i.mode === "dendrogram" ? y = {
    left: c,
    right: p,
    key: c.key,
    size: c.size + p.size
  } : y = {
    value: c.value.concat(p.value),
    key: c.key,
    size: c.size + p.size
  }, e[c.index] = y, e.splice(p.index, 1), r[c.key] = y;
  for (var g = 0; g < e.length; g++) {
    var b = e[g];
    c.key === b.key ? l = 1 / 0 : i.linkage === "min" ? (l = a[c.key][b.key], a[c.key][b.key] > a[p.key][b.key] && (l = a[p.key][b.key])) : i.linkage === "max" ? (l = a[c.key][b.key], a[c.key][b.key] < a[p.key][b.key] && (l = a[p.key][b.key])) : i.linkage === "mean" ? l = (a[c.key][b.key] * c.size + a[p.key][b.key] * p.size) / (c.size + p.size) : i.mode === "dendrogram" ? l = f(b.value, c.value) : l = f(b.value[0], c.value[0]), a[c.key][b.key] = a[b.key][c.key] = l;
  }
  for (var m = 0; m < e.length; m++) {
    var w = e[m].key;
    if (n[w] === c.key || n[w] === p.key) {
      for (var x = w, S = 0; S < e.length; S++) {
        var T = e[S].key;
        a[w][T] < a[w][x] && (x = T);
      }
      n[w] = x;
    }
    e[m].index = m;
  }
  return c.key = p.key = c.index = p.index = null, !0;
}, oa = function(e, r, a) {
  e && (e.value ? r.push(e.value) : (e.left && oa(e.left, r), e.right && oa(e.right, r)));
}, rs = function(e, r) {
  if (!e) return "";
  if (e.left && e.right) {
    var a = rs(e.left, r), n = rs(e.right, r), i = r.add({
      group: "nodes",
      data: {
        id: a + "," + n
      }
    });
    return r.add({
      group: "edges",
      data: {
        source: a,
        target: i.id()
      }
    }), r.add({
      group: "edges",
      data: {
        source: n,
        target: i.id()
      }
    }), i.id();
  } else if (e.value)
    return e.value.id();
}, as = function(e, r, a) {
  if (!e) return [];
  var n = [], i = [], o = [];
  return r === 0 ? (e.left && oa(e.left, n), e.right && oa(e.right, i), o = n.concat(i), [a.collection(o)]) : r === 1 ? e.value ? [a.collection(e.value)] : (e.left && oa(e.left, n), e.right && oa(e.right, i), [a.collection(n), a.collection(i)]) : e.value ? [a.collection(e.value)] : (e.left && (n = as(e.left, r - 1, a)), e.right && (i = as(e.right, r - 1, a)), n.concat(i));
}, Cl = function(e) {
  var r = this.cy(), a = this.nodes();
  if (a.length === 0)
    return [];
  for (var n = Vd(e), i = n.attributes, o = function(m, w) {
    return oi(n.distance, i.length, function(x) {
      return i[x](m);
    }, function(x) {
      return i[x](w);
    }, m, w);
  }, s = [], l = [], u = [], f = [], v = 0; v < a.length; v++) {
    var d = {
      value: n.mode === "dendrogram" ? a[v] : [a[v]],
      key: v,
      index: v,
      size: 1
    };
    s[v] = d, f[v] = d, l[v] = [], u[v] = 0;
  }
  for (var h = 0; h < s.length; h++)
    for (var c = 0; c <= h; c++) {
      var p = void 0;
      n.mode === "dendrogram" ? p = h === c ? 1 / 0 : o(s[h].value, s[c].value) : p = h === c ? 1 / 0 : o(s[h].value[0], s[c].value[0]), l[h][c] = p, l[c][h] = p, p < l[h][u[h]] && (u[h] = c);
    }
  for (var y = Tl(s, f, l, u, n); y; )
    y = Tl(s, f, l, u, n);
  var g;
  return n.mode === "dendrogram" ? (g = as(s[0], n.dendrogramDepth, r), n.addDendrogram && rs(s[0], r)) : (g = new Array(s.length), s.forEach(function(b, m) {
    b.key = b.index = null, g[m] = r.collection(b.value);
  })), g;
}, Gd = {
  hierarchicalClustering: Cl,
  hca: Cl
}, Ud = xt({
  distance: "euclidean",
  // distance metric to compare attributes between two nodes
  preference: "median",
  // suitability of a data point to serve as an exemplar
  damping: 0.8,
  // damping factor between [0.5, 1)
  maxIterations: 1e3,
  // max number of iterations to run
  minIterations: 100,
  // min number of iterations to run in order for clustering to stop
  attributes: [
    // functions to quantify the similarity between any two points
    // e.g. node => node.data('weight')
  ]
}), Hd = function(e) {
  var r = Ud(e), a = r.damping, n = r.preference;
  0.5 <= a && a < 1 || at("Damping must range on [0.5, 1).  Got: ".concat(a));
  var i = ["median", "mean", "min", "max"];
  return i.some(function(o) {
    return o === n;
  }) || Te(n) || at("Preference must be one of [".concat(i.map(function(o) {
    return "'".concat(o, "'");
  }).join(", "), "] or a number.  Got: ").concat(n)), r;
}, qd = function(e, r, a, n) {
  var i = function(s, l) {
    return n[l](s);
  };
  return -oi(e, n.length, function(o) {
    return i(r, o);
  }, function(o) {
    return i(a, o);
  }, r, a);
}, Yd = function(e, r) {
  var a = null;
  return r === "median" ? a = Yc(e) : r === "mean" ? a = qc(e) : r === "min" ? a = Uc(e) : r === "max" ? a = Hc(e) : a = r, a;
}, Wd = function(e, r, a) {
  for (var n = [], i = 0; i < e; i++)
    r[i * e + i] + a[i * e + i] > 0 && n.push(i);
  return n;
}, Sl = function(e, r, a) {
  for (var n = [], i = 0; i < e; i++) {
    for (var o = -1, s = -1 / 0, l = 0; l < a.length; l++) {
      var u = a[l];
      r[i * e + u] > s && (o = u, s = r[i * e + u]);
    }
    o >= 0 && (n[i] = o);
  }
  for (var f = 0; f < a.length; f++)
    n[a[f]] = a[f];
  return n;
}, Xd = function(e, r, a) {
  for (var n = Sl(e, r, a), i = 0; i < a.length; i++) {
    for (var o = [], s = 0; s < n.length; s++)
      n[s] === a[i] && o.push(s);
    for (var l = -1, u = -1 / 0, f = 0; f < o.length; f++) {
      for (var v = 0, d = 0; d < o.length; d++)
        v += r[o[d] * e + o[f]];
      v > u && (l = f, u = v);
    }
    a[i] = o[l];
  }
  return n = Sl(e, r, a), n;
}, Al = function(e) {
  for (var r = this.cy(), a = this.nodes(), n = Hd(e), i = {}, o = 0; o < a.length; o++)
    i[a[o].id()] = o;
  var s, l, u, f, v, d;
  s = a.length, l = s * s, u = new Array(l);
  for (var h = 0; h < l; h++)
    u[h] = -1 / 0;
  for (var c = 0; c < s; c++)
    for (var p = 0; p < s; p++)
      c !== p && (u[c * s + p] = qd(n.distance, a[c], a[p], n.attributes));
  f = Yd(u, n.preference);
  for (var y = 0; y < s; y++)
    u[y * s + y] = f;
  v = new Array(l);
  for (var g = 0; g < l; g++)
    v[g] = 0;
  d = new Array(l);
  for (var b = 0; b < l; b++)
    d[b] = 0;
  for (var m = new Array(s), w = new Array(s), x = new Array(s), S = 0; S < s; S++)
    m[S] = 0, w[S] = 0, x[S] = 0;
  for (var T = new Array(s * n.minIterations), M = 0; M < T.length; M++)
    T[M] = 0;
  var O;
  for (O = 0; O < n.maxIterations; O++) {
    for (var P = 0; P < s; P++) {
      for (var B = -1 / 0, R = -1 / 0, I = -1, E = 0, C = 0; C < s; C++)
        m[C] = v[P * s + C], E = d[P * s + C] + u[P * s + C], E >= B ? (R = B, B = E, I = C) : E > R && (R = E);
      for (var A = 0; A < s; A++)
        v[P * s + A] = (1 - n.damping) * (u[P * s + A] - B) + n.damping * m[A];
      v[P * s + I] = (1 - n.damping) * (u[P * s + I] - R) + n.damping * m[I];
    }
    for (var D = 0; D < s; D++) {
      for (var L = 0, z = 0; z < s; z++)
        m[z] = d[z * s + D], w[z] = Math.max(0, v[z * s + D]), L += w[z];
      L -= w[D], w[D] = v[D * s + D], L += w[D];
      for (var F = 0; F < s; F++)
        d[F * s + D] = (1 - n.damping) * Math.min(0, L - w[F]) + n.damping * m[F];
      d[D * s + D] = (1 - n.damping) * (L - w[D]) + n.damping * m[D];
    }
    for (var k = 0, U = 0; U < s; U++) {
      var Y = d[U * s + U] + v[U * s + U] > 0 ? 1 : 0;
      T[O % n.minIterations * s + U] = Y, k += Y;
    }
    if (k > 0 && (O >= n.minIterations - 1 || O == n.maxIterations - 1)) {
      for (var Z = 0, W = 0; W < s; W++) {
        x[W] = 0;
        for (var X = 0; X < n.minIterations; X++)
          x[W] += T[X * s + W];
        (x[W] === 0 || x[W] === n.minIterations) && Z++;
      }
      if (Z === s)
        break;
    }
  }
  for (var ee = Wd(s, v, d), re = Xd(s, u, ee), V = {}, G = 0; G < ee.length; G++)
    V[ee[G]] = [];
  for (var H = 0; H < a.length; H++) {
    var K = i[a[H].id()], te = re[K];
    te != null && V[te].push(a[H]);
  }
  for (var ae = new Array(ee.length), me = 0; me < ee.length; me++)
    ae[me] = r.collection(V[ee[me]]);
  return ae;
}, Kd = {
  affinityPropagation: Al,
  ap: Al
}, $d = xt({
  root: void 0,
  directed: !1
}), _d = {
  hierholzer: function(e) {
    if (!Ye(e)) {
      var r = arguments;
      e = {
        root: r[0],
        directed: r[1]
      };
    }
    var a = $d(e), n = a.root, i = a.directed, o = this, s = !1, l, u, f;
    n && (f = Ne(n) ? this.filter(n)[0].id() : n[0].id());
    var v = {}, d = {}, h = o.edges().filter(function(S) {
      return o.has(S.source()) && o.has(S.target());
    });
    i ? o.forEach(function(S) {
      var T = S.id();
      if (S.isNode()) {
        var M = S.incomers().edges().intersection(h), O = S.outgoers().edges().intersection(h), P = M.length, B = O.length, R = P - B, I = B - P;
        R == 1 ? l ? s = !0 : l = T : I == 1 ? u ? s = !0 : u = T : (I > 1 || R > 1) && (s = !0), v[T] = [], O.forEach(function(E) {
          return v[T].push(E.id());
        });
      } else
        d[T] = [void 0, S.target().id()];
    }) : o.forEach(function(S) {
      var T = S.id();
      if (S.isNode()) {
        var M = S.connectedEdges().intersection(h), O = M.length + M.filter(function(P) {
          return P.isLoop();
        }).length;
        O % 2 && (l ? u ? s = !0 : u = T : l = T), v[T] = [], M.forEach(function(P) {
          return v[T].push(P.id());
        });
      } else
        d[T] = [S.source().id(), S.target().id()];
    });
    var c = {
      found: !1,
      trail: void 0
    };
    if (s) return c;
    if (u && l)
      if (i) {
        if (f && u != f)
          return c;
        f = u;
      } else {
        if (f && u != f && l != f)
          return c;
        f || (f = u);
      }
    else if (!f) {
      for (var p = 0; p < o.length; p++) {
        var y = o[p];
        if (y.isNode()) {
          var g = y.id();
          if (v[g].length) {
            f = g;
            break;
          }
          f || (f = g);
        }
      }
      if (!f) return c;
    }
    for (var b = function(T) {
      for (var M = T, O = [T], P, B, R; v[M].length; )
        P = v[M].shift(), B = d[P][0], R = d[P][1], M != R ? (v[R] = v[R].filter(function(I) {
          return I != P;
        }), M = R) : !i && M != B && (v[B] = v[B].filter(function(I) {
          return I != P;
        }), M = B), O.unshift(P), O.unshift(M);
      return O;
    }, m = [], w = b(f); w.length; )
      v[w[0]].length ? w = b(w.shift()).concat(w) : (m.unshift(o.getElementById(w.shift())), w.length && m.unshift(o.getElementById(w.shift())));
    for (var x in v)
      if (v[x].length)
        return c;
    return c.found = !0, c.trail = this.spawn(m, !0), c;
  }
}, gn = function() {
  var e = this, r = {}, a = 0, n = 0, i = [], o = [], s = {}, l = function(d, h) {
    for (var c = o.length - 1, p = [], y = e.spawn(); o[c].x != d || o[c].y != h; )
      p.push(o.pop().edge), c--;
    p.push(o.pop().edge), p.forEach(function(g) {
      var b = g.connectedNodes().intersection(e);
      y.merge(g), b.forEach(function(m) {
        var w = m.id(), x = m.connectedEdges().intersection(e);
        y.merge(m), r[w].cutVertex ? y.merge(x.filter(function(S) {
          return S.isLoop();
        })) : y.merge(x);
      });
    }), i.push(y);
  }, u = function(d, h, c) {
    d === c && (n += 1), r[h] = {
      id: a,
      low: a++,
      cutVertex: !1
    };
    var p = e.getElementById(h).connectedEdges().intersection(e);
    if (p.size() === 0)
      i.push(e.spawn(e.getElementById(h)));
    else {
      var y, g, b, m;
      p.forEach(function(w) {
        y = w.source().id(), g = w.target().id(), b = y === h ? g : y, b !== c && (m = w.id(), s[m] || (s[m] = !0, o.push({
          x: h,
          y: b,
          edge: w
        })), b in r ? r[h].low = Math.min(r[h].low, r[b].id) : (u(d, b, h), r[h].low = Math.min(r[h].low, r[b].low), r[h].id <= r[b].low && (r[h].cutVertex = !0, l(h, b))));
      });
    }
  };
  e.forEach(function(v) {
    if (v.isNode()) {
      var d = v.id();
      d in r || (n = 0, u(d, d), r[d].cutVertex = n > 1);
    }
  });
  var f = Object.keys(r).filter(function(v) {
    return r[v].cutVertex;
  }).map(function(v) {
    return e.getElementById(v);
  });
  return {
    cut: e.spawn(f),
    components: i
  };
}, Zd = {
  hopcroftTarjanBiconnected: gn,
  htbc: gn,
  htb: gn,
  hopcroftTarjanBiconnectedComponents: gn
}, pn = function() {
  var e = this, r = {}, a = 0, n = [], i = [], o = e.spawn(e), s = function(u) {
    i.push(u), r[u] = {
      index: a,
      low: a++,
      explored: !1
    };
    var f = e.getElementById(u).connectedEdges().intersection(e);
    if (f.forEach(function(p) {
      var y = p.target().id();
      y !== u && (y in r || s(y), r[y].explored || (r[u].low = Math.min(r[u].low, r[y].low)));
    }), r[u].index === r[u].low) {
      for (var v = e.spawn(); ; ) {
        var d = i.pop();
        if (v.merge(e.getElementById(d)), r[d].low = r[u].index, r[d].explored = !0, d === u)
          break;
      }
      var h = v.edgesWith(v), c = v.merge(h);
      n.push(c), o = o.difference(c);
    }
  };
  return e.forEach(function(l) {
    if (l.isNode()) {
      var u = l.id();
      u in r || s(u);
    }
  }), {
    cut: o,
    components: n
  };
}, Qd = {
  tarjanStronglyConnected: pn,
  tsc: pn,
  tscc: pn,
  tarjanStronglyConnectedComponents: pn
}, iv = {};
[Va, Mc, Rc, Pc, Ic, Fc, Vc, vd, ua, fa, ts, Td, Fd, Gd, Kd, _d, Zd, Qd].forEach(function(t) {
  Ie(iv, t);
});
var ov = 0, sv = 1, lv = 2, Jt = function(e) {
  if (!(this instanceof Jt)) return new Jt(e);
  this.id = "Thenable/1.0.7", this.state = ov, this.fulfillValue = void 0, this.rejectReason = void 0, this.onFulfilled = [], this.onRejected = [], this.proxy = {
    then: this.then.bind(this)
  }, typeof e == "function" && e.call(this, this.fulfill.bind(this), this.reject.bind(this));
};
Jt.prototype = {
  /*  promise resolving methods  */
  fulfill: function(e) {
    return Dl(this, sv, "fulfillValue", e);
  },
  reject: function(e) {
    return Dl(this, lv, "rejectReason", e);
  },
  /*  "The then Method" [Promises/A+ 1.1, 1.2, 2.2]  */
  then: function(e, r) {
    var a = this, n = new Jt();
    return a.onFulfilled.push(Ml(e, n, "fulfill")), a.onRejected.push(Ml(r, n, "reject")), uv(a), n.proxy;
  }
};
var Dl = function(e, r, a, n) {
  return e.state === ov && (e.state = r, e[a] = n, uv(e)), e;
}, uv = function(e) {
  e.state === sv ? Ll(e, "onFulfilled", e.fulfillValue) : e.state === lv && Ll(e, "onRejected", e.rejectReason);
}, Ll = function(e, r, a) {
  if (e[r].length !== 0) {
    var n = e[r];
    e[r] = [];
    var i = function() {
      for (var s = 0; s < n.length; s++) n[s](a);
    };
    typeof setImmediate == "function" ? setImmediate(i) : setTimeout(i, 0);
  }
}, Ml = function(e, r, a) {
  return function(n) {
    if (typeof e != "function")
      r[a].call(r, n);
    else {
      var i;
      try {
        i = e(n);
      } catch (o) {
        r.reject(o);
        return;
      }
      fv(r, i);
    }
  };
}, fv = function(e, r) {
  if (e === r || e.proxy === r) {
    e.reject(new TypeError("cannot resolve promise with itself"));
    return;
  }
  var a;
  if (gt(r) === "object" && r !== null || typeof r == "function")
    try {
      a = r.then;
    } catch (i) {
      e.reject(i);
      return;
    }
  if (typeof a == "function") {
    var n = !1;
    try {
      a.call(
        r,
        /*  resolvePromise  */
        /*  [Promises/A+ 2.3.3.3.1]  */
        function(i) {
          n || (n = !0, i === r ? e.reject(new TypeError("circular thenable chain")) : fv(e, i));
        },
        /*  rejectPromise  */
        /*  [Promises/A+ 2.3.3.3.2]  */
        function(i) {
          n || (n = !0, e.reject(i));
        }
      );
    } catch (i) {
      n || e.reject(i);
    }
    return;
  }
  e.fulfill(r);
};
Jt.all = function(t) {
  return new Jt(function(e, r) {
    for (var a = new Array(t.length), n = 0, i = function(l, u) {
      a[l] = u, n++, n === t.length && e(a);
    }, o = 0; o < t.length; o++)
      (function(s) {
        var l = t[s], u = l != null && l.then != null;
        if (u)
          l.then(function(v) {
            i(s, v);
          }, function(v) {
            r(v);
          });
        else {
          var f = l;
          i(s, f);
        }
      })(o);
  });
};
Jt.resolve = function(t) {
  return new Jt(function(e, r) {
    e(t);
  });
};
Jt.reject = function(t) {
  return new Jt(function(e, r) {
    r(t);
  });
};
var ga = typeof Promise < "u" ? Promise : Jt, ns = function(e, r, a) {
  var n = bs(e), i = !n, o = this._private = Ie({
    duration: 1e3
  }, r, a);
  if (o.target = e, o.style = o.style || o.css, o.started = !1, o.playing = !1, o.hooked = !1, o.applying = !1, o.progress = 0, o.completes = [], o.frames = [], o.complete && ot(o.complete) && o.completes.push(o.complete), i) {
    var s = e.position();
    o.startPosition = o.startPosition || {
      x: s.x,
      y: s.y
    }, o.startStyle = o.startStyle || e.cy().style().getAnimationStartStyle(e, o.style);
  }
  if (n) {
    var l = e.pan();
    o.startPan = {
      x: l.x,
      y: l.y
    }, o.startZoom = e.zoom();
  }
  this.length = 1, this[0] = this;
}, Yr = ns.prototype;
Ie(Yr, {
  instanceString: function() {
    return "animation";
  },
  hook: function() {
    var e = this._private;
    if (!e.hooked) {
      var r, a = e.target._private.animation;
      e.queue ? r = a.queue : r = a.current, r.push(this), Vt(e.target) && e.target.cy().addToAnimationPool(e.target), e.hooked = !0;
    }
    return this;
  },
  play: function() {
    var e = this._private;
    return e.progress === 1 && (e.progress = 0), e.playing = !0, e.started = !1, e.stopped = !1, this.hook(), this;
  },
  playing: function() {
    return this._private.playing;
  },
  apply: function() {
    var e = this._private;
    return e.applying = !0, e.started = !1, e.stopped = !1, this.hook(), this;
  },
  applying: function() {
    return this._private.applying;
  },
  pause: function() {
    var e = this._private;
    return e.playing = !1, e.started = !1, this;
  },
  stop: function() {
    var e = this._private;
    return e.playing = !1, e.started = !1, e.stopped = !0, this;
  },
  rewind: function() {
    return this.progress(0);
  },
  fastforward: function() {
    return this.progress(1);
  },
  time: function(e) {
    var r = this._private;
    return e === void 0 ? r.progress * r.duration : this.progress(e / r.duration);
  },
  progress: function(e) {
    var r = this._private, a = r.playing;
    return e === void 0 ? r.progress : (a && this.pause(), r.progress = e, r.started = !1, a && this.play(), this);
  },
  completed: function() {
    return this._private.progress === 1;
  },
  reverse: function() {
    var e = this._private, r = e.playing;
    r && this.pause(), e.progress = 1 - e.progress, e.started = !1;
    var a = function(u, f) {
      var v = e[u];
      v != null && (e[u] = e[f], e[f] = v);
    };
    if (a("zoom", "startZoom"), a("pan", "startPan"), a("position", "startPosition"), e.style)
      for (var n = 0; n < e.style.length; n++) {
        var i = e.style[n], o = i.name, s = e.startStyle[o];
        e.startStyle[o] = i, e.style[n] = s;
      }
    return r && this.play(), this;
  },
  promise: function(e) {
    var r = this._private, a;
    switch (e) {
      case "frame":
        a = r.frames;
        break;
      default:
      case "complete":
      case "completed":
        a = r.completes;
    }
    return new ga(function(n, i) {
      a.push(function() {
        n();
      });
    });
  }
});
Yr.complete = Yr.completed;
Yr.run = Yr.play;
Yr.running = Yr.playing;
var Jd = {
  animated: function() {
    return function() {
      var r = this, a = r.length !== void 0, n = a ? r : [r], i = this._private.cy || this;
      if (!i.styleEnabled())
        return !1;
      var o = n[0];
      if (o)
        return o._private.animation.current.length > 0;
    };
  },
  // animated
  clearQueue: function() {
    return function() {
      var r = this, a = r.length !== void 0, n = a ? r : [r], i = this._private.cy || this;
      if (!i.styleEnabled())
        return this;
      for (var o = 0; o < n.length; o++) {
        var s = n[o];
        s._private.animation.queue = [];
      }
      return this;
    };
  },
  // clearQueue
  delay: function() {
    return function(r, a) {
      var n = this._private.cy || this;
      return n.styleEnabled() ? this.animate({
        delay: r,
        duration: r,
        complete: a
      }) : this;
    };
  },
  // delay
  delayAnimation: function() {
    return function(r, a) {
      var n = this._private.cy || this;
      return n.styleEnabled() ? this.animation({
        delay: r,
        duration: r,
        complete: a
      }) : this;
    };
  },
  // delay
  animation: function() {
    return function(r, a) {
      var n = this, i = n.length !== void 0, o = i ? n : [n], s = this._private.cy || this, l = !i, u = !l;
      if (!s.styleEnabled())
        return this;
      var f = s.style();
      r = Ie({}, r, a);
      var v = Object.keys(r).length === 0;
      if (v)
        return new ns(o[0], r);
      switch (r.duration === void 0 && (r.duration = 400), r.duration) {
        case "slow":
          r.duration = 600;
          break;
        case "fast":
          r.duration = 200;
          break;
      }
      if (u && (r.style = f.getPropsList(r.style || r.css), r.css = void 0), u && r.renderedPosition != null) {
        var d = r.renderedPosition, h = s.pan(), c = s.zoom();
        r.position = qf(d, c, h);
      }
      if (l && r.panBy != null) {
        var p = r.panBy, y = s.pan();
        r.pan = {
          x: y.x + p.x,
          y: y.y + p.y
        };
      }
      var g = r.center || r.centre;
      if (l && g != null) {
        var b = s.getCenterPan(g.eles, r.zoom);
        b != null && (r.pan = b);
      }
      if (l && r.fit != null) {
        var m = r.fit, w = s.getFitViewport(m.eles || m.boundingBox, m.padding);
        w != null && (r.pan = w.pan, r.zoom = w.zoom);
      }
      if (l && Ye(r.zoom)) {
        var x = s.getZoomedViewport(r.zoom);
        x != null ? (x.zoomed && (r.zoom = x.zoom), x.panned && (r.pan = x.pan)) : r.zoom = null;
      }
      return new ns(o[0], r);
    };
  },
  // animate
  animate: function() {
    return function(r, a) {
      var n = this, i = n.length !== void 0, o = i ? n : [n], s = this._private.cy || this;
      if (!s.styleEnabled())
        return this;
      a && (r = Ie({}, r, a));
      for (var l = 0; l < o.length; l++) {
        var u = o[l], f = u.animated() && (r.queue === void 0 || r.queue), v = u.animation(r, f ? {
          queue: !0
        } : void 0);
        v.play();
      }
      return this;
    };
  },
  // animate
  stop: function() {
    return function(r, a) {
      var n = this, i = n.length !== void 0, o = i ? n : [n], s = this._private.cy || this;
      if (!s.styleEnabled())
        return this;
      for (var l = 0; l < o.length; l++) {
        for (var u = o[l], f = u._private, v = f.animation.current, d = 0; d < v.length; d++) {
          var h = v[d], c = h._private;
          a && (c.duration = 0);
        }
        r && (f.animation.queue = []), a || (f.animation.current = []);
      }
      return s.notify("draw"), this;
    };
  }
  // stop
}, Hi, Rl;
function si() {
  if (Rl) return Hi;
  Rl = 1;
  var t = Array.isArray;
  return Hi = t, Hi;
}
var qi, Nl;
function jd() {
  if (Nl) return qi;
  Nl = 1;
  var t = si(), e = ja(), r = /\.|\[(?:[^[\]]*|(["'])(?:(?!\1)[^\\]|\\.)*?\1)\]/, a = /^\w*$/;
  function n(i, o) {
    if (t(i))
      return !1;
    var s = typeof i;
    return s == "number" || s == "symbol" || s == "boolean" || i == null || e(i) ? !0 : a.test(i) || !r.test(i) || o != null && i in Object(o);
  }
  return qi = n, qi;
}
var Yi, Pl;
function eg() {
  if (Pl) return Yi;
  Pl = 1;
  var t = If(), e = Ja(), r = "[object AsyncFunction]", a = "[object Function]", n = "[object GeneratorFunction]", i = "[object Proxy]";
  function o(s) {
    if (!e(s))
      return !1;
    var l = t(s);
    return l == a || l == n || l == r || l == i;
  }
  return Yi = o, Yi;
}
var Wi, Ol;
function tg() {
  if (Ol) return Wi;
  Ol = 1;
  var t = ai(), e = t["__core-js_shared__"];
  return Wi = e, Wi;
}
var Xi, Il;
function rg() {
  if (Il) return Xi;
  Il = 1;
  var t = tg(), e = (function() {
    var a = /[^.]+$/.exec(t && t.keys && t.keys.IE_PROTO || "");
    return a ? "Symbol(src)_1." + a : "";
  })();
  function r(a) {
    return !!e && e in a;
  }
  return Xi = r, Xi;
}
var Ki, Bl;
function ag() {
  if (Bl) return Ki;
  Bl = 1;
  var t = Function.prototype, e = t.toString;
  function r(a) {
    if (a != null) {
      try {
        return e.call(a);
      } catch {
      }
      try {
        return a + "";
      } catch {
      }
    }
    return "";
  }
  return Ki = r, Ki;
}
var $i, Fl;
function ng() {
  if (Fl) return $i;
  Fl = 1;
  var t = eg(), e = rg(), r = Ja(), a = ag(), n = /[\\^$.*+?()[\]{}|]/g, i = /^\[object .+?Constructor\]$/, o = Function.prototype, s = Object.prototype, l = o.toString, u = s.hasOwnProperty, f = RegExp(
    "^" + l.call(u).replace(n, "\\$&").replace(/hasOwnProperty|(function).*?(?=\\\()| for .+?(?=\\\])/g, "$1.*?") + "$"
  );
  function v(d) {
    if (!r(d) || e(d))
      return !1;
    var h = t(d) ? f : i;
    return h.test(a(d));
  }
  return $i = v, $i;
}
var _i, kl;
function ig() {
  if (kl) return _i;
  kl = 1;
  function t(e, r) {
    return e?.[r];
  }
  return _i = t, _i;
}
var Zi, zl;
function Ms() {
  if (zl) return Zi;
  zl = 1;
  var t = ng(), e = ig();
  function r(a, n) {
    var i = e(a, n);
    return t(i) ? i : void 0;
  }
  return Zi = r, Zi;
}
var Qi, Vl;
function li() {
  if (Vl) return Qi;
  Vl = 1;
  var t = Ms(), e = t(Object, "create");
  return Qi = e, Qi;
}
var Ji, Gl;
function og() {
  if (Gl) return Ji;
  Gl = 1;
  var t = li();
  function e() {
    this.__data__ = t ? t(null) : {}, this.size = 0;
  }
  return Ji = e, Ji;
}
var ji, Ul;
function sg() {
  if (Ul) return ji;
  Ul = 1;
  function t(e) {
    var r = this.has(e) && delete this.__data__[e];
    return this.size -= r ? 1 : 0, r;
  }
  return ji = t, ji;
}
var eo, Hl;
function lg() {
  if (Hl) return eo;
  Hl = 1;
  var t = li(), e = "__lodash_hash_undefined__", r = Object.prototype, a = r.hasOwnProperty;
  function n(i) {
    var o = this.__data__;
    if (t) {
      var s = o[i];
      return s === e ? void 0 : s;
    }
    return a.call(o, i) ? o[i] : void 0;
  }
  return eo = n, eo;
}
var to, ql;
function ug() {
  if (ql) return to;
  ql = 1;
  var t = li(), e = Object.prototype, r = e.hasOwnProperty;
  function a(n) {
    var i = this.__data__;
    return t ? i[n] !== void 0 : r.call(i, n);
  }
  return to = a, to;
}
var ro, Yl;
function fg() {
  if (Yl) return ro;
  Yl = 1;
  var t = li(), e = "__lodash_hash_undefined__";
  function r(a, n) {
    var i = this.__data__;
    return this.size += this.has(a) ? 0 : 1, i[a] = t && n === void 0 ? e : n, this;
  }
  return ro = r, ro;
}
var ao, Wl;
function vg() {
  if (Wl) return ao;
  Wl = 1;
  var t = og(), e = sg(), r = lg(), a = ug(), n = fg();
  function i(o) {
    var s = -1, l = o == null ? 0 : o.length;
    for (this.clear(); ++s < l; ) {
      var u = o[s];
      this.set(u[0], u[1]);
    }
  }
  return i.prototype.clear = t, i.prototype.delete = e, i.prototype.get = r, i.prototype.has = a, i.prototype.set = n, ao = i, ao;
}
var no, Xl;
function hg() {
  if (Xl) return no;
  Xl = 1;
  function t() {
    this.__data__ = [], this.size = 0;
  }
  return no = t, no;
}
var io, Kl;
function vv() {
  if (Kl) return io;
  Kl = 1;
  function t(e, r) {
    return e === r || e !== e && r !== r;
  }
  return io = t, io;
}
var oo, $l;
function ui() {
  if ($l) return oo;
  $l = 1;
  var t = vv();
  function e(r, a) {
    for (var n = r.length; n--; )
      if (t(r[n][0], a))
        return n;
    return -1;
  }
  return oo = e, oo;
}
var so, _l;
function cg() {
  if (_l) return so;
  _l = 1;
  var t = ui(), e = Array.prototype, r = e.splice;
  function a(n) {
    var i = this.__data__, o = t(i, n);
    if (o < 0)
      return !1;
    var s = i.length - 1;
    return o == s ? i.pop() : r.call(i, o, 1), --this.size, !0;
  }
  return so = a, so;
}
var lo, Zl;
function dg() {
  if (Zl) return lo;
  Zl = 1;
  var t = ui();
  function e(r) {
    var a = this.__data__, n = t(a, r);
    return n < 0 ? void 0 : a[n][1];
  }
  return lo = e, lo;
}
var uo, Ql;
function gg() {
  if (Ql) return uo;
  Ql = 1;
  var t = ui();
  function e(r) {
    return t(this.__data__, r) > -1;
  }
  return uo = e, uo;
}
var fo, Jl;
function pg() {
  if (Jl) return fo;
  Jl = 1;
  var t = ui();
  function e(r, a) {
    var n = this.__data__, i = t(n, r);
    return i < 0 ? (++this.size, n.push([r, a])) : n[i][1] = a, this;
  }
  return fo = e, fo;
}
var vo, jl;
function yg() {
  if (jl) return vo;
  jl = 1;
  var t = hg(), e = cg(), r = dg(), a = gg(), n = pg();
  function i(o) {
    var s = -1, l = o == null ? 0 : o.length;
    for (this.clear(); ++s < l; ) {
      var u = o[s];
      this.set(u[0], u[1]);
    }
  }
  return i.prototype.clear = t, i.prototype.delete = e, i.prototype.get = r, i.prototype.has = a, i.prototype.set = n, vo = i, vo;
}
var ho, eu;
function mg() {
  if (eu) return ho;
  eu = 1;
  var t = Ms(), e = ai(), r = t(e, "Map");
  return ho = r, ho;
}
var co, tu;
function bg() {
  if (tu) return co;
  tu = 1;
  var t = vg(), e = yg(), r = mg();
  function a() {
    this.size = 0, this.__data__ = {
      hash: new t(),
      map: new (r || e)(),
      string: new t()
    };
  }
  return co = a, co;
}
var go, ru;
function wg() {
  if (ru) return go;
  ru = 1;
  function t(e) {
    var r = typeof e;
    return r == "string" || r == "number" || r == "symbol" || r == "boolean" ? e !== "__proto__" : e === null;
  }
  return go = t, go;
}
var po, au;
function fi() {
  if (au) return po;
  au = 1;
  var t = wg();
  function e(r, a) {
    var n = r.__data__;
    return t(a) ? n[typeof a == "string" ? "string" : "hash"] : n.map;
  }
  return po = e, po;
}
var yo, nu;
function Eg() {
  if (nu) return yo;
  nu = 1;
  var t = fi();
  function e(r) {
    var a = t(this, r).delete(r);
    return this.size -= a ? 1 : 0, a;
  }
  return yo = e, yo;
}
var mo, iu;
function xg() {
  if (iu) return mo;
  iu = 1;
  var t = fi();
  function e(r) {
    return t(this, r).get(r);
  }
  return mo = e, mo;
}
var bo, ou;
function Tg() {
  if (ou) return bo;
  ou = 1;
  var t = fi();
  function e(r) {
    return t(this, r).has(r);
  }
  return bo = e, bo;
}
var wo, su;
function Cg() {
  if (su) return wo;
  su = 1;
  var t = fi();
  function e(r, a) {
    var n = t(this, r), i = n.size;
    return n.set(r, a), this.size += n.size == i ? 0 : 1, this;
  }
  return wo = e, wo;
}
var Eo, lu;
function Sg() {
  if (lu) return Eo;
  lu = 1;
  var t = bg(), e = Eg(), r = xg(), a = Tg(), n = Cg();
  function i(o) {
    var s = -1, l = o == null ? 0 : o.length;
    for (this.clear(); ++s < l; ) {
      var u = o[s];
      this.set(u[0], u[1]);
    }
  }
  return i.prototype.clear = t, i.prototype.delete = e, i.prototype.get = r, i.prototype.has = a, i.prototype.set = n, Eo = i, Eo;
}
var xo, uu;
function Ag() {
  if (uu) return xo;
  uu = 1;
  var t = Sg(), e = "Expected a function";
  function r(a, n) {
    if (typeof a != "function" || n != null && typeof n != "function")
      throw new TypeError(e);
    var i = function() {
      var o = arguments, s = n ? n.apply(this, o) : o[0], l = i.cache;
      if (l.has(s))
        return l.get(s);
      var u = a.apply(this, o);
      return i.cache = l.set(s, u) || l, u;
    };
    return i.cache = new (r.Cache || t)(), i;
  }
  return r.Cache = t, xo = r, xo;
}
var To, fu;
function Dg() {
  if (fu) return To;
  fu = 1;
  var t = Ag(), e = 500;
  function r(a) {
    var n = t(a, function(o) {
      return i.size === e && i.clear(), o;
    }), i = n.cache;
    return n;
  }
  return To = r, To;
}
var Co, vu;
function hv() {
  if (vu) return Co;
  vu = 1;
  var t = Dg(), e = /[^.[\]]+|\[(?:(-?\d+(?:\.\d+)?)|(["'])((?:(?!\2)[^\\]|\\.)*?)\2)\]|(?=(?:\.|\[\])(?:\.|\[\]|$))/g, r = /\\(\\)?/g, a = t(function(n) {
    var i = [];
    return n.charCodeAt(0) === 46 && i.push(""), n.replace(e, function(o, s, l, u) {
      i.push(l ? u.replace(r, "$1") : s || o);
    }), i;
  });
  return Co = a, Co;
}
var So, hu;
function cv() {
  if (hu) return So;
  hu = 1;
  function t(e, r) {
    for (var a = -1, n = e == null ? 0 : e.length, i = Array(n); ++a < n; )
      i[a] = r(e[a], a, e);
    return i;
  }
  return So = t, So;
}
var Ao, cu;
function Lg() {
  if (cu) return Ao;
  cu = 1;
  var t = Es(), e = cv(), r = si(), a = ja(), n = t ? t.prototype : void 0, i = n ? n.toString : void 0;
  function o(s) {
    if (typeof s == "string")
      return s;
    if (r(s))
      return e(s, o) + "";
    if (a(s))
      return i ? i.call(s) : "";
    var l = s + "";
    return l == "0" && 1 / s == -1 / 0 ? "-0" : l;
  }
  return Ao = o, Ao;
}
var Do, du;
function dv() {
  if (du) return Do;
  du = 1;
  var t = Lg();
  function e(r) {
    return r == null ? "" : t(r);
  }
  return Do = e, Do;
}
var Lo, gu;
function gv() {
  if (gu) return Lo;
  gu = 1;
  var t = si(), e = jd(), r = hv(), a = dv();
  function n(i, o) {
    return t(i) ? i : e(i, o) ? [i] : r(a(i));
  }
  return Lo = n, Lo;
}
var Mo, pu;
function Rs() {
  if (pu) return Mo;
  pu = 1;
  var t = ja();
  function e(r) {
    if (typeof r == "string" || t(r))
      return r;
    var a = r + "";
    return a == "0" && 1 / r == -1 / 0 ? "-0" : a;
  }
  return Mo = e, Mo;
}
var Ro, yu;
function Mg() {
  if (yu) return Ro;
  yu = 1;
  var t = gv(), e = Rs();
  function r(a, n) {
    n = t(n, a);
    for (var i = 0, o = n.length; a != null && i < o; )
      a = a[e(n[i++])];
    return i && i == o ? a : void 0;
  }
  return Ro = r, Ro;
}
var No, mu;
function Rg() {
  if (mu) return No;
  mu = 1;
  var t = Mg();
  function e(r, a, n) {
    var i = r == null ? void 0 : t(r, a);
    return i === void 0 ? n : i;
  }
  return No = e, No;
}
var Ng = Rg(), Pg = /* @__PURE__ */ Qa(Ng), Po, bu;
function Og() {
  if (bu) return Po;
  bu = 1;
  var t = Ms(), e = (function() {
    try {
      var r = t(Object, "defineProperty");
      return r({}, "", {}), r;
    } catch {
    }
  })();
  return Po = e, Po;
}
var Oo, wu;
function Ig() {
  if (wu) return Oo;
  wu = 1;
  var t = Og();
  function e(r, a, n) {
    a == "__proto__" && t ? t(r, a, {
      configurable: !0,
      enumerable: !0,
      value: n,
      writable: !0
    }) : r[a] = n;
  }
  return Oo = e, Oo;
}
var Io, Eu;
function Bg() {
  if (Eu) return Io;
  Eu = 1;
  var t = Ig(), e = vv(), r = Object.prototype, a = r.hasOwnProperty;
  function n(i, o, s) {
    var l = i[o];
    (!(a.call(i, o) && e(l, s)) || s === void 0 && !(o in i)) && t(i, o, s);
  }
  return Io = n, Io;
}
var Bo, xu;
function Fg() {
  if (xu) return Bo;
  xu = 1;
  var t = 9007199254740991, e = /^(?:0|[1-9]\d*)$/;
  function r(a, n) {
    var i = typeof a;
    return n = n ?? t, !!n && (i == "number" || i != "symbol" && e.test(a)) && a > -1 && a % 1 == 0 && a < n;
  }
  return Bo = r, Bo;
}
var Fo, Tu;
function kg() {
  if (Tu) return Fo;
  Tu = 1;
  var t = Bg(), e = gv(), r = Fg(), a = Ja(), n = Rs();
  function i(o, s, l, u) {
    if (!a(o))
      return o;
    s = e(s, o);
    for (var f = -1, v = s.length, d = v - 1, h = o; h != null && ++f < v; ) {
      var c = n(s[f]), p = l;
      if (c === "__proto__" || c === "constructor" || c === "prototype")
        return o;
      if (f != d) {
        var y = h[c];
        p = u ? u(y, c, h) : void 0, p === void 0 && (p = a(y) ? y : r(s[f + 1]) ? [] : {});
      }
      t(h, c, p), h = h[c];
    }
    return o;
  }
  return Fo = i, Fo;
}
var ko, Cu;
function zg() {
  if (Cu) return ko;
  Cu = 1;
  var t = kg();
  function e(r, a, n) {
    return r == null ? r : t(r, a, n);
  }
  return ko = e, ko;
}
var Vg = zg(), Gg = /* @__PURE__ */ Qa(Vg), zo, Su;
function Ug() {
  if (Su) return zo;
  Su = 1;
  function t(e, r) {
    var a = -1, n = e.length;
    for (r || (r = Array(n)); ++a < n; )
      r[a] = e[a];
    return r;
  }
  return zo = t, zo;
}
var Vo, Au;
function Hg() {
  if (Au) return Vo;
  Au = 1;
  var t = cv(), e = Ug(), r = si(), a = ja(), n = hv(), i = Rs(), o = dv();
  function s(l) {
    return r(l) ? t(l, i) : a(l) ? [l] : e(n(o(l)));
  }
  return Vo = s, Vo;
}
var qg = Hg(), Yg = /* @__PURE__ */ Qa(qg), Wg = {
  // access data field
  data: function(e) {
    var r = {
      field: "data",
      bindingEvent: "data",
      allowBinding: !1,
      allowSetting: !1,
      allowGetting: !1,
      settingEvent: "data",
      settingTriggersEvent: !1,
      triggerFnName: "trigger",
      immutableKeys: {},
      // key => true if immutable
      updateStyle: !1,
      beforeGet: function(n) {
      },
      beforeSet: function(n, i) {
      },
      onSet: function(n) {
      },
      canSet: function(n) {
        return !0;
      }
    };
    return e = Ie({}, r, e), function(n, i) {
      var o = e, s = this, l = s.length !== void 0, u = l ? s : [s], f = l ? s[0] : s;
      if (Ne(n)) {
        var v = n.indexOf(".") !== -1, d = v && Yg(n);
        if (o.allowGetting && i === void 0) {
          var h;
          return f && (o.beforeGet(f), d && f._private[o.field][n] === void 0 ? h = Pg(f._private[o.field], d) : h = f._private[o.field][n]), h;
        } else if (o.allowSetting && i !== void 0) {
          var c = !o.immutableKeys[n];
          if (c) {
            var p = Cf({}, n, i);
            o.beforeSet(s, p);
            for (var y = 0, g = u.length; y < g; y++) {
              var b = u[y];
              o.canSet(b) && (d && f._private[o.field][n] === void 0 ? Gg(b._private[o.field], d, i) : b._private[o.field][n] = i);
            }
            o.updateStyle && s.updateStyle(), o.onSet(s), o.settingTriggersEvent && s[o.triggerFnName](o.settingEvent);
          }
        }
      } else if (o.allowSetting && Ye(n)) {
        var m = n, w, x, S = Object.keys(m);
        o.beforeSet(s, m);
        for (var T = 0; T < S.length; T++) {
          w = S[T], x = m[w];
          var M = !o.immutableKeys[w];
          if (M)
            for (var O = 0; O < u.length; O++) {
              var P = u[O];
              o.canSet(P) && (P._private[o.field][w] = x);
            }
        }
        o.updateStyle && s.updateStyle(), o.onSet(s), o.settingTriggersEvent && s[o.triggerFnName](o.settingEvent);
      } else if (o.allowBinding && ot(n)) {
        var B = n;
        s.on(o.bindingEvent, B);
      } else if (o.allowGetting && n === void 0) {
        var R;
        return f && (o.beforeGet(f), R = f._private[o.field]), R;
      }
      return s;
    };
  },
  // data
  // remove data field
  removeData: function(e) {
    var r = {
      field: "data",
      event: "data",
      triggerFnName: "trigger",
      triggerEvent: !1,
      immutableKeys: {}
      // key => true if immutable
    };
    return e = Ie({}, r, e), function(n) {
      var i = e, o = this, s = o.length !== void 0, l = s ? o : [o];
      if (Ne(n)) {
        for (var u = n.split(/\s+/), f = u.length, v = 0; v < f; v++) {
          var d = u[v];
          if (!Tr(d)) {
            var h = !i.immutableKeys[d];
            if (h)
              for (var c = 0, p = l.length; c < p; c++)
                l[c]._private[i.field][d] = void 0;
          }
        }
        i.triggerEvent && o[i.triggerFnName](i.event);
      } else if (n === void 0) {
        for (var y = 0, g = l.length; y < g; y++)
          for (var b = l[y]._private[i.field], m = Object.keys(b), w = 0; w < m.length; w++) {
            var x = m[w], S = !i.immutableKeys[x];
            S && (b[x] = void 0);
          }
        i.triggerEvent && o[i.triggerFnName](i.event);
      }
      return o;
    };
  }
  // removeData
}, Xg = {
  eventAliasesOn: function(e) {
    var r = e;
    r.addListener = r.listen = r.bind = r.on, r.unlisten = r.unbind = r.off = r.removeListener, r.trigger = r.emit, r.pon = r.promiseOn = function(a, n) {
      var i = this, o = Array.prototype.slice.call(arguments, 0);
      return new ga(function(s, l) {
        var u = function(h) {
          i.off.apply(i, v), s(h);
        }, f = o.concat([u]), v = f.concat([]);
        i.on.apply(i, f);
      });
    };
  }
}, _e = {};
[Jd, Wg, Xg].forEach(function(t) {
  Ie(_e, t);
});
var Kg = {
  animate: _e.animate(),
  animation: _e.animation(),
  animated: _e.animated(),
  clearQueue: _e.clearQueue(),
  delay: _e.delay(),
  delayAnimation: _e.delayAnimation(),
  stop: _e.stop()
}, Dn = {
  classes: function(e) {
    var r = this;
    if (e === void 0) {
      var a = [];
      return r[0]._private.classes.forEach(function(c) {
        return a.push(c);
      }), a;
    } else et(e) || (e = (e || "").match(/\S+/g) || []);
    for (var n = [], i = new fr(e), o = 0; o < r.length; o++) {
      for (var s = r[o], l = s._private, u = l.classes, f = !1, v = 0; v < e.length; v++) {
        var d = e[v], h = u.has(d);
        if (!h) {
          f = !0;
          break;
        }
      }
      f || (f = u.size !== e.length), f && (l.classes = i, n.push(s));
    }
    return n.length > 0 && this.spawn(n).updateStyle().emit("class"), r;
  },
  addClass: function(e) {
    return this.toggleClass(e, !0);
  },
  hasClass: function(e) {
    var r = this[0];
    return r != null && r._private.classes.has(e);
  },
  toggleClass: function(e, r) {
    et(e) || (e = e.match(/\S+/g) || []);
    for (var a = this, n = r === void 0, i = [], o = 0, s = a.length; o < s; o++)
      for (var l = a[o], u = l._private.classes, f = !1, v = 0; v < e.length; v++) {
        var d = e[v], h = u.has(d), c = !1;
        r || n && !h ? (u.add(d), c = !0) : (!r || n && h) && (u.delete(d), c = !0), !f && c && (i.push(l), f = !0);
      }
    return i.length > 0 && this.spawn(i).updateStyle().emit("class"), a;
  },
  removeClass: function(e) {
    return this.toggleClass(e, !1);
  },
  flashClass: function(e, r) {
    var a = this;
    if (r == null)
      r = 250;
    else if (r === 0)
      return a;
    return a.addClass(e), setTimeout(function() {
      a.removeClass(e);
    }, r), a;
  }
};
Dn.className = Dn.classNames = Dn.classes;
var qe = {
  metaChar: "[\\!\\\"\\#\\$\\%\\&\\'\\(\\)\\*\\+\\,\\.\\/\\:\\;\\<\\=\\>\\?\\@\\[\\]\\^\\`\\{\\|\\}\\~]",
  // chars we need to escape in let names, etc
  comparatorOp: "=|\\!=|>|>=|<|<=|\\$=|\\^=|\\*=",
  // binary comparison op (used in data selectors)
  boolOp: "\\?|\\!|\\^",
  // boolean (unary) operators (used in data selectors)
  string: `"(?:\\\\"|[^"])*"|'(?:\\\\'|[^'])*'`,
  // string literals (used in data selectors) -- doublequotes | singlequotes
  number: dt,
  // number literal (used in data selectors) --- e.g. 0.1234, 1234, 12e123
  meta: "degree|indegree|outdegree",
  // allowed metadata fields (i.e. allowed functions to use from Collection)
  separator: "\\s*,\\s*",
  // queries are separated by commas, e.g. edge[foo = 'bar'], node.someClass
  descendant: "\\s+",
  child: "\\s+>\\s+",
  subject: "\\$",
  group: "node|edge|\\*",
  directedEdge: "\\s+->\\s+",
  undirectedEdge: "\\s+<->\\s+"
};
qe.variable = "(?:[\\w-.]|(?:\\\\" + qe.metaChar + "))+";
qe.className = "(?:[\\w-]|(?:\\\\" + qe.metaChar + "))+";
qe.value = qe.string + "|" + qe.number;
qe.id = qe.variable;
(function() {
  var t, e, r;
  for (t = qe.comparatorOp.split("|"), r = 0; r < t.length; r++)
    e = t[r], qe.comparatorOp += "|@" + e;
  for (t = qe.comparatorOp.split("|"), r = 0; r < t.length; r++)
    e = t[r], !(e.indexOf("!") >= 0) && e !== "=" && (qe.comparatorOp += "|\\!" + e);
})();
var je = function() {
  return {
    checks: []
  };
}, De = {
  /** E.g. node */
  GROUP: 0,
  /** A collection of elements */
  COLLECTION: 1,
  /** A filter(ele) function */
  FILTER: 2,
  /** E.g. [foo > 1] */
  DATA_COMPARE: 3,
  /** E.g. [foo] */
  DATA_EXIST: 4,
  /** E.g. [?foo] */
  DATA_BOOL: 5,
  /** E.g. [[degree > 2]] */
  META_COMPARE: 6,
  /** E.g. :selected */
  STATE: 7,
  /** E.g. #foo */
  ID: 8,
  /** E.g. .foo */
  CLASS: 9,
  /** E.g. #foo <-> #bar */
  UNDIRECTED_EDGE: 10,
  /** E.g. #foo -> #bar */
  DIRECTED_EDGE: 11,
  /** E.g. $#foo -> #bar */
  NODE_SOURCE: 12,
  /** E.g. #foo -> $#bar */
  NODE_TARGET: 13,
  /** E.g. $#foo <-> #bar */
  NODE_NEIGHBOR: 14,
  /** E.g. #foo > #bar */
  CHILD: 15,
  /** E.g. #foo #bar */
  DESCENDANT: 16,
  /** E.g. $#foo > #bar */
  PARENT: 17,
  /** E.g. $#foo #bar */
  ANCESTOR: 18,
  /** E.g. #foo > $bar > #baz */
  COMPOUND_SPLIT: 19,
  /** Always matches, useful placeholder for subject in `COMPOUND_SPLIT` */
  TRUE: 20
}, is = [{
  selector: ":selected",
  matches: function(e) {
    return e.selected();
  }
}, {
  selector: ":unselected",
  matches: function(e) {
    return !e.selected();
  }
}, {
  selector: ":selectable",
  matches: function(e) {
    return e.selectable();
  }
}, {
  selector: ":unselectable",
  matches: function(e) {
    return !e.selectable();
  }
}, {
  selector: ":locked",
  matches: function(e) {
    return e.locked();
  }
}, {
  selector: ":unlocked",
  matches: function(e) {
    return !e.locked();
  }
}, {
  selector: ":visible",
  matches: function(e) {
    return e.visible();
  }
}, {
  selector: ":hidden",
  matches: function(e) {
    return !e.visible();
  }
}, {
  selector: ":transparent",
  matches: function(e) {
    return e.transparent();
  }
}, {
  selector: ":grabbed",
  matches: function(e) {
    return e.grabbed();
  }
}, {
  selector: ":free",
  matches: function(e) {
    return !e.grabbed();
  }
}, {
  selector: ":removed",
  matches: function(e) {
    return e.removed();
  }
}, {
  selector: ":inside",
  matches: function(e) {
    return !e.removed();
  }
}, {
  selector: ":grabbable",
  matches: function(e) {
    return e.grabbable();
  }
}, {
  selector: ":ungrabbable",
  matches: function(e) {
    return !e.grabbable();
  }
}, {
  selector: ":animated",
  matches: function(e) {
    return e.animated();
  }
}, {
  selector: ":unanimated",
  matches: function(e) {
    return !e.animated();
  }
}, {
  selector: ":parent",
  matches: function(e) {
    return e.isParent();
  }
}, {
  selector: ":childless",
  matches: function(e) {
    return e.isChildless();
  }
}, {
  selector: ":child",
  matches: function(e) {
    return e.isChild();
  }
}, {
  selector: ":orphan",
  matches: function(e) {
    return e.isOrphan();
  }
}, {
  selector: ":nonorphan",
  matches: function(e) {
    return e.isChild();
  }
}, {
  selector: ":compound",
  matches: function(e) {
    return e.isNode() ? e.isParent() : e.source().isParent() || e.target().isParent();
  }
}, {
  selector: ":loop",
  matches: function(e) {
    return e.isLoop();
  }
}, {
  selector: ":simple",
  matches: function(e) {
    return e.isSimple();
  }
}, {
  selector: ":active",
  matches: function(e) {
    return e.active();
  }
}, {
  selector: ":inactive",
  matches: function(e) {
    return !e.active();
  }
}, {
  selector: ":backgrounding",
  matches: function(e) {
    return e.backgrounding();
  }
}, {
  selector: ":nonbackgrounding",
  matches: function(e) {
    return !e.backgrounding();
  }
}].sort(function(t, e) {
  return Kh(t.selector, e.selector);
}), $g = (function() {
  for (var t = {}, e, r = 0; r < is.length; r++)
    e = is[r], t[e.selector] = e.matches;
  return t;
})(), _g = function(e, r) {
  return $g[e](r);
}, Zg = "(" + is.map(function(t) {
  return t.selector;
}).join("|") + ")", Zr = function(e) {
  return e.replace(new RegExp("\\\\(" + qe.metaChar + ")", "g"), function(r, a) {
    return a;
  });
}, pr = function(e, r, a) {
  e[e.length - 1] = a;
}, os = [{
  name: "group",
  // just used for identifying when debugging
  query: !0,
  regex: "(" + qe.group + ")",
  populate: function(e, r, a) {
    var n = ht(a, 1), i = n[0];
    r.checks.push({
      type: De.GROUP,
      value: i === "*" ? i : i + "s"
    });
  }
}, {
  name: "state",
  query: !0,
  regex: Zg,
  populate: function(e, r, a) {
    var n = ht(a, 1), i = n[0];
    r.checks.push({
      type: De.STATE,
      value: i
    });
  }
}, {
  name: "id",
  query: !0,
  regex: "\\#(" + qe.id + ")",
  populate: function(e, r, a) {
    var n = ht(a, 1), i = n[0];
    r.checks.push({
      type: De.ID,
      value: Zr(i)
    });
  }
}, {
  name: "className",
  query: !0,
  regex: "\\.(" + qe.className + ")",
  populate: function(e, r, a) {
    var n = ht(a, 1), i = n[0];
    r.checks.push({
      type: De.CLASS,
      value: Zr(i)
    });
  }
}, {
  name: "dataExists",
  query: !0,
  regex: "\\[\\s*(" + qe.variable + ")\\s*\\]",
  populate: function(e, r, a) {
    var n = ht(a, 1), i = n[0];
    r.checks.push({
      type: De.DATA_EXIST,
      field: Zr(i)
    });
  }
}, {
  name: "dataCompare",
  query: !0,
  regex: "\\[\\s*(" + qe.variable + ")\\s*(" + qe.comparatorOp + ")\\s*(" + qe.value + ")\\s*\\]",
  populate: function(e, r, a) {
    var n = ht(a, 3), i = n[0], o = n[1], s = n[2], l = new RegExp("^" + qe.string + "$").exec(s) != null;
    l ? s = s.substring(1, s.length - 1) : s = parseFloat(s), r.checks.push({
      type: De.DATA_COMPARE,
      field: Zr(i),
      operator: o,
      value: s
    });
  }
}, {
  name: "dataBool",
  query: !0,
  regex: "\\[\\s*(" + qe.boolOp + ")\\s*(" + qe.variable + ")\\s*\\]",
  populate: function(e, r, a) {
    var n = ht(a, 2), i = n[0], o = n[1];
    r.checks.push({
      type: De.DATA_BOOL,
      field: Zr(o),
      operator: i
    });
  }
}, {
  name: "metaCompare",
  query: !0,
  regex: "\\[\\[\\s*(" + qe.meta + ")\\s*(" + qe.comparatorOp + ")\\s*(" + qe.number + ")\\s*\\]\\]",
  populate: function(e, r, a) {
    var n = ht(a, 3), i = n[0], o = n[1], s = n[2];
    r.checks.push({
      type: De.META_COMPARE,
      field: Zr(i),
      operator: o,
      value: parseFloat(s)
    });
  }
}, {
  name: "nextQuery",
  separator: !0,
  regex: qe.separator,
  populate: function(e, r) {
    var a = e.currentSubject, n = e.edgeCount, i = e.compoundCount, o = e[e.length - 1];
    a != null && (o.subject = a, e.currentSubject = null), o.edgeCount = n, o.compoundCount = i, e.edgeCount = 0, e.compoundCount = 0;
    var s = e[e.length++] = je();
    return s;
  }
}, {
  name: "directedEdge",
  separator: !0,
  regex: qe.directedEdge,
  populate: function(e, r) {
    if (e.currentSubject == null) {
      var a = je(), n = r, i = je();
      return a.checks.push({
        type: De.DIRECTED_EDGE,
        source: n,
        target: i
      }), pr(e, r, a), e.edgeCount++, i;
    } else {
      var o = je(), s = r, l = je();
      return o.checks.push({
        type: De.NODE_SOURCE,
        source: s,
        target: l
      }), pr(e, r, o), e.edgeCount++, l;
    }
  }
}, {
  name: "undirectedEdge",
  separator: !0,
  regex: qe.undirectedEdge,
  populate: function(e, r) {
    if (e.currentSubject == null) {
      var a = je(), n = r, i = je();
      return a.checks.push({
        type: De.UNDIRECTED_EDGE,
        nodes: [n, i]
      }), pr(e, r, a), e.edgeCount++, i;
    } else {
      var o = je(), s = r, l = je();
      return o.checks.push({
        type: De.NODE_NEIGHBOR,
        node: s,
        neighbor: l
      }), pr(e, r, o), l;
    }
  }
}, {
  name: "child",
  separator: !0,
  regex: qe.child,
  populate: function(e, r) {
    if (e.currentSubject == null) {
      var a = je(), n = je(), i = e[e.length - 1];
      return a.checks.push({
        type: De.CHILD,
        parent: i,
        child: n
      }), pr(e, r, a), e.compoundCount++, n;
    } else if (e.currentSubject === r) {
      var o = je(), s = e[e.length - 1], l = je(), u = je(), f = je(), v = je();
      return o.checks.push({
        type: De.COMPOUND_SPLIT,
        left: s,
        right: l,
        subject: u
      }), u.checks = r.checks, r.checks = [{
        type: De.TRUE
      }], v.checks.push({
        type: De.TRUE
      }), l.checks.push({
        type: De.PARENT,
        // type is swapped on right side queries
        parent: v,
        child: f
        // empty for now
      }), pr(e, s, o), e.currentSubject = u, e.compoundCount++, f;
    } else {
      var d = je(), h = je(), c = [{
        type: De.PARENT,
        parent: d,
        child: h
      }];
      return d.checks = r.checks, r.checks = c, e.compoundCount++, h;
    }
  }
}, {
  name: "descendant",
  separator: !0,
  regex: qe.descendant,
  populate: function(e, r) {
    if (e.currentSubject == null) {
      var a = je(), n = je(), i = e[e.length - 1];
      return a.checks.push({
        type: De.DESCENDANT,
        ancestor: i,
        descendant: n
      }), pr(e, r, a), e.compoundCount++, n;
    } else if (e.currentSubject === r) {
      var o = je(), s = e[e.length - 1], l = je(), u = je(), f = je(), v = je();
      return o.checks.push({
        type: De.COMPOUND_SPLIT,
        left: s,
        right: l,
        subject: u
      }), u.checks = r.checks, r.checks = [{
        type: De.TRUE
      }], v.checks.push({
        type: De.TRUE
      }), l.checks.push({
        type: De.ANCESTOR,
        // type is swapped on right side queries
        ancestor: v,
        descendant: f
        // empty for now
      }), pr(e, s, o), e.currentSubject = u, e.compoundCount++, f;
    } else {
      var d = je(), h = je(), c = [{
        type: De.ANCESTOR,
        ancestor: d,
        descendant: h
      }];
      return d.checks = r.checks, r.checks = c, e.compoundCount++, h;
    }
  }
}, {
  name: "subject",
  modifier: !0,
  regex: qe.subject,
  populate: function(e, r) {
    if (e.currentSubject != null && e.currentSubject !== r)
      return Ze("Redefinition of subject in selector `" + e.toString() + "`"), !1;
    e.currentSubject = r;
    var a = e[e.length - 1], n = a.checks[0], i = n == null ? null : n.type;
    i === De.DIRECTED_EDGE ? n.type = De.NODE_TARGET : i === De.UNDIRECTED_EDGE && (n.type = De.NODE_NEIGHBOR, n.node = n.nodes[1], n.neighbor = n.nodes[0], n.nodes = null);
  }
}];
os.forEach(function(t) {
  return t.regexObj = new RegExp("^" + t.regex);
});
var Qg = function(e) {
  for (var r, a, n, i = 0; i < os.length; i++) {
    var o = os[i], s = o.name, l = e.match(o.regexObj);
    if (l != null) {
      a = l, r = o, n = s;
      var u = l[0];
      e = e.substring(u.length);
      break;
    }
  }
  return {
    expr: r,
    match: a,
    name: n,
    remaining: e
  };
}, Jg = function(e) {
  var r = e.match(/^\s+/);
  if (r) {
    var a = r[0];
    e = e.substring(a.length);
  }
  return e;
}, jg = function(e) {
  var r = this, a = r.inputText = e, n = r[0] = je();
  for (r.length = 1, a = Jg(a); ; ) {
    var i = Qg(a);
    if (i.expr == null)
      return Ze("The selector `" + e + "`is invalid"), !1;
    var o = i.match.slice(1), s = i.expr.populate(r, n, o);
    if (s === !1)
      return !1;
    if (s != null && (n = s), a = i.remaining, a.match(/^\s*$/))
      break;
  }
  var l = r[r.length - 1];
  r.currentSubject != null && (l.subject = r.currentSubject), l.edgeCount = r.edgeCount, l.compoundCount = r.compoundCount;
  for (var u = 0; u < r.length; u++) {
    var f = r[u];
    if (f.compoundCount > 0 && f.edgeCount > 0)
      return Ze("The selector `" + e + "` is invalid because it uses both a compound selector and an edge selector"), !1;
    if (f.edgeCount > 1)
      return Ze("The selector `" + e + "` is invalid because it uses multiple edge selectors"), !1;
    f.edgeCount === 1 && Ze("The selector `" + e + "` is deprecated.  Edge selectors do not take effect on changes to source and target nodes after an edge is added, for performance reasons.  Use a class or data selector on edges instead, updating the class or data of an edge when your app detects a change in source or target nodes.");
  }
  return !0;
}, ep = function() {
  if (this.toStringCache != null)
    return this.toStringCache;
  for (var e = function(f) {
    return f ?? "";
  }, r = function(f) {
    return Ne(f) ? '"' + f + '"' : e(f);
  }, a = function(f) {
    return " " + f + " ";
  }, n = function(f, v) {
    var d = f.type, h = f.value;
    switch (d) {
      case De.GROUP: {
        var c = e(h);
        return c.substring(0, c.length - 1);
      }
      case De.DATA_COMPARE: {
        var p = f.field, y = f.operator;
        return "[" + p + a(e(y)) + r(h) + "]";
      }
      case De.DATA_BOOL: {
        var g = f.operator, b = f.field;
        return "[" + e(g) + b + "]";
      }
      case De.DATA_EXIST: {
        var m = f.field;
        return "[" + m + "]";
      }
      case De.META_COMPARE: {
        var w = f.operator, x = f.field;
        return "[[" + x + a(e(w)) + r(h) + "]]";
      }
      case De.STATE:
        return h;
      case De.ID:
        return "#" + h;
      case De.CLASS:
        return "." + h;
      case De.PARENT:
      case De.CHILD:
        return i(f.parent, v) + a(">") + i(f.child, v);
      case De.ANCESTOR:
      case De.DESCENDANT:
        return i(f.ancestor, v) + " " + i(f.descendant, v);
      case De.COMPOUND_SPLIT: {
        var S = i(f.left, v), T = i(f.subject, v), M = i(f.right, v);
        return S + (S.length > 0 ? " " : "") + T + M;
      }
      case De.TRUE:
        return "";
    }
  }, i = function(f, v) {
    return f.checks.reduce(function(d, h, c) {
      return d + (v === f && c === 0 ? "$" : "") + n(h, v);
    }, "");
  }, o = "", s = 0; s < this.length; s++) {
    var l = this[s];
    o += i(l, l.subject), this.length > 1 && s < this.length - 1 && (o += ", ");
  }
  return this.toStringCache = o, o;
}, tp = {
  parse: jg,
  toString: ep
}, pv = function(e, r, a) {
  var n, i = Ne(e), o = Te(e), s = Ne(a), l, u, f = !1, v = !1, d = !1;
  r.indexOf("!") >= 0 && (r = r.replace("!", ""), v = !0), r.indexOf("@") >= 0 && (r = r.replace("@", ""), f = !0);
  var h = r === "*=" || r === "^=" || r === "$=";
  switch ((i || s || f || h) && (l = !i && !o ? "" : "" + e, u = "" + a), f && (e = l = l.toLowerCase(), a = u = u.toLowerCase()), r) {
    case "*=":
      n = l.indexOf(u) >= 0;
      break;
    case "$=":
      n = l.indexOf(u, l.length - u.length) >= 0;
      break;
    case "^=":
      n = l.indexOf(u) === 0;
      break;
    case "=":
      n = e === a;
      break;
    case ">":
      d = !0, n = e > a;
      break;
    case ">=":
      d = !0, n = e >= a;
      break;
    case "<":
      d = !0, n = e < a;
      break;
    case "<=":
      d = !0, n = e <= a;
      break;
    default:
      n = !1;
      break;
  }
  return v && (e != null || !d) && (n = !n), n;
}, rp = function(e, r) {
  switch (r) {
    case "?":
      return !!e;
    case "!":
      return !e;
    case "^":
      return e === void 0;
  }
}, ap = function(e) {
  return e !== void 0;
}, Ns = function(e, r) {
  return e.data(r);
}, np = function(e, r) {
  return e[r]();
}, lt = [], nt = function(e, r) {
  return e.checks.every(function(a) {
    return lt[a.type](a, r);
  });
};
lt[De.GROUP] = function(t, e) {
  var r = t.value;
  return r === "*" || r === e.group();
};
lt[De.STATE] = function(t, e) {
  var r = t.value;
  return _g(r, e);
};
lt[De.ID] = function(t, e) {
  var r = t.value;
  return e.id() === r;
};
lt[De.CLASS] = function(t, e) {
  var r = t.value;
  return e.hasClass(r);
};
lt[De.META_COMPARE] = function(t, e) {
  var r = t.field, a = t.operator, n = t.value;
  return pv(np(e, r), a, n);
};
lt[De.DATA_COMPARE] = function(t, e) {
  var r = t.field, a = t.operator, n = t.value;
  return pv(Ns(e, r), a, n);
};
lt[De.DATA_BOOL] = function(t, e) {
  var r = t.field, a = t.operator;
  return rp(Ns(e, r), a);
};
lt[De.DATA_EXIST] = function(t, e) {
  var r = t.field;
  return t.operator, ap(Ns(e, r));
};
lt[De.UNDIRECTED_EDGE] = function(t, e) {
  var r = t.nodes[0], a = t.nodes[1], n = e.source(), i = e.target();
  return nt(r, n) && nt(a, i) || nt(a, n) && nt(r, i);
};
lt[De.NODE_NEIGHBOR] = function(t, e) {
  return nt(t.node, e) && e.neighborhood().some(function(r) {
    return r.isNode() && nt(t.neighbor, r);
  });
};
lt[De.DIRECTED_EDGE] = function(t, e) {
  return nt(t.source, e.source()) && nt(t.target, e.target());
};
lt[De.NODE_SOURCE] = function(t, e) {
  return nt(t.source, e) && e.outgoers().some(function(r) {
    return r.isNode() && nt(t.target, r);
  });
};
lt[De.NODE_TARGET] = function(t, e) {
  return nt(t.target, e) && e.incomers().some(function(r) {
    return r.isNode() && nt(t.source, r);
  });
};
lt[De.CHILD] = function(t, e) {
  return nt(t.child, e) && nt(t.parent, e.parent());
};
lt[De.PARENT] = function(t, e) {
  return nt(t.parent, e) && e.children().some(function(r) {
    return nt(t.child, r);
  });
};
lt[De.DESCENDANT] = function(t, e) {
  return nt(t.descendant, e) && e.ancestors().some(function(r) {
    return nt(t.ancestor, r);
  });
};
lt[De.ANCESTOR] = function(t, e) {
  return nt(t.ancestor, e) && e.descendants().some(function(r) {
    return nt(t.descendant, r);
  });
};
lt[De.COMPOUND_SPLIT] = function(t, e) {
  return nt(t.subject, e) && nt(t.left, e) && nt(t.right, e);
};
lt[De.TRUE] = function() {
  return !0;
};
lt[De.COLLECTION] = function(t, e) {
  var r = t.value;
  return r.has(e);
};
lt[De.FILTER] = function(t, e) {
  var r = t.value;
  return r(e);
};
var ip = function(e) {
  var r = this;
  if (r.length === 1 && r[0].checks.length === 1 && r[0].checks[0].type === De.ID)
    return e.getElementById(r[0].checks[0].value).collection();
  var a = function(i) {
    for (var o = 0; o < r.length; o++) {
      var s = r[o];
      if (nt(s, i))
        return !0;
    }
    return !1;
  };
  return r.text() == null && (a = function() {
    return !0;
  }), e.filter(a);
}, op = function(e) {
  for (var r = this, a = 0; a < r.length; a++) {
    var n = r[a];
    if (nt(n, e))
      return !0;
  }
  return !1;
}, sp = {
  matches: op,
  filter: ip
}, Ar = function(e) {
  this.inputText = e, this.currentSubject = null, this.compoundCount = 0, this.edgeCount = 0, this.length = 0, e == null || Ne(e) && e.match(/^\s*$/) || (Vt(e) ? this.addQuery({
    checks: [{
      type: De.COLLECTION,
      value: e.collection()
    }]
  }) : ot(e) ? this.addQuery({
    checks: [{
      type: De.FILTER,
      value: e
    }]
  }) : Ne(e) ? this.parse(e) || (this.invalid = !0) : at("A selector must be created from a string; found "));
}, Dr = Ar.prototype, lp = function(e) {
  var r = Object.keys(e);
  return Object.getOwnPropertySymbols != null && (r = r.concat(Object.getOwnPropertySymbols(e).filter(function(a) {
    return Object.prototype.propertyIsEnumerable.call(e, a);
  }))), r;
};
[tp, sp].forEach(function(t) {
  return lp(t).forEach(function(e) {
    return Object.defineProperty(Dr, e, {
      value: t[e],
      writable: !0,
      enumerable: !0,
      configurable: !0
    });
  });
});
Dr.text = function() {
  return this.inputText;
};
Dr.size = function() {
  return this.length;
};
Dr.eq = function(t) {
  return this[t];
};
Dr.sameText = function(t) {
  return !this.invalid && !t.invalid && this.text() === t.text();
};
Dr.addQuery = function(t) {
  this[this.length++] = t;
};
Dr.selector = Dr.toString;
var Er = {
  allAre: function(e) {
    var r = new Ar(e);
    return this.every(function(a) {
      return r.matches(a);
    });
  },
  is: function(e) {
    var r = new Ar(e);
    return this.some(function(a) {
      return r.matches(a);
    });
  },
  some: function(e, r) {
    for (var a = 0; a < this.length; a++) {
      var n = r ? e.apply(r, [this[a], a, this]) : e(this[a], a, this);
      if (n)
        return !0;
    }
    return !1;
  },
  every: function(e, r) {
    for (var a = 0; a < this.length; a++) {
      var n = r ? e.apply(r, [this[a], a, this]) : e(this[a], a, this);
      if (!n)
        return !1;
    }
    return !0;
  },
  same: function(e) {
    if (this === e)
      return !0;
    e = this.cy().collection(e);
    var r = this.length, a = e.length;
    return r !== a ? !1 : r === 1 ? this[0] === e[0] : this.every(function(n) {
      return e.hasElementWithId(n.id());
    });
  },
  anySame: function(e) {
    return e = this.cy().collection(e), this.some(function(r) {
      return e.hasElementWithId(r.id());
    });
  },
  allAreNeighbors: function(e) {
    e = this.cy().collection(e);
    var r = this.neighborhood();
    return e.every(function(a) {
      return r.hasElementWithId(a.id());
    });
  },
  contains: function(e) {
    e = this.cy().collection(e);
    var r = this;
    return e.every(function(a) {
      return r.hasElementWithId(a.id());
    });
  }
};
Er.allAreNeighbours = Er.allAreNeighbors;
Er.has = Er.contains;
Er.equal = Er.equals = Er.same;
var Yt = function(e, r) {
  return function(n, i, o, s) {
    var l = n, u = this, f;
    if (l == null ? f = "" : Vt(l) && l.length === 1 && (f = l.id()), u.length === 1 && f) {
      var v = u[0]._private, d = v.traversalCache = v.traversalCache || {}, h = d[r] = d[r] || [], c = Hr(f), p = h[c];
      return p || (h[c] = e.call(u, n, i, o, s));
    } else
      return e.call(u, n, i, o, s);
  };
}, da = {
  parent: function(e) {
    if (e === void 0 && this.length === 1) {
      var r = this[0]._private.parent;
      if (r)
        return r;
    }
    for (var a = [], n = 0; n < this.length; n++) {
      var i = this[n], o = i._private.parent;
      o && a.push(o);
    }
    return this.spawn(a, !0).filter(e);
  },
  parents: function(e) {
    for (var r = [], a = this.parent(); a.nonempty(); ) {
      for (var n = 0; n < a.length; n++) {
        var i = a[n];
        r.push(i);
      }
      a = a.parent();
    }
    return this.spawn(r, !0).filter(e);
  },
  commonAncestors: function(e) {
    for (var r, a = 0; a < this.length; a++) {
      var n = this[a], i = n.parents();
      r = r || i, r = r.intersect(i);
    }
    return r.filter(e);
  },
  orphans: function(e) {
    return this.stdFilter(function(r) {
      return r.isOrphan();
    }).filter(e);
  },
  nonorphans: function(e) {
    return this.stdFilter(function(r) {
      return r.isChild();
    }).filter(e);
  },
  children: Yt(function(t) {
    for (var e = [], r = 0; r < this.length; r++)
      for (var a = this[r], n = a._private.children, i = 0; i < n.length; i++)
        e.push(n[i]);
    return this.spawn(e, !0).filter(t);
  }, "children"),
  siblings: function(e) {
    return this.parent().children().not(this).filter(e);
  },
  isParent: function() {
    var e = this[0];
    if (e)
      return e.isNode() && e._private.children.length !== 0;
  },
  isChildless: function() {
    var e = this[0];
    if (e)
      return e.isNode() && e._private.children.length === 0;
  },
  isChild: function() {
    var e = this[0];
    if (e)
      return e.isNode() && e._private.parent != null;
  },
  isOrphan: function() {
    var e = this[0];
    if (e)
      return e.isNode() && e._private.parent == null;
  },
  descendants: function(e) {
    var r = [];
    function a(n) {
      for (var i = 0; i < n.length; i++) {
        var o = n[i];
        r.push(o), o.children().nonempty() && a(o.children());
      }
    }
    return a(this.children()), this.spawn(r, !0).filter(e);
  }
};
function Ps(t, e, r, a) {
  for (var n = [], i = new fr(), o = t.cy(), s = o.hasCompoundNodes(), l = 0; l < t.length; l++) {
    var u = t[l];
    r ? n.push(u) : s && a(n, i, u);
  }
  for (; n.length > 0; ) {
    var f = n.shift();
    e(f), i.add(f.id()), s && a(n, i, f);
  }
  return t;
}
function yv(t, e, r) {
  if (r.isParent())
    for (var a = r._private.children, n = 0; n < a.length; n++) {
      var i = a[n];
      e.has(i.id()) || t.push(i);
    }
}
da.forEachDown = function(t) {
  var e = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : !0;
  return Ps(this, t, e, yv);
};
function mv(t, e, r) {
  if (r.isChild()) {
    var a = r._private.parent;
    e.has(a.id()) || t.push(a);
  }
}
da.forEachUp = function(t) {
  var e = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : !0;
  return Ps(this, t, e, mv);
};
function up(t, e, r) {
  mv(t, e, r), yv(t, e, r);
}
da.forEachUpAndDown = function(t) {
  var e = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : !0;
  return Ps(this, t, e, up);
};
da.ancestors = da.parents;
var Ha, bv;
Ha = bv = {
  data: _e.data({
    field: "data",
    bindingEvent: "data",
    allowBinding: !0,
    allowSetting: !0,
    settingEvent: "data",
    settingTriggersEvent: !0,
    triggerFnName: "trigger",
    allowGetting: !0,
    immutableKeys: {
      id: !0,
      source: !0,
      target: !0,
      parent: !0
    },
    updateStyle: !0
  }),
  removeData: _e.removeData({
    field: "data",
    event: "data",
    triggerFnName: "trigger",
    triggerEvent: !0,
    immutableKeys: {
      id: !0,
      source: !0,
      target: !0,
      parent: !0
    },
    updateStyle: !0
  }),
  scratch: _e.data({
    field: "scratch",
    bindingEvent: "scratch",
    allowBinding: !0,
    allowSetting: !0,
    settingEvent: "scratch",
    settingTriggersEvent: !0,
    triggerFnName: "trigger",
    allowGetting: !0,
    updateStyle: !0
  }),
  removeScratch: _e.removeData({
    field: "scratch",
    event: "scratch",
    triggerFnName: "trigger",
    triggerEvent: !0,
    updateStyle: !0
  }),
  rscratch: _e.data({
    field: "rscratch",
    allowBinding: !1,
    allowSetting: !0,
    settingTriggersEvent: !1,
    allowGetting: !0
  }),
  removeRscratch: _e.removeData({
    field: "rscratch",
    triggerEvent: !1
  }),
  id: function() {
    var e = this[0];
    if (e)
      return e._private.data.id;
  }
};
Ha.attr = Ha.data;
Ha.removeAttr = Ha.removeData;
var fp = bv, vi = {};
function Go(t) {
  return function(e) {
    var r = this;
    if (e === void 0 && (e = !0), r.length !== 0)
      if (r.isNode() && !r.removed()) {
        for (var a = 0, n = r[0], i = n._private.edges, o = 0; o < i.length; o++) {
          var s = i[o];
          !e && s.isLoop() || (a += t(n, s));
        }
        return a;
      } else
        return;
  };
}
Ie(vi, {
  degree: Go(function(t, e) {
    return e.source().same(e.target()) ? 2 : 1;
  }),
  indegree: Go(function(t, e) {
    return e.target().same(t) ? 1 : 0;
  }),
  outdegree: Go(function(t, e) {
    return e.source().same(t) ? 1 : 0;
  })
});
function Qr(t, e) {
  return function(r) {
    for (var a, n = this.nodes(), i = 0; i < n.length; i++) {
      var o = n[i], s = o[t](r);
      s !== void 0 && (a === void 0 || e(s, a)) && (a = s);
    }
    return a;
  };
}
Ie(vi, {
  minDegree: Qr("degree", function(t, e) {
    return t < e;
  }),
  maxDegree: Qr("degree", function(t, e) {
    return t > e;
  }),
  minIndegree: Qr("indegree", function(t, e) {
    return t < e;
  }),
  maxIndegree: Qr("indegree", function(t, e) {
    return t > e;
  }),
  minOutdegree: Qr("outdegree", function(t, e) {
    return t < e;
  }),
  maxOutdegree: Qr("outdegree", function(t, e) {
    return t > e;
  })
});
Ie(vi, {
  totalDegree: function(e) {
    for (var r = 0, a = this.nodes(), n = 0; n < a.length; n++)
      r += a[n].degree(e);
    return r;
  }
});
var Qt, wv, Ev = function(e, r, a) {
  for (var n = 0; n < e.length; n++) {
    var i = e[n];
    if (!i.locked()) {
      var o = i._private.position, s = {
        x: r.x != null ? r.x - o.x : 0,
        y: r.y != null ? r.y - o.y : 0
      };
      i.isParent() && !(s.x === 0 && s.y === 0) && i.children().shift(s, a), i.dirtyBoundingBoxCache(), i.isNode() && i.connectedEdges().dirtyBoundingBoxCache();
    }
  }
}, Du = {
  field: "position",
  bindingEvent: "position",
  allowBinding: !0,
  allowSetting: !0,
  settingEvent: "position",
  settingTriggersEvent: !0,
  triggerFnName: "emitAndNotify",
  allowGetting: !0,
  validKeys: ["x", "y"],
  beforeGet: function(e) {
    e.updateCompoundBounds();
  },
  beforeSet: function(e, r) {
    Ev(e, r, !1);
  },
  onSet: function(e) {
    e.dirtyCompoundBoundsCache();
  },
  canSet: function(e) {
    return !e.locked();
  }
};
Qt = wv = {
  position: _e.data(Du),
  // position but no notification to renderer
  silentPosition: _e.data(Ie({}, Du, {
    allowBinding: !1,
    allowSetting: !0,
    settingTriggersEvent: !1,
    allowGetting: !1,
    beforeSet: function(e, r) {
      Ev(e, r, !0);
    },
    onSet: function(e) {
      e.dirtyCompoundBoundsCache();
    }
  })),
  positions: function(e, r) {
    if (Ye(e))
      r ? this.silentPosition(e) : this.position(e);
    else if (ot(e)) {
      var a = e, n = this.cy();
      n.startBatch();
      for (var i = 0; i < this.length; i++) {
        var o = this[i], s = void 0;
        (s = a(o, i)) && (r ? o.silentPosition(s) : o.position(s));
      }
      n.endBatch();
    }
    return this;
  },
  silentPositions: function(e) {
    return this.positions(e, !0);
  },
  shift: function(e, r, a) {
    var n;
    if (Ye(e) ? (n = {
      x: Te(e.x) ? e.x : 0,
      y: Te(e.y) ? e.y : 0
    }, a = r) : Ne(e) && Te(r) && (n = {
      x: 0,
      y: 0
    }, n[e] = r), n != null) {
      var i = this.cy();
      i.startBatch();
      for (var o = 0; o < this.length; o++) {
        var s = this[o];
        if (!(i.hasCompoundNodes() && s.isChild() && s.ancestors().anySame(this))) {
          var l = s.position(), u = {
            x: l.x + n.x,
            y: l.y + n.y
          };
          a ? s.silentPosition(u) : s.position(u);
        }
      }
      i.endBatch();
    }
    return this;
  },
  silentShift: function(e, r) {
    return Ye(e) ? this.shift(e, !0) : Ne(e) && Te(r) && this.shift(e, r, !0), this;
  },
  // get/set the rendered (i.e. on screen) positon of the element
  renderedPosition: function(e, r) {
    var a = this[0], n = this.cy(), i = n.zoom(), o = n.pan(), s = Ye(e) ? e : void 0, l = s !== void 0 || r !== void 0 && Ne(e);
    if (a && a.isNode())
      if (l)
        for (var u = 0; u < this.length; u++) {
          var f = this[u];
          r !== void 0 ? f.position(e, (r - o[e]) / i) : s !== void 0 && f.position(qf(s, i, o));
        }
      else {
        var v = a.position();
        return s = ii(v, i, o), e === void 0 ? s : s[e];
      }
    else if (!l)
      return;
    return this;
  },
  // get/set the position relative to the parent
  relativePosition: function(e, r) {
    var a = this[0], n = this.cy(), i = Ye(e) ? e : void 0, o = i !== void 0 || r !== void 0 && Ne(e), s = n.hasCompoundNodes();
    if (a && a.isNode())
      if (o)
        for (var l = 0; l < this.length; l++) {
          var u = this[l], f = s ? u.parent() : null, v = f && f.length > 0, d = v;
          v && (f = f[0]);
          var h = d ? f.position() : {
            x: 0,
            y: 0
          };
          r !== void 0 ? u.position(e, r + h[e]) : i !== void 0 && u.position({
            x: i.x + h.x,
            y: i.y + h.y
          });
        }
      else {
        var c = a.position(), p = s ? a.parent() : null, y = p && p.length > 0, g = y;
        y && (p = p[0]);
        var b = g ? p.position() : {
          x: 0,
          y: 0
        };
        return i = {
          x: c.x - b.x,
          y: c.y - b.y
        }, e === void 0 ? i : i[e];
      }
    else if (!o)
      return;
    return this;
  }
};
Qt.modelPosition = Qt.point = Qt.position;
Qt.modelPositions = Qt.points = Qt.positions;
Qt.renderedPoint = Qt.renderedPosition;
Qt.relativePoint = Qt.relativePosition;
var vp = wv, qa = function(e) {
  switch (e) {
    case "left":
    case "right-inside":
      return "left";
    case "right":
    case "left-inside":
      return "right";
    default:
      return "center";
  }
}, Ya = function(e) {
  switch (e) {
    case "top":
    case "bottom-inside":
      return "top";
    case "bottom":
    case "top-inside":
      return "bottom";
    default:
      return "center";
  }
}, hp = function(e) {
  switch (e) {
    case "left":
      return "right";
    case "right":
      return "left";
    case "left-inside":
      return "left";
    case "right-inside":
      return "right";
    default:
      return "center";
  }
}, va, Nr;
va = Nr = {};
Nr.renderedBoundingBox = function(t) {
  var e = this.boundingBox(t), r = this.cy(), a = r.zoom(), n = r.pan(), i = e.x1 * a + n.x, o = e.x2 * a + n.x, s = e.y1 * a + n.y, l = e.y2 * a + n.y;
  return {
    x1: i,
    x2: o,
    y1: s,
    y2: l,
    w: o - i,
    h: l - s
  };
};
var cp = function(e) {
  var r = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : "main";
  if (!e || !e.cy().styleEnabled())
    return null;
  var a = r === "main" ? void 0 : r, n = e._private, i = n.labelPolygonCache, o = Ru(e), s = i == null || i[r] == null || n.styleDirty || n.labelPolygonPosKey !== o;
  if (!s)
    return i[r];
  e.recalculateRenderedStyle(), o = Ru(e), (n.labelPolygonCache == null || n.labelPolygonPosKey !== o) && (n.labelPolygonCache = {}, n.labelPolygonPosKey = o);
  var l = dp(e, a);
  return n.labelPolygonCache[r] = l, l;
};
Nr.dirtyCompoundBoundsCache = function() {
  var t = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : !1, e = this.cy();
  return !e.styleEnabled() || !e.hasCompoundNodes() ? this : (this.forEachUp(function(r) {
    if (r.isParent()) {
      var a = r._private;
      a.compoundBoundsClean = !1, a.bbCache = null, t || r.emitAndNotify("bounds");
    }
  }), this);
};
Nr.updateCompoundBounds = function() {
  var t = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : !1, e = this.cy();
  if (!e.styleEnabled() || !e.hasCompoundNodes())
    return this;
  if (!t && e.batching())
    return this;
  function r(o) {
    if (!o.isParent())
      return;
    var s = o._private, l = o.children(), u = o.pstyle("compound-sizing-wrt-labels").value === "include", f = {
      width: {
        val: o.pstyle("min-width").pfValue,
        left: o.pstyle("min-width-bias-left"),
        right: o.pstyle("min-width-bias-right")
      },
      height: {
        val: o.pstyle("min-height").pfValue,
        top: o.pstyle("min-height-bias-top"),
        bottom: o.pstyle("min-height-bias-bottom")
      }
    }, v = l.boundingBox({
      includeLabels: u,
      includeOverlays: !1,
      // updating the compound bounds happens outside of the regular
      // cache cycle (i.e. before fired events)
      useCache: !1
    }), d = s.position;
    (v.w === 0 || v.h === 0) && (v = {
      w: o.pstyle("width").pfValue,
      h: o.pstyle("height").pfValue
    }, v.x1 = d.x - v.w / 2, v.x2 = d.x + v.w / 2, v.y1 = d.y - v.h / 2, v.y2 = d.y + v.h / 2);
    function h(O, P, B) {
      var R = 0, I = 0, E = P + B;
      return O > 0 && E > 0 && (R = P / E * O, I = B / E * O), {
        biasDiff: R,
        biasComplementDiff: I
      };
    }
    function c(O, P, B, R) {
      if (B.units === "%")
        switch (R) {
          case "width":
            return O > 0 ? B.pfValue * O : 0;
          case "height":
            return P > 0 ? B.pfValue * P : 0;
          case "average":
            return O > 0 && P > 0 ? B.pfValue * (O + P) / 2 : 0;
          case "min":
            return O > 0 && P > 0 ? O > P ? B.pfValue * P : B.pfValue * O : 0;
          case "max":
            return O > 0 && P > 0 ? O > P ? B.pfValue * O : B.pfValue * P : 0;
          default:
            return 0;
        }
      else return B.units === "px" ? B.pfValue : 0;
    }
    var p = f.width.left.value;
    f.width.left.units === "px" && f.width.val > 0 && (p = p * 100 / f.width.val);
    var y = f.width.right.value;
    f.width.right.units === "px" && f.width.val > 0 && (y = y * 100 / f.width.val);
    var g = f.height.top.value;
    f.height.top.units === "px" && f.height.val > 0 && (g = g * 100 / f.height.val);
    var b = f.height.bottom.value;
    f.height.bottom.units === "px" && f.height.val > 0 && (b = b * 100 / f.height.val);
    var m = h(f.width.val - v.w, p, y), w = m.biasDiff, x = m.biasComplementDiff, S = h(f.height.val - v.h, g, b), T = S.biasDiff, M = S.biasComplementDiff;
    s.autoPadding = c(v.w, v.h, o.pstyle("padding"), o.pstyle("padding-relative-to").value), s.autoWidth = Math.max(v.w, f.width.val), d.x = (-w + v.x1 + v.x2 + x) / 2, s.autoHeight = Math.max(v.h, f.height.val), d.y = (-T + v.y1 + v.y2 + M) / 2;
  }
  for (var a = 0; a < this.length; a++) {
    var n = this[a], i = n._private;
    (!i.compoundBoundsClean || t) && (r(n), e.batching() || (i.compoundBoundsClean = !0));
  }
  return this;
};
var Ht = function(e) {
  return e === 1 / 0 || e === -1 / 0 ? 0 : e;
}, Zt = function(e, r, a, n, i) {
  n - r === 0 || i - a === 0 || r == null || a == null || n == null || i == null || (e.x1 = r < e.x1 ? r : e.x1, e.x2 = n > e.x2 ? n : e.x2, e.y1 = a < e.y1 ? a : e.y1, e.y2 = i > e.y2 ? i : e.y2, e.w = e.x2 - e.x1, e.h = e.y2 - e.y1);
}, yr = function(e, r) {
  return r == null ? e : Zt(e, r.x1, r.y1, r.x2, r.y2);
}, mr = function(e, r, a) {
  return Ct(e, r, a);
}, dp = function(e, r) {
  if (!e.cy().headless()) {
    var a = e._private, n = r ? r + "-" : "", i = e.pstyle(n + "label").strValue;
    if (!i)
      return null;
    e.boundingBox({
      includeLabels: !0
    });
    var o = r || "main", s = a.labelBounds[o];
    if (!s)
      return null;
    var l = mr(a.rscratch, "labelX", r), u = mr(a.rscratch, "labelY", r), f = mr(a.rscratch, "labelAngle", r), v = e.pstyle(n + "text-margin-x").pfValue, d = e.pstyle(n + "text-margin-y").pfValue;
    return ev(s, l, u, f, v, d, 0);
  }
}, yn = function(e, r, a) {
  if (!r.cy().headless()) {
    var n = r._private, i = n.rstyle, o = i.arrowWidths != null && i.arrowWidths[a] != null ? i.arrowWidths[a] : i.arrowWidth, s = o / 2, l = r.pstyle(a + "-arrow-shape").value, u, f;
    if (l !== "none") {
      a === "source" ? (u = i.srcX, f = i.srcY) : a === "target" ? (u = i.tgtX, f = i.tgtY) : (u = i.midX, f = i.midY);
      var v = n.arrowBounds = n.arrowBounds || {}, d = v[a] = v[a] || {};
      d.x1 = u - s, d.y1 = f - s, d.x2 = u + s, d.y2 = f + s, d.w = d.x2 - d.x1, d.h = d.y2 - d.y1, Sn(d, 1), Zt(e, d.x1, d.y1, d.x2, d.y2);
    }
  }
}, Uo = function(e, r, a) {
  if (!r.cy().headless()) {
    var n;
    a ? n = a + "-" : n = "";
    var i = r._private, o = i.rstyle, s = r.pstyle(n + "label").strValue;
    if (s) {
      var l = r.pstyle("text-halign"), u = r.pstyle("text-valign"), f = mr(o, "labelWidth", a), v = mr(o, "labelHeight", a), d = mr(o, "labelX", a), h = mr(o, "labelY", a), c = r.pstyle(n + "text-margin-x").pfValue, p = r.pstyle(n + "text-margin-y").pfValue, y = r.isEdge(), g = r.pstyle(n + "text-rotation"), b = r.pstyle("text-outline-width").pfValue, m = r.pstyle("text-border-width").pfValue, w = m / 2, x = r.pstyle("text-background-padding").pfValue, S = 2, T = v, M = f, O = M / 2, P = T / 2, B, R, I, E;
      if (y)
        B = d - O, R = d + O, I = h - P, E = h + P;
      else {
        switch (qa(l.value)) {
          case "left":
            B = d - M, R = d;
            break;
          case "center":
            B = d - O, R = d + O;
            break;
          case "right":
            B = d, R = d + M;
            break;
        }
        switch (Ya(u.value)) {
          case "top":
            I = h - T, E = h;
            break;
          case "center":
            I = h - P, E = h + P;
            break;
          case "bottom":
            I = h, E = h + T;
            break;
        }
      }
      var C = c - Math.max(b, w) - x - S, A = c + Math.max(b, w) + x + S, D = p - Math.max(b, w) - x - S, L = p + Math.max(b, w) + x + S;
      B += C, R += A, I += D, E += L;
      var z = a || "main", F = i.labelBounds, k = F[z] = F[z] || {};
      k.x1 = B, k.y1 = I, k.x2 = R, k.y2 = E, k.w = R - B, k.h = E - I, k.leftPad = C, k.rightPad = A, k.topPad = D, k.botPad = L;
      var U = y && g.strValue === "autorotate", Y = g.pfValue != null && g.pfValue !== 0;
      if (U || Y) {
        var Z = U ? mr(i.rstyle, "labelAngle", a) : g.pfValue, W = Math.cos(Z), X = Math.sin(Z), ee = d + c, re = h + p, V = function(pe, le) {
          return pe = pe - ee, le = le - re, {
            x: pe * W - le * X + ee,
            y: pe * X + le * W + re
          };
        }, G = V(B, I), H = V(B, E), K = V(R, I), te = V(R, E);
        B = Math.min(G.x, H.x, K.x, te.x), R = Math.max(G.x, H.x, K.x, te.x), I = Math.min(G.y, H.y, K.y, te.y), E = Math.max(G.y, H.y, K.y, te.y);
      }
      var ae = z + "Rot", me = F[ae] = F[ae] || {};
      me.x1 = B, me.y1 = I, me.x2 = R, me.y2 = E, me.w = R - B, me.h = E - I, Zt(e, B, I, R, E), Zt(i.labelBounds.all, B, I, R, E);
    }
    return e;
  }
}, Lu = function(e, r) {
  if (!r.cy().headless()) {
    var a = r.pstyle("outline-opacity").value, n = r.pstyle("outline-width").value, i = r.pstyle("outline-offset").value, o = n + i;
    xv(e, r, a, o, "outside", o / 2);
  }
}, xv = function(e, r, a, n, i, o) {
  if (!(a === 0 || n <= 0 || i === "inside")) {
    var s = r.cy(), l = s.renderer(), u = l.nodeShapes[l.getNodeShape(r)];
    if (u) {
      var f = r.position(), v = f.x, d = f.y, h = r.width(), c = r.height();
      if (u.hasMiterBounds) {
        i === "center" && (n /= 2);
        var p = u.miterBounds(v, d, h, c, n);
        yr(e, p);
      } else o != null && o > 0 && An(e, [o, o, o, o]);
    }
  }
}, gp = function(e, r) {
  if (!r.cy().headless()) {
    var a = r.pstyle("border-opacity").value, n = r.pstyle("border-width").pfValue, i = r.pstyle("border-position").value;
    xv(e, r, a, n, i);
  }
}, pp = function(e, r) {
  var a = e._private.cy, n = a.styleEnabled(), i = a.headless(), o = St(), s = e._private, l = e.isNode(), u = e.isEdge(), f, v, d, h, c, p, y = s.rstyle, g = l && n ? e.pstyle("bounds-expansion").pfValue : [0], b = function(Ae) {
    return Ae.pstyle("display").value !== "none";
  }, m = !n || b(e) && (!u || b(e.source()) && b(e.target()));
  if (m) {
    var w = 0, x = 0;
    n && r.includeOverlays && (w = e.pstyle("overlay-opacity").value, w !== 0 && (x = e.pstyle("overlay-padding").value));
    var S = 0, T = 0;
    n && r.includeUnderlays && (S = e.pstyle("underlay-opacity").value, S !== 0 && (T = e.pstyle("underlay-padding").value));
    var M = Math.max(x, T), O = 0, P = 0;
    if (n && (O = e.pstyle("width").pfValue, P = O / 2), l && r.includeNodes) {
      var B = e.position();
      c = B.x, p = B.y;
      var R = e.outerWidth(), I = R / 2, E = e.outerHeight(), C = E / 2;
      f = c - I, v = c + I, d = p - C, h = p + C, Zt(o, f, d, v, h), n && Lu(o, e), n && r.includeOutlines && !i && Lu(o, e), n && gp(o, e);
    } else if (u && r.includeEdges)
      if (n && !i) {
        var A = e.pstyle("curve-style").strValue;
        if (f = Math.min(y.srcX, y.midX, y.tgtX), v = Math.max(y.srcX, y.midX, y.tgtX), d = Math.min(y.srcY, y.midY, y.tgtY), h = Math.max(y.srcY, y.midY, y.tgtY), f -= P, v += P, d -= P, h += P, Zt(o, f, d, v, h), A === "haystack") {
          var D = y.haystackPts;
          if (D && D.length === 2) {
            if (f = D[0].x, d = D[0].y, v = D[1].x, h = D[1].y, f > v) {
              var L = f;
              f = v, v = L;
            }
            if (d > h) {
              var z = d;
              d = h, h = z;
            }
            Zt(o, f - P, d - P, v + P, h + P);
          }
        } else if (A === "bezier" || A === "unbundled-bezier" || br(A, "segments") || br(A, "taxi")) {
          var F;
          switch (A) {
            case "bezier":
            case "unbundled-bezier":
              F = y.bezierPts;
              break;
            case "segments":
            case "taxi":
            case "round-segments":
            case "round-taxi":
              F = y.linePts;
              break;
          }
          if (F != null)
            for (var k = 0; k < F.length; k++) {
              var U = F[k];
              f = U.x - P, v = U.x + P, d = U.y - P, h = U.y + P, Zt(o, f, d, v, h);
            }
        }
      } else {
        var Y = e.source(), Z = Y.position(), W = e.target(), X = W.position();
        if (f = Z.x, v = X.x, d = Z.y, h = X.y, f > v) {
          var ee = f;
          f = v, v = ee;
        }
        if (d > h) {
          var re = d;
          d = h, h = re;
        }
        f -= P, v += P, d -= P, h += P, Zt(o, f, d, v, h);
      }
    if (n && r.includeEdges && u && (yn(o, e, "mid-source"), yn(o, e, "mid-target"), yn(o, e, "source"), yn(o, e, "target")), n) {
      var V = e.pstyle("ghost").value === "yes";
      if (V) {
        var G = e.pstyle("ghost-offset-x").pfValue, H = e.pstyle("ghost-offset-y").pfValue;
        Zt(o, o.x1 + G, o.y1 + H, o.x2 + G, o.y2 + H);
      }
    }
    var K = s.bodyBounds = s.bodyBounds || {};
    cl(K, o), An(K, g), Sn(K, 1), n && (f = o.x1, v = o.x2, d = o.y1, h = o.y2, Zt(o, f - M, d - M, v + M, h + M));
    var te = s.overlayBounds = s.overlayBounds || {};
    cl(te, o), An(te, g), Sn(te, 1);
    var ae = s.labelBounds = s.labelBounds || {};
    ae.all != null ? _c(ae.all) : ae.all = St(), n && r.includeLabels && (r.includeMainLabels && Uo(o, e, null), u && (r.includeSourceLabels && Uo(o, e, "source"), r.includeTargetLabels && Uo(o, e, "target")));
  }
  return o.x1 = Ht(o.x1), o.y1 = Ht(o.y1), o.x2 = Ht(o.x2), o.y2 = Ht(o.y2), o.w = Ht(o.x2 - o.x1), o.h = Ht(o.y2 - o.y1), o.w > 0 && o.h > 0 && m && (An(o, g), Sn(o, 1)), o;
}, Tv = function(e) {
  var r = 0, a = function(o) {
    return (o ? 1 : 0) << r++;
  }, n = 0;
  return n += a(e.incudeNodes), n += a(e.includeEdges), n += a(e.includeLabels), n += a(e.includeMainLabels), n += a(e.includeSourceLabels), n += a(e.includeTargetLabels), n += a(e.includeOverlays), n += a(e.includeOutlines), n;
}, Cv = function(e) {
  var r = function(s) {
    return Math.round(s);
  };
  if (e.isEdge()) {
    var a = e.source().position(), n = e.target().position();
    return Hn([r(a.x), r(a.y), r(n.x), r(n.y)]);
  } else {
    var i = e.position();
    return Hn([r(i.x), r(i.y)]);
  }
}, Mu = function(e, r) {
  var a = e._private, n, i = e.isEdge(), o = r == null ? Nu : Tv(r), s = o === Nu;
  if (a.bbCache == null ? (n = pp(e, Wa), a.bbCache = n, a.bbCachePosKey = Cv(e)) : n = a.bbCache, !s) {
    var l = e.isNode();
    n = St(), (r.includeNodes && l || r.includeEdges && !l) && (r.includeOverlays ? yr(n, a.overlayBounds) : yr(n, a.bodyBounds)), r.includeLabels && (r.includeMainLabels && (!i || r.includeSourceLabels && r.includeTargetLabels) ? yr(n, a.labelBounds.all) : (r.includeMainLabels && yr(n, a.labelBounds.mainRot), r.includeSourceLabels && yr(n, a.labelBounds.sourceRot), r.includeTargetLabels && yr(n, a.labelBounds.targetRot))), n.w = n.x2 - n.x1, n.h = n.y2 - n.y1;
  }
  return n;
}, Ru = function(e) {
  var r = e.pstyle("text-rotation").pfValue || 0;
  if (e.isEdge()) {
    var a = e.source().position(), n = e.target().position();
    return Hn([Math.round(a.x), Math.round(a.y), Math.round(n.x), Math.round(n.y), Math.round(r * 1e3)]);
  } else {
    var i = e.position();
    return Hn([Math.round(i.x), Math.round(i.y), Math.round(r * 1e3)]);
  }
}, Wa = {
  includeNodes: !0,
  includeEdges: !0,
  includeLabels: !0,
  includeMainLabels: !0,
  includeSourceLabels: !0,
  includeTargetLabels: !0,
  includeOverlays: !0,
  includeUnderlays: !0,
  includeOutlines: !0,
  useCache: !0
}, Nu = Tv(Wa), Pu = xt(Wa);
Nr.boundingBox = function(t) {
  var e, r = t === void 0 || t.useCache === void 0 || t.useCache === !0, a = ha(function(f) {
    var v = f._private;
    return v.bbCache == null || v.styleDirty || v.bbCachePosKey !== Cv(f);
  }, function(f) {
    return f.id();
  });
  if (r && this.length === 1 && !a(this[0]))
    t === void 0 ? t = Wa : t = Pu(t), e = Mu(this[0], t);
  else {
    e = St(), t = t || Wa;
    var n = Pu(t), i = this, o = i.cy(), s = o.styleEnabled();
    this.edges().forEach(a), this.nodes().forEach(a), s && (this.cleanStyle(), this.recalculateRenderedStyle(r)), this.updateCompoundBounds(!r);
    for (var l = 0; l < i.length; l++) {
      var u = i[l];
      a(u) && u.dirtyBoundingBoxCache(), yr(e, Mu(u, n));
    }
  }
  return e.x1 = Ht(e.x1), e.y1 = Ht(e.y1), e.x2 = Ht(e.x2), e.y2 = Ht(e.y2), e.w = Ht(e.x2 - e.x1), e.h = Ht(e.y2 - e.y1), e;
};
Nr.dirtyBoundingBoxCache = function() {
  for (var t = 0; t < this.length; t++) {
    var e = this[t]._private;
    e.bbCache = null, e.bbCachePosKey = null, e.bodyBounds = null, e.overlayBounds = null, e.labelBounds.all = null, e.labelBounds.source = null, e.labelBounds.target = null, e.labelBounds.main = null, e.labelBounds.sourceRot = null, e.labelBounds.targetRot = null, e.labelBounds.mainRot = null, e.arrowBounds.source = null, e.arrowBounds.target = null, e.arrowBounds["mid-source"] = null, e.arrowBounds["mid-target"] = null, e.labelPolygonCache = {}, e.labelPolygonPosKey = null;
  }
  return this.emitAndNotify("bounds"), this;
};
Nr.boundingBoxAt = function(t) {
  var e = this.nodes(), r = this.cy(), a = r.hasCompoundNodes(), n = r.collection();
  if (a && (n = e.filter(function(u) {
    return u.isParent();
  }), e = e.not(n)), Ye(t)) {
    var i = t;
    t = function() {
      return i;
    };
  }
  var o = function(f, v) {
    return f._private.bbAtOldPos = t(f, v);
  }, s = function(f) {
    return f._private.bbAtOldPos;
  };
  r.startBatch(), e.forEach(o).silentPositions(t), a && (n.dirtyCompoundBoundsCache(), n.dirtyBoundingBoxCache(), n.updateCompoundBounds(!0));
  var l = $c(this.boundingBox({
    useCache: !1
  }));
  return e.silentPositions(s), a && (n.dirtyCompoundBoundsCache(), n.dirtyBoundingBoxCache(), n.updateCompoundBounds(!0)), r.endBatch(), l;
};
va.boundingbox = va.bb = va.boundingBox;
va.renderedBoundingbox = va.renderedBoundingBox;
var yp = Nr, Na, rn;
Na = rn = {};
var Sv = function(e) {
  e.uppercaseName = Ws(e.name), e.autoName = "auto" + e.uppercaseName, e.labelName = "label" + e.uppercaseName, e.outerName = "outer" + e.uppercaseName, e.uppercaseOuterName = Ws(e.outerName), Na[e.name] = function() {
    var a = this[0], n = a._private, i = n.cy, o = i._private.styleEnabled;
    if (a)
      if (o) {
        if (a.isParent())
          return a.updateCompoundBounds(), n[e.autoName] || 0;
        var s = a.pstyle(e.name);
        return s.strValue === "label" ? (a.recalculateRenderedStyle(), n.rstyle[e.labelName] || 0) : s.pfValue;
      } else
        return 1;
  }, Na["outer" + e.uppercaseName] = function() {
    var a = this[0], n = a._private, i = n.cy, o = i._private.styleEnabled;
    if (a)
      if (o) {
        var s = a[e.name](), l = a.pstyle("border-position").value, u;
        l === "center" ? u = a.pstyle("border-width").pfValue : l === "outside" ? u = 2 * a.pstyle("border-width").pfValue : u = 0;
        var f = 2 * a.padding();
        return s + u + f;
      } else
        return 1;
  }, Na["rendered" + e.uppercaseName] = function() {
    var a = this[0];
    if (a) {
      var n = a[e.name]();
      return n * this.cy().zoom();
    }
  }, Na["rendered" + e.uppercaseOuterName] = function() {
    var a = this[0];
    if (a) {
      var n = a[e.outerName]();
      return n * this.cy().zoom();
    }
  };
};
Sv({
  name: "width"
});
Sv({
  name: "height"
});
rn.padding = function() {
  var t = this[0], e = t._private;
  return t.isParent() ? (t.updateCompoundBounds(), e.autoPadding !== void 0 ? e.autoPadding : t.pstyle("padding").pfValue) : t.pstyle("padding").pfValue;
};
rn.paddedHeight = function() {
  var t = this[0];
  return t.height() + 2 * t.padding();
};
rn.paddedWidth = function() {
  var t = this[0];
  return t.width() + 2 * t.padding();
};
var mp = rn, bp = function(e, r) {
  if (e.isEdge() && e.takesUpSpace())
    return r(e);
}, wp = function(e, r) {
  if (e.isEdge() && e.takesUpSpace()) {
    var a = e.cy();
    return ii(r(e), a.zoom(), a.pan());
  }
}, Ep = function(e, r) {
  if (e.isEdge() && e.takesUpSpace()) {
    var a = e.cy(), n = a.pan(), i = a.zoom();
    return r(e).map(function(o) {
      return ii(o, i, n);
    });
  }
}, xp = function(e) {
  return e.renderer().getControlPoints(e);
}, Tp = function(e) {
  return e.renderer().getSegmentPoints(e);
}, Cp = function(e) {
  return e.renderer().getSourceEndpoint(e);
}, Sp = function(e) {
  return e.renderer().getTargetEndpoint(e);
}, Ap = function(e) {
  return e.renderer().getEdgeMidpoint(e);
}, Ou = {
  controlPoints: {
    get: xp,
    mult: !0
  },
  segmentPoints: {
    get: Tp,
    mult: !0
  },
  sourceEndpoint: {
    get: Cp
  },
  targetEndpoint: {
    get: Sp
  },
  midpoint: {
    get: Ap
  }
}, Dp = function(e) {
  return "rendered" + e[0].toUpperCase() + e.substr(1);
}, Lp = Object.keys(Ou).reduce(function(t, e) {
  var r = Ou[e], a = Dp(e);
  return t[e] = function() {
    return bp(this, r.get);
  }, r.mult ? t[a] = function() {
    return Ep(this, r.get);
  } : t[a] = function() {
    return wp(this, r.get);
  }, t;
}, {}), Mp = Ie({}, vp, yp, mp, Lp);
var Av = function(e, r) {
  this.recycle(e, r);
};
function Sa() {
  return !1;
}
function mn() {
  return !0;
}
Av.prototype = {
  instanceString: function() {
    return "event";
  },
  recycle: function(e, r) {
    if (this.isImmediatePropagationStopped = this.isPropagationStopped = this.isDefaultPrevented = Sa, e != null && e.preventDefault ? (this.type = e.type, this.isDefaultPrevented = e.defaultPrevented ? mn : Sa) : e != null && e.type ? r = e : this.type = e, r != null && (this.originalEvent = r.originalEvent, this.type = r.type != null ? r.type : this.type, this.cy = r.cy, this.target = r.target, this.position = r.position, this.renderedPosition = r.renderedPosition, this.namespace = r.namespace, this.layout = r.layout), this.cy != null && this.position != null && this.renderedPosition == null) {
      var a = this.position, n = this.cy.zoom(), i = this.cy.pan();
      this.renderedPosition = {
        x: a.x * n + i.x,
        y: a.y * n + i.y
      };
    }
    this.timeStamp = e && e.timeStamp || Date.now();
  },
  preventDefault: function() {
    this.isDefaultPrevented = mn;
    var e = this.originalEvent;
    e && e.preventDefault && e.preventDefault();
  },
  stopPropagation: function() {
    this.isPropagationStopped = mn;
    var e = this.originalEvent;
    e && e.stopPropagation && e.stopPropagation();
  },
  stopImmediatePropagation: function() {
    this.isImmediatePropagationStopped = mn, this.stopPropagation();
  },
  isDefaultPrevented: Sa,
  isPropagationStopped: Sa,
  isImmediatePropagationStopped: Sa
};
var Dv = /^([^.]+)(\.(?:[^.]+))?$/, Rp = ".*", Lv = {
  qualifierCompare: function(e, r) {
    return e === r;
  },
  eventMatches: function() {
    return !0;
  },
  addEventFields: function() {
  },
  callbackContext: function(e) {
    return e;
  },
  beforeEmit: function() {
  },
  afterEmit: function() {
  },
  bubble: function() {
    return !1;
  },
  parent: function() {
    return null;
  },
  context: null
}, Iu = Object.keys(Lv), Np = {};
function hi() {
  for (var t = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : Np, e = arguments.length > 1 ? arguments[1] : void 0, r = 0; r < Iu.length; r++) {
    var a = Iu[r];
    this[a] = t[a] || Lv[a];
  }
  this.context = e || this.context, this.listeners = [], this.emitting = 0;
}
var Lr = hi.prototype, Mv = function(e, r, a, n, i, o, s) {
  ot(n) && (i = n, n = null), s && (o == null ? o = s : o = Ie({}, o, s));
  for (var l = et(a) ? a : a.split(/\s+/), u = 0; u < l.length; u++) {
    var f = l[u];
    if (!Tr(f)) {
      var v = f.match(Dv);
      if (v) {
        var d = v[1], h = v[2] ? v[2] : null, c = r(e, f, d, h, n, i, o);
        if (c === !1)
          break;
      }
    }
  }
}, Bu = function(e, r) {
  return e.addEventFields(e.context, r), new Av(r.type, r);
}, Pp = function(e, r, a) {
  if (Fh(a)) {
    r(e, a);
    return;
  } else if (Ye(a)) {
    r(e, Bu(e, a));
    return;
  }
  for (var n = et(a) ? a : a.split(/\s+/), i = 0; i < n.length; i++) {
    var o = n[i];
    if (!Tr(o)) {
      var s = o.match(Dv);
      if (s) {
        var l = s[1], u = s[2] ? s[2] : null, f = Bu(e, {
          type: l,
          namespace: u,
          target: e.context
        });
        r(e, f);
      }
    }
  }
};
Lr.on = Lr.addListener = function(t, e, r, a, n) {
  return Mv(this, function(i, o, s, l, u, f, v) {
    ot(f) && i.listeners.push({
      event: o,
      // full event string
      callback: f,
      // callback to run
      type: s,
      // the event type (e.g. 'click')
      namespace: l,
      // the event namespace (e.g. ".foo")
      qualifier: u,
      // a restriction on whether to match this emitter
      conf: v
      // additional configuration
    });
  }, t, e, r, a, n), this;
};
Lr.one = function(t, e, r, a) {
  return this.on(t, e, r, a, {
    one: !0
  });
};
Lr.removeListener = Lr.off = function(t, e, r, a) {
  var n = this;
  this.emitting !== 0 && (this.listeners = mc(this.listeners));
  for (var i = this.listeners, o = function(u) {
    var f = i[u];
    Mv(n, function(v, d, h, c, p, y) {
      if ((f.type === h || t === "*") && (!c && f.namespace !== ".*" || f.namespace === c) && (!p || v.qualifierCompare(f.qualifier, p)) && (!y || f.callback === y))
        return i.splice(u, 1), !1;
    }, t, e, r, a);
  }, s = i.length - 1; s >= 0; s--)
    o(s);
  return this;
};
Lr.removeAllListeners = function() {
  return this.removeListener("*");
};
Lr.emit = Lr.trigger = function(t, e, r) {
  var a = this.listeners, n = a.length;
  return this.emitting++, et(e) || (e = [e]), Pp(this, function(i, o) {
    r != null && (a = [{
      event: o.event,
      type: o.type,
      namespace: o.namespace,
      callback: r
    }], n = a.length);
    for (var s = function() {
      var f = a[l];
      if (f.type === o.type && (!f.namespace || f.namespace === o.namespace || f.namespace === Rp) && i.eventMatches(i.context, f, o)) {
        var v = [o];
        e != null && wc(v, e), i.beforeEmit(i.context, f, o), f.conf && f.conf.one && (i.listeners = i.listeners.filter(function(c) {
          return c !== f;
        }));
        var d = i.callbackContext(i.context, f, o), h = f.callback.apply(d, v);
        i.afterEmit(i.context, f, o), h === !1 && (o.stopPropagation(), o.preventDefault());
      }
    }, l = 0; l < n; l++)
      s();
    i.bubble(i.context) && !o.isPropagationStopped() && i.parent(i.context).emit(o, e);
  }, t), this.emitting--, this;
};
var Op = {
  qualifierCompare: function(e, r) {
    return e == null || r == null ? e == null && r == null : e.sameText(r);
  },
  eventMatches: function(e, r, a) {
    var n = r.qualifier;
    return n != null ? e !== a.target && Za(a.target) && n.matches(a.target) : !0;
  },
  addEventFields: function(e, r) {
    r.cy = e.cy(), r.target = e;
  },
  callbackContext: function(e, r, a) {
    return r.qualifier != null ? a.target : e;
  },
  beforeEmit: function(e, r) {
    r.conf && r.conf.once && r.conf.onceCollection.removeListener(r.event, r.qualifier, r.callback);
  },
  bubble: function() {
    return !0;
  },
  parent: function(e) {
    return e.isChild() ? e.parent() : e.cy();
  }
}, bn = function(e) {
  return Ne(e) ? new Ar(e) : e;
}, Rv = {
  createEmitter: function() {
    for (var e = 0; e < this.length; e++) {
      var r = this[e], a = r._private;
      a.emitter || (a.emitter = new hi(Op, r));
    }
    return this;
  },
  emitter: function() {
    return this._private.emitter;
  },
  on: function(e, r, a) {
    for (var n = bn(r), i = 0; i < this.length; i++) {
      var o = this[i];
      o.emitter().on(e, n, a);
    }
    return this;
  },
  removeListener: function(e, r, a) {
    for (var n = bn(r), i = 0; i < this.length; i++) {
      var o = this[i];
      o.emitter().removeListener(e, n, a);
    }
    return this;
  },
  removeAllListeners: function() {
    for (var e = 0; e < this.length; e++) {
      var r = this[e];
      r.emitter().removeAllListeners();
    }
    return this;
  },
  one: function(e, r, a) {
    for (var n = bn(r), i = 0; i < this.length; i++) {
      var o = this[i];
      o.emitter().one(e, n, a);
    }
    return this;
  },
  once: function(e, r, a) {
    for (var n = bn(r), i = 0; i < this.length; i++) {
      var o = this[i];
      o.emitter().on(e, n, a, {
        once: !0,
        onceCollection: this
      });
    }
  },
  emit: function(e, r) {
    for (var a = 0; a < this.length; a++) {
      var n = this[a];
      n.emitter().emit(e, r);
    }
    return this;
  },
  emitAndNotify: function(e, r) {
    if (this.length !== 0)
      return this.cy().notify(e, this), this.emit(e, r), this;
  }
};
_e.eventAliasesOn(Rv);
var Nv = {
  nodes: function(e) {
    return this.filter(function(r) {
      return r.isNode();
    }).filter(e);
  },
  edges: function(e) {
    return this.filter(function(r) {
      return r.isEdge();
    }).filter(e);
  },
  // internal helper to get nodes and edges as separate collections with single iteration over elements
  byGroup: function() {
    for (var e = this.spawn(), r = this.spawn(), a = 0; a < this.length; a++) {
      var n = this[a];
      n.isNode() ? e.push(n) : r.push(n);
    }
    return {
      nodes: e,
      edges: r
    };
  },
  filter: function(e, r) {
    if (e === void 0)
      return this;
    if (Ne(e) || Vt(e))
      return new Ar(e).filter(this);
    if (ot(e)) {
      for (var a = this.spawn(), n = this, i = 0; i < n.length; i++) {
        var o = n[i], s = r ? e.apply(r, [o, i, n]) : e(o, i, n);
        s && a.push(o);
      }
      return a;
    }
    return this.spawn();
  },
  not: function(e) {
    if (e) {
      Ne(e) && (e = this.filter(e));
      for (var r = this.spawn(), a = 0; a < this.length; a++) {
        var n = this[a], i = e.has(n);
        i || r.push(n);
      }
      return r;
    } else
      return this;
  },
  absoluteComplement: function() {
    var e = this.cy();
    return e.mutableElements().not(this);
  },
  intersect: function(e) {
    if (Ne(e)) {
      var r = e;
      return this.filter(r);
    }
    for (var a = this.spawn(), n = this, i = e, o = this.length < e.length, s = o ? n : i, l = o ? i : n, u = 0; u < s.length; u++) {
      var f = s[u];
      l.has(f) && a.push(f);
    }
    return a;
  },
  xor: function(e) {
    var r = this._private.cy;
    Ne(e) && (e = r.$(e));
    var a = this.spawn(), n = this, i = e, o = function(l, u) {
      for (var f = 0; f < l.length; f++) {
        var v = l[f], d = v._private.data.id, h = u.hasElementWithId(d);
        h || a.push(v);
      }
    };
    return o(n, i), o(i, n), a;
  },
  diff: function(e) {
    var r = this._private.cy;
    Ne(e) && (e = r.$(e));
    var a = this.spawn(), n = this.spawn(), i = this.spawn(), o = this, s = e, l = function(f, v, d) {
      for (var h = 0; h < f.length; h++) {
        var c = f[h], p = c._private.data.id, y = v.hasElementWithId(p);
        y ? i.merge(c) : d.push(c);
      }
    };
    return l(o, s, a), l(s, o, n), {
      left: a,
      right: n,
      both: i
    };
  },
  add: function(e) {
    var r = this._private.cy;
    if (!e)
      return this;
    if (Ne(e)) {
      var a = e;
      e = r.mutableElements().filter(a);
    }
    for (var n = this.spawnSelf(), i = 0; i < e.length; i++) {
      var o = e[i], s = !this.has(o);
      s && n.push(o);
    }
    return n;
  },
  // in place merge on calling collection
  merge: function(e) {
    var r = this._private, a = r.cy;
    if (!e)
      return this;
    if (e && Ne(e)) {
      var n = e;
      e = a.mutableElements().filter(n);
    }
    for (var i = r.map, o = 0; o < e.length; o++) {
      var s = e[o], l = s._private.data.id, u = !i.has(l);
      if (u) {
        var f = this.length++;
        this[f] = s, i.set(l, {
          ele: s,
          index: f
        });
      }
    }
    return this;
  },
  unmergeAt: function(e) {
    var r = this[e], a = r.id(), n = this._private, i = n.map;
    this[e] = void 0, i.delete(a);
    var o = e === this.length - 1;
    if (this.length > 1 && !o) {
      var s = this.length - 1, l = this[s], u = l._private.data.id;
      this[s] = void 0, this[e] = l, i.set(u, {
        ele: l,
        index: e
      });
    }
    return this.length--, this;
  },
  // remove single ele in place in calling collection
  unmergeOne: function(e) {
    e = e[0];
    var r = this._private, a = e._private.data.id, n = r.map, i = n.get(a);
    if (!i)
      return this;
    var o = i.index;
    return this.unmergeAt(o), this;
  },
  // remove eles in place on calling collection
  unmerge: function(e) {
    var r = this._private.cy;
    if (!e)
      return this;
    if (e && Ne(e)) {
      var a = e;
      e = r.mutableElements().filter(a);
    }
    for (var n = 0; n < e.length; n++)
      this.unmergeOne(e[n]);
    return this;
  },
  unmergeBy: function(e) {
    for (var r = this.length - 1; r >= 0; r--) {
      var a = this[r];
      e(a) && this.unmergeAt(r);
    }
    return this;
  },
  map: function(e, r) {
    for (var a = [], n = this, i = 0; i < n.length; i++) {
      var o = n[i], s = r ? e.apply(r, [o, i, n]) : e(o, i, n);
      a.push(s);
    }
    return a;
  },
  reduce: function(e, r) {
    for (var a = r, n = this, i = 0; i < n.length; i++)
      a = e(a, n[i], i, n);
    return a;
  },
  max: function(e, r) {
    for (var a = -1 / 0, n, i = this, o = 0; o < i.length; o++) {
      var s = i[o], l = r ? e.apply(r, [s, o, i]) : e(s, o, i);
      l > a && (a = l, n = s);
    }
    return {
      value: a,
      ele: n
    };
  },
  min: function(e, r) {
    for (var a = 1 / 0, n, i = this, o = 0; o < i.length; o++) {
      var s = i[o], l = r ? e.apply(r, [s, o, i]) : e(s, o, i);
      l < a && (a = l, n = s);
    }
    return {
      value: a,
      ele: n
    };
  },
  withinBox: function(e) {
    var r = this.cy(), a = r.renderer();
    r.styleEnabled() && this.recalculateRenderedStyle();
    var n = e.x2 != null ? e.x2 : e.x1 + e.w, i = e.y2 != null ? e.y2 : e.y1 + e.h, o = St({
      x1: Math.min(e.x1, n),
      x2: Math.max(e.x1, n),
      y1: Math.min(e.y1, i),
      y2: Math.max(e.y1, i)
    }), s = a.getAllInBox(o.x1, o.y1, o.x2, o.y2), l = this;
    return this.spawn(s.filter(function(u) {
      return l.has(u);
    }));
  },
  hit: function(e, r) {
    var a = this.cy(), n = a.renderer();
    return a.styleEnabled() && this.recalculateRenderedStyle(), this.spawn(n.hitTestAt(e.x, e.y, this, r));
  },
  polygonIntersection: function(e) {
    var r = this, a = r.cy();
    a.styleEnabled() && this.recalculateRenderedStyle();
    for (var n = [], i = 0; i < r.length; i++) {
      var o = r[i];
      if (o.boundingBox(), o.isEdge()) {
        var s = o._private.rscratch, l = o._private.rstyle, u = l.bezierPts || l.linePts || l.haystackPts;
        if (l.bezierPts && s.allpts && s.allpts.length >= 6) {
          var f = (s.allpts.length - 2) / 4, v = l.bezierPts.length / f;
          u = [{
            x: s.allpts[0],
            y: s.allpts[1]
          }];
          for (var d = 0; d < f; d++) {
            for (var h = 0; h < v; h++)
              u.push(l.bezierPts[d * v + h]);
            u.push({
              x: s.allpts[d * 4 + 4],
              y: s.allpts[d * 4 + 5]
            });
          }
        }
        if ((!u || u.length < 2) && s.startX != null && s.startY != null && s.endX != null && s.endY != null && (u = [{
          x: s.startX,
          y: s.startY
        }, {
          x: s.endX,
          y: s.endY
        }]), u && u.length > 1) {
          for (var c = !1, p = 0; p < u.length - 1 && !c; p++)
            ud(u[p], u[p + 1], e) && (n.push(o), c = !0);
          if (c)
            continue;
        }
      } else {
        var y = o._private.bodyBounds;
        if (y) {
          var g = [{
            x: y.x1,
            y: y.y1
          }, {
            x: y.x2,
            y: y.y1
          }, {
            x: y.x2,
            y: y.y2
          }, {
            x: y.x1,
            y: y.y2
          }];
          if (Oa(g, e)) {
            n.push(o);
            continue;
          }
        }
      }
      for (var b = o.isEdge() ? ["main", "source", "target"] : ["main"], m = !1, w = 0; w < b.length && !m; w++) {
        var x = cp(o, b[w]);
        x && x.length && Oa(x, e) && (n.push(o), m = !0);
      }
    }
    return this.spawn(n);
  }
}, Xe = Nv;
Xe.u = Xe["|"] = Xe["+"] = Xe.union = Xe.or = Xe.add;
Xe["\\"] = Xe["!"] = Xe["-"] = Xe.difference = Xe.relativeComplement = Xe.subtract = Xe.not;
Xe.n = Xe["&"] = Xe["."] = Xe.and = Xe.intersection = Xe.intersect;
Xe["^"] = Xe["(+)"] = Xe["(-)"] = Xe.symmetricDifference = Xe.symdiff = Xe.xor;
Xe.fnFilter = Xe.filterFn = Xe.stdFilter = Xe.filter;
Xe.complement = Xe.abscomp = Xe.absoluteComplement;
var Ip = {
  isNode: function() {
    return this.group() === "nodes";
  },
  isEdge: function() {
    return this.group() === "edges";
  },
  isLoop: function() {
    return this.isEdge() && this.source()[0] === this.target()[0];
  },
  isSimple: function() {
    return this.isEdge() && this.source()[0] !== this.target()[0];
  },
  group: function() {
    var e = this[0];
    if (e)
      return e._private.group;
  }
}, Pv = function(e, r) {
  var a = e.cy(), n = a.hasCompoundNodes();
  function i(f) {
    var v = f.pstyle("z-compound-depth");
    return v.value === "auto" ? n ? f.zDepth() : 0 : v.value === "bottom" ? -1 : v.value === "top" ? xs : 0;
  }
  var o = i(e) - i(r);
  if (o !== 0)
    return o;
  function s(f) {
    var v = f.pstyle("z-index-compare");
    return v.value === "auto" && f.isNode() ? 1 : 0;
  }
  var l = s(e) - s(r);
  if (l !== 0)
    return l;
  var u = e.pstyle("z-index").value - r.pstyle("z-index").value;
  return u !== 0 ? u : e.poolIndex() - r.poolIndex();
}, $n = {
  forEach: function(e, r) {
    if (ot(e))
      for (var a = this.length, n = 0; n < a; n++) {
        var i = this[n], o = r ? e.apply(r, [i, n, this]) : e(i, n, this);
        if (o === !1)
          break;
      }
    return this;
  },
  toArray: function() {
    for (var e = [], r = 0; r < this.length; r++)
      e.push(this[r]);
    return e;
  },
  slice: function(e, r) {
    var a = [], n = this.length;
    r == null && (r = n), e == null && (e = 0), e < 0 && (e = n + e), r < 0 && (r = n + r);
    for (var i = e; i >= 0 && i < r && i < n; i++)
      a.push(this[i]);
    return this.spawn(a);
  },
  size: function() {
    return this.length;
  },
  eq: function(e) {
    return this[e] || this.spawn();
  },
  first: function() {
    return this[0] || this.spawn();
  },
  last: function() {
    return this[this.length - 1] || this.spawn();
  },
  empty: function() {
    return this.length === 0;
  },
  nonempty: function() {
    return !this.empty();
  },
  sort: function(e) {
    if (!ot(e))
      return this;
    var r = this.toArray().sort(e);
    return this.spawn(r);
  },
  sortByZIndex: function() {
    return this.sort(Pv);
  },
  zDepth: function() {
    var e = this[0];
    if (e) {
      var r = e._private, a = r.group;
      if (a === "nodes") {
        var n = r.data.parent ? e.parents().size() : 0;
        return e.isParent() ? n : xs - 1;
      } else {
        var i = r.source, o = r.target, s = i.zDepth(), l = o.zDepth();
        return Math.max(s, l, 0);
      }
    }
  }
};
$n.each = $n.forEach;
var Bp = function() {
  var e = "undefined", r = (typeof Symbol > "u" ? "undefined" : gt(Symbol)) != e && gt(Symbol.iterator) != e;
  r && ($n[Symbol.iterator] = function() {
    var a = this, n = {
      value: void 0,
      done: !1
    }, i = 0, o = this.length;
    return Cf({
      next: function() {
        return i < o ? n.value = a[i++] : (n.value = void 0, n.done = !0), n;
      }
    }, Symbol.iterator, function() {
      return this;
    });
  });
};
Bp();
var Fp = xt({
  nodeDimensionsIncludeLabels: !1
}), Ln = {
  // Calculates and returns node dimensions { x, y } based on options given
  layoutDimensions: function(e) {
    e = Fp(e);
    var r;
    if (!this.takesUpSpace())
      r = {
        w: 0,
        h: 0
      };
    else if (e.nodeDimensionsIncludeLabels) {
      var a = this.boundingBox();
      r = {
        w: a.w,
        h: a.h
      };
    } else
      r = {
        w: this.outerWidth(),
        h: this.outerHeight()
      };
    return (r.w === 0 || r.h === 0) && (r.w = r.h = 1), r;
  },
  // using standard layout options, apply position function (w/ or w/o animation)
  layoutPositions: function(e, r, a) {
    var n = this.nodes().filter(function(x) {
      return !x.isParent();
    }), i = this.cy(), o = r.eles, s = function(S) {
      return S.id();
    }, l = ha(a, s);
    e.emit({
      type: "layoutstart",
      layout: e
    }), e.animations = [];
    var u = function(S, T, M) {
      var O = {
        x: T.x1 + T.w / 2,
        y: T.y1 + T.h / 2
      }, P = {
        // scale from center of bounding box (not necessarily 0,0)
        x: (M.x - O.x) * S,
        y: (M.y - O.y) * S
      };
      return {
        x: O.x + P.x,
        y: O.y + P.y
      };
    }, f = r.spacingFactor && r.spacingFactor !== 1, v = function() {
      if (!f)
        return null;
      for (var S = St(), T = 0; T < n.length; T++) {
        var M = n[T], O = l(M, T);
        Wf(S, O.x, O.y);
      }
      return S;
    }, d = v(), h = ha(function(x, S) {
      var T = l(x, S);
      if (f) {
        var M = Math.abs(r.spacingFactor);
        T = u(M, d, T);
      }
      return r.transform != null && (T = r.transform(x, T)), T;
    }, s);
    if (r.animate) {
      for (var c = 0; c < n.length; c++) {
        var p = n[c], y = h(p, c), g = r.animateFilter == null || r.animateFilter(p, c);
        if (g) {
          var b = p.animation({
            position: y,
            duration: r.animationDuration,
            easing: r.animationEasing
          });
          e.animations.push(b);
        } else
          p.position(y);
      }
      if (r.fit) {
        var m = i.animation({
          fit: {
            boundingBox: o.boundingBoxAt(h),
            padding: r.padding
          },
          duration: r.animationDuration,
          easing: r.animationEasing
        });
        e.animations.push(m);
      } else if (r.zoom !== void 0 && r.pan !== void 0) {
        var w = i.animation({
          zoom: r.zoom,
          pan: r.pan,
          duration: r.animationDuration,
          easing: r.animationEasing
        });
        e.animations.push(w);
      }
      e.animations.forEach(function(x) {
        return x.play();
      }), e.one("layoutready", r.ready), e.emit({
        type: "layoutready",
        layout: e
      }), ga.all(e.animations.map(function(x) {
        return x.promise();
      })).then(function() {
        e.one("layoutstop", r.stop), e.emit({
          type: "layoutstop",
          layout: e
        });
      });
    } else
      n.positions(h), r.fit && i.fit(r.eles, r.padding), r.zoom != null && i.zoom(r.zoom), r.pan && i.pan(r.pan), e.one("layoutready", r.ready), e.emit({
        type: "layoutready",
        layout: e
      }), e.one("layoutstop", r.stop), e.emit({
        type: "layoutstop",
        layout: e
      });
    return this;
  },
  layout: function(e) {
    var r = this.cy();
    return r.makeLayout(Ie({}, e, {
      eles: this
    }));
  }
};
Ln.createLayout = Ln.makeLayout = Ln.layout;
function Ov(t, e, r) {
  var a = r._private, n = a.styleCache = a.styleCache || [], i;
  return (i = n[t]) != null || (i = n[t] = e(r)), i;
}
function ci(t, e) {
  return t = Hr(t), function(a) {
    return Ov(t, e, a);
  };
}
function di(t, e) {
  t = Hr(t);
  var r = function(n) {
    return e.call(n);
  };
  return function() {
    var n = this[0];
    if (n)
      return Ov(t, r, n);
  };
}
var wt = {
  recalculateRenderedStyle: function(e) {
    var r = this.cy(), a = r.renderer(), n = r.styleEnabled();
    return a && n && a.recalculateRenderedStyle(this, e), this;
  },
  dirtyStyleCache: function() {
    var e = this.cy(), r = function(i) {
      return i._private.styleCache = null;
    };
    if (e.hasCompoundNodes()) {
      var a;
      a = this.spawnSelf().merge(this.descendants()).merge(this.parents()), a.merge(a.connectedEdges()), a.forEach(r);
    } else
      this.forEach(function(n) {
        r(n), n.connectedEdges().forEach(r);
      });
    return this;
  },
  // fully updates (recalculates) the style for the elements
  updateStyle: function(e) {
    var r = this._private.cy;
    if (!r.styleEnabled())
      return this;
    if (r.batching()) {
      var a = r._private.batchStyleEles;
      return a.merge(this), this;
    }
    var n = r.hasCompoundNodes(), i = this;
    e = !!(e || e === void 0), n && (i = this.spawnSelf().merge(this.descendants()).merge(this.parents()));
    var o = i;
    return e ? o.emitAndNotify("style") : o.emit("style"), i.forEach(function(s) {
      return s._private.styleDirty = !0;
    }), this;
  },
  // private: clears dirty flag and recalculates style
  cleanStyle: function() {
    var e = this.cy();
    if (e.styleEnabled())
      for (var r = 0; r < this.length; r++) {
        var a = this[r];
        a._private.styleDirty && (a._private.styleDirty = !1, e.style().apply(a));
      }
  },
  // get the internal parsed style object for the specified property
  parsedStyle: function(e) {
    var r = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : !0, a = this[0], n = a.cy();
    if (n.styleEnabled() && a) {
      a._private.styleDirty && (a._private.styleDirty = !1, n.style().apply(a));
      var i = a._private.style[e];
      return i ?? (r ? n.style().getDefaultProperty(e) : null);
    }
  },
  numericStyle: function(e) {
    var r = this[0];
    if (r.cy().styleEnabled() && r) {
      var a = r.pstyle(e);
      return a.pfValue !== void 0 ? a.pfValue : a.value;
    }
  },
  numericStyleUnits: function(e) {
    var r = this[0];
    if (r.cy().styleEnabled() && r)
      return r.pstyle(e).units;
  },
  // get the specified css property as a rendered value (i.e. on-screen value)
  // or get the whole rendered style if no property specified (NB doesn't allow setting)
  renderedStyle: function(e) {
    var r = this.cy();
    if (!r.styleEnabled())
      return this;
    var a = this[0];
    if (a)
      return r.style().getRenderedStyle(a, e);
  },
  // read the calculated css style of the element or override the style (via a bypass)
  style: function(e, r) {
    var a = this.cy();
    if (!a.styleEnabled())
      return this;
    var n = !1, i = a.style();
    if (Ye(e)) {
      var o = e;
      i.applyBypass(this, o, n), this.emitAndNotify("style");
    } else if (Ne(e))
      if (r === void 0) {
        var s = this[0];
        return s ? i.getStylePropertyValue(s, e) : void 0;
      } else
        i.applyBypass(this, e, r, n), this.emitAndNotify("style");
    else if (e === void 0) {
      var l = this[0];
      return l ? i.getRawStyle(l) : void 0;
    }
    return this;
  },
  removeStyle: function(e) {
    var r = this.cy();
    if (!r.styleEnabled())
      return this;
    var a = !1, n = r.style(), i = this;
    if (e === void 0)
      for (var o = 0; o < i.length; o++) {
        var s = i[o];
        n.removeAllBypasses(s, a);
      }
    else {
      e = e.split(/\s+/);
      for (var l = 0; l < i.length; l++) {
        var u = i[l];
        n.removeBypasses(u, e, a);
      }
    }
    return this.emitAndNotify("style"), this;
  },
  show: function() {
    return this.css("display", "element"), this;
  },
  hide: function() {
    return this.css("display", "none"), this;
  },
  effectiveOpacity: function() {
    var e = this.cy();
    if (!e.styleEnabled())
      return 1;
    var r = e.hasCompoundNodes(), a = this[0];
    if (a) {
      var n = a._private, i = a.pstyle("opacity").value;
      if (!r)
        return i;
      var o = n.data.parent ? a.parents() : null;
      if (o)
        for (var s = 0; s < o.length; s++) {
          var l = o[s], u = l.pstyle("opacity").value;
          i = u * i;
        }
      return i;
    }
  },
  transparent: function() {
    var e = this.cy();
    if (!e.styleEnabled())
      return !1;
    var r = this[0], a = r.cy().hasCompoundNodes();
    if (r)
      return a ? r.effectiveOpacity() === 0 : r.pstyle("opacity").value === 0;
  },
  backgrounding: function() {
    var e = this.cy();
    if (!e.styleEnabled())
      return !1;
    var r = this[0];
    return !!r._private.backgrounding;
  }
};
function Ho(t, e) {
  var r = t._private, a = r.data.parent ? t.parents() : null;
  if (a)
    for (var n = 0; n < a.length; n++) {
      var i = a[n];
      if (!e(i))
        return !1;
    }
  return !0;
}
function Os(t) {
  var e = t.ok, r = t.edgeOkViaNode || t.ok, a = t.parentOk || t.ok;
  return function() {
    var n = this.cy();
    if (!n.styleEnabled())
      return !0;
    var i = this[0], o = n.hasCompoundNodes();
    if (i) {
      var s = i._private;
      if (!e(i))
        return !1;
      if (i.isNode())
        return !o || Ho(i, a);
      var l = s.source, u = s.target;
      return r(l) && (!o || Ho(l, r)) && (l === u || r(u) && (!o || Ho(u, r)));
    }
  };
}
var pa = ci("eleTakesUpSpace", function(t) {
  return t.pstyle("display").value === "element" && t.width() !== 0 && (t.isNode() ? t.height() !== 0 : !0);
});
wt.takesUpSpace = di("takesUpSpace", Os({
  ok: pa
}));
var kp = ci("eleInteractive", function(t) {
  return t.pstyle("events").value === "yes" && t.pstyle("visibility").value === "visible" && pa(t);
}), zp = ci("parentInteractive", function(t) {
  return t.pstyle("visibility").value === "visible" && pa(t);
});
wt.interactive = di("interactive", Os({
  ok: kp,
  parentOk: zp,
  edgeOkViaNode: pa
}));
wt.noninteractive = function() {
  var t = this[0];
  if (t)
    return !t.interactive();
};
var Vp = ci("eleVisible", function(t) {
  return t.pstyle("visibility").value === "visible" && t.pstyle("opacity").pfValue !== 0 && pa(t);
}), Gp = pa;
wt.visible = di("visible", Os({
  ok: Vp,
  edgeOkViaNode: Gp
}));
wt.hidden = function() {
  var t = this[0];
  if (t)
    return !t.visible();
};
wt.isBundledBezier = di("isBundledBezier", function() {
  return this.cy().styleEnabled() ? !this.removed() && this.pstyle("curve-style").value === "bezier" && this.takesUpSpace() : !1;
});
wt.bypass = wt.css = wt.style;
wt.renderedCss = wt.renderedStyle;
wt.removeBypass = wt.removeCss = wt.removeStyle;
wt.pstyle = wt.parsedStyle;
var xr = {};
function Fu(t) {
  return function() {
    var e = arguments, r = [];
    if (e.length === 2) {
      var a = e[0], n = e[1];
      this.on(t.event, a, n);
    } else if (e.length === 1 && ot(e[0])) {
      var i = e[0];
      this.on(t.event, i);
    } else if (e.length === 0 || e.length === 1 && et(e[0])) {
      for (var o = e.length === 1 ? e[0] : null, s = 0; s < this.length; s++) {
        var l = this[s], u = !t.ableField || l._private[t.ableField], f = l._private[t.field] != t.value;
        if (t.overrideAble) {
          var v = t.overrideAble(l);
          if (v !== void 0 && (u = v, !v))
            return this;
        }
        u && (l._private[t.field] = t.value, f && r.push(l));
      }
      var d = this.spawn(r);
      d.updateStyle(), d.emit(t.event), o && d.emit(o);
    }
    return this;
  };
}
function ya(t) {
  xr[t.field] = function() {
    var e = this[0];
    if (e) {
      if (t.overrideField) {
        var r = t.overrideField(e);
        if (r !== void 0)
          return r;
      }
      return e._private[t.field];
    }
  }, xr[t.on] = Fu({
    event: t.on,
    field: t.field,
    ableField: t.ableField,
    overrideAble: t.overrideAble,
    value: !0
  }), xr[t.off] = Fu({
    event: t.off,
    field: t.field,
    ableField: t.ableField,
    overrideAble: t.overrideAble,
    value: !1
  });
}
ya({
  field: "locked",
  overrideField: function(e) {
    return e.cy().autolock() ? !0 : void 0;
  },
  on: "lock",
  off: "unlock"
});
ya({
  field: "grabbable",
  overrideField: function(e) {
    return e.cy().autoungrabify() || e.pannable() ? !1 : void 0;
  },
  on: "grabify",
  off: "ungrabify"
});
ya({
  field: "selected",
  ableField: "selectable",
  overrideAble: function(e) {
    return e.cy().autounselectify() ? !1 : void 0;
  },
  on: "select",
  off: "unselect"
});
ya({
  field: "selectable",
  overrideField: function(e) {
    return e.cy().autounselectify() ? !1 : void 0;
  },
  on: "selectify",
  off: "unselectify"
});
xr.deselect = xr.unselect;
xr.grabbed = function() {
  var t = this[0];
  if (t)
    return t._private.grabbed;
};
ya({
  field: "active",
  on: "activate",
  off: "unactivate"
});
ya({
  field: "pannable",
  on: "panify",
  off: "unpanify"
});
xr.inactive = function() {
  var t = this[0];
  if (t)
    return !t._private.active;
};
var At = {}, ku = function(e) {
  return function(a) {
    for (var n = this, i = [], o = 0; o < n.length; o++) {
      var s = n[o];
      if (s.isNode()) {
        for (var l = !1, u = s.connectedEdges(), f = 0; f < u.length; f++) {
          var v = u[f], d = v.source(), h = v.target();
          if (e.noIncomingEdges && h === s && d !== s || e.noOutgoingEdges && d === s && h !== s) {
            l = !0;
            break;
          }
        }
        l || i.push(s);
      }
    }
    return this.spawn(i, !0).filter(a);
  };
}, zu = function(e) {
  return function(r) {
    for (var a = this, n = [], i = 0; i < a.length; i++) {
      var o = a[i];
      if (o.isNode())
        for (var s = o.connectedEdges(), l = 0; l < s.length; l++) {
          var u = s[l], f = u.source(), v = u.target();
          e.outgoing && f === o ? (n.push(u), n.push(v)) : e.incoming && v === o && (n.push(u), n.push(f));
        }
    }
    return this.spawn(n, !0).filter(r);
  };
}, Vu = function(e) {
  return function(r) {
    for (var a = this, n = [], i = {}; ; ) {
      var o = e.outgoing ? a.outgoers() : a.incomers();
      if (o.length === 0)
        break;
      for (var s = !1, l = 0; l < o.length; l++) {
        var u = o[l], f = u.id();
        i[f] || (i[f] = !0, n.push(u), s = !0);
      }
      if (!s)
        break;
      a = o;
    }
    return this.spawn(n, !0).filter(r);
  };
};
At.clearTraversalCache = function() {
  for (var t = 0; t < this.length; t++)
    this[t]._private.traversalCache = null;
};
Ie(At, {
  // get the root nodes in the DAG
  roots: ku({
    noIncomingEdges: !0
  }),
  // get the leaf nodes in the DAG
  leaves: ku({
    noOutgoingEdges: !0
  }),
  // normally called children in graph theory
  // these nodes =edges=> outgoing nodes
  outgoers: Yt(zu({
    outgoing: !0
  }), "outgoers"),
  // aka DAG descendants
  successors: Vu({
    outgoing: !0
  }),
  // normally called parents in graph theory
  // these nodes <=edges= incoming nodes
  incomers: Yt(zu({
    incoming: !0
  }), "incomers"),
  // aka DAG ancestors
  predecessors: Vu({})
});
Ie(At, {
  neighborhood: Yt(function(t) {
    for (var e = [], r = this.nodes(), a = 0; a < r.length; a++)
      for (var n = r[a], i = n.connectedEdges(), o = 0; o < i.length; o++) {
        var s = i[o], l = s.source(), u = s.target(), f = n === l ? u : l;
        f.length > 0 && e.push(f[0]), e.push(s[0]);
      }
    return this.spawn(e, !0).filter(t);
  }, "neighborhood"),
  closedNeighborhood: function(e) {
    return this.neighborhood().add(this).filter(e);
  },
  openNeighborhood: function(e) {
    return this.neighborhood(e);
  }
});
At.neighbourhood = At.neighborhood;
At.closedNeighbourhood = At.closedNeighborhood;
At.openNeighbourhood = At.openNeighborhood;
Ie(At, {
  source: Yt(function(e) {
    var r = this[0], a;
    return r && (a = r._private.source || r.cy().collection()), a && e ? a.filter(e) : a;
  }, "source"),
  target: Yt(function(e) {
    var r = this[0], a;
    return r && (a = r._private.target || r.cy().collection()), a && e ? a.filter(e) : a;
  }, "target"),
  sources: Gu({
    attr: "source"
  }),
  targets: Gu({
    attr: "target"
  })
});
function Gu(t) {
  return function(r) {
    for (var a = [], n = 0; n < this.length; n++) {
      var i = this[n], o = i._private[t.attr];
      o && a.push(o);
    }
    return this.spawn(a, !0).filter(r);
  };
}
Ie(At, {
  edgesWith: Yt(Uu(), "edgesWith"),
  edgesTo: Yt(Uu({
    thisIsSrc: !0
  }), "edgesTo")
});
function Uu(t) {
  return function(r) {
    var a = [], n = this._private.cy, i = t || {};
    Ne(r) && (r = n.$(r));
    for (var o = 0; o < r.length; o++)
      for (var s = r[o]._private.edges, l = 0; l < s.length; l++) {
        var u = s[l], f = u._private.data, v = this.hasElementWithId(f.source) && r.hasElementWithId(f.target), d = r.hasElementWithId(f.source) && this.hasElementWithId(f.target), h = v || d;
        h && ((i.thisIsSrc || i.thisIsTgt) && (i.thisIsSrc && !v || i.thisIsTgt && !d) || a.push(u));
      }
    return this.spawn(a, !0);
  };
}
Ie(At, {
  connectedEdges: Yt(function(t) {
    for (var e = [], r = this, a = 0; a < r.length; a++) {
      var n = r[a];
      if (n.isNode())
        for (var i = n._private.edges, o = 0; o < i.length; o++) {
          var s = i[o];
          e.push(s);
        }
    }
    return this.spawn(e, !0).filter(t);
  }, "connectedEdges"),
  connectedNodes: Yt(function(t) {
    for (var e = [], r = this, a = 0; a < r.length; a++) {
      var n = r[a];
      n.isEdge() && (e.push(n.source()[0]), e.push(n.target()[0]));
    }
    return this.spawn(e, !0).filter(t);
  }, "connectedNodes"),
  parallelEdges: Yt(Hu(), "parallelEdges"),
  codirectedEdges: Yt(Hu({
    codirected: !0
  }), "codirectedEdges")
});
function Hu(t) {
  var e = {
    codirected: !1
  };
  return t = Ie({}, e, t), function(a) {
    for (var n = [], i = this.edges(), o = t, s = 0; s < i.length; s++)
      for (var l = i[s], u = l._private, f = u.source, v = f._private.data.id, d = u.data.target, h = f._private.edges, c = 0; c < h.length; c++) {
        var p = h[c], y = p._private.data, g = y.target, b = y.source, m = g === d && b === v, w = v === g && d === b;
        (o.codirected && m || !o.codirected && (m || w)) && n.push(p);
      }
    return this.spawn(n, !0).filter(a);
  };
}
Ie(At, {
  components: function(e) {
    var r = this, a = r.cy(), n = a.collection(), i = e == null ? r.nodes() : e.nodes(), o = [];
    e != null && i.empty() && (i = e.sources());
    var s = function(f, v) {
      n.merge(f), i.unmerge(f), v.merge(f);
    };
    if (i.empty())
      return r.spawn();
    var l = function() {
      var f = a.collection();
      o.push(f);
      var v = i[0];
      s(v, f), r.bfs({
        directed: !1,
        roots: v,
        visit: function(h) {
          return s(h, f);
        }
      }), f.forEach(function(d) {
        d.connectedEdges().forEach(function(h) {
          r.has(h) && f.has(h.source()) && f.has(h.target()) && f.merge(h);
        });
      });
    };
    do
      l();
    while (i.length > 0);
    return o;
  },
  component: function() {
    var e = this[0];
    return e.cy().mutableElements().components(e)[0];
  }
});
At.componentsOf = At.components;
var Et = function(e, r) {
  var a = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : !1, n = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : !1;
  if (e === void 0) {
    at("A collection must have a reference to the core");
    return;
  }
  var i = new lr(), o = !1;
  if (!r)
    r = [];
  else if (r.length > 0 && Ye(r[0]) && !Za(r[0])) {
    o = !0;
    for (var s = [], l = new fr(), u = 0, f = r.length; u < f; u++) {
      var v = r[u];
      v.data == null && (v.data = {});
      var d = v.data;
      if (d.id == null)
        d.id = Uf();
      else if (e.hasElementWithId(d.id) || l.has(d.id))
        continue;
      var h = new ni(e, v, !1);
      s.push(h), l.add(d.id);
    }
    r = s;
  }
  this.length = 0;
  for (var c = 0, p = r.length; c < p; c++) {
    var y = r[c][0];
    if (y != null) {
      var g = y._private.data.id;
      (!a || !i.has(g)) && (a && i.set(g, {
        index: this.length,
        ele: y
      }), this[this.length] = y, this.length++);
    }
  }
  this._private = {
    eles: this,
    cy: e,
    get map() {
      return this.lazyMap == null && this.rebuildMap(), this.lazyMap;
    },
    set map(b) {
      this.lazyMap = b;
    },
    rebuildMap: function() {
      for (var m = this.lazyMap = new lr(), w = this.eles, x = 0; x < w.length; x++) {
        var S = w[x];
        m.set(S.id(), {
          index: x,
          ele: S
        });
      }
    }
  }, a && (this._private.map = i), o && !n && this.restore();
}, rt = ni.prototype = Et.prototype = Object.create(Array.prototype);
rt.instanceString = function() {
  return "collection";
};
rt.spawn = function(t, e) {
  return new Et(this.cy(), t, e);
};
rt.spawnSelf = function() {
  return this.spawn(this);
};
rt.cy = function() {
  return this._private.cy;
};
rt.renderer = function() {
  return this._private.cy.renderer();
};
rt.element = function() {
  return this[0];
};
rt.collection = function() {
  return Df(this) ? this : new Et(this._private.cy, [this]);
};
rt.unique = function() {
  return new Et(this._private.cy, this, !0);
};
rt.hasElementWithId = function(t) {
  return t = "" + t, this._private.map.has(t);
};
rt.getElementById = function(t) {
  t = "" + t;
  var e = this._private.cy, r = this._private.map.get(t);
  return r ? r.ele : new Et(e);
};
rt.$id = rt.getElementById;
rt.poolIndex = function() {
  var t = this._private.cy, e = t._private.elements, r = this[0]._private.data.id;
  return e._private.map.get(r).index;
};
rt.indexOf = function(t) {
  var e = t[0]._private.data.id;
  return this._private.map.get(e).index;
};
rt.indexOfId = function(t) {
  return t = "" + t, this._private.map.get(t).index;
};
rt.json = function(t) {
  var e = this.element(), r = this.cy();
  if (e == null && t)
    return this;
  if (e != null) {
    var a = e._private;
    if (Ye(t)) {
      if (r.startBatch(), t.data) {
        e.data(t.data);
        var n = a.data;
        if (e.isEdge()) {
          var i = !1, o = {}, s = t.data.source, l = t.data.target;
          s != null && s != n.source && (o.source = "" + s, i = !0), l != null && l != n.target && (o.target = "" + l, i = !0), i && (e = e.move(o));
        } else {
          var u = "parent" in t.data, f = t.data.parent;
          u && (f != null || n.parent != null) && f != n.parent && (f === void 0 && (f = null), f != null && (f = "" + f), e = e.move({
            parent: f
          }));
        }
      }
      t.position && e.position(t.position);
      var v = function(p, y, g) {
        var b = t[p];
        b != null && b !== a[p] && (b ? e[y]() : e[g]());
      };
      return v("removed", "remove", "restore"), v("selected", "select", "unselect"), v("selectable", "selectify", "unselectify"), v("locked", "lock", "unlock"), v("grabbable", "grabify", "ungrabify"), v("pannable", "panify", "unpanify"), t.classes != null && e.classes(t.classes), r.endBatch(), this;
    } else if (t === void 0) {
      var d = {
        data: ar(a.data),
        position: ar(a.position),
        group: a.group,
        removed: a.removed,
        selected: a.selected,
        selectable: a.selectable,
        locked: a.locked,
        grabbable: a.grabbable,
        pannable: a.pannable,
        classes: null
      };
      d.classes = "";
      var h = 0;
      return a.classes.forEach(function(c) {
        return d.classes += h++ === 0 ? c : " " + c;
      }), d;
    }
  }
};
rt.jsons = function() {
  for (var t = [], e = 0; e < this.length; e++) {
    var r = this[e], a = r.json();
    t.push(a);
  }
  return t;
};
rt.clone = function() {
  for (var t = this.cy(), e = [], r = 0; r < this.length; r++) {
    var a = this[r], n = a.json(), i = new ni(t, n, !1);
    e.push(i);
  }
  return new Et(t, e);
};
rt.copy = rt.clone;
rt.restore = function() {
  for (var t = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : !0, e = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : !0, r = this, a = r.cy(), n = a._private, i = [], o = [], s, l = 0, u = r.length; l < u; l++) {
    var f = r[l];
    e && !f.removed() || (f.isNode() ? i.push(f) : o.push(f));
  }
  s = i.concat(o);
  var v, d = function() {
    s.splice(v, 1), v--;
  };
  for (v = 0; v < s.length; v++) {
    var h = s[v], c = h._private, p = c.data;
    if (h.clearTraversalCache(), !(!e && !c.removed)) {
      if (p.id === void 0)
        p.id = Uf();
      else if (Te(p.id))
        p.id = "" + p.id;
      else if (Tr(p.id) || !Ne(p.id)) {
        at("Can not create element with invalid string ID `" + p.id + "`"), d();
        continue;
      } else if (a.hasElementWithId(p.id)) {
        at("Can not create second element with ID `" + p.id + "`"), d();
        continue;
      }
    }
    var y = p.id;
    if (h.isNode()) {
      var g = c.position;
      g.x == null && (g.x = 0), g.y == null && (g.y = 0);
    }
    if (h.isEdge()) {
      for (var b = h, m = ["source", "target"], w = m.length, x = !1, S = 0; S < w; S++) {
        var T = m[S], M = p[T];
        Te(M) && (M = p[T] = "" + p[T]), M == null || M === "" ? (at("Can not create edge `" + y + "` with unspecified " + T), x = !0) : a.hasElementWithId(M) || (at("Can not create edge `" + y + "` with nonexistent " + T + " `" + M + "`"), x = !0);
      }
      if (x) {
        d();
        continue;
      }
      var O = a.getElementById(p.source), P = a.getElementById(p.target);
      O.same(P) ? O._private.edges.push(b) : (O._private.edges.push(b), P._private.edges.push(b)), b._private.source = O, b._private.target = P;
    }
    c.map = new lr(), c.map.set(y, {
      ele: h,
      index: 0
    }), c.removed = !1, e && a.addToPool(h);
  }
  for (var B = 0; B < i.length; B++) {
    var R = i[B], I = R._private.data;
    Te(I.parent) && (I.parent = "" + I.parent);
    var E = I.parent, C = E != null;
    if (C || R._private.parent) {
      var A = R._private.parent ? a.collection().merge(R._private.parent) : a.getElementById(E);
      if (A.empty())
        I.parent = void 0;
      else if (A[0].removed())
        Ze("Node added with missing parent, reference to parent removed"), I.parent = void 0, R._private.parent = null;
      else {
        for (var D = !1, L = A; !L.empty(); ) {
          if (R.same(L)) {
            D = !0, I.parent = void 0;
            break;
          }
          L = L.parent();
        }
        D || (A[0]._private.children.push(R), R._private.parent = A[0], n.hasCompoundNodes = !0);
      }
    }
  }
  if (s.length > 0) {
    for (var z = s.length === r.length ? r : new Et(a, s), F = 0; F < z.length; F++) {
      var k = z[F];
      k.isNode() || (k.parallelEdges().clearTraversalCache(), k.source().clearTraversalCache(), k.target().clearTraversalCache());
    }
    var U;
    n.hasCompoundNodes ? U = a.collection().merge(z).merge(z.connectedNodes()).merge(z.parent()) : U = z, U.dirtyCompoundBoundsCache().dirtyBoundingBoxCache().updateStyle(t), t ? z.emitAndNotify("add") : e && z.emit("add");
  }
  return r;
};
rt.removed = function() {
  var t = this[0];
  return t && t._private.removed;
};
rt.inside = function() {
  var t = this[0];
  return t && !t._private.removed;
};
rt.remove = function() {
  var t = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : !0, e = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : !0, r = this, a = [], n = new fr(), i = r._private.cy;
  function o(E) {
    for (var C = E._private.edges, A = 0; A < C.length; A++)
      l(C[A]);
  }
  function s(E) {
    for (var C = E._private.children, A = 0; A < C.length; A++)
      l(C[A]);
  }
  function l(E) {
    var C = n.has(E.id());
    e && E.removed() || C || (n.add(E.id()), E.isNode() ? (a.push(E), o(E), s(E)) : a.unshift(E));
  }
  for (var u = 0, f = r.length; u < f; u++) {
    var v = r[u];
    l(v);
  }
  function d(E, C) {
    var A = E._private.edges;
    Cr(A, C), E.clearTraversalCache();
  }
  function h(E) {
    E.clearTraversalCache();
  }
  var c = [];
  c.ids = new fr();
  function p(E, C) {
    C = C[0], E = E[0];
    var A = E._private.children, D = E.id();
    Cr(A, C), C._private.parent = null, c.ids.has(D) || (c.ids.add(D), c.push(E));
  }
  r.dirtyCompoundBoundsCache(), e && i.removeFromPool(a);
  for (var y = 0; y < a.length; y++) {
    var g = a[y];
    if (g.isEdge()) {
      var b = g.source()[0], m = g.target()[0];
      d(b, g), d(m, g);
      for (var w = g.parallelEdges(), x = 0; x < w.length; x++) {
        var S = w[x];
        h(S), S.isBundledBezier() && S.dirtyBoundingBoxCache();
      }
    } else {
      var T = g.parent();
      T.length !== 0 && p(T, g);
    }
    e && (g._private.removed = !0);
  }
  var M = i._private.elements;
  i._private.hasCompoundNodes = !1;
  for (var O = 0; O < M.length; O++) {
    var P = M[O];
    if (P.isParent()) {
      i._private.hasCompoundNodes = !0;
      break;
    }
  }
  var B = new Et(this.cy(), a);
  B.size() > 0 && (t ? B.emitAndNotify("remove") : e && B.emit("remove"));
  for (var R = 0; R < c.length; R++) {
    var I = c[R];
    (!e || !I.removed()) && I.updateStyle();
  }
  return B;
};
rt.move = function(t) {
  var e = this._private.cy, r = this, a = !1, n = !1, i = function(c) {
    return c == null ? c : "" + c;
  };
  if (t.source !== void 0 || t.target !== void 0) {
    var o = i(t.source), s = i(t.target), l = o != null && e.hasElementWithId(o), u = s != null && e.hasElementWithId(s);
    (l || u) && (e.batch(function() {
      r.remove(a, n), r.emitAndNotify("moveout");
      for (var h = 0; h < r.length; h++) {
        var c = r[h], p = c._private.data;
        c.isEdge() && (l && (p.source = o), u && (p.target = s));
      }
      r.restore(a, n);
    }), r.emitAndNotify("move"));
  } else if (t.parent !== void 0) {
    var f = i(t.parent), v = f === null || e.hasElementWithId(f);
    if (v) {
      var d = f === null ? void 0 : f;
      e.batch(function() {
        var h = r.remove(a, n);
        h.emitAndNotify("moveout");
        for (var c = 0; c < r.length; c++) {
          var p = r[c], y = p._private.data;
          p.isNode() && (y.parent = d);
        }
        h.restore(a, n);
      }), r.emitAndNotify("move");
    }
  }
  return this;
};
[iv, Kg, Dn, Er, da, fp, vi, Mp, Rv, Nv, Ip, $n, Ln, wt, xr, At].forEach(function(t) {
  Ie(rt, t);
});
var Up = {
  add: function(e) {
    var r, a = this;
    if (Vt(e)) {
      var n = e;
      if (n._private.cy === a)
        r = n.restore();
      else {
        for (var i = [], o = 0; o < n.length; o++) {
          var s = n[o];
          i.push(s.json());
        }
        r = new Et(a, i);
      }
    } else if (et(e)) {
      var l = e;
      r = new Et(a, l);
    } else if (Ye(e) && (et(e.nodes) || et(e.edges))) {
      for (var u = e, f = [], v = ["nodes", "edges"], d = 0, h = v.length; d < h; d++) {
        var c = v[d], p = u[c];
        if (et(p))
          for (var y = 0, g = p.length; y < g; y++) {
            var b = Ie({
              group: c
            }, p[y]);
            f.push(b);
          }
      }
      r = new Et(a, f);
    } else {
      var m = e;
      r = new ni(a, m).collection();
    }
    return r;
  },
  remove: function(e) {
    if (!Vt(e)) {
      if (Ne(e)) {
        var r = e;
        e = this.$(r);
      }
    }
    return e.remove();
  }
};
var Hp = Math.cbrt || function(t) {
  return t < 0 ? -Math.pow(-t, 1 / 3) : Math.pow(t, 1 / 3);
};
function qp(t, e, r, a) {
  var n = 1 / Math.max(a, Math.sqrt(t)), i = t * n, o = i * n, s = a * n, l = r * o, u = s * s + l, f = -s * (s * s + 1.5 * l) - e * i * o, v = f * f - u * u * u, d;
  if (u === 0 || v > 1e-12 * f * f) {
    var h = -Hp(f < 0 ? f - Math.sqrt(v) : f + Math.sqrt(v));
    d = h + u / h || 0;
  } else {
    var c = Math.sqrt(u);
    d = 2 * c * Math.cos(Math.acos(Math.max(-1, Math.min(1, -f / (u * c)))) / 3);
  }
  return Math.min(1, i / (d + s));
}
function Yp(t, e, r, a) {
  if (arguments.length !== 4)
    return !1;
  for (var n = 0; n < 4; ++n)
    if (typeof arguments[n] != "number" || isNaN(arguments[n]) || !isFinite(arguments[n]))
      return !1;
  t = Math.min(t, 1), r = Math.min(r, 1), t = Math.max(t, 0), r = Math.max(r, 0);
  var i = t === e && r === a, o = (3 * t - 3 * r + 1) / 2, s = r - 2 * t, l = t, u = 3 * e - 3 * a + 1, f = 3 * (a - 2 * e), v = 3 * e, d = function(p) {
    if (i)
      return p;
    if (p <= 0)
      return 0;
    if (p >= 1)
      return 1;
    var y = qp(p, o, s, l);
    return ((u * y + f) * y + v) * y;
  };
  d.getControlPoints = function() {
    return [{
      x: t,
      y: e
    }, {
      x: r,
      y: a
    }];
  };
  var h = "generateBezier(" + [t, e, r, a] + ")";
  return d.toString = function() {
    return h;
  }, d;
}
var Wp = /* @__PURE__ */ (function() {
  function t(a) {
    return -a.tension * a.x - a.friction * a.v;
  }
  function e(a, n, i) {
    var o = {
      x: a.x + i.dx * n,
      v: a.v + i.dv * n,
      tension: a.tension,
      friction: a.friction
    };
    return {
      dx: o.v,
      dv: t(o)
    };
  }
  function r(a, n) {
    var i = {
      dx: a.v,
      dv: t(a)
    }, o = e(a, n * 0.5, i), s = e(a, n * 0.5, o), l = e(a, n, s), u = 1 / 6 * (i.dx + 2 * (o.dx + s.dx) + l.dx), f = 1 / 6 * (i.dv + 2 * (o.dv + s.dv) + l.dv);
    return a.x = a.x + u * n, a.v = a.v + f * n, a;
  }
  return function a(n, i, o) {
    var s = {
      x: -1,
      v: 0,
      tension: null,
      friction: null
    }, l = [0], u = 0, f = 1 / 1e4, v = 16 / 1e3, d, h, c;
    for (n = parseFloat(n) || 500, i = parseFloat(i) || 20, o = o || null, s.tension = n, s.friction = i, d = o !== null, d ? (u = a(n, i), h = u / o * v) : h = v; c = r(c || s, h), l.push(1 + c.x), u += 16, Math.abs(c.x) > f && Math.abs(c.v) > f; )
      ;
    return d ? function(p) {
      return l[p * (l.length - 1) | 0];
    } : u;
  };
})(), tt = function(e, r, a, n) {
  var i = Yp(e, r, a, n);
  return function(o, s, l) {
    return o + (s - o) * i(l);
  };
}, Mn = {
  linear: function(e, r, a) {
    return e + (r - e) * a;
  },
  // default easings
  ease: tt(0.25, 0.1, 0.25, 1),
  "ease-in": tt(0.42, 0, 1, 1),
  "ease-out": tt(0, 0, 0.58, 1),
  "ease-in-out": tt(0.42, 0, 0.58, 1),
  // sine
  "ease-in-sine": tt(0.47, 0, 0.745, 0.715),
  "ease-out-sine": tt(0.39, 0.575, 0.565, 1),
  "ease-in-out-sine": tt(0.445, 0.05, 0.55, 0.95),
  // quad
  "ease-in-quad": tt(0.55, 0.085, 0.68, 0.53),
  "ease-out-quad": tt(0.25, 0.46, 0.45, 0.94),
  "ease-in-out-quad": tt(0.455, 0.03, 0.515, 0.955),
  // cubic
  "ease-in-cubic": tt(0.55, 0.055, 0.675, 0.19),
  "ease-out-cubic": tt(0.215, 0.61, 0.355, 1),
  "ease-in-out-cubic": tt(0.645, 0.045, 0.355, 1),
  // quart
  "ease-in-quart": tt(0.895, 0.03, 0.685, 0.22),
  "ease-out-quart": tt(0.165, 0.84, 0.44, 1),
  "ease-in-out-quart": tt(0.77, 0, 0.175, 1),
  // quint
  "ease-in-quint": tt(0.755, 0.05, 0.855, 0.06),
  "ease-out-quint": tt(0.23, 1, 0.32, 1),
  "ease-in-out-quint": tt(0.86, 0, 0.07, 1),
  // expo
  "ease-in-expo": tt(0.95, 0.05, 0.795, 0.035),
  "ease-out-expo": tt(0.19, 1, 0.22, 1),
  "ease-in-out-expo": tt(1, 0, 0, 1),
  // circ
  "ease-in-circ": tt(0.6, 0.04, 0.98, 0.335),
  "ease-out-circ": tt(0.075, 0.82, 0.165, 1),
  "ease-in-out-circ": tt(0.785, 0.135, 0.15, 0.86),
  // user param easings...
  spring: function(e, r, a) {
    if (a === 0)
      return Mn.linear;
    var n = Wp(e, r, a);
    return function(i, o, s) {
      return i + (o - i) * n(s);
    };
  },
  "cubic-bezier": tt
};
function qu(t, e, r, a, n) {
  if (a === 1 || e === r)
    return r;
  var i = n(e, r, a);
  return t == null || ((t.roundValue || t.color) && (i = Math.round(i)), t.min !== void 0 && (i = Math.max(i, t.min)), t.max !== void 0 && (i = Math.min(i, t.max))), i;
}
function Yu(t, e) {
  return t.pfValue != null || t.value != null ? t.pfValue != null && (e == null || e.type.units !== "%") ? t.pfValue : t.value : t;
}
function Jr(t, e, r, a, n) {
  var i = n != null ? n.type : null;
  r < 0 ? r = 0 : r > 1 && (r = 1);
  var o = Yu(t, n), s = Yu(e, n);
  if (Te(o) && Te(s))
    return qu(i, o, s, r, a);
  if (et(o) && et(s)) {
    for (var l = [], u = 0; u < s.length; u++) {
      var f = o[u], v = s[u];
      if (f != null && v != null) {
        var d = qu(i, f, v, r, a);
        l.push(d);
      } else
        l.push(v);
    }
    return l;
  }
}
function Xp(t, e, r, a) {
  var n = !a, i = t._private, o = e._private, s = o.easing, l = o.startTime, u = a ? t : t.cy(), f = u.style();
  if (!o.easingImpl)
    if (s == null)
      o.easingImpl = Mn.linear;
    else {
      var v;
      if (Ne(s)) {
        var d = f.parse("transition-timing-function", s);
        v = d.value;
      } else
        v = s;
      var h, c;
      Ne(v) ? (h = v, c = []) : (h = v[1], c = v.slice(2).map(function(z) {
        return +z;
      })), c.length > 0 ? (h === "spring" && c.push(o.duration), o.easingImpl = Mn[h].apply(null, c)) : o.easingImpl = Mn[h];
    }
  var p = o.easingImpl, y;
  if (o.duration === 0 ? y = 1 : y = (r - l) / o.duration, o.applying && (y = o.progress), y < 0 ? y = 0 : y > 1 && (y = 1), o.delay == null) {
    var g = o.startPosition, b = o.position;
    if (b && n && !t.locked()) {
      var m = {};
      Aa(g.x, b.x) && (m.x = Jr(g.x, b.x, y, p)), Aa(g.y, b.y) && (m.y = Jr(g.y, b.y, y, p)), t.position(m);
    }
    var w = o.startPan, x = o.pan, S = i.pan, T = x != null && a;
    T && (Aa(w.x, x.x) && (S.x = Jr(w.x, x.x, y, p)), Aa(w.y, x.y) && (S.y = Jr(w.y, x.y, y, p)), t.emit("pan"));
    var M = o.startZoom, O = o.zoom, P = O != null && a;
    P && (Aa(M, O) && (i.zoom = Ga(i.minZoom, Jr(M, O, y, p), i.maxZoom)), t.emit("zoom")), (T || P) && t.emit("viewport");
    var B = o.style;
    if (B && B.length > 0 && n) {
      for (var R = 0; R < B.length; R++) {
        var I = B[R], E = I.name, C = I, A = o.startStyle[E], D = f.properties[A.name], L = Jr(A, C, y, p, D);
        f.overrideBypass(t, E, L);
      }
      t.emit("style");
    }
  }
  return o.progress = y, y;
}
function Aa(t, e) {
  return t == null || e == null ? !1 : Te(t) && Te(e) ? !0 : !!(t && e);
}
function Kp(t, e, r, a) {
  var n = e._private;
  n.started = !0, n.startTime = r - n.progress * n.duration;
}
function Wu(t, e) {
  var r = e._private.aniEles, a = [];
  function n(f, v) {
    var d = f._private, h = d.animation.current, c = d.animation.queue, p = !1;
    if (h.length === 0) {
      var y = c.shift();
      y && h.push(y);
    }
    for (var g = function(S) {
      for (var T = S.length - 1; T >= 0; T--) {
        var M = S[T];
        M();
      }
      S.splice(0, S.length);
    }, b = h.length - 1; b >= 0; b--) {
      var m = h[b], w = m._private;
      if (w.stopped) {
        h.splice(b, 1), w.hooked = !1, w.playing = !1, w.started = !1, g(w.frames);
        continue;
      }
      !w.playing && !w.applying || (w.playing && w.applying && (w.applying = !1), w.started || Kp(f, m, t), Xp(f, m, t, v), w.applying && (w.applying = !1), g(w.frames), w.step != null && w.step(t), m.completed() && (h.splice(b, 1), w.hooked = !1, w.playing = !1, w.started = !1, g(w.completes)), p = !0);
    }
    return !v && h.length === 0 && c.length === 0 && a.push(f), p;
  }
  for (var i = !1, o = 0; o < r.length; o++) {
    var s = r[o], l = n(s);
    i = i || l;
  }
  var u = n(e, !0);
  (i || u) && (r.length > 0 ? e.notify("draw", r) : e.notify("draw")), r.unmerge(a), e.emit("step");
}
var $p = {
  // pull in animation functions
  animate: _e.animate(),
  animation: _e.animation(),
  animated: _e.animated(),
  clearQueue: _e.clearQueue(),
  delay: _e.delay(),
  delayAnimation: _e.delayAnimation(),
  stop: _e.stop(),
  addToAnimationPool: function(e) {
    var r = this;
    r.styleEnabled() && r._private.aniEles.merge(e);
  },
  stopAnimationLoop: function() {
    this._private.animationsRunning = !1;
  },
  startAnimationLoop: function() {
    var e = this;
    if (e._private.animationsRunning = !0, !e.styleEnabled())
      return;
    function r() {
      e._private.animationsRunning && Un(function(i) {
        Wu(i, e), r();
      });
    }
    var a = e.renderer();
    a && a.beforeRender ? a.beforeRender(function(i, o) {
      Wu(o, e);
    }, a.beforeRenderPriorities.animations) : r();
  }
}, _p = {
  qualifierCompare: function(e, r) {
    return e == null || r == null ? e == null && r == null : e.sameText(r);
  },
  eventMatches: function(e, r, a) {
    var n = r.qualifier;
    return n != null ? e !== a.target && Za(a.target) && n.matches(a.target) : !0;
  },
  addEventFields: function(e, r) {
    r.cy = e, r.target = e;
  },
  callbackContext: function(e, r, a) {
    return r.qualifier != null ? a.target : e;
  }
}, wn = function(e) {
  return Ne(e) ? new Ar(e) : e;
}, Iv = {
  createEmitter: function() {
    var e = this._private;
    return e.emitter || (e.emitter = new hi(_p, this)), this;
  },
  emitter: function() {
    return this._private.emitter;
  },
  on: function(e, r, a) {
    return this.emitter().on(e, wn(r), a), this;
  },
  removeListener: function(e, r, a) {
    return this.emitter().removeListener(e, wn(r), a), this;
  },
  removeAllListeners: function() {
    return this.emitter().removeAllListeners(), this;
  },
  one: function(e, r, a) {
    return this.emitter().one(e, wn(r), a), this;
  },
  once: function(e, r, a) {
    return this.emitter().one(e, wn(r), a), this;
  },
  emit: function(e, r) {
    return this.emitter().emit(e, r), this;
  },
  emitAndNotify: function(e, r) {
    return this.emit(e), this.notify(e, r), this;
  }
};
_e.eventAliasesOn(Iv);
var ss = {
  png: function(e) {
    var r = this._private.renderer;
    return e = e || {}, r.png(e);
  },
  jpg: function(e) {
    var r = this._private.renderer;
    return e = e || {}, e.bg = e.bg || "#fff", r.jpg(e);
  }
};
ss.jpeg = ss.jpg;
var Rn = {
  layout: function(e) {
    var r = this;
    if (e == null) {
      at("Layout options must be specified to make a layout");
      return;
    }
    if (e.name == null) {
      at("A `name` must be specified to make a layout");
      return;
    }
    var a = e.name, n = r.extension("layout", a);
    if (n == null) {
      at("No such layout `" + a + "` found.  Did you forget to import it and `cytoscape.use()` it?");
      return;
    }
    var i;
    Ne(e.eles) ? i = r.$(e.eles) : i = e.eles != null ? e.eles : r.$();
    var o = new n(Ie({}, e, {
      cy: r,
      eles: i
    }));
    return o;
  }
};
Rn.createLayout = Rn.makeLayout = Rn.layout;
var Zp = {
  notify: function(e, r) {
    var a = this._private;
    if (this.batching()) {
      a.batchNotifications = a.batchNotifications || {};
      var n = a.batchNotifications[e] = a.batchNotifications[e] || this.collection();
      r != null && n.merge(r);
      return;
    }
    if (a.notificationsEnabled) {
      var i = this.renderer();
      this.destroyed() || !i || i.notify(e, r);
    }
  },
  notifications: function(e) {
    var r = this._private;
    return e === void 0 ? r.notificationsEnabled : (r.notificationsEnabled = !!e, this);
  },
  noNotifications: function(e) {
    this.notifications(!1), e(), this.notifications(!0);
  },
  batching: function() {
    return this._private.batchCount > 0;
  },
  startBatch: function() {
    var e = this._private;
    return e.batchCount == null && (e.batchCount = 0), e.batchCount === 0 && (e.batchStyleEles = this.collection(), e.batchNotifications = {}), e.batchCount++, this;
  },
  endBatch: function() {
    var e = this._private;
    if (e.batchCount === 0)
      return this;
    if (e.batchCount--, e.batchCount === 0) {
      e.batchStyleEles.updateStyle();
      var r = this.renderer();
      Object.keys(e.batchNotifications).forEach(function(a) {
        var n = e.batchNotifications[a];
        n.empty() ? r.notify(a) : r.notify(a, n);
      });
    }
    return this;
  },
  batch: function(e) {
    return this.startBatch(), e(), this.endBatch(), this;
  },
  // for backwards compatibility
  batchData: function(e) {
    var r = this;
    return this.batch(function() {
      for (var a = Object.keys(e), n = 0; n < a.length; n++) {
        var i = a[n], o = e[i], s = r.getElementById(i);
        s.data(o);
      }
    });
  }
}, Qp = xt({
  hideEdgesOnViewport: !1,
  textureOnViewport: !1,
  motionBlur: !1,
  motionBlurOpacity: 0.05,
  pixelRatio: void 0,
  desktopTapThreshold: 4,
  touchTapThreshold: 8,
  wheelSensitivity: 1,
  debug: !1,
  showFps: !1,
  // webgl options
  webgl: !1,
  webglDebug: !1,
  webglDebugShowAtlases: !1,
  // defaults good for mobile
  webglTexSize: 2048,
  webglTexRows: 36,
  webglTexRowsNodes: 18,
  webglBatchSize: 2048,
  webglTexPerBatch: 14,
  webglBgColor: [255, 255, 255]
}), ls = {
  renderTo: function(e, r, a, n) {
    var i = this._private.renderer;
    return i.renderTo(e, r, a, n), this;
  },
  renderer: function() {
    return this._private.renderer;
  },
  forceRender: function() {
    return this.notify("draw"), this;
  },
  resize: function() {
    return this.invalidateSize(), this.emitAndNotify("resize"), this;
  },
  initRenderer: function(e) {
    var r = this, a = r.extension("renderer", e.name);
    if (a == null) {
      at("Can not initialise: No such renderer `".concat(e.name, "` found. Did you forget to import it and `cytoscape.use()` it?"));
      return;
    }
    e.wheelSensitivity !== void 0 && Ze("You have set a custom wheel sensitivity.  This will make your app zoom unnaturally when using mainstream mice.  You should change this value from the default only if you can guarantee that all your users will use the same hardware and OS configuration as your current machine.");
    var n = Qp(e);
    n.cy = r, r._private.renderer = new a(n), this.notify("init");
  },
  destroyRenderer: function() {
    var e = this;
    e.notify("destroy");
    var r = e.container();
    if (r)
      for (r._cyreg = null; r.childNodes.length > 0; )
        r.removeChild(r.childNodes[0]);
    e._private.renderer = null, e.mutableElements().forEach(function(a) {
      var n = a._private;
      n.rscratch = {}, n.rstyle = {}, n.animation.current = [], n.animation.queue = [];
    });
  },
  onRender: function(e) {
    return this.on("render", e);
  },
  offRender: function(e) {
    return this.off("render", e);
  }
};
ls.invalidateDimensions = ls.resize;
var Nn = {
  // get a collection
  // - empty collection on no args
  // - collection of elements in the graph on selector arg
  // - guarantee a returned collection when elements or collection specified
  collection: function(e, r) {
    return Ne(e) ? this.$(e) : Vt(e) ? e.collection() : et(e) ? (r || (r = {}), new Et(this, e, r.unique, r.removed)) : new Et(this);
  },
  nodes: function(e) {
    var r = this.$(function(a) {
      return a.isNode();
    });
    return e ? r.filter(e) : r;
  },
  edges: function(e) {
    var r = this.$(function(a) {
      return a.isEdge();
    });
    return e ? r.filter(e) : r;
  },
  // search the graph like jQuery
  $: function(e) {
    var r = this._private.elements;
    return e ? r.filter(e) : r.spawnSelf();
  },
  mutableElements: function() {
    return this._private.elements;
  }
};
Nn.elements = Nn.filter = Nn.$;
var bt = {}, Ia = "t", Jp = "f";
bt.apply = function(t) {
  for (var e = this, r = e._private, a = r.cy, n = a.collection(), i = 0; i < t.length; i++) {
    var o = t[i], s = e.getContextMeta(o);
    if (!s.empty) {
      var l = e.getContextStyle(s), u = e.applyContextStyle(s, l, o);
      o._private.appliedInitStyle ? e.updateTransitions(o, u.diffProps) : o._private.appliedInitStyle = !0;
      var f = e.updateStyleHints(o);
      f && n.push(o);
    }
  }
  return n;
};
bt.getPropertiesDiff = function(t, e) {
  var r = this, a = r._private.propDiffs = r._private.propDiffs || {}, n = t + "-" + e, i = a[n];
  if (i)
    return i;
  for (var o = [], s = {}, l = 0; l < r.length; l++) {
    var u = r[l], f = t[l] === Ia, v = e[l] === Ia, d = f !== v, h = u.mappedProperties.length > 0;
    if (d || v && h) {
      var c = void 0;
      d && h || d ? c = u.properties : h && (c = u.mappedProperties);
      for (var p = 0; p < c.length; p++) {
        for (var y = c[p], g = y.name, b = !1, m = l + 1; m < r.length; m++) {
          var w = r[m], x = e[m] === Ia;
          if (x && (b = w.properties[y.name] != null, b))
            break;
        }
        !s[g] && !b && (s[g] = !0, o.push(g));
      }
    }
  }
  return a[n] = o, o;
};
bt.getContextMeta = function(t) {
  for (var e = this, r = "", a, n = t._private.styleCxtKey || "", i = 0; i < e.length; i++) {
    var o = e[i], s = o.selector && o.selector.matches(t);
    s ? r += Ia : r += Jp;
  }
  return a = e.getPropertiesDiff(n, r), t._private.styleCxtKey = r, {
    key: r,
    diffPropNames: a,
    empty: a.length === 0
  };
};
bt.getContextStyle = function(t) {
  var e = t.key, r = this, a = this._private.contextStyles = this._private.contextStyles || {};
  if (a[e])
    return a[e];
  for (var n = {
    _private: {
      key: e
    }
  }, i = 0; i < r.length; i++) {
    var o = r[i], s = e[i] === Ia;
    if (s)
      for (var l = 0; l < o.properties.length; l++) {
        var u = o.properties[l];
        n[u.name] = u;
      }
  }
  return a[e] = n, n;
};
bt.applyContextStyle = function(t, e, r) {
  for (var a = this, n = t.diffPropNames, i = {}, o = a.types, s = 0; s < n.length; s++) {
    var l = n[s], u = e[l], f = r.pstyle(l);
    if (!u)
      if (f)
        f.bypass ? u = {
          name: l,
          deleteBypassed: !0
        } : u = {
          name: l,
          delete: !0
        };
      else continue;
    if (f !== u) {
      if (u.mapped === o.fn && f != null && f.mapping != null && f.mapping.value === u.value) {
        var v = f.mapping, d = v.fnValue = u.value(r);
        if (d === v.prevFnValue)
          continue;
      }
      var h = i[l] = {
        prev: f
      };
      a.applyParsedProperty(r, u), h.next = r.pstyle(l), h.next && h.next.bypass && (h.next = h.next.bypassed);
    }
  }
  return {
    diffProps: i
  };
};
bt.updateStyleHints = function(t) {
  var e = t._private, r = this, a = r.propertyGroupNames, n = r.propertyGroupKeys, i = function(K, te, ae) {
    return r.getPropertiesHash(K, te, ae);
  }, o = e.styleKey;
  if (t.removed())
    return !1;
  var s = e.group === "nodes", l = t._private.style;
  a = Object.keys(l);
  for (var u = 0; u < n.length; u++) {
    var f = n[u];
    e.styleKeys[f] = [zr, na];
  }
  for (var v = function(K, te) {
    return e.styleKeys[te][0] = ka(K, e.styleKeys[te][0]);
  }, d = function(K, te) {
    return e.styleKeys[te][1] = za(K, e.styleKeys[te][1]);
  }, h = function(K, te) {
    v(K, te), d(K, te);
  }, c = function(K, te) {
    for (var ae = 0; ae < K.length; ae++) {
      var me = K.charCodeAt(ae);
      v(me, te), d(me, te);
    }
  }, p = 2e9, y = function(K) {
    return -128 < K && K < 128 && Math.floor(K) !== K ? p - (K * 1024 | 0) : K;
  }, g = 0; g < a.length; g++) {
    var b = a[g], m = l[b];
    if (m != null) {
      var w = this.properties[b], x = w.type, S = w.groupKey, T = void 0;
      w.hashOverride != null ? T = w.hashOverride(t, m) : m.pfValue != null && (T = m.pfValue);
      var M = w.enums == null ? m.value : null, O = T != null, P = M != null, B = O || P, R = m.units;
      if (x.number && B && !x.multiple) {
        var I = O ? T : M;
        h(y(I), S), !O && R != null && c(R, S);
      } else
        c(m.strValue, S);
    }
  }
  for (var E = [zr, na], C = 0; C < n.length; C++) {
    var A = n[C], D = e.styleKeys[A];
    E[0] = ka(D[0], E[0]), E[1] = za(D[1], E[1]);
  }
  e.styleKey = fc(E[0], E[1]);
  var L = e.styleKeys;
  e.labelDimsKey = gr(L.labelDimensions);
  var z = i(t, ["label"], L.labelDimensions);
  if (e.labelKey = gr(z), e.labelStyleKey = gr(hn(L.commonLabel, z)), !s) {
    var F = i(t, ["source-label"], L.labelDimensions);
    e.sourceLabelKey = gr(F), e.sourceLabelStyleKey = gr(hn(L.commonLabel, F));
    var k = i(t, ["target-label"], L.labelDimensions);
    e.targetLabelKey = gr(k), e.targetLabelStyleKey = gr(hn(L.commonLabel, k));
  }
  if (s) {
    var U = e.styleKeys, Y = U.nodeBody, Z = U.nodeBorder, W = U.nodeOutline, X = U.backgroundImage, ee = U.compound, re = U.pie, V = U.stripe, G = [Y, Z, W, X, ee, re, V].filter(function(H) {
      return H != null;
    }).reduce(hn, [zr, na]);
    e.nodeKey = gr(G), e.hasPie = re != null && re[0] !== zr && re[1] !== na, e.hasStripe = V != null && V[0] !== zr && V[1] !== na;
  }
  return o !== e.styleKey;
};
bt.clearStyleHints = function(t) {
  var e = t._private;
  e.styleCxtKey = "", e.styleKeys = {}, e.styleKey = null, e.labelKey = null, e.labelStyleKey = null, e.sourceLabelKey = null, e.sourceLabelStyleKey = null, e.targetLabelKey = null, e.targetLabelStyleKey = null, e.nodeKey = null, e.hasPie = null, e.hasStripe = null;
};
bt.applyParsedProperty = function(t, e) {
  var r = this, a = e, n = t._private.style, i, o = r.types, s = r.properties[a.name].type, l = a.bypass, u = n[a.name], f = u && u.bypass, v = t._private, d = "mapping", h = function(Y) {
    return Y == null ? null : Y.pfValue != null ? Y.pfValue : Y.value;
  }, c = function() {
    var Y = h(u), Z = h(a);
    r.checkTriggers(t, a.name, Y, Z);
  };
  if (e.name === "curve-style" && t.isEdge() && // loops must be bundled beziers
  (e.value !== "bezier" && t.isLoop() || // edges connected to compound nodes can not be haystacks
  e.value === "haystack" && (t.source().isParent() || t.target().isParent())) && (a = e = this.parse(e.name, "bezier", l)), a.delete)
    return n[a.name] = void 0, c(), !0;
  if (a.deleteBypassed)
    return u ? u.bypass ? (u.bypassed = void 0, c(), !0) : !1 : (c(), !0);
  if (a.deleteBypass)
    return u ? u.bypass ? (n[a.name] = u.bypassed, c(), !0) : !1 : (c(), !0);
  var p = function() {
    Ze("Do not assign mappings to elements without corresponding data (i.e. ele `" + t.id() + "` has no mapping for property `" + a.name + "` with data field `" + a.field + "`); try a `[" + a.field + "]` selector to limit scope to elements with `" + a.field + "` defined");
  };
  switch (a.mapped) {
    // flatten the property if mapped
    case o.mapData: {
      for (var y = a.field.split("."), g = v.data, b = 0; b < y.length && g; b++) {
        var m = y[b];
        g = g[m];
      }
      if (g == null)
        return p(), !1;
      var w;
      if (Te(g)) {
        var x = a.fieldMax - a.fieldMin;
        x === 0 ? w = 0 : w = (g - a.fieldMin) / x;
      } else
        return Ze("Do not use continuous mappers without specifying numeric data (i.e. `" + a.field + ": " + g + "` for `" + t.id() + "` is non-numeric)"), !1;
      if (w < 0 ? w = 0 : w > 1 && (w = 1), s.color) {
        var S = a.valueMin[0], T = a.valueMax[0], M = a.valueMin[1], O = a.valueMax[1], P = a.valueMin[2], B = a.valueMax[2], R = a.valueMin[3] == null ? 1 : a.valueMin[3], I = a.valueMax[3] == null ? 1 : a.valueMax[3], E = [Math.round(S + (T - S) * w), Math.round(M + (O - M) * w), Math.round(P + (B - P) * w), R + (I - R) * w];
        i = {
          // colours are simple, so just create the flat property instead of expensive string parsing
          bypass: a.bypass,
          // we're a bypass if the mapping property is a bypass
          name: a.name,
          value: E,
          strValue: "rgba(" + E[0] + ", " + E[1] + ", " + E[2] + ", " + E[3] + ")"
        };
      } else if (s.number) {
        var C = a.valueMin + (a.valueMax - a.valueMin) * w;
        i = this.parse(a.name, C, a.bypass, d);
      } else
        return !1;
      if (!i)
        return p(), !1;
      i.mapping = a, a = i;
      break;
    }
    // direct mapping
    case o.data: {
      for (var A = a.field.split("."), D = v.data, L = 0; L < A.length && D; L++) {
        var z = A[L];
        D = D[z];
      }
      if (D != null && (i = this.parse(a.name, D, a.bypass, d)), !i)
        return p(), !1;
      i.mapping = a, a = i;
      break;
    }
    case o.fn: {
      var F = a.value, k = a.fnValue != null ? a.fnValue : F(t);
      if (a.prevFnValue = k, k == null)
        return Ze("Custom function mappers may not return null (i.e. `" + a.name + "` for ele `" + t.id() + "` is null)"), !1;
      if (i = this.parse(a.name, k, a.bypass, d), !i)
        return Ze("Custom function mappers may not return invalid values for the property type (i.e. `" + a.name + "` for ele `" + t.id() + "` is invalid)"), !1;
      i.mapping = ar(a), a = i;
      break;
    }
    case void 0:
      break;
    // just set the property
    default:
      return !1;
  }
  return l ? (f ? a.bypassed = u.bypassed : a.bypassed = u, n[a.name] = a) : f ? u.bypassed = a : n[a.name] = a, c(), !0;
};
bt.cleanElements = function(t, e) {
  for (var r = 0; r < t.length; r++) {
    var a = t[r];
    if (this.clearStyleHints(a), a.dirtyCompoundBoundsCache(), a.dirtyBoundingBoxCache(), !e)
      a._private.style = {};
    else
      for (var n = a._private.style, i = Object.keys(n), o = 0; o < i.length; o++) {
        var s = i[o], l = n[s];
        l != null && (l.bypass ? l.bypassed = null : n[s] = null);
      }
  }
};
bt.update = function() {
  var t = this._private.cy, e = t.mutableElements();
  e.updateStyle();
};
bt.updateTransitions = function(t, e) {
  var r = this, a = t._private, n = t.pstyle("transition-property").value, i = t.pstyle("transition-duration").pfValue, o = t.pstyle("transition-delay").pfValue;
  if (n.length > 0 && i > 0) {
    for (var s = {}, l = !1, u = 0; u < n.length; u++) {
      var f = n[u], v = t.pstyle(f), d = e[f];
      if (d) {
        var h = d.prev, c = h, p = d.next != null ? d.next : v, y = !1, g = void 0, b = 1e-6;
        c && (Te(c.pfValue) && Te(p.pfValue) ? (y = p.pfValue - c.pfValue, g = c.pfValue + b * y) : Te(c.value) && Te(p.value) ? (y = p.value - c.value, g = c.value + b * y) : et(c.value) && et(p.value) && (y = c.value[0] !== p.value[0] || c.value[1] !== p.value[1] || c.value[2] !== p.value[2], g = c.strValue), y && (s[f] = p.strValue, this.applyBypass(t, f, g), l = !0));
      }
    }
    if (!l)
      return;
    a.transitioning = !0, new ga(function(m) {
      o > 0 ? t.delayAnimation(o).play().promise().then(m) : m();
    }).then(function() {
      return t.animation({
        style: s,
        duration: i,
        easing: t.pstyle("transition-timing-function").value,
        queue: !1
      }).play().promise();
    }).then(function() {
      r.removeBypasses(t, n), t.emitAndNotify("style"), a.transitioning = !1;
    });
  } else a.transitioning && (this.removeBypasses(t, n), t.emitAndNotify("style"), a.transitioning = !1);
};
bt.checkTrigger = function(t, e, r, a, n, i) {
  var o = this.properties[e], s = n(o);
  t.removed() || s != null && s(r, a, t) && i(o);
};
bt.checkZOrderTrigger = function(t, e, r, a) {
  var n = this;
  this.checkTrigger(t, e, r, a, function(i) {
    return i.triggersZOrder;
  }, function() {
    n._private.cy.notify("zorder", t);
  });
};
bt.checkBoundsTrigger = function(t, e, r, a) {
  this.checkTrigger(t, e, r, a, function(n) {
    return n.triggersBounds;
  }, function(n) {
    t.dirtyCompoundBoundsCache(), t.dirtyBoundingBoxCache();
  });
};
bt.checkConnectedEdgesBoundsTrigger = function(t, e, r, a) {
  this.checkTrigger(t, e, r, a, function(n) {
    return n.triggersBoundsOfConnectedEdges;
  }, function(n) {
    t.connectedEdges().forEach(function(i) {
      i.dirtyBoundingBoxCache();
    });
  });
};
bt.checkParallelEdgesBoundsTrigger = function(t, e, r, a) {
  this.checkTrigger(t, e, r, a, function(n) {
    return n.triggersBoundsOfParallelEdges;
  }, function(n) {
    t.parallelEdges().forEach(function(i) {
      i.dirtyBoundingBoxCache();
    });
  });
};
bt.checkTriggers = function(t, e, r, a) {
  t.dirtyStyleCache(), this.checkZOrderTrigger(t, e, r, a), this.checkBoundsTrigger(t, e, r, a), this.checkConnectedEdgesBoundsTrigger(t, e, r, a), this.checkParallelEdgesBoundsTrigger(t, e, r, a);
};
var an = {};
an.applyBypass = function(t, e, r, a) {
  var n = this, i = [], o = !0;
  if (e === "*" || e === "**") {
    if (r !== void 0)
      for (var s = 0; s < n.properties.length; s++) {
        var l = n.properties[s], u = l.name, f = this.parse(u, r, !0);
        f && i.push(f);
      }
  } else if (Ne(e)) {
    var v = this.parse(e, r, !0);
    v && i.push(v);
  } else if (Ye(e)) {
    var d = e;
    a = r;
    for (var h = Object.keys(d), c = 0; c < h.length; c++) {
      var p = h[c], y = d[p];
      if (y === void 0 && (y = d[ri(p)]), y !== void 0) {
        var g = this.parse(p, y, !0);
        g && i.push(g);
      }
    }
  } else
    return !1;
  if (i.length === 0)
    return !1;
  for (var b = !1, m = 0; m < t.length; m++) {
    for (var w = t[m], x = {}, S = void 0, T = 0; T < i.length; T++) {
      var M = i[T];
      if (a) {
        var O = w.pstyle(M.name);
        S = x[M.name] = {
          prev: O
        };
      }
      b = this.applyParsedProperty(w, ar(M)) || b, a && (S.next = w.pstyle(M.name));
    }
    b && this.updateStyleHints(w), a && this.updateTransitions(w, x, o);
  }
  return b;
};
an.overrideBypass = function(t, e, r) {
  e = ws(e);
  for (var a = 0; a < t.length; a++) {
    var n = t[a], i = n._private.style[e], o = this.properties[e].type, s = o.color, l = o.mutiple, u = i ? i.pfValue != null ? i.pfValue : i.value : null;
    !i || !i.bypass ? this.applyBypass(n, e, r) : (i.value = r, i.pfValue != null && (i.pfValue = r), s ? i.strValue = r[3] == null ? "rgb(" + r[0] + "," + r[1] + "," + r[2] + ")" : "rgba(" + r[0] + "," + r[1] + "," + r[2] + "," + r[3] + ")" : l ? i.strValue = r.join(" ") : i.strValue = "" + r, this.updateStyleHints(n)), this.checkTriggers(n, e, u, r);
  }
};
an.removeAllBypasses = function(t, e) {
  return this.removeBypasses(t, this.propertyNames, e);
};
an.removeBypasses = function(t, e, r) {
  for (var a = !0, n = 0; n < t.length; n++) {
    for (var i = t[n], o = {}, s = 0; s < e.length; s++) {
      var l = e[s], u = this.properties[l], f = i.pstyle(u.name);
      if (!(!f || !f.bypass)) {
        var v = "", d = this.parse(l, v, !0), h = o[u.name] = {
          prev: f
        };
        this.applyParsedProperty(i, d), h.next = i.pstyle(u.name);
      }
    }
    this.updateStyleHints(i), r && this.updateTransitions(i, o, a);
  }
};
var Is = {};
Is.getEmSizeInPixels = function() {
  var t = this.containerCss("font-size");
  return t != null ? parseFloat(t) : 1;
};
Is.containerCss = function(t) {
  var e = this._private.cy, r = e.container(), a = e.window();
  if (a && r && a.getComputedStyle)
    return a.getComputedStyle(r).getPropertyValue(t);
};
var nr = {};
nr.getRenderedStyle = function(t, e) {
  return e ? this.getStylePropertyValue(t, e, !0) : this.getRawStyle(t, !0);
};
nr.getRawStyle = function(t, e) {
  var r = this;
  if (t = t[0], t) {
    for (var a = {}, n = 0; n < r.properties.length; n++) {
      var i = r.properties[n], o = r.getStylePropertyValue(t, i.name, e);
      o != null && (a[i.name] = o, a[ri(i.name)] = o);
    }
    return a;
  }
};
nr.getIndexedStyle = function(t, e, r, a) {
  var n = t.pstyle(e)[r][a];
  return n ?? t.cy().style().getDefaultProperty(e)[r][0];
};
nr.getStylePropertyValue = function(t, e, r) {
  var a = this;
  if (t = t[0], t) {
    var n = a.properties[e];
    n.alias && (n = n.pointsTo);
    var i = n.type, o = t.pstyle(n.name);
    if (o) {
      var s = o.value, l = o.units, u = o.strValue;
      if (r && i.number && s != null && Te(s)) {
        var f = t.cy().zoom(), v = function(y) {
          return y * f;
        }, d = function(y, g) {
          return v(y) + g;
        }, h = et(s), c = h ? l.every(function(p) {
          return p != null;
        }) : l != null;
        return c ? h ? s.map(function(p, y) {
          return d(p, l[y]);
        }).join(" ") : d(s, l) : h ? s.map(function(p) {
          return Ne(p) ? p : "" + v(p);
        }).join(" ") : "" + v(s);
      } else if (u != null)
        return u;
    }
    return null;
  }
};
nr.getAnimationStartStyle = function(t, e) {
  for (var r = {}, a = 0; a < e.length; a++) {
    var n = e[a], i = n.name, o = t.pstyle(i);
    o !== void 0 && (Ye(o) ? o = this.parse(i, o.strValue) : o = this.parse(i, o)), o && (r[i] = o);
  }
  return r;
};
nr.getPropsList = function(t) {
  var e = this, r = [], a = t, n = e.properties;
  if (a)
    for (var i = Object.keys(a), o = 0; o < i.length; o++) {
      var s = i[o], l = a[s], u = n[s] || n[ws(s)], f = this.parse(u.name, l);
      f && r.push(f);
    }
  return r;
};
nr.getNonDefaultPropertiesHash = function(t, e, r) {
  var a = r.slice(), n, i, o, s, l, u;
  for (l = 0; l < e.length; l++)
    if (n = e[l], i = t.pstyle(n, !1), i != null)
      if (i.pfValue != null)
        a[0] = ka(s, a[0]), a[1] = za(s, a[1]);
      else
        for (o = i.strValue, u = 0; u < o.length; u++)
          s = o.charCodeAt(u), a[0] = ka(s, a[0]), a[1] = za(s, a[1]);
  return a;
};
nr.getPropertiesHash = nr.getNonDefaultPropertiesHash;
var gi = {};
gi.appendFromJson = function(t) {
  for (var e = this, r = 0; r < t.length; r++) {
    var a = t[r], n = a.selector, i = a.style || a.css, o = Object.keys(i);
    e.selector(n);
    for (var s = 0; s < o.length; s++) {
      var l = o[s], u = i[l];
      e.css(l, u);
    }
  }
  return e;
};
gi.fromJson = function(t) {
  var e = this;
  return e.resetToDefault(), e.appendFromJson(t), e;
};
gi.json = function() {
  for (var t = [], e = this.defaultLength; e < this.length; e++) {
    for (var r = this[e], a = r.selector, n = r.properties, i = {}, o = 0; o < n.length; o++) {
      var s = n[o];
      i[s.name] = s.strValue;
    }
    t.push({
      selector: a ? a.toString() : "core",
      style: i
    });
  }
  return t;
};
var Bs = {};
Bs.appendFromString = function(t) {
  var e = this, r = this, a = "" + t, n, i, o;
  a = a.replace(/[/][*](\s|.)+?[*][/]/g, "");
  function s() {
    a.length > n.length ? a = a.substr(n.length) : a = "";
  }
  function l() {
    i.length > o.length ? i = i.substr(o.length) : i = "";
  }
  for (; ; ) {
    var u = a.match(/^\s*$/);
    if (u)
      break;
    var f = a.match(/^\s*((?:.|\s)+?)\s*\{((?:.|\s)+?)\}/);
    if (!f) {
      Ze("Halting stylesheet parsing: String stylesheet contains more to parse but no selector and block found in: " + a);
      break;
    }
    n = f[0];
    var v = f[1];
    if (v !== "core") {
      var d = new Ar(v);
      if (d.invalid) {
        Ze("Skipping parsing of block: Invalid selector found in string stylesheet: " + v), s();
        continue;
      }
    }
    var h = f[2], c = !1;
    i = h;
    for (var p = []; ; ) {
      var y = i.match(/^\s*$/);
      if (y)
        break;
      var g = i.match(/^\s*(.+?)\s*:\s*(.+?)(?:\s*;|\s*$)/);
      if (!g) {
        Ze("Skipping parsing of block: Invalid formatting of style property and value definitions found in:" + h), c = !0;
        break;
      }
      o = g[0];
      var b = g[1], m = g[2], w = e.properties[b];
      if (!w) {
        Ze("Skipping property: Invalid property name in: " + o), l();
        continue;
      }
      var x = r.parse(b, m);
      if (!x) {
        Ze("Skipping property: Invalid property definition in: " + o), l();
        continue;
      }
      p.push({
        name: b,
        val: m
      }), l();
    }
    if (c) {
      s();
      break;
    }
    r.selector(v);
    for (var S = 0; S < p.length; S++) {
      var T = p[S];
      r.css(T.name, T.val);
    }
    s();
  }
  return r;
};
Bs.fromString = function(t) {
  var e = this;
  return e.resetToDefault(), e.appendFromString(t), e;
};
var _n = ["source", "mid-source", "target", "mid-target"], qt = function(e, r) {
  if (r != null) {
    var a = e.pstyle(r + "-arrow-scale");
    if (a != null && a.value !== "inherit")
      return a.value;
  }
  return e.pstyle("arrow-scale").value;
}, vt = {};
(function() {
  var t = dt, e = Hh, r = Yh, a = Wh, n = Xh, i = function(G) {
    return "^" + G + "\\s*\\(\\s*([\\w\\.]+)\\s*\\)$";
  }, o = function(G) {
    var H = t + "|\\w+|" + e + "|" + r + "|" + a + "|" + n;
    return "^" + G + "\\s*\\(([\\w\\.]+)\\s*\\,\\s*(" + t + ")\\s*\\,\\s*(" + t + ")\\s*,\\s*(" + H + ")\\s*\\,\\s*(" + H + ")\\)$";
  }, s = [`^url\\s*\\(\\s*['"]?(.+?)['"]?\\s*\\)$`, "^(none)$", "^(.+)$"];
  vt.types = {
    time: {
      number: !0,
      min: 0,
      units: "s|ms",
      implicitUnits: "ms"
    },
    percent: {
      number: !0,
      min: 0,
      max: 100,
      units: "%",
      implicitUnits: "%"
    },
    percentages: {
      number: !0,
      min: 0,
      max: 100,
      units: "%",
      implicitUnits: "%",
      multiple: !0
    },
    zeroOneNumber: {
      number: !0,
      min: 0,
      max: 1,
      unitless: !0
    },
    zeroOneNumbers: {
      number: !0,
      min: 0,
      max: 1,
      unitless: !0,
      multiple: !0
    },
    nOneOneNumber: {
      number: !0,
      min: -1,
      max: 1,
      unitless: !0
    },
    nonNegativeInt: {
      number: !0,
      min: 0,
      integer: !0,
      unitless: !0
    },
    nonNegativeNumber: {
      number: !0,
      min: 0,
      unitless: !0
    },
    position: {
      enums: ["parent", "origin"]
    },
    nodeSize: {
      number: !0,
      min: 0,
      enums: ["label"]
    },
    number: {
      number: !0,
      unitless: !0
    },
    numbers: {
      number: !0,
      unitless: !0,
      multiple: !0
    },
    positiveNumber: {
      number: !0,
      unitless: !0,
      min: 0,
      strictMin: !0
    },
    arrowScale: {
      number: !0,
      unitless: !0,
      min: 0,
      strictMin: !0,
      enums: ["inherit"]
    },
    size: {
      number: !0,
      min: 0
    },
    bidirectionalSize: {
      number: !0
    },
    // allows negative
    bidirectionalSizeMaybePercent: {
      number: !0,
      allowPercent: !0
    },
    // allows negative
    bidirectionalSizes: {
      number: !0,
      multiple: !0
    },
    // allows negative
    sizeMaybePercent: {
      number: !0,
      min: 0,
      allowPercent: !0
    },
    axisDirection: {
      enums: ["horizontal", "leftward", "rightward", "vertical", "upward", "downward", "auto"]
    },
    axisDirectionExplicit: {
      enums: ["leftward", "rightward", "upward", "downward"]
    },
    axisDirectionPrimary: {
      enums: ["horizontal", "vertical"]
    },
    paddingRelativeTo: {
      enums: ["width", "height", "average", "min", "max"]
    },
    bgWH: {
      number: !0,
      min: 0,
      allowPercent: !0,
      enums: ["auto"],
      multiple: !0
    },
    bgPos: {
      number: !0,
      allowPercent: !0,
      multiple: !0
    },
    bgRelativeTo: {
      enums: ["inner", "include-padding"],
      multiple: !0
    },
    bgRepeat: {
      enums: ["repeat", "repeat-x", "repeat-y", "no-repeat"],
      multiple: !0
    },
    bgFit: {
      enums: ["none", "contain", "cover"],
      multiple: !0
    },
    bgCrossOrigin: {
      enums: ["anonymous", "use-credentials", "null"],
      multiple: !0
    },
    bgClip: {
      enums: ["none", "node"],
      multiple: !0
    },
    bgContainment: {
      enums: ["inside", "over"],
      multiple: !0
    },
    boxSelection: {
      enums: ["contain", "overlap", "none"]
    },
    color: {
      color: !0
    },
    colors: {
      color: !0,
      multiple: !0
    },
    fill: {
      enums: ["solid", "linear-gradient", "radial-gradient"]
    },
    bool: {
      enums: ["yes", "no"]
    },
    bools: {
      enums: ["yes", "no"],
      multiple: !0
    },
    lineStyle: {
      enums: ["solid", "dotted", "dashed"]
    },
    lineCap: {
      enums: ["butt", "round", "square"]
    },
    linePosition: {
      enums: ["center", "inside", "outside"]
    },
    lineJoin: {
      enums: ["round", "bevel", "miter"]
    },
    borderStyle: {
      enums: ["solid", "dotted", "dashed", "double"]
    },
    curveStyle: {
      enums: ["bezier", "unbundled-bezier", "haystack", "segments", "straight", "straight-triangle", "taxi", "round-segments", "round-taxi"]
    },
    radiusType: {
      enums: ["arc-radius", "influence-radius"],
      multiple: !0
    },
    fontFamily: {
      regex: '^([\\w- \\"]+(?:\\s*,\\s*[\\w- \\"]+)*)$'
    },
    fontStyle: {
      enums: ["italic", "normal", "oblique"]
    },
    fontWeight: {
      enums: ["normal", "bold", "bolder", "lighter", "100", "200", "300", "400", "500", "600", "800", "900", 100, 200, 300, 400, 500, 600, 700, 800, 900]
    },
    textDecoration: {
      enums: ["none", "underline", "overline", "line-through"]
    },
    textTransform: {
      enums: ["none", "uppercase", "lowercase"]
    },
    textWrap: {
      enums: ["none", "wrap", "ellipsis"]
    },
    textOverflowWrap: {
      enums: ["whitespace", "anywhere"]
    },
    textBackgroundShape: {
      enums: ["rectangle", "roundrectangle", "round-rectangle", "circle"]
    },
    nodeShape: {
      enums: ["rectangle", "roundrectangle", "round-rectangle", "cutrectangle", "cut-rectangle", "bottomroundrectangle", "bottom-round-rectangle", "barrel", "ellipse", "triangle", "round-triangle", "square", "pentagon", "round-pentagon", "hexagon", "round-hexagon", "concavehexagon", "concave-hexagon", "heptagon", "round-heptagon", "octagon", "round-octagon", "tag", "round-tag", "star", "diamond", "round-diamond", "vee", "rhomboid", "right-rhomboid", "polygon"]
    },
    overlayShape: {
      enums: ["roundrectangle", "round-rectangle", "ellipse"]
    },
    cornerRadius: {
      number: !0,
      min: 0,
      units: "px|em",
      implicitUnits: "px",
      enums: ["auto"]
    },
    compoundIncludeLabels: {
      enums: ["include", "exclude"]
    },
    arrowShape: {
      enums: ["tee", "triangle", "triangle-tee", "circle-triangle", "triangle-cross", "triangle-backcurve", "vee", "square", "circle", "diamond", "chevron", "none"]
    },
    arrowFill: {
      enums: ["filled", "hollow"]
    },
    arrowWidth: {
      number: !0,
      units: "%|px|em",
      implicitUnits: "px",
      enums: ["match-line"]
    },
    display: {
      enums: ["element", "none"]
    },
    visibility: {
      enums: ["hidden", "visible"]
    },
    zCompoundDepth: {
      enums: ["bottom", "orphan", "auto", "top"]
    },
    zIndexCompare: {
      enums: ["auto", "manual"]
    },
    valign: {
      enums: ["top", "top-inside", "center", "bottom", "bottom-inside"]
    },
    halign: {
      enums: ["left", "left-inside", "center", "right", "right-inside"]
    },
    justification: {
      enums: ["left", "center", "right", "auto"]
    },
    textMetrics: {
      enums: ["font", "glyph"]
    },
    text: {
      string: !0
    },
    data: {
      mapping: !0,
      regex: i("data")
    },
    layoutData: {
      mapping: !0,
      regex: i("layoutData")
    },
    scratch: {
      mapping: !0,
      regex: i("scratch")
    },
    mapData: {
      mapping: !0,
      regex: o("mapData")
    },
    mapLayoutData: {
      mapping: !0,
      regex: o("mapLayoutData")
    },
    mapScratch: {
      mapping: !0,
      regex: o("mapScratch")
    },
    fn: {
      mapping: !0,
      fn: !0
    },
    url: {
      regexes: s,
      singleRegexMatchValue: !0
    },
    urls: {
      regexes: s,
      singleRegexMatchValue: !0,
      multiple: !0
    },
    propList: {
      propList: !0
    },
    angle: {
      number: !0,
      units: "deg|rad",
      implicitUnits: "rad"
    },
    textRotation: {
      number: !0,
      units: "deg|rad",
      implicitUnits: "rad",
      enums: ["none", "autorotate"]
    },
    polygonPointList: {
      number: !0,
      multiple: !0,
      evenMultiple: !0,
      min: -1,
      max: 1,
      unitless: !0
    },
    edgeDistances: {
      enums: ["intersection", "node-position", "endpoints"]
    },
    edgeEndpoint: {
      number: !0,
      multiple: !0,
      units: "%|px|em|deg|rad",
      implicitUnits: "px",
      enums: ["inside-to-node", "outside-to-node", "outside-to-node-or-label", "outside-to-line", "outside-to-line-or-label"],
      singleEnum: !0,
      validate: function(G, H) {
        switch (G.length) {
          case 2:
            return H[0] !== "deg" && H[0] !== "rad" && H[1] !== "deg" && H[1] !== "rad";
          case 1:
            return Ne(G[0]) || H[0] === "deg" || H[0] === "rad";
          default:
            return !1;
        }
      }
    },
    easing: {
      regexes: ["^(spring)\\s*\\(\\s*(" + t + ")\\s*,\\s*(" + t + ")\\s*\\)$", "^(cubic-bezier)\\s*\\(\\s*(" + t + ")\\s*,\\s*(" + t + ")\\s*,\\s*(" + t + ")\\s*,\\s*(" + t + ")\\s*\\)$"],
      enums: ["linear", "ease", "ease-in", "ease-out", "ease-in-out", "ease-in-sine", "ease-out-sine", "ease-in-out-sine", "ease-in-quad", "ease-out-quad", "ease-in-out-quad", "ease-in-cubic", "ease-out-cubic", "ease-in-out-cubic", "ease-in-quart", "ease-out-quart", "ease-in-out-quart", "ease-in-quint", "ease-out-quint", "ease-in-out-quint", "ease-in-expo", "ease-out-expo", "ease-in-out-expo", "ease-in-circ", "ease-out-circ", "ease-in-out-circ"]
    },
    gradientDirection: {
      enums: [
        "to-bottom",
        "to-top",
        "to-left",
        "to-right",
        "to-bottom-right",
        "to-bottom-left",
        "to-top-right",
        "to-top-left",
        "to-right-bottom",
        "to-left-bottom",
        "to-right-top",
        "to-left-top"
        // different order
      ]
    },
    boundsExpansion: {
      number: !0,
      multiple: !0,
      min: 0,
      validate: function(G) {
        var H = G.length;
        return H === 1 || H === 2 || H === 4;
      }
    }
  };
  var l = {
    zeroNonZero: function(G, H) {
      return (G == null || H == null) && G !== H || G == 0 && H != 0 ? !0 : G != 0 && H == 0;
    },
    any: function(G, H) {
      return G != H;
    },
    emptyNonEmpty: function(G, H) {
      var K = Tr(G), te = Tr(H);
      return K && !te || !K && te;
    }
  }, u = vt.types, f = [{
    name: "label",
    type: u.text,
    triggersBounds: l.any,
    triggersZOrder: l.emptyNonEmpty
  }, {
    name: "text-rotation",
    type: u.textRotation,
    triggersBounds: l.any
  }, {
    name: "text-margin-x",
    type: u.bidirectionalSize,
    triggersBounds: l.any
  }, {
    name: "text-margin-y",
    type: u.bidirectionalSize,
    triggersBounds: l.any
  }], v = [{
    name: "source-label",
    type: u.text,
    triggersBounds: l.any
  }, {
    name: "source-text-rotation",
    type: u.textRotation,
    triggersBounds: l.any
  }, {
    name: "source-text-margin-x",
    type: u.bidirectionalSize,
    triggersBounds: l.any
  }, {
    name: "source-text-margin-y",
    type: u.bidirectionalSize,
    triggersBounds: l.any
  }, {
    name: "source-text-offset",
    type: u.size,
    triggersBounds: l.any
  }], d = [{
    name: "target-label",
    type: u.text,
    triggersBounds: l.any
  }, {
    name: "target-text-rotation",
    type: u.textRotation,
    triggersBounds: l.any
  }, {
    name: "target-text-margin-x",
    type: u.bidirectionalSize,
    triggersBounds: l.any
  }, {
    name: "target-text-margin-y",
    type: u.bidirectionalSize,
    triggersBounds: l.any
  }, {
    name: "target-text-offset",
    type: u.size,
    triggersBounds: l.any
  }], h = [{
    name: "font-family",
    type: u.fontFamily,
    triggersBounds: l.any
  }, {
    name: "font-style",
    type: u.fontStyle,
    triggersBounds: l.any
  }, {
    name: "font-weight",
    type: u.fontWeight,
    triggersBounds: l.any
  }, {
    name: "font-size",
    type: u.size,
    triggersBounds: l.any
  }, {
    name: "text-transform",
    type: u.textTransform,
    triggersBounds: l.any
  }, {
    name: "text-wrap",
    type: u.textWrap,
    triggersBounds: l.any
  }, {
    name: "text-overflow-wrap",
    type: u.textOverflowWrap,
    triggersBounds: l.any
  }, {
    name: "text-max-width",
    type: u.size,
    triggersBounds: l.any
  }, {
    name: "text-outline-width",
    type: u.size,
    triggersBounds: l.any
  }, {
    name: "line-height",
    type: u.positiveNumber,
    triggersBounds: l.any
  }], c = [{
    name: "text-valign",
    type: u.valign,
    triggersBounds: l.any
  }, {
    name: "text-halign",
    type: u.halign,
    triggersBounds: l.any
  }, {
    name: "color",
    type: u.color
  }, {
    name: "text-outline-color",
    type: u.color
  }, {
    name: "text-outline-opacity",
    type: u.zeroOneNumber
  }, {
    name: "text-background-color",
    type: u.color
  }, {
    name: "text-background-opacity",
    type: u.zeroOneNumber
  }, {
    name: "text-background-padding",
    type: u.size,
    triggersBounds: l.any
  }, {
    name: "text-border-opacity",
    type: u.zeroOneNumber
  }, {
    name: "text-border-color",
    type: u.color
  }, {
    name: "text-border-width",
    type: u.size,
    triggersBounds: l.any
  }, {
    name: "text-border-style",
    type: u.borderStyle,
    triggersBounds: l.any
  }, {
    name: "text-background-shape",
    type: u.textBackgroundShape,
    triggersBounds: l.any
  }, {
    name: "text-justification",
    type: u.justification
  }, {
    name: "text-metrics",
    type: u.textMetrics
  }, {
    name: "box-select-labels",
    type: u.bool,
    triggersBounds: l.any
  }], p = [{
    name: "events",
    type: u.bool,
    triggersZOrder: l.any
  }, {
    name: "text-events",
    type: u.bool,
    triggersZOrder: l.any
  }, {
    name: "box-selection",
    type: u.boxSelection,
    triggersZOrder: l.any
  }], y = [{
    name: "display",
    type: u.display,
    triggersZOrder: l.any,
    triggersBounds: l.any,
    triggersBoundsOfConnectedEdges: l.any,
    triggersBoundsOfParallelEdges: function(G, H, K) {
      return G === H ? !1 : K.pstyle("curve-style").value === "bezier";
    }
  }, {
    name: "visibility",
    type: u.visibility,
    triggersZOrder: l.any
  }, {
    name: "opacity",
    type: u.zeroOneNumber,
    triggersZOrder: l.zeroNonZero
  }, {
    name: "text-opacity",
    type: u.zeroOneNumber
  }, {
    name: "min-zoomed-font-size",
    type: u.size
  }, {
    name: "z-compound-depth",
    type: u.zCompoundDepth,
    triggersZOrder: l.any
  }, {
    name: "z-index-compare",
    type: u.zIndexCompare,
    triggersZOrder: l.any
  }, {
    name: "z-index",
    type: u.number,
    triggersZOrder: l.any
  }], g = [{
    name: "overlay-padding",
    type: u.size,
    triggersBounds: l.any
  }, {
    name: "overlay-color",
    type: u.color
  }, {
    name: "overlay-fill",
    type: u.fill
  }, {
    name: "overlay-gradient-stop-colors",
    type: u.colors
  }, {
    name: "overlay-gradient-stop-positions",
    type: u.percentages
  }, {
    name: "overlay-gradient-direction",
    type: u.gradientDirection
  }, {
    name: "overlay-opacity",
    type: u.zeroOneNumber,
    triggersBounds: l.zeroNonZero
  }, {
    name: "overlay-shape",
    type: u.overlayShape,
    triggersBounds: l.any
  }, {
    name: "overlay-corner-radius",
    type: u.cornerRadius
  }], b = [{
    name: "underlay-padding",
    type: u.size,
    triggersBounds: l.any
  }, {
    name: "underlay-color",
    type: u.color
  }, {
    name: "underlay-fill",
    type: u.fill
  }, {
    name: "underlay-gradient-stop-colors",
    type: u.colors
  }, {
    name: "underlay-gradient-stop-positions",
    type: u.percentages
  }, {
    name: "underlay-gradient-direction",
    type: u.gradientDirection
  }, {
    name: "underlay-opacity",
    type: u.zeroOneNumber,
    triggersBounds: l.zeroNonZero
  }, {
    name: "underlay-shape",
    type: u.overlayShape,
    triggersBounds: l.any
  }, {
    name: "underlay-corner-radius",
    type: u.cornerRadius
  }], m = [{
    name: "transition-property",
    type: u.propList
  }, {
    name: "transition-duration",
    type: u.time
  }, {
    name: "transition-delay",
    type: u.time
  }, {
    name: "transition-timing-function",
    type: u.easing
  }], w = function(G, H) {
    return H.value === "label" ? -G.poolIndex() : H.pfValue;
  }, x = [{
    name: "height",
    type: u.nodeSize,
    triggersBounds: l.any,
    hashOverride: w
  }, {
    name: "width",
    type: u.nodeSize,
    triggersBounds: l.any,
    hashOverride: w
  }, {
    name: "shape",
    type: u.nodeShape,
    triggersBounds: l.any
  }, {
    name: "shape-polygon-points",
    type: u.polygonPointList,
    triggersBounds: l.any
  }, {
    name: "corner-radius",
    type: u.cornerRadius
  }, {
    name: "background-color",
    type: u.color
  }, {
    name: "background-fill",
    type: u.fill
  }, {
    name: "background-opacity",
    type: u.zeroOneNumber
  }, {
    name: "background-blacken",
    type: u.nOneOneNumber
  }, {
    name: "background-gradient-stop-colors",
    type: u.colors
  }, {
    name: "background-gradient-stop-positions",
    type: u.percentages
  }, {
    name: "background-gradient-direction",
    type: u.gradientDirection
  }, {
    name: "padding",
    type: u.sizeMaybePercent,
    triggersBounds: l.any
  }, {
    name: "padding-relative-to",
    type: u.paddingRelativeTo,
    triggersBounds: l.any
  }, {
    name: "bounds-expansion",
    type: u.boundsExpansion,
    triggersBounds: l.any
  }], S = [{
    name: "border-color",
    type: u.color
  }, {
    name: "border-opacity",
    type: u.zeroOneNumber
  }, {
    name: "border-width",
    type: u.size,
    triggersBounds: l.any
  }, {
    name: "border-style",
    type: u.borderStyle
  }, {
    name: "border-cap",
    type: u.lineCap
  }, {
    name: "border-join",
    type: u.lineJoin
  }, {
    name: "border-dash-pattern",
    type: u.numbers
  }, {
    name: "border-dash-offset",
    type: u.number
  }, {
    name: "border-position",
    type: u.linePosition
  }], T = [{
    name: "outline-color",
    type: u.color
  }, {
    name: "outline-opacity",
    type: u.zeroOneNumber
  }, {
    name: "outline-width",
    type: u.size,
    triggersBounds: l.any
  }, {
    name: "outline-style",
    type: u.borderStyle
  }, {
    name: "outline-offset",
    type: u.size,
    triggersBounds: l.any
  }], M = [{
    name: "background-image",
    type: u.urls
  }, {
    name: "background-image-crossorigin",
    type: u.bgCrossOrigin
  }, {
    name: "background-image-opacity",
    type: u.zeroOneNumbers
  }, {
    name: "background-image-containment",
    type: u.bgContainment
  }, {
    name: "background-image-smoothing",
    type: u.bools
  }, {
    name: "background-position-x",
    type: u.bgPos
  }, {
    name: "background-position-y",
    type: u.bgPos
  }, {
    name: "background-width-relative-to",
    type: u.bgRelativeTo
  }, {
    name: "background-height-relative-to",
    type: u.bgRelativeTo
  }, {
    name: "background-repeat",
    type: u.bgRepeat
  }, {
    name: "background-fit",
    type: u.bgFit
  }, {
    name: "background-clip",
    type: u.bgClip
  }, {
    name: "background-width",
    type: u.bgWH
  }, {
    name: "background-height",
    type: u.bgWH
  }, {
    name: "background-offset-x",
    type: u.bgPos
  }, {
    name: "background-offset-y",
    type: u.bgPos
  }], O = [{
    name: "position",
    type: u.position,
    triggersBounds: l.any
  }, {
    name: "compound-sizing-wrt-labels",
    type: u.compoundIncludeLabels,
    triggersBounds: l.any
  }, {
    name: "min-width",
    type: u.size,
    triggersBounds: l.any
  }, {
    name: "min-width-bias-left",
    type: u.sizeMaybePercent,
    triggersBounds: l.any
  }, {
    name: "min-width-bias-right",
    type: u.sizeMaybePercent,
    triggersBounds: l.any
  }, {
    name: "min-height",
    type: u.size,
    triggersBounds: l.any
  }, {
    name: "min-height-bias-top",
    type: u.sizeMaybePercent,
    triggersBounds: l.any
  }, {
    name: "min-height-bias-bottom",
    type: u.sizeMaybePercent,
    triggersBounds: l.any
  }], P = [{
    name: "line-style",
    type: u.lineStyle
  }, {
    name: "line-color",
    type: u.color
  }, {
    name: "line-fill",
    type: u.fill
  }, {
    name: "line-cap",
    type: u.lineCap
  }, {
    name: "line-opacity",
    type: u.zeroOneNumber
  }, {
    name: "line-dash-pattern",
    type: u.numbers
  }, {
    name: "line-dash-offset",
    type: u.number
  }, {
    name: "line-outline-width",
    type: u.size
  }, {
    name: "line-outline-color",
    type: u.color
  }, {
    name: "line-gradient-stop-colors",
    type: u.colors
  }, {
    name: "line-gradient-stop-positions",
    type: u.percentages
  }, {
    name: "curve-style",
    type: u.curveStyle,
    triggersBounds: l.any,
    triggersBoundsOfParallelEdges: function(G, H) {
      return G === H ? !1 : G === "bezier" || // remove from bundle
      H === "bezier";
    }
  }, {
    name: "haystack-radius",
    type: u.zeroOneNumber,
    triggersBounds: l.any
  }, {
    name: "source-endpoint",
    type: u.edgeEndpoint,
    triggersBounds: l.any
  }, {
    name: "target-endpoint",
    type: u.edgeEndpoint,
    triggersBounds: l.any
  }, {
    name: "control-point-step-size",
    type: u.size,
    triggersBounds: l.any
  }, {
    name: "control-point-distances",
    type: u.bidirectionalSizes,
    triggersBounds: l.any
  }, {
    name: "control-point-weights",
    type: u.numbers,
    triggersBounds: l.any
  }, {
    name: "segment-distances",
    type: u.bidirectionalSizes,
    triggersBounds: l.any
  }, {
    name: "segment-weights",
    type: u.numbers,
    triggersBounds: l.any
  }, {
    name: "segment-radii",
    type: u.numbers,
    triggersBounds: l.any
  }, {
    name: "radius-type",
    type: u.radiusType,
    triggersBounds: l.any
  }, {
    name: "taxi-turn",
    type: u.bidirectionalSizeMaybePercent,
    triggersBounds: l.any
  }, {
    name: "taxi-turn-min-distance",
    type: u.size,
    triggersBounds: l.any
  }, {
    name: "taxi-direction",
    type: u.axisDirection,
    triggersBounds: l.any
  }, {
    name: "taxi-radius",
    type: u.number,
    triggersBounds: l.any
  }, {
    name: "edge-distances",
    type: u.edgeDistances,
    triggersBounds: l.any
  }, {
    name: "arrow-scale",
    type: u.positiveNumber,
    triggersBounds: l.any
  }, {
    name: "loop-direction",
    type: u.angle,
    triggersBounds: l.any
  }, {
    name: "loop-sweep",
    type: u.angle,
    triggersBounds: l.any
  }, {
    name: "source-distance-from-node",
    type: u.size,
    triggersBounds: l.any
  }, {
    name: "target-distance-from-node",
    type: u.size,
    triggersBounds: l.any
  }], B = [{
    name: "ghost",
    type: u.bool,
    triggersBounds: l.any
  }, {
    name: "ghost-offset-x",
    type: u.bidirectionalSize,
    triggersBounds: l.any
  }, {
    name: "ghost-offset-y",
    type: u.bidirectionalSize,
    triggersBounds: l.any
  }, {
    name: "ghost-opacity",
    type: u.zeroOneNumber
  }], R = [{
    name: "selection-box-color",
    type: u.color
  }, {
    name: "selection-box-opacity",
    type: u.zeroOneNumber
  }, {
    name: "selection-box-border-color",
    type: u.color
  }, {
    name: "selection-box-border-width",
    type: u.size
  }, {
    name: "active-bg-color",
    type: u.color
  }, {
    name: "active-bg-opacity",
    type: u.zeroOneNumber
  }, {
    name: "active-bg-size",
    type: u.size
  }, {
    name: "outside-texture-bg-color",
    type: u.color
  }, {
    name: "outside-texture-bg-opacity",
    type: u.zeroOneNumber
  }], I = [];
  vt.pieBackgroundN = 16, I.push({
    name: "pie-size",
    type: u.sizeMaybePercent
  }), I.push({
    name: "pie-hole",
    type: u.sizeMaybePercent
  }), I.push({
    name: "pie-start-angle",
    type: u.angle
  });
  for (var E = 1; E <= vt.pieBackgroundN; E++)
    I.push({
      name: "pie-" + E + "-background-color",
      type: u.color
    }), I.push({
      name: "pie-" + E + "-background-size",
      type: u.percent
    }), I.push({
      name: "pie-" + E + "-background-opacity",
      type: u.zeroOneNumber
    });
  var C = [];
  vt.stripeBackgroundN = 16, C.push({
    name: "stripe-size",
    type: u.sizeMaybePercent
  }), C.push({
    name: "stripe-direction",
    type: u.axisDirectionPrimary
  });
  for (var A = 1; A <= vt.stripeBackgroundN; A++)
    C.push({
      name: "stripe-" + A + "-background-color",
      type: u.color
    }), C.push({
      name: "stripe-" + A + "-background-size",
      type: u.percent
    }), C.push({
      name: "stripe-" + A + "-background-opacity",
      type: u.zeroOneNumber
    });
  var D = [];
  vt.arrowPrefixes = _n, [{
    name: "arrow-shape",
    type: u.arrowShape,
    triggersBounds: l.any
  }, {
    name: "arrow-color",
    type: u.color
  }, {
    name: "arrow-fill",
    type: u.arrowFill
  }, {
    name: "arrow-width",
    type: u.arrowWidth
  }, {
    name: "arrow-scale",
    type: u.arrowScale,
    triggersBounds: l.any
  }].forEach(function(V) {
    _n.forEach(function(G) {
      var H = G + "-" + V.name, K = V.type, te = V.triggersBounds;
      D.push({
        name: H,
        type: K,
        triggersBounds: te
      });
    });
  }, {});
  var L = vt.properties = [].concat(p, m, y, g, b, B, c, h, f, v, d, x, S, T, M, I, C, O, P, D, R), z = vt.propertyGroups = {
    // common to all eles
    behavior: p,
    transition: m,
    visibility: y,
    overlay: g,
    underlay: b,
    ghost: B,
    // labels
    commonLabel: c,
    labelDimensions: h,
    mainLabel: f,
    sourceLabel: v,
    targetLabel: d,
    // node props
    nodeBody: x,
    nodeBorder: S,
    nodeOutline: T,
    backgroundImage: M,
    pie: I,
    stripe: C,
    compound: O,
    // edge props
    edgeLine: P,
    edgeArrow: D,
    core: R
  }, F = vt.propertyGroupNames = {}, k = vt.propertyGroupKeys = Object.keys(z);
  k.forEach(function(V) {
    F[V] = z[V].map(function(G) {
      return G.name;
    }), z[V].forEach(function(G) {
      return G.groupKey = V;
    });
  });
  var U = vt.aliases = [{
    name: "content",
    pointsTo: "label"
  }, {
    name: "control-point-distance",
    pointsTo: "control-point-distances"
  }, {
    name: "control-point-weight",
    pointsTo: "control-point-weights"
  }, {
    name: "segment-distance",
    pointsTo: "segment-distances"
  }, {
    name: "segment-weight",
    pointsTo: "segment-weights"
  }, {
    name: "segment-radius",
    pointsTo: "segment-radii"
  }, {
    name: "edge-text-rotation",
    pointsTo: "text-rotation"
  }, {
    name: "padding-left",
    pointsTo: "padding"
  }, {
    name: "padding-right",
    pointsTo: "padding"
  }, {
    name: "padding-top",
    pointsTo: "padding"
  }, {
    name: "padding-bottom",
    pointsTo: "padding"
  }];
  vt.propertyNames = L.map(function(V) {
    return V.name;
  });
  for (var Y = 0; Y < L.length; Y++) {
    var Z = L[Y];
    L[Z.name] = Z;
  }
  for (var W = 0; W < U.length; W++) {
    var X = U[W], ee = L[X.pointsTo], re = {
      name: X.name,
      alias: !0,
      pointsTo: ee
    };
    L.push(re), L[X.name] = re;
  }
})();
vt.getDefaultProperty = function(t) {
  return this.getDefaultProperties()[t];
};
vt.getDefaultProperties = function() {
  var t = this._private;
  if (t.defaultProperties != null)
    return t.defaultProperties;
  for (var e = Ie({
    // core props
    "selection-box-color": "#ddd",
    "selection-box-opacity": 0.65,
    "selection-box-border-color": "#aaa",
    "selection-box-border-width": 1,
    "active-bg-color": "black",
    "active-bg-opacity": 0.15,
    "active-bg-size": 30,
    "outside-texture-bg-color": "#000",
    "outside-texture-bg-opacity": 0.125,
    // common node/edge props
    events: "yes",
    "text-events": "no",
    "text-valign": "top",
    "text-halign": "center",
    "text-justification": "auto",
    "line-height": 1,
    color: "#000",
    "box-selection": "contain",
    "text-outline-color": "#000",
    "text-outline-width": 0,
    "text-outline-opacity": 1,
    "text-opacity": 1,
    "text-decoration": "none",
    "text-transform": "none",
    "text-wrap": "none",
    "text-overflow-wrap": "whitespace",
    "text-max-width": 9999,
    "text-background-color": "#000",
    "text-background-opacity": 0,
    "text-background-shape": "rectangle",
    "text-background-padding": 0,
    "text-border-opacity": 0,
    "text-border-width": 0,
    "text-border-style": "solid",
    "text-border-color": "#000",
    "font-family": "Helvetica Neue, Helvetica, sans-serif",
    "font-style": "normal",
    "font-weight": "normal",
    "font-size": 16,
    "min-zoomed-font-size": 0,
    "text-rotation": "none",
    "source-text-rotation": "none",
    "target-text-rotation": "none",
    visibility: "visible",
    display: "element",
    opacity: 1,
    "z-compound-depth": "auto",
    "z-index-compare": "auto",
    "z-index": 0,
    label: "",
    "text-margin-x": 0,
    "text-margin-y": 0,
    "source-label": "",
    "source-text-offset": 0,
    "source-text-margin-x": 0,
    "source-text-margin-y": 0,
    "target-label": "",
    "target-text-offset": 0,
    "target-text-margin-x": 0,
    "target-text-margin-y": 0,
    "overlay-opacity": 0,
    "overlay-color": "#000",
    "overlay-fill": "solid",
    "overlay-gradient-stop-colors": "#999",
    "overlay-gradient-stop-positions": "0%",
    "overlay-gradient-direction": "to-bottom",
    "overlay-padding": 10,
    "overlay-shape": "round-rectangle",
    "overlay-corner-radius": "auto",
    "underlay-opacity": 0,
    "underlay-color": "#000",
    "underlay-fill": "solid",
    "underlay-gradient-stop-colors": "#999",
    "underlay-gradient-stop-positions": "0%",
    "underlay-gradient-direction": "to-bottom",
    "underlay-padding": 10,
    "underlay-shape": "round-rectangle",
    "underlay-corner-radius": "auto",
    "text-metrics": "font",
    "transition-property": "none",
    "transition-duration": 0,
    "transition-delay": 0,
    "transition-timing-function": "linear",
    "box-select-labels": "no",
    // node props
    "background-blacken": 0,
    "background-color": "#999",
    "background-fill": "solid",
    "background-opacity": 1,
    "background-image": "none",
    "background-image-crossorigin": "anonymous",
    "background-image-opacity": 1,
    "background-image-containment": "inside",
    "background-image-smoothing": "yes",
    "background-position-x": "50%",
    "background-position-y": "50%",
    "background-offset-x": 0,
    "background-offset-y": 0,
    "background-width-relative-to": "include-padding",
    "background-height-relative-to": "include-padding",
    "background-repeat": "no-repeat",
    "background-fit": "none",
    "background-clip": "node",
    "background-width": "auto",
    "background-height": "auto",
    "border-color": "#000",
    "border-opacity": 1,
    "border-width": 0,
    "border-style": "solid",
    "border-dash-pattern": [4, 2],
    "border-dash-offset": 0,
    "border-cap": "butt",
    "border-join": "miter",
    "border-position": "center",
    "outline-color": "#999",
    "outline-opacity": 1,
    "outline-width": 0,
    "outline-offset": 0,
    "outline-style": "solid",
    height: 30,
    width: 30,
    shape: "ellipse",
    "shape-polygon-points": "-1, -1,   1, -1,   1, 1,   -1, 1",
    "corner-radius": "auto",
    "bounds-expansion": 0,
    // node gradient
    "background-gradient-direction": "to-bottom",
    "background-gradient-stop-colors": "#999",
    "background-gradient-stop-positions": "0%",
    // ghost props
    ghost: "no",
    "ghost-offset-y": 0,
    "ghost-offset-x": 0,
    "ghost-opacity": 0,
    // compound props
    padding: 0,
    "padding-relative-to": "width",
    position: "origin",
    "compound-sizing-wrt-labels": "include",
    "min-width": 0,
    "min-width-bias-left": 0,
    "min-width-bias-right": 0,
    "min-height": 0,
    "min-height-bias-top": 0,
    "min-height-bias-bottom": 0
  }, {
    // node pie bg
    "pie-size": "100%",
    "pie-hole": 0,
    "pie-start-angle": "0deg"
  }, [{
    name: "pie-{{i}}-background-color",
    value: "black"
  }, {
    name: "pie-{{i}}-background-size",
    value: "0%"
  }, {
    name: "pie-{{i}}-background-opacity",
    value: 1
  }].reduce(function(l, u) {
    for (var f = 1; f <= vt.pieBackgroundN; f++) {
      var v = u.name.replace("{{i}}", f), d = u.value;
      l[v] = d;
    }
    return l;
  }, {}), {
    // node stripes bg
    "stripe-size": "100%",
    "stripe-direction": "horizontal"
  }, [{
    name: "stripe-{{i}}-background-color",
    value: "black"
  }, {
    name: "stripe-{{i}}-background-size",
    value: "0%"
  }, {
    name: "stripe-{{i}}-background-opacity",
    value: 1
  }].reduce(function(l, u) {
    for (var f = 1; f <= vt.stripeBackgroundN; f++) {
      var v = u.name.replace("{{i}}", f), d = u.value;
      l[v] = d;
    }
    return l;
  }, {}), {
    // edge props
    "line-style": "solid",
    "line-color": "#999",
    "line-fill": "solid",
    "line-cap": "butt",
    "line-opacity": 1,
    "line-outline-width": 0,
    "line-outline-color": "#000",
    "line-gradient-stop-colors": "#999",
    "line-gradient-stop-positions": "0%",
    "control-point-step-size": 40,
    "control-point-weights": 0.5,
    "segment-weights": 0.5,
    "segment-distances": 20,
    "segment-radii": 15,
    "radius-type": "arc-radius",
    "taxi-turn": "50%",
    "taxi-radius": 15,
    "taxi-turn-min-distance": 10,
    "taxi-direction": "auto",
    "edge-distances": "intersection",
    "curve-style": "haystack",
    "haystack-radius": 0,
    "arrow-scale": 1,
    "loop-direction": "-45deg",
    "loop-sweep": "-90deg",
    "source-distance-from-node": 0,
    "target-distance-from-node": 0,
    "source-endpoint": "outside-to-node",
    "target-endpoint": "outside-to-node",
    "line-dash-pattern": [6, 3],
    "line-dash-offset": 0
  }, [{
    name: "arrow-shape",
    value: "none"
  }, {
    name: "arrow-color",
    value: "#999"
  }, {
    name: "arrow-fill",
    value: "filled"
  }, {
    name: "arrow-width",
    value: 1
  }, {
    name: "arrow-scale",
    value: "inherit"
  }].reduce(function(l, u) {
    return vt.arrowPrefixes.forEach(function(f) {
      var v = f + "-" + u.name, d = u.value;
      l[v] = d;
    }), l;
  }, {})), r = {}, a = 0; a < this.properties.length; a++) {
    var n = this.properties[a];
    if (!n.pointsTo) {
      var i = n.name, o = e[i], s = this.parse(i, o);
      r[i] = s;
    }
  }
  return t.defaultProperties = r, t.defaultProperties;
};
vt.addDefaultStylesheet = function() {
  this.selector(":parent").css({
    shape: "rectangle",
    padding: 10,
    "background-color": "#eee",
    "border-color": "#ccc",
    "border-width": 1
  }).selector("edge").css({
    width: 3
  }).selector(":loop").css({
    "curve-style": "bezier"
  }).selector("edge:compound").css({
    "curve-style": "bezier",
    "source-endpoint": "outside-to-line",
    "target-endpoint": "outside-to-line"
  }).selector(":selected").css({
    "background-color": "#0169D9",
    "line-color": "#0169D9",
    "source-arrow-color": "#0169D9",
    "target-arrow-color": "#0169D9",
    "mid-source-arrow-color": "#0169D9",
    "mid-target-arrow-color": "#0169D9"
  }).selector(":parent:selected").css({
    "background-color": "#CCE1F9",
    "border-color": "#aec8e5"
  }).selector(":active").css({
    "overlay-color": "black",
    "overlay-padding": 10,
    "overlay-opacity": 0.25
  }), this.defaultLength = this.length;
};
var pi = {};
pi.parse = function(t, e, r, a) {
  var n = this;
  if (ot(e))
    return n.parseImplWarn(t, e, r, a);
  var i = a === "mapping" || a === !0 || a === !1 || a == null ? "dontcare" : a, o = r ? "t" : "f", s = "" + e, l = zf(t, s, o, i), u = n.propCache = n.propCache || [], f;
  return (f = u[l]) || (f = u[l] = n.parseImplWarn(t, e, r, a)), (r || a === "mapping") && (f = ar(f), f && (f.value = ar(f.value))), f;
};
pi.parseImplWarn = function(t, e, r, a) {
  var n = this.parseImpl(t, e, r, a);
  return !n && e != null && Ze("The style property `".concat(t, ": ").concat(e, "` is invalid")), n && (n.name === "width" || n.name === "height") && e === "label" && Ze("The style value of `label` is deprecated for `" + n.name + "`"), n;
};
pi.parseImpl = function(t, e, r, a) {
  var n = this;
  t = ws(t);
  var i = n.properties[t], o = e, s = n.types;
  if (!i || e === void 0)
    return null;
  i.alias && (i = i.pointsTo, t = i.name);
  var l = Ne(e);
  l && (e = e.trim());
  var u = i.type;
  if (!u)
    return null;
  if (r && (e === "" || e === null))
    return {
      name: t,
      value: e,
      bypass: !0,
      deleteBypass: !0
    };
  if (ot(e))
    return {
      name: t,
      value: e,
      strValue: "fn",
      mapped: s.fn,
      bypass: r
    };
  var f, v;
  if (!(!l || a || e.length < 7 || e[1] !== "a")) {
    if (e.length >= 7 && e[0] === "d" && (f = new RegExp(s.data.regex).exec(e))) {
      if (r)
        return !1;
      var d = s.data;
      return {
        name: t,
        value: f,
        strValue: "" + e,
        mapped: d,
        field: f[1],
        bypass: r
      };
    } else if (e.length >= 10 && e[0] === "m" && (v = new RegExp(s.mapData.regex).exec(e))) {
      if (r || u.multiple)
        return !1;
      var h = s.mapData;
      if (!(u.color || u.number))
        return !1;
      var c = this.parse(t, v[4]);
      if (!c || c.mapped)
        return !1;
      var p = this.parse(t, v[5]);
      if (!p || p.mapped)
        return !1;
      if (c.pfValue === p.pfValue || c.strValue === p.strValue)
        return Ze("`" + t + ": " + e + "` is not a valid mapper because the output range is zero; converting to `" + t + ": " + c.strValue + "`"), this.parse(t, c.strValue);
      if (u.color) {
        var y = c.value, g = p.value, b = y[0] === g[0] && y[1] === g[1] && y[2] === g[2] && // optional alpha
        (y[3] === g[3] || (y[3] == null || y[3] === 1) && (g[3] == null || g[3] === 1));
        if (b)
          return !1;
      }
      return {
        name: t,
        value: v,
        strValue: "" + e,
        mapped: h,
        field: v[1],
        fieldMin: parseFloat(v[2]),
        // min & max are numeric
        fieldMax: parseFloat(v[3]),
        valueMin: c.value,
        valueMax: p.value,
        bypass: r
      };
    }
  }
  if (u.multiple && a !== "multiple") {
    var m;
    if (l ? m = e.split(/\s+/) : et(e) ? m = e : m = [e], u.evenMultiple && m.length % 2 !== 0)
      return null;
    for (var w = [], x = [], S = [], T = "", M = !1, O = 0; O < m.length; O++) {
      var P = n.parse(t, m[O], r, "multiple");
      M = M || Ne(P.value), w.push(P.value), S.push(P.pfValue != null ? P.pfValue : P.value), x.push(P.units), T += (O > 0 ? " " : "") + P.strValue;
    }
    return u.validate && !u.validate(w, x) ? null : u.singleEnum && M ? w.length === 1 && Ne(w[0]) ? {
      name: t,
      value: w[0],
      strValue: w[0],
      bypass: r
    } : null : {
      name: t,
      value: w,
      pfValue: S,
      strValue: T,
      bypass: r,
      units: x
    };
  }
  var B = function() {
    for (var V = 0; V < u.enums.length; V++) {
      var G = u.enums[V];
      if (G === e)
        return {
          name: t,
          value: e,
          strValue: "" + e,
          bypass: r
        };
    }
    return null;
  };
  if (u.number) {
    var R, I = "px";
    if (u.units && (R = u.units), u.implicitUnits && (I = u.implicitUnits), !u.unitless)
      if (l) {
        var E = "px|em" + (u.allowPercent ? "|\\%" : "");
        R && (E = R);
        var C = e.match("^(" + dt + ")(" + E + ")?$");
        C && (e = C[1], R = C[2] || I);
      } else (!R || u.implicitUnits) && (R = I);
    if (e = parseFloat(e), isNaN(e) && u.enums === void 0)
      return null;
    if (isNaN(e) && u.enums !== void 0)
      return e = o, B();
    if (u.integer && !Vn(e) || u.min !== void 0 && (e < u.min || u.strictMin && e === u.min) || u.max !== void 0 && (e > u.max || u.strictMax && e === u.max))
      return null;
    var A = {
      name: t,
      value: e,
      strValue: "" + e + (R || ""),
      units: R,
      bypass: r
    };
    return u.unitless || R !== "px" && R !== "em" ? A.pfValue = e : A.pfValue = R === "px" || !R ? e : this.getEmSizeInPixels() * e, (R === "ms" || R === "s") && (A.pfValue = R === "ms" ? e : 1e3 * e), (R === "deg" || R === "rad") && (A.pfValue = R === "rad" ? e : Wc(e)), R === "%" && (A.pfValue = e / 100), A;
  } else if (u.propList) {
    var D = [], L = "" + e;
    if (L !== "none") {
      for (var z = L.split(/\s*,\s*|\s+/), F = 0; F < z.length; F++) {
        var k = z[F].trim();
        n.properties[k] ? D.push(k) : Ze("`" + k + "` is not a valid property name");
      }
      if (D.length === 0)
        return null;
    }
    return {
      name: t,
      value: D,
      strValue: D.length === 0 ? "none" : D.join(" "),
      bypass: r
    };
  } else if (u.color) {
    var U = Nf(e);
    return U ? {
      name: t,
      value: U,
      pfValue: U,
      strValue: U[3] == null ? "rgb(" + U[0] + "," + U[1] + "," + U[2] + ")" : "rgba(" + U[0] + "," + U[1] + "," + U[2] + "," + U[3] + ")",
      bypass: r
    } : null;
  } else if (u.regex || u.regexes) {
    if (u.enums) {
      var Y = B();
      if (Y)
        return Y;
    }
    for (var Z = u.regexes ? u.regexes : [u.regex], W = 0; W < Z.length; W++) {
      var X = new RegExp(Z[W]), ee = X.exec(e);
      if (ee)
        return {
          name: t,
          value: u.singleRegexMatchValue ? ee[1] : ee,
          strValue: "" + e,
          bypass: r
        };
    }
    return null;
  } else return u.string ? {
    name: t,
    value: "" + e,
    strValue: "" + e,
    bypass: r
  } : u.enums ? B() : null;
};
var mt = function(e) {
  if (!(this instanceof mt))
    return new mt(e);
  if (!bs(e)) {
    at("A style must have a core reference");
    return;
  }
  this._private = {
    cy: e,
    coreStyle: {}
  }, this.length = 0, this.resetToDefault();
}, Dt = mt.prototype;
Dt.instanceString = function() {
  return "style";
};
Dt.clear = function() {
  for (var t = this._private, e = t.cy, r = e.elements(), a = 0; a < this.length; a++)
    this[a] = void 0;
  return this.length = 0, t.contextStyles = {}, t.propDiffs = {}, this.cleanElements(r, !0), r.forEach(function(n) {
    var i = n[0]._private;
    i.styleDirty = !0, i.appliedInitStyle = !1;
  }), this;
};
Dt.resetToDefault = function() {
  return this.clear(), this.addDefaultStylesheet(), this;
};
Dt.core = function(t) {
  return this._private.coreStyle[t] || this.getDefaultProperty(t);
};
Dt.selector = function(t) {
  var e = t === "core" ? null : new Ar(t), r = this.length++;
  return this[r] = {
    selector: e,
    properties: [],
    mappedProperties: [],
    index: r
  }, this;
};
Dt.css = function() {
  var t = this, e = arguments;
  if (e.length === 1)
    for (var r = e[0], a = 0; a < t.properties.length; a++) {
      var n = t.properties[a], i = r[n.name];
      i === void 0 && (i = r[ri(n.name)]), i !== void 0 && this.cssRule(n.name, i);
    }
  else e.length === 2 && this.cssRule(e[0], e[1]);
  return this;
};
Dt.style = Dt.css;
Dt.cssRule = function(t, e) {
  var r = this.parse(t, e);
  if (r) {
    var a = this.length - 1;
    this[a].properties.push(r), this[a].properties[r.name] = r, r.name.match(/pie-(\d+)-background-size/) && r.value && (this._private.hasPie = !0), r.name.match(/stripe-(\d+)-background-size/) && r.value && (this._private.hasStripe = !0), r.mapped && this[a].mappedProperties.push(r);
    var n = !this[a].selector;
    n && (this._private.coreStyle[r.name] = r);
  }
  return this;
};
Dt.append = function(t) {
  return Lf(t) ? t.appendToStyle(this) : et(t) ? this.appendFromJson(t) : Ne(t) && this.appendFromString(t), this;
};
mt.fromJson = function(t, e) {
  var r = new mt(t);
  return r.fromJson(e), r;
};
mt.fromString = function(t, e) {
  return new mt(t).fromString(e);
};
[bt, an, Is, nr, gi, Bs, vt, pi].forEach(function(t) {
  Ie(Dt, t);
});
mt.types = Dt.types;
mt.properties = Dt.properties;
mt.propertyGroups = Dt.propertyGroups;
mt.propertyGroupNames = Dt.propertyGroupNames;
mt.propertyGroupKeys = Dt.propertyGroupKeys;
var jp = {
  style: function(e) {
    if (e) {
      var r = this.setStyle(e);
      r.update();
    }
    return this._private.style;
  },
  setStyle: function(e) {
    var r = this._private;
    return Lf(e) ? r.style = e.generateStyle(this) : et(e) ? r.style = mt.fromJson(this, e) : Ne(e) ? r.style = mt.fromString(this, e) : r.style = mt(this), r.style;
  },
  // e.g. cy.data() changed => recalc ele mappers
  updateStyle: function() {
    this.mutableElements().updateStyle();
  }
}, ey = "single", Wr = {
  autolock: function(e) {
    if (e !== void 0)
      this._private.autolock = !!e;
    else
      return this._private.autolock;
    return this;
  },
  autoungrabify: function(e) {
    if (e !== void 0)
      this._private.autoungrabify = !!e;
    else
      return this._private.autoungrabify;
    return this;
  },
  autounselectify: function(e) {
    if (e !== void 0)
      this._private.autounselectify = !!e;
    else
      return this._private.autounselectify;
    return this;
  },
  selectionType: function(e) {
    var r = this._private;
    if (r.selectionType == null && (r.selectionType = ey), e !== void 0)
      (e === "additive" || e === "single") && (r.selectionType = e);
    else
      return r.selectionType;
    return this;
  },
  panningEnabled: function(e) {
    if (e !== void 0)
      this._private.panningEnabled = !!e;
    else
      return this._private.panningEnabled;
    return this;
  },
  userPanningEnabled: function(e) {
    if (e !== void 0)
      this._private.userPanningEnabled = !!e;
    else
      return this._private.userPanningEnabled;
    return this;
  },
  zoomingEnabled: function(e) {
    if (e !== void 0)
      this._private.zoomingEnabled = !!e;
    else
      return this._private.zoomingEnabled;
    return this;
  },
  userZoomingEnabled: function(e) {
    if (e !== void 0)
      this._private.userZoomingEnabled = !!e;
    else
      return this._private.userZoomingEnabled;
    return this;
  },
  boxSelectionEnabled: function(e) {
    if (e !== void 0)
      this._private.boxSelectionEnabled = !!e;
    else
      return this._private.boxSelectionEnabled;
    return this;
  },
  pan: function() {
    var e = arguments, r = this._private.pan, a, n, i, o, s;
    switch (e.length) {
      case 0:
        return r;
      case 1:
        if (Ne(e[0]))
          return a = e[0], r[a];
        if (Ye(e[0])) {
          if (!this._private.panningEnabled)
            return this;
          i = e[0], o = i.x, s = i.y, Te(o) && (r.x = o), Te(s) && (r.y = s), this.emit("pan viewport");
        }
        break;
      case 2:
        if (!this._private.panningEnabled)
          return this;
        a = e[0], n = e[1], (a === "x" || a === "y") && Te(n) && (r[a] = n), this.emit("pan viewport");
        break;
    }
    return this.notify("viewport"), this;
  },
  panBy: function(e, r) {
    var a = arguments, n = this._private.pan, i, o, s, l, u;
    if (!this._private.panningEnabled)
      return this;
    switch (a.length) {
      case 1:
        Ye(e) && (s = a[0], l = s.x, u = s.y, Te(l) && (n.x += l), Te(u) && (n.y += u), this.emit("pan viewport"));
        break;
      case 2:
        i = e, o = r, (i === "x" || i === "y") && Te(o) && (n[i] += o), this.emit("pan viewport");
        break;
    }
    return this.notify("viewport"), this;
  },
  gc: function() {
    this.notify("gc");
  },
  fit: function(e, r) {
    var a = this.getFitViewport(e, r);
    if (a) {
      var n = this._private;
      n.zoom = a.zoom, n.pan = a.pan, this.emit("pan zoom viewport"), this.notify("viewport");
    }
    return this;
  },
  getFitViewport: function(e, r) {
    if (Te(e) && r === void 0 && (r = e, e = void 0), !(!this._private.panningEnabled || !this._private.zoomingEnabled)) {
      var a;
      if (Ne(e)) {
        var n = e;
        e = this.$(n);
      } else if (zh(e)) {
        var i = e;
        a = {
          x1: i.x1,
          y1: i.y1,
          x2: i.x2,
          y2: i.y2
        }, a.w = a.x2 - a.x1, a.h = a.y2 - a.y1;
      } else Vt(e) || (e = this.mutableElements());
      if (!(Vt(e) && e.empty())) {
        a = a || e.boundingBox();
        var o = this.width(), s = this.height(), l;
        if (r = Te(r) ? r : 0, !isNaN(o) && !isNaN(s) && o > 0 && s > 0 && !isNaN(a.w) && !isNaN(a.h) && a.w > 0 && a.h > 0) {
          l = Math.min((o - 2 * r) / a.w, (s - 2 * r) / a.h), l = l > this._private.maxZoom ? this._private.maxZoom : l, l = l < this._private.minZoom ? this._private.minZoom : l;
          var u = {
            // now pan to middle
            x: (o - l * (a.x1 + a.x2)) / 2,
            y: (s - l * (a.y1 + a.y2)) / 2
          };
          return {
            zoom: l,
            pan: u
          };
        }
      }
    }
  },
  zoomRange: function(e, r) {
    var a = this._private;
    if (r == null) {
      var n = e;
      e = n.min, r = n.max;
    }
    return Te(e) && Te(r) && e <= r ? (a.minZoom = e, a.maxZoom = r) : Te(e) && r === void 0 && e <= a.maxZoom ? a.minZoom = e : Te(r) && e === void 0 && r >= a.minZoom && (a.maxZoom = r), this;
  },
  minZoom: function(e) {
    return e === void 0 ? this._private.minZoom : this.zoomRange({
      min: e
    });
  },
  maxZoom: function(e) {
    return e === void 0 ? this._private.maxZoom : this.zoomRange({
      max: e
    });
  },
  getZoomedViewport: function(e) {
    var r = this._private, a = r.pan, n = r.zoom, i, o, s = !1;
    if (r.zoomingEnabled || (s = !0), Te(e) ? o = e : Ye(e) && (o = e.level, e.position != null ? i = ii(e.position, n, a) : e.renderedPosition != null && (i = e.renderedPosition), i != null && !r.panningEnabled && (s = !0)), o = o > r.maxZoom ? r.maxZoom : o, o = o < r.minZoom ? r.minZoom : o, s || !Te(o) || o === n || i != null && (!Te(i.x) || !Te(i.y)))
      return null;
    if (i != null) {
      var l = a, u = n, f = o, v = {
        x: -f / u * (i.x - l.x) + i.x,
        y: -f / u * (i.y - l.y) + i.y
      };
      return {
        zoomed: !0,
        panned: !0,
        zoom: f,
        pan: v
      };
    } else
      return {
        zoomed: !0,
        panned: !1,
        zoom: o,
        pan: a
      };
  },
  zoom: function(e) {
    if (e === void 0)
      return this._private.zoom;
    var r = this.getZoomedViewport(e), a = this._private;
    return r == null || !r.zoomed ? this : (a.zoom = r.zoom, r.panned && (a.pan.x = r.pan.x, a.pan.y = r.pan.y), this.emit("zoom" + (r.panned ? " pan" : "") + " viewport"), this.notify("viewport"), this);
  },
  viewport: function(e) {
    var r = this._private, a = !0, n = !0, i = [], o = !1, s = !1;
    if (!e)
      return this;
    if (Te(e.zoom) || (a = !1), Ye(e.pan) || (n = !1), !a && !n)
      return this;
    if (a) {
      var l = e.zoom;
      l < r.minZoom || l > r.maxZoom || !r.zoomingEnabled ? o = !0 : (r.zoom = l, i.push("zoom"));
    }
    if (n && (!o || !e.cancelOnFailedZoom) && r.panningEnabled) {
      var u = e.pan;
      Te(u.x) && (r.pan.x = u.x, s = !1), Te(u.y) && (r.pan.y = u.y, s = !1), s || i.push("pan");
    }
    return i.length > 0 && (i.push("viewport"), this.emit(i.join(" ")), this.notify("viewport")), this;
  },
  center: function(e) {
    var r = this.getCenterPan(e);
    return r && (this._private.pan = r, this.emit("pan viewport"), this.notify("viewport")), this;
  },
  getCenterPan: function(e, r) {
    if (this._private.panningEnabled) {
      if (Ne(e)) {
        var a = e;
        e = this.mutableElements().filter(a);
      } else Vt(e) || (e = this.mutableElements());
      if (e.length !== 0) {
        var n = e.boundingBox(), i = this.width(), o = this.height();
        r = r === void 0 ? this._private.zoom : r;
        var s = {
          // middle
          x: (i - r * (n.x1 + n.x2)) / 2,
          y: (o - r * (n.y1 + n.y2)) / 2
        };
        return s;
      }
    }
  },
  reset: function() {
    return !this._private.panningEnabled || !this._private.zoomingEnabled ? this : (this.viewport({
      pan: {
        x: 0,
        y: 0
      },
      zoom: 1
    }), this);
  },
  invalidateSize: function() {
    this._private.sizeCache = null;
  },
  size: function() {
    var e = this._private, r = e.container, a = this;
    return e.sizeCache = e.sizeCache || (r ? (function() {
      var n = a.window().getComputedStyle(r), i = function(s) {
        return parseFloat(n.getPropertyValue(s));
      };
      return {
        width: r.clientWidth - i("padding-left") - i("padding-right"),
        height: r.clientHeight - i("padding-top") - i("padding-bottom")
      };
    })() : {
      // fallback if no container (not 0 b/c can be used for dividing etc)
      width: 1,
      height: 1
    });
  },
  width: function() {
    return this.size().width;
  },
  height: function() {
    return this.size().height;
  },
  extent: function() {
    var e = this._private.pan, r = this._private.zoom, a = this.renderedExtent(), n = {
      x1: (a.x1 - e.x) / r,
      x2: (a.x2 - e.x) / r,
      y1: (a.y1 - e.y) / r,
      y2: (a.y2 - e.y) / r
    };
    return n.w = n.x2 - n.x1, n.h = n.y2 - n.y1, n;
  },
  renderedExtent: function() {
    var e = this.width(), r = this.height();
    return {
      x1: 0,
      y1: 0,
      x2: e,
      y2: r,
      w: e,
      h: r
    };
  },
  multiClickDebounceTime: function(e) {
    if (e) this._private.multiClickDebounceTime = e;
    else return this._private.multiClickDebounceTime;
    return this;
  }
};
Wr.centre = Wr.center;
Wr.autolockNodes = Wr.autolock;
Wr.autoungrabifyNodes = Wr.autoungrabify;
var Xa = {
  data: _e.data({
    field: "data",
    bindingEvent: "data",
    allowBinding: !0,
    allowSetting: !0,
    settingEvent: "data",
    settingTriggersEvent: !0,
    triggerFnName: "trigger",
    allowGetting: !0,
    updateStyle: !0
  }),
  removeData: _e.removeData({
    field: "data",
    event: "data",
    triggerFnName: "trigger",
    triggerEvent: !0,
    updateStyle: !0
  }),
  scratch: _e.data({
    field: "scratch",
    bindingEvent: "scratch",
    allowBinding: !0,
    allowSetting: !0,
    settingEvent: "scratch",
    settingTriggersEvent: !0,
    triggerFnName: "trigger",
    allowGetting: !0,
    updateStyle: !0
  }),
  removeScratch: _e.removeData({
    field: "scratch",
    event: "scratch",
    triggerFnName: "trigger",
    triggerEvent: !0,
    updateStyle: !0
  })
};
Xa.attr = Xa.data;
Xa.removeAttr = Xa.removeData;
var Ka = function(e) {
  var r = this;
  e = Ie({}, e);
  var a = e.container;
  a && !Gn(a) && Gn(a[0]) && (a = a[0]);
  var n = a ? a._cyreg : null;
  n = n || {}, n && n.cy && (n.cy.destroy(), n = {});
  var i = n.readies = n.readies || [];
  a && (a._cyreg = n), n.cy = r;
  var o = ct !== void 0 && a !== void 0 && !e.headless, s = e;
  s.layout = Ie({
    name: o ? "grid" : "null"
  }, s.layout), s.renderer = Ie({
    name: o ? "canvas" : "null"
  }, s.renderer);
  var l = function(c, p, y) {
    return p !== void 0 ? p : y !== void 0 ? y : c;
  }, u = this._private = {
    container: a,
    // html dom ele container
    ready: !1,
    // whether ready has been triggered
    options: s,
    // cached options
    elements: new Et(this),
    // elements in the graph
    listeners: [],
    // list of listeners
    aniEles: new Et(this),
    // elements being animated
    data: s.data || {},
    // data for the core
    scratch: {},
    // scratch object for core
    layout: null,
    renderer: null,
    destroyed: !1,
    // whether destroy was called
    notificationsEnabled: !0,
    // whether notifications are sent to the renderer
    minZoom: 1e-50,
    maxZoom: 1e50,
    zoomingEnabled: l(!0, s.zoomingEnabled),
    userZoomingEnabled: l(!0, s.userZoomingEnabled),
    panningEnabled: l(!0, s.panningEnabled),
    userPanningEnabled: l(!0, s.userPanningEnabled),
    boxSelectionEnabled: l(!0, s.boxSelectionEnabled),
    autolock: l(!1, s.autolock, s.autolockNodes),
    autoungrabify: l(!1, s.autoungrabify, s.autoungrabifyNodes),
    autounselectify: l(!1, s.autounselectify),
    styleEnabled: s.styleEnabled === void 0 ? o : s.styleEnabled,
    zoom: Te(s.zoom) ? s.zoom : 1,
    pan: {
      x: Ye(s.pan) && Te(s.pan.x) ? s.pan.x : 0,
      y: Ye(s.pan) && Te(s.pan.y) ? s.pan.y : 0
    },
    animation: {
      // object for currently-running animations
      current: [],
      queue: []
    },
    hasCompoundNodes: !1,
    multiClickDebounceTime: l(250, s.multiClickDebounceTime)
  };
  this.createEmitter(), this.selectionType(s.selectionType), this.zoomRange({
    min: s.minZoom,
    max: s.maxZoom
  });
  var f = function(c, p) {
    var y = c.some(Vh);
    if (y)
      return ga.all(c).then(p);
    p(c);
  };
  u.styleEnabled && r.setStyle([]);
  var v = Ie({}, s, s.renderer);
  r.initRenderer(v);
  var d = function(c, p, y) {
    r.notifications(!1);
    var g = r.mutableElements();
    g.length > 0 && g.remove(), c != null && (Ye(c) || et(c)) && r.add(c), r.one("layoutready", function(m) {
      r.notifications(!0), r.emit(m), r.one("load", p), r.emitAndNotify("load");
    }).one("layoutstop", function() {
      r.one("done", y), r.emit("done");
    });
    var b = Ie({}, r._private.options.layout);
    b.eles = r.elements(), r.layout(b).run();
  };
  f([s.style, s.elements], function(h) {
    var c = h[0], p = h[1];
    u.styleEnabled && r.style().append(c), d(p, function() {
      r.startAnimationLoop(), u.ready = !0, ot(s.ready) && r.on("ready", s.ready);
      for (var y = 0; y < i.length; y++) {
        var g = i[y];
        r.on("ready", g);
      }
      n && (n.readies = []), r.emit("ready");
    }, s.done);
  });
}, Zn = Ka.prototype;
Ie(Zn, {
  instanceString: function() {
    return "core";
  },
  isReady: function() {
    return this._private.ready;
  },
  destroyed: function() {
    return this._private.destroyed;
  },
  ready: function(e) {
    return this.isReady() ? this.emitter().emit("ready", [], e) : this.on("ready", e), this;
  },
  destroy: function() {
    var e = this;
    if (!e.destroyed())
      return e.stopAnimationLoop(), e.destroyRenderer(), this.emit("destroy"), e._private.destroyed = !0, e;
  },
  hasElementWithId: function(e) {
    return this._private.elements.hasElementWithId(e);
  },
  getElementById: function(e) {
    return this._private.elements.getElementById(e);
  },
  hasCompoundNodes: function() {
    return this._private.hasCompoundNodes;
  },
  headless: function() {
    return this._private.renderer.isHeadless();
  },
  styleEnabled: function() {
    return this._private.styleEnabled;
  },
  addToPool: function(e) {
    return this._private.elements.merge(e), this;
  },
  removeFromPool: function(e) {
    return this._private.elements.unmerge(e), this;
  },
  container: function() {
    return this._private.container || null;
  },
  window: function() {
    var e = this._private.container;
    if (e == null) return ct;
    var r = this._private.container.ownerDocument;
    return r === void 0 || r == null ? ct : r.defaultView || ct;
  },
  mount: function(e) {
    if (e != null) {
      var r = this, a = r._private, n = a.options;
      return !Gn(e) && Gn(e[0]) && (e = e[0]), r.stopAnimationLoop(), r.destroyRenderer(), a.container = e, a.styleEnabled = !0, r.invalidateSize(), r.initRenderer(Ie({}, n, n.renderer, {
        // allow custom renderer name to be re-used, otherwise use canvas
        name: n.renderer.name === "null" ? "canvas" : n.renderer.name
      })), r.startAnimationLoop(), r.style(n.style), r.emit("mount"), r;
    }
  },
  unmount: function() {
    var e = this;
    return e.stopAnimationLoop(), e.destroyRenderer(), e.initRenderer({
      name: "null"
    }), e.emit("unmount"), e;
  },
  options: function() {
    return ar(this._private.options);
  },
  json: function(e) {
    var r = this, a = r._private, n = r.mutableElements(), i = function(w) {
      return r.getElementById(w.id());
    };
    if (Ye(e)) {
      if (r.startBatch(), e.elements) {
        var o = {}, s = function(w, x) {
          for (var S = [], T = [], M = 0; M < w.length; M++) {
            var O = w[M];
            if (!O.data.id) {
              Ze("cy.json() cannot handle elements without an ID attribute");
              continue;
            }
            var P = "" + O.data.id, B = r.getElementById(P);
            o[P] = !0, B.length !== 0 ? T.push({
              ele: B,
              json: O
            }) : (x && (O.group = x), S.push(O));
          }
          r.add(S);
          for (var R = 0; R < T.length; R++) {
            var I = T[R], E = I.ele, C = I.json;
            E.json(C);
          }
        };
        if (et(e.elements))
          s(e.elements);
        else
          for (var l = ["nodes", "edges"], u = 0; u < l.length; u++) {
            var f = l[u], v = e.elements[f];
            et(v) && s(v, f);
          }
        var d = r.collection();
        n.filter(function(m) {
          return !o[m.id()];
        }).forEach(function(m) {
          m.isParent() ? d.merge(m) : m.remove();
        }), d.forEach(function(m) {
          return m.children().move({
            parent: null
          });
        }), d.forEach(function(m) {
          return i(m).remove();
        });
      }
      e.style && r.style(e.style), e.zoom != null && e.zoom !== a.zoom && r.zoom(e.zoom), e.pan && (e.pan.x !== a.pan.x || e.pan.y !== a.pan.y) && r.pan(e.pan), e.data && r.data(e.data);
      for (var h = ["minZoom", "maxZoom", "zoomingEnabled", "userZoomingEnabled", "panningEnabled", "userPanningEnabled", "boxSelectionEnabled", "autolock", "autoungrabify", "autounselectify", "multiClickDebounceTime"], c = 0; c < h.length; c++) {
        var p = h[c];
        e[p] != null && r[p](e[p]);
      }
      return r.endBatch(), this;
    } else {
      var y = !!e, g = {};
      y ? g.elements = this.elements().map(function(m) {
        return m.json();
      }) : (g.elements = {}, n.forEach(function(m) {
        var w = m.group();
        g.elements[w] || (g.elements[w] = []), g.elements[w].push(m.json());
      })), this._private.styleEnabled && (g.style = r.style().json()), g.data = ar(r.data());
      var b = a.options;
      return g.zoomingEnabled = a.zoomingEnabled, g.userZoomingEnabled = a.userZoomingEnabled, g.zoom = a.zoom, g.minZoom = a.minZoom, g.maxZoom = a.maxZoom, g.panningEnabled = a.panningEnabled, g.userPanningEnabled = a.userPanningEnabled, g.pan = ar(a.pan), g.boxSelectionEnabled = a.boxSelectionEnabled, g.renderer = ar(b.renderer), g.hideEdgesOnViewport = b.hideEdgesOnViewport, g.textureOnViewport = b.textureOnViewport, g.wheelSensitivity = b.wheelSensitivity, g.motionBlur = b.motionBlur, g.multiClickDebounceTime = b.multiClickDebounceTime, g;
    }
  }
});
Zn.$id = Zn.getElementById;
[Up, $p, Iv, ss, Rn, Zp, ls, Nn, jp, Wr, Xa].forEach(function(t) {
  Ie(Zn, t);
});
var ty = {
  fit: !0,
  // whether to fit the viewport to the graph
  directed: !1,
  // whether the tree is directed downwards (or edges can point in any direction if false)
  direction: "downward",
  // determines the direction in which the tree structure is drawn.  The possible values are 'downward', 'upward', 'rightward', or 'leftward'.
  padding: 30,
  // padding on fit
  circle: !1,
  // put depths in concentric circles if true, put depths top down if false
  grid: !1,
  // whether to create an even grid into which the DAG is placed (circle:false only)
  spacingFactor: 1.75,
  // positive spacing factor, larger => more space between nodes (N.B. n/a if causes overlap)
  boundingBox: void 0,
  // constrain layout bounds; { x1, y1, x2, y2 } or { x1, y1, w, h }
  avoidOverlap: !0,
  // prevents node overlap, may overflow boundingBox if not enough space
  nodeDimensionsIncludeLabels: !1,
  // Excludes the label when calculating node bounding boxes for the layout algorithm
  roots: void 0,
  // the roots of the trees
  depthSort: void 0,
  // a sorting function to order nodes at equal depth. e.g. function(a, b){ return a.data('weight') - b.data('weight') }
  animate: !1,
  // whether to transition the node positions
  animationDuration: 500,
  // duration of animation in ms if enabled
  animationEasing: void 0,
  // easing of animation if enabled,
  animateFilter: function(e, r) {
    return !0;
  },
  // a function that determines whether the node should be animated.  All nodes animated by default on animate enabled.  Non-animated nodes are positioned immediately when the layout starts
  ready: void 0,
  // callback on layoutready
  stop: void 0,
  // callback on layoutstop
  transform: function(e, r) {
    return r;
  }
  // transform a given node position. Useful for changing flow direction in discrete layouts
}, ry = {
  maximal: !1,
  // whether to shift nodes down their natural BFS depths in order to avoid upwards edges (DAGS only); setting acyclic to true sets maximal to true also
  acyclic: !1
  // whether the tree is acyclic and thus a node could be shifted (due to the maximal option) multiple times without causing an infinite loop; setting to true sets maximal to true also; if you are uncertain whether a tree is acyclic, set to false to avoid potential infinite loops
}, jr = function(e) {
  return e.scratch("breadthfirst");
}, Xu = function(e, r) {
  return e.scratch("breadthfirst", r);
};
function Bv(t) {
  this.options = Ie({}, ty, ry, t);
}
Bv.prototype.run = function() {
  var t = this.options, e = t.cy, r = t.eles, a = r.nodes().filter(function(ve) {
    return ve.isChildless();
  }), n = r, i = t.directed, o = t.acyclic || t.maximal || t.maximalAdjustments > 0, s = !!t.boundingBox, l = St(s ? t.boundingBox : structuredClone(e.extent())), u;
  if (Vt(t.roots))
    u = t.roots;
  else if (et(t.roots)) {
    for (var f = [], v = 0; v < t.roots.length; v++) {
      var d = t.roots[v], h = e.getElementById(d);
      f.push(h);
    }
    u = e.collection(f);
  } else if (Ne(t.roots))
    u = e.$(t.roots);
  else if (i)
    u = a.roots();
  else {
    var c = r.components();
    u = e.collection();
    for (var p = function() {
      var ue = c[y], ye = ue.maxDegree(!1), we = ue.filter(function(be) {
        return be.degree(!1) === ye;
      });
      u = u.add(we);
    }, y = 0; y < c.length; y++)
      p();
  }
  var g = [], b = {}, m = function(ue, ye) {
    g[ye] == null && (g[ye] = []);
    var we = g[ye].length;
    g[ye].push(ue), Xu(ue, {
      index: we,
      depth: ye
    });
  }, w = function(ue, ye) {
    var we = jr(ue), be = we.depth, Ce = we.index;
    g[be][Ce] = null, ue.isChildless() && m(ue, ye);
  };
  n.bfs({
    roots: u,
    directed: t.directed,
    visit: function(ue, ye, we, be, Ce) {
      var Le = ue[0], Be = Le.id();
      Le.isChildless() && m(Le, Ce), b[Be] = !0;
    }
  });
  for (var x = [], S = 0; S < a.length; S++) {
    var T = a[S];
    b[T.id()] || x.push(T);
  }
  var M = function(ue) {
    for (var ye = g[ue], we = 0; we < ye.length; we++) {
      var be = ye[we];
      if (be == null) {
        ye.splice(we, 1), we--;
        continue;
      }
      Xu(be, {
        depth: ue,
        index: we
      });
    }
  }, O = function(ue, ye) {
    for (var we = jr(ue), be = ue.incomers().filter(function(Re) {
      return Re.isNode() && r.has(Re);
    }), Ce = -1, Le = ue.id(), Be = 0; Be < be.length; Be++) {
      var Ve = be[Be], ze = jr(Ve);
      Ce = Math.max(Ce, ze.depth);
    }
    if (we.depth <= Ce) {
      if (!t.acyclic && ye[Le])
        return null;
      var Fe = Ce + 1;
      return w(ue, Fe), ye[Le] = Fe, !0;
    }
    return !1;
  };
  if (i && o) {
    var P = [], B = {}, R = function(ue) {
      return P.push(ue);
    }, I = function() {
      return P.shift();
    };
    for (a.forEach(function(ve) {
      return P.push(ve);
    }); P.length > 0; ) {
      var E = I(), C = O(E, B);
      if (C)
        E.outgoers().filter(function(ve) {
          return ve.isNode() && r.has(ve);
        }).forEach(R);
      else if (C === null) {
        Ze("Detected double maximal shift for node `" + E.id() + "`.  Bailing maximal adjustment due to cycle.  Use `options.maximal: true` only on DAGs.");
        break;
      }
    }
  }
  var A = 0;
  if (t.avoidOverlap)
    for (var D = 0; D < a.length; D++) {
      var L = a[D], z = L.layoutDimensions(t), F = z.w, k = z.h;
      A = Math.max(A, F, k);
    }
  var U = {}, Y = function(ue) {
    if (U[ue.id()])
      return U[ue.id()];
    for (var ye = jr(ue).depth, we = ue.neighborhood(), be = 0, Ce = 0, Le = 0; Le < we.length; Le++) {
      var Be = we[Le];
      if (!(Be.isEdge() || Be.isParent() || !a.has(Be))) {
        var Ve = jr(Be);
        if (Ve != null) {
          var ze = Ve.index, Fe = Ve.depth;
          if (!(ze == null || Fe == null)) {
            var Re = g[Fe].length;
            Fe < ye && (be += ze / Re, Ce++);
          }
        }
      }
    }
    return Ce = Math.max(1, Ce), be = be / Ce, Ce === 0 && (be = 0), U[ue.id()] = be, be;
  }, Z = function(ue, ye) {
    var we = Y(ue), be = Y(ye), Ce = we - be;
    return Ce === 0 ? Rf(ue.id(), ye.id()) : Ce;
  };
  t.depthSort !== void 0 && (Z = t.depthSort);
  for (var W = g.length, X = 0; X < W; X++)
    g[X].sort(Z), M(X);
  for (var ee = [], re = 0; re < x.length; re++)
    ee.push(x[re]);
  var V = function() {
    for (var ue = 0; ue < W; ue++)
      M(ue);
  };
  ee.length && (g.unshift(ee), W = g.length, V());
  for (var G = 0, H = 0; H < W; H++)
    G = Math.max(g[H].length, G);
  var K = {
    x: l.x1 + l.w / 2,
    y: l.y1 + l.h / 2
  }, te = a.reduce(function(ve, ue) {
    return (function(ye) {
      return {
        w: ve.w === -1 ? ye.w : (ve.w + ye.w) / 2,
        h: ve.h === -1 ? ye.h : (ve.h + ye.h) / 2
      };
    })(ue.boundingBox({
      includeLabels: t.nodeDimensionsIncludeLabels
    }));
  }, {
    w: -1,
    h: -1
  }), ae = Math.max(
    // only one depth
    W === 1 ? 0 : (
      // inside a bounding box, no need for top & bottom padding
      s ? (l.h - t.padding * 2 - te.h) / (W - 1) : (l.h - t.padding * 2 - te.h) / (W + 1)
    ),
    A
  ), me = g.reduce(function(ve, ue) {
    return Math.max(ve, ue.length);
  }, 0), Ae = function(ue) {
    var ye = jr(ue), we = ye.depth, be = ye.index;
    if (t.circle) {
      var Ce = Math.min(l.w / 2 / W, l.h / 2 / W);
      Ce = Math.max(Ce, A);
      var Le = Ce * we + Ce - (W > 0 && g[0].length <= 3 ? Ce / 2 : 0), Be = 2 * Math.PI / g[we].length * be;
      return we === 0 && g[0].length === 1 && (Le = 1), {
        x: K.x + Le * Math.cos(Be),
        y: K.y + Le * Math.sin(Be)
      };
    } else {
      var Ve = g[we].length, ze = Math.max(
        // only one depth
        Ve === 1 ? 0 : (
          // inside a bounding box, no need for left & right padding
          s ? (l.w - t.padding * 2 - te.w) / ((t.grid ? me : Ve) - 1) : (l.w - t.padding * 2 - te.w) / ((t.grid ? me : Ve) + 1)
        ),
        A
      ), Fe = {
        x: K.x + (be + 1 - (Ve + 1) / 2) * ze,
        y: K.y + (we + 1 - (W + 1) / 2) * ae
      };
      return Fe;
    }
  }, pe = {
    downward: 0,
    leftward: 90,
    upward: 180,
    rightward: -90
  };
  Object.keys(pe).indexOf(t.direction) === -1 && at("Invalid direction '".concat(t.direction, "' specified for breadthfirst layout. Valid values are: ").concat(Object.keys(pe).join(", ")));
  var le = function(ue) {
    return dc(Ae(ue), l, pe[t.direction]);
  };
  return r.nodes().layoutPositions(this, t, le), this;
};
var ay = {
  fit: !0,
  // whether to fit the viewport to the graph
  padding: 30,
  // the padding on fit
  boundingBox: void 0,
  // constrain layout bounds; { x1, y1, x2, y2 } or { x1, y1, w, h }
  avoidOverlap: !0,
  // prevents node overlap, may overflow boundingBox and radius if not enough space
  nodeDimensionsIncludeLabels: !1,
  // Excludes the label when calculating node bounding boxes for the layout algorithm
  spacingFactor: void 0,
  // Applies a multiplicative factor (>0) to expand or compress the overall area that the nodes take up
  radius: void 0,
  // the radius of the circle
  startAngle: 3 / 2 * Math.PI,
  // where nodes start in radians
  sweep: void 0,
  // how many radians should be between the first and last node (defaults to full circle)
  clockwise: !0,
  // whether the layout should go clockwise (true) or counterclockwise/anticlockwise (false)
  sort: void 0,
  // a sorting function to order the nodes; e.g. function(a, b){ return a.data('weight') - b.data('weight') }
  animate: !1,
  // whether to transition the node positions
  animationDuration: 500,
  // duration of animation in ms if enabled
  animationEasing: void 0,
  // easing of animation if enabled
  animateFilter: function(e, r) {
    return !0;
  },
  // a function that determines whether the node should be animated.  All nodes animated by default on animate enabled.  Non-animated nodes are positioned immediately when the layout starts
  ready: void 0,
  // callback on layoutready
  stop: void 0,
  // callback on layoutstop
  transform: function(e, r) {
    return r;
  }
  // transform a given node position. Useful for changing flow direction in discrete layouts 
};
function Fv(t) {
  this.options = Ie({}, ay, t);
}
Fv.prototype.run = function() {
  var t = this.options, e = t, r = t.cy, a = e.eles, n = e.counterclockwise !== void 0 ? !e.counterclockwise : e.clockwise, i = a.nodes().not(":parent");
  e.sort && (i = i.sort(e.sort));
  for (var o = St(e.boundingBox ? e.boundingBox : {
    x1: 0,
    y1: 0,
    w: r.width(),
    h: r.height()
  }), s = {
    x: o.x1 + o.w / 2,
    y: o.y1 + o.h / 2
  }, l = e.sweep === void 0 ? 2 * Math.PI - 2 * Math.PI / i.length : e.sweep, u = l / Math.max(1, i.length - 1), f, v = 0, d = 0; d < i.length; d++) {
    var h = i[d], c = h.layoutDimensions(e), p = c.w, y = c.h;
    v = Math.max(v, p, y);
  }
  if (Te(e.radius) ? f = e.radius : i.length <= 1 ? f = 0 : f = Math.min(o.h, o.w) / 2 - v, i.length > 1 && e.avoidOverlap) {
    v *= 1.75;
    var g = Math.cos(u) - Math.cos(0), b = Math.sin(u) - Math.sin(0), m = Math.sqrt(v * v / (g * g + b * b));
    f = Math.max(m, f);
  }
  var w = function(S, T) {
    var M = e.startAngle + T * u * (n ? 1 : -1), O = f * Math.cos(M), P = f * Math.sin(M), B = {
      x: s.x + O,
      y: s.y + P
    };
    return B;
  };
  return a.nodes().layoutPositions(this, e, w), this;
};
var ny = {
  fit: !0,
  // whether to fit the viewport to the graph
  padding: 30,
  // the padding on fit
  startAngle: 3 / 2 * Math.PI,
  // where nodes start in radians
  sweep: void 0,
  // how many radians should be between the first and last node (defaults to full circle)
  clockwise: !0,
  // whether the layout should go clockwise (true) or counterclockwise/anticlockwise (false)
  equidistant: !1,
  // whether levels have an equal radial distance betwen them, may cause bounding box overflow
  minNodeSpacing: 10,
  // min spacing between outside of nodes (used for radius adjustment)
  boundingBox: void 0,
  // constrain layout bounds; { x1, y1, x2, y2 } or { x1, y1, w, h }
  avoidOverlap: !0,
  // prevents node overlap, may overflow boundingBox if not enough space
  nodeDimensionsIncludeLabels: !1,
  // Excludes the label when calculating node bounding boxes for the layout algorithm
  height: void 0,
  // height of layout area (overrides container height)
  width: void 0,
  // width of layout area (overrides container width)
  spacingFactor: void 0,
  // Applies a multiplicative factor (>0) to expand or compress the overall area that the nodes take up
  concentric: function(e) {
    return e.degree();
  },
  levelWidth: function(e) {
    return e.maxDegree() / 4;
  },
  animate: !1,
  // whether to transition the node positions
  animationDuration: 500,
  // duration of animation in ms if enabled
  animationEasing: void 0,
  // easing of animation if enabled
  animateFilter: function(e, r) {
    return !0;
  },
  // a function that determines whether the node should be animated.  All nodes animated by default on animate enabled.  Non-animated nodes are positioned immediately when the layout starts
  ready: void 0,
  // callback on layoutready
  stop: void 0,
  // callback on layoutstop
  transform: function(e, r) {
    return r;
  }
  // transform a given node position. Useful for changing flow direction in discrete layouts
};
function kv(t) {
  this.options = Ie({}, ny, t);
}
kv.prototype.run = function() {
  for (var t = this.options, e = t, r = e.counterclockwise !== void 0 ? !e.counterclockwise : e.clockwise, a = t.cy, n = e.eles, i = n.nodes().not(":parent"), o = St(e.boundingBox ? e.boundingBox : {
    x1: 0,
    y1: 0,
    w: a.width(),
    h: a.height()
  }), s = {
    x: o.x1 + o.w / 2,
    y: o.y1 + o.h / 2
  }, l = [], u = 0, f = 0; f < i.length; f++) {
    var v = i[f], d = void 0;
    d = e.concentric(v), l.push({
      value: d,
      node: v
    }), v._private.scratch.concentric = d;
  }
  i.updateStyle();
  for (var h = 0; h < i.length; h++) {
    var c = i[h], p = c.layoutDimensions(e);
    u = Math.max(u, p.w, p.h);
  }
  l.sort(function(ae, me) {
    return me.value - ae.value;
  });
  for (var y = e.levelWidth(i), g = [[]], b = g[0], m = 0; m < l.length; m++) {
    var w = l[m];
    if (b.length > 0) {
      var x = Math.abs(b[0].value - w.value);
      x >= y && (b = [], g.push(b));
    }
    b.push(w);
  }
  var S = u + e.minNodeSpacing;
  if (!e.avoidOverlap) {
    var T = g.length > 0 && g[0].length > 1, M = Math.max(0, Math.min(o.w, o.h) / 2 - S), O = M / (g.length + (T ? 1 : 0));
    S = Math.min(S, O);
  }
  for (var P = 0, B = 0; B < g.length; B++) {
    var R = g[B], I = e.sweep === void 0 ? 2 * Math.PI - 2 * Math.PI / R.length : e.sweep, E = R.dTheta = I / Math.max(1, R.length - 1);
    if (R.length > 1 && e.avoidOverlap) {
      var C = Math.cos(E) - Math.cos(0), A = Math.sin(E) - Math.sin(0), D = Math.sqrt(S * S / (C * C + A * A));
      P = Math.max(D, P);
    }
    R.r = P, P += S;
  }
  if (e.equidistant) {
    for (var L = 0, z = 0, F = 0; F < g.length; F++) {
      var k = g[F], U = k.r - z;
      L = Math.max(L, U);
    }
    z = 0;
    for (var Y = 0; Y < g.length; Y++) {
      var Z = g[Y];
      Y === 0 && (z = Z.r), Z.r = z, z += L;
    }
  }
  for (var W = {}, X = 0; X < g.length; X++)
    for (var ee = g[X], re = ee.dTheta, V = ee.r, G = 0; G < ee.length; G++) {
      var H = ee[G], K = e.startAngle + (r ? 1 : -1) * re * G, te = {
        x: s.x + V * Math.cos(K),
        y: s.y + V * Math.sin(K)
      };
      W[H.node.id()] = te;
    }
  return n.nodes().layoutPositions(this, e, function(ae) {
    var me = ae.id();
    return W[me];
  }), this;
};
var qo, iy = {
  // Called on `layoutready`
  ready: function() {
  },
  // Called on `layoutstop`
  stop: function() {
  },
  // Whether to animate while running the layout
  // true : Animate continuously as the layout is running
  // false : Just show the end result
  // 'end' : Animate with the end result, from the initial positions to the end positions
  animate: !0,
  // Easing of the animation for animate:'end'
  animationEasing: void 0,
  // The duration of the animation for animate:'end'
  animationDuration: void 0,
  // A function that determines whether the node should be animated
  // All nodes animated by default on animate enabled
  // Non-animated nodes are positioned immediately when the layout starts
  animateFilter: function(e, r) {
    return !0;
  },
  // The layout animates only after this many milliseconds for animate:true
  // (prevents flashing on fast runs)
  animationThreshold: 250,
  // Number of iterations between consecutive screen positions update
  refresh: 20,
  // Whether to fit the network view after when done
  fit: !0,
  // Padding on fit
  padding: 30,
  // Constrain layout bounds; { x1, y1, x2, y2 } or { x1, y1, w, h }
  boundingBox: void 0,
  // Excludes the label when calculating node bounding boxes for the layout algorithm
  nodeDimensionsIncludeLabels: !1,
  // Randomize the initial positions of the nodes (true) or use existing positions (false)
  randomize: !1,
  // Extra spacing between components in non-compound graphs
  componentSpacing: 40,
  // Node repulsion (non overlapping) multiplier
  nodeRepulsion: function(e) {
    return 2048;
  },
  // Node repulsion (overlapping) multiplier
  nodeOverlap: 4,
  // Ideal edge (non nested) length
  idealEdgeLength: function(e) {
    return 32;
  },
  // Divisor to compute edge forces
  edgeElasticity: function(e) {
    return 32;
  },
  // Nesting factor (multiplier) to compute ideal edge length for nested edges
  nestingFactor: 1.2,
  // Gravity force (constant)
  gravity: 1,
  // Maximum number of iterations to perform
  numIter: 1e3,
  // Initial temperature (maximum node displacement)
  initialTemp: 1e3,
  // Cooling factor (how the temperature is reduced between consecutive iterations
  coolingFactor: 0.99,
  // Lower temperature threshold (below this point the layout will end)
  minTemp: 1
};
function yi(t) {
  this.options = Ie({}, iy, t), this.options.layout = this;
  var e = this.options.eles.nodes(), r = this.options.eles.edges(), a = r.filter(function(n) {
    var i = n.source().data("id"), o = n.target().data("id"), s = e.hasElementWithId(i), l = e.hasElementWithId(o);
    return !s || !l;
  });
  this.options.eles = this.options.eles.not(a);
}
yi.prototype.run = function() {
  var t = this.options, e = t.cy, r = this;
  r.stopped = !1, (t.animate === !0 || t.animate === !1) && r.emit({
    type: "layoutstart",
    layout: r
  }), t.debug === !0 ? qo = !0 : qo = !1;
  var a = oy(e, r, t);
  qo && ly(a), t.randomize && uy(a);
  var n = ur(), i = function() {
    fy(a, e, t), t.fit === !0 && e.fit(t.padding);
  }, o = function(d) {
    return !(r.stopped || d >= t.numIter || (vy(a, t), a.temperature = a.temperature * t.coolingFactor, a.temperature < t.minTemp));
  }, s = function() {
    if (t.animate === !0 || t.animate === !1)
      i(), r.one("layoutstop", t.stop), r.emit({
        type: "layoutstop",
        layout: r
      });
    else {
      var d = t.eles.nodes(), h = Vv(a, t, d);
      d.layoutPositions(r, t, h);
    }
  }, l = 0, u = !0;
  if (t.animate === !0) {
    var f = function() {
      for (var d = 0; u && d < t.refresh; )
        u = o(l), l++, d++;
      if (!u)
        $u(a, t), s();
      else {
        var h = ur();
        h - n >= t.animationThreshold && i(), Un(f);
      }
    };
    f();
  } else {
    for (; u; )
      u = o(l), l++;
    $u(a, t), s();
  }
  return this;
};
yi.prototype.stop = function() {
  return this.stopped = !0, this.thread && this.thread.stop(), this.emit("layoutstop"), this;
};
yi.prototype.destroy = function() {
  return this.thread && this.thread.stop(), this;
};
var oy = function(e, r, a) {
  for (var n = a.eles.edges(), i = a.eles.nodes(), o = St(a.boundingBox ? a.boundingBox : {
    x1: 0,
    y1: 0,
    w: e.width(),
    h: e.height()
  }), s = {
    isCompound: e.hasCompoundNodes(),
    layoutNodes: [],
    idToIndex: {},
    nodeSize: i.size(),
    graphSet: [],
    indexToGraph: [],
    layoutEdges: [],
    edgeSize: n.size(),
    temperature: a.initialTemp,
    clientWidth: o.w,
    clientHeight: o.h,
    boundingBox: o
  }, l = a.eles.components(), u = {}, f = 0; f < l.length; f++)
    for (var v = l[f], d = 0; d < v.length; d++) {
      var h = v[d];
      u[h.id()] = f;
    }
  for (var f = 0; f < s.nodeSize; f++) {
    var c = i[f], p = c.layoutDimensions(a), y = {};
    y.isLocked = c.locked(), y.id = c.data("id"), y.parentId = c.data("parent"), y.cmptId = u[c.id()], y.children = [], y.positionX = c.position("x"), y.positionY = c.position("y"), y.offsetX = 0, y.offsetY = 0, y.height = p.w, y.width = p.h, y.maxX = y.positionX + y.width / 2, y.minX = y.positionX - y.width / 2, y.maxY = y.positionY + y.height / 2, y.minY = y.positionY - y.height / 2, y.padLeft = parseFloat(c.style("padding")), y.padRight = parseFloat(c.style("padding")), y.padTop = parseFloat(c.style("padding")), y.padBottom = parseFloat(c.style("padding")), y.nodeRepulsion = ot(a.nodeRepulsion) ? a.nodeRepulsion(c) : a.nodeRepulsion, s.layoutNodes.push(y), s.idToIndex[y.id] = f;
  }
  for (var g = [], b = 0, m = -1, w = [], f = 0; f < s.nodeSize; f++) {
    var c = s.layoutNodes[f], x = c.parentId;
    x != null ? s.layoutNodes[s.idToIndex[x]].children.push(c.id) : (g[++m] = c.id, w.push(c.id));
  }
  for (s.graphSet.push(w); b <= m; ) {
    var S = g[b++], T = s.idToIndex[S], h = s.layoutNodes[T], M = h.children;
    if (M.length > 0) {
      s.graphSet.push(M);
      for (var f = 0; f < M.length; f++)
        g[++m] = M[f];
    }
  }
  for (var f = 0; f < s.graphSet.length; f++)
    for (var O = s.graphSet[f], d = 0; d < O.length; d++) {
      var P = s.idToIndex[O[d]];
      s.indexToGraph[P] = f;
    }
  for (var f = 0; f < s.edgeSize; f++) {
    var B = n[f], R = {};
    R.id = B.data("id"), R.sourceId = B.data("source"), R.targetId = B.data("target");
    var I = ot(a.idealEdgeLength) ? a.idealEdgeLength(B) : a.idealEdgeLength, E = ot(a.edgeElasticity) ? a.edgeElasticity(B) : a.edgeElasticity, C = s.idToIndex[R.sourceId], A = s.idToIndex[R.targetId], D = s.indexToGraph[C], L = s.indexToGraph[A];
    if (D != L) {
      for (var z = sy(R.sourceId, R.targetId, s), F = s.graphSet[z], k = 0, y = s.layoutNodes[C]; F.indexOf(y.id) === -1; )
        y = s.layoutNodes[s.idToIndex[y.parentId]], k++;
      for (y = s.layoutNodes[A]; F.indexOf(y.id) === -1; )
        y = s.layoutNodes[s.idToIndex[y.parentId]], k++;
      I *= k * a.nestingFactor;
    }
    R.idealLength = I, R.elasticity = E, s.layoutEdges.push(R);
  }
  return s;
}, sy = function(e, r, a) {
  var n = zv(e, r, 0, a);
  return 2 > n.count ? 0 : n.graph;
}, zv = function(e, r, a, n) {
  var i = n.graphSet[a];
  if (-1 < i.indexOf(e) && -1 < i.indexOf(r))
    return {
      count: 2,
      graph: a
    };
  for (var o = 0, s = 0; s < i.length; s++) {
    var l = i[s], u = n.idToIndex[l], f = n.layoutNodes[u].children;
    if (f.length !== 0) {
      var v = n.indexToGraph[n.idToIndex[f[0]]], d = zv(e, r, v, n);
      if (d.count !== 0)
        if (d.count === 1) {
          if (o++, o === 2)
            break;
        } else
          return d;
    }
  }
  return {
    count: o,
    graph: a
  };
}, ly, uy = function(e, r) {
  for (var a = e.clientWidth, n = e.clientHeight, i = 0; i < e.nodeSize; i++) {
    var o = e.layoutNodes[i];
    o.children.length === 0 && !o.isLocked && (o.positionX = Math.random() * a, o.positionY = Math.random() * n);
  }
}, Vv = function(e, r, a) {
  var n = e.boundingBox, i = {
    x1: 1 / 0,
    x2: -1 / 0,
    y1: 1 / 0,
    y2: -1 / 0
  };
  return r.boundingBox && (a.forEach(function(o) {
    var s = e.layoutNodes[e.idToIndex[o.data("id")]];
    i.x1 = Math.min(i.x1, s.positionX), i.x2 = Math.max(i.x2, s.positionX), i.y1 = Math.min(i.y1, s.positionY), i.y2 = Math.max(i.y2, s.positionY);
  }), i.w = i.x2 - i.x1, i.h = i.y2 - i.y1), function(o, s) {
    var l = e.layoutNodes[e.idToIndex[o.data("id")]];
    if (r.boundingBox) {
      var u = i.w === 0 ? 0.5 : (l.positionX - i.x1) / i.w, f = i.h === 0 ? 0.5 : (l.positionY - i.y1) / i.h;
      return {
        x: n.x1 + u * n.w,
        y: n.y1 + f * n.h
      };
    } else
      return {
        x: l.positionX,
        y: l.positionY
      };
  };
}, fy = function(e, r, a) {
  var n = a.layout, i = a.eles.nodes(), o = Vv(e, a, i);
  i.positions(o), e.ready !== !0 && (e.ready = !0, n.one("layoutready", a.ready), n.emit({
    type: "layoutready",
    layout: this
  }));
}, vy = function(e, r, a) {
  hy(e, r), gy(e), py(e, r), yy(e), my(e);
}, hy = function(e, r) {
  for (var a = 0; a < e.graphSet.length; a++)
    for (var n = e.graphSet[a], i = n.length, o = 0; o < i; o++)
      for (var s = e.layoutNodes[e.idToIndex[n[o]]], l = o + 1; l < i; l++) {
        var u = e.layoutNodes[e.idToIndex[n[l]]];
        cy(s, u, e, r);
      }
}, Ku = function(e) {
  return -e + 2 * e * Math.random();
}, cy = function(e, r, a, n) {
  var i = e.cmptId, o = r.cmptId;
  if (!(i !== o && !a.isCompound)) {
    var s = r.positionX - e.positionX, l = r.positionY - e.positionY, u = 1;
    s === 0 && l === 0 && (s = Ku(u), l = Ku(u));
    var f = dy(e, r, s, l);
    if (f > 0)
      var v = n.nodeOverlap * f, d = Math.sqrt(s * s + l * l), h = v * s / d, c = v * l / d;
    else
      var p = Qn(e, s, l), y = Qn(r, -1 * s, -1 * l), g = y.x - p.x, b = y.y - p.y, m = g * g + b * b, d = Math.sqrt(m), v = (e.nodeRepulsion + r.nodeRepulsion) / m, h = v * g / d, c = v * b / d;
    e.isLocked || (e.offsetX -= h, e.offsetY -= c), r.isLocked || (r.offsetX += h, r.offsetY += c);
  }
}, dy = function(e, r, a, n) {
  if (a > 0)
    var i = e.maxX - r.minX;
  else
    var i = r.maxX - e.minX;
  if (n > 0)
    var o = e.maxY - r.minY;
  else
    var o = r.maxY - e.minY;
  return i >= 0 && o >= 0 ? Math.sqrt(i * i + o * o) : 0;
}, Qn = function(e, r, a) {
  var n = e.positionX, i = e.positionY, o = e.height || 1, s = e.width || 1, l = a / r, u = o / s, f = {};
  return r === 0 && 0 < a || r === 0 && 0 > a ? (f.x = n, f.y = i + o / 2, f) : 0 < r && -1 * u <= l && l <= u ? (f.x = n + s / 2, f.y = i + s * a / 2 / r, f) : 0 > r && -1 * u <= l && l <= u ? (f.x = n - s / 2, f.y = i - s * a / 2 / r, f) : 0 < a && (l <= -1 * u || l >= u) ? (f.x = n + o * r / 2 / a, f.y = i + o / 2, f) : (0 > a && (l <= -1 * u || l >= u) && (f.x = n - o * r / 2 / a, f.y = i - o / 2), f);
}, gy = function(e, r) {
  for (var a = 0; a < e.edgeSize; a++) {
    var n = e.layoutEdges[a], i = e.idToIndex[n.sourceId], o = e.layoutNodes[i], s = e.idToIndex[n.targetId], l = e.layoutNodes[s], u = l.positionX - o.positionX, f = l.positionY - o.positionY;
    if (!(u === 0 && f === 0)) {
      var v = Qn(o, u, f), d = Qn(l, -1 * u, -1 * f), h = d.x - v.x, c = d.y - v.y, p = Math.sqrt(h * h + c * c), y = Math.pow(n.idealLength - p, 2) / n.elasticity;
      if (p !== 0)
        var g = y * h / p, b = y * c / p;
      else
        var g = 0, b = 0;
      o.isLocked || (o.offsetX += g, o.offsetY += b), l.isLocked || (l.offsetX -= g, l.offsetY -= b);
    }
  }
}, py = function(e, r) {
  if (r.gravity !== 0)
    for (var a = 1, n = 0; n < e.graphSet.length; n++) {
      var i = e.graphSet[n], o = i.length;
      if (n === 0)
        var s = e.clientHeight / 2, l = e.clientWidth / 2;
      else
        var u = e.layoutNodes[e.idToIndex[i[0]]], f = e.layoutNodes[e.idToIndex[u.parentId]], s = f.positionX, l = f.positionY;
      for (var v = 0; v < o; v++) {
        var d = e.layoutNodes[e.idToIndex[i[v]]];
        if (!d.isLocked) {
          var h = s - d.positionX, c = l - d.positionY, p = Math.sqrt(h * h + c * c);
          if (p > a) {
            var y = r.gravity * h / p, g = r.gravity * c / p;
            d.offsetX += y, d.offsetY += g;
          }
        }
      }
    }
}, yy = function(e, r) {
  var a = [], n = 0, i = -1;
  for (a.push.apply(a, e.graphSet[0]), i += e.graphSet[0].length; n <= i; ) {
    var o = a[n++], s = e.idToIndex[o], l = e.layoutNodes[s], u = l.children;
    if (0 < u.length && !l.isLocked) {
      for (var f = l.offsetX, v = l.offsetY, d = 0; d < u.length; d++) {
        var h = e.layoutNodes[e.idToIndex[u[d]]];
        h.offsetX += f, h.offsetY += v, a[++i] = u[d];
      }
      l.offsetX = 0, l.offsetY = 0;
    }
  }
}, my = function(e, r) {
  for (var a = 0; a < e.nodeSize; a++) {
    var n = e.layoutNodes[a];
    0 < n.children.length && (n.maxX = void 0, n.minX = void 0, n.maxY = void 0, n.minY = void 0);
  }
  for (var a = 0; a < e.nodeSize; a++) {
    var n = e.layoutNodes[a];
    if (!(0 < n.children.length || n.isLocked)) {
      var i = by(n.offsetX, n.offsetY, e.temperature);
      n.positionX += i.x, n.positionY += i.y, n.offsetX = 0, n.offsetY = 0, n.minX = n.positionX - n.width, n.maxX = n.positionX + n.width, n.minY = n.positionY - n.height, n.maxY = n.positionY + n.height, Gv(n, e);
    }
  }
  for (var a = 0; a < e.nodeSize; a++) {
    var n = e.layoutNodes[a];
    0 < n.children.length && !n.isLocked && (n.positionX = (n.maxX + n.minX) / 2, n.positionY = (n.maxY + n.minY) / 2, n.width = n.maxX - n.minX, n.height = n.maxY - n.minY);
  }
}, by = function(e, r, a) {
  var n = Math.sqrt(e * e + r * r);
  if (n > a)
    var i = {
      x: a * e / n,
      y: a * r / n
    };
  else
    var i = {
      x: e,
      y: r
    };
  return i;
}, Gv = function(e, r) {
  var a = e.parentId;
  if (a != null) {
    var n = r.layoutNodes[r.idToIndex[a]], i = !1;
    if ((n.maxX == null || e.maxX + n.padRight > n.maxX) && (n.maxX = e.maxX + n.padRight, i = !0), (n.minX == null || e.minX - n.padLeft < n.minX) && (n.minX = e.minX - n.padLeft, i = !0), (n.maxY == null || e.maxY + n.padBottom > n.maxY) && (n.maxY = e.maxY + n.padBottom, i = !0), (n.minY == null || e.minY - n.padTop < n.minY) && (n.minY = e.minY - n.padTop, i = !0), i)
      return Gv(n, r);
  }
}, $u = function(e, r) {
  for (var a = e.layoutNodes, n = [], i = 0; i < a.length; i++) {
    var o = a[i], s = o.cmptId, l = n[s] = n[s] || [];
    l.push(o);
  }
  for (var u = 0, i = 0; i < n.length; i++) {
    var f = n[i];
    if (f) {
      f.x1 = 1 / 0, f.x2 = -1 / 0, f.y1 = 1 / 0, f.y2 = -1 / 0;
      for (var v = 0; v < f.length; v++) {
        var d = f[v];
        f.x1 = Math.min(f.x1, d.positionX - d.width / 2), f.x2 = Math.max(f.x2, d.positionX + d.width / 2), f.y1 = Math.min(f.y1, d.positionY - d.height / 2), f.y2 = Math.max(f.y2, d.positionY + d.height / 2);
      }
      f.w = f.x2 - f.x1, f.h = f.y2 - f.y1, u += f.w * f.h;
    }
  }
  n.sort(function(b, m) {
    return m.w * m.h - b.w * b.h;
  });
  for (var h = 0, c = 0, p = 0, y = 0, g = Math.sqrt(u) * e.clientWidth / e.clientHeight, i = 0; i < n.length; i++) {
    var f = n[i];
    if (f) {
      for (var v = 0; v < f.length; v++) {
        var d = f[v];
        d.isLocked || (d.positionX += h - f.x1, d.positionY += c - f.y1);
      }
      h += f.w + r.componentSpacing, p += f.w + r.componentSpacing, y = Math.max(y, f.h), p > g && (c += y + r.componentSpacing, h = 0, p = 0, y = 0);
    }
  }
}, wy = {
  fit: !0,
  // whether to fit the viewport to the graph
  padding: 30,
  // padding used on fit
  boundingBox: void 0,
  // constrain layout bounds; { x1, y1, x2, y2 } or { x1, y1, w, h }
  avoidOverlap: !0,
  // prevents node overlap, may overflow boundingBox if not enough space
  avoidOverlapPadding: 10,
  // extra spacing around nodes when avoidOverlap: true
  nodeDimensionsIncludeLabels: !1,
  // Excludes the label when calculating node bounding boxes for the layout algorithm
  spacingFactor: void 0,
  // Applies a multiplicative factor (>0) to expand or compress the overall area that the nodes take up
  condense: !1,
  // uses all available space on false, uses minimal space on true
  rows: void 0,
  // force num of rows in the grid
  cols: void 0,
  // force num of columns in the grid
  position: function(e) {
  },
  // returns { row, col } for element
  sort: void 0,
  // a sorting function to order the nodes; e.g. function(a, b){ return a.data('weight') - b.data('weight') }
  animate: !1,
  // whether to transition the node positions
  animationDuration: 500,
  // duration of animation in ms if enabled
  animationEasing: void 0,
  // easing of animation if enabled
  animateFilter: function(e, r) {
    return !0;
  },
  // a function that determines whether the node should be animated.  All nodes animated by default on animate enabled.  Non-animated nodes are positioned immediately when the layout starts
  ready: void 0,
  // callback on layoutready
  stop: void 0,
  // callback on layoutstop
  transform: function(e, r) {
    return r;
  }
  // transform a given node position. Useful for changing flow direction in discrete layouts 
};
function Uv(t) {
  this.options = Ie({}, wy, t);
}
Uv.prototype.run = function() {
  var t = this.options, e = t, r = t.cy, a = e.eles, n = a.nodes().not(":parent");
  e.sort && (n = n.sort(e.sort));
  var i = St(e.boundingBox ? e.boundingBox : {
    x1: 0,
    y1: 0,
    w: r.width(),
    h: r.height()
  });
  if (i.h === 0 || i.w === 0)
    a.nodes().layoutPositions(this, e, function(Y) {
      return {
        x: i.x1,
        y: i.y1
      };
    });
  else {
    var o = n.size(), s = Math.sqrt(o * i.h / i.w), l = Math.round(s), u = Math.round(i.w / i.h * s), f = function(Z) {
      if (Z == null)
        return Math.min(l, u);
      var W = Math.min(l, u);
      W == l ? l = Z : u = Z;
    }, v = function(Z) {
      if (Z == null)
        return Math.max(l, u);
      var W = Math.max(l, u);
      W == l ? l = Z : u = Z;
    }, d = e.rows, h = e.cols != null ? e.cols : e.columns;
    if (d != null && h != null)
      l = d, u = h;
    else if (d != null && h == null)
      l = d, u = Math.ceil(o / l);
    else if (d == null && h != null)
      u = h, l = Math.ceil(o / u);
    else if (u * l > o) {
      var c = f(), p = v();
      (c - 1) * p >= o ? f(c - 1) : (p - 1) * c >= o && v(p - 1);
    } else
      for (; u * l < o; ) {
        var y = f(), g = v();
        (g + 1) * y >= o ? v(g + 1) : f(y + 1);
      }
    var b = i.w / u, m = i.h / l;
    if (e.condense && (b = 0, m = 0), e.avoidOverlap)
      for (var w = 0; w < n.length; w++) {
        var x = n[w], S = x._private.position;
        (S.x == null || S.y == null) && (S.x = 0, S.y = 0);
        var T = x.layoutDimensions(e), M = e.avoidOverlapPadding, O = T.w + M, P = T.h + M;
        b = Math.max(b, O), m = Math.max(m, P);
      }
    for (var B = {}, R = function(Z, W) {
      return !!B["c-" + Z + "-" + W];
    }, I = function(Z, W) {
      B["c-" + Z + "-" + W] = !0;
    }, E = 0, C = 0, A = function() {
      C++, C >= u && (C = 0, E++);
    }, D = {}, L = 0; L < n.length; L++) {
      var z = n[L], F = e.position(z);
      if (F && (F.row !== void 0 || F.col !== void 0)) {
        var k = {
          row: F.row,
          col: F.col
        };
        if (k.col === void 0)
          for (k.col = 0; R(k.row, k.col); )
            k.col++;
        else if (k.row === void 0)
          for (k.row = 0; R(k.row, k.col); )
            k.row++;
        D[z.id()] = k, I(k.row, k.col);
      }
    }
    var U = function(Z, W) {
      var X, ee;
      if (Z.locked() || Z.isParent())
        return !1;
      var re = D[Z.id()];
      if (re)
        X = re.col * b + b / 2 + i.x1, ee = re.row * m + m / 2 + i.y1;
      else {
        for (; R(E, C); )
          A();
        X = C * b + b / 2 + i.x1, ee = E * m + m / 2 + i.y1, I(E, C), A();
      }
      return {
        x: X,
        y: ee
      };
    };
    n.layoutPositions(this, e, U);
  }
  return this;
};
var Ey = {
  ready: function() {
  },
  // on layoutready
  stop: function() {
  }
  // on layoutstop
};
function Fs(t) {
  this.options = Ie({}, Ey, t);
}
Fs.prototype.run = function() {
  var t = this.options, e = t.eles, r = this;
  return t.cy, r.emit("layoutstart"), e.nodes().positions(function() {
    return {
      x: 0,
      y: 0
    };
  }), r.one("layoutready", t.ready), r.emit("layoutready"), r.one("layoutstop", t.stop), r.emit("layoutstop"), this;
};
Fs.prototype.stop = function() {
  return this;
};
var xy = {
  positions: void 0,
  // map of (node id) => (position obj); or function(node){ return somPos; }
  zoom: void 0,
  // the zoom level to set (prob want fit = false if set)
  pan: void 0,
  // the pan level to set (prob want fit = false if set)
  fit: !0,
  // whether to fit to viewport
  padding: 30,
  // padding on fit
  spacingFactor: void 0,
  // Applies a multiplicative factor (>0) to expand or compress the overall area that the nodes take up
  animate: !1,
  // whether to transition the node positions
  animationDuration: 500,
  // duration of animation in ms if enabled
  animationEasing: void 0,
  // easing of animation if enabled
  animateFilter: function(e, r) {
    return !0;
  },
  // a function that determines whether the node should be animated.  All nodes animated by default on animate enabled.  Non-animated nodes are positioned immediately when the layout starts
  ready: void 0,
  // callback on layoutready
  stop: void 0,
  // callback on layoutstop
  transform: function(e, r) {
    return r;
  }
  // transform a given node position. Useful for changing flow direction in discrete layouts
};
function Hv(t) {
  this.options = Ie({}, xy, t);
}
Hv.prototype.run = function() {
  var t = this.options, e = t.eles, r = e.nodes(), a = ot(t.positions);
  function n(i) {
    if (t.positions == null)
      return Gc(i.position());
    if (a)
      return t.positions(i);
    var o = t.positions[i._private.data.id];
    return o ?? null;
  }
  return r.layoutPositions(this, t, function(i, o) {
    var s = n(i);
    return i.locked() || s == null ? !1 : s;
  }), this;
};
var Ty = {
  fit: !0,
  // whether to fit to viewport
  padding: 30,
  // fit padding
  boundingBox: void 0,
  // constrain layout bounds; { x1, y1, x2, y2 } or { x1, y1, w, h }
  animate: !1,
  // whether to transition the node positions
  animationDuration: 500,
  // duration of animation in ms if enabled
  animationEasing: void 0,
  // easing of animation if enabled
  animateFilter: function(e, r) {
    return !0;
  },
  // a function that determines whether the node should be animated.  All nodes animated by default on animate enabled.  Non-animated nodes are positioned immediately when the layout starts
  ready: void 0,
  // callback on layoutready
  stop: void 0,
  // callback on layoutstop
  transform: function(e, r) {
    return r;
  }
  // transform a given node position. Useful for changing flow direction in discrete layouts 
};
function qv(t) {
  this.options = Ie({}, Ty, t);
}
qv.prototype.run = function() {
  var t = this.options, e = t.cy, r = t.eles, a = St(t.boundingBox ? t.boundingBox : {
    x1: 0,
    y1: 0,
    w: e.width(),
    h: e.height()
  }), n = function(o, s) {
    return {
      x: a.x1 + Math.round(Math.random() * a.w),
      y: a.y1 + Math.round(Math.random() * a.h)
    };
  };
  return r.nodes().layoutPositions(this, t, n), this;
};
var Cy = [{
  name: "breadthfirst",
  impl: Bv
}, {
  name: "circle",
  impl: Fv
}, {
  name: "concentric",
  impl: kv
}, {
  name: "cose",
  impl: yi
}, {
  name: "grid",
  impl: Uv
}, {
  name: "null",
  impl: Fs
}, {
  name: "preset",
  impl: Hv
}, {
  name: "random",
  impl: qv
}];
function Yv(t) {
  this.options = t, this.notifications = 0;
}
var _u = function() {
}, Zu = function() {
  throw new Error("A headless instance can not render images");
};
Yv.prototype = {
  recalculateRenderedStyle: _u,
  notify: function() {
    this.notifications++;
  },
  init: _u,
  isHeadless: function() {
    return !0;
  },
  getAllInBox: function() {
    return [];
  },
  hitTestAt: function() {
    return [];
  },
  png: Zu,
  jpg: Zu
};
var ks = {};
ks.arrowShapeWidth = 0.3;
ks.registerArrowShapes = function() {
  var t = this.arrowShapes = {}, e = this, r = function(u, f, v, d, h, c, p) {
    var y = h.x - v / 2 - p, g = h.x + v / 2 + p, b = h.y - v / 2 - p, m = h.y + v / 2 + p, w = y <= u && u <= g && b <= f && f <= m;
    return w;
  }, a = function(u, f, v, d, h) {
    var c = u * Math.cos(d) - f * Math.sin(d), p = u * Math.sin(d) + f * Math.cos(d), y = c * v, g = p * v, b = y + h.x, m = g + h.y;
    return {
      x: b,
      y: m
    };
  }, n = function(u, f, v, d) {
    for (var h = [], c = 0; c < u.length; c += 2) {
      var p = u[c], y = u[c + 1];
      h.push(a(p, y, f, v, d));
    }
    return h;
  }, i = function(u) {
    for (var f = [], v = 0; v < u.length; v++) {
      var d = u[v];
      f.push(d.x, d.y);
    }
    return f;
  }, o = function(u, f) {
    return u.pstyle("width").pfValue * qt(u, f) * 2;
  }, s = function(u, f) {
    Ne(f) && (f = t[f]), t[u] = Ie({
      name: u,
      points: [-0.15, -0.3, 0.15, -0.3, 0.15, 0.3, -0.15, 0.3],
      collide: function(d, h, c, p, y, g) {
        var b = i(n(this.points, c + 2 * g, p, y)), m = Ft(d, h, b);
        return m;
      },
      roughCollide: r,
      draw: function(d, h, c, p) {
        var y = n(this.points, h, c, p);
        e.arrowShapeImpl("polygon")(d, y);
      },
      spacing: function(d, h) {
        return 0;
      },
      gap: o
    }, f);
  };
  s("none", {
    collide: qn,
    roughCollide: qn,
    draw: Ts,
    spacing: sl,
    gap: sl
  }), s("triangle", {
    points: [-0.15, -0.3, 0, 0, 0.15, -0.3]
  }), s("arrow", "triangle"), s("triangle-backcurve", {
    points: t.triangle.points,
    controlPoint: [0, -0.15],
    roughCollide: r,
    draw: function(u, f, v, d, h) {
      var c = n(this.points, f, v, d), p = this.controlPoint, y = a(p[0], p[1], f, v, d);
      e.arrowShapeImpl(this.name)(u, c, y);
    },
    gap: function(u, f) {
      return o(u, f) * 0.8;
    }
  }), s("triangle-tee", {
    points: [0, 0, 0.15, -0.3, -0.15, -0.3, 0, 0],
    pointsTee: [-0.15, -0.4, -0.15, -0.5, 0.15, -0.5, 0.15, -0.4],
    collide: function(u, f, v, d, h, c, p) {
      var y = i(n(this.points, v + 2 * p, d, h)), g = i(n(this.pointsTee, v + 2 * p, d, h)), b = Ft(u, f, y) || Ft(u, f, g);
      return b;
    },
    draw: function(u, f, v, d, h) {
      var c = n(this.points, f, v, d), p = n(this.pointsTee, f, v, d);
      e.arrowShapeImpl(this.name)(u, c, p);
    }
  }), s("circle-triangle", {
    radius: 0.15,
    pointsTr: [0, -0.15, 0.15, -0.45, -0.15, -0.45, 0, -0.15],
    collide: function(u, f, v, d, h, c, p) {
      var y = h, g = Math.pow(y.x - u, 2) + Math.pow(y.y - f, 2) <= Math.pow((v + 2 * p) * this.radius, 2), b = i(n(this.points, v + 2 * p, d, h));
      return Ft(u, f, b) || g;
    },
    draw: function(u, f, v, d, h) {
      var c = n(this.pointsTr, f, v, d);
      e.arrowShapeImpl(this.name)(u, c, d.x, d.y, this.radius * f);
    },
    spacing: function(u, f) {
      return e.getArrowWidth(u.pstyle("width").pfValue, qt(u, f)) * this.radius;
    }
  }), s("triangle-cross", {
    points: [0, 0, 0.15, -0.3, -0.15, -0.3, 0, 0],
    baseCrossLinePts: [
      -0.15,
      -0.4,
      // first half of the rectangle
      -0.15,
      -0.4,
      0.15,
      -0.4,
      // second half of the rectangle
      0.15,
      -0.4
    ],
    crossLinePts: function(u, f) {
      var v = this.baseCrossLinePts.slice(), d = f / u, h = 3, c = 5;
      return v[h] = v[h] - d, v[c] = v[c] - d, v;
    },
    collide: function(u, f, v, d, h, c, p) {
      var y = i(n(this.points, v + 2 * p, d, h)), g = i(n(this.crossLinePts(v, c), v + 2 * p, d, h)), b = Ft(u, f, y) || Ft(u, f, g);
      return b;
    },
    draw: function(u, f, v, d, h) {
      var c = n(this.points, f, v, d), p = n(this.crossLinePts(f, h), f, v, d);
      e.arrowShapeImpl(this.name)(u, c, p);
    }
  }), s("vee", {
    points: [-0.15, -0.3, 0, 0, 0.15, -0.3, 0, -0.15],
    gap: function(u, f) {
      return o(u, f) * 0.525;
    }
  }), s("circle", {
    radius: 0.15,
    collide: function(u, f, v, d, h, c, p) {
      var y = h, g = Math.pow(y.x - u, 2) + Math.pow(y.y - f, 2) <= Math.pow((v + 2 * p) * this.radius, 2);
      return g;
    },
    draw: function(u, f, v, d, h) {
      e.arrowShapeImpl(this.name)(u, d.x, d.y, this.radius * f);
    },
    spacing: function(u, f) {
      return e.getArrowWidth(u.pstyle("width").pfValue, qt(u, f)) * this.radius;
    }
  }), s("tee", {
    points: [-0.15, 0, -0.15, -0.1, 0.15, -0.1, 0.15, 0],
    spacing: function(u, f) {
      return 1;
    },
    gap: function(u, f) {
      return 1;
    }
  }), s("square", {
    points: [-0.15, 0, 0.15, 0, 0.15, -0.3, -0.15, -0.3]
  }), s("diamond", {
    points: [-0.15, -0.15, 0, -0.3, 0.15, -0.15, 0, 0],
    gap: function(u, f) {
      return u.pstyle("width").pfValue * qt(u, f);
    }
  }), s("chevron", {
    points: [0, 0, -0.15, -0.15, -0.1, -0.2, 0, -0.1, 0.1, -0.2, 0.15, -0.15],
    gap: function(u, f) {
      return 0.95 * u.pstyle("width").pfValue * qt(u, f);
    }
  });
};
var Wt = {};
Wt.projectIntoViewport = function(t, e) {
  var r = this.cy, a = this.findContainerClientCoords(), n = a[0], i = a[1], o = a[4], s = r.pan(), l = r.zoom(), u = ((t - n) / o - s.x) / l, f = ((e - i) / o - s.y) / l;
  return [u, f];
};
Wt.findContainerClientCoords = function() {
  if (this.containerBB)
    return this.containerBB;
  var t = this.container, e = t.getBoundingClientRect(), r = this.cy.window().getComputedStyle(t), a = function(g) {
    return parseFloat(r.getPropertyValue(g));
  }, n = {
    left: a("padding-left"),
    right: a("padding-right"),
    top: a("padding-top"),
    bottom: a("padding-bottom")
  }, i = {
    left: a("border-left-width"),
    right: a("border-right-width"),
    top: a("border-top-width"),
    bottom: a("border-bottom-width")
  }, o = t.clientWidth, s = t.clientHeight, l = n.left + n.right, u = n.top + n.bottom, f = i.left + i.right, v = e.width / (o + f), d = o - l, h = s - u, c = e.left + n.left + i.left, p = e.top + n.top + i.top;
  return this.containerBB = [c, p, d, h, v];
};
Wt.invalidateContainerClientCoordsCache = function() {
  this.containerBB = null;
};
Wt.getLabelHitPolygon = function(t, e, r) {
  var a = t._private, n = e ? e + "-" : "";
  t.boundingBox();
  var i = a.labelBounds[e || "main"];
  if (!i)
    return null;
  var o = Ct(a.rscratch, "labelX", e), s = Ct(a.rscratch, "labelY", e), l = Ct(a.rscratch, "labelAngle", e), u = t.pstyle(n + "text-margin-x").pfValue, f = t.pstyle(n + "text-margin-y").pfValue;
  return ev(i, o, s, l, u, f, r);
};
Wt.checkLabelHitAt = function(t, e, r, a, n) {
  var i = a ? a + "-" : "", o = t.pstyle(i + "label").value, s = t.pstyle("text-events").strValue === "yes";
  if (!s || !o)
    return !1;
  var l = this.getLabelHitPolygon(t, a, n);
  if (!l)
    return !1;
  for (var u = [], f = 0; f < l.length; f++)
    u.push(l[f].x, l[f].y);
  return Ft(e, r, u);
};
Wt.checkNodeHitAt = function(t, e, r, a) {
  var n = this, i = t.outerWidth() + 2 * a, o = t.outerHeight() + 2 * a, s = t.position();
  if (s.x - i / 2 <= e && e <= s.x + i / 2 && s.y - o / 2 <= r && r <= s.y + o / 2) {
    var l = t.pstyle("corner-radius").value === "auto" ? "auto" : t.pstyle("corner-radius").pfValue, u = n.nodeShapes[n.getNodeShape(t)];
    return u.checkPoint(e, r, 0, i, o, s.x, s.y, l, t._private.rscratch);
  }
  return !1;
};
Wt.checkEdgeHitAt = function(t, e, r, a) {
  var n = this, i = t._private, o = i.rscratch, s = t.pstyle("width").pfValue, l = s / 2 + a, u = l * l, f = l * 2, v;
  if (o.edgeType === "segments" || o.edgeType === "straight" || o.edgeType === "haystack") {
    for (var d = o.allpts, h = 0; h + 3 < d.length; h += 2)
      if ($f(e, r, d[h], d[h + 1], d[h + 2], d[h + 3], f) && u > (v = Qf(e, r, d[h], d[h + 1], d[h + 2], d[h + 3])))
        return {
          sqDist: v
        };
  } else if (o.edgeType === "bezier" || o.edgeType === "multibezier" || o.edgeType === "self" || o.edgeType === "compound") {
    for (var c = o.allpts, p = 0; p + 5 < c.length; p += 4)
      if (_f(e, r, c[p], c[p + 1], c[p + 2], c[p + 3], c[p + 4], c[p + 5], f) && u > (v = Zf(e, r, c[p], c[p + 1], c[p + 2], c[p + 3], c[p + 4], c[p + 5])))
        return {
          sqDist: v
        };
  }
  for (var y = [{
    name: "source",
    x: o.arrowStartX,
    y: o.arrowStartY,
    angle: o.srcArrowAngle
  }, {
    name: "target",
    x: o.arrowEndX,
    y: o.arrowEndY,
    angle: o.tgtArrowAngle
  }, {
    name: "mid-source",
    x: o.midX,
    y: o.midY,
    angle: o.midsrcArrowAngle
  }, {
    name: "mid-target",
    x: o.midX,
    y: o.midY,
    angle: o.midtgtArrowAngle
  }], g = 0; g < y.length; g++) {
    var b = y[g], m = n.arrowShapes[t.pstyle(b.name + "-arrow-shape").value], w = s, x = n.getArrowWidth(s, qt(t, b.name));
    if (m.roughCollide(e, r, x, b.angle, {
      x: b.x,
      y: b.y
    }, w, a) && m.collide(e, r, x, b.angle, {
      x: b.x,
      y: b.y
    }, w, a))
      return {
        sqDist: null
      };
  }
  return null;
};
Wt.hitTestAt = function(t, e, r, a) {
  for (var n = this, i = n.cy.zoom(), o = a || {}, s = o.isTouch, l = o.includeBody !== !1, u = o.includeMainLabels !== !1, f = o.includeSourceLabels !== !1, v = o.includeTargetLabels !== !1, d = (s ? 8 : 2) / i, h = (s ? 8 : 2) / i, c = (s ? 24 : 8) / i, p = /* @__PURE__ */ new Set(), y = 0; y < r.length; y++)
    p.add(r[y]._private.data.id);
  for (var g = n.getCachedZSortedEles().interactive, b = [], m = g.length - 1; m >= 0; m--) {
    var w = g[m];
    if (p.has(w._private.data.id)) {
      var x = !1;
      w.isNode() ? (l && (x = n.checkNodeHitAt(w, t, e, d)), !x && u && (x = n.checkLabelHitAt(w, t, e, null, h))) : (l && (x = n.checkEdgeHitAt(w, t, e, c) != null), !x && u && (x = n.checkLabelHitAt(w, t, e, null, h)), !x && f && (x = n.checkLabelHitAt(w, t, e, "source", h)), !x && v && (x = n.checkLabelHitAt(w, t, e, "target", h))), x && b.push(w);
    }
  }
  return b;
};
Wt.findNearestElement = function(t, e, r, a) {
  return this.findNearestElements(t, e, r, a)[0];
};
Wt.findNearestElements = function(t, e, r, a) {
  var n = this, i = this, o = i.getCachedZSortedEles(), s = [], l = i.cy.zoom(), u = i.cy.hasCompoundNodes(), f = (a ? 24 : 8) / l, v = (a ? 8 : 2) / l, d = (a ? 8 : 2) / l, h = 1 / 0, c, p;
  r && (o = o.interactive);
  function y(S, T) {
    if (S.isNode()) {
      if (p)
        return;
      p = S, s.push(S);
    }
    if (S.isEdge() && (T == null || T < h))
      if (c) {
        if (c.pstyle("z-compound-depth").value === S.pstyle("z-compound-depth").value && c.pstyle("z-compound-depth").value === S.pstyle("z-compound-depth").value) {
          for (var M = 0; M < s.length; M++)
            if (s[M].isEdge()) {
              s[M] = S, c = S, h = T ?? h;
              break;
            }
        }
      } else
        s.push(S), c = S, h = T ?? h;
  }
  function g(S) {
    if (i.checkNodeHitAt(S, t, e, v))
      return y(S, 0), !0;
  }
  function b(S) {
    var T = S._private, M = T.rscratch, O = S.pstyle("width").pfValue, P = O / 2 + f, B = P * P, R = P * 2, A = T.source, D = T.target, I;
    if (M.edgeType === "segments" || M.edgeType === "straight" || M.edgeType === "haystack") {
      for (var E = M.allpts, C = 0; C + 3 < E.length; C += 2)
        if ($f(t, e, E[C], E[C + 1], E[C + 2], E[C + 3], R) && B > (I = Qf(t, e, E[C], E[C + 1], E[C + 2], E[C + 3])))
          return y(S, I), !0;
    } else if (M.edgeType === "bezier" || M.edgeType === "multibezier" || M.edgeType === "self" || M.edgeType === "compound") {
      for (var E = M.allpts, C = 0; C + 5 < M.allpts.length; C += 4)
        if (_f(t, e, E[C], E[C + 1], E[C + 2], E[C + 3], E[C + 4], E[C + 5], R) && B > (I = Zf(t, e, E[C], E[C + 1], E[C + 2], E[C + 3], E[C + 4], E[C + 5])))
          return y(S, I), !0;
    }
    for (var A = A || T.source, D = D || T.target, L = [{
      name: "source",
      x: M.arrowStartX,
      y: M.arrowStartY,
      angle: M.srcArrowAngle
    }, {
      name: "target",
      x: M.arrowEndX,
      y: M.arrowEndY,
      angle: M.tgtArrowAngle
    }, {
      name: "mid-source",
      x: M.midX,
      y: M.midY,
      angle: M.midsrcArrowAngle
    }, {
      name: "mid-target",
      x: M.midX,
      y: M.midY,
      angle: M.midtgtArrowAngle
    }], C = 0; C < L.length; C++) {
      var z = L[C], F = i.arrowShapes[S.pstyle(z.name + "-arrow-shape").value], k = S.pstyle("width").pfValue, U = n.getArrowWidth(O, qt(S, z.name));
      if (F.roughCollide(t, e, U, z.angle, {
        x: z.x,
        y: z.y
      }, k, f) && F.collide(t, e, U, z.angle, {
        x: z.x,
        y: z.y
      }, k, f))
        return y(S), !0;
    }
    u && s.length > 0 && (g(A), g(D));
  }
  function m(S, T) {
    if (n.checkLabelHitAt(S, t, e, T, d))
      return y(S), !0;
  }
  for (var w = o.length - 1; w >= 0; w--) {
    var x = o[w];
    x.isNode() ? g(x) || m(x) : b(x) || m(x) || m(x, "source") || m(x, "target");
  }
  return s;
};
Wt.getAllInBox = function(t, e, r, a) {
  var n = this, i = this.getCachedZSortedEles().interactive, o = this.cy.zoom(), s = 2 / o, l = [], u = Math.min(t, r), f = Math.max(t, r), v = Math.min(e, a), d = Math.max(e, a);
  t = u, r = f, e = v, a = d;
  var h = St({
    x1: t,
    y1: e,
    x2: r,
    y2: a
  }), c = [{
    x: h.x1,
    y: h.y1
  }, {
    x: h.x2,
    y: h.y1
  }, {
    x: h.x2,
    y: h.y2
  }, {
    x: h.x1,
    y: h.y2
  }], p = [[c[0], c[1]], [c[1], c[2]], [c[2], c[3]], [c[3], c[0]]];
  function y(te, ae) {
    return n.getLabelHitPolygon(te, ae, s);
  }
  function g(te, ae, me, Ae) {
    function pe(le, ve, ue) {
      return (ue.y - le.y) * (ve.x - le.x) > (ve.y - le.y) * (ue.x - le.x);
    }
    return pe(te, me, Ae) !== pe(ae, me, Ae) && pe(te, ae, me) !== pe(te, ae, Ae);
  }
  for (var b = 0; b < i.length; b++) {
    var m = i[b];
    if (m.isNode()) {
      var w = m, x = w.pstyle("text-events").strValue === "yes", S = w.pstyle("box-selection").strValue, T = w.pstyle("box-select-labels").strValue === "yes";
      if (S === "none")
        continue;
      var M = (S === "overlap" || T) && x, O = w.boundingBox({
        includeNodes: !0,
        includeEdges: !1,
        includeLabels: M
      });
      if (S === "contain") {
        var P = !1;
        if (T && x) {
          var B = y(w);
          B && Oa(B, c) && (l.push(w), P = !0);
        }
        !P && Xf(h, O) && l.push(w);
      } else if (S === "overlap" && As(h, O)) {
        var R = w.boundingBox({
          includeNodes: !0,
          includeEdges: !0,
          includeLabels: !1,
          includeMainLabels: !1,
          includeSourceLabels: !1,
          includeTargetLabels: !1
        }), I = [{
          x: R.x1,
          y: R.y1
        }, {
          x: R.x2,
          y: R.y1
        }, {
          x: R.x2,
          y: R.y2
        }, {
          x: R.x1,
          y: R.y2
        }];
        if (Oa(I, c))
          l.push(w);
        else {
          var E = y(w);
          E && Oa(E, c) && l.push(w);
        }
      }
    } else {
      var C = m, A = C._private, D = A.rscratch, L = C.pstyle("box-selection").strValue;
      if (L === "none")
        continue;
      if (L === "contain") {
        if (D.startX != null && D.startY != null && !Gr(h, D.startX, D.startY) || D.endX != null && D.endY != null && !Gr(h, D.endX, D.endY))
          continue;
        if (D.edgeType === "bezier" || D.edgeType === "multibezier" || D.edgeType === "self" || D.edgeType === "compound" || D.edgeType === "segments" || D.edgeType === "haystack") {
          for (var z = A.rstyle.bezierPts || A.rstyle.linePts || A.rstyle.haystackPts, F = !0, k = 0; k < z.length; k++)
            if (!dl(h, z[k])) {
              F = !1;
              break;
            }
          F && l.push(C);
        } else D.edgeType === "straight" && l.push(C);
      } else if (L === "overlap") {
        var U = !1;
        if (D.startX != null && D.startY != null && D.endX != null && D.endY != null && (Gr(h, D.startX, D.startY) || Gr(h, D.endX, D.endY)))
          l.push(C), U = !0;
        else if (!U && D.edgeType === "haystack") {
          for (var Y = A.rstyle.haystackPts, Z = 0; Z < Y.length; Z++)
            if (dl(h, Y[Z])) {
              l.push(C), U = !0;
              break;
            }
        }
        if (!U) {
          var W = A.rstyle.bezierPts || A.rstyle.linePts || A.rstyle.haystackPts;
          if ((!W || W.length < 2) && D.edgeType === "straight" && D.startX != null && D.startY != null && D.endX != null && D.endY != null && (W = [{
            x: D.startX,
            y: D.startY
          }, {
            x: D.endX,
            y: D.endY
          }]), !W || W.length < 2) continue;
          for (var X = 0; X < W.length - 1; X++) {
            for (var ee = W[X], re = W[X + 1], V = 0; V < p.length; V++) {
              var G = ht(p[V], 2), H = G[0], K = G[1];
              if (g(ee, re, H, K)) {
                l.push(C), U = !0;
                break;
              }
            }
            if (U) break;
          }
        }
      }
    }
  }
  return l;
};
var Jn = {};
Jn.calculateArrowAngles = function(t) {
  var e = t._private.rscratch, r = e.edgeType === "haystack", a = e.edgeType === "bezier", n = e.edgeType === "multibezier", i = e.edgeType === "segments", o = e.edgeType === "compound", s = e.edgeType === "self", l, u, f, v, d, h, g, b;
  if (r ? (f = e.haystackPts[0], v = e.haystackPts[1], d = e.haystackPts[2], h = e.haystackPts[3]) : (f = e.arrowStartX, v = e.arrowStartY, d = e.arrowEndX, h = e.arrowEndY), g = e.midX, b = e.midY, i)
    l = f - e.segpts[0], u = v - e.segpts[1];
  else if (n || o || s || a) {
    var c = e.allpts, p = yt(c[0], c[2], c[4], 0.1), y = yt(c[1], c[3], c[5], 0.1);
    l = f - p, u = v - y;
  } else
    l = f - g, u = v - b;
  e.srcArrowAngle = cn(l, u);
  var g = e.midX, b = e.midY;
  if (r && (g = (f + d) / 2, b = (v + h) / 2), l = d - f, u = h - v, i) {
    var c = e.allpts;
    if (c.length / 2 % 2 === 0) {
      var m = c.length / 2, w = m - 2;
      l = c[m] - c[w], u = c[m + 1] - c[w + 1];
    } else if (e.isRound)
      l = e.midVector[1], u = -e.midVector[0];
    else {
      var m = c.length / 2 - 1, w = m - 2;
      l = c[m] - c[w], u = c[m + 1] - c[w + 1];
    }
  } else if (n || o || s) {
    var c = e.allpts, x = e.ctrlpts, S, T, M, O;
    if (x.length / 2 % 2 === 0) {
      var P = c.length / 2 - 1, B = P + 2, R = B + 2;
      S = yt(c[P], c[B], c[R], 0), T = yt(c[P + 1], c[B + 1], c[R + 1], 0), M = yt(c[P], c[B], c[R], 1e-4), O = yt(c[P + 1], c[B + 1], c[R + 1], 1e-4);
    } else {
      var B = c.length / 2 - 1, P = B - 2, R = B + 2;
      S = yt(c[P], c[B], c[R], 0.4999), T = yt(c[P + 1], c[B + 1], c[R + 1], 0.4999), M = yt(c[P], c[B], c[R], 0.5), O = yt(c[P + 1], c[B + 1], c[R + 1], 0.5);
    }
    l = M - S, u = O - T;
  }
  if (e.midtgtArrowAngle = cn(l, u), e.midDispX = l, e.midDispY = u, l *= -1, u *= -1, i) {
    var c = e.allpts;
    if (c.length / 2 % 2 !== 0) {
      if (!e.isRound) {
        var m = c.length / 2 - 1, I = m + 2;
        l = -(c[I] - c[m]), u = -(c[I + 1] - c[m + 1]);
      }
    }
  }
  if (e.midsrcArrowAngle = cn(l, u), i)
    l = d - e.segpts[e.segpts.length - 2], u = h - e.segpts[e.segpts.length - 1];
  else if (n || o || s || a) {
    var c = e.allpts, E = c.length, p = yt(c[E - 6], c[E - 4], c[E - 2], 0.9), y = yt(c[E - 5], c[E - 3], c[E - 1], 0.9);
    l = d - p, u = h - y;
  } else
    l = d - g, u = h - b;
  e.tgtArrowAngle = cn(l, u);
};
Jn.getArrowWidth = Jn.getArrowHeight = function(t, e) {
  var r = this.arrowWidthCache = this.arrowWidthCache || {}, a = r[t + ", " + e];
  return a || (a = Math.max(Math.pow(t * 13.37, 0.9), 29) * e, r[t + ", " + e] = a, a);
};
var us, fs, tr = {}, Ut = {}, Qu, Ju, Vr, Pn, sr, Ir, kr, jt, ea, En, Wv, Xv, vs, hs, ju, ef = function(e, r, a) {
  a.x = r.x - e.x, a.y = r.y - e.y, a.len = Math.sqrt(a.x * a.x + a.y * a.y), a.nx = a.x / a.len, a.ny = a.y / a.len, a.ang = Math.atan2(a.ny, a.nx);
}, Sy = function(e, r) {
  r.x = e.x * -1, r.y = e.y * -1, r.nx = e.nx * -1, r.ny = e.ny * -1, r.ang = e.ang > 0 ? -(Math.PI - e.ang) : Math.PI + e.ang;
}, Ay = function(e, r, a, n, i) {
  if (e !== ju ? ef(r, e, tr) : Sy(Ut, tr), ef(r, a, Ut), Qu = tr.nx * Ut.ny - tr.ny * Ut.nx, Ju = tr.nx * Ut.nx - tr.ny * -Ut.ny, sr = Math.asin(Math.max(-1, Math.min(1, Qu))), Math.abs(sr) < 1e-6) {
    us = r.x, fs = r.y, kr = ea = 0;
    return;
  }
  Vr = 1, Pn = !1, Ju < 0 ? sr < 0 ? sr = Math.PI + sr : (sr = Math.PI - sr, Vr = -1, Pn = !0) : sr > 0 && (Vr = -1, Pn = !0), r.radius !== void 0 ? ea = r.radius : ea = n, Ir = sr / 2, En = Math.min(tr.len / 2, Ut.len / 2), i ? (jt = Math.abs(Math.cos(Ir) * ea / Math.sin(Ir)), jt > En ? (jt = En, kr = Math.abs(jt * Math.sin(Ir) / Math.cos(Ir))) : kr = ea) : (jt = Math.min(En, ea), kr = Math.abs(jt * Math.sin(Ir) / Math.cos(Ir))), vs = r.x + Ut.nx * jt, hs = r.y + Ut.ny * jt, us = vs - Ut.ny * kr * Vr, fs = hs + Ut.nx * kr * Vr, Wv = r.x + tr.nx * jt, Xv = r.y + tr.ny * jt, ju = r;
};
function Kv(t, e) {
  e.radius === 0 ? t.lineTo(e.cx, e.cy) : t.arc(e.cx, e.cy, e.radius, e.startAngle, e.endAngle, e.counterClockwise);
}
function zs(t, e, r, a) {
  var n = arguments.length > 4 && arguments[4] !== void 0 ? arguments[4] : !0;
  return a === 0 || e.radius === 0 ? {
    cx: e.x,
    cy: e.y,
    radius: 0,
    startX: e.x,
    startY: e.y,
    stopX: e.x,
    stopY: e.y,
    startAngle: void 0,
    endAngle: void 0,
    counterClockwise: void 0
  } : (Ay(t, e, r, a, n), {
    cx: us,
    cy: fs,
    radius: kr,
    startX: Wv,
    startY: Xv,
    stopX: vs,
    stopY: hs,
    startAngle: tr.ang + Math.PI / 2 * Vr,
    endAngle: Ut.ang - Math.PI / 2 * Vr,
    counterClockwise: Pn
  });
}
var $a = 0.01, Dy = Math.sqrt(2 * $a), Lt = {};
Lt.findMidptPtsEtc = function(t, e) {
  var r = e.posPts, a = e.intersectionPts, n = e.vectorNormInverse, i, o = t.pstyle("source-endpoint"), s = t.pstyle("target-endpoint"), l = o.units != null && s.units != null, u = function(x, S, T, M) {
    var O = M - S, P = T - x, B = Math.sqrt(P * P + O * O);
    return {
      x: -O / B,
      y: P / B
    };
  }, f = t.pstyle("edge-distances").value;
  switch (f) {
    case "node-position":
      i = r;
      break;
    case "intersection":
      i = a;
      break;
    case "endpoints": {
      if (l) {
        var v = this.manualEndptToPx(t.source()[0], o), d = ht(v, 2), h = d[0], c = d[1], p = this.manualEndptToPx(t.target()[0], s), y = ht(p, 2), g = y[0], b = y[1], m = {
          x1: h,
          y1: c,
          x2: g,
          y2: b
        };
        n = u(h, c, g, b), i = m;
      } else
        Ze("Edge ".concat(t.id(), " has edge-distances:endpoints specified without manual endpoints specified via source-endpoint and target-endpoint.  Falling back on edge-distances:intersection (default).")), i = a;
      break;
    }
  }
  return {
    midptPts: i,
    vectorNormInverse: n
  };
};
Lt.findHaystackPoints = function(t) {
  for (var e = 0; e < t.length; e++) {
    var r = t[e], a = r._private, n = a.rscratch;
    if (!n.haystack) {
      var i = Math.random() * 2 * Math.PI;
      n.source = {
        x: Math.cos(i),
        y: Math.sin(i)
      }, i = Math.random() * 2 * Math.PI, n.target = {
        x: Math.cos(i),
        y: Math.sin(i)
      };
    }
    var o = a.source, s = a.target, l = o.position(), u = s.position(), f = o.width(), v = s.width(), d = o.height(), h = s.height(), c = r.pstyle("haystack-radius").value, p = c / 2;
    n.haystackPts = n.allpts = [n.source.x * f * p + l.x, n.source.y * d * p + l.y, n.target.x * v * p + u.x, n.target.y * h * p + u.y], n.midX = (n.allpts[0] + n.allpts[2]) / 2, n.midY = (n.allpts[1] + n.allpts[3]) / 2, n.edgeType = "haystack", n.haystack = !0, this.storeEdgeProjections(r), this.calculateArrowAngles(r), this.recalculateEdgeLabelProjections(r), this.calculateLabelAngles(r);
  }
};
Lt.findSegmentsPoints = function(t, e) {
  var r = t._private.rscratch, a = t.pstyle("segment-weights"), n = t.pstyle("segment-distances"), i = t.pstyle("segment-radii"), o = t.pstyle("radius-type"), s = Math.min(a.pfValue.length, n.pfValue.length), l = i.pfValue[i.pfValue.length - 1], u = o.pfValue[o.pfValue.length - 1];
  r.edgeType = "segments", r.segpts = [], r.radii = [], r.isArcRadius = [];
  for (var f = 0; f < s; f++) {
    var v = a.pfValue[f], d = n.pfValue[f], h = 1 - v, c = v, p = this.findMidptPtsEtc(t, e), y = p.midptPts, g = p.vectorNormInverse, b = {
      x: y.x1 * h + y.x2 * c,
      y: y.y1 * h + y.y2 * c
    };
    r.segpts.push(b.x + g.x * d, b.y + g.y * d), r.radii.push(i.pfValue[f] !== void 0 ? i.pfValue[f] : l), r.isArcRadius.push((o.pfValue[f] !== void 0 ? o.pfValue[f] : u) === "arc-radius");
  }
};
Lt.findLoopPoints = function(t, e, r, a) {
  var n = t._private.rscratch, i = e.dirCounts, o = e.srcPos, s = t.pstyle("control-point-distances"), l = s ? s.pfValue[0] : void 0, u = t.pstyle("loop-direction").pfValue, f = t.pstyle("loop-sweep").pfValue, v = t.pstyle("control-point-step-size").pfValue;
  n.edgeType = "self";
  var d = r, h = v;
  a && (d = 0, h = l);
  var c = u - Math.PI / 2, p = c - f / 2, y = c + f / 2, g = u + "_" + f;
  d = i[g] === void 0 ? i[g] = 0 : ++i[g], n.ctrlpts = [o.x + Math.cos(p) * 1.4 * h * (d / 3 + 1), o.y + Math.sin(p) * 1.4 * h * (d / 3 + 1), o.x + Math.cos(y) * 1.4 * h * (d / 3 + 1), o.y + Math.sin(y) * 1.4 * h * (d / 3 + 1)];
};
Lt.findCompoundLoopPoints = function(t, e, r, a) {
  var n = t._private.rscratch;
  n.edgeType = "compound";
  var i = e.srcPos, o = e.tgtPos, s = e.srcW, l = e.srcH, u = e.tgtW, f = e.tgtH, v = t.pstyle("control-point-step-size").pfValue, d = t.pstyle("control-point-distances"), h = d ? d.pfValue[0] : void 0, c = r, p = v;
  a && (c = 0, p = h);
  var y = 50, g = {
    x: i.x - s / 2,
    y: i.y - l / 2
  }, b = {
    x: o.x - u / 2,
    y: o.y - f / 2
  }, m = {
    x: Math.min(g.x, b.x),
    y: Math.min(g.y, b.y)
  }, w = 0.5, x = Math.max(w, Math.log(s * $a)), S = Math.max(w, Math.log(u * $a));
  n.ctrlpts = [m.x, m.y - (1 + Math.pow(y, 1.12) / 100) * p * (c / 3 + 1) * x, m.x - (1 + Math.pow(y, 1.12) / 100) * p * (c / 3 + 1) * S, m.y];
};
Lt.findStraightEdgePoints = function(t) {
  t._private.rscratch.edgeType = "straight";
};
Lt.findBezierPoints = function(t, e, r, a, n) {
  var i = t._private.rscratch, o = t.pstyle("control-point-step-size").pfValue, s = t.pstyle("control-point-distances"), l = t.pstyle("control-point-weights"), u = s && l ? Math.min(s.value.length, l.value.length) : 1, f = s ? s.pfValue[0] : void 0, v = l.value[0], d = a;
  i.edgeType = d ? "multibezier" : "bezier", i.ctrlpts = [];
  for (var h = 0; h < u; h++) {
    var c = (0.5 - e.eles.length / 2 + r) * o * (n ? -1 : 1), p = void 0, y = Yn(c);
    d && (f = s ? s.pfValue[h] : o, v = l.value[h]), a ? p = f : p = f !== void 0 ? y * f : void 0;
    var g = p !== void 0 ? p : c, b = 1 - v, m = v, w = this.findMidptPtsEtc(t, e), x = w.midptPts, S = w.vectorNormInverse, T = {
      x: x.x1 * b + x.x2 * m,
      y: x.y1 * b + x.y2 * m
    };
    i.ctrlpts.push(T.x + S.x * g, T.y + S.y * g);
  }
};
Lt.findTaxiPoints = function(t, e) {
  var r = t._private.rscratch;
  r.edgeType = "segments";
  var a = "vertical", n = "horizontal", i = "leftward", o = "rightward", s = "downward", l = "upward", u = "auto", f = e.posPts, v = e.srcW, d = e.srcH, h = e.tgtW, c = e.tgtH, p = t.pstyle("edge-distances").value, y = p !== "node-position", g = t.pstyle("taxi-direction").value, b = g, m = t.pstyle("taxi-turn"), w = m.units === "%", x = m.pfValue, S = x < 0, T = t.pstyle("taxi-turn-min-distance").pfValue, M = y ? (v + h) / 2 : 0, O = y ? (d + c) / 2 : 0, P = f.x2 - f.x1, B = f.y2 - f.y1, R = function($, N) {
    return $ > 0 ? Math.max($ - N, 0) : Math.min($ + N, 0);
  }, I = R(P, M), E = R(B, O), C = function($, N, q, _) {
    if (!y)
      return ($ + N) / 2;
    var Q = Yn(N - $), J = $ + Q * q / 2, oe = N - Q * _ / 2;
    return Q * (oe - J) >= 0 ? (J + oe) / 2 : ($ + N) / 2;
  }, A = !1;
  b === u ? g = Math.abs(I) > Math.abs(E) ? n : a : b === l || b === s ? (g = a, A = !0) : (b === i || b === o) && (g = n, A = !0);
  var D = g === a, L = D ? E : I, z = D ? B : P, F = Yn(z), k = !1;
  !(A && (w || S)) && (b === s && z < 0 || b === l && z > 0 || b === i && z > 0 || b === o && z < 0) && (F *= -1, L = F * Math.abs(L), k = !0);
  var U;
  if (w) {
    var Y = x < 0 ? 1 + x : x;
    U = Y * L;
  } else {
    var Z = x < 0 ? L : 0;
    U = Z + x * F;
  }
  var W = function($) {
    return Math.abs($) < T || Math.abs($) >= Math.abs(L);
  }, X = W(U), ee = W(Math.abs(L) - Math.abs(U)), re = X || ee;
  if (re && !k)
    if (D) {
      var V = Math.abs(z) <= d / 2, G = Math.abs(P) <= h / 2;
      if (V) {
        var H = C(f.x1, f.x2, v, h), K = f.y1, te = f.y2;
        r.segpts = [H, K, H, te];
      } else if (G) {
        var ae = C(f.y1, f.y2, d, c), me = f.x1, Ae = f.x2;
        r.segpts = [me, ae, Ae, ae];
      } else
        r.segpts = [f.x1, f.y2];
    } else {
      var pe = Math.abs(z) <= v / 2, le = Math.abs(B) <= c / 2;
      if (pe) {
        var ve = C(f.y1, f.y2, d, c), ue = f.x1, ye = f.x2;
        r.segpts = [ue, ve, ye, ve];
      } else if (le) {
        var we = C(f.x1, f.x2, v, h), be = f.y1, Ce = f.y2;
        r.segpts = [we, be, we, Ce];
      } else
        r.segpts = [f.x2, f.y1];
    }
  else if (D) {
    var Le = f.y1 + U + (y ? d / 2 * F : 0), Be = f.x1, Ve = f.x2;
    r.segpts = [Be, Le, Ve, Le];
  } else {
    var ze = f.x1 + U + (y ? v / 2 * F : 0), Fe = f.y1, Re = f.y2;
    r.segpts = [ze, Fe, ze, Re];
  }
  if (r.isRound) {
    var Se = t.pstyle("taxi-radius").value, ne = t.pstyle("radius-type").value[0] === "arc-radius";
    r.radii = new Array(r.segpts.length / 2).fill(Se), r.isArcRadius = new Array(r.segpts.length / 2).fill(ne);
  }
};
Lt.tryToCorrectInvalidPoints = function(t, e) {
  var r = t._private.rscratch;
  if (r.edgeType === "bezier") {
    var a = e.srcPos, n = e.tgtPos, i = e.srcW, o = e.srcH, s = e.tgtW, l = e.tgtH, u = e.srcShape, f = e.tgtShape, v = e.srcCornerRadius, d = e.tgtCornerRadius, h = e.srcRs, c = e.tgtRs, p = !Te(r.startX) || !Te(r.startY), y = !Te(r.arrowStartX) || !Te(r.arrowStartY), g = !Te(r.endX) || !Te(r.endY), b = !Te(r.arrowEndX) || !Te(r.arrowEndY), m = 3, w = t.pstyle("width").pfValue, x = m * this.getArrowWidth(w, qt(t, "source")) * this.arrowShapeWidth, S = m * this.getArrowWidth(w, qt(t, "target")) * this.arrowShapeWidth, T = qr({
      x: r.ctrlpts[0],
      y: r.ctrlpts[1]
    }, {
      x: r.startX,
      y: r.startY
    }), M = T < x, O = !1;
    if (p || y || M) {
      O = !0;
      var P = {
        // delta
        x: r.ctrlpts[0] - a.x,
        y: r.ctrlpts[1] - a.y
      }, B = Math.sqrt(P.x * P.x + P.y * P.y), R = {
        // normalised delta
        x: P.x / B,
        y: P.y / B
      }, I = Math.max(i, o), E = {
        // *2 radius guarantees outside shape
        x: r.ctrlpts[0] + R.x * 2 * I,
        y: r.ctrlpts[1] + R.y * 2 * I
      }, C = u.intersectLine(a.x, a.y, i, o, E.x, E.y, 0, v, h);
      M ? (r.ctrlpts[0] = r.ctrlpts[0] + R.x * (x - T), r.ctrlpts[1] = r.ctrlpts[1] + R.y * (x - T)) : (r.ctrlpts[0] = C[0] + R.x * x, r.ctrlpts[1] = C[1] + R.y * x);
    }
    var A = qr({
      x: r.ctrlpts[0],
      y: r.ctrlpts[1]
    }, {
      x: r.endX,
      y: r.endY
    }), D = A < S;
    if (g || b || D) {
      O = !0;
      var L = {
        // delta
        x: r.ctrlpts[0] - n.x,
        y: r.ctrlpts[1] - n.y
      }, z = Math.sqrt(L.x * L.x + L.y * L.y), F = {
        // normalised delta
        x: L.x / z,
        y: L.y / z
      }, k = Math.max(i, o), U = {
        // *2 radius guarantees outside shape
        x: r.ctrlpts[0] + F.x * 2 * k,
        y: r.ctrlpts[1] + F.y * 2 * k
      }, Y = f.intersectLine(n.x, n.y, s, l, U.x, U.y, 0, d, c);
      D ? (r.ctrlpts[0] = r.ctrlpts[0] + F.x * (S - A), r.ctrlpts[1] = r.ctrlpts[1] + F.y * (S - A)) : (r.ctrlpts[0] = Y[0] + F.x * S, r.ctrlpts[1] = Y[1] + F.y * S);
    }
    O && this.findEndpoints(t);
  }
};
Lt.storeAllpts = function(t) {
  var e = t._private.rscratch;
  if (e.edgeType === "multibezier" || e.edgeType === "bezier" || e.edgeType === "self" || e.edgeType === "compound") {
    e.allpts = [], e.allpts.push(e.startX, e.startY);
    for (var r = 0; r + 1 < e.ctrlpts.length; r += 2)
      e.allpts.push(e.ctrlpts[r], e.ctrlpts[r + 1]), r + 3 < e.ctrlpts.length && e.allpts.push((e.ctrlpts[r] + e.ctrlpts[r + 2]) / 2, (e.ctrlpts[r + 1] + e.ctrlpts[r + 3]) / 2);
    e.allpts.push(e.endX, e.endY);
    var a, n;
    e.ctrlpts.length / 2 % 2 === 0 ? (a = e.allpts.length / 2 - 1, e.midX = e.allpts[a], e.midY = e.allpts[a + 1]) : (a = e.allpts.length / 2 - 3, n = 0.5, e.midX = yt(e.allpts[a], e.allpts[a + 2], e.allpts[a + 4], n), e.midY = yt(e.allpts[a + 1], e.allpts[a + 3], e.allpts[a + 5], n));
  } else if (e.edgeType === "straight")
    e.allpts = [e.startX, e.startY, e.endX, e.endY], e.midX = (e.startX + e.endX + e.arrowStartX + e.arrowEndX) / 4, e.midY = (e.startY + e.endY + e.arrowStartY + e.arrowEndY) / 4;
  else if (e.edgeType === "segments") {
    if (e.allpts = [], e.allpts.push(e.startX, e.startY), e.allpts.push.apply(e.allpts, e.segpts), e.allpts.push(e.endX, e.endY), e.isRound) {
      e.roundCorners = [];
      for (var i = 2; i + 3 < e.allpts.length; i += 2) {
        var o = e.radii[i / 2 - 1], s = e.isArcRadius[i / 2 - 1];
        e.roundCorners.push(zs({
          x: e.allpts[i - 2],
          y: e.allpts[i - 1]
        }, {
          x: e.allpts[i],
          y: e.allpts[i + 1],
          radius: o
        }, {
          x: e.allpts[i + 2],
          y: e.allpts[i + 3]
        }, o, s));
      }
    }
    if (e.segpts.length % 4 === 0) {
      var l = e.segpts.length / 2, u = l - 2;
      e.midX = (e.segpts[u] + e.segpts[l]) / 2, e.midY = (e.segpts[u + 1] + e.segpts[l + 1]) / 2;
    } else {
      var f = e.segpts.length / 2 - 1;
      if (!e.isRound)
        e.midX = e.segpts[f], e.midY = e.segpts[f + 1];
      else {
        var v = {
          x: e.segpts[f],
          y: e.segpts[f + 1]
        }, d = e.roundCorners[f / 2];
        if (d.radius === 0) {
          var h = {
            x: e.segpts[f + 2],
            y: e.segpts[f + 3]
          };
          e.midX = v.x, e.midY = v.y, e.midVector = [v.y - h.y, h.x - v.x];
        } else {
          var c = [v.x - d.cx, v.y - d.cy], p = d.radius / Math.sqrt(Math.pow(c[0], 2) + Math.pow(c[1], 2));
          c = c.map(function(y) {
            return y * p;
          }), e.midX = d.cx + c[0], e.midY = d.cy + c[1], e.midVector = c;
        }
      }
    }
  }
};
Lt.checkForInvalidEdgeWarning = function(t) {
  var e = t[0]._private.rscratch;
  e.nodesOverlap || Te(e.startX) && Te(e.startY) && Te(e.endX) && Te(e.endY) ? e.loggedErr = !1 : e.loggedErr || (e.loggedErr = !0, Ze("Edge `" + t.id() + "` has invalid endpoints and so it is impossible to draw.  Adjust your edge style (e.g. control points) accordingly or use an alternative edge type.  This is expected behaviour when the source node and the target node overlap."));
};
Lt.findEdgeControlPoints = function(t) {
  var e = this;
  if (!(!t || t.length === 0)) {
    for (var r = this, a = r.cy, n = a.hasCompoundNodes(), i = new lr(), o = function(O, P) {
      return [].concat(zn(O), [P ? 1 : 0]).join("-");
    }, s = [], l = [], u = 0; u < t.length; u++) {
      var f = t[u], v = f._private, d = f.pstyle("curve-style").value;
      if (!(f.removed() || !f.takesUpSpace())) {
        if (d === "haystack") {
          l.push(f);
          continue;
        }
        var h = d === "unbundled-bezier" || br(d, "segments") || d === "straight" || d === "straight-triangle" || br(d, "taxi"), c = d === "unbundled-bezier" || d === "bezier", p = v.source, y = v.target, g = p.poolIndex(), b = y.poolIndex(), m = [g, b].sort(), w = o(m, h), x = i.get(w);
        x == null && (x = {
          eles: []
        }, s.push({
          pairId: m,
          edgeIsUnbundled: h
        }), i.set(w, x)), x.eles.push(f), h && (x.hasUnbundled = !0), c && (x.hasBezier = !0);
      }
    }
    for (var S = function() {
      var O = s[T], P = O.pairId, B = O.edgeIsUnbundled, R = o(P, B), I = i.get(R), E;
      if (!I.hasUnbundled) {
        var C = I.eles[0].parallelEdges().filter(function(Se) {
          return Se.isBundledBezier();
        });
        Cs(I.eles), C.forEach(function(Se) {
          return I.eles.push(Se);
        }), I.eles.sort(function(Se, ne) {
          return Se.poolIndex() - ne.poolIndex();
        });
      }
      var A = I.eles[0], D = A.source(), L = A.target();
      if (D.poolIndex() > L.poolIndex()) {
        var z = D;
        D = L, L = z;
      }
      var F = I.srcPos = D.position(), k = I.tgtPos = L.position(), U = I.srcW = D.outerWidth(), Y = I.srcH = D.outerHeight(), Z = I.tgtW = L.outerWidth(), W = I.tgtH = L.outerHeight(), X = I.srcShape = r.nodeShapes[e.getNodeShape(D)], ee = I.tgtShape = r.nodeShapes[e.getNodeShape(L)], re = I.srcCornerRadius = D.pstyle("corner-radius").value === "auto" ? "auto" : D.pstyle("corner-radius").pfValue, V = I.tgtCornerRadius = L.pstyle("corner-radius").value === "auto" ? "auto" : L.pstyle("corner-radius").pfValue, G = I.tgtRs = L._private.rscratch, H = I.srcRs = D._private.rscratch;
      I.dirCounts = {
        north: 0,
        west: 0,
        south: 0,
        east: 0,
        northwest: 0,
        southwest: 0,
        northeast: 0,
        southeast: 0
      };
      for (var K = 0; K < I.eles.length; K++) {
        var te = I.eles[K], ae = te[0]._private.rscratch, me = te.pstyle("curve-style").value, Ae = me === "unbundled-bezier" || br(me, "segments") || br(me, "taxi"), pe = !D.same(te.source());
        if (!I.calculatedIntersection && D !== L && (I.hasBezier || I.hasUnbundled)) {
          I.calculatedIntersection = !0;
          var le = X.intersectLine(F.x, F.y, U, Y, k.x, k.y, 0, re, H), ve = I.srcIntn = le, ue = ee.intersectLine(k.x, k.y, Z, W, F.x, F.y, 0, V, G), ye = I.tgtIntn = ue, we = I.intersectionPts = {
            x1: le[0],
            x2: ue[0],
            y1: le[1],
            y2: ue[1]
          }, be = I.posPts = {
            x1: F.x,
            x2: k.x,
            y1: F.y,
            y2: k.y
          }, Ce = ue[1] - le[1], Le = ue[0] - le[0], Be = Math.sqrt(Le * Le + Ce * Ce);
          Te(Be) && Be >= Dy || (Be = Math.sqrt(Math.max(Le * Le, $a) + Math.max(Ce * Ce, $a)));
          var Ve = I.vector = {
            x: Le,
            y: Ce
          }, ze = I.vectorNorm = {
            x: Ve.x / Be,
            y: Ve.y / Be
          }, Fe = {
            x: -ze.y,
            y: ze.x
          };
          I.nodesOverlap = !Te(Be) || ee.checkPoint(le[0], le[1], 0, Z, W, k.x, k.y, V, G) || X.checkPoint(ue[0], ue[1], 0, U, Y, F.x, F.y, re, H), I.vectorNormInverse = Fe, E = {
            nodesOverlap: I.nodesOverlap,
            dirCounts: I.dirCounts,
            calculatedIntersection: !0,
            hasBezier: I.hasBezier,
            hasUnbundled: I.hasUnbundled,
            eles: I.eles,
            srcPos: k,
            srcRs: G,
            tgtPos: F,
            tgtRs: H,
            srcW: Z,
            srcH: W,
            tgtW: U,
            tgtH: Y,
            srcIntn: ye,
            tgtIntn: ve,
            srcShape: ee,
            tgtShape: X,
            posPts: {
              x1: be.x2,
              y1: be.y2,
              x2: be.x1,
              y2: be.y1
            },
            intersectionPts: {
              x1: we.x2,
              y1: we.y2,
              x2: we.x1,
              y2: we.y1
            },
            vector: {
              x: -Ve.x,
              y: -Ve.y
            },
            vectorNorm: {
              x: -ze.x,
              y: -ze.y
            },
            vectorNormInverse: {
              x: -Fe.x,
              y: -Fe.y
            }
          };
        }
        var Re = pe ? E : I;
        ae.nodesOverlap = Re.nodesOverlap, ae.srcIntn = Re.srcIntn, ae.tgtIntn = Re.tgtIntn, ae.isRound = me.startsWith("round"), n && (D.isParent() || D.isChild() || L.isParent() || L.isChild()) && (D.parents().anySame(L) || L.parents().anySame(D) || D.same(L) && D.isParent()) ? e.findCompoundLoopPoints(te, Re, K, Ae) : D === L ? e.findLoopPoints(te, Re, K, Ae) : me.endsWith("segments") ? e.findSegmentsPoints(te, Re) : me.endsWith("taxi") ? e.findTaxiPoints(te, Re) : me === "straight" || !Ae && I.eles.length % 2 === 1 && K === Math.floor(I.eles.length / 2) ? e.findStraightEdgePoints(te) : e.findBezierPoints(te, Re, K, Ae, pe), e.findEndpoints(te), e.tryToCorrectInvalidPoints(te, Re), e.checkForInvalidEdgeWarning(te), e.storeAllpts(te), e.storeEdgeProjections(te), e.calculateArrowAngles(te), e.recalculateEdgeLabelProjections(te), e.calculateLabelAngles(te);
      }
    }, T = 0; T < s.length; T++)
      S();
    this.findHaystackPoints(l);
  }
};
function $v(t) {
  var e = [];
  if (t != null) {
    for (var r = 0; r < t.length; r += 2) {
      var a = t[r], n = t[r + 1];
      e.push({
        x: a,
        y: n
      });
    }
    return e;
  }
}
Lt.getSegmentPoints = function(t) {
  var e = t[0]._private.rscratch;
  this.recalculateRenderedStyle(t);
  var r = e.edgeType;
  if (r === "segments")
    return $v(e.segpts);
};
Lt.getControlPoints = function(t) {
  var e = t[0]._private.rscratch;
  this.recalculateRenderedStyle(t);
  var r = e.edgeType;
  if (r === "bezier" || r === "multibezier" || r === "self" || r === "compound")
    return $v(e.ctrlpts);
};
Lt.getEdgeMidpoint = function(t) {
  var e = t[0]._private.rscratch;
  return this.recalculateRenderedStyle(t), {
    x: e.midX,
    y: e.midY
  };
};
var nn = {};
nn.manualEndptToPx = function(t, e) {
  var r = this, a = t.position(), n = t.outerWidth(), i = t.outerHeight(), o = t._private.rscratch;
  if (e.value.length === 2) {
    var s = [e.pfValue[0], e.pfValue[1]];
    return e.units[0] === "%" && (s[0] = s[0] * n), e.units[1] === "%" && (s[1] = s[1] * i), s[0] += a.x, s[1] += a.y, s;
  } else {
    var l = e.pfValue[0];
    l = -Math.PI / 2 + l;
    var u = 2 * Math.max(n, i), f = [a.x + Math.cos(l) * u, a.y + Math.sin(l) * u];
    return r.nodeShapes[this.getNodeShape(t)].intersectLine(a.x, a.y, n, i, f[0], f[1], 0, t.pstyle("corner-radius").value === "auto" ? "auto" : t.pstyle("corner-radius").pfValue, o);
  }
};
nn.findEndpoints = function(t) {
  var e, r, a, n, i = this, o, s = t.source()[0], l = t.target()[0], u = s.position(), f = l.position(), v = t.pstyle("target-arrow-shape").value, d = t.pstyle("source-arrow-shape").value, h = t.pstyle("target-distance-from-node").pfValue, c = t.pstyle("source-distance-from-node").pfValue, p = s._private.rscratch, y = l._private.rscratch, g = t.pstyle("curve-style").value, b = t._private.rscratch, m = b.edgeType, w = br(g, "taxi"), x = m === "self" || m === "compound", S = m === "bezier" || m === "multibezier" || x, T = m !== "bezier", M = m === "straight" || m === "segments", O = m === "segments", P = S || T || M, B = x || w, R = t.pstyle("source-endpoint"), I = B ? "outside-to-node" : R.value, E = s.pstyle("corner-radius").value === "auto" ? "auto" : s.pstyle("corner-radius").pfValue, C = t.pstyle("target-endpoint"), A = B ? "outside-to-node" : C.value, D = l.pstyle("corner-radius").value === "auto" ? "auto" : l.pstyle("corner-radius").pfValue;
  b.srcManEndpt = R, b.tgtManEndpt = C;
  var L, z, F, k, U = (e = (C == null || (r = C.pfValue) === null || r === void 0 ? void 0 : r.length) === 2 ? C.pfValue : null) !== null && e !== void 0 ? e : [0, 0], Y = (a = (R == null || (n = R.pfValue) === null || n === void 0 ? void 0 : n.length) === 2 ? R.pfValue : null) !== null && a !== void 0 ? a : [0, 0];
  if (S) {
    var Z = [b.ctrlpts[0], b.ctrlpts[1]], W = T ? [b.ctrlpts[b.ctrlpts.length - 2], b.ctrlpts[b.ctrlpts.length - 1]] : Z;
    L = W, z = Z;
  } else if (M) {
    var X = O ? b.segpts.slice(0, 2) : [f.x + U[0], f.y + U[1]], ee = O ? b.segpts.slice(b.segpts.length - 2) : [u.x + Y[0], u.y + Y[1]];
    L = ee, z = X;
  }
  if (A === "inside-to-node")
    o = [f.x, f.y];
  else if (C.units)
    o = this.manualEndptToPx(l, C);
  else if (A === "outside-to-line")
    o = b.tgtIntn;
  else if (A === "outside-to-node" || A === "outside-to-node-or-label" ? F = L : (A === "outside-to-line" || A === "outside-to-line-or-label") && (F = [u.x, u.y]), o = i.nodeShapes[this.getNodeShape(l)].intersectLine(f.x, f.y, l.outerWidth(), l.outerHeight(), F[0], F[1], 0, D, y), A === "outside-to-node-or-label" || A === "outside-to-line-or-label") {
    var re = l._private.rscratch, V = re.labelWidth, G = re.labelHeight, H = re.labelX, K = re.labelY, te = V / 2, ae = G / 2, me = l.pstyle("text-valign").value;
    me = Ya(me), me === "top" ? K -= ae : me === "bottom" && (K += ae);
    var Ae = l.pstyle("text-halign").value;
    Ae = qa(Ae), Ae === "left" ? H -= te : Ae === "right" && (H += te);
    var pe = Ua(F[0], F[1], [H - te, K - ae, H + te, K - ae, H + te, K + ae, H - te, K + ae], f.x, f.y);
    if (pe.length > 0) {
      var le = u, ve = Fr(le, ia(o)), ue = Fr(le, ia(pe)), ye = ve;
      if (ue < ve && (o = pe, ye = ue), pe.length > 2) {
        var we = Fr(le, {
          x: pe[2],
          y: pe[3]
        });
        we < ye && (o = [pe[2], pe[3]]);
      }
    }
  }
  var be = dn(o, L, i.arrowShapes[v].spacing(t, "target") + h), Ce = dn(o, L, i.arrowShapes[v].gap(t, "target") + h);
  if (b.endX = Ce[0], b.endY = Ce[1], b.arrowEndX = be[0], b.arrowEndY = be[1], I === "inside-to-node")
    o = [u.x, u.y];
  else if (R.units)
    o = this.manualEndptToPx(s, R);
  else if (I === "outside-to-line")
    o = b.srcIntn;
  else if (I === "outside-to-node" || I === "outside-to-node-or-label" ? k = z : (I === "outside-to-line" || I === "outside-to-line-or-label") && (k = [f.x, f.y]), o = i.nodeShapes[this.getNodeShape(s)].intersectLine(u.x, u.y, s.outerWidth(), s.outerHeight(), k[0], k[1], 0, E, p), I === "outside-to-node-or-label" || I === "outside-to-line-or-label") {
    var Le = s._private.rscratch, Be = Le.labelWidth, Ve = Le.labelHeight, ze = Le.labelX, Fe = Le.labelY, Re = Be / 2, Se = Ve / 2, ne = s.pstyle("text-valign").value;
    ne = Ya(ne), ne === "top" ? Fe -= Se : ne === "bottom" && (Fe += Se);
    var ie = s.pstyle("text-halign").value;
    ie = qa(ie), ie === "left" ? ze -= Re : ie === "right" && (ze += Re);
    var $ = Ua(k[0], k[1], [ze - Re, Fe - Se, ze + Re, Fe - Se, ze + Re, Fe + Se, ze - Re, Fe + Se], u.x, u.y);
    if ($.length > 0) {
      var N = f, q = Fr(N, ia(o)), _ = Fr(N, ia($)), Q = q;
      if (_ < q && (o = [$[0], $[1]], Q = _), $.length > 2) {
        var J = Fr(N, {
          x: $[2],
          y: $[3]
        });
        J < Q && (o = [$[2], $[3]]);
      }
    }
  }
  var oe = dn(o, z, i.arrowShapes[d].spacing(t, "source") + c), j = dn(o, z, i.arrowShapes[d].gap(t, "source") + c);
  b.startX = j[0], b.startY = j[1], b.arrowStartX = oe[0], b.arrowStartY = oe[1], P && (!Te(b.startX) || !Te(b.startY) || !Te(b.endX) || !Te(b.endY) ? b.badLine = !0 : b.badLine = !1);
};
nn.getSourceEndpoint = function(t) {
  var e = t[0]._private.rscratch;
  return this.recalculateRenderedStyle(t), e.edgeType === "haystack" ? {
    x: e.haystackPts[0],
    y: e.haystackPts[1]
  } : {
    x: e.arrowStartX,
    y: e.arrowStartY
  };
};
nn.getTargetEndpoint = function(t) {
  var e = t[0]._private.rscratch;
  return this.recalculateRenderedStyle(t), e.edgeType === "haystack" ? {
    x: e.haystackPts[2],
    y: e.haystackPts[3]
  } : {
    x: e.arrowEndX,
    y: e.arrowEndY
  };
};
var Vs = {};
function Ly(t, e, r) {
  for (var a = function(u, f, v, d) {
    return yt(u, f, v, d);
  }, n = e._private, i = n.rstyle.bezierPts, o = 0; o < t.bezierProjPcts.length; o++) {
    var s = t.bezierProjPcts[o];
    i.push({
      x: a(r[0], r[2], r[4], s),
      y: a(r[1], r[3], r[5], s)
    });
  }
}
Vs.storeEdgeProjections = function(t) {
  var e = t._private, r = e.rscratch, a = r.edgeType;
  if (e.rstyle.bezierPts = null, e.rstyle.linePts = null, e.rstyle.haystackPts = null, a === "multibezier" || a === "bezier" || a === "self" || a === "compound") {
    e.rstyle.bezierPts = [];
    for (var n = 0; n + 5 < r.allpts.length; n += 4)
      Ly(this, t, r.allpts.slice(n, n + 6));
  } else if (a === "segments")
    for (var i = e.rstyle.linePts = [], n = 0; n + 1 < r.allpts.length; n += 2)
      i.push({
        x: r.allpts[n],
        y: r.allpts[n + 1]
      });
  else if (a === "haystack") {
    var o = r.haystackPts;
    e.rstyle.haystackPts = [{
      x: o[0],
      y: o[1]
    }, {
      x: o[2],
      y: o[3]
    }];
  }
  for (var s = t.pstyle("width").pfValue, l = e.rstyle.arrowWidths = e.rstyle.arrowWidths || {}, u = 0, f = 0; f < _n.length; f++) {
    var v = _n[f], d = qt(t, v);
    l[v] = this.getArrowWidth(s, d) * this.arrowShapeWidth, d > u && (u = d);
  }
  e.rstyle.arrowWidth = this.getArrowWidth(s, u) * this.arrowShapeWidth;
};
Vs.recalculateEdgeProjections = function(t) {
  this.findEdgeControlPoints(t);
};
var ir = {};
ir.recalculateNodeLabelProjection = function(t) {
  var e = t.pstyle("label").strValue;
  if (!Tr(e)) {
    var r, a, n = t._private, i = t.width(), o = t.height(), s = t.padding(), l = t.position(), u = t.pstyle("text-halign").strValue, f = t.pstyle("text-valign").strValue, v = n.rscratch, d = n.rstyle;
    switch (u) {
      case "left":
        r = l.x - i / 2 - s;
        break;
      case "left-inside":
        r = l.x - i / 2 + s;
        break;
      case "right":
        r = l.x + i / 2 + s;
        break;
      case "right-inside":
        r = l.x + i / 2 - s;
        break;
      default:
        r = l.x;
    }
    switch (f) {
      case "top":
        a = l.y - o / 2 - s;
        break;
      case "top-inside":
        a = l.y - o / 2 + s;
        break;
      case "bottom":
        a = l.y + o / 2 + s;
        break;
      case "bottom-inside":
        a = l.y + o / 2 - s;
        break;
      default:
        a = l.y;
    }
    v.labelX = r, v.labelY = a, d.labelX = r, d.labelY = a, this.calculateLabelAngles(t), this.applyLabelDimensions(t);
  }
};
var _v = function(e, r) {
  var a = Math.atan(r / e);
  return e === 0 && a < 0 && (a = a * -1), a;
}, Zv = function(e, r) {
  var a = r.x - e.x, n = r.y - e.y;
  return _v(a, n);
}, My = function(e, r, a, n) {
  var i = Ga(0, n - 1e-3, 1), o = Ga(0, n + 1e-3, 1), s = la(e, r, a, i), l = la(e, r, a, o);
  return Zv(s, l);
};
ir.recalculateEdgeLabelProjections = function(t) {
  var e, r = t._private, a = r.rscratch, n = this, i = {
    mid: t.pstyle("label").strValue,
    source: t.pstyle("source-label").strValue,
    target: t.pstyle("target-label").strValue
  };
  if (i.mid || i.source || i.target) {
    e = {
      x: a.midX,
      y: a.midY
    };
    var o = function(v, d, h) {
      rr(r.rscratch, v, d, h), rr(r.rstyle, v, d, h);
    };
    o("labelX", null, e.x), o("labelY", null, e.y);
    var s = _v(a.midDispX, a.midDispY);
    o("labelAutoAngle", null, s);
    var l = function() {
      if (l.cache)
        return l.cache;
      for (var v = [], d = 0; d + 5 < a.allpts.length; d += 4) {
        var h = {
          x: a.allpts[d],
          y: a.allpts[d + 1]
        }, c = {
          x: a.allpts[d + 2],
          y: a.allpts[d + 3]
        }, p = {
          x: a.allpts[d + 4],
          y: a.allpts[d + 5]
        };
        v.push({
          p0: h,
          p1: c,
          p2: p,
          startDist: 0,
          length: 0,
          segments: []
        });
      }
      var y = r.rstyle.bezierPts, g = n.bezierProjPcts.length;
      function b(T, M, O, P, B) {
        var R = qr(M, O), I = T.segments[T.segments.length - 1], E = {
          p0: M,
          p1: O,
          t0: P,
          t1: B,
          startDist: I ? I.startDist + I.length : 0,
          length: R
        };
        T.segments.push(E), T.length += R;
      }
      for (var m = 0; m < v.length; m++) {
        var w = v[m], x = v[m - 1];
        x && (w.startDist = x.startDist + x.length), b(w, w.p0, y[m * g], 0, n.bezierProjPcts[0]);
        for (var S = 0; S < g - 1; S++)
          b(w, y[m * g + S], y[m * g + S + 1], n.bezierProjPcts[S], n.bezierProjPcts[S + 1]);
        b(w, y[m * g + g - 1], w.p2, n.bezierProjPcts[g - 1], 1);
      }
      return l.cache = v;
    }, u = function(v) {
      var d, h = v === "source";
      if (i[v]) {
        var c = t.pstyle(v + "-text-offset").pfValue;
        switch (a.edgeType) {
          case "self":
          case "compound":
          case "bezier":
          case "multibezier": {
            for (var p = l(), y, g = 0, b = 0, m = 0; m < p.length; m++) {
              for (var w = p[h ? m : p.length - 1 - m], x = 0; x < w.segments.length; x++) {
                var S = w.segments[h ? x : w.segments.length - 1 - x], T = m === p.length - 1 && x === w.segments.length - 1;
                if (g = b, b += S.length, b >= c || T) {
                  y = {
                    cp: w,
                    segment: S
                  };
                  break;
                }
              }
              if (y)
                break;
            }
            var M = y.cp, O = y.segment, P = (c - g) / O.length, B = O.t1 - O.t0, R = h ? O.t0 + B * P : O.t1 - B * P;
            R = Ga(0, R, 1), e = la(M.p0, M.p1, M.p2, R), d = My(M.p0, M.p1, M.p2, R);
            break;
          }
          case "straight":
          case "segments":
          case "haystack": {
            for (var I = 0, E, C, A, D, L = a.allpts.length, z = 0; z + 3 < L && (h ? (A = {
              x: a.allpts[z],
              y: a.allpts[z + 1]
            }, D = {
              x: a.allpts[z + 2],
              y: a.allpts[z + 3]
            }) : (A = {
              x: a.allpts[L - 2 - z],
              y: a.allpts[L - 1 - z]
            }, D = {
              x: a.allpts[L - 4 - z],
              y: a.allpts[L - 3 - z]
            }), E = qr(A, D), C = I, I += E, !(I >= c)); z += 2)
              ;
            var F = c - C, k = F / E;
            k = Ga(0, k, 1), e = Kc(A, D, k), d = Zv(A, D);
            break;
          }
        }
        o("labelX", v, e.x), o("labelY", v, e.y), o("labelAutoAngle", v, d);
      }
    };
    u("source"), u("target"), this.applyLabelDimensions(t);
  }
};
ir.applyLabelDimensions = function(t) {
  this.applyPrefixedLabelDimensions(t), t.isEdge() && (this.applyPrefixedLabelDimensions(t, "source"), this.applyPrefixedLabelDimensions(t, "target"));
};
ir.applyPrefixedLabelDimensions = function(t, e) {
  var r = t._private, a = this.getLabelText(t, e), n = Hr(a, t._private.labelDimsKey);
  if (Ct(r.rscratch, "prefixedLabelDimsKey", e) !== n) {
    rr(r.rscratch, "prefixedLabelDimsKey", e, n);
    var i = this.calculateLabelDimensions(t, a), o = t.pstyle("line-height").pfValue, s = t.pstyle("font-size").pfValue, l = t.pstyle("text-wrap").strValue, u = Ct(r.rscratch, "labelWrapCachedLines", e) || [], f = l !== "wrap" ? 1 : Math.max(u.length, 1), v = s * o, d = i.width, h = i.height + (f - 1) * (o - 1) * s;
    rr(r.rstyle, "labelWidth", e, d), rr(r.rscratch, "labelWidth", e, d), rr(r.rstyle, "labelHeight", e, h), rr(r.rscratch, "labelHeight", e, h), rr(r.rscratch, "labelLineHeight", e, v), rr(r.rscratch, "labelActualDescent", e, i.labelActualDescent);
  }
};
ir.getLabelText = function(t, e) {
  var r = t._private, a = e ? e + "-" : "", n = t.pstyle(a + "label").strValue, i = t.pstyle("text-transform").value, o = function(Y, Z) {
    return Z ? (rr(r.rscratch, Y, e, Z), Z) : Ct(r.rscratch, Y, e);
  };
  if (!n)
    return "";
  i == "none" || (i == "uppercase" ? n = n.toUpperCase() : i == "lowercase" && (n = n.toLowerCase()));
  var s = t.pstyle("text-wrap").value;
  if (s === "wrap") {
    var l = o("labelKey");
    if (l != null && o("labelWrapKey") === l)
      return o("labelWrapCachedText");
    for (var u = "​", f = n.split(`
`), v = t.pstyle("text-max-width").pfValue, d = t.pstyle("text-overflow-wrap").value, h = d === "anywhere", c = [], p = /[\s\u200b]+|$/g, y = 0; y < f.length; y++) {
      var g = f[y], b = this.calculateLabelDimensions(t, g), m = b.width;
      if (h) {
        var w = g.split("").join(u);
        g = w;
      }
      if (m > v) {
        var x = g.matchAll(p), S = "", T = 0, M = kt(x), O;
        try {
          for (M.s(); !(O = M.n()).done; ) {
            var P = O.value, B = P[0], R = g.substring(T, P.index);
            T = P.index + B.length;
            var I = S.length === 0 ? R : S + R + B, E = this.calculateLabelDimensions(t, I), C = E.width;
            C <= v ? S += R + B : (S && c.push(S), S = R + B);
          }
        } catch (U) {
          M.e(U);
        } finally {
          M.f();
        }
        S.match(/^[\s\u200b]+$/) || c.push(S);
      } else
        c.push(g);
    }
    o("labelWrapCachedLines", c), n = o("labelWrapCachedText", c.join(`
`)), o("labelWrapKey", l);
  } else if (s === "ellipsis") {
    var A = t.pstyle("text-max-width").pfValue, D = "", L = "…", z = !1;
    if (this.calculateLabelDimensions(t, n).width < A)
      return n;
    for (var F = 0; F < n.length; F++) {
      var k = this.calculateLabelDimensions(t, D + n[F] + L).width;
      if (k > A)
        break;
      D += n[F], F === n.length - 1 && (z = !0);
    }
    return z || (D += L), D;
  }
  return n;
};
ir.getLabelJustification = function(t) {
  var e = t.pstyle("text-justification").strValue, r = t.pstyle("text-halign").strValue;
  return e === "auto" ? t.isNode() ? hp(r) : "center" : e;
};
ir.calculateLabelDimensions = function(t, e) {
  var r = this, a = r.cy.window(), n = a.document, i = 0, o = t.pstyle("font-style").strValue, s = t.pstyle("font-size").pfValue, l = t.pstyle("font-family").strValue, u = t.pstyle("font-weight").strValue, f = t.pstyle("text-metrics").strValue || "font", v = this.labelCalcCanvas, d = this.labelCalcCanvasContext;
  if (!v) {
    v = this.labelCalcCanvas = n.createElement("canvas"), d = this.labelCalcCanvasContext = v.getContext("2d");
    var h = v.style;
    h.position = "absolute", h.left = "-9999px", h.top = "-9999px", h.zIndex = "-1", h.visibility = "hidden", h.pointerEvents = "none";
  }
  d.font = "".concat(o, " ").concat(u, " ").concat(s, "px ").concat(l);
  for (var c = 0, p = 0, y = e.split(`
`), g = y.length, b = 0, m = 0, w = 0; w < g; w++) {
    var x = y[w], S = d.measureText(x), T = Math.ceil(S.width), M = s;
    f === "glyph" && (w === 0 && (m = S.actualBoundingBoxAscent), w === g - 1 && (b = S.actualBoundingBoxDescent)), c = Math.max(T, c), p += M;
  }
  return f === "glyph" && (p -= s - m - b), c += i, p += i, {
    width: c,
    height: p,
    labelActualAscent: m,
    labelActualDescent: b
  };
};
ir.calculateLabelAngle = function(t, e) {
  var r = t._private, a = r.rscratch, n = t.isEdge(), i = e ? e + "-" : "", o = t.pstyle(i + "text-rotation"), s = o.strValue;
  return s === "none" ? 0 : n && s === "autorotate" ? a.labelAutoAngle : s === "autorotate" ? 0 : o.pfValue;
};
ir.calculateLabelAngles = function(t) {
  var e = this, r = t.isEdge(), a = t._private, n = a.rscratch;
  n.labelAngle = e.calculateLabelAngle(t), r && (n.sourceLabelAngle = e.calculateLabelAngle(t, "source"), n.targetLabelAngle = e.calculateLabelAngle(t, "target"));
};
var Qv = {}, tf = 28, rf = !1;
Qv.getNodeShape = function(t) {
  var e = this, r = t.pstyle("shape").value;
  if (r === "cutrectangle" && (t.width() < tf || t.height() < tf))
    return rf || (Ze("The `cutrectangle` node shape can not be used at small sizes so `rectangle` is used instead"), rf = !0), "rectangle";
  if (t.isParent())
    return r === "rectangle" || r === "roundrectangle" || r === "round-rectangle" || r === "cutrectangle" || r === "cut-rectangle" || r === "barrel" ? r : "rectangle";
  if (r === "polygon") {
    var a = t.pstyle("shape-polygon-points").value;
    return e.nodeShapes.makePolygon(a).name;
  }
  return r;
};
var mi = {};
mi.registerCalculationListeners = function() {
  var t = this.cy, e = t.collection(), r = this, a = function(o) {
    var s = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : !0;
    if (e.merge(o), s)
      for (var l = 0; l < o.length; l++) {
        var u = o[l], f = u._private, v = f.rstyle;
        v.clean = !1, v.cleanConnected = !1;
      }
  };
  r.binder(t).on("bounds.* dirty.*", function(o) {
    var s = o.target;
    a(s);
  }).on("style.* background.*", function(o) {
    var s = o.target;
    a(s, !1);
  });
  var n = function(o) {
    if (o) {
      var s = r.onUpdateEleCalcsFns;
      e.cleanStyle();
      for (var l = 0; l < e.length; l++) {
        var u = e[l], f = u._private.rstyle;
        u.isNode() && !f.cleanConnected && (a(u.connectedEdges()), f.cleanConnected = !0);
      }
      if (s)
        for (var v = 0; v < s.length; v++) {
          var d = s[v];
          d(o, e);
        }
      var h = e;
      e = t.collection(), r.recalculateRenderedStyle(h);
    }
  };
  r.flushRenderedStyleQueue = function() {
    n(!0);
  }, r.beforeRender(n, r.beforeRenderPriorities.eleCalcs);
};
mi.onUpdateEleCalcs = function(t) {
  var e = this.onUpdateEleCalcsFns = this.onUpdateEleCalcsFns || [];
  e.push(t);
};
mi.recalculateRenderedStyle = function(t, e) {
  var r = function(w) {
    return w._private.rstyle.cleanConnected;
  };
  if (t.length !== 0) {
    var a = [], n = [];
    if (!this.destroyed) {
      e === void 0 && (e = !0);
      for (var i = 0; i < t.length; i++) {
        var o = t[i], s = o._private, l = s.rstyle;
        o.isEdge() && (!r(o.source()) || !r(o.target())) && (l.clean = !1), o.isEdge() && o.isBundledBezier() && o.parallelEdges().some(function(m) {
          return !m._private.rstyle.clean && m.isBundledBezier();
        }) && (l.clean = !1), !(e && l.clean || o.removed()) && o.pstyle("display").value !== "none" && (s.group === "nodes" ? n.push(o) : a.push(o), l.clean = !0);
      }
      for (var u = 0; u < n.length; u++) {
        var f = n[u], v = f._private, d = v.rstyle, h = f.position();
        this.recalculateNodeLabelProjection(f), d.nodeX = h.x, d.nodeY = h.y, d.nodeW = f.pstyle("width").pfValue, d.nodeH = f.pstyle("height").pfValue;
      }
      this.recalculateEdgeProjections(a);
      for (var c = 0; c < a.length; c++) {
        var p = a[c], y = p._private, g = y.rstyle, b = y.rscratch;
        g.srcX = b.arrowStartX, g.srcY = b.arrowStartY, g.tgtX = b.arrowEndX, g.tgtY = b.arrowEndY, g.midX = b.midX, g.midY = b.midY, g.labelAngle = b.labelAngle, g.sourceLabelAngle = b.sourceLabelAngle, g.targetLabelAngle = b.targetLabelAngle;
      }
    }
  }
};
var bi = {};
bi.updateCachedGrabbedEles = function() {
  var t = this.cachedZSortedEles;
  if (t) {
    t.drag = [], t.nondrag = [];
    for (var e = [], r = 0; r < t.length; r++) {
      var a = t[r], n = a._private.rscratch;
      a.grabbed() && !a.isParent() ? e.push(a) : n.inDragLayer ? t.drag.push(a) : t.nondrag.push(a);
    }
    for (var r = 0; r < e.length; r++) {
      var a = e[r];
      t.drag.push(a);
    }
  }
};
bi.invalidateCachedZSortedEles = function() {
  this.cachedZSortedEles = null;
};
bi.getCachedZSortedEles = function(t) {
  if (t || !this.cachedZSortedEles) {
    var e = this.cy.mutableElements().toArray();
    e.sort(Pv), e.interactive = e.filter(function(r) {
      return r.interactive();
    }), this.cachedZSortedEles = e, this.updateCachedGrabbedEles();
  } else
    e = this.cachedZSortedEles;
  return e;
};
var Jv = {};
[Wt, Jn, Lt, nn, Vs, ir, Qv, mi, bi].forEach(function(t) {
  Ie(Jv, t);
});
var jv = {};
jv.getCachedImage = function(t, e, r) {
  var a = this, n = a.imageCache = a.imageCache || {}, i = n[t];
  if (i)
    return i.image.complete || i.image.addEventListener("load", r), i.image;
  i = n[t] = n[t] || {};
  var o = i.image = new Image();
  o.addEventListener("load", r), o.addEventListener("error", function() {
    o.error = !0;
  });
  var s = "data:", l = t.substring(0, s.length).toLowerCase() === s;
  return l || (e = e === "null" ? null : e, o.crossOrigin = e), o.src = t, o;
};
var eh = function(e, r) {
  var a = e[0];
  !a || a._private.grabbed === r || (a._private.grabbed = r, e.updateStyle(!1));
}, Ry = function(e) {
  eh(e, !0);
}, Ny = function(e) {
  eh(e, !1);
}, ma = {};
ma.registerBinding = function(t, e, r, a) {
  var n = Array.prototype.slice.apply(arguments, [1]);
  if (Array.isArray(t)) {
    for (var i = [], o = 0; o < t.length; o++) {
      var s = t[o];
      if (s !== void 0) {
        var l = this.binder(s);
        i.push(l.on.apply(l, n));
      }
    }
    return i;
  }
  var l = this.binder(t);
  return l.on.apply(l, n);
};
ma.binder = function(t) {
  var e = this, r = e.cy.window(), a = t === r || t === r.document || t === r.document.body || kh(t);
  if (e.supportsPassiveEvents == null) {
    var n = !1;
    try {
      var i = Object.defineProperty({}, "passive", {
        get: function() {
          return n = !0, !0;
        }
      });
      r.addEventListener("test", null, i);
    } catch {
    }
    e.supportsPassiveEvents = n;
  }
  var o = function(l, u, f) {
    var v = Array.prototype.slice.call(arguments);
    return a && e.supportsPassiveEvents && (v[2] = {
      capture: f ?? !1,
      passive: !1,
      once: !1
    }), e.bindings.push({
      target: t,
      args: v
    }), (t.addEventListener || t.on).apply(t, v), this;
  };
  return {
    on: o,
    addEventListener: o,
    addListener: o,
    bind: o
  };
};
ma.nodeIsDraggable = function(t) {
  return t && t.isNode() && !t.locked() && t.grabbable();
};
ma.nodeIsGrabbable = function(t) {
  return this.nodeIsDraggable(t) && t.interactive();
};
ma.load = function() {
  var t = this, e = t.cy.window(), r = function(N) {
    return N.selected();
  }, a = function(N) {
    var q = N.getRootNode();
    if (q && q.nodeType === 11 && q.host !== void 0)
      return q;
  }, n = function(N, q, _, Q) {
    N == null && (N = t.cy);
    for (var J = 0; J < q.length; J++) {
      var oe = q[J];
      N.emit({
        originalEvent: _,
        type: oe,
        position: Q
      });
    }
  }, i = function(N) {
    return N.shiftKey || N.metaKey || N.ctrlKey;
  }, o = function(N, q) {
    var _ = !0;
    if (t.cy.hasCompoundNodes() && N && N.pannable())
      for (var Q = 0; q && Q < q.length; Q++) {
        var N = q[Q];
        if (N.isNode() && N.isParent() && !N.pannable()) {
          _ = !1;
          break;
        }
      }
    else
      _ = !0;
    return _;
  }, s = function(N) {
    N[0]._private.rscratch.inDragLayer = !0;
  }, l = function(N) {
    N[0]._private.rscratch.inDragLayer = !1;
  }, u = function(N) {
    N[0]._private.rscratch.isGrabTarget = !0;
  }, f = function(N) {
    N[0]._private.rscratch.isGrabTarget = !1;
  }, v = function(N, q) {
    var _ = q.addToList, Q = _.has(N);
    !Q && N.grabbable() && !N.locked() && (_.merge(N), Ry(N));
  }, d = function(N, q) {
    if (N.cy().hasCompoundNodes() && !(q.inDragLayer == null && q.addToList == null)) {
      var _ = N.descendants();
      q.inDragLayer && (_.forEach(s), _.connectedEdges().forEach(s)), q.addToList && v(_, q);
    }
  }, h = function(N, q) {
    q = q || {};
    var _ = N.cy().hasCompoundNodes();
    q.inDragLayer && (N.forEach(s), N.neighborhood().stdFilter(function(Q) {
      return !_ || Q.isEdge();
    }).forEach(s)), q.addToList && N.forEach(function(Q) {
      v(Q, q);
    }), d(N, q), y(N, {
      inDragLayer: q.inDragLayer
    }), t.updateCachedGrabbedEles();
  }, c = h, p = function(N) {
    N && (t.getCachedZSortedEles().forEach(function(q) {
      Ny(q), l(q), f(q);
    }), t.updateCachedGrabbedEles());
  }, y = function(N, q) {
    if (!(q.inDragLayer == null && q.addToList == null) && N.cy().hasCompoundNodes()) {
      var _ = N.ancestors().orphans();
      if (!_.same(N)) {
        var Q = _.descendants().spawnSelf().merge(_).unmerge(N).unmerge(N.descendants()), J = Q.connectedEdges();
        q.inDragLayer && (J.forEach(s), Q.forEach(s)), q.addToList && Q.forEach(function(oe) {
          v(oe, q);
        });
      }
    }
  }, g = function() {
    document.activeElement != null && document.activeElement.blur != null && document.activeElement.blur();
  }, b = typeof MutationObserver < "u", m = typeof ResizeObserver < "u";
  b ? (t.removeObserver = new MutationObserver(function($) {
    for (var N = 0; N < $.length; N++) {
      var q = $[N], _ = q.removedNodes;
      if (_)
        for (var Q = 0; Q < _.length; Q++) {
          var J = _[Q];
          if (J === t.container) {
            t.destroy();
            break;
          }
        }
    }
  }), t.container.parentNode && t.removeObserver.observe(t.container.parentNode, {
    childList: !0
  })) : t.registerBinding(t.container, "DOMNodeRemoved", function($) {
    t.destroy();
  });
  var w = en(function() {
    t.cy.resize();
  }, 100);
  b && (t.styleObserver = new MutationObserver(w), t.styleObserver.observe(t.container, {
    attributes: !0
  })), t.registerBinding(e, "resize", w), m && (t.resizeObserver = new ResizeObserver(w), t.resizeObserver.observe(t.container));
  var x = function(N, q) {
    for (; N != null; )
      q(N), N = N.parentNode;
  }, S = function() {
    t.invalidateContainerClientCoordsCache();
  };
  x(t.container, function($) {
    t.registerBinding($, "transitionend", S), t.registerBinding($, "animationend", S), t.registerBinding($, "scroll", S);
  }), t.registerBinding(t.container, "contextmenu", function($) {
    $.preventDefault();
  });
  var T = function() {
    return t.selection[4] !== 0;
  }, M = function(N) {
    for (var q = t.findContainerClientCoords(), _ = q[0], Q = q[1], J = q[2], oe = q[3], j = N.touches ? N.touches : [N], fe = !1, he = 0; he < j.length; he++) {
      var ce = j[he];
      if (_ <= ce.clientX && ce.clientX <= _ + J && Q <= ce.clientY && ce.clientY <= Q + oe) {
        fe = !0;
        break;
      }
    }
    if (!fe)
      return !1;
    for (var Me = t.container, ge = N.target, se = ge.parentNode, Ee = !1; se; ) {
      if (se === Me) {
        Ee = !0;
        break;
      }
      se = se.parentNode;
    }
    return !!Ee;
  };
  t.registerBinding(t.container, "mousedown", function(N) {
    if (M(N) && !(t.hoverData.which === 1 && N.which !== 1)) {
      N.preventDefault(), g(), t.hoverData.capture = !0, t.hoverData.which = N.which;
      var q = t.cy, _ = [N.clientX, N.clientY], Q = t.projectIntoViewport(_[0], _[1]), J = t.selection, oe = t.findNearestElements(Q[0], Q[1], !0, !1), j = oe[0], fe = t.dragData.possibleDragElements;
      t.hoverData.mdownPos = Q, t.hoverData.mdownGPos = _;
      var he = function(de) {
        return {
          originalEvent: N,
          type: de,
          position: {
            x: Q[0],
            y: Q[1]
          }
        };
      }, ce = function() {
        t.hoverData.tapholdCancelled = !1, clearTimeout(t.hoverData.tapholdTimeout), t.hoverData.tapholdTimeout = setTimeout(function() {
          if (!t.hoverData.tapholdCancelled) {
            var de = t.hoverData.down;
            de ? de.emit(he("taphold")) : q.emit(he("taphold"));
          }
        }, t.tapholdDuration);
      };
      if (N.which == 3) {
        t.hoverData.cxtStarted = !0;
        var Me = {
          originalEvent: N,
          type: "cxttapstart",
          position: {
            x: Q[0],
            y: Q[1]
          }
        };
        j ? (j.activate(), j.emit(Me), t.hoverData.down = j) : q.emit(Me), t.hoverData.downTime = (/* @__PURE__ */ new Date()).getTime(), t.hoverData.cxtDragged = !1;
      } else if (N.which == 1) {
        j && j.activate();
        {
          if (j != null && t.nodeIsGrabbable(j)) {
            var ge = function(de) {
              de.emit(he("grab"));
            };
            if (u(j), !j.selected())
              fe = t.dragData.possibleDragElements = q.collection(), c(j, {
                addToList: fe
              }), j.emit(he("grabon")).emit(he("grab"));
            else {
              fe = t.dragData.possibleDragElements = q.collection();
              var se = q.$(function(Ee) {
                return Ee.isNode() && Ee.selected() && t.nodeIsGrabbable(Ee);
              });
              h(se, {
                addToList: fe
              }), j.emit(he("grabon")), se.forEach(ge);
            }
            t.redrawHint("eles", !0), t.redrawHint("drag", !0);
          }
          t.hoverData.down = j, t.hoverData.downs = oe, t.hoverData.downTime = (/* @__PURE__ */ new Date()).getTime();
        }
        n(j, ["mousedown", "tapstart", "vmousedown"], N, {
          x: Q[0],
          y: Q[1]
        }), j == null ? (J[4] = 1, t.data.bgActivePosistion = {
          x: Q[0],
          y: Q[1]
        }, t.redrawHint("select", !0), t.redraw()) : j.pannable() && (J[4] = 1), ce();
      }
      J[0] = J[2] = Q[0], J[1] = J[3] = Q[1];
    }
  }, !1);
  var O = a(t.container);
  t.registerBinding([e, O], "mousemove", function(N) {
    var q = t.hoverData.capture;
    if (!(!q && !M(N))) {
      var _ = !1, Q = t.cy, J = Q.zoom(), oe = [N.clientX, N.clientY], j = t.projectIntoViewport(oe[0], oe[1]), fe = t.hoverData.mdownPos, he = t.hoverData.mdownGPos, ce = t.selection, Me = null;
      !t.hoverData.draggingEles && !t.hoverData.dragging && !t.hoverData.selecting && (Me = t.findNearestElement(j[0], j[1], !0, !1));
      var ge = t.hoverData.last, se = t.hoverData.down, Ee = [j[0] - ce[2], j[1] - ce[3]], de = t.dragData.possibleDragElements, xe;
      if (he) {
        var Ue = oe[0] - he[0], Oe = Ue * Ue, Pe = oe[1] - he[1], Ke = Pe * Pe, He = Oe + Ke;
        t.hoverData.isOverThresholdDrag = xe = He >= t.desktopTapThreshold2;
      }
      var Je = i(N);
      xe && (t.hoverData.tapholdCancelled = !0);
      var $e = function() {
        var Mt = t.hoverData.dragDelta = t.hoverData.dragDelta || [];
        Mt.length === 0 ? (Mt.push(Ee[0]), Mt.push(Ee[1])) : (Mt[0] += Ee[0], Mt[1] += Ee[1]);
      };
      _ = !0, n(Me, ["mousemove", "vmousemove", "tapdrag"], N, {
        x: j[0],
        y: j[1]
      });
      var Qe = function(Mt) {
        return {
          originalEvent: N,
          type: Mt,
          position: {
            x: j[0],
            y: j[1]
          }
        };
      }, Pt = function() {
        t.data.bgActivePosistion = void 0, t.hoverData.selecting || Q.emit(Qe("boxstart")), ce[4] = 1, t.hoverData.selecting = !0, t.redrawHint("select", !0), t.redraw();
      };
      if (t.hoverData.which === 3) {
        if (xe) {
          var zt = Qe("cxtdrag");
          se ? se.emit(zt) : Q.emit(zt), t.hoverData.cxtDragged = !0, (!t.hoverData.cxtOver || Me !== t.hoverData.cxtOver) && (t.hoverData.cxtOver && t.hoverData.cxtOver.emit(Qe("cxtdragout")), t.hoverData.cxtOver = Me, Me && Me.emit(Qe("cxtdragover")));
        }
      } else if (t.hoverData.dragging) {
        if (_ = !0, Q.panningEnabled() && Q.userPanningEnabled()) {
          var Ot;
          if (t.hoverData.justStartedPan) {
            var Xt = t.hoverData.mdownPos;
            Ot = {
              x: (j[0] - Xt[0]) * J,
              y: (j[1] - Xt[1]) * J
            }, t.hoverData.justStartedPan = !1;
          } else
            Ot = {
              x: Ee[0] * J,
              y: Ee[1] * J
            };
          Q.panBy(Ot), Q.emit(Qe("dragpan")), t.hoverData.dragged = !0;
        }
        j = t.projectIntoViewport(N.clientX, N.clientY);
      } else if (ce[4] == 1 && (se == null || se.pannable())) {
        if (xe) {
          if (!t.hoverData.dragging && Q.boxSelectionEnabled() && (Je || !Q.panningEnabled() || !Q.userPanningEnabled()))
            Pt();
          else if (!t.hoverData.selecting && Q.panningEnabled() && Q.userPanningEnabled()) {
            var It = o(se, t.hoverData.downs);
            It && (t.hoverData.dragging = !0, t.hoverData.justStartedPan = !0, ce[4] = 0, t.data.bgActivePosistion = ia(fe), t.redrawHint("select", !0), t.redraw());
          }
          se && se.pannable() && se.active() && se.unactivate();
        }
      } else {
        if (se && se.pannable() && se.active() && se.unactivate(), (!se || !se.grabbed()) && Me != ge && (ge && n(ge, ["mouseout", "tapdragout"], N, {
          x: j[0],
          y: j[1]
        }), Me && n(Me, ["mouseover", "tapdragover"], N, {
          x: j[0],
          y: j[1]
        }), t.hoverData.last = Me), se)
          if (xe) {
            if (Q.boxSelectionEnabled() && Je)
              se && se.grabbed() && (p(de), se.emit(Qe("freeon")), de.emit(Qe("free")), t.dragData.didDrag && (se.emit(Qe("dragfreeon")), de.emit(Qe("dragfree")))), Pt();
            else if (se && se.grabbed() && t.nodeIsDraggable(se)) {
              var st = !t.dragData.didDrag;
              st && t.redrawHint("eles", !0), t.dragData.didDrag = !0, t.hoverData.draggingEles || h(de, {
                inDragLayer: !0
              });
              var it = {
                x: 0,
                y: 0
              };
              if (Te(Ee[0]) && Te(Ee[1]) && (it.x += Ee[0], it.y += Ee[1], st)) {
                var ut = t.hoverData.dragDelta;
                ut && Te(ut[0]) && Te(ut[1]) && (it.x += ut[0], it.y += ut[1]);
              }
              t.hoverData.draggingEles = !0, de.silentShift(it).emit(Qe("position")).emit(Qe("drag")), t.redrawHint("drag", !0), t.redraw();
            }
          } else
            $e();
        _ = !0;
      }
      if (ce[2] = j[0], ce[3] = j[1], _)
        return N.stopPropagation && N.stopPropagation(), N.preventDefault && N.preventDefault(), !1;
    }
  }, !1);
  var P, B, R;
  t.registerBinding(e, "mouseup", function(N) {
    if (!(t.hoverData.which === 1 && N.which !== 1 && t.hoverData.capture)) {
      var q = t.hoverData.capture;
      if (q) {
        t.hoverData.capture = !1;
        var _ = t.cy, Q = t.projectIntoViewport(N.clientX, N.clientY), J = t.selection, oe = t.findNearestElement(Q[0], Q[1], !0, !1), j = t.dragData.possibleDragElements, fe = t.hoverData.down, he = i(N);
        t.data.bgActivePosistion && (t.redrawHint("select", !0), t.redraw()), t.hoverData.tapholdCancelled = !0, t.data.bgActivePosistion = void 0, fe && fe.unactivate();
        var ce = function(Ue) {
          return {
            originalEvent: N,
            type: Ue,
            position: {
              x: Q[0],
              y: Q[1]
            }
          };
        };
        if (t.hoverData.which === 3) {
          var Me = ce("cxttapend");
          if (fe ? fe.emit(Me) : _.emit(Me), !t.hoverData.cxtDragged) {
            var ge = ce("cxttap");
            fe ? fe.emit(ge) : _.emit(ge);
          }
          t.hoverData.cxtDragged = !1, t.hoverData.which = null;
        } else if (t.hoverData.which === 1) {
          if (n(oe, ["mouseup", "tapend", "vmouseup"], N, {
            x: Q[0],
            y: Q[1]
          }), !t.dragData.didDrag && // didn't move a node around
          !t.hoverData.dragged && // didn't pan
          !t.hoverData.selecting && // not box selection
          !t.hoverData.isOverThresholdDrag && (n(fe, ["click", "tap", "vclick"], N, {
            x: Q[0],
            y: Q[1]
          }), B = !1, N.timeStamp - R <= _.multiClickDebounceTime() ? (P && clearTimeout(P), B = !0, R = null, n(fe, ["dblclick", "dbltap", "vdblclick"], N, {
            x: Q[0],
            y: Q[1]
          })) : (P = setTimeout(function() {
            B || n(fe, ["oneclick", "onetap", "voneclick"], N, {
              x: Q[0],
              y: Q[1]
            });
          }, _.multiClickDebounceTime()), R = N.timeStamp)), fe == null && !t.dragData.didDrag && !t.hoverData.selecting && !t.hoverData.dragged && !i(N) && (_.$(r).unselect(["tapunselect"]), j.length > 0 && t.redrawHint("eles", !0), t.dragData.possibleDragElements = j = _.collection()), oe == fe && !t.dragData.didDrag && !t.hoverData.selecting && oe != null && oe._private.selectable && (t.hoverData.dragging || (_.selectionType() === "additive" || he ? oe.selected() ? oe.unselect(["tapunselect"]) : oe.select(["tapselect"]) : he || (_.$(r).unmerge(oe).unselect(["tapunselect"]), oe.select(["tapselect"]))), t.redrawHint("eles", !0)), t.hoverData.selecting) {
            var se = _.collection(t.getAllInBox(J[0], J[1], J[2], J[3]));
            t.redrawHint("select", !0), se.length > 0 && t.redrawHint("eles", !0), _.emit(ce("boxend"));
            var Ee = function(Ue) {
              return Ue.selectable() && !Ue.selected();
            };
            _.selectionType() === "additive" || he || _.$(r).unmerge(se).unselect(), se.emit(ce("box")).stdFilter(Ee).select().emit(ce("boxselect")), t.redraw();
          }
          if (t.hoverData.dragging && (t.hoverData.dragging = !1, t.redrawHint("select", !0), t.redrawHint("eles", !0), t.redraw()), !J[4]) {
            t.redrawHint("drag", !0), t.redrawHint("eles", !0);
            var de = fe && fe.grabbed();
            p(j), de && (fe.emit(ce("freeon")), j.emit(ce("free")), t.dragData.didDrag && (fe.emit(ce("dragfreeon")), j.emit(ce("dragfree"))));
          }
        }
        J[4] = 0, t.hoverData.down = null, t.hoverData.cxtStarted = !1, t.hoverData.draggingEles = !1, t.hoverData.selecting = !1, t.hoverData.isOverThresholdDrag = !1, t.dragData.didDrag = !1, t.hoverData.dragged = !1, t.hoverData.dragDelta = [], t.hoverData.mdownPos = null, t.hoverData.mdownGPos = null, t.hoverData.which = null;
      }
    }
  }, !1);
  var I = [], E = 4, C, A = 1e5, D, L = 4, z = 8, F = 15, k = null, U = function(N) {
    for (var q = Math.abs(N[0]), _ = 1; _ < N.length; _++)
      if (Math.abs(N[_]) !== q)
        return !1;
    return !0;
  }, Y = function(N) {
    var q = !1, _ = N.deltaY;
    if (_ == null && (N.wheelDeltaY != null ? _ = N.wheelDeltaY / 4 : N.wheelDelta != null && (_ = N.wheelDelta / 4)), _ !== 0) {
      if (C == null)
        if (I.length >= E) {
          C = !1;
          var Q = I;
          if (Q[0] >= 5) {
            var J;
            U(Q) ? J = Q[0] : J = vl(Q), J > 1 && (C = !0, A = J, D = J);
          }
        } else
          I.push(Math.abs(_)), q = !0;
      var oe = !1;
      if (C) {
        var j = Math.abs(_);
        if (oe = hl(j, A), !oe) if (j < Math.min(D / z, F))
          k = null;
        else if (!Vn(j) && hl(A, j))
          A = j, k = null, oe = !0;
        else if (j === k) {
          var fe = vl([A, j]);
          A = fe * L >= D ? fe : j, k = null, oe = !0;
        } else
          k = j, q = Vn(j) || j > A;
      }
      if (!t.scrollingPage) {
        var he = t.cy, ce = he.zoom(), Me = he.pan(), ge = t.projectIntoViewport(N.clientX, N.clientY), se = [ge[0] * ce + Me.x, ge[1] * ce + Me.y];
        if (t.hoverData.draggingEles || t.hoverData.dragging || t.hoverData.cxtStarted || T()) {
          N.preventDefault();
          return;
        }
        if (he.panningEnabled() && he.userPanningEnabled() && he.zoomingEnabled() && he.userZoomingEnabled()) {
          N.preventDefault(), t.data.wheelZooming = !0, clearTimeout(t.data.wheelTimeout), t.data.wheelTimeout = setTimeout(function() {
            t.data.wheelZooming = !1, t.redrawHint("eles", !0), t.redraw();
          }, 150);
          var Ee;
          q && Math.abs(_) > 5 && (_ = Yn(_) * 5), Ee = _ / -250, oe && (Ee /= A, Ee *= 3), Ee = Ee * t.wheelSensitivity;
          var de = N.deltaMode === 1;
          de && (Ee *= 33);
          var xe = he.zoom() * Math.pow(10, Ee);
          N.type === "gesturechange" && (xe = t.gestureStartZoom * N.scale), he.zoom({
            level: xe,
            renderedPosition: {
              x: se[0],
              y: se[1]
            }
          }), he.emit({
            type: N.type === "gesturechange" ? "pinchzoom" : "scrollzoom",
            originalEvent: N,
            position: {
              x: ge[0],
              y: ge[1]
            }
          });
        }
      }
    }
  };
  t.registerBinding(t.container, "wheel", Y, !0), t.registerBinding(e, "scroll", function(N) {
    t.scrollingPage = !0, clearTimeout(t.scrollingPageTimeout), t.scrollingPageTimeout = setTimeout(function() {
      t.scrollingPage = !1;
    }, 250);
  }, !0), t.registerBinding(t.container, "gesturestart", function(N) {
    t.gestureStartZoom = t.cy.zoom(), t.hasTouchStarted || N.preventDefault();
  }, !0), t.registerBinding(t.container, "gesturechange", function($) {
    t.hasTouchStarted || Y($);
  }, !0), t.registerBinding(t.container, "mouseout", function(N) {
    var q = t.projectIntoViewport(N.clientX, N.clientY);
    t.cy.emit({
      originalEvent: N,
      type: "mouseout",
      position: {
        x: q[0],
        y: q[1]
      }
    });
  }, !1), t.registerBinding(t.container, "mouseover", function(N) {
    var q = t.projectIntoViewport(N.clientX, N.clientY);
    t.cy.emit({
      originalEvent: N,
      type: "mouseover",
      position: {
        x: q[0],
        y: q[1]
      }
    });
  }, !1);
  var Z, W, X, ee, re, V, G, H, K, te, ae, me, Ae, pe = function(N, q, _, Q) {
    return Math.sqrt((_ - N) * (_ - N) + (Q - q) * (Q - q));
  }, le = function(N, q, _, Q) {
    return (_ - N) * (_ - N) + (Q - q) * (Q - q);
  }, ve;
  t.registerBinding(t.container, "touchstart", ve = function(N) {
    if (t.hasTouchStarted = !0, !!M(N)) {
      g(), t.touchData.capture = !0, t.data.bgActivePosistion = void 0;
      var q = t.cy, _ = t.touchData.now, Q = t.touchData.earlier;
      if (N.touches[0]) {
        var J = t.projectIntoViewport(N.touches[0].clientX, N.touches[0].clientY);
        _[0] = J[0], _[1] = J[1];
      }
      if (N.touches[1]) {
        var J = t.projectIntoViewport(N.touches[1].clientX, N.touches[1].clientY);
        _[2] = J[0], _[3] = J[1];
      }
      if (N.touches[2]) {
        var J = t.projectIntoViewport(N.touches[2].clientX, N.touches[2].clientY);
        _[4] = J[0], _[5] = J[1];
      }
      var oe = function(Je) {
        return {
          originalEvent: N,
          type: Je,
          position: {
            x: _[0],
            y: _[1]
          }
        };
      };
      if (N.touches[1]) {
        t.touchData.singleTouchMoved = !0, p(t.dragData.touchDragEles);
        var j = t.findContainerClientCoords();
        K = j[0], te = j[1], ae = j[2], me = j[3], Z = N.touches[0].clientX - K, W = N.touches[0].clientY - te, X = N.touches[1].clientX - K, ee = N.touches[1].clientY - te, Ae = 0 <= Z && Z <= ae && 0 <= X && X <= ae && 0 <= W && W <= me && 0 <= ee && ee <= me;
        var fe = q.pan(), he = q.zoom();
        re = pe(Z, W, X, ee), V = le(Z, W, X, ee), G = [(Z + X) / 2, (W + ee) / 2], H = [(G[0] - fe.x) / he, (G[1] - fe.y) / he];
        var ce = 200, Me = ce * ce;
        if (V < Me && !N.touches[2]) {
          var ge = t.findNearestElement(_[0], _[1], !0, !0), se = t.findNearestElement(_[2], _[3], !0, !0);
          ge && ge.isNode() ? (ge.activate().emit(oe("cxttapstart")), t.touchData.start = ge) : se && se.isNode() ? (se.activate().emit(oe("cxttapstart")), t.touchData.start = se) : q.emit(oe("cxttapstart")), t.touchData.start && (t.touchData.start._private.grabbed = !1), t.touchData.cxt = !0, t.touchData.cxtDragged = !1, t.data.bgActivePosistion = void 0, t.redraw();
          return;
        }
      }
      if (N.touches[2])
        q.boxSelectionEnabled() && N.preventDefault();
      else if (!N.touches[1]) {
        if (N.touches[0]) {
          var Ee = t.findNearestElements(_[0], _[1], !0, !0), de = Ee[0];
          if (de != null && (de.activate(), t.touchData.start = de, t.touchData.starts = Ee, t.nodeIsGrabbable(de))) {
            var xe = t.dragData.touchDragEles = q.collection(), Ue = null;
            t.redrawHint("eles", !0), t.redrawHint("drag", !0), de.selected() ? (Ue = q.$(function(He) {
              return He.selected() && t.nodeIsGrabbable(He);
            }), h(Ue, {
              addToList: xe
            })) : c(de, {
              addToList: xe
            }), u(de), de.emit(oe("grabon")), Ue ? Ue.forEach(function(He) {
              He.emit(oe("grab"));
            }) : de.emit(oe("grab"));
          }
          n(de, ["touchstart", "tapstart", "vmousedown"], N, {
            x: _[0],
            y: _[1]
          }), de == null && (t.data.bgActivePosistion = {
            x: J[0],
            y: J[1]
          }, t.redrawHint("select", !0), t.redraw()), t.touchData.singleTouchMoved = !1, t.touchData.singleTouchStartTime = +/* @__PURE__ */ new Date(), clearTimeout(t.touchData.tapholdTimeout), t.touchData.tapholdTimeout = setTimeout(function() {
            t.touchData.singleTouchMoved === !1 && !t.pinching && !t.touchData.selecting && n(t.touchData.start, ["taphold"], N, {
              x: _[0],
              y: _[1]
            });
          }, t.tapholdDuration);
        }
      }
      if (N.touches.length >= 1) {
        for (var Oe = t.touchData.startPosition = [null, null, null, null, null, null], Pe = 0; Pe < _.length; Pe++)
          Oe[Pe] = Q[Pe] = _[Pe];
        var Ke = N.touches[0];
        t.touchData.startGPosition = [Ke.clientX, Ke.clientY];
      }
    }
  }, !1);
  var ue;
  t.registerBinding(e, "touchmove", ue = function(N) {
    var q = t.touchData.capture;
    if (!(!q && !M(N))) {
      var _ = t.selection, Q = t.cy, J = t.touchData.now, oe = t.touchData.earlier, j = Q.zoom();
      if (N.touches[0]) {
        var fe = t.projectIntoViewport(N.touches[0].clientX, N.touches[0].clientY);
        J[0] = fe[0], J[1] = fe[1];
      }
      if (N.touches[1]) {
        var fe = t.projectIntoViewport(N.touches[1].clientX, N.touches[1].clientY);
        J[2] = fe[0], J[3] = fe[1];
      }
      if (N.touches[2]) {
        var fe = t.projectIntoViewport(N.touches[2].clientX, N.touches[2].clientY);
        J[4] = fe[0], J[5] = fe[1];
      }
      var he = function(Th) {
        return {
          originalEvent: N,
          type: Th,
          position: {
            x: J[0],
            y: J[1]
          }
        };
      }, ce = t.touchData.startGPosition, Me;
      if (q && N.touches[0] && ce) {
        for (var ge = [], se = 0; se < J.length; se++)
          ge[se] = J[se] - oe[se];
        var Ee = N.touches[0].clientX - ce[0], de = Ee * Ee, xe = N.touches[0].clientY - ce[1], Ue = xe * xe, Oe = de + Ue;
        Me = Oe >= t.touchTapThreshold2;
      }
      if (q && t.touchData.cxt) {
        N.preventDefault();
        var Pe = N.touches[0].clientX - K, Ke = N.touches[0].clientY - te, He = N.touches[1].clientX - K, Je = N.touches[1].clientY - te, $e = le(Pe, Ke, He, Je), Qe = $e / V, Pt = 150, zt = Pt * Pt, Ot = 1.5, Xt = Ot * Ot;
        if (Qe >= Xt || $e >= zt) {
          t.touchData.cxt = !1, t.data.bgActivePosistion = void 0, t.redrawHint("select", !0);
          var It = he("cxttapend");
          t.touchData.start ? (t.touchData.start.unactivate().emit(It), t.touchData.start = null) : Q.emit(It);
        }
      }
      if (q && t.touchData.cxt) {
        var It = he("cxtdrag");
        t.data.bgActivePosistion = void 0, t.redrawHint("select", !0), t.touchData.start ? t.touchData.start.emit(It) : Q.emit(It), t.touchData.start && (t.touchData.start._private.grabbed = !1), t.touchData.cxtDragged = !0;
        var st = t.findNearestElement(J[0], J[1], !0, !0);
        (!t.touchData.cxtOver || st !== t.touchData.cxtOver) && (t.touchData.cxtOver && t.touchData.cxtOver.emit(he("cxtdragout")), t.touchData.cxtOver = st, st && st.emit(he("cxtdragover")));
      } else if (q && N.touches[2] && Q.boxSelectionEnabled())
        N.preventDefault(), t.data.bgActivePosistion = void 0, this.lastThreeTouch = +/* @__PURE__ */ new Date(), t.touchData.selecting || Q.emit(he("boxstart")), t.touchData.selecting = !0, t.touchData.didSelect = !0, _[4] = 1, !_ || _.length === 0 || _[0] === void 0 ? (_[0] = (J[0] + J[2] + J[4]) / 3, _[1] = (J[1] + J[3] + J[5]) / 3, _[2] = (J[0] + J[2] + J[4]) / 3 + 1, _[3] = (J[1] + J[3] + J[5]) / 3 + 1) : (_[2] = (J[0] + J[2] + J[4]) / 3, _[3] = (J[1] + J[3] + J[5]) / 3), t.redrawHint("select", !0), t.redraw();
      else if (q && N.touches[1] && !t.touchData.didSelect && Q.zoomingEnabled() && Q.panningEnabled() && Q.userZoomingEnabled() && Q.userPanningEnabled()) {
        N.preventDefault(), t.data.bgActivePosistion = void 0, t.redrawHint("select", !0);
        var it = t.dragData.touchDragEles;
        if (it) {
          t.redrawHint("drag", !0);
          for (var ut = 0; ut < it.length; ut++) {
            var Gt = it[ut]._private;
            Gt.grabbed = !1, Gt.rscratch.inDragLayer = !1;
          }
        }
        var Mt = t.touchData.start, Pe = N.touches[0].clientX - K, Ke = N.touches[0].clientY - te, He = N.touches[1].clientX - K, Je = N.touches[1].clientY - te, _r = pe(Pe, Ke, He, Je), ln = _r / re;
        if (Ae) {
          var wa = Pe - Z, wi = Ke - W, Ea = He - X, un = Je - ee, fn = (wa + Ea) / 2, xa = (wi + un) / 2, dr = Q.zoom(), ft = dr * ln, ke = Q.pan(), We = H[0] * dr + ke.x, Kt = H[1] * dr + ke.y, Bt = {
            x: -ft / dr * (We - ke.x - fn) + We,
            y: -ft / dr * (Kt - ke.y - xa) + Kt
          };
          if (Mt && Mt.active()) {
            var it = t.dragData.touchDragEles;
            p(it), t.redrawHint("drag", !0), t.redrawHint("eles", !0), Mt.unactivate().emit(he("freeon")), it && it.emit(he("free")), t.dragData.didDrag && (Mt.emit(he("dragfreeon")), it && it.emit(he("dragfree")));
          }
          Q.viewport({
            zoom: ft,
            pan: Bt,
            cancelOnFailedZoom: !0
          }), Q.emit(he("pinchzoom")), re = _r, Z = Pe, W = Ke, X = He, ee = Je, t.pinching = !0;
        }
        if (N.touches[0]) {
          var fe = t.projectIntoViewport(N.touches[0].clientX, N.touches[0].clientY);
          J[0] = fe[0], J[1] = fe[1];
        }
        if (N.touches[1]) {
          var fe = t.projectIntoViewport(N.touches[1].clientX, N.touches[1].clientY);
          J[2] = fe[0], J[3] = fe[1];
        }
        if (N.touches[2]) {
          var fe = t.projectIntoViewport(N.touches[2].clientX, N.touches[2].clientY);
          J[4] = fe[0], J[5] = fe[1];
        }
      } else if (N.touches[0] && !t.touchData.didSelect) {
        var $t = t.touchData.start, Ei = t.touchData.last, st;
        if (!t.hoverData.draggingEles && !t.swipePanning && (st = t.findNearestElement(J[0], J[1], !0, !0)), q && $t != null && N.preventDefault(), q && $t != null && t.nodeIsDraggable($t))
          if (Me) {
            var it = t.dragData.touchDragEles, qs = !t.dragData.didDrag;
            qs && h(it, {
              inDragLayer: !0
            }), t.dragData.didDrag = !0;
            var Ta = {
              x: 0,
              y: 0
            };
            if (Te(ge[0]) && Te(ge[1]) && (Ta.x += ge[0], Ta.y += ge[1], qs)) {
              t.redrawHint("eles", !0);
              var _t = t.touchData.dragDelta;
              _t && Te(_t[0]) && Te(_t[1]) && (Ta.x += _t[0], Ta.y += _t[1]);
            }
            t.hoverData.draggingEles = !0, it.silentShift(Ta).emit(he("position")).emit(he("drag")), t.redrawHint("drag", !0), t.touchData.startPosition[0] == oe[0] && t.touchData.startPosition[1] == oe[1] && t.redrawHint("eles", !0), t.redraw();
          } else {
            var _t = t.touchData.dragDelta = t.touchData.dragDelta || [];
            _t.length === 0 ? (_t.push(ge[0]), _t.push(ge[1])) : (_t[0] += ge[0], _t[1] += ge[1]);
          }
        if (n($t || st, ["touchmove", "tapdrag", "vmousemove"], N, {
          x: J[0],
          y: J[1]
        }), (!$t || !$t.grabbed()) && st != Ei && (Ei && Ei.emit(he("tapdragout")), st && st.emit(he("tapdragover"))), t.touchData.last = st, q)
          for (var ut = 0; ut < J.length; ut++)
            J[ut] && t.touchData.startPosition[ut] && Me && (t.touchData.singleTouchMoved = !0);
        if (q && ($t == null || $t.pannable()) && Q.panningEnabled() && Q.userPanningEnabled()) {
          var xh = o($t, t.touchData.starts);
          xh && (N.preventDefault(), t.data.bgActivePosistion || (t.data.bgActivePosistion = ia(t.touchData.startPosition)), t.swipePanning ? (Q.panBy({
            x: ge[0] * j,
            y: ge[1] * j
          }), Q.emit(he("dragpan"))) : Me && (t.swipePanning = !0, Q.panBy({
            x: Ee * j,
            y: xe * j
          }), Q.emit(he("dragpan")), $t && ($t.unactivate(), t.redrawHint("select", !0), t.touchData.start = null)));
          var fe = t.projectIntoViewport(N.touches[0].clientX, N.touches[0].clientY);
          J[0] = fe[0], J[1] = fe[1];
        }
      }
      for (var se = 0; se < J.length; se++)
        oe[se] = J[se];
      q && N.touches.length > 0 && !t.hoverData.draggingEles && !t.swipePanning && t.data.bgActivePosistion != null && (t.data.bgActivePosistion = void 0, t.redrawHint("select", !0), t.redraw());
    }
  }, !1);
  var ye;
  t.registerBinding(e, "touchcancel", ye = function(N) {
    var q = t.touchData.start;
    t.touchData.capture = !1, q && q.unactivate();
  });
  var we, be, Ce, Le;
  if (t.registerBinding(e, "touchend", we = function(N) {
    var q = t.touchData.start, _ = t.touchData.capture;
    if (_)
      N.touches.length === 0 && (t.touchData.capture = !1), N.preventDefault();
    else
      return;
    var Q = t.selection;
    t.swipePanning = !1, t.hoverData.draggingEles = !1;
    var J = t.cy, oe = J.zoom(), j = t.touchData.now, fe = t.touchData.earlier;
    if (N.touches[0]) {
      var he = t.projectIntoViewport(N.touches[0].clientX, N.touches[0].clientY);
      j[0] = he[0], j[1] = he[1];
    }
    if (N.touches[1]) {
      var he = t.projectIntoViewport(N.touches[1].clientX, N.touches[1].clientY);
      j[2] = he[0], j[3] = he[1];
    }
    if (N.touches[2]) {
      var he = t.projectIntoViewport(N.touches[2].clientX, N.touches[2].clientY);
      j[4] = he[0], j[5] = he[1];
    }
    var ce = function(zt) {
      return {
        originalEvent: N,
        type: zt,
        position: {
          x: j[0],
          y: j[1]
        }
      };
    };
    q && q.unactivate();
    var Me;
    if (t.touchData.cxt) {
      if (Me = ce("cxttapend"), q ? q.emit(Me) : J.emit(Me), !t.touchData.cxtDragged) {
        var ge = ce("cxttap");
        q ? q.emit(ge) : J.emit(ge);
      }
      t.touchData.start && (t.touchData.start._private.grabbed = !1), t.touchData.cxt = !1, t.touchData.start = null, t.redraw();
      return;
    }
    if (!N.touches[2] && J.boxSelectionEnabled() && t.touchData.selecting) {
      t.touchData.selecting = !1;
      var se = J.collection(t.getAllInBox(Q[0], Q[1], Q[2], Q[3]));
      Q[0] = void 0, Q[1] = void 0, Q[2] = void 0, Q[3] = void 0, Q[4] = 0, t.redrawHint("select", !0), J.emit(ce("boxend"));
      var Ee = function(zt) {
        return zt.selectable() && !zt.selected();
      };
      se.emit(ce("box")).stdFilter(Ee).select().emit(ce("boxselect")), se.nonempty() && t.redrawHint("eles", !0), t.redraw();
    }
    if (q?.unactivate(), N.touches[2])
      t.data.bgActivePosistion = void 0, t.redrawHint("select", !0);
    else if (!N.touches[1]) {
      if (!N.touches[0]) {
        if (!N.touches[0]) {
          t.data.bgActivePosistion = void 0, t.redrawHint("select", !0);
          var de = t.dragData.touchDragEles;
          if (q != null) {
            var xe = q._private.grabbed;
            p(de), t.redrawHint("drag", !0), t.redrawHint("eles", !0), xe && (q.emit(ce("freeon")), de.emit(ce("free")), t.dragData.didDrag && (q.emit(ce("dragfreeon")), de.emit(ce("dragfree")))), n(q, ["touchend", "tapend", "vmouseup", "tapdragout"], N, {
              x: j[0],
              y: j[1]
            }), q.unactivate(), t.touchData.start = null;
          } else {
            var Ue = t.findNearestElement(j[0], j[1], !0, !0);
            n(Ue, ["touchend", "tapend", "vmouseup", "tapdragout"], N, {
              x: j[0],
              y: j[1]
            });
          }
          var Oe = t.touchData.startPosition[0] - j[0], Pe = Oe * Oe, Ke = t.touchData.startPosition[1] - j[1], He = Ke * Ke, Je = Pe + He, $e = Je * oe * oe;
          t.touchData.singleTouchMoved || (q || J.$(":selected").unselect(["tapunselect"]), n(q, ["tap", "vclick"], N, {
            x: j[0],
            y: j[1]
          }), be = !1, N.timeStamp - Le <= J.multiClickDebounceTime() ? (Ce && clearTimeout(Ce), be = !0, Le = null, n(q, ["dbltap", "vdblclick"], N, {
            x: j[0],
            y: j[1]
          })) : (Ce = setTimeout(function() {
            be || n(q, ["onetap", "voneclick"], N, {
              x: j[0],
              y: j[1]
            });
          }, J.multiClickDebounceTime()), Le = N.timeStamp)), q != null && !t.dragData.didDrag && q._private.selectable && $e < t.touchTapThreshold2 && !t.pinching && (J.selectionType() === "single" ? (J.$(r).unmerge(q).unselect(["tapunselect"]), q.select(["tapselect"])) : q.selected() ? q.unselect(["tapunselect"]) : q.select(["tapselect"]), t.redrawHint("eles", !0)), t.touchData.singleTouchMoved = !0;
        }
      }
    }
    for (var Qe = 0; Qe < j.length; Qe++)
      fe[Qe] = j[Qe];
    t.dragData.didDrag = !1, N.touches.length === 0 && (t.touchData.dragDelta = [], t.touchData.startPosition = [null, null, null, null, null, null], t.touchData.startGPosition = null, t.touchData.didSelect = !1), N.touches.length < 2 && (N.touches.length === 1 && (t.touchData.startGPosition = [N.touches[0].clientX, N.touches[0].clientY]), t.pinching = !1, t.redrawHint("eles", !0), t.redraw());
  }, !1), typeof TouchEvent > "u") {
    var Be = [], Ve = function(N) {
      return {
        clientX: N.clientX,
        clientY: N.clientY,
        force: 1,
        identifier: N.pointerId,
        pageX: N.pageX,
        pageY: N.pageY,
        radiusX: N.width / 2,
        radiusY: N.height / 2,
        screenX: N.screenX,
        screenY: N.screenY,
        target: N.target
      };
    }, ze = function(N) {
      return {
        event: N,
        touch: Ve(N)
      };
    }, Fe = function(N) {
      Be.push(ze(N));
    }, Re = function(N) {
      for (var q = 0; q < Be.length; q++) {
        var _ = Be[q];
        if (_.event.pointerId === N.pointerId) {
          Be.splice(q, 1);
          return;
        }
      }
    }, Se = function(N) {
      var q = Be.filter(function(_) {
        return _.event.pointerId === N.pointerId;
      })[0];
      q.event = N, q.touch = Ve(N);
    }, ne = function(N) {
      N.touches = Be.map(function(q) {
        return q.touch;
      });
    }, ie = function(N) {
      return N.pointerType === "mouse" || N.pointerType === 4;
    };
    t.registerBinding(t.container, "pointerdown", function($) {
      ie($) || ($.preventDefault(), Fe($), ne($), ve($));
    }), t.registerBinding(t.container, "pointerup", function($) {
      ie($) || (Re($), ne($), we($));
    }), t.registerBinding(t.container, "pointercancel", function($) {
      ie($) || (Re($), ne($), ye($));
    }), t.registerBinding(t.container, "pointermove", function($) {
      ie($) || ($.preventDefault(), Se($), ne($), ue($));
    });
  }
};
var hr = {};
hr.generatePolygon = function(t, e) {
  return this.nodeShapes[t] = {
    renderer: this,
    name: t,
    points: e,
    draw: function(a, n, i, o, s, l) {
      this.renderer.nodeShapeImpl("polygon", a, n, i, o, s, this.points);
    },
    intersectLine: function(a, n, i, o, s, l, u, f) {
      return Ua(s, l, this.points, a, n, i / 2, o / 2, u);
    },
    checkPoint: function(a, n, i, o, s, l, u, f) {
      return vr(a, n, this.points, l, u, o, s, [0, -1], i);
    },
    hasMiterBounds: t !== "rectangle",
    miterBounds: function(a, n, i, o, s, l) {
      return jc(this.points, a, n, i, o, s);
    }
  };
};
hr.generateEllipse = function() {
  return this.nodeShapes.ellipse = {
    renderer: this,
    name: "ellipse",
    draw: function(e, r, a, n, i, o) {
      this.renderer.nodeShapeImpl(this.name, e, r, a, n, i);
    },
    intersectLine: function(e, r, a, n, i, o, s, l) {
      return ad(i, o, e, r, a / 2 + s, n / 2 + s);
    },
    checkPoint: function(e, r, a, n, i, o, s, l) {
      return Ur(e, r, n, i, o, s, a);
    }
  };
};
hr.generateRoundPolygon = function(t, e) {
  return this.nodeShapes[t] = {
    renderer: this,
    name: t,
    points: e,
    getOrCreateCorners: function(a, n, i, o, s, l, u) {
      if (l[u] !== void 0 && l[u + "-cx"] === a && l[u + "-cy"] === n && l[u + "-w"] === i && l[u + "-h"] === o && l[u + "-corner-radius"] === s)
        return l[u];
      l[u] = new Array(e.length / 2), l[u + "-cx"] = a, l[u + "-cy"] = n, l[u + "-w"] = i, l[u + "-h"] = o, l[u + "-corner-radius"] = s;
      var f = i / 2, v = o / 2;
      s = s === "auto" ? jf(i, o) : s;
      for (var d = new Array(e.length / 2), h = 0; h < e.length / 2; h++)
        d[h] = {
          x: a + f * e[h * 2],
          y: n + v * e[h * 2 + 1]
        };
      var c, p, y, g, b = d.length;
      for (p = d[b - 1], c = 0; c < b; c++)
        y = d[c % b], g = d[(c + 1) % b], l[u][c] = zs(p, y, g, s), p = y, y = g;
      return l[u];
    },
    draw: function(a, n, i, o, s, l, u) {
      this.renderer.nodeShapeImpl("round-polygon", a, n, i, o, s, this.points, this.getOrCreateCorners(n, i, o, s, l, u, "drawCorners"));
    },
    intersectLine: function(a, n, i, o, s, l, u, f, v) {
      return id(s, l, this.points, a, n, i, o, u, this.getOrCreateCorners(a, n, i, o, f, v, "corners"));
    },
    checkPoint: function(a, n, i, o, s, l, u, f, v) {
      return rd(a, n, this.points, l, u, o, s, this.getOrCreateCorners(l, u, o, s, f, v, "corners"));
    }
  };
};
hr.generateRoundRectangle = function() {
  return this.nodeShapes["round-rectangle"] = this.nodeShapes.roundrectangle = {
    renderer: this,
    name: "round-rectangle",
    points: Rt(4, 0),
    draw: function(e, r, a, n, i, o) {
      this.renderer.nodeShapeImpl(this.name, e, r, a, n, i, this.points, o);
    },
    intersectLine: function(e, r, a, n, i, o, s, l) {
      return Kf(i, o, e, r, a, n, s, l);
    },
    checkPoint: function(e, r, a, n, i, o, s, l) {
      var u = n / 2, f = i / 2;
      l = l === "auto" ? Sr(n, i) : l, l = Math.min(u, f, l);
      var v = l * 2;
      return !!(vr(e, r, this.points, o, s, n, i - v, [0, -1], a) || vr(e, r, this.points, o, s, n - v, i, [0, -1], a) || Ur(e, r, v, v, o - u + l, s - f + l, a) || Ur(e, r, v, v, o + u - l, s - f + l, a) || Ur(e, r, v, v, o + u - l, s + f - l, a) || Ur(e, r, v, v, o - u + l, s + f - l, a));
    }
  };
};
hr.generateCutRectangle = function() {
  return this.nodeShapes["cut-rectangle"] = this.nodeShapes.cutrectangle = {
    renderer: this,
    name: "cut-rectangle",
    cornerLength: Ds(),
    points: Rt(4, 0),
    draw: function(e, r, a, n, i, o) {
      this.renderer.nodeShapeImpl(this.name, e, r, a, n, i, null, o);
    },
    generateCutTrianglePts: function(e, r, a, n, i) {
      var o = i === "auto" ? this.cornerLength : i, s = r / 2, l = e / 2, u = a - l, f = a + l, v = n - s, d = n + s;
      return {
        topLeft: [u, v + o, u + o, v, u + o, v + o],
        topRight: [f - o, v, f, v + o, f - o, v + o],
        bottomRight: [f, d - o, f - o, d, f - o, d - o],
        bottomLeft: [u + o, d, u, d - o, u + o, d - o]
      };
    },
    intersectLine: function(e, r, a, n, i, o, s, l) {
      var u = this.generateCutTrianglePts(a + 2 * s, n + 2 * s, e, r, l), f = [].concat.apply([], [u.topLeft.splice(0, 4), u.topRight.splice(0, 4), u.bottomRight.splice(0, 4), u.bottomLeft.splice(0, 4)]);
      return Ua(i, o, f, e, r);
    },
    checkPoint: function(e, r, a, n, i, o, s, l) {
      var u = l === "auto" ? this.cornerLength : l;
      if (vr(e, r, this.points, o, s, n, i - 2 * u, [0, -1], a) || vr(e, r, this.points, o, s, n - 2 * u, i, [0, -1], a))
        return !0;
      var f = this.generateCutTrianglePts(n, i, o, s);
      return Ft(e, r, f.topLeft) || Ft(e, r, f.topRight) || Ft(e, r, f.bottomRight) || Ft(e, r, f.bottomLeft);
    }
  };
};
hr.generateBarrel = function() {
  return this.nodeShapes.barrel = {
    renderer: this,
    name: "barrel",
    points: Rt(4, 0),
    draw: function(e, r, a, n, i, o) {
      this.renderer.nodeShapeImpl(this.name, e, r, a, n, i);
    },
    intersectLine: function(e, r, a, n, i, o, s, l) {
      var u = 0.15, f = 0.5, v = 0.85, d = this.generateBarrelBezierPts(a + 2 * s, n + 2 * s, e, r), h = function(y) {
        var g = la({
          x: y[0],
          y: y[1]
        }, {
          x: y[2],
          y: y[3]
        }, {
          x: y[4],
          y: y[5]
        }, u), b = la({
          x: y[0],
          y: y[1]
        }, {
          x: y[2],
          y: y[3]
        }, {
          x: y[4],
          y: y[5]
        }, f), m = la({
          x: y[0],
          y: y[1]
        }, {
          x: y[2],
          y: y[3]
        }, {
          x: y[4],
          y: y[5]
        }, v);
        return [y[0], y[1], g.x, g.y, b.x, b.y, m.x, m.y, y[4], y[5]];
      }, c = [].concat(h(d.topLeft), h(d.topRight), h(d.bottomRight), h(d.bottomLeft));
      return Ua(i, o, c, e, r);
    },
    generateBarrelBezierPts: function(e, r, a, n) {
      var i = r / 2, o = e / 2, s = a - o, l = a + o, u = n - i, f = n + i, v = es(e, r), d = v.heightOffset, h = v.widthOffset, c = v.ctrlPtOffsetPct * e, p = {
        topLeft: [s, u + d, s + c, u, s + h, u],
        topRight: [l - h, u, l - c, u, l, u + d],
        bottomRight: [l, f - d, l - c, f, l - h, f],
        bottomLeft: [s + h, f, s + c, f, s, f - d]
      };
      return p.topLeft.isTop = !0, p.topRight.isTop = !0, p.bottomLeft.isBottom = !0, p.bottomRight.isBottom = !0, p;
    },
    checkPoint: function(e, r, a, n, i, o, s, l) {
      var u = es(n, i), f = u.heightOffset, v = u.widthOffset;
      if (vr(e, r, this.points, o, s, n, i - 2 * f, [0, -1], a) || vr(e, r, this.points, o, s, n - 2 * v, i, [0, -1], a))
        return !0;
      for (var d = this.generateBarrelBezierPts(n, i, o, s), h = function(M, O, P) {
        var B = P[4], R = P[2], I = P[0], E = P[5], C = P[1], A = Math.min(B, I), D = Math.max(B, I), L = Math.min(E, C), z = Math.max(E, C);
        if (A <= M && M <= D && L <= O && O <= z) {
          var F = od(B, R, I), k = ed(F[0], F[1], F[2], M), U = k.filter(function(Y) {
            return 0 <= Y && Y <= 1;
          });
          if (U.length > 0)
            return U[0];
        }
        return null;
      }, c = Object.keys(d), p = 0; p < c.length; p++) {
        var y = c[p], g = d[y], b = h(e, r, g);
        if (b != null) {
          var m = g[5], w = g[3], x = g[1], S = yt(m, w, x, b);
          if (g.isTop && S <= r || g.isBottom && r <= S)
            return !0;
        }
      }
      return !1;
    }
  };
};
hr.generateBottomRoundrectangle = function() {
  return this.nodeShapes["bottom-round-rectangle"] = this.nodeShapes.bottomroundrectangle = {
    renderer: this,
    name: "bottom-round-rectangle",
    points: Rt(4, 0),
    draw: function(e, r, a, n, i, o) {
      this.renderer.nodeShapeImpl(this.name, e, r, a, n, i, this.points, o);
    },
    intersectLine: function(e, r, a, n, i, o, s, l) {
      var u = e - (a / 2 + s), f = r - (n / 2 + s), v = f, d = e + (a / 2 + s), h = wr(i, o, e, r, u, f, d, v, !1);
      return h.length > 0 ? h : Kf(i, o, e, r, a, n, s, l);
    },
    checkPoint: function(e, r, a, n, i, o, s, l) {
      l = l === "auto" ? Sr(n, i) : l;
      var u = 2 * l;
      if (vr(e, r, this.points, o, s, n, i - u, [0, -1], a) || vr(e, r, this.points, o, s, n - u, i, [0, -1], a))
        return !0;
      var f = n / 2 + 2 * a, v = i / 2 + 2 * a, d = [o - f, s - v, o - f, s, o + f, s, o + f, s - v];
      return !!(Ft(e, r, d) || Ur(e, r, u, u, o + n / 2 - l, s + i / 2 - l, a) || Ur(e, r, u, u, o - n / 2 + l, s + i / 2 - l, a));
    }
  };
};
hr.registerNodeShapes = function() {
  var t = this.nodeShapes = {}, e = this;
  this.generateEllipse(), this.generatePolygon("triangle", Rt(3, 0)), this.generateRoundPolygon("round-triangle", Rt(3, 0)), this.generatePolygon("rectangle", Rt(4, 0)), t.square = t.rectangle, this.generateRoundRectangle(), this.generateCutRectangle(), this.generateBarrel(), this.generateBottomRoundrectangle();
  {
    var r = [0, 1, 1, 0, 0, -1, -1, 0];
    this.generatePolygon("diamond", r), this.generateRoundPolygon("round-diamond", r);
  }
  this.generatePolygon("pentagon", Rt(5, 0)), this.generateRoundPolygon("round-pentagon", Rt(5, 0)), this.generatePolygon("hexagon", Rt(6, 0)), this.generateRoundPolygon("round-hexagon", Rt(6, 0)), this.generatePolygon("heptagon", Rt(7, 0)), this.generateRoundPolygon("round-heptagon", Rt(7, 0)), this.generatePolygon("octagon", Rt(8, 0)), this.generateRoundPolygon("round-octagon", Rt(8, 0));
  var a = new Array(20);
  {
    var n = jo(5, 0), i = jo(5, Math.PI / 5), o = 0.5 * (3 - Math.sqrt(5));
    o *= 1.57;
    for (var s = 0; s < i.length / 2; s++)
      i[s * 2] *= o, i[s * 2 + 1] *= o;
    for (var s = 0; s < 20 / 4; s++)
      a[s * 4] = n[s * 2], a[s * 4 + 1] = n[s * 2 + 1], a[s * 4 + 2] = i[s * 2], a[s * 4 + 3] = i[s * 2 + 1];
  }
  a = Jf(a), this.generatePolygon("star", a), this.generatePolygon("vee", [-1, -1, 0, -0.333, 1, -1, 0, 1]), this.generatePolygon("rhomboid", [-1, -1, 0.333, -1, 1, 1, -0.333, 1]), this.generatePolygon("right-rhomboid", [-0.333, -1, 1, -1, 0.333, 1, -1, 1]), this.nodeShapes.concavehexagon = this.generatePolygon("concave-hexagon", [-1, -0.95, -0.75, 0, -1, 0.95, 1, 0.95, 0.75, 0, 1, -0.95]);
  {
    var l = [-1, -1, 0.25, -1, 1, 0, 0.25, 1, -1, 1];
    this.generatePolygon("tag", l), this.generateRoundPolygon("round-tag", l);
  }
  t.makePolygon = function(u) {
    var f = u.join("$"), v = "polygon-" + f, d;
    return (d = this[v]) ? d : e.generatePolygon(v, u);
  };
};
var on = {};
on.timeToRender = function() {
  return this.redrawTotalTime / this.redrawCount;
};
on.redraw = function(t) {
  t = t || Hf();
  var e = this;
  e.averageRedrawTime === void 0 && (e.averageRedrawTime = 0), e.lastRedrawTime === void 0 && (e.lastRedrawTime = 0), e.lastDrawTime === void 0 && (e.lastDrawTime = 0), e.requestedFrame = !0, e.renderOptions = t;
};
on.beforeRender = function(t, e) {
  if (!this.destroyed) {
    e == null && at("Priority is not optional for beforeRender");
    var r = this.beforeRenderCallbacks;
    r.push({
      fn: t,
      priority: e
    }), r.sort(function(a, n) {
      return n.priority - a.priority;
    });
  }
};
var af = function(e, r, a) {
  for (var n = e.beforeRenderCallbacks, i = 0; i < n.length; i++)
    n[i].fn(r, a);
};
on.startRenderLoop = function() {
  var t = this, e = t.cy;
  if (!t.renderLoopStarted) {
    t.renderLoopStarted = !0;
    var r = function(n) {
      if (!t.destroyed) {
        if (!e.batching()) if (t.requestedFrame && !t.skipFrame) {
          t.requestedFrame = !1, af(t, !0, n);
          var i = ur();
          t.render(t.renderOptions);
          var o = t.lastDrawTime = ur();
          t.averageRedrawTime === void 0 && (t.averageRedrawTime = o - i), t.redrawCount === void 0 && (t.redrawCount = 0), t.redrawCount++, t.redrawTotalTime === void 0 && (t.redrawTotalTime = 0);
          var s = o - i;
          t.redrawTotalTime += s, t.lastRedrawTime = s, t.averageRedrawTime = t.averageRedrawTime / 2 + s / 2;
        } else
          af(t, !1, n);
        t.skipFrame = !1, Un(r);
      }
    };
    Un(r);
  }
};
var Py = function(e) {
  this.init(e);
}, th = Py, ba = th.prototype;
ba.clientFunctions = ["redrawHint", "render", "renderTo", "matchCanvasSize", "nodeShapeImpl", "arrowShapeImpl"];
ba.init = function(t) {
  var e = this;
  e.options = t, e.cy = t.cy;
  var r = e.container = t.cy.container(), a = e.cy.window();
  if (a) {
    var n = a.document, i = n.head, o = "__________cytoscape_stylesheet", s = "__________cytoscape_container", l = n.getElementById(o) != null;
    if (r.className.indexOf(s) < 0 && (r.className = (r.className || "") + " " + s), !l) {
      var u = n.createElement("style");
      u.id = o, u.textContent = "." + s + " { position: relative; }", i.insertBefore(u, i.children[0]);
    }
    var f = a.getComputedStyle(r), v = f.getPropertyValue("position");
    v === "static" && Ze("A Cytoscape container has style position:static and so can not use UI extensions properly");
  }
  e.selection = [void 0, void 0, void 0, void 0, 0], e.bezierProjPcts = [0.05, 0.225, 0.4, 0.5, 0.6, 0.775, 0.95], e.hoverData = {
    down: null,
    last: null,
    downTime: null,
    triggerMode: null,
    dragging: !1,
    initialPan: [null, null],
    capture: !1
  }, e.dragData = {
    possibleDragElements: []
  }, e.touchData = {
    start: null,
    capture: !1,
    // These 3 fields related to tap, taphold events
    startPosition: [null, null, null, null, null, null],
    singleTouchStartTime: null,
    singleTouchMoved: !0,
    now: [null, null, null, null, null, null],
    earlier: [null, null, null, null, null, null]
  }, e.redraws = 0, e.showFps = t.showFps, e.debug = t.debug, e.webgl = t.webgl, e.hideEdgesOnViewport = t.hideEdgesOnViewport, e.textureOnViewport = t.textureOnViewport, e.wheelSensitivity = t.wheelSensitivity, e.motionBlurEnabled = t.motionBlur, e.forcedPixelRatio = Te(t.pixelRatio) ? t.pixelRatio : null, e.motionBlur = t.motionBlur, e.motionBlurOpacity = t.motionBlurOpacity, e.motionBlurTransparency = 1 - e.motionBlurOpacity, e.motionBlurPxRatio = 1, e.mbPxRBlurry = 1, e.minMbLowQualFrames = 4, e.fullQualityMb = !1, e.clearedForMotionBlur = [], e.desktopTapThreshold = t.desktopTapThreshold, e.desktopTapThreshold2 = t.desktopTapThreshold * t.desktopTapThreshold, e.touchTapThreshold = t.touchTapThreshold, e.touchTapThreshold2 = t.touchTapThreshold * t.touchTapThreshold, e.tapholdDuration = 500, e.bindings = [], e.beforeRenderCallbacks = [], e.beforeRenderPriorities = {
    // higher priority execs before lower one
    animations: 400,
    eleCalcs: 300,
    eleTxrDeq: 200,
    lyrTxrDeq: 150,
    lyrTxrSkip: 100
  }, e.registerNodeShapes(), e.registerArrowShapes(), e.registerCalculationListeners();
};
ba.notify = function(t, e) {
  var r = this, a = r.cy;
  if (!this.destroyed) {
    if (t === "init") {
      r.load();
      return;
    }
    if (t === "destroy") {
      r.destroy();
      return;
    }
    (t === "add" || t === "remove" || t === "move" && a.hasCompoundNodes() || t === "load" || t === "zorder" || t === "mount") && r.invalidateCachedZSortedEles(), t === "viewport" && r.redrawHint("select", !0), t === "gc" && r.redrawHint("gc", !0), (t === "load" || t === "resize" || t === "mount") && (r.invalidateContainerClientCoordsCache(), r.matchCanvasSize(r.container)), r.redrawHint("eles", !0), r.redrawHint("drag", !0), this.startRenderLoop(), this.redraw();
  }
};
ba.destroy = function() {
  var t = this;
  t.destroyed = !0, t.cy.stopAnimationLoop();
  for (var e = 0; e < t.bindings.length; e++) {
    var r = t.bindings[e], a = r, n = a.target;
    (n.off || n.removeEventListener).apply(n, a.args);
  }
  if (t.bindings = [], t.beforeRenderCallbacks = [], t.onUpdateEleCalcsFns = [], t.removeObserver && t.removeObserver.disconnect(), t.styleObserver && t.styleObserver.disconnect(), t.resizeObserver && t.resizeObserver.disconnect(), t.labelCalcDiv)
    try {
      document.body.removeChild(t.labelCalcDiv);
    } catch {
    }
};
ba.isHeadless = function() {
  return !1;
};
[ks, Jv, jv, ma, hr, on].forEach(function(t) {
  Ie(ba, t);
});
var Yo = 1e3 / 60, rh = {
  setupDequeueing: function(e) {
    return function() {
      var a = this, n = this.renderer;
      if (!a.dequeueingSetup) {
        a.dequeueingSetup = !0;
        var i = en(function() {
          n.redrawHint("eles", !0), n.redrawHint("drag", !0), n.redraw();
        }, e.deqRedrawThreshold), o = function(u, f) {
          var v = ur(), d = n.averageRedrawTime, h = n.lastRedrawTime, c = [], p = n.cy.extent(), y = n.getPixelRatio();
          for (u || n.flushRenderedStyleQueue(); ; ) {
            var g = ur(), b = g - v, m = g - f;
            if (h < Yo) {
              var w = Yo - (u ? d : 0);
              if (m >= e.deqFastCost * w)
                break;
            } else if (u) {
              if (b >= e.deqCost * h || b >= e.deqAvgCost * d)
                break;
            } else if (m >= e.deqNoDrawCost * Yo)
              break;
            var x = e.deq(a, y, p);
            if (x.length > 0)
              for (var S = 0; S < x.length; S++)
                c.push(x[S]);
            else
              break;
          }
          c.length > 0 && (e.onDeqd(a, c), !u && e.shouldRedraw(a, c, y, p) && i());
        }, s = e.priority || Ts;
        n.beforeRender(o, s(a));
      }
    };
  }
}, Oy = /* @__PURE__ */ (function() {
  function t(e) {
    var r = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : qn;
    Mr(this, t), this.idsByKey = new lr(), this.keyForId = new lr(), this.cachesByLvl = new lr(), this.lvls = [], this.getKey = e, this.doesEleInvalidateKey = r;
  }
  return Rr(t, [{
    key: "getIdsFor",
    value: function(r) {
      r == null && at("Can not get id list for null key");
      var a = this.idsByKey, n = this.idsByKey.get(r);
      return n || (n = new fr(), a.set(r, n)), n;
    }
  }, {
    key: "addIdForKey",
    value: function(r, a) {
      r != null && this.getIdsFor(r).add(a);
    }
  }, {
    key: "deleteIdForKey",
    value: function(r, a) {
      r != null && this.getIdsFor(r).delete(a);
    }
  }, {
    key: "getNumberOfIdsForKey",
    value: function(r) {
      return r == null ? 0 : this.getIdsFor(r).size;
    }
  }, {
    key: "updateKeyMappingFor",
    value: function(r) {
      var a = r.id(), n = this.keyForId.get(a), i = this.getKey(r);
      this.deleteIdForKey(n, a), this.addIdForKey(i, a), this.keyForId.set(a, i);
    }
  }, {
    key: "deleteKeyMappingFor",
    value: function(r) {
      var a = r.id(), n = this.keyForId.get(a);
      this.deleteIdForKey(n, a), this.keyForId.delete(a);
    }
  }, {
    key: "keyHasChangedFor",
    value: function(r) {
      var a = r.id(), n = this.keyForId.get(a), i = this.getKey(r);
      return n !== i;
    }
  }, {
    key: "isInvalid",
    value: function(r) {
      return this.keyHasChangedFor(r) || this.doesEleInvalidateKey(r);
    }
  }, {
    key: "getCachesAt",
    value: function(r) {
      var a = this.cachesByLvl, n = this.lvls, i = a.get(r);
      return i || (i = new lr(), a.set(r, i), n.push(r)), i;
    }
  }, {
    key: "getCache",
    value: function(r, a) {
      return this.getCachesAt(a).get(r);
    }
  }, {
    key: "get",
    value: function(r, a) {
      var n = this.getKey(r), i = this.getCache(n, a);
      return i != null && this.updateKeyMappingFor(r), i;
    }
  }, {
    key: "getForCachedKey",
    value: function(r, a) {
      var n = this.keyForId.get(r.id()), i = this.getCache(n, a);
      return i;
    }
  }, {
    key: "hasCache",
    value: function(r, a) {
      return this.getCachesAt(a).has(r);
    }
  }, {
    key: "has",
    value: function(r, a) {
      var n = this.getKey(r);
      return this.hasCache(n, a);
    }
  }, {
    key: "setCache",
    value: function(r, a, n) {
      n.key = r, this.getCachesAt(a).set(r, n);
    }
  }, {
    key: "set",
    value: function(r, a, n) {
      var i = this.getKey(r);
      this.setCache(i, a, n), this.updateKeyMappingFor(r);
    }
  }, {
    key: "deleteCache",
    value: function(r, a) {
      this.getCachesAt(a).delete(r);
    }
  }, {
    key: "delete",
    value: function(r, a) {
      var n = this.getKey(r);
      this.deleteCache(n, a);
    }
  }, {
    key: "invalidateKey",
    value: function(r) {
      var a = this;
      this.lvls.forEach(function(n) {
        return a.deleteCache(r, n);
      });
    }
    // returns true if no other eles reference the invalidated cache (n.b. other eles may need the cache with the same key)
  }, {
    key: "invalidate",
    value: function(r) {
      var a = r.id(), n = this.keyForId.get(a);
      this.deleteKeyMappingFor(r);
      var i = this.doesEleInvalidateKey(r);
      return i && this.invalidateKey(n), i || this.getNumberOfIdsForKey(n) === 0;
    }
  }]);
})(), nf = 25, xn = 50, On = -4, cs = 3, ah = 7.99, Iy = 8, By = 1024, Fy = 1024, ky = 1024, zy = 0.2, Vy = 0.8, Gy = 10, Uy = 0.15, Hy = 0.1, qy = 0.9, Yy = 0.9, Wy = 100, Xy = 1, sa = {
  dequeue: "dequeue",
  downscale: "downscale",
  highQuality: "highQuality"
}, Ky = xt({
  getKey: null,
  doesEleInvalidateKey: qn,
  drawElement: null,
  getBoundingBox: null,
  getRotationPoint: null,
  getRotationOffset: null,
  isVisible: Vf,
  allowEdgeTxrCaching: !0,
  allowParentTxrCaching: !0
}), Pa = function(e, r) {
  var a = this;
  a.renderer = e, a.onDequeues = [];
  var n = Ky(r);
  Ie(a, n), a.lookup = new Oy(n.getKey, n.doesEleInvalidateKey), a.setupDequeueing();
}, pt = Pa.prototype;
pt.reasons = sa;
pt.getTextureQueue = function(t) {
  var e = this;
  return e.eleImgCaches = e.eleImgCaches || {}, e.eleImgCaches[t] = e.eleImgCaches[t] || [];
};
pt.getRetiredTextureQueue = function(t) {
  var e = this, r = e.eleImgCaches.retired = e.eleImgCaches.retired || {}, a = r[t] = r[t] || [];
  return a;
};
pt.getElementQueue = function() {
  var t = this, e = t.eleCacheQueue = t.eleCacheQueue || new tn(function(r, a) {
    return a.reqs - r.reqs;
  });
  return e;
};
pt.getElementKeyToQueue = function() {
  var t = this, e = t.eleKeyToCacheQueue = t.eleKeyToCacheQueue || {};
  return e;
};
pt.getElement = function(t, e, r, a, n) {
  var i = this, o = this.renderer, s = o.cy.zoom(), l = this.lookup;
  if (!e || e.w === 0 || e.h === 0 || isNaN(e.w) || isNaN(e.h) || !t.visible() || t.removed() || !i.allowEdgeTxrCaching && t.isEdge() || !i.allowParentTxrCaching && t.isParent())
    return null;
  if (a == null && (a = Math.ceil(Ss(s * r))), a < On)
    a = On;
  else if (s >= ah || a > cs)
    return null;
  var u = Math.pow(2, a), f = e.h * u, v = e.w * u, d = o.eleTextBiggerThanMin(t, u);
  if (!this.isVisible(t, d))
    return null;
  var h = l.get(t, a);
  if (h && h.invalidated && (h.invalidated = !1, h.texture.invalidatedWidth -= h.width), h)
    return h;
  var c;
  if (f <= nf ? c = nf : f <= xn ? c = xn : c = Math.ceil(f / xn) * xn, f > ky || v > Fy)
    return null;
  var p = i.getTextureQueue(c), y = p[p.length - 2], g = function() {
    return i.recycleTexture(c, v) || i.addTexture(c, v);
  };
  y || (y = p[p.length - 1]), y || (y = g()), y.width - y.usedWidth < v && (y = g());
  for (var b = function(A) {
    return A && A.scaledLabelShown === d;
  }, m = n && n === sa.dequeue, w = n && n === sa.highQuality, x = n && n === sa.downscale, S, T = a + 1; T <= cs; T++) {
    var M = l.get(t, T);
    if (M) {
      S = M;
      break;
    }
  }
  var O = S && S.level === a + 1 ? S : null, P = function() {
    y.context.drawImage(O.texture.canvas, O.x, 0, O.width, O.height, y.usedWidth, 0, v, f);
  };
  if (y.context.setTransform(1, 0, 0, 1, 0, 0), y.context.clearRect(y.usedWidth, 0, v, c), b(O))
    P();
  else if (b(S))
    if (w) {
      for (var B = S.level; B > a; B--)
        O = i.getElement(t, e, r, B, sa.downscale);
      P();
    } else
      return i.queueElement(t, S.level - 1), S;
  else {
    var R;
    if (!m && !w && !x)
      for (var I = a - 1; I >= On; I--) {
        var E = l.get(t, I);
        if (E) {
          R = E;
          break;
        }
      }
    if (b(R))
      return i.queueElement(t, a), R;
    y.context.translate(y.usedWidth, 0), y.context.scale(u, u), this.drawElement(y.context, t, e, d, !1), y.context.scale(1 / u, 1 / u), y.context.translate(-y.usedWidth, 0);
  }
  return h = {
    x: y.usedWidth,
    texture: y,
    level: a,
    scale: u,
    width: v,
    height: f,
    scaledLabelShown: d
  }, y.usedWidth += Math.ceil(v + Iy), y.eleCaches.push(h), l.set(t, a, h), i.checkTextureFullness(y), h;
};
pt.invalidateElements = function(t) {
  for (var e = 0; e < t.length; e++)
    this.invalidateElement(t[e]);
};
pt.invalidateElement = function(t) {
  var e = this, r = e.lookup, a = [], n = r.isInvalid(t);
  if (n) {
    for (var i = On; i <= cs; i++) {
      var o = r.getForCachedKey(t, i);
      o && a.push(o);
    }
    var s = r.invalidate(t);
    if (s)
      for (var l = 0; l < a.length; l++) {
        var u = a[l], f = u.texture;
        f.invalidatedWidth += u.width, u.invalidated = !0, e.checkTextureUtility(f);
      }
    e.removeFromQueue(t);
  }
};
pt.checkTextureUtility = function(t) {
  t.invalidatedWidth >= zy * t.width && this.retireTexture(t);
};
pt.checkTextureFullness = function(t) {
  var e = this, r = e.getTextureQueue(t.height);
  t.usedWidth / t.width > Vy && t.fullnessChecks >= Gy ? Cr(r, t) : t.fullnessChecks++;
};
pt.retireTexture = function(t) {
  var e = this, r = t.height, a = e.getTextureQueue(r), n = this.lookup;
  Cr(a, t), t.retired = !0;
  for (var i = t.eleCaches, o = 0; o < i.length; o++) {
    var s = i[o];
    n.deleteCache(s.key, s.level);
  }
  Cs(i);
  var l = e.getRetiredTextureQueue(r);
  l.push(t);
};
pt.addTexture = function(t, e) {
  var r = this, a = r.getTextureQueue(t), n = {};
  return a.push(n), n.eleCaches = [], n.height = t, n.width = Math.max(By, e), n.usedWidth = 0, n.invalidatedWidth = 0, n.fullnessChecks = 0, n.canvas = r.renderer.makeOffscreenCanvas(n.width, n.height), n.context = n.canvas.getContext("2d"), n;
};
pt.recycleTexture = function(t, e) {
  for (var r = this, a = r.getTextureQueue(t), n = r.getRetiredTextureQueue(t), i = 0; i < n.length; i++) {
    var o = n[i];
    if (o.width >= e)
      return o.retired = !1, o.usedWidth = 0, o.invalidatedWidth = 0, o.fullnessChecks = 0, Cs(o.eleCaches), o.context.setTransform(1, 0, 0, 1, 0, 0), o.context.clearRect(0, 0, o.width, o.height), Cr(n, o), a.push(o), o;
  }
};
pt.queueElement = function(t, e) {
  var r = this, a = r.getElementQueue(), n = r.getElementKeyToQueue(), i = this.getKey(t), o = n[i];
  if (o)
    o.level = Math.max(o.level, e), o.eles.merge(t), o.reqs++, a.updateItem(o);
  else {
    var s = {
      eles: t.spawn().merge(t),
      level: e,
      reqs: 1,
      key: i
    };
    a.push(s), n[i] = s;
  }
};
pt.dequeue = function(t) {
  for (var e = this, r = e.getElementQueue(), a = e.getElementKeyToQueue(), n = [], i = e.lookup, o = 0; o < Xy && r.size() > 0; o++) {
    var s = r.pop(), l = s.key, u = s.eles[0], f = i.hasCache(u, s.level);
    if (a[l] = null, f)
      continue;
    n.push(s);
    var v = e.getBoundingBox(u);
    e.getElement(u, v, t, s.level, sa.dequeue);
  }
  return n;
};
pt.removeFromQueue = function(t) {
  var e = this, r = e.getElementQueue(), a = e.getElementKeyToQueue(), n = this.getKey(t), i = a[n];
  i != null && (i.eles.length === 1 ? (i.reqs = xs, r.updateItem(i), r.pop(), a[n] = null) : i.eles.unmerge(t));
};
pt.onDequeue = function(t) {
  this.onDequeues.push(t);
};
pt.offDequeue = function(t) {
  Cr(this.onDequeues, t);
};
pt.setupDequeueing = rh.setupDequeueing({
  deqRedrawThreshold: Wy,
  deqCost: Uy,
  deqAvgCost: Hy,
  deqNoDrawCost: qy,
  deqFastCost: Yy,
  deq: function(e, r, a) {
    return e.dequeue(r, a);
  },
  onDeqd: function(e, r) {
    for (var a = 0; a < e.onDequeues.length; a++) {
      var n = e.onDequeues[a];
      n(r);
    }
  },
  shouldRedraw: function(e, r, a, n) {
    for (var i = 0; i < r.length; i++)
      for (var o = r[i].eles, s = 0; s < o.length; s++) {
        var l = o[s].boundingBox();
        if (As(l, n))
          return !0;
      }
    return !1;
  },
  priority: function(e) {
    return e.renderer.beforeRenderPriorities.eleTxrDeq;
  }
});
var $y = 1, Ba = -4, jn = 2, _y = 3.99, Zy = 50, Qy = 50, Jy = 0.15, jy = 0.1, em = 0.9, tm = 0.9, rm = 1, of = 250, am = 4e3 * 4e3, sf = 32767, nm = !0, nh = function(e) {
  var r = this, a = r.renderer = e, n = a.cy;
  r.layersByLevel = {}, r.firstGet = !0, r.lastInvalidationTime = ur() - 2 * of, r.skipping = !1, r.eleTxrDeqs = n.collection(), r.scheduleElementRefinement = en(function() {
    r.refineElementTextures(r.eleTxrDeqs), r.eleTxrDeqs.unmerge(r.eleTxrDeqs);
  }, Qy), a.beforeRender(function(o, s) {
    s - r.lastInvalidationTime <= of ? r.skipping = !0 : r.skipping = !1;
  }, a.beforeRenderPriorities.lyrTxrSkip);
  var i = function(s, l) {
    return l.reqs - s.reqs;
  };
  r.layersQueue = new tn(i), r.setupDequeueing();
}, Tt = nh.prototype, lf = 0, im = Math.pow(2, 53) - 1;
Tt.makeLayer = function(t, e) {
  var r = Math.pow(2, e), a = Math.ceil(t.w * r), n = Math.ceil(t.h * r), i = this.renderer.makeOffscreenCanvas(a, n), o = {
    id: lf = ++lf % im,
    bb: t,
    level: e,
    width: a,
    height: n,
    canvas: i,
    context: i.getContext("2d"),
    eles: [],
    elesQueue: [],
    reqs: 0
  }, s = o.context, l = -o.bb.x1, u = -o.bb.y1;
  return s.scale(r, r), s.translate(l, u), o;
};
Tt.getLayers = function(t, e, r) {
  var a = this, n = a.renderer, i = n.cy, o = i.zoom(), s = a.firstGet;
  if (a.firstGet = !1, r == null) {
    if (r = Math.ceil(Ss(o * e)), r < Ba)
      r = Ba;
    else if (o >= _y || r > jn)
      return null;
  }
  a.validateLayersElesOrdering(r, t);
  var l = a.layersByLevel, u = Math.pow(2, r), f = l[r] = l[r] || [], v, d = a.levelIsComplete(r, t), h, c = function() {
    var P = function(C) {
      if (a.validateLayersElesOrdering(C, t), a.levelIsComplete(C, t))
        return h = l[C], !0;
    }, B = function(C) {
      if (!h)
        for (var A = r + C; Ba <= A && A <= jn && !P(A); A += C)
          ;
    };
    B(1), B(-1);
    for (var R = f.length - 1; R >= 0; R--) {
      var I = f[R];
      I.invalid && Cr(f, I);
    }
  };
  if (!d)
    c();
  else
    return f;
  var p = function() {
    if (!v) {
      v = St();
      for (var P = 0; P < t.length; P++)
        Zc(v, t[P].boundingBox());
    }
    return v;
  }, y = function(P) {
    P = P || {};
    var B = P.after;
    p();
    var R = Math.ceil(v.w * u), I = Math.ceil(v.h * u);
    if (R > sf || I > sf)
      return null;
    var E = R * I;
    if (E > am)
      return null;
    var C = a.makeLayer(v, r);
    if (B != null) {
      var A = f.indexOf(B) + 1;
      f.splice(A, 0, C);
    } else (P.insert === void 0 || P.insert) && f.unshift(C);
    return C;
  };
  if (a.skipping && !s)
    return null;
  for (var g = null, b = t.length / $y, m = !s, w = 0; w < t.length; w++) {
    var x = t[w], S = x._private.rscratch, T = S.imgLayerCaches = S.imgLayerCaches || {}, M = T[r];
    if (M) {
      g = M;
      continue;
    }
    if ((!g || g.eles.length >= b || !Xf(g.bb, x.boundingBox())) && (g = y({
      insert: !0,
      after: g
    }), !g))
      return null;
    h || m ? a.queueLayer(g, x) : a.drawEleInLayer(g, x, r, e), g.eles.push(x), T[r] = g;
  }
  return h || (m ? null : f);
};
Tt.getEleLevelForLayerLevel = function(t, e) {
  return t;
};
Tt.drawEleInLayer = function(t, e, r, a) {
  var n = this, i = this.renderer, o = t.context, s = e.boundingBox();
  s.w === 0 || s.h === 0 || !e.visible() || (r = n.getEleLevelForLayerLevel(r, a), i.setImgSmoothing(o, !1), i.drawCachedElement(o, e, null, null, r, nm), i.setImgSmoothing(o, !0));
};
Tt.levelIsComplete = function(t, e) {
  var r = this, a = r.layersByLevel[t];
  if (!a || a.length === 0)
    return !1;
  for (var n = 0, i = 0; i < a.length; i++) {
    var o = a[i];
    if (o.reqs > 0 || o.invalid)
      return !1;
    n += o.eles.length;
  }
  return n === e.length;
};
Tt.validateLayersElesOrdering = function(t, e) {
  var r = this.layersByLevel[t];
  if (r)
    for (var a = 0; a < r.length; a++) {
      for (var n = r[a], i = -1, o = 0; o < e.length; o++)
        if (n.eles[0] === e[o]) {
          i = o;
          break;
        }
      if (i < 0) {
        this.invalidateLayer(n);
        continue;
      }
      for (var s = i, o = 0; o < n.eles.length; o++)
        if (n.eles[o] !== e[s + o]) {
          this.invalidateLayer(n);
          break;
        }
    }
};
Tt.updateElementsInLayers = function(t, e) {
  for (var r = this, a = Za(t[0]), n = 0; n < t.length; n++)
    for (var i = a ? null : t[n], o = a ? t[n] : t[n].ele, s = o._private.rscratch, l = s.imgLayerCaches = s.imgLayerCaches || {}, u = Ba; u <= jn; u++) {
      var f = l[u];
      f && (i && r.getEleLevelForLayerLevel(f.level) !== i.level || e(f, o, i));
    }
};
Tt.haveLayers = function() {
  for (var t = this, e = !1, r = Ba; r <= jn; r++) {
    var a = t.layersByLevel[r];
    if (a && a.length > 0) {
      e = !0;
      break;
    }
  }
  return e;
};
Tt.invalidateElements = function(t) {
  var e = this;
  t.length !== 0 && (e.lastInvalidationTime = ur(), !(t.length === 0 || !e.haveLayers()) && e.updateElementsInLayers(t, function(a, n, i) {
    e.invalidateLayer(a);
  }));
};
Tt.invalidateLayer = function(t) {
  if (this.lastInvalidationTime = ur(), !t.invalid) {
    var e = t.level, r = t.eles, a = this.layersByLevel[e];
    Cr(a, t), t.elesQueue = [], t.invalid = !0, t.replacement && (t.replacement.invalid = !0);
    for (var n = 0; n < r.length; n++) {
      var i = r[n]._private.rscratch.imgLayerCaches;
      i && (i[e] = null);
    }
  }
};
Tt.refineElementTextures = function(t) {
  var e = this;
  e.updateElementsInLayers(t, function(a, n, i) {
    var o = a.replacement;
    if (o || (o = a.replacement = e.makeLayer(a.bb, a.level), o.replaces = a, o.eles = a.eles), !o.reqs)
      for (var s = 0; s < o.eles.length; s++)
        e.queueLayer(o, o.eles[s]);
  });
};
Tt.enqueueElementRefinement = function(t) {
  this.eleTxrDeqs.merge(t), this.scheduleElementRefinement();
};
Tt.queueLayer = function(t, e) {
  var r = this, a = r.layersQueue, n = t.elesQueue, i = n.hasId = n.hasId || {};
  if (!t.replacement) {
    if (e) {
      if (i[e.id()])
        return;
      n.push(e), i[e.id()] = !0;
    }
    t.reqs ? (t.reqs++, a.updateItem(t)) : (t.reqs = 1, a.push(t));
  }
};
Tt.dequeue = function(t) {
  for (var e = this, r = e.layersQueue, a = [], n = 0; n < rm && r.size() !== 0; ) {
    var i = r.peek();
    if (i.replacement) {
      r.pop();
      continue;
    }
    if (i.replaces && i !== i.replaces.replacement) {
      r.pop();
      continue;
    }
    if (i.invalid) {
      r.pop();
      continue;
    }
    var o = i.elesQueue.shift();
    o && (e.drawEleInLayer(i, o, i.level, t), n++), a.length === 0 && a.push(!0), i.elesQueue.length === 0 && (r.pop(), i.reqs = 0, i.replaces && e.applyLayerReplacement(i), e.requestRedraw());
  }
  return a;
};
Tt.applyLayerReplacement = function(t) {
  var e = this, r = e.layersByLevel[t.level], a = t.replaces, n = r.indexOf(a);
  if (!(n < 0 || a.invalid)) {
    r[n] = t;
    for (var i = 0; i < t.eles.length; i++) {
      var o = t.eles[i]._private, s = o.imgLayerCaches = o.imgLayerCaches || {};
      s && (s[t.level] = t);
    }
    e.requestRedraw();
  }
};
Tt.requestRedraw = en(function() {
  var t = this.renderer;
  t.redrawHint("eles", !0), t.redrawHint("drag", !0), t.redraw();
}, 100);
Tt.setupDequeueing = rh.setupDequeueing({
  deqRedrawThreshold: Zy,
  deqCost: Jy,
  deqAvgCost: jy,
  deqNoDrawCost: em,
  deqFastCost: tm,
  deq: function(e, r) {
    return e.dequeue(r);
  },
  onDeqd: Ts,
  shouldRedraw: Vf,
  priority: function(e) {
    return e.renderer.beforeRenderPriorities.lyrTxrDeq;
  }
});
var ih = {}, uf;
function om(t, e) {
  for (var r = 0; r < e.length; r++) {
    var a = e[r];
    t.lineTo(a.x, a.y);
  }
}
function sm(t, e, r) {
  for (var a, n = 0; n < e.length; n++) {
    var i = e[n];
    n === 0 && (a = i), t.lineTo(i.x, i.y);
  }
  t.quadraticCurveTo(r.x, r.y, a.x, a.y);
}
function ff(t, e, r) {
  t.beginPath && t.beginPath();
  for (var a = e, n = 0; n < a.length; n++) {
    var i = a[n];
    t.lineTo(i.x, i.y);
  }
  var o = r, s = r[0];
  t.moveTo(s.x, s.y);
  for (var n = 1; n < o.length; n++) {
    var i = o[n];
    t.lineTo(i.x, i.y);
  }
  t.closePath && t.closePath();
}
function lm(t, e, r, a, n) {
  t.beginPath && t.beginPath(), t.arc(r, a, n, 0, Math.PI * 2, !1);
  var i = e, o = i[0];
  t.moveTo(o.x, o.y);
  for (var s = 0; s < i.length; s++) {
    var l = i[s];
    t.lineTo(l.x, l.y);
  }
  t.closePath && t.closePath();
}
function um(t, e, r, a) {
  t.arc(e, r, a, 0, Math.PI * 2, !1);
}
ih.arrowShapeImpl = function(t) {
  return (uf || (uf = {
    polygon: om,
    "triangle-backcurve": sm,
    "triangle-tee": ff,
    "circle-triangle": lm,
    "triangle-cross": ff,
    circle: um
  }))[t];
};
var or = {};
or.drawElement = function(t, e, r, a, n, i) {
  var o = this;
  e.isNode() ? o.drawNode(t, e, r, a, n, i) : o.drawEdge(t, e, r, a, n, i);
};
or.drawElementOverlay = function(t, e) {
  var r = this;
  e.isNode() ? r.drawNodeOverlay(t, e) : r.drawEdgeOverlay(t, e);
};
or.drawElementUnderlay = function(t, e) {
  var r = this;
  e.isNode() ? r.drawNodeUnderlay(t, e) : r.drawEdgeUnderlay(t, e);
};
or.drawCachedElementPortion = function(t, e, r, a, n, i, o, s) {
  var l = this, u = r.getBoundingBox(e);
  if (!(u.w === 0 || u.h === 0)) {
    var f = r.getElement(e, u, a, n, i);
    if (f != null) {
      var v = s(l, e);
      if (v === 0)
        return;
      var d = o(l, e), h = u.x1, c = u.y1, p = u.w, y = u.h, g, b, m, w, x;
      if (d !== 0) {
        var S = r.getRotationPoint(e);
        m = S.x, w = S.y, t.translate(m, w), t.rotate(d), x = l.getImgSmoothing(t), x || l.setImgSmoothing(t, !0);
        var T = r.getRotationOffset(e);
        g = T.x, b = T.y;
      } else
        g = h, b = c;
      var M;
      v !== 1 && (M = t.globalAlpha, t.globalAlpha = M * v), t.drawImage(f.texture.canvas, f.x, 0, f.width, f.height, g, b, p, y), v !== 1 && (t.globalAlpha = M), d !== 0 && (t.rotate(-d), t.translate(-m, -w), x || l.setImgSmoothing(t, !1));
    } else
      r.drawElement(t, e);
  }
};
var fm = function() {
  return 0;
}, vm = function(e, r) {
  return e.getTextAngle(r, null);
}, hm = function(e, r) {
  return e.getTextAngle(r, "source");
}, cm = function(e, r) {
  return e.getTextAngle(r, "target");
}, dm = function(e, r) {
  return r.effectiveOpacity();
}, Wo = function(e, r) {
  return r.pstyle("text-opacity").pfValue * r.effectiveOpacity();
};
or.drawCachedElement = function(t, e, r, a, n, i) {
  var o = this, s = o.data, l = s.eleTxrCache, u = s.lblTxrCache, f = s.slbTxrCache, v = s.tlbTxrCache, d = e.boundingBox(), h = i === !0 ? l.reasons.highQuality : null;
  if (!(d.w === 0 || d.h === 0 || !e.visible()) && (!a || As(d, a))) {
    var c = e.isEdge(), p = e.element()._private.rscratch.badLine;
    o.drawElementUnderlay(t, e), o.drawCachedElementPortion(t, e, l, r, n, h, fm, dm), (!c || !p) && o.drawCachedElementPortion(t, e, u, r, n, h, vm, Wo), c && !p && (o.drawCachedElementPortion(t, e, f, r, n, h, hm, Wo), o.drawCachedElementPortion(t, e, v, r, n, h, cm, Wo)), o.drawElementOverlay(t, e);
  }
};
or.drawElements = function(t, e) {
  for (var r = this, a = 0; a < e.length; a++) {
    var n = e[a];
    r.drawElement(t, n);
  }
};
or.drawCachedElements = function(t, e, r, a) {
  for (var n = this, i = 0; i < e.length; i++) {
    var o = e[i];
    n.drawCachedElement(t, o, r, a);
  }
};
or.drawCachedNodes = function(t, e, r, a) {
  for (var n = this, i = 0; i < e.length; i++) {
    var o = e[i];
    o.isNode() && n.drawCachedElement(t, o, r, a);
  }
};
or.drawLayeredElements = function(t, e, r, a) {
  var n = this, i = n.data.lyrTxrCache.getLayers(e, r);
  if (i)
    for (var o = 0; o < i.length; o++) {
      var s = i[o], l = s.bb;
      l.w === 0 || l.h === 0 || t.drawImage(s.canvas, l.x1, l.y1, l.w, l.h);
    }
  else
    n.drawCachedElements(t, e, r, a);
};
var cr = {};
cr.drawEdge = function(t, e, r) {
  var a = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : !0, n = arguments.length > 4 && arguments[4] !== void 0 ? arguments[4] : !0, i = arguments.length > 5 && arguments[5] !== void 0 ? arguments[5] : !0, o = this, s = e._private.rscratch;
  if (!(i && !e.visible()) && !(s.badLine || s.allpts == null || isNaN(s.allpts[0]))) {
    var l;
    r && (l = r, t.translate(-l.x1, -l.y1));
    var u = i ? e.pstyle("opacity").value : 1, f = i ? e.pstyle("line-opacity").value : 1, v = e.pstyle("curve-style").value, d = e.pstyle("line-style").value, h = e.pstyle("width").pfValue, c = e.pstyle("line-cap").value, p = e.pstyle("line-outline-width").value, y = e.pstyle("line-outline-color").value, g = u * f, b = u * f, m = function() {
      var C = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : g;
      v === "straight-triangle" ? (o.eleStrokeStyle(t, e, C), o.drawEdgeTrianglePath(e, t, s.allpts)) : (t.lineWidth = h, t.lineCap = c, o.eleStrokeStyle(t, e, C), o.drawEdgePath(e, t, s.allpts, d), t.lineCap = "butt");
    }, w = function() {
      var C = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : g;
      if (t.lineWidth = h + p, t.lineCap = c, p > 0)
        o.colorStrokeStyle(t, y, C);
      else {
        t.lineCap = "butt";
        return;
      }
      v === "straight-triangle" ? o.drawEdgeTrianglePath(e, t, s.allpts) : (o.drawEdgePath(e, t, s.allpts, d), t.lineCap = "butt");
    }, x = function() {
      n && o.drawEdgeOverlay(t, e);
    }, S = function() {
      n && o.drawEdgeUnderlay(t, e);
    }, T = function() {
      var C = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : b;
      o.drawArrowheads(t, e, C);
    }, M = function() {
      o.drawElementText(t, e, null, a);
    };
    t.lineJoin = "round";
    var O = e.pstyle("ghost").value === "yes";
    if (O) {
      var P = e.pstyle("ghost-offset-x").pfValue, B = e.pstyle("ghost-offset-y").pfValue, R = e.pstyle("ghost-opacity").value, I = g * R;
      t.translate(P, B), m(I), T(I), t.translate(-P, -B);
    } else
      w();
    S(), m(), T(), x(), M(), r && t.translate(l.x1, l.y1);
  }
};
var oh = function(e) {
  if (!["overlay", "underlay"].includes(e))
    throw new Error("Invalid state");
  return function(r, a) {
    var n;
    if (a.visible()) {
      var i = a.pstyle("".concat(e, "-opacity")).value;
      if (i !== 0) {
        var o = this, s = o.usePaths(), l = a._private.rscratch, u = a.pstyle("".concat(e, "-padding")).pfValue, f = 2 * u;
        r.lineWidth = f, l.edgeType === "self" && !s ? r.lineCap = "butt" : r.lineCap = "round";
        var v = (n = a.pstyle("".concat(e, "-fill"))) === null || n === void 0 ? void 0 : n.value;
        if (v === "linear-gradient" || v === "radial-gradient") {
          var d = o.createGradientStyleFor(r, e, a, v, i);
          if (d)
            r.strokeStyle = d;
          else {
            var h = a.pstyle("".concat(e, "-color")).value;
            o.colorStrokeStyle(r, h, i);
          }
        } else {
          var c = a.pstyle("".concat(e, "-color")).value;
          o.colorStrokeStyle(r, c, i);
        }
        o.drawEdgePath(a, r, l.allpts, "solid");
      }
    }
  };
};
cr.drawEdgeOverlay = oh("overlay");
cr.drawEdgeUnderlay = oh("underlay");
cr.drawEdgePath = function(t, e, r, a) {
  var n = t._private.rscratch, i = e, o, s = !1, l = this.usePaths(), u = t.pstyle("line-dash-pattern").pfValue, f = t.pstyle("line-dash-offset").pfValue;
  if (l) {
    var v = r.join("$"), d = n.pathCacheKey && n.pathCacheKey === v;
    d ? (o = e = n.pathCache, s = !0) : (o = e = new Path2D(), n.pathCacheKey = v, n.pathCache = o);
  }
  if (i.setLineDash)
    switch (a) {
      case "dotted":
        i.setLineDash([1, 1]);
        break;
      case "dashed":
        i.setLineDash(u), i.lineDashOffset = f;
        break;
      case "solid":
        i.setLineDash([]);
        break;
    }
  if (!s && !n.badLine)
    switch (e.beginPath && e.beginPath(), e.moveTo(r[0], r[1]), n.edgeType) {
      case "bezier":
      case "self":
      case "compound":
      case "multibezier":
        for (var h = 2; h + 3 < r.length; h += 4)
          e.quadraticCurveTo(r[h], r[h + 1], r[h + 2], r[h + 3]);
        break;
      case "straight":
      case "haystack":
        for (var c = 2; c + 1 < r.length; c += 2)
          e.lineTo(r[c], r[c + 1]);
        break;
      case "segments":
        if (n.isRound) {
          var p = kt(n.roundCorners), y;
          try {
            for (p.s(); !(y = p.n()).done; ) {
              var g = y.value;
              Kv(e, g);
            }
          } catch (m) {
            p.e(m);
          } finally {
            p.f();
          }
          e.lineTo(r[r.length - 2], r[r.length - 1]);
        } else
          for (var b = 2; b + 1 < r.length; b += 2)
            e.lineTo(r[b], r[b + 1]);
        break;
    }
  e = i, l ? e.stroke(o) : e.stroke(), e.setLineDash && e.setLineDash([]);
};
cr.drawEdgeTrianglePath = function(t, e, r) {
  e.fillStyle = e.strokeStyle;
  for (var a = t.pstyle("width").pfValue, n = 0; n + 1 < r.length; n += 2) {
    var i = [r[n + 2] - r[n], r[n + 3] - r[n + 1]], o = Math.sqrt(i[0] * i[0] + i[1] * i[1]), s = [i[1] / o, -i[0] / o], l = [s[0] * a / 2, s[1] * a / 2];
    e.beginPath(), e.moveTo(r[n] - l[0], r[n + 1] - l[1]), e.lineTo(r[n] + l[0], r[n + 1] + l[1]), e.lineTo(r[n + 2], r[n + 3]), e.closePath(), e.fill();
  }
};
cr.drawArrowheads = function(t, e, r) {
  var a = e._private.rscratch, n = a.edgeType === "haystack";
  n || this.drawArrowhead(t, e, "source", a.arrowStartX, a.arrowStartY, a.srcArrowAngle, r), this.drawArrowhead(t, e, "mid-target", a.midX, a.midY, a.midtgtArrowAngle, r), this.drawArrowhead(t, e, "mid-source", a.midX, a.midY, a.midsrcArrowAngle, r), n || this.drawArrowhead(t, e, "target", a.arrowEndX, a.arrowEndY, a.tgtArrowAngle, r);
};
cr.drawArrowhead = function(t, e, r, a, n, i, o) {
  if (!(isNaN(a) || a == null || isNaN(n) || n == null || isNaN(i) || i == null)) {
    var s = this, l = e.pstyle(r + "-arrow-shape").value;
    if (l !== "none") {
      var u = e.pstyle(r + "-arrow-fill").value === "hollow" ? "both" : "filled", f = e.pstyle(r + "-arrow-fill").value, v = e.pstyle("width").pfValue, d = e.pstyle(r + "-arrow-width"), h = d.value === "match-line" ? v : d.pfValue;
      d.units === "%" && (h *= v);
      var c = e.pstyle("opacity").value;
      o === void 0 && (o = c);
      var p = t.globalCompositeOperation;
      (o !== 1 || f === "hollow") && (t.globalCompositeOperation = "destination-out", s.colorFillStyle(t, [255, 255, 255], 1), s.colorStrokeStyle(t, [255, 255, 255], 1), s.drawArrowShape(e, t, u, v, l, h, a, n, i, r), t.globalCompositeOperation = p);
      var y = e.pstyle(r + "-arrow-color").value;
      s.colorFillStyle(t, y, o), s.colorStrokeStyle(t, y, o), s.drawArrowShape(e, t, f, v, l, h, a, n, i, r);
    }
  }
};
cr.drawArrowShape = function(t, e, r, a, n, i, o, s, l, u) {
  var f = this, v = this.usePaths() && n !== "triangle-cross", d = !1, h, c = e, p = {
    x: o,
    y: s
  }, y = f.arrowShapes[n], g = qt(t, u), b = this.getArrowWidth(a, g);
  if (v) {
    var m = f.arrowPathCache = f.arrowPathCache || [], w = Hr(n), x = m[w];
    x != null ? (h = e = x, d = !0) : (h = e = new Path2D(), m[w] = h);
  }
  d || (e.beginPath && e.beginPath(), v ? y.draw(e, 1, 0, {
    x: 0,
    y: 0
  }, 1) : y.draw(e, b, l, p, a), e.closePath && e.closePath()), e = c, v && (e.translate(o, s), e.rotate(l), e.scale(b, b)), (r === "filled" || r === "both") && (v ? e.fill(h) : e.fill()), (r === "hollow" || r === "both") && (e.lineWidth = i / (v ? b : 1), e.lineJoin = "miter", v ? e.stroke(h) : e.stroke()), v && (e.scale(1 / b, 1 / b), e.rotate(-l), e.translate(-o, -s));
};
var Gs = {};
Gs.safeDrawImage = function(t, e, r, a, n, i, o, s, l, u) {
  if (!(n <= 0 || i <= 0 || l <= 0 || u <= 0))
    try {
      t.drawImage(e, r, a, n, i, o, s, l, u);
    } catch (f) {
      Ze(f);
    }
};
Gs.drawInscribedImage = function(t, e, r, a, n) {
  var i = this, o = r.position(), s = o.x, l = o.y, u = r.cy().style(), f = u.getIndexedStyle.bind(u), v = f(r, "background-fit", "value", a), d = f(r, "background-repeat", "value", a), h = r.width(), c = r.height(), p = r.padding() * 2, y = h + (f(r, "background-width-relative-to", "value", a) === "inner" ? 0 : p), g = c + (f(r, "background-height-relative-to", "value", a) === "inner" ? 0 : p), b = r._private.rscratch, m = f(r, "background-clip", "value", a), w = m === "node", x = f(r, "background-image-opacity", "value", a) * n, S = f(r, "background-image-smoothing", "value", a), T = r.pstyle("corner-radius").value;
  T !== "auto" && (T = r.pstyle("corner-radius").pfValue);
  var M = e.width || e.cachedW, O = e.height || e.cachedH;
  (M == null || O == null) && (document.body.appendChild(e), M = e.cachedW = e.width || e.offsetWidth, O = e.cachedH = e.height || e.offsetHeight, document.body.removeChild(e));
  var P = M, B = O;
  if (f(r, "background-width", "value", a) !== "auto" && (f(r, "background-width", "units", a) === "%" ? P = f(r, "background-width", "pfValue", a) * y : P = f(r, "background-width", "pfValue", a)), f(r, "background-height", "value", a) !== "auto" && (f(r, "background-height", "units", a) === "%" ? B = f(r, "background-height", "pfValue", a) * g : B = f(r, "background-height", "pfValue", a)), !(P === 0 || B === 0)) {
    if (v === "contain") {
      var R = Math.min(y / P, g / B);
      P *= R, B *= R;
    } else if (v === "cover") {
      var R = Math.max(y / P, g / B);
      P *= R, B *= R;
    }
    var I = s - y / 2, E = f(r, "background-position-x", "units", a), C = f(r, "background-position-x", "pfValue", a);
    E === "%" ? I += (y - P) * C : I += C;
    var A = f(r, "background-offset-x", "units", a), D = f(r, "background-offset-x", "pfValue", a);
    A === "%" ? I += (y - P) * D : I += D;
    var L = l - g / 2, z = f(r, "background-position-y", "units", a), F = f(r, "background-position-y", "pfValue", a);
    z === "%" ? L += (g - B) * F : L += F;
    var k = f(r, "background-offset-y", "units", a), U = f(r, "background-offset-y", "pfValue", a);
    k === "%" ? L += (g - B) * U : L += U, b.pathCache && (I -= s, L -= l, s = 0, l = 0);
    var Y = t.globalAlpha;
    t.globalAlpha = x;
    var Z = i.getImgSmoothing(t), W = !1;
    if (S === "no" && Z ? (i.setImgSmoothing(t, !1), W = !0) : S === "yes" && !Z && (i.setImgSmoothing(t, !0), W = !0), d === "no-repeat")
      w && (t.save(), b.pathCache ? t.clip(b.pathCache) : (i.nodeShapes[i.getNodeShape(r)].draw(t, s, l, y, g, T, b), t.clip())), i.safeDrawImage(t, e, 0, 0, M, O, I, L, P, B), w && t.restore();
    else {
      var X = t.createPattern(e, d);
      t.fillStyle = X, i.nodeShapes[i.getNodeShape(r)].draw(t, s, l, y, g, T, b), t.translate(I, L), t.fill(), t.translate(-I, -L);
    }
    t.globalAlpha = Y, W && i.setImgSmoothing(t, Z);
  }
};
var $r = {};
$r.eleTextBiggerThanMin = function(t, e) {
  if (!e) {
    var r = t.cy().zoom(), a = this.getPixelRatio(), n = Math.ceil(Ss(r * a));
    e = Math.pow(2, n);
  }
  var i = t.pstyle("font-size").pfValue * e, o = t.pstyle("min-zoomed-font-size").pfValue;
  return !(i < o);
};
$r.drawElementText = function(t, e, r, a, n) {
  var i = arguments.length > 5 && arguments[5] !== void 0 ? arguments[5] : !0, o = this;
  if (a == null) {
    if (i && !o.eleTextBiggerThanMin(e))
      return;
  } else if (a === !1)
    return;
  if (e.isNode()) {
    var s = e.pstyle("label");
    if (!s || !s.value)
      return;
    var l = o.getLabelJustification(e), u = e.pstyle("text-metrics").strValue === "glyph";
    t.textAlign = l, t.textBaseline = u ? "alphabetic" : "bottom";
  } else {
    var f = e.element()._private.rscratch.badLine, v = e.pstyle("label"), d = e.pstyle("source-label"), h = e.pstyle("target-label");
    if (f || (!v || !v.value) && (!d || !d.value) && (!h || !h.value))
      return;
    t.textAlign = "center", t.textBaseline = "bottom";
  }
  var c = !r, p;
  r && (p = r, t.translate(-p.x1, -p.y1)), n == null ? (o.drawText(t, e, null, c, i), e.isEdge() && (o.drawText(t, e, "source", c, i), o.drawText(t, e, "target", c, i))) : o.drawText(t, e, n, c, i), r && t.translate(p.x1, p.y1);
};
$r.getFontCache = function(t) {
  var e;
  this.fontCaches = this.fontCaches || [];
  for (var r = 0; r < this.fontCaches.length; r++)
    if (e = this.fontCaches[r], e.context === t)
      return e;
  return e = {
    context: t
  }, this.fontCaches.push(e), e;
};
$r.setupTextStyle = function(t, e) {
  var r = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : !0, a = e.pstyle("font-style").strValue, n = e.pstyle("font-size").pfValue + "px", i = e.pstyle("font-family").strValue, o = e.pstyle("font-weight").strValue, s = r ? e.effectiveOpacity() * e.pstyle("text-opacity").value : 1, l = e.pstyle("text-outline-opacity").value * s, u = e.pstyle("color").value, f = e.pstyle("text-outline-color").value;
  t.font = a + " " + o + " " + n + " " + i, t.lineJoin = "round", this.colorFillStyle(t, u, s), this.colorStrokeStyle(t, f, l);
};
function gm(t, e, r, a, n) {
  var i = Math.min(a, n), o = i / 2, s = e + a / 2, l = r + n / 2;
  t.beginPath(), t.arc(s, l, o, 0, Math.PI * 2), t.closePath();
}
function vf(t, e, r, a, n) {
  var i = arguments.length > 5 && arguments[5] !== void 0 ? arguments[5] : 5, o = Math.min(i, a / 2, n / 2);
  t.beginPath(), t.moveTo(e + o, r), t.lineTo(e + a - o, r), t.quadraticCurveTo(e + a, r, e + a, r + o), t.lineTo(e + a, r + n - o), t.quadraticCurveTo(e + a, r + n, e + a - o, r + n), t.lineTo(e + o, r + n), t.quadraticCurveTo(e, r + n, e, r + n - o), t.lineTo(e, r + o), t.quadraticCurveTo(e, r, e + o, r), t.closePath();
}
$r.getTextAngle = function(t, e) {
  var r, a = t._private, n = a.rscratch, i = e ? e + "-" : "", o = t.pstyle(i + "text-rotation");
  if (o.strValue === "autorotate") {
    var s = Ct(n, "labelAngle", e);
    r = t.isEdge() ? s : 0;
  } else o.strValue === "none" ? r = 0 : r = o.pfValue;
  return r;
};
$r.drawText = function(t, e, r) {
  var a = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : !0, n = arguments.length > 4 && arguments[4] !== void 0 ? arguments[4] : !0, i = e._private, o = i.rscratch, s = n ? e.effectiveOpacity() : 1;
  if (!(n && (s === 0 || e.pstyle("text-opacity").value === 0))) {
    r === "main" && (r = null);
    var l = Ct(o, "labelX", r), u = Ct(o, "labelY", r), f, v, d = this.getLabelText(e, r);
    if (d != null && d !== "" && !isNaN(l) && !isNaN(u)) {
      this.setupTextStyle(t, e, n);
      var h = r ? r + "-" : "", c = Ct(o, "labelWidth", r), p = Ct(o, "labelHeight", r), y = Ct(o, "labelActualDescent", r), g = e.pstyle(h + "text-margin-x").pfValue, b = e.pstyle(h + "text-margin-y").pfValue, m = e.isEdge(), w = e.pstyle("text-halign").value, x = e.pstyle("text-valign").value;
      m && (w = "center", x = "center"), l += g, u += b;
      var S;
      a ? S = this.getTextAngle(e, r) : S = 0, S !== 0 && (f = l, v = u, t.translate(f, v), t.rotate(S), l = 0, u = 0);
      var T = qa(w), M = Ya(x);
      switch (M) {
        case "top":
          break;
        case "center":
          u += p / 2;
          break;
        case "bottom":
          u += p;
          break;
      }
      var O = e.pstyle("text-background-opacity").value, P = e.pstyle("text-border-opacity").value, B = e.pstyle("text-border-width").pfValue, R = e.pstyle("text-background-padding").pfValue, I = e.pstyle("text-background-shape").strValue, E = I === "round-rectangle" || I === "roundrectangle", C = I === "circle", A = 2;
      if (O > 0 || B > 0 && P > 0) {
        var D = t.fillStyle, L = t.strokeStyle, z = t.lineWidth, F = e.pstyle("text-background-color").value, k = e.pstyle("text-border-color").value, U = e.pstyle("text-border-style").value, Y = O > 0, Z = B > 0 && P > 0, W = l - R;
        switch (T) {
          case "left":
            W -= c;
            break;
          case "center":
            W -= c / 2;
            break;
        }
        var X = u - p - R, ee = c + 2 * R, re = p + 2 * R;
        if (Y && this.colorFillStyle(t, F, O * s), Z && (this.colorStrokeStyle(t, k, P * s), t.lineWidth = B, t.setLineDash))
          switch (U) {
            case "dotted":
              t.setLineDash([1, 1]);
              break;
            case "dashed":
              t.setLineDash([4, 2]);
              break;
            case "double":
              t.lineWidth = B / 4, t.setLineDash([]);
              break;
            default:
              t.setLineDash([]);
              break;
          }
        if (E ? (t.beginPath(), vf(t, W, X, ee, re, A)) : C ? (t.beginPath(), gm(t, W, X, ee, re)) : (t.beginPath(), t.rect(W, X, ee, re)), Y && t.fill(), Z && t.stroke(), Z && U === "double") {
          var V = B / 2;
          t.beginPath(), E ? vf(t, W + V, X + V, ee - 2 * V, re - 2 * V, A) : t.rect(W + V, X + V, ee - 2 * V, re - 2 * V), t.stroke();
        }
        t.fillStyle = D, t.strokeStyle = L, t.lineWidth = z, t.setLineDash && t.setLineDash([]);
      }
      var G = 2 * e.pstyle("text-outline-width").pfValue;
      if (G > 0 && (t.lineWidth = G), u -= y, e.pstyle("text-wrap").value === "wrap") {
        var H = Ct(o, "labelWrapCachedLines", r), K = Ct(o, "labelLineHeight", r), te = c / 2, ae = this.getLabelJustification(e);
        switch (ae === "auto" || (T === "left" ? ae === "left" ? l += -c : ae === "center" && (l += -te) : T === "center" ? ae === "left" ? l += -te : ae === "right" && (l += te) : T === "right" && (ae === "center" ? l += te : ae === "right" && (l += c))), M) {
          case "top":
            u -= (H.length - 1) * K;
            break;
          case "center":
          case "bottom":
            u -= (H.length - 1) * K;
            break;
        }
        for (var me = 0; me < H.length; me++)
          G > 0 && t.strokeText(H[me], l, u), t.fillText(H[me], l, u), u += K;
      } else
        G > 0 && t.strokeText(d, l, u), t.fillText(d, l, u);
      S !== 0 && (t.rotate(-S), t.translate(-f, -v));
    }
  }
};
var Pr = {};
Pr.drawNode = function(t, e, r) {
  var a = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : !0, n = arguments.length > 4 && arguments[4] !== void 0 ? arguments[4] : !0, i = arguments.length > 5 && arguments[5] !== void 0 ? arguments[5] : !0, o = this, s, l, u = e._private, f = u.rscratch, v = e.position();
  if (!(!Te(v.x) || !Te(v.y)) && !(i && !e.visible())) {
    var d = i ? e.effectiveOpacity() : 1, h = o.usePaths(), c, p = !1, y = e.padding();
    s = e.width() + 2 * y, l = e.height() + 2 * y;
    var g;
    r && (g = r, t.translate(-g.x1, -g.y1));
    for (var b = e.pstyle("background-image"), m = b.value, w = new Array(m.length), x = new Array(m.length), S = 0, T = 0; T < m.length; T++) {
      var M = m[T], O = w[T] = M != null && M !== "none";
      if (O) {
        var P = e.cy().style().getIndexedStyle(e, "background-image-crossorigin", "value", T);
        S++, x[T] = o.getCachedImage(M, P, function() {
          u.backgroundTimestamp = Date.now(), e.emitAndNotify("background");
        });
      }
    }
    var B = e.pstyle("background-blacken").value, R = e.pstyle("border-width").pfValue, I = e.pstyle("background-opacity").value * d, E = e.pstyle("border-color").value, C = e.pstyle("border-style").value, A = e.pstyle("border-join").value, D = e.pstyle("border-cap").value, L = e.pstyle("border-position").value, z = e.pstyle("border-dash-pattern").pfValue, F = e.pstyle("border-dash-offset").pfValue, k = e.pstyle("border-opacity").value * d, U = e.pstyle("outline-width").pfValue, Y = e.pstyle("outline-color").value, Z = e.pstyle("outline-style").value, W = e.pstyle("outline-opacity").value * d, X = e.pstyle("outline-offset").value, ee = e.pstyle("corner-radius").value;
    ee !== "auto" && (ee = e.pstyle("corner-radius").pfValue);
    var re = function() {
      var Se = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : I;
      o.eleFillStyle(t, e, Se);
    }, V = function() {
      var Se = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : k;
      o.colorStrokeStyle(t, E, Se);
    }, G = function() {
      var Se = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : W;
      o.colorStrokeStyle(t, Y, Se);
    }, H = function(Se, ne, ie, $) {
      var N = o.nodePathCache = o.nodePathCache || [], q = zf(ie === "polygon" ? ie + "," + $.join(",") : ie, "" + ne, "" + Se, "" + ee), _ = N[q], Q, J = !1;
      return _ != null ? (Q = _, J = !0, f.pathCache = Q) : (Q = new Path2D(), N[q] = f.pathCache = Q), {
        path: Q,
        cacheHit: J
      };
    }, K = e.pstyle("shape").strValue, te = e.pstyle("shape-polygon-points").pfValue;
    if (h) {
      t.translate(v.x, v.y);
      var ae = H(s, l, K, te);
      c = ae.path, p = ae.cacheHit;
    }
    var me = function() {
      if (!p) {
        var Se = v;
        h && (Se = {
          x: 0,
          y: 0
        }), o.nodeShapes[o.getNodeShape(e)].draw(c || t, Se.x, Se.y, s, l, ee, f);
      }
      h ? t.fill(c) : t.fill();
    }, Ae = function() {
      for (var Se = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : d, ne = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : !0, ie = u.backgrounding, $ = 0, N = 0; N < x.length; N++)
        if (w[N]) {
          var q = e.cy().style().getIndexedStyle(e, "background-image-containment", "value", N);
          if (ne && q === "over" || !ne && q === "inside") {
            $++;
            continue;
          }
          w[N] && x[N].complete && !x[N].error && ($++, o.drawInscribedImage(t, x[N], e, N, Se));
        }
      u.backgrounding = $ !== S, ie !== u.backgrounding && e.updateStyle(!1);
    }, pe = function() {
      var Se = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : !1, ne = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : d;
      o.hasPie(e) && (o.drawPie(t, e, ne), Se && (h || o.nodeShapes[o.getNodeShape(e)].draw(t, v.x, v.y, s, l, ee, f)));
    }, le = function() {
      var Se = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : !1, ne = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : d;
      o.hasStripe(e) && (t.save(), h ? t.clip(f.pathCache) : (o.nodeShapes[o.getNodeShape(e)].draw(t, v.x, v.y, s, l, ee, f), t.clip()), o.drawStripe(t, e, ne), t.restore(), Se && (h || o.nodeShapes[o.getNodeShape(e)].draw(t, v.x, v.y, s, l, ee, f)));
    }, ve = function() {
      var Se = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : d, ne = (B > 0 ? B : -B) * Se, ie = B > 0 ? 0 : 255;
      B !== 0 && (o.colorFillStyle(t, [ie, ie, ie], ne), h ? t.fill(c) : t.fill());
    }, ue = function() {
      if (R > 0) {
        if (t.lineWidth = R, t.lineCap = D, t.lineJoin = A, t.setLineDash)
          switch (C) {
            case "dotted":
              t.setLineDash([1, 1]);
              break;
            case "dashed":
              t.setLineDash(z), t.lineDashOffset = F;
              break;
            case "solid":
            case "double":
              t.setLineDash([]);
              break;
          }
        if (L !== "center") {
          if (t.save(), t.lineWidth *= 2, L === "inside")
            h ? t.clip(c) : t.clip();
          else {
            var Se = new Path2D();
            Se.rect(-s / 2 - R, -l / 2 - R, s + 2 * R, l + 2 * R), Se.addPath(c), t.clip(Se, "evenodd");
          }
          h ? t.stroke(c) : t.stroke(), t.restore();
        } else
          h ? t.stroke(c) : t.stroke();
        if (C === "double") {
          t.lineWidth = R / 3;
          var ne = t.globalCompositeOperation;
          t.globalCompositeOperation = "destination-out", h ? t.stroke(c) : t.stroke(), t.globalCompositeOperation = ne;
        }
        t.setLineDash && t.setLineDash([]);
      }
    }, ye = function() {
      if (U > 0) {
        if (t.lineWidth = U, t.lineCap = "butt", t.setLineDash)
          switch (Z) {
            case "dotted":
              t.setLineDash([1, 1]);
              break;
            case "dashed":
              t.setLineDash([4, 2]);
              break;
            case "solid":
            case "double":
              t.setLineDash([]);
              break;
          }
        var Se = v;
        h && (Se = {
          x: 0,
          y: 0
        });
        var ne = o.getNodeShape(e), ie = R;
        L === "inside" && (ie = 0), L === "outside" && (ie *= 2);
        var $ = (s + ie + (U + X)) / s, N = (l + ie + (U + X)) / l, q = s * $, _ = l * N, Q = o.nodeShapes[ne].points, J;
        if (h) {
          var oe = H(q, _, ne, Q);
          J = oe.path;
        }
        if (ne === "ellipse")
          o.drawEllipsePath(J || t, Se.x, Se.y, q, _);
        else if (["round-diamond", "round-heptagon", "round-hexagon", "round-octagon", "round-pentagon", "round-polygon", "round-triangle", "round-tag"].includes(ne)) {
          var j = 0, fe = 0, he = 0;
          ne === "round-diamond" ? j = (ie + X + U) * 1.4 : ne === "round-heptagon" ? (j = (ie + X + U) * 1.075, he = -(ie / 2 + X + U) / 35) : ne === "round-hexagon" ? j = (ie + X + U) * 1.12 : ne === "round-pentagon" ? (j = (ie + X + U) * 1.13, he = -(ie / 2 + X + U) / 15) : ne === "round-tag" ? (j = (ie + X + U) * 1.12, fe = (ie / 2 + U + X) * 0.07) : ne === "round-triangle" && (j = (ie + X + U) * (Math.PI / 2), he = -(ie + X / 2 + U) / Math.PI), j !== 0 && ($ = (s + j) / s, q = s * $, ["round-hexagon", "round-tag"].includes(ne) || (N = (l + j) / l, _ = l * N)), ee = ee === "auto" ? jf(q, _) : ee;
          for (var ce = q / 2, Me = _ / 2, ge = ee + (ie + U + X) / 2, se = new Array(Q.length / 2), Ee = new Array(Q.length / 2), de = 0; de < Q.length / 2; de++)
            se[de] = {
              x: Se.x + fe + ce * Q[de * 2],
              y: Se.y + he + Me * Q[de * 2 + 1]
            };
          var xe, Ue, Oe, Pe, Ke = se.length;
          for (Ue = se[Ke - 1], xe = 0; xe < Ke; xe++)
            Oe = se[xe % Ke], Pe = se[(xe + 1) % Ke], Ee[xe] = zs(Ue, Oe, Pe, ge), Ue = Oe, Oe = Pe;
          o.drawRoundPolygonPath(J || t, Se.x + fe, Se.y + he, s * $, l * N, Q, Ee);
        } else if (["roundrectangle", "round-rectangle"].includes(ne))
          ee = ee === "auto" ? Sr(q, _) : ee, o.drawRoundRectanglePath(J || t, Se.x, Se.y, q, _, ee + (ie + U + X) / 2);
        else if (["cutrectangle", "cut-rectangle"].includes(ne))
          ee = ee === "auto" ? Ds() : ee, o.drawCutRectanglePath(J || t, Se.x, Se.y, q, _, null, ee + (ie + U + X) / 4);
        else if (["bottomroundrectangle", "bottom-round-rectangle"].includes(ne))
          ee = ee === "auto" ? Sr(q, _) : ee, o.drawBottomRoundRectanglePath(J || t, Se.x, Se.y, q, _, ee + (ie + U + X) / 2);
        else if (ne === "barrel")
          o.drawBarrelPath(J || t, Se.x, Se.y, q, _);
        else if (ne.startsWith("polygon") || ["rhomboid", "right-rhomboid", "round-tag", "tag", "vee"].includes(ne)) {
          var He = (ie + U + X) / s;
          Q = Wn(Xn(Q, He)), o.drawPolygonPath(J || t, Se.x, Se.y, s, l, Q);
        } else {
          var Je = (ie + U + X) / s;
          Q = Wn(Xn(Q, -Je)), o.drawPolygonPath(J || t, Se.x, Se.y, s, l, Q);
        }
        if (h ? t.stroke(J) : t.stroke(), Z === "double") {
          t.lineWidth = ie / 3;
          var $e = t.globalCompositeOperation;
          t.globalCompositeOperation = "destination-out", h ? t.stroke(J) : t.stroke(), t.globalCompositeOperation = $e;
        }
        t.setLineDash && t.setLineDash([]);
      }
    }, we = function() {
      n && o.drawNodeOverlay(t, e, v, s, l);
    }, be = function() {
      n && o.drawNodeUnderlay(t, e, v, s, l);
    }, Ce = function() {
      o.drawElementText(t, e, null, a);
    }, Le = e.pstyle("ghost").value === "yes";
    if (Le) {
      var Be = e.pstyle("ghost-offset-x").pfValue, Ve = e.pstyle("ghost-offset-y").pfValue, ze = e.pstyle("ghost-opacity").value, Fe = ze * d;
      t.translate(Be, Ve), G(), ye(), re(ze * I), me(), Ae(Fe, !0), V(ze * k), ue(), pe(B !== 0 || R !== 0), le(B !== 0 || R !== 0), Ae(Fe, !1), ve(Fe), t.translate(-Be, -Ve);
    }
    h && t.translate(-v.x, -v.y), be(), h && t.translate(v.x, v.y), G(), ye(), re(), me(), Ae(d, !0), V(), ue(), pe(B !== 0 || R !== 0), le(B !== 0 || R !== 0), Ae(d, !1), ve(), h && t.translate(-v.x, -v.y), Ce(), we(), r && t.translate(g.x1, g.y1);
  }
};
var sh = function(e) {
  if (!["overlay", "underlay"].includes(e))
    throw new Error("Invalid state");
  return function(r, a, n, i, o) {
    var s = this;
    if (a.visible()) {
      var l = a.pstyle("".concat(e, "-padding")).pfValue, u = a.pstyle("".concat(e, "-opacity")).value, f = a.pstyle("".concat(e, "-shape")).value, v = a.pstyle("".concat(e, "-corner-radius")).value;
      if (u > 0) {
        var d;
        if (n = n || a.position(), i == null || o == null) {
          var h = a.padding();
          i = a.width() + 2 * h, o = a.height() + 2 * h;
        }
        var c = (d = a.pstyle("".concat(e, "-fill"))) === null || d === void 0 ? void 0 : d.value;
        if (c === "linear-gradient" || c === "radial-gradient") {
          var p = s.createGradientStyleFor(r, e, a, c, u);
          if (p)
            r.fillStyle = p;
          else {
            var y = a.pstyle("".concat(e, "-color")).value;
            s.colorFillStyle(r, y, u);
          }
        } else {
          var g = a.pstyle("".concat(e, "-color")).value;
          s.colorFillStyle(r, g, u);
        }
        s.nodeShapes[f].draw(r, n.x, n.y, i + l * 2, o + l * 2, v), r.fill();
      }
    }
  };
};
Pr.drawNodeOverlay = sh("overlay");
Pr.drawNodeUnderlay = sh("underlay");
Pr.hasPie = function(t) {
  return t = t[0], t._private.hasPie;
};
Pr.hasStripe = function(t) {
  return t = t[0], t._private.hasStripe;
};
Pr.drawPie = function(t, e, r, a) {
  e = e[0], a = a || e.position();
  var n = e.cy().style(), i = e.pstyle("pie-size"), o = e.pstyle("pie-hole"), s = e.pstyle("pie-start-angle").pfValue, l = a.x, u = a.y, f = e.width(), v = e.height(), d = Math.min(f, v) / 2, h, c = 0, p = this.usePaths();
  if (p && (l = 0, u = 0), i.units === "%" ? d = d * i.pfValue : i.pfValue !== void 0 && (d = i.pfValue / 2), o.units === "%" ? h = d * o.pfValue : o.pfValue !== void 0 && (h = o.pfValue / 2), !(h >= d))
    for (var y = 1; y <= n.pieBackgroundN; y++) {
      var g = e.pstyle("pie-" + y + "-background-size").value, b = e.pstyle("pie-" + y + "-background-color").value, m = e.pstyle("pie-" + y + "-background-opacity").value * r, w = g / 100;
      w + c > 1 && (w = 1 - c);
      var x = 1.5 * Math.PI + 2 * Math.PI * c;
      x += s;
      var S = 2 * Math.PI * w, T = x + S;
      g === 0 || c >= 1 || c + w > 1 || (h === 0 ? (t.beginPath(), t.moveTo(l, u), t.arc(l, u, d, x, T), t.closePath()) : (t.beginPath(), t.arc(l, u, d, x, T), t.arc(l, u, h, T, x, !0), t.closePath()), this.colorFillStyle(t, b, m), t.fill(), c += w);
    }
};
Pr.drawStripe = function(t, e, r, a) {
  e = e[0], a = a || e.position();
  var n = e.cy().style(), i = a.x, o = a.y, s = e.width(), l = e.height(), u = 0, f = this.usePaths();
  t.save();
  var v = e.pstyle("stripe-direction").value, d = e.pstyle("stripe-size");
  switch (v) {
    case "vertical":
      break;
    // default
    case "righward":
      t.rotate(-Math.PI / 2);
      break;
  }
  var h = s, c = l;
  d.units === "%" ? (h = h * d.pfValue, c = c * d.pfValue) : d.pfValue !== void 0 && (h = d.pfValue, c = d.pfValue), f && (i = 0, o = 0), o -= h / 2, i -= c / 2;
  for (var p = 1; p <= n.stripeBackgroundN; p++) {
    var y = e.pstyle("stripe-" + p + "-background-size").value, g = e.pstyle("stripe-" + p + "-background-color").value, b = e.pstyle("stripe-" + p + "-background-opacity").value * r, m = y / 100;
    m + u > 1 && (m = 1 - u), !(y === 0 || u >= 1 || u + m > 1) && (t.beginPath(), t.rect(i, o + c * u, h, c * m), t.closePath(), this.colorFillStyle(t, g, b), t.fill(), u += m);
  }
  t.restore();
};
var Nt = {}, pm = 100, ym = function(e) {
  return e[3] == null ? 1 : e[3];
}, Us = function(e, r) {
  return ym(e) * r;
};
Nt.getPixelRatio = function() {
  var t = this.data.contexts[0];
  if (this.forcedPixelRatio != null)
    return this.forcedPixelRatio;
  var e = this.cy.window(), r = t.backingStorePixelRatio || t.webkitBackingStorePixelRatio || t.mozBackingStorePixelRatio || t.msBackingStorePixelRatio || t.oBackingStorePixelRatio || t.backingStorePixelRatio || 1;
  return (e.devicePixelRatio || 1) / r;
};
Nt.paintCache = function(t) {
  for (var e = this.paintCaches = this.paintCaches || [], r = !0, a, n = 0; n < e.length; n++)
    if (a = e[n], a.context === t) {
      r = !1;
      break;
    }
  return r && (a = {
    context: t
  }, e.push(a)), a;
};
Nt.createGradientStyleFor = function(t, e, r, a, n) {
  var i, o = this.usePaths(), s = r.pstyle(e + "-gradient-stop-colors").value, l = r.pstyle(e + "-gradient-stop-positions").pfValue;
  if (a === "radial-gradient")
    if (r.isEdge()) {
      var u = r.sourceEndpoint(), f = r.targetEndpoint(), v = r.midpoint(), d = qr(u, v), h = qr(f, v);
      i = t.createRadialGradient(v.x, v.y, 0, v.x, v.y, Math.max(d, h));
    } else {
      var c = o && e === "background" ? {
        x: 0,
        y: 0
      } : r.position(), p = r.paddedWidth(), y = r.paddedHeight();
      i = t.createRadialGradient(c.x, c.y, 0, c.x, c.y, Math.max(p, y));
    }
  else if (r.isEdge()) {
    var g = r.sourceEndpoint(), b = r.targetEndpoint();
    i = t.createLinearGradient(g.x, g.y, b.x, b.y);
  } else {
    var m = o && e === "background" ? {
      x: 0,
      y: 0
    } : r.position(), w = r.paddedWidth(), x = r.paddedHeight(), S = w / 2, T = x / 2, M = r.pstyle(e + "-gradient-direction").value;
    switch (M) {
      case "to-bottom":
        i = t.createLinearGradient(m.x, m.y - T, m.x, m.y + T);
        break;
      case "to-top":
        i = t.createLinearGradient(m.x, m.y + T, m.x, m.y - T);
        break;
      case "to-left":
        i = t.createLinearGradient(m.x + S, m.y, m.x - S, m.y);
        break;
      case "to-right":
        i = t.createLinearGradient(m.x - S, m.y, m.x + S, m.y);
        break;
      case "to-bottom-right":
      case "to-right-bottom":
        i = t.createLinearGradient(m.x - S, m.y - T, m.x + S, m.y + T);
        break;
      case "to-top-right":
      case "to-right-top":
        i = t.createLinearGradient(m.x - S, m.y + T, m.x + S, m.y - T);
        break;
      case "to-bottom-left":
      case "to-left-bottom":
        i = t.createLinearGradient(m.x + S, m.y - T, m.x - S, m.y + T);
        break;
      case "to-top-left":
      case "to-left-top":
        i = t.createLinearGradient(m.x + S, m.y + T, m.x - S, m.y - T);
        break;
    }
  }
  if (!i) return null;
  for (var O = l.length === s.length, P = s.length, B = 0; B < P; B++) {
    var R = Us(s[B], n);
    i.addColorStop(O ? l[B] : B / (P - 1), "rgba(" + s[B][0] + "," + s[B][1] + "," + s[B][2] + "," + R + ")");
  }
  return i;
};
Nt.gradientFillStyle = function(t, e, r, a) {
  var n = this.createGradientStyleFor(t, "background", e, r, a);
  if (!n) return null;
  t.fillStyle = n;
};
Nt.colorFillStyle = function(t, e, r) {
  t.fillStyle = "rgba(" + e[0] + "," + e[1] + "," + e[2] + "," + Us(e, r) + ")";
};
Nt.eleFillStyle = function(t, e, r) {
  var a = e.pstyle("background-fill").value;
  if (a === "linear-gradient" || a === "radial-gradient")
    this.gradientFillStyle(t, e, a, r);
  else {
    var n = e.pstyle("background-color").value;
    this.colorFillStyle(t, n, r);
  }
};
Nt.gradientStrokeStyle = function(t, e, r, a) {
  var n = this.createGradientStyleFor(t, "line", e, r, a);
  if (!n) return null;
  t.strokeStyle = n;
};
Nt.colorStrokeStyle = function(t, e, r) {
  t.strokeStyle = "rgba(" + e[0] + "," + e[1] + "," + e[2] + "," + Us(e, r) + ")";
};
Nt.eleStrokeStyle = function(t, e, r) {
  var a = e.pstyle("line-fill").value;
  if (a === "linear-gradient" || a === "radial-gradient")
    this.gradientStrokeStyle(t, e, a, r);
  else {
    var n = e.pstyle("line-color").value;
    this.colorStrokeStyle(t, n, r);
  }
};
Nt.matchCanvasSize = function(t) {
  var e = this, r = e.data, a = e.findContainerClientCoords(), n = a[2], i = a[3], o = e.getPixelRatio(), s = e.motionBlurPxRatio;
  (t === e.data.bufferCanvases[e.MOTIONBLUR_BUFFER_NODE] || t === e.data.bufferCanvases[e.MOTIONBLUR_BUFFER_DRAG]) && (o = s);
  var l = n * o, u = i * o, f;
  if (!(l === e.canvasWidth && u === e.canvasHeight)) {
    e.fontCaches = null;
    var v = r.canvasContainer;
    v.style.width = n + "px", v.style.height = i + "px";
    for (var d = 0; d < e.CANVAS_LAYERS; d++)
      f = r.canvases[d], f.width = l, f.height = u, f.style.width = n + "px", f.style.height = i + "px";
    for (var d = 0; d < e.BUFFER_COUNT; d++)
      f = r.bufferCanvases[d], f.width = l, f.height = u, f.style.width = n + "px", f.style.height = i + "px";
    e.textureMult = 1, o <= 1 && (f = r.bufferCanvases[e.TEXTURE_BUFFER], e.textureMult = 2, f.width = l * e.textureMult, f.height = u * e.textureMult), e.canvasWidth = l, e.canvasHeight = u, e.pixelRatio = o;
  }
};
Nt.renderTo = function(t, e, r, a) {
  this.render({
    forcedContext: t,
    forcedZoom: e,
    forcedPan: r,
    drawAllLayers: !0,
    forcedPxRatio: a
  });
};
Nt.clearCanvas = function() {
  var t = this, e = t.data;
  function r(a) {
    a.clearRect(0, 0, t.canvasWidth, t.canvasHeight);
  }
  r(e.contexts[t.NODE]), r(e.contexts[t.DRAG]);
};
Nt.render = function(t) {
  var e = this;
  t = t || Hf();
  var r = e.cy, a = t.forcedContext, n = t.drawAllLayers, i = t.drawOnlyNodeLayer, o = t.forcedZoom, s = t.forcedPan, l = t.forcedPxRatio === void 0 ? this.getPixelRatio() : t.forcedPxRatio, u = e.data, f = u.canvasNeedsRedraw, v = e.textureOnViewport && !a && (e.pinching || e.hoverData.dragging || e.swipePanning || e.data.wheelZooming), d = t.motionBlur !== void 0 ? t.motionBlur : e.motionBlur, h = e.motionBlurPxRatio, c = r.hasCompoundNodes(), p = e.hoverData.draggingEles, y = !!(e.hoverData.selecting || e.touchData.selecting);
  d = d && !a && e.motionBlurEnabled && !y;
  var g = d;
  a || (e.prevPxRatio !== l && (e.invalidateContainerClientCoordsCache(), e.matchCanvasSize(e.container), e.redrawHint("eles", !0), e.redrawHint("drag", !0)), e.prevPxRatio = l), !a && e.motionBlurTimeout && clearTimeout(e.motionBlurTimeout), d && (e.mbFrames == null && (e.mbFrames = 0), e.mbFrames++, e.mbFrames < 3 && (g = !1), e.mbFrames > e.minMbLowQualFrames && (e.motionBlurPxRatio = e.mbPxRBlurry)), e.clearingMotionBlur && (e.motionBlurPxRatio = 1), e.textureDrawLastFrame && !v && (f[e.NODE] = !0, f[e.SELECT_BOX] = !0);
  var b = r.style(), m = r.zoom(), w = o !== void 0 ? o : m, x = r.pan(), S = {
    x: x.x,
    y: x.y
  }, T = {
    zoom: m,
    pan: {
      x: x.x,
      y: x.y
    }
  }, M = e.prevViewport, O = M === void 0 || T.zoom !== M.zoom || T.pan.x !== M.pan.x || T.pan.y !== M.pan.y;
  !O && !(p && !c) && (e.motionBlurPxRatio = 1), s && (S = s), w *= l, S.x *= l, S.y *= l;
  var P = e.getCachedZSortedEles();
  function B(V, G, H, K, te) {
    var ae = V.globalCompositeOperation;
    V.globalCompositeOperation = "destination-out", e.colorFillStyle(V, [255, 255, 255], e.motionBlurTransparency), V.fillRect(G, H, K, te), V.globalCompositeOperation = ae;
  }
  function R(V, G) {
    var H, K, te, ae;
    !e.clearingMotionBlur && (V === u.bufferContexts[e.MOTIONBLUR_BUFFER_NODE] || V === u.bufferContexts[e.MOTIONBLUR_BUFFER_DRAG]) ? (H = {
      x: x.x * h,
      y: x.y * h
    }, K = m * h, te = e.canvasWidth * h, ae = e.canvasHeight * h) : (H = S, K = w, te = e.canvasWidth, ae = e.canvasHeight), V.setTransform(1, 0, 0, 1, 0, 0), G === "motionBlur" ? B(V, 0, 0, te, ae) : !a && (G === void 0 || G) && V.clearRect(0, 0, te, ae), n || (V.translate(H.x, H.y), V.scale(K, K)), s && V.translate(s.x, s.y), o && V.scale(o, o);
  }
  if (v || (e.textureDrawLastFrame = !1), v) {
    if (e.textureDrawLastFrame = !0, !e.textureCache) {
      e.textureCache = {}, e.textureCache.bb = r.mutableElements().boundingBox(), e.textureCache.texture = e.data.bufferCanvases[e.TEXTURE_BUFFER];
      var I = e.data.bufferContexts[e.TEXTURE_BUFFER];
      I.setTransform(1, 0, 0, 1, 0, 0), I.clearRect(0, 0, e.canvasWidth * e.textureMult, e.canvasHeight * e.textureMult), e.render({
        forcedContext: I,
        drawOnlyNodeLayer: !0,
        forcedPxRatio: l * e.textureMult
      });
      var T = e.textureCache.viewport = {
        zoom: r.zoom(),
        pan: r.pan(),
        width: e.canvasWidth,
        height: e.canvasHeight
      };
      T.mpan = {
        x: (0 - T.pan.x) / T.zoom,
        y: (0 - T.pan.y) / T.zoom
      };
    }
    f[e.DRAG] = !1, f[e.NODE] = !1;
    var E = u.contexts[e.NODE], C = e.textureCache.texture, T = e.textureCache.viewport;
    E.setTransform(1, 0, 0, 1, 0, 0), d ? B(E, 0, 0, T.width, T.height) : E.clearRect(0, 0, T.width, T.height);
    var A = b.core("outside-texture-bg-color").value, D = b.core("outside-texture-bg-opacity").value;
    e.colorFillStyle(E, A, D), E.fillRect(0, 0, T.width, T.height);
    var m = r.zoom();
    R(E, !1), E.clearRect(T.mpan.x, T.mpan.y, T.width / T.zoom / l, T.height / T.zoom / l), E.drawImage(C, T.mpan.x, T.mpan.y, T.width / T.zoom / l, T.height / T.zoom / l);
  } else e.textureOnViewport && !a && (e.textureCache = null);
  var L = r.extent(), z = e.pinching || e.hoverData.dragging || e.swipePanning || e.data.wheelZooming || e.hoverData.draggingEles || e.cy.animated(), F = e.hideEdgesOnViewport && z, k = [];
  if (k[e.NODE] = !f[e.NODE] && d && !e.clearedForMotionBlur[e.NODE] || e.clearingMotionBlur, k[e.NODE] && (e.clearedForMotionBlur[e.NODE] = !0), k[e.DRAG] = !f[e.DRAG] && d && !e.clearedForMotionBlur[e.DRAG] || e.clearingMotionBlur, k[e.DRAG] && (e.clearedForMotionBlur[e.DRAG] = !0), f[e.NODE] || n || i || k[e.NODE]) {
    var U = d && !k[e.NODE] && h !== 1, E = a || (U ? e.data.bufferContexts[e.MOTIONBLUR_BUFFER_NODE] : u.contexts[e.NODE]), Y = d && !U ? "motionBlur" : void 0;
    R(E, Y), F ? e.drawCachedNodes(E, P.nondrag, l, L) : e.drawLayeredElements(E, P.nondrag, l, L), e.debug && e.drawDebugPoints(E, P.nondrag), !n && !d && (f[e.NODE] = !1);
  }
  if (!i && (f[e.DRAG] || n || k[e.DRAG])) {
    var U = d && !k[e.DRAG] && h !== 1, E = a || (U ? e.data.bufferContexts[e.MOTIONBLUR_BUFFER_DRAG] : u.contexts[e.DRAG]);
    R(E, d && !U ? "motionBlur" : void 0), F ? e.drawCachedNodes(E, P.drag, l, L) : e.drawCachedElements(E, P.drag, l, L), e.debug && e.drawDebugPoints(E, P.drag), !n && !d && (f[e.DRAG] = !1);
  }
  if (this.drawSelectionRectangle(t, R), d && h !== 1) {
    var Z = u.contexts[e.NODE], W = e.data.bufferCanvases[e.MOTIONBLUR_BUFFER_NODE], X = u.contexts[e.DRAG], ee = e.data.bufferCanvases[e.MOTIONBLUR_BUFFER_DRAG], re = function(G, H, K) {
      G.setTransform(1, 0, 0, 1, 0, 0), K || !g ? G.clearRect(0, 0, e.canvasWidth, e.canvasHeight) : B(G, 0, 0, e.canvasWidth, e.canvasHeight);
      var te = h;
      G.drawImage(
        H,
        // img
        0,
        0,
        // sx, sy
        e.canvasWidth * te,
        e.canvasHeight * te,
        // sw, sh
        0,
        0,
        // x, y
        e.canvasWidth,
        e.canvasHeight
        // w, h
      );
    };
    (f[e.NODE] || k[e.NODE]) && (re(Z, W, k[e.NODE]), f[e.NODE] = !1), (f[e.DRAG] || k[e.DRAG]) && (re(X, ee, k[e.DRAG]), f[e.DRAG] = !1);
  }
  e.prevViewport = T, e.clearingMotionBlur && (e.clearingMotionBlur = !1, e.motionBlurCleared = !0, e.motionBlur = !0), d && (e.motionBlurTimeout = setTimeout(function() {
    e.motionBlurTimeout = null, e.clearedForMotionBlur[e.NODE] = !1, e.clearedForMotionBlur[e.DRAG] = !1, e.motionBlur = !1, e.clearingMotionBlur = !v, e.mbFrames = 0, f[e.NODE] = !0, f[e.DRAG] = !0, e.redraw();
  }, pm)), a || r.emit("render");
};
var Da;
Nt.drawSelectionRectangle = function(t, e) {
  var r = this, a = r.cy, n = r.data, i = a.style(), o = t.drawOnlyNodeLayer, s = t.drawAllLayers, l = n.canvasNeedsRedraw, u = t.forcedContext;
  if (r.showFps || !o && l[r.SELECT_BOX] && !s) {
    var f = u || n.contexts[r.SELECT_BOX];
    if (e(f), r.selection[4] == 1 && (r.hoverData.selecting || r.touchData.selecting)) {
      var v = r.cy.zoom(), d = i.core("selection-box-border-width").value / v;
      f.lineWidth = d, f.fillStyle = "rgba(" + i.core("selection-box-color").value[0] + "," + i.core("selection-box-color").value[1] + "," + i.core("selection-box-color").value[2] + "," + i.core("selection-box-opacity").value + ")", f.fillRect(r.selection[0], r.selection[1], r.selection[2] - r.selection[0], r.selection[3] - r.selection[1]), d > 0 && (f.strokeStyle = "rgba(" + i.core("selection-box-border-color").value[0] + "," + i.core("selection-box-border-color").value[1] + "," + i.core("selection-box-border-color").value[2] + "," + i.core("selection-box-opacity").value + ")", f.strokeRect(r.selection[0], r.selection[1], r.selection[2] - r.selection[0], r.selection[3] - r.selection[1]));
    }
    if (n.bgActivePosistion && !r.hoverData.selecting) {
      var v = r.cy.zoom(), h = n.bgActivePosistion;
      f.fillStyle = "rgba(" + i.core("active-bg-color").value[0] + "," + i.core("active-bg-color").value[1] + "," + i.core("active-bg-color").value[2] + "," + i.core("active-bg-opacity").value + ")", f.beginPath(), f.arc(h.x, h.y, i.core("active-bg-size").pfValue / v, 0, 2 * Math.PI), f.fill();
    }
    var c = r.lastRedrawTime;
    if (r.showFps && c) {
      c = Math.round(c);
      var p = Math.round(1e3 / c), y = "1 frame = " + c + " ms = " + p + " fps";
      if (f.setTransform(1, 0, 0, 1, 0, 0), f.fillStyle = "rgba(255, 0, 0, 0.75)", f.strokeStyle = "rgba(255, 0, 0, 0.75)", f.font = "30px Arial", !Da) {
        var g = f.measureText(y);
        Da = g.actualBoundingBoxAscent;
      }
      f.fillText(y, 0, Da);
      var b = 60;
      f.strokeRect(0, Da + 10, 250, 20), f.fillRect(0, Da + 10, 250 * Math.min(p / b, 1), 20);
    }
    s || (l[r.SELECT_BOX] = !1);
  }
};
function hf(t, e, r) {
  var a = t.createShader(e);
  if (t.shaderSource(a, r), t.compileShader(a), !t.getShaderParameter(a, t.COMPILE_STATUS))
    throw new Error(t.getShaderInfoLog(a));
  return a;
}
function mm(t, e, r) {
  var a = hf(t, t.VERTEX_SHADER, e), n = hf(t, t.FRAGMENT_SHADER, r), i = t.createProgram();
  if (t.attachShader(i, a), t.attachShader(i, n), t.linkProgram(i), !t.getProgramParameter(i, t.LINK_STATUS))
    throw new Error("Could not initialize shaders");
  return i;
}
function bm(t, e, r) {
  r === void 0 && (r = e);
  var a = t.makeOffscreenCanvas(e, r), n = a.context = a.getContext("2d");
  return a.clear = function() {
    return n.clearRect(0, 0, a.width, a.height);
  }, a.clear(), a;
}
function Hs(t) {
  var e = t.pixelRatio, r = t.cy.zoom(), a = t.cy.pan();
  return {
    zoom: r * e,
    pan: {
      x: a.x * e,
      y: a.y * e
    }
  };
}
function wm(t) {
  var e = t.pixelRatio, r = t.cy.zoom();
  return r * e;
}
function Em(t, e, r, a, n) {
  var i = a * r + e.x, o = n * r + e.y;
  return o = Math.round(t.canvasHeight - o), [i, o];
}
function xm(t, e) {
  return e.picking ? !0 : t.pstyle("background-fill").value !== "solid" || t.pstyle("background-image").strValue !== "none" ? !1 : t.pstyle("border-width").value === 0 || t.pstyle("border-opacity").value === 0 ? !0 : t.pstyle("border-style").value === "solid";
}
function Tm(t, e) {
  if (t.length !== e.length)
    return !1;
  for (var r = 0; r < t.length; r++)
    if (t[r] !== e[r])
      return !1;
  return !0;
}
function Br(t, e, r) {
  var a = t[0] / 255, n = t[1] / 255, i = t[2] / 255, o = (t[3] == null ? 1 : t[3]) * e, s = r || new Array(4);
  return s[0] = a * o, s[1] = n * o, s[2] = i * o, s[3] = o, s;
}
function ta(t, e) {
  var r = e || new Array(4);
  return r[0] = (t >> 0 & 255) / 255, r[1] = (t >> 8 & 255) / 255, r[2] = (t >> 16 & 255) / 255, r[3] = (t >> 24 & 255) / 255, r;
}
function Cm(t) {
  return t[0] + (t[1] << 8) + (t[2] << 16) + (t[3] << 24);
}
function Sm(t, e) {
  var r = t.createTexture();
  return r.buffer = function(a) {
    t.bindTexture(t.TEXTURE_2D, r), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_S, t.CLAMP_TO_EDGE), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_T, t.CLAMP_TO_EDGE), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MAG_FILTER, t.LINEAR), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MIN_FILTER, t.LINEAR_MIPMAP_NEAREST), t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !0), t.texImage2D(t.TEXTURE_2D, 0, t.RGBA, t.RGBA, t.UNSIGNED_BYTE, a), t.generateMipmap(t.TEXTURE_2D), t.bindTexture(t.TEXTURE_2D, null);
  }, r.deleteTexture = function() {
    t.deleteTexture(r);
  }, r;
}
function lh(t, e) {
  switch (e) {
    case "float":
      return [1, t.FLOAT, 4];
    case "vec2":
      return [2, t.FLOAT, 4];
    case "vec3":
      return [3, t.FLOAT, 4];
    case "vec4":
      return [4, t.FLOAT, 4];
    case "int":
      return [1, t.INT, 4];
    case "ivec2":
      return [2, t.INT, 4];
  }
}
function uh(t, e, r) {
  switch (e) {
    case t.FLOAT:
      return new Float32Array(r);
    case t.INT:
      return new Int32Array(r);
  }
}
function Am(t, e, r, a, n, i) {
  switch (e) {
    case t.FLOAT:
      return new Float32Array(r.buffer, i * a, n);
    case t.INT:
      return new Int32Array(r.buffer, i * a, n);
  }
}
function Dm(t, e, r, a) {
  var n = lh(t, e), i = ht(n, 2), o = i[0], s = i[1], l = uh(t, s, a), u = t.createBuffer();
  return t.bindBuffer(t.ARRAY_BUFFER, u), t.bufferData(t.ARRAY_BUFFER, l, t.STATIC_DRAW), s === t.FLOAT ? t.vertexAttribPointer(r, o, s, !1, 0, 0) : s === t.INT && t.vertexAttribIPointer(r, o, s, 0, 0), t.enableVertexAttribArray(r), t.bindBuffer(t.ARRAY_BUFFER, null), u;
}
function er(t, e, r, a) {
  var n = lh(t, r), i = ht(n, 3), o = i[0], s = i[1], l = i[2], u = uh(t, s, e * o), f = o * l, v = t.createBuffer();
  t.bindBuffer(t.ARRAY_BUFFER, v), t.bufferData(t.ARRAY_BUFFER, e * f, t.DYNAMIC_DRAW), t.enableVertexAttribArray(a), s === t.FLOAT ? t.vertexAttribPointer(a, o, s, !1, f, 0) : s === t.INT && t.vertexAttribIPointer(a, o, s, f, 0), t.vertexAttribDivisor(a, 1), t.bindBuffer(t.ARRAY_BUFFER, null);
  for (var d = new Array(e), h = 0; h < e; h++)
    d[h] = Am(t, s, u, f, o, h);
  return v.dataArray = u, v.stride = f, v.size = o, v.getView = function(c) {
    return d[c];
  }, v.setPoint = function(c, p, y) {
    var g = d[c];
    g[0] = p, g[1] = y;
  }, v.bufferSubData = function(c) {
    t.bindBuffer(t.ARRAY_BUFFER, v), c ? t.bufferSubData(t.ARRAY_BUFFER, 0, u, 0, c * o) : t.bufferSubData(t.ARRAY_BUFFER, 0, u);
  }, v;
}
function Lm(t, e, r) {
  for (var a = 9, n = new Float32Array(e * a), i = new Array(e), o = 0; o < e; o++) {
    var s = o * a * 4;
    i[o] = new Float32Array(n.buffer, s, a);
  }
  var l = t.createBuffer();
  t.bindBuffer(t.ARRAY_BUFFER, l), t.bufferData(t.ARRAY_BUFFER, n.byteLength, t.DYNAMIC_DRAW);
  for (var u = 0; u < 3; u++) {
    var f = r + u;
    t.enableVertexAttribArray(f), t.vertexAttribPointer(f, 3, t.FLOAT, !1, 36, u * 12), t.vertexAttribDivisor(f, 1);
  }
  return t.bindBuffer(t.ARRAY_BUFFER, null), l.getMatrixView = function(v) {
    return i[v];
  }, l.setData = function(v, d) {
    i[d].set(v, 0);
  }, l.bufferSubData = function() {
    t.bindBuffer(t.ARRAY_BUFFER, l), t.bufferSubData(t.ARRAY_BUFFER, 0, n);
  }, l;
}
function Mm(t) {
  var e = t.createFramebuffer();
  t.bindFramebuffer(t.FRAMEBUFFER, e);
  var r = t.createTexture();
  return t.bindTexture(t.TEXTURE_2D, r), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MIN_FILTER, t.LINEAR), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_S, t.CLAMP_TO_EDGE), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_T, t.CLAMP_TO_EDGE), t.framebufferTexture2D(t.FRAMEBUFFER, t.COLOR_ATTACHMENT0, t.TEXTURE_2D, r, 0), t.bindFramebuffer(t.FRAMEBUFFER, null), e.setFramebufferAttachmentSizes = function(a, n) {
    t.bindTexture(t.TEXTURE_2D, r), t.texImage2D(t.TEXTURE_2D, 0, t.RGBA, a, n, 0, t.RGBA, t.UNSIGNED_BYTE, null);
  }, e;
}
var cf = typeof Float32Array < "u" ? Float32Array : Array;
Math.hypot || (Math.hypot = function() {
  for (var t = 0, e = arguments.length; e--; )
    t += arguments[e] * arguments[e];
  return Math.sqrt(t);
});
function Xo() {
  var t = new cf(9);
  return cf != Float32Array && (t[1] = 0, t[2] = 0, t[3] = 0, t[5] = 0, t[6] = 0, t[7] = 0), t[0] = 1, t[4] = 1, t[8] = 1, t;
}
function df(t) {
  return t[0] = 1, t[1] = 0, t[2] = 0, t[3] = 0, t[4] = 1, t[5] = 0, t[6] = 0, t[7] = 0, t[8] = 1, t;
}
function Rm(t, e, r) {
  var a = e[0], n = e[1], i = e[2], o = e[3], s = e[4], l = e[5], u = e[6], f = e[7], v = e[8], d = r[0], h = r[1], c = r[2], p = r[3], y = r[4], g = r[5], b = r[6], m = r[7], w = r[8];
  return t[0] = d * a + h * o + c * u, t[1] = d * n + h * s + c * f, t[2] = d * i + h * l + c * v, t[3] = p * a + y * o + g * u, t[4] = p * n + y * s + g * f, t[5] = p * i + y * l + g * v, t[6] = b * a + m * o + w * u, t[7] = b * n + m * s + w * f, t[8] = b * i + m * l + w * v, t;
}
function In(t, e, r) {
  var a = e[0], n = e[1], i = e[2], o = e[3], s = e[4], l = e[5], u = e[6], f = e[7], v = e[8], d = r[0], h = r[1];
  return t[0] = a, t[1] = n, t[2] = i, t[3] = o, t[4] = s, t[5] = l, t[6] = d * a + h * o + u, t[7] = d * n + h * s + f, t[8] = d * i + h * l + v, t;
}
function gf(t, e, r) {
  var a = e[0], n = e[1], i = e[2], o = e[3], s = e[4], l = e[5], u = e[6], f = e[7], v = e[8], d = Math.sin(r), h = Math.cos(r);
  return t[0] = h * a + d * o, t[1] = h * n + d * s, t[2] = h * i + d * l, t[3] = h * o - d * a, t[4] = h * s - d * n, t[5] = h * l - d * i, t[6] = u, t[7] = f, t[8] = v, t;
}
function ds(t, e, r) {
  var a = r[0], n = r[1];
  return t[0] = a * e[0], t[1] = a * e[1], t[2] = a * e[2], t[3] = n * e[3], t[4] = n * e[4], t[5] = n * e[5], t[6] = e[6], t[7] = e[7], t[8] = e[8], t;
}
function Nm(t, e, r) {
  return t[0] = 2 / e, t[1] = 0, t[2] = 0, t[3] = 0, t[4] = -2 / r, t[5] = 0, t[6] = -1, t[7] = 1, t[8] = 1, t;
}
var Pm = /* @__PURE__ */ (function() {
  function t(e, r, a, n) {
    Mr(this, t), this.debugID = Math.floor(Math.random() * 1e4), this.r = e, this.texSize = r, this.texRows = a, this.texHeight = Math.floor(r / a), this.enableWrapping = !0, this.locked = !1, this.texture = null, this.needsBuffer = !0, this.freePointer = {
      x: 0,
      row: 0
    }, this.keyToLocation = /* @__PURE__ */ new Map(), this.canvas = n(e, r, r), this.scratch = n(e, r, this.texHeight, "scratch");
  }
  return Rr(t, [{
    key: "lock",
    value: function() {
      this.locked = !0;
    }
  }, {
    key: "getKeys",
    value: function() {
      return new Set(this.keyToLocation.keys());
    }
  }, {
    key: "getScale",
    value: function(r) {
      var a = r.w, n = r.h, i = this.texHeight, o = this.texSize, s = i / n, l = a * s, u = n * s;
      return l > o && (s = o / a, l = a * s, u = n * s), {
        scale: s,
        texW: l,
        texH: u
      };
    }
  }, {
    key: "draw",
    value: function(r, a, n) {
      var i = this;
      if (this.locked) throw new Error("can't draw, atlas is locked");
      var o = this.texSize, s = this.texRows, l = this.texHeight, u = this.getScale(a), f = u.scale, v = u.texW, d = u.texH, h = function(m, w) {
        if (n && w) {
          var x = w.context, S = m.x, T = m.row, M = S, O = l * T;
          x.save(), x.translate(M, O), x.scale(f, f), n(x, a), x.restore();
        }
      }, c = [null, null], p = function() {
        h(i.freePointer, i.canvas), c[0] = {
          x: i.freePointer.x,
          y: i.freePointer.row * l,
          w: v,
          h: d
        }, c[1] = {
          // create a second location with a width of 0, for convenience
          x: i.freePointer.x + v,
          y: i.freePointer.row * l,
          w: 0,
          h: d
        }, i.freePointer.x += v, i.freePointer.x == o && (i.freePointer.x = 0, i.freePointer.row++);
      }, y = function() {
        var m = i.scratch, w = i.canvas;
        m.clear(), h({
          x: 0,
          row: 0
        }, m);
        var x = o - i.freePointer.x, S = v - x, T = l;
        {
          var M = i.freePointer.x, O = i.freePointer.row * l, P = x;
          w.context.drawImage(m, 0, 0, P, T, M, O, P, T), c[0] = {
            x: M,
            y: O,
            w: P,
            h: d
          };
        }
        {
          var B = x, R = (i.freePointer.row + 1) * l, I = S;
          w && w.context.drawImage(m, B, 0, I, T, 0, R, I, T), c[1] = {
            x: 0,
            y: R,
            w: I,
            h: d
          };
        }
        i.freePointer.x = S, i.freePointer.row++;
      }, g = function() {
        i.freePointer.x = 0, i.freePointer.row++;
      };
      if (this.freePointer.x + v <= o)
        p();
      else {
        if (this.freePointer.row >= s - 1)
          return !1;
        this.freePointer.x === o ? (g(), p()) : this.enableWrapping ? y() : (g(), p());
      }
      return this.keyToLocation.set(r, c), this.needsBuffer = !0, c;
    }
  }, {
    key: "getOffsets",
    value: function(r) {
      return this.keyToLocation.get(r);
    }
  }, {
    key: "isEmpty",
    value: function() {
      return this.freePointer.x === 0 && this.freePointer.row === 0;
    }
  }, {
    key: "canFit",
    value: function(r) {
      if (this.locked) return !1;
      var a = this.texSize, n = this.texRows, i = this.getScale(r), o = i.texW;
      return this.freePointer.x + o > a ? this.freePointer.row < n - 1 : !0;
    }
    // called on every frame
  }, {
    key: "bufferIfNeeded",
    value: function(r) {
      this.texture || (this.texture = Sm(r, this.debugID)), this.needsBuffer && (this.texture.buffer(this.canvas), this.needsBuffer = !1, this.locked && (this.canvas = null, this.scratch = null));
    }
  }, {
    key: "dispose",
    value: function() {
      this.texture && (this.texture.deleteTexture(), this.texture = null), this.canvas = null, this.scratch = null, this.locked = !0;
    }
  }]);
})(), Om = /* @__PURE__ */ (function() {
  function t(e, r, a, n) {
    Mr(this, t), this.r = e, this.texSize = r, this.texRows = a, this.createTextureCanvas = n, this.atlases = [], this.styleKeyToAtlas = /* @__PURE__ */ new Map(), this.markedKeys = /* @__PURE__ */ new Set();
  }
  return Rr(t, [{
    key: "getKeys",
    value: function() {
      return new Set(this.styleKeyToAtlas.keys());
    }
  }, {
    key: "_createAtlas",
    value: function() {
      var r = this.r, a = this.texSize, n = this.texRows, i = this.createTextureCanvas;
      return new Pm(r, a, n, i);
    }
  }, {
    key: "_getScratchCanvas",
    value: function() {
      if (!this.scratch) {
        var r = this.r, a = this.texSize, n = this.texRows, i = this.createTextureCanvas, o = Math.floor(a / n);
        this.scratch = i(r, a, o);
      }
      return this.scratch;
    }
  }, {
    key: "draw",
    value: function(r, a, n) {
      var i = this.styleKeyToAtlas.get(r);
      return i || (i = this.atlases[this.atlases.length - 1], (!i || !i.canFit(a)) && (i && i.lock(), i = this._createAtlas(), this.atlases.push(i)), i.draw(r, a, n), this.styleKeyToAtlas.set(r, i)), i;
    }
  }, {
    key: "getAtlas",
    value: function(r) {
      return this.styleKeyToAtlas.get(r);
    }
  }, {
    key: "hasAtlas",
    value: function(r) {
      return this.styleKeyToAtlas.has(r);
    }
  }, {
    key: "markKeyForGC",
    value: function(r) {
      this.markedKeys.add(r);
    }
  }, {
    key: "gc",
    value: function() {
      var r = this, a = this.markedKeys;
      if (a.size === 0) {
        console.log("nothing to garbage collect");
        return;
      }
      var n = [], i = /* @__PURE__ */ new Map(), o = null, s = kt(this.atlases), l;
      try {
        var u = function() {
          var v = l.value, d = v.getKeys(), h = Im(a, d);
          if (h.size === 0)
            return n.push(v), d.forEach(function(x) {
              return i.set(x, v);
            }), 1;
          o || (o = r._createAtlas(), n.push(o));
          var c = kt(d), p;
          try {
            for (c.s(); !(p = c.n()).done; ) {
              var y = p.value;
              if (!h.has(y)) {
                var g = v.getOffsets(y), b = ht(g, 2), m = b[0], w = b[1];
                o.canFit({
                  w: m.w + w.w,
                  h: m.h
                }) || (o.lock(), o = r._createAtlas(), n.push(o)), v.canvas && (r._copyTextureToNewAtlas(y, v, o), i.set(y, o));
              }
            }
          } catch (x) {
            c.e(x);
          } finally {
            c.f();
          }
          v.dispose();
        };
        for (s.s(); !(l = s.n()).done; )
          u();
      } catch (f) {
        s.e(f);
      } finally {
        s.f();
      }
      this.atlases = n, this.styleKeyToAtlas = i, this.markedKeys = /* @__PURE__ */ new Set();
    }
  }, {
    key: "_copyTextureToNewAtlas",
    value: function(r, a, n) {
      var i = a.getOffsets(r), o = ht(i, 2), s = o[0], l = o[1];
      if (l.w === 0)
        n.draw(r, s, function(d) {
          d.drawImage(a.canvas, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h);
        });
      else {
        var u = this._getScratchCanvas();
        u.clear(), u.context.drawImage(a.canvas, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h), u.context.drawImage(a.canvas, l.x, l.y, l.w, l.h, s.w, 0, l.w, l.h);
        var f = s.w + l.w, v = s.h;
        n.draw(r, {
          w: f,
          h: v
        }, function(d) {
          d.drawImage(
            u,
            0,
            0,
            f,
            v,
            0,
            0,
            f,
            v
            // the destination context has already been translated to the correct position
          );
        });
      }
    }
  }, {
    key: "getCounts",
    value: function() {
      return {
        keyCount: this.styleKeyToAtlas.size,
        atlasCount: new Set(this.styleKeyToAtlas.values()).size
      };
    }
  }]);
})();
function Im(t, e) {
  return t.intersection ? t.intersection(e) : new Set(zn(t).filter(function(r) {
    return e.has(r);
  }));
}
var Bm = /* @__PURE__ */ (function() {
  function t(e, r) {
    Mr(this, t), this.r = e, this.globalOptions = r, this.atlasSize = r.webglTexSize, this.maxAtlasesPerBatch = r.webglTexPerBatch, this.renderTypes = /* @__PURE__ */ new Map(), this.collections = /* @__PURE__ */ new Map(), this.typeAndIdToKey = /* @__PURE__ */ new Map();
  }
  return Rr(t, [{
    key: "getAtlasSize",
    value: function() {
      return this.atlasSize;
    }
  }, {
    key: "addAtlasCollection",
    value: function(r, a) {
      var n = this.globalOptions, i = n.webglTexSize, o = n.createTextureCanvas, s = a.texRows, l = this._cacheScratchCanvas(o), u = new Om(this.r, i, s, l);
      this.collections.set(r, u);
    }
  }, {
    key: "addRenderType",
    value: function(r, a) {
      var n = a.collection;
      if (!this.collections.has(n)) throw new Error("invalid atlas collection name '".concat(n, "'"));
      var i = this.collections.get(n), o = Ie({
        type: r,
        atlasCollection: i
      }, a);
      this.renderTypes.set(r, o);
    }
  }, {
    key: "getRenderTypeOpts",
    value: function(r) {
      return this.renderTypes.get(r);
    }
  }, {
    key: "getAtlasCollection",
    value: function(r) {
      return this.collections.get(r);
    }
  }, {
    key: "_cacheScratchCanvas",
    value: function(r) {
      var a = -1, n = -1, i = null;
      return function(o, s, l, u) {
        return u ? ((!i || s != a || l != n) && (a = s, n = l, i = r(o, s, l)), i) : r(o, s, l);
      };
    }
  }, {
    key: "_key",
    value: function(r, a) {
      return "".concat(r, "-").concat(a);
    }
    /** Marks textues associated with the element for garbage collection. */
  }, {
    key: "invalidate",
    value: function(r) {
      var a = this, n = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {}, i = n.forceRedraw, o = i === void 0 ? !1 : i, s = n.filterEle, l = s === void 0 ? function() {
        return !0;
      } : s, u = n.filterType, f = u === void 0 ? function() {
        return !0;
      } : u, v = !1, d = !1, h = kt(r), c;
      try {
        for (h.s(); !(c = h.n()).done; ) {
          var p = c.value;
          if (l(p)) {
            var y = kt(this.renderTypes.values()), g;
            try {
              var b = function() {
                var w = g.value, x = w.type;
                if (f(x)) {
                  var S = a.collections.get(w.collection), T = w.getKey(p), M = Array.isArray(T) ? T : [T];
                  if (o)
                    M.forEach(function(R) {
                      return S.markKeyForGC(R);
                    }), d = !0;
                  else {
                    var O = w.getID ? w.getID(p) : p.id(), P = a._key(x, O), B = a.typeAndIdToKey.get(P);
                    B !== void 0 && !Tm(M, B) && (v = !0, a.typeAndIdToKey.delete(P), B.forEach(function(R) {
                      return S.markKeyForGC(R);
                    }));
                  }
                }
              };
              for (y.s(); !(g = y.n()).done; )
                b();
            } catch (m) {
              y.e(m);
            } finally {
              y.f();
            }
          }
        }
      } catch (m) {
        h.e(m);
      } finally {
        h.f();
      }
      return d && (this.gc(), v = !1), v;
    }
    /** Garbage collect */
  }, {
    key: "gc",
    value: function() {
      var r = kt(this.collections.values()), a;
      try {
        for (r.s(); !(a = r.n()).done; ) {
          var n = a.value;
          n.gc();
        }
      } catch (i) {
        r.e(i);
      } finally {
        r.f();
      }
    }
  }, {
    key: "getOrCreateAtlas",
    value: function(r, a, n, i) {
      var o = this.renderTypes.get(a), s = this.collections.get(o.collection), l = !1, u = s.draw(i, n, function(d) {
        o.drawClipped ? (d.save(), d.beginPath(), d.rect(0, 0, n.w, n.h), d.clip(), o.drawElement(d, r, n, !0, !1), d.restore()) : o.drawElement(d, r, n, !0, !1), l = !0;
      });
      if (l) {
        var f = o.getID ? o.getID(r) : r.id(), v = this._key(a, f);
        this.typeAndIdToKey.has(v) ? this.typeAndIdToKey.get(v).push(i) : this.typeAndIdToKey.set(v, [i]);
      }
      return u;
    }
  }, {
    key: "getAtlasInfo",
    value: function(r, a) {
      var n = this, i = this.renderTypes.get(a), o = i.getKey(r), s = Array.isArray(o) ? o : [o];
      return s.map(function(l) {
        var u = i.getBoundingBox(r, l), f = n.getOrCreateAtlas(r, a, u, l), v = f.getOffsets(l), d = ht(v, 2), h = d[0], c = d[1];
        return {
          atlas: f,
          tex: h,
          tex1: h,
          tex2: c,
          bb: u
        };
      });
    }
  }, {
    key: "getDebugInfo",
    value: function() {
      var r = [], a = kt(this.collections), n;
      try {
        for (a.s(); !(n = a.n()).done; ) {
          var i = ht(n.value, 2), o = i[0], s = i[1], l = s.getCounts(), u = l.keyCount, f = l.atlasCount;
          r.push({
            type: o,
            keyCount: u,
            atlasCount: f
          });
        }
      } catch (v) {
        a.e(v);
      } finally {
        a.f();
      }
      return r;
    }
  }]);
})(), Fm = /* @__PURE__ */ (function() {
  function t(e) {
    Mr(this, t), this.globalOptions = e, this.atlasSize = e.webglTexSize, this.maxAtlasesPerBatch = e.webglTexPerBatch, this.batchAtlases = [];
  }
  return Rr(t, [{
    key: "getMaxAtlasesPerBatch",
    value: function() {
      return this.maxAtlasesPerBatch;
    }
  }, {
    key: "getAtlasSize",
    value: function() {
      return this.atlasSize;
    }
  }, {
    key: "getIndexArray",
    value: function() {
      return Array.from({
        length: this.maxAtlasesPerBatch
      }, function(r, a) {
        return a;
      });
    }
  }, {
    key: "startBatch",
    value: function() {
      this.batchAtlases = [];
    }
  }, {
    key: "getAtlasCount",
    value: function() {
      return this.batchAtlases.length;
    }
  }, {
    key: "getAtlases",
    value: function() {
      return this.batchAtlases;
    }
  }, {
    key: "canAddToCurrentBatch",
    value: function(r) {
      return this.batchAtlases.length === this.maxAtlasesPerBatch ? this.batchAtlases.includes(r) : !0;
    }
  }, {
    key: "getAtlasIndexForBatch",
    value: function(r) {
      var a = this.batchAtlases.indexOf(r);
      if (a < 0) {
        if (this.batchAtlases.length === this.maxAtlasesPerBatch)
          throw new Error("cannot add more atlases to batch");
        this.batchAtlases.push(r), a = this.batchAtlases.length - 1;
      }
      return a;
    }
  }]);
})(), km = `
  float circleSD(vec2 p, float r) {
    return distance(vec2(0), p) - r; // signed distance
  }
`, zm = `
  float rectangleSD(vec2 p, vec2 b) {
    vec2 d = abs(p)-b;
    return distance(vec2(0),max(d,0.0)) + min(max(d.x,d.y),0.0);
  }
`, Vm = `
  float roundRectangleSD(vec2 p, vec2 b, vec4 cr) {
    cr.xy = (p.x > 0.0) ? cr.xy : cr.zw;
    cr.x  = (p.y > 0.0) ? cr.x  : cr.y;
    vec2 q = abs(p) - b + cr.x;
    return min(max(q.x, q.y), 0.0) + distance(vec2(0), max(q, 0.0)) - cr.x;
  }
`, Gm = `
  float ellipseSD(vec2 p, vec2 ab) {
    p = abs( p ); // symmetry

    // find root with Newton solver
    vec2 q = ab*(p-ab);
    float w = (q.x<q.y)? 1.570796327 : 0.0;
    for( int i=0; i<5; i++ ) {
      vec2 cs = vec2(cos(w),sin(w));
      vec2 u = ab*vec2( cs.x,cs.y);
      vec2 v = ab*vec2(-cs.y,cs.x);
      w = w + dot(p-u,v)/(dot(p-u,u)+dot(v,v));
    }
    
    // compute final point and distance
    float d = length(p-ab*vec2(cos(w),sin(w)));
    
    // return signed distance
    return (dot(p/ab,p/ab)>1.0) ? d : -d;
  }
`, Fa = {
  SCREEN: {
    name: "screen",
    screen: !0
  },
  PICKING: {
    name: "picking",
    picking: !0
  }
}, ei = {
  // render the texture just like in RENDER_TARGET.SCREEN mode
  IGNORE: 1,
  // don't render the texture at all
  USE_BB: 2
  // render the bounding box as an opaque rectangle
}, Ko = 0, pf = 1, yf = 2, $o = 3, ra = 4, Tn = 5, La = 6, Ma = 7, Um = /* @__PURE__ */ (function() {
  function t(e, r, a) {
    Mr(this, t), this.r = e, this.gl = r, this.maxInstances = a.webglBatchSize, this.atlasSize = a.webglTexSize, this.bgColor = a.bgColor, this.debug = a.webglDebug, this.batchDebugInfo = [], a.enableWrapping = !0, a.createTextureCanvas = bm, this.atlasManager = new Bm(e, a), this.batchManager = new Fm(a), this.simpleShapeOptions = /* @__PURE__ */ new Map(), this.program = this._createShaderProgram(Fa.SCREEN), this.pickingProgram = this._createShaderProgram(Fa.PICKING), this.vao = this._createVAO();
  }
  return Rr(t, [{
    key: "addAtlasCollection",
    value: function(r, a) {
      this.atlasManager.addAtlasCollection(r, a);
    }
    /**
     * @typedef { Object } TextureRenderTypeOpts
     * @property { string } collection - name of atlas collection to render textures to
     * @property { function } getKey - returns the "style key" for an element, may be a single value or an array for multi-line lables
     * @property { function } drawElement - uses a canvas renderer to draw the element to the texture atlas
     * @property { boolean  } drawClipped - if true the context will be clipped to the bounding box before drawElement() is called, may affect performance
     * @property { function } getBoundingBox - returns the bounding box for an element
     * @property { function } getRotation
     * @property { function } getRotationPoint
     * @property { function } getRotationOffset
     * @property { function } isVisible - an extra check for visibility in addition to ele.visible()
     * @property { function } getTexPickingMode - returns a value from the TEX_PICKING_MODE enum
     */
    /**
     * @param { string } typeName
     * @param { TextureRenderTypeOpts } opts
     */
  }, {
    key: "addTextureAtlasRenderType",
    value: function(r, a) {
      this.atlasManager.addRenderType(r, a);
    }
    /**
     * @typedef { Object } SimpleShapeRenderTypeOpts
     * @property { function } getBoundingBox - returns the bounding box for an element
     * @property { function } isVisible - this is an extra check for visibility in addition to ele.visible()
     * @property { function } isSimple - check if element is a simple shape, or if it needs to fall back to texture rendering
     * @property { ShapeVisualProperties } shapeProps
     */
    /**
     * @typedef { Object } ShapeVisualProperties
     * @property { string } shape
     * @property { string } color
     * @property { string } opacity
     * @property { string } padding
     * @property { string } radius
     * @property { boolean } border
    */
    /**
     * @param { string } typeName
     * @param { SimpleShapeRenderTypeOpts } opts
     */
  }, {
    key: "addSimpleShapeRenderType",
    value: function(r, a) {
      this.simpleShapeOptions.set(r, a);
    }
    /**
     * Inform the atlasManager when element style keys may have changed.
     * The atlasManager can then mark unused textures for "garbage collection".
     */
  }, {
    key: "invalidate",
    value: function(r) {
      var a = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {}, n = a.type, i = this.atlasManager;
      return n ? i.invalidate(r, {
        filterType: function(s) {
          return s === n;
        },
        forceRedraw: !0
      }) : i.invalidate(r);
    }
    /**
     * Run texture garbage collection.
     */
  }, {
    key: "gc",
    value: function() {
      this.atlasManager.gc();
    }
  }, {
    key: "_createShaderProgram",
    value: function(r) {
      var a = this.gl, n = `#version 300 es
      precision highp float;

      uniform mat3 uPanZoomMatrix;
      uniform int  uAtlasSize;
      
      // instanced
      in vec2 aPosition; // a vertex from the unit square
      
      in mat3 aTransform; // used to transform verticies, eg into a bounding box
      in int aVertType; // the type of thing we are rendering

      // the z-index that is output when using picking mode
      in vec4 aIndex;
      
      // For textures
      in int aAtlasId; // which shader unit/atlas to use
      in vec4 aTex; // x/y/w/h of texture in atlas

      // for edges
      in vec4 aPointAPointB;
      in vec4 aPointCPointD;
      in vec2 aLineWidth; // also used for node border width

      // simple shapes
      in vec4 aCornerRadius; // for round-rectangle [top-right, bottom-right, top-left, bottom-left]
      in vec4 aColor; // also used for edges
      in vec4 aBorderColor; // aLineWidth is used for border width

      // output values passed to the fragment shader
      out vec2 vTexCoord;
      out vec4 vColor;
      out vec2 vPosition;
      // flat values are not interpolated
      flat out int vAtlasId; 
      flat out int vVertType;
      flat out vec2 vTopRight;
      flat out vec2 vBotLeft;
      flat out vec4 vCornerRadius;
      flat out vec4 vBorderColor;
      flat out vec2 vBorderWidth;
      flat out vec4 vIndex;
      
      void main(void) {
        int vid = gl_VertexID;
        vec2 position = aPosition; // TODO make this a vec3, simplifies some code below

        if(aVertType == `.concat(Ko, `) {
          float texX = aTex.x; // texture coordinates
          float texY = aTex.y;
          float texW = aTex.z;
          float texH = aTex.w;

          if(vid == 1 || vid == 2 || vid == 4) {
            texX += texW;
          }
          if(vid == 2 || vid == 4 || vid == 5) {
            texY += texH;
          }

          float d = float(uAtlasSize);
          vTexCoord = vec2(texX / d, texY / d); // tex coords must be between 0 and 1

          vColor = aColor; // alpha carries the element's live opacity (textures are drawn at opacity 1)

          gl_Position = vec4(uPanZoomMatrix * aTransform * vec3(position, 1.0), 1.0);
        }
        else if(aVertType == `).concat(ra, " || aVertType == ").concat(Ma, ` 
             || aVertType == `).concat(Tn, " || aVertType == ").concat(La, `) { // simple shapes

          // the bounding box is needed by the fragment shader
          vBotLeft  = (aTransform * vec3(0, 0, 1)).xy; // flat
          vTopRight = (aTransform * vec3(1, 1, 1)).xy; // flat
          vPosition = (aTransform * vec3(position, 1)).xy; // will be interpolated

          // calculations are done in the fragment shader, just pass these along
          vColor = aColor;
          vCornerRadius = aCornerRadius;
          vBorderColor = aBorderColor;
          vBorderWidth = aLineWidth;

          gl_Position = vec4(uPanZoomMatrix * aTransform * vec3(position, 1.0), 1.0);
        }
        else if(aVertType == `).concat(pf, `) {
          vec2 source = aPointAPointB.xy;
          vec2 target = aPointAPointB.zw;

          // adjust the geometry so that the line is centered on the edge
          position.y = position.y - 0.5;

          // stretch the unit square into a long skinny rectangle
          vec2 xBasis = target - source;
          vec2 yBasis = normalize(vec2(-xBasis.y, xBasis.x));
          vec2 point = source + xBasis * position.x + yBasis * aLineWidth[0] * position.y;

          gl_Position = vec4(uPanZoomMatrix * vec3(point, 1.0), 1.0);
          vColor = aColor;
        } 
        else if(aVertType == `).concat(yf, `) {
          vec2 pointA = aPointAPointB.xy;
          vec2 pointB = aPointAPointB.zw;
          vec2 pointC = aPointCPointD.xy;
          vec2 pointD = aPointCPointD.zw;

          // adjust the geometry so that the line is centered on the edge
          position.y = position.y - 0.5;

          vec2 p0, p1, p2, pos;
          if(position.x == 0.0) { // The left side of the unit square
            p0 = pointA;
            p1 = pointB;
            p2 = pointC;
            pos = position;
          } else { // The right side of the unit square, use same approach but flip the geometry upside down
            p0 = pointD;
            p1 = pointC;
            p2 = pointB;
            pos = vec2(0.0, -position.y);
          }

          vec2 p01 = p1 - p0;
          vec2 p12 = p2 - p1;
          vec2 p21 = p1 - p2;

          // Find the normal vector.
          vec2 tangent = normalize(normalize(p12) + normalize(p01));
          vec2 normal = vec2(-tangent.y, tangent.x);

          // Find the vector perpendicular to p0 -> p1.
          vec2 p01Norm = normalize(vec2(-p01.y, p01.x));

          // Determine the bend direction.
          float sigma = sign(dot(p01 + p21, normal));
          float width = aLineWidth[0];

          if(sign(pos.y) == -sigma) {
            // This is an intersecting vertex. Adjust the position so that there's no overlap.
            vec2 point = 0.5 * width * normal * -sigma / dot(normal, p01Norm);
            gl_Position = vec4(uPanZoomMatrix * vec3(p1 + point, 1.0), 1.0);
          } else {
            // This is a non-intersecting vertex. Treat it like a mitre join.
            vec2 point = 0.5 * width * normal * sigma * dot(normal, p01Norm);
            gl_Position = vec4(uPanZoomMatrix * vec3(p1 + point, 1.0), 1.0);
          }

          vColor = aColor;
        } 
        else if(aVertType == `).concat($o, ` && vid < 3) {
          // massage the first triangle into an edge arrow
          if(vid == 0)
            position = vec2(-0.15, -0.3);
          if(vid == 1)
            position = vec2(  0.0,  0.0);
          if(vid == 2)
            position = vec2( 0.15, -0.3);

          gl_Position = vec4(uPanZoomMatrix * aTransform * vec3(position, 1.0), 1.0);
          vColor = aColor;
        }
        else {
          gl_Position = vec4(2.0, 0.0, 0.0, 1.0); // discard vertex by putting it outside webgl clip space
        }

        vAtlasId = aAtlasId;
        vVertType = aVertType;
        vIndex = aIndex;
      }
    `), i = this.batchManager.getIndexArray(), o = `#version 300 es
      precision highp float;

      // declare texture unit for each texture atlas in the batch
      `.concat(i.map(function(u) {
        return "uniform sampler2D uTexture".concat(u, ";");
      }).join(`
	`), `

      uniform vec4 uBGColor;
      uniform float uZoom;

      in vec2 vTexCoord;
      in vec4 vColor;
      in vec2 vPosition; // model coordinates

      flat in int vAtlasId;
      flat in vec4 vIndex;
      flat in int vVertType;
      flat in vec2 vTopRight;
      flat in vec2 vBotLeft;
      flat in vec4 vCornerRadius;
      flat in vec4 vBorderColor;
      flat in vec2 vBorderWidth;

      out vec4 outColor;

      `).concat(km, `
      `).concat(zm, `
      `).concat(Vm, `
      `).concat(Gm, `

      vec4 blend(vec4 top, vec4 bot) { // blend colors with premultiplied alpha
        return vec4( 
          top.rgb + (bot.rgb * (1.0 - top.a)),
          top.a   + (bot.a   * (1.0 - top.a)) 
        );
      }

      vec4 distInterp(vec4 cA, vec4 cB, float d) { // interpolate color using Signed Distance
        // scale to the zoom level so that borders don't look blurry when zoomed in
        // note 1.5 is an aribitrary value chosen because it looks good
        return mix(cA, cB, 1.0 - smoothstep(0.0, 1.5 / uZoom, abs(d))); 
      }

      void main(void) {
        if(vVertType == `).concat(Ko, `) {
          // look up the texel from the texture unit
          `).concat(i.map(function(u) {
        return "if(vAtlasId == ".concat(u, ") outColor = texture(uTexture").concat(u, ", vTexCoord);");
      }).join(`
	else `), `
          outColor *= vColor.a; // apply the element's live opacity (premultiplied alpha, so scale every channel)
        }
        else if(vVertType == `).concat($o, `) {
          // mimics how canvas renderer uses context.globalCompositeOperation = 'destination-out';
          outColor = blend(vColor, uBGColor);
          outColor.a = 1.0; // make opaque, masks out line under arrow
        }
        else if(vVertType == `).concat(ra, ` && vBorderWidth == vec2(0.0)) { // simple rectangle with no border
          outColor = vColor; // unit square is already transformed to the rectangle, nothing else needs to be done
        }
        else if(vVertType == `).concat(ra, " || vVertType == ").concat(Ma, ` 
          || vVertType == `).concat(Tn, " || vVertType == ").concat(La, `) { // use SDF

          float outerBorder = vBorderWidth[0];
          float innerBorder = vBorderWidth[1];
          float borderPadding = outerBorder * 2.0;
          float w = vTopRight.x - vBotLeft.x - borderPadding;
          float h = vTopRight.y - vBotLeft.y - borderPadding;
          vec2 b = vec2(w/2.0, h/2.0); // half width, half height
          vec2 p = vPosition - vec2(vTopRight.x - b[0] - outerBorder, vTopRight.y - b[1] - outerBorder); // translate to center

          float d; // signed distance
          if(vVertType == `).concat(ra, `) {
            d = rectangleSD(p, b);
          } else if(vVertType == `).concat(Ma, ` && w == h) {
            d = circleSD(p, b.x); // faster than ellipse
          } else if(vVertType == `).concat(Ma, `) {
            d = ellipseSD(p, b);
          } else {
            d = roundRectangleSD(p, b, vCornerRadius.wzyx);
          }

          // use the distance to interpolate a color to smooth the edges of the shape, doesn't need multisampling
          // we must smooth colors inwards, because we can't change pixels outside the shape's bounding box
          if(d > 0.0) {
            if(d > outerBorder) {
              discard;
            } else {
              outColor = distInterp(vBorderColor, vec4(0), d - outerBorder);
            }
          } else {
            if(d > innerBorder) {
              vec4 outerColor = outerBorder == 0.0 ? vec4(0) : vBorderColor;
              vec4 innerBorderColor = blend(vBorderColor, vColor);
              outColor = distInterp(innerBorderColor, outerColor, d);
            } 
            else {
              vec4 outerColor;
              if(innerBorder == 0.0 && outerBorder == 0.0) {
                outerColor = vec4(0);
              } else if(innerBorder == 0.0) {
                outerColor = vBorderColor;
              } else {
                outerColor = blend(vBorderColor, vColor);
              }
              outColor = distInterp(vColor, outerColor, d - innerBorder);
            }
          }
        }
        else {
          outColor = vColor;
        }

        `).concat(r.picking ? `if(outColor.a == 0.0) discard;
             else outColor = vIndex;` : "", `
      }
    `), s = mm(a, n, o);
      s.aPosition = a.getAttribLocation(s, "aPosition"), s.aIndex = a.getAttribLocation(s, "aIndex"), s.aVertType = a.getAttribLocation(s, "aVertType"), s.aTransform = a.getAttribLocation(s, "aTransform"), s.aAtlasId = a.getAttribLocation(s, "aAtlasId"), s.aTex = a.getAttribLocation(s, "aTex"), s.aPointAPointB = a.getAttribLocation(s, "aPointAPointB"), s.aPointCPointD = a.getAttribLocation(s, "aPointCPointD"), s.aLineWidth = a.getAttribLocation(s, "aLineWidth"), s.aColor = a.getAttribLocation(s, "aColor"), s.aCornerRadius = a.getAttribLocation(s, "aCornerRadius"), s.aBorderColor = a.getAttribLocation(s, "aBorderColor"), s.uPanZoomMatrix = a.getUniformLocation(s, "uPanZoomMatrix"), s.uAtlasSize = a.getUniformLocation(s, "uAtlasSize"), s.uBGColor = a.getUniformLocation(s, "uBGColor"), s.uZoom = a.getUniformLocation(s, "uZoom"), s.uTextures = [];
      for (var l = 0; l < this.batchManager.getMaxAtlasesPerBatch(); l++)
        s.uTextures.push(a.getUniformLocation(s, "uTexture".concat(l)));
      return s;
    }
  }, {
    key: "_createVAO",
    value: function() {
      var r = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];
      this.vertexCount = r.length / 2;
      var a = this.maxInstances, n = this.gl, i = this.program, o = n.createVertexArray();
      return n.bindVertexArray(o), Dm(n, "vec2", i.aPosition, r), this.transformBuffer = Lm(n, a, i.aTransform), this.indexBuffer = er(n, a, "vec4", i.aIndex), this.vertTypeBuffer = er(n, a, "int", i.aVertType), this.atlasIdBuffer = er(n, a, "int", i.aAtlasId), this.texBuffer = er(n, a, "vec4", i.aTex), this.pointAPointBBuffer = er(n, a, "vec4", i.aPointAPointB), this.pointCPointDBuffer = er(n, a, "vec4", i.aPointCPointD), this.lineWidthBuffer = er(n, a, "vec2", i.aLineWidth), this.colorBuffer = er(n, a, "vec4", i.aColor), this.cornerRadiusBuffer = er(n, a, "vec4", i.aCornerRadius), this.borderColorBuffer = er(n, a, "vec4", i.aBorderColor), n.bindVertexArray(null), o;
    }
  }, {
    key: "buffers",
    get: function() {
      var r = this;
      return this._buffers || (this._buffers = Object.keys(this).filter(function(a) {
        return br(a, "Buffer");
      }).map(function(a) {
        return r[a];
      })), this._buffers;
    }
  }, {
    key: "startFrame",
    value: function(r) {
      var a = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : Fa.SCREEN;
      this.panZoomMatrix = r, this.renderTarget = a, this.batchDebugInfo = [], this.wrappedCount = 0, this.simpleCount = 0, this.startBatch();
    }
  }, {
    key: "startBatch",
    value: function() {
      this.instanceCount = 0, this.batchManager.startBatch();
    }
  }, {
    key: "endFrame",
    value: function() {
      this.endBatch();
    }
  }, {
    key: "_isVisible",
    value: function(r, a) {
      return r.visible() ? a && a.isVisible ? a.isVisible(r) : !0 : !1;
    }
    /**
     * Draws a texture using the texture atlas.
     */
  }, {
    key: "drawTexture",
    value: function(r, a, n) {
      var i = this.atlasManager, o = this.batchManager, s = i.getRenderTypeOpts(n);
      if (this._isVisible(r, s) && !(r.isEdge() && !this._isValidEdge(r))) {
        if (this.renderTarget.picking && s.getTexPickingMode) {
          var l = s.getTexPickingMode(r);
          if (l === ei.IGNORE)
            return;
          if (l == ei.USE_BB) {
            this.drawPickingRectangle(r, a, n);
            return;
          }
        }
        var u = i.getAtlasInfo(r, n), f = 1;
        this.renderTarget.picking || (f = r.effectiveOpacity(), n !== "node-body" && (f *= r.pstyle("text-opacity").value));
        var v = kt(u), d;
        try {
          for (v.s(); !(d = v.n()).done; ) {
            var h = d.value, c = h.atlas, p = h.tex1, y = h.tex2;
            o.canAddToCurrentBatch(c) || this.endBatch();
            for (var g = o.getAtlasIndexForBatch(c), b = 0, m = [[p, !0], [y, !1]]; b < m.length; b++) {
              var w = ht(m[b], 2), x = w[0], S = w[1];
              if (x.w != 0) {
                var T = this.instanceCount;
                this.vertTypeBuffer.getView(T)[0] = Ko;
                var M = this.indexBuffer.getView(T);
                ta(a, M);
                var O = this.atlasIdBuffer.getView(T);
                O[0] = g;
                var P = this.texBuffer.getView(T);
                P[0] = x.x, P[1] = x.y, P[2] = x.w, P[3] = x.h;
                var B = this.colorBuffer.getView(T);
                B[0] = f, B[1] = f, B[2] = f, B[3] = f;
                var R = this.transformBuffer.getMatrixView(T);
                this.setTransformMatrix(r, R, s, h, S), this.instanceCount++, S || this.wrappedCount++, this.instanceCount >= this.maxInstances && this.endBatch();
              }
            }
          }
        } catch (I) {
          v.e(I);
        } finally {
          v.f();
        }
      }
    }
    /**
     * matrix is expected to be a 9 element array
     * this function follows same pattern as CRp.drawCachedElementPortion(...)
     */
  }, {
    key: "setTransformMatrix",
    value: function(r, a, n, i) {
      var o = arguments.length > 4 && arguments[4] !== void 0 ? arguments[4] : !0, s = 0;
      if (n.shapeProps && n.shapeProps.padding && (s = r.pstyle(n.shapeProps.padding).pfValue), i) {
        var l = i.bb, u = i.tex1, f = i.tex2, v = u.w / (u.w + f.w);
        o || (v = 1 - v);
        var d = this._getAdjustedBB(l, s, o, v);
        this._applyTransformMatrix(a, d, n, r);
      } else {
        var h = n.getBoundingBox(r), c = this._getAdjustedBB(h, s, !0, 1);
        this._applyTransformMatrix(a, c, n, r);
      }
    }
  }, {
    key: "_applyTransformMatrix",
    value: function(r, a, n, i) {
      var o, s;
      df(r);
      var l = n.getRotation ? n.getRotation(i) : 0;
      if (l !== 0) {
        var u = n.getRotationPoint(i), f = u.x, v = u.y;
        In(r, r, [f, v]), gf(r, r, l);
        var d = n.getRotationOffset(i);
        o = d.x + (a.xOffset || 0), s = d.y + (a.yOffset || 0);
      } else
        o = a.x1, s = a.y1;
      In(r, r, [o, s]), ds(r, r, [a.w, a.h]);
    }
    /**
     * Adjusts a node or label BB to accomodate padding and split for wrapped textures.
     * @param bb - the original bounding box
     * @param padding - the padding to add to the bounding box
     * @param first - whether this is the first part of a wrapped texture
     * @param ratio - the ratio of the texture width of part of the text to the entire texture
     */
  }, {
    key: "_getAdjustedBB",
    value: function(r, a, n, i) {
      var o = r.x1, s = r.y1, l = r.w, u = r.h, f = r.yOffset;
      a && (o -= a, s -= a, l += 2 * a, u += 2 * a);
      var v = 0, d = l * i;
      return n && i < 1 ? l = d : !n && i < 1 && (v = l - d, o += v, l = d), {
        x1: o,
        y1: s,
        w: l,
        h: u,
        xOffset: v,
        yOffset: f
      };
    }
    /**
     * Draw a solid opaque rectangle matching the element's Bounding Box.
     * Used by the PICKING mode to make the entire BB of a label clickable.
     */
  }, {
    key: "drawPickingRectangle",
    value: function(r, a, n) {
      var i = this.atlasManager.getRenderTypeOpts(n), o = this.instanceCount;
      this.vertTypeBuffer.getView(o)[0] = ra;
      var s = this.indexBuffer.getView(o);
      ta(a, s);
      var l = this.colorBuffer.getView(o);
      Br([0, 0, 0], 1, l);
      var u = this.transformBuffer.getMatrixView(o);
      this.setTransformMatrix(r, u, i), this.simpleCount++, this.instanceCount++, this.instanceCount >= this.maxInstances && this.endBatch();
    }
    /**
     * Draw a node using either a texture or a "simple shape".
     */
  }, {
    key: "drawNode",
    value: function(r, a, n) {
      var i = this.simpleShapeOptions.get(n);
      if (this._isVisible(r, i)) {
        var o = i.shapeProps, s = this._getVertTypeForShape(r, o.shape);
        if (s === void 0 || i.isSimple && !i.isSimple(r, this.renderTarget)) {
          this.drawTexture(r, a, n);
          return;
        }
        var l = this.instanceCount;
        if (this.vertTypeBuffer.getView(l)[0] = s, s === Tn || s === La) {
          var u = i.getBoundingBox(r), f = this._getCornerRadius(r, o.radius, u), v = this.cornerRadiusBuffer.getView(l);
          v[0] = f, v[1] = f, v[2] = f, v[3] = f, s === La && (v[0] = 0, v[2] = 0);
        }
        var d = this.indexBuffer.getView(l);
        ta(a, d);
        var h = this.renderTarget.picking ? 1 : n === "node-body" ? r.effectiveOpacity() : 1, c = this.renderTarget.picking ? 1 : r.pstyle(o.opacity).value * h, p = r.pstyle(o.color).value, y = this.colorBuffer.getView(l);
        Br(p, c, y);
        var g = this.lineWidthBuffer.getView(l);
        if (g[0] = 0, g[1] = 0, o.border) {
          var b = r.pstyle("border-width").value;
          if (b > 0) {
            var m = r.pstyle("border-color").value, w = h * r.pstyle("border-opacity").value, x = this.borderColorBuffer.getView(l);
            Br(m, w, x);
            var S = r.pstyle("border-position").value;
            if (S === "inside")
              g[0] = 0, g[1] = -b;
            else if (S === "outside")
              g[0] = b, g[1] = 0;
            else {
              var T = b / 2;
              g[0] = T, g[1] = -T;
            }
          }
        }
        var M = this.transformBuffer.getMatrixView(l);
        this.setTransformMatrix(r, M, i), this.simpleCount++, this.instanceCount++, this.instanceCount >= this.maxInstances && this.endBatch();
      }
    }
  }, {
    key: "_getVertTypeForShape",
    value: function(r, a) {
      var n = r.pstyle(a).value;
      switch (n) {
        case "rectangle":
          return ra;
        case "ellipse":
          return Ma;
        case "roundrectangle":
        case "round-rectangle":
          return Tn;
        case "bottom-round-rectangle":
          return La;
        default:
          return;
      }
    }
  }, {
    key: "_getCornerRadius",
    value: function(r, a, n) {
      var i = n.w, o = n.h;
      if (r.pstyle(a).value === "auto")
        return Sr(i, o);
      var s = r.pstyle(a).pfValue, l = i / 2, u = o / 2;
      return Math.min(s, u, l);
    }
    /**
     * Only supports drawing triangles at the moment.
     */
  }, {
    key: "drawEdgeArrow",
    value: function(r, a, n) {
      if (r.visible()) {
        var i = r._private.rscratch, o, s, l;
        if (n === "source" ? (o = i.arrowStartX, s = i.arrowStartY, l = i.srcArrowAngle) : (o = i.arrowEndX, s = i.arrowEndY, l = i.tgtArrowAngle), !(isNaN(o) || o == null || isNaN(s) || s == null || isNaN(l) || l == null)) {
          var u = r.pstyle(n + "-arrow-shape").value;
          if (u !== "none") {
            var f = r.pstyle(n + "-arrow-color").value, v = r.pstyle("opacity").value, d = r.pstyle("line-opacity").value, h = v * d, c = r.pstyle("width").pfValue, p = qt(r, n), y = this.r.getArrowWidth(c, p), g = this.instanceCount, b = this.transformBuffer.getMatrixView(g);
            df(b), In(b, b, [o, s]), ds(b, b, [y, y]), gf(b, b, l), this.vertTypeBuffer.getView(g)[0] = $o;
            var m = this.indexBuffer.getView(g);
            ta(a, m);
            var w = this.colorBuffer.getView(g);
            Br(f, h, w), this.instanceCount++, this.instanceCount >= this.maxInstances && this.endBatch();
          }
        }
      }
    }
    /**
     * Draw straight-line or bezier curve edges.
     */
  }, {
    key: "drawEdgeLine",
    value: function(r, a) {
      if (r.visible()) {
        var n = this._getEdgePoints(r);
        if (n) {
          var i = r.pstyle("opacity").value, o = r.pstyle("line-opacity").value, s = r.pstyle("width").pfValue, l = r.pstyle("line-color").value, u = i * o;
          if (n.length / 2 + this.instanceCount > this.maxInstances && this.endBatch(), n.length == 4) {
            var f = this.instanceCount;
            this.vertTypeBuffer.getView(f)[0] = pf;
            var v = this.indexBuffer.getView(f);
            ta(a, v);
            var d = this.colorBuffer.getView(f);
            Br(l, u, d);
            var h = this.lineWidthBuffer.getView(f);
            h[0] = s;
            var c = this.pointAPointBBuffer.getView(f);
            c[0] = n[0], c[1] = n[1], c[2] = n[2], c[3] = n[3], this.instanceCount++, this.instanceCount >= this.maxInstances && this.endBatch();
          } else
            for (var p = 0; p < n.length - 2; p += 2) {
              var y = this.instanceCount;
              this.vertTypeBuffer.getView(y)[0] = yf;
              var g = this.indexBuffer.getView(y);
              ta(a, g);
              var b = this.colorBuffer.getView(y);
              Br(l, u, b);
              var m = this.lineWidthBuffer.getView(y);
              m[0] = s;
              var w = n[p - 2], x = n[p - 1], S = n[p], T = n[p + 1], M = n[p + 2], O = n[p + 3], P = n[p + 4], B = n[p + 5];
              p == 0 && (w = 2 * S - M + 1e-3, x = 2 * T - O + 1e-3), p == n.length - 4 && (P = 2 * M - S + 1e-3, B = 2 * O - T + 1e-3);
              var R = this.pointAPointBBuffer.getView(y);
              R[0] = w, R[1] = x, R[2] = S, R[3] = T;
              var I = this.pointCPointDBuffer.getView(y);
              I[0] = M, I[1] = O, I[2] = P, I[3] = B, this.instanceCount++, this.instanceCount >= this.maxInstances && this.endBatch();
            }
        }
      }
    }
  }, {
    key: "_isValidEdge",
    value: function(r) {
      var a = r._private.rscratch;
      return !(a.badLine || a.allpts == null || isNaN(a.allpts[0]));
    }
  }, {
    key: "_getEdgePoints",
    value: function(r) {
      var a = r._private.rscratch;
      if (this._isValidEdge(r)) {
        var n = a.allpts;
        if (n.length == 4)
          return n;
        var i = this._getNumSegments(r);
        return this._getCurveSegmentPoints(n, i);
      }
    }
  }, {
    key: "_getNumSegments",
    value: function(r) {
      var a = 15;
      return Math.min(Math.max(a, 5), this.maxInstances);
    }
  }, {
    key: "_getCurveSegmentPoints",
    value: function(r, a) {
      if (r.length == 4)
        return r;
      for (var n = Array((a + 1) * 2), i = 0; i <= a; i++)
        if (i == 0)
          n[0] = r[0], n[1] = r[1];
        else if (i == a)
          n[i * 2] = r[r.length - 2], n[i * 2 + 1] = r[r.length - 1];
        else {
          var o = i / a;
          this._setCurvePoint(r, o, n, i * 2);
        }
      return n;
    }
  }, {
    key: "_setCurvePoint",
    value: function(r, a, n, i) {
      if (r.length <= 2)
        n[i] = r[0], n[i + 1] = r[1];
      else {
        for (var o = Array(r.length - 2), s = 0; s < o.length; s += 2) {
          var l = (1 - a) * r[s] + a * r[s + 2], u = (1 - a) * r[s + 1] + a * r[s + 3];
          o[s] = l, o[s + 1] = u;
        }
        return this._setCurvePoint(o, a, n, i);
      }
    }
  }, {
    key: "endBatch",
    value: function() {
      var r = this.gl, a = this.vao, n = this.vertexCount, i = this.instanceCount;
      if (i !== 0) {
        var o = this.renderTarget.picking ? this.pickingProgram : this.program;
        r.useProgram(o), r.bindVertexArray(a);
        var s = kt(this.buffers), l;
        try {
          for (s.s(); !(l = s.n()).done; ) {
            var u = l.value;
            u.bufferSubData(i);
          }
        } catch (c) {
          s.e(c);
        } finally {
          s.f();
        }
        for (var f = this.batchManager.getAtlases(), v = 0; v < f.length; v++)
          f[v].bufferIfNeeded(r);
        for (var d = 0; d < f.length; d++)
          r.activeTexture(r.TEXTURE0 + d), r.bindTexture(r.TEXTURE_2D, f[d].texture), r.uniform1i(o.uTextures[d], d);
        r.uniform1f(o.uZoom, wm(this.r)), r.uniformMatrix3fv(o.uPanZoomMatrix, !1, this.panZoomMatrix), r.uniform1i(o.uAtlasSize, this.batchManager.getAtlasSize());
        var h = Br(this.bgColor, 1);
        r.uniform4fv(o.uBGColor, h), r.drawArraysInstanced(r.TRIANGLES, 0, n, i), r.bindVertexArray(null), r.bindTexture(r.TEXTURE_2D, null), this.debug && this.batchDebugInfo.push({
          count: i,
          // instance count
          atlasCount: f.length
        }), this.startBatch();
      }
    }
  }, {
    key: "getDebugInfo",
    value: function() {
      var r = this.atlasManager.getDebugInfo(), a = r.reduce(function(o, s) {
        return o + s.atlasCount;
      }, 0), n = this.batchDebugInfo, i = n.reduce(function(o, s) {
        return o + s.count;
      }, 0);
      return {
        atlasInfo: r,
        totalAtlases: a,
        wrappedCount: this.wrappedCount,
        simpleCount: this.simpleCount,
        batchCount: n.length,
        batchInfo: n,
        totalInstances: i
      };
    }
  }]);
})(), fh = {};
fh.initWebgl = function(t, e) {
  var r = this, a = r.data.contexts[r.WEBGL];
  t.bgColor = Hm(r), t.webglTexSize = Math.min(t.webglTexSize, a.getParameter(a.MAX_TEXTURE_SIZE)), t.webglTexRows = Math.min(t.webglTexRows, 54), t.webglTexRowsNodes = Math.min(t.webglTexRowsNodes, 54), t.webglBatchSize = Math.min(t.webglBatchSize, 16384), t.webglTexPerBatch = Math.min(t.webglTexPerBatch, a.getParameter(a.MAX_TEXTURE_IMAGE_UNITS)), r.webglDebug = t.webglDebug, r.webglDebugShowAtlases = t.webglDebugShowAtlases, r.pickingFrameBuffer = Mm(a), r.pickingFrameBuffer.needsDraw = !0, r.drawing = new Um(r, a, t);
  var n = function(v) {
    return function(d) {
      return r.getTextAngle(d, v);
    };
  }, i = function(v) {
    return function(d) {
      var h = d.pstyle(v);
      return h && h.value;
    };
  }, o = function(v) {
    return function(d) {
      return d.pstyle("".concat(v, "-opacity")).value > 0;
    };
  }, s = function(v) {
    var d = v.pstyle("text-events").strValue === "yes";
    return d ? ei.USE_BB : ei.IGNORE;
  }, l = function(v) {
    var d = v.position(), h = d.x, c = d.y, p = v.outerWidth(), y = v.outerHeight();
    return {
      w: p,
      h: y,
      x1: h - p / 2,
      y1: c - y / 2
    };
  };
  r.drawing.addAtlasCollection("node", {
    texRows: t.webglTexRowsNodes
  }), r.drawing.addAtlasCollection("label", {
    texRows: t.webglTexRows
  }), r.drawing.addTextureAtlasRenderType("node-body", {
    collection: "node",
    getKey: e.getStyleKey,
    getBoundingBox: e.getElementBox,
    drawElement: e.drawElement
  }), r.drawing.addSimpleShapeRenderType("node-body", {
    getBoundingBox: l,
    isSimple: xm,
    shapeProps: {
      shape: "shape",
      color: "background-color",
      opacity: "background-opacity",
      radius: "corner-radius",
      border: !0
    }
  }), r.drawing.addSimpleShapeRenderType("node-overlay", {
    getBoundingBox: l,
    isVisible: o("overlay"),
    shapeProps: {
      shape: "overlay-shape",
      color: "overlay-color",
      opacity: "overlay-opacity",
      padding: "overlay-padding",
      radius: "overlay-corner-radius"
    }
  }), r.drawing.addSimpleShapeRenderType("node-underlay", {
    getBoundingBox: l,
    isVisible: o("underlay"),
    shapeProps: {
      shape: "underlay-shape",
      color: "underlay-color",
      opacity: "underlay-opacity",
      padding: "underlay-padding",
      radius: "underlay-corner-radius"
    }
  }), r.drawing.addTextureAtlasRenderType("label", {
    // node label or edge mid label
    collection: "label",
    getTexPickingMode: s,
    getKey: _o(e.getLabelKey, null),
    getBoundingBox: Zo(e.getLabelBox, null),
    drawClipped: !0,
    drawElement: e.drawLabel,
    getRotation: n(null),
    getRotationPoint: e.getLabelRotationPoint,
    getRotationOffset: e.getLabelRotationOffset,
    isVisible: i("label")
  }), r.drawing.addTextureAtlasRenderType("edge-source-label", {
    collection: "label",
    getTexPickingMode: s,
    getKey: _o(e.getSourceLabelKey, "source"),
    getBoundingBox: Zo(e.getSourceLabelBox, "source"),
    drawClipped: !0,
    drawElement: e.drawSourceLabel,
    getRotation: n("source"),
    getRotationPoint: e.getSourceLabelRotationPoint,
    getRotationOffset: e.getSourceLabelRotationOffset,
    isVisible: i("source-label")
  }), r.drawing.addTextureAtlasRenderType("edge-target-label", {
    collection: "label",
    getTexPickingMode: s,
    getKey: _o(e.getTargetLabelKey, "target"),
    getBoundingBox: Zo(e.getTargetLabelBox, "target"),
    drawClipped: !0,
    drawElement: e.drawTargetLabel,
    getRotation: n("target"),
    getRotationPoint: e.getTargetLabelRotationPoint,
    getRotationOffset: e.getTargetLabelRotationOffset,
    isVisible: i("target-label")
  });
  var u = en(function() {
    console.log("garbage collect flag set"), r.data.gc = !0;
  }, 1e4);
  r.onUpdateEleCalcs(function(f, v) {
    var d = !1;
    v && v.length > 0 && (d |= r.drawing.invalidate(v)), d && u();
  }), qm(r);
};
function Hm(t) {
  var e = t.cy.container(), r = e && e.style && e.style.backgroundColor || "white";
  return Nf(r);
}
function vh(t, e) {
  var r = t._private.rscratch;
  return Ct(r, "labelWrapCachedLines", e) || [];
}
var _o = function(e, r) {
  return function(a) {
    var n = e(a), i = vh(a, r);
    return i.length > 1 ? i.map(function(o, s) {
      return "".concat(n, "_").concat(s);
    }) : n;
  };
}, Zo = function(e, r) {
  return function(a, n) {
    var i = e(a);
    if (typeof n == "string") {
      var o = n.indexOf("_");
      if (o > 0) {
        var s = Number(n.substring(o + 1)), l = vh(a, r), u = i.h / l.length, f = u * s, v = i.y1 + f;
        return {
          x1: i.x1,
          w: i.w,
          y1: v,
          h: u,
          yOffset: f
        };
      }
    }
    return i;
  };
};
function qm(t) {
  {
    var e = t.render;
    t.render = function(i) {
      i = i || {};
      var o = t.cy;
      t.webgl && (o.zoom() > ah ? (Ym(t), e.call(t, i)) : (Wm(t), ch(t, i, Fa.SCREEN)));
    };
  }
  {
    var r = t.matchCanvasSize;
    t.matchCanvasSize = function(i) {
      r.call(t, i), t.pickingFrameBuffer.setFramebufferAttachmentSizes(t.canvasWidth, t.canvasHeight), t.pickingFrameBuffer.needsDraw = !0;
    };
  }
  t.findNearestElements = function(i, o, s, l) {
    return Qm(t, i, o);
  };
  {
    var a = t.invalidateCachedZSortedEles;
    t.invalidateCachedZSortedEles = function() {
      a.call(t), t.pickingFrameBuffer.needsDraw = !0;
    };
  }
  {
    var n = t.notify;
    t.notify = function(i, o) {
      n.call(t, i, o), i === "viewport" || i === "bounds" ? t.pickingFrameBuffer.needsDraw = !0 : i === "background" && t.drawing.invalidate(o, {
        type: "node-body"
      });
    };
  }
}
function Ym(t) {
  var e = t.data.contexts[t.WEBGL];
  e.clear(e.COLOR_BUFFER_BIT | e.DEPTH_BUFFER_BIT);
}
function Wm(t) {
  var e = function(a) {
    a.save(), a.setTransform(1, 0, 0, 1, 0, 0), a.clearRect(0, 0, t.canvasWidth, t.canvasHeight), a.restore();
  };
  e(t.data.contexts[t.NODE]), e(t.data.contexts[t.DRAG]);
}
function Xm(t) {
  var e = t.canvasWidth, r = t.canvasHeight, a = Hs(t), n = a.pan, i = a.zoom, o = Xo();
  In(o, o, [n.x, n.y]), ds(o, o, [i, i]);
  var s = Xo();
  Nm(s, e, r);
  var l = Xo();
  return Rm(l, s, o), l;
}
function hh(t, e) {
  var r = t.canvasWidth, a = t.canvasHeight, n = Hs(t), i = n.pan, o = n.zoom;
  e.setTransform(1, 0, 0, 1, 0, 0), e.clearRect(0, 0, r, a), e.translate(i.x, i.y), e.scale(o, o);
}
function Km(t, e) {
  t.drawSelectionRectangle(e, function(r) {
    return hh(t, r);
  });
}
function $m(t) {
  var e = t.data.contexts[t.NODE];
  e.save(), hh(t, e), e.strokeStyle = "rgba(0, 0, 0, 0.3)", e.beginPath(), e.moveTo(-1e3, 0), e.lineTo(1e3, 0), e.stroke(), e.beginPath(), e.moveTo(0, -1e3), e.lineTo(0, 1e3), e.stroke(), e.restore();
}
function _m(t) {
  var e = function(n, i, o) {
    for (var s = n.atlasManager.getAtlasCollection(i), l = t.data.contexts[t.NODE], u = s.atlases, f = 0; f < u.length; f++) {
      var v = u[f], d = v.canvas;
      if (d) {
        var h = d.width, c = d.height, p = h * f, y = d.height * o, g = 0.4;
        l.save(), l.scale(g, g), l.drawImage(d, p, y), l.strokeStyle = "black", l.rect(p, y, h, c), l.stroke(), l.restore();
      }
    }
  }, r = 0;
  e(t.drawing, "node", r++), e(t.drawing, "label", r++);
}
function Zm(t, e, r, a, n) {
  var i, o, s, l, u = Hs(t), f = u.pan, v = u.zoom;
  {
    var d = Em(t, f, v, e, r), h = ht(d, 2), c = h[0], p = h[1], y = 6;
    i = c - y / 2, o = p - y / 2, s = y, l = y;
  }
  if (s === 0 || l === 0)
    return [];
  var g = t.data.contexts[t.WEBGL];
  g.bindFramebuffer(g.FRAMEBUFFER, t.pickingFrameBuffer), t.pickingFrameBuffer.needsDraw && (g.viewport(0, 0, g.canvas.width, g.canvas.height), ch(t, null, Fa.PICKING), t.pickingFrameBuffer.needsDraw = !1);
  var b = s * l, m = new Uint8Array(b * 4);
  g.readPixels(i, o, s, l, g.RGBA, g.UNSIGNED_BYTE, m), g.bindFramebuffer(g.FRAMEBUFFER, null);
  for (var w = /* @__PURE__ */ new Set(), x = 0; x < b; x++) {
    var S = m.slice(x * 4, x * 4 + 4), T = Cm(S) - 1;
    T >= 0 && w.add(T);
  }
  return w;
}
function Qm(t, e, r) {
  var a = Zm(t, e, r), n = t.getCachedZSortedEles(), i, o, s = kt(a), l;
  try {
    for (s.s(); !(l = s.n()).done; ) {
      var u = l.value, f = n[u];
      if (!i && f.isNode() && (i = f), !o && f.isEdge() && (o = f), i && o)
        break;
    }
  } catch (v) {
    s.e(v);
  } finally {
    s.f();
  }
  return [i, o].filter(Boolean);
}
function Qo(t, e, r) {
  var a = t.drawing;
  e += 1, r.isNode() ? (a.drawNode(r, e, "node-underlay"), a.drawNode(r, e, "node-body"), a.drawTexture(r, e, "label"), a.drawNode(r, e, "node-overlay")) : (a.drawEdgeLine(r, e), a.drawEdgeArrow(r, e, "source"), a.drawEdgeArrow(r, e, "target"), a.drawTexture(r, e, "label"), a.drawTexture(r, e, "edge-source-label"), a.drawTexture(r, e, "edge-target-label"));
}
function ch(t, e, r) {
  var a;
  t.webglDebug && (a = performance.now());
  var n = t.drawing, i = 0;
  if (r.screen && t.data.canvasNeedsRedraw[t.SELECT_BOX] && Km(t, e), t.data.canvasNeedsRedraw[t.NODE] || r.picking) {
    var o = t.data.contexts[t.WEBGL];
    r.screen ? (o.clearColor(0, 0, 0, 0), o.enable(o.BLEND), o.blendFunc(o.ONE, o.ONE_MINUS_SRC_ALPHA)) : o.disable(o.BLEND), o.clear(o.COLOR_BUFFER_BIT | o.DEPTH_BUFFER_BIT), o.viewport(0, 0, o.canvas.width, o.canvas.height);
    var s = Xm(t), l = t.getCachedZSortedEles();
    if (i = l.length, n.startFrame(s, r), r.screen) {
      for (var u = 0; u < l.nondrag.length; u++)
        Qo(t, u, l.nondrag[u]);
      for (var f = 0; f < l.drag.length; f++)
        Qo(t, f, l.drag[f]);
    } else if (r.picking)
      for (var v = 0; v < l.length; v++)
        Qo(t, v, l[v]);
    n.endFrame(), r.screen && t.webglDebugShowAtlases && ($m(t), _m(t)), r.screen && (t.data.canvasNeedsRedraw[t.NODE] = !1, t.data.canvasNeedsRedraw[t.DRAG] = !1);
  }
  if (t.webglDebug) {
    var d = performance.now(), h = !1, c = Math.ceil(d - a), p = n.getDebugInfo(), y = ["".concat(i, " elements"), "".concat(p.totalInstances, " instances"), "".concat(p.batchCount, " batches"), "".concat(p.totalAtlases, " atlases"), "".concat(p.wrappedCount, " wrapped textures"), "".concat(p.simpleCount, " simple shapes")].join(", ");
    if (h)
      console.log("WebGL (".concat(r.name, ") - time ").concat(c, "ms, ").concat(y));
    else {
      console.log("WebGL (".concat(r.name, ") - frame time ").concat(c, "ms")), console.log("Totals:"), console.log("  ".concat(y)), console.log("Texture Atlases Used:");
      var g = p.atlasInfo, b = kt(g), m;
      try {
        for (b.s(); !(m = b.n()).done; ) {
          var w = m.value;
          console.log("  ".concat(w.type, ": ").concat(w.keyCount, " keys, ").concat(w.atlasCount, " atlases"));
        }
      } catch (x) {
        b.e(x);
      } finally {
        b.f();
      }
      console.log("");
    }
  }
  t.data.gc && (console.log("Garbage Collect!"), t.data.gc = !1, n.gc());
}
var Or = {};
Or.drawPolygonPath = function(t, e, r, a, n, i) {
  var o = a / 2, s = n / 2;
  t.beginPath && t.beginPath(), t.moveTo(e + o * i[0], r + s * i[1]);
  for (var l = 1; l < i.length / 2; l++)
    t.lineTo(e + o * i[l * 2], r + s * i[l * 2 + 1]);
  t.closePath();
};
Or.drawRoundPolygonPath = function(t, e, r, a, n, i, o) {
  o.forEach(function(s) {
    return Kv(t, s);
  }), t.closePath();
};
Or.drawRoundRectanglePath = function(t, e, r, a, n, i) {
  var o = a / 2, s = n / 2, l = i === "auto" ? Sr(a, n) : Math.min(i, s, o);
  t.beginPath && t.beginPath(), t.moveTo(e, r - s), t.arcTo(e + o, r - s, e + o, r, l), t.arcTo(e + o, r + s, e, r + s, l), t.arcTo(e - o, r + s, e - o, r, l), t.arcTo(e - o, r - s, e, r - s, l), t.lineTo(e, r - s), t.closePath();
};
Or.drawBottomRoundRectanglePath = function(t, e, r, a, n, i) {
  var o = a / 2, s = n / 2, l = i === "auto" ? Sr(a, n) : i;
  t.beginPath && t.beginPath(), t.moveTo(e, r - s), t.lineTo(e + o, r - s), t.lineTo(e + o, r), t.arcTo(e + o, r + s, e, r + s, l), t.arcTo(e - o, r + s, e - o, r, l), t.lineTo(e - o, r - s), t.lineTo(e, r - s), t.closePath();
};
Or.drawCutRectanglePath = function(t, e, r, a, n, i, o) {
  var s = a / 2, l = n / 2, u = o === "auto" ? Ds() : o;
  t.beginPath && t.beginPath(), t.moveTo(e - s + u, r - l), t.lineTo(e + s - u, r - l), t.lineTo(e + s, r - l + u), t.lineTo(e + s, r + l - u), t.lineTo(e + s - u, r + l), t.lineTo(e - s + u, r + l), t.lineTo(e - s, r + l - u), t.lineTo(e - s, r - l + u), t.closePath();
};
Or.drawBarrelPath = function(t, e, r, a, n) {
  var i = a / 2, o = n / 2, s = e - i, l = e + i, u = r - o, f = r + o, v = es(a, n), d = v.widthOffset, h = v.heightOffset, c = v.ctrlPtOffsetPct * d;
  t.beginPath && t.beginPath(), t.moveTo(s, u + h), t.lineTo(s, f - h), t.quadraticCurveTo(s + c, f, s + d, f), t.lineTo(l - d, f), t.quadraticCurveTo(l - c, f, l, f - h), t.lineTo(l, u + h), t.quadraticCurveTo(l - c, u, l - d, u), t.lineTo(s + d, u), t.quadraticCurveTo(s + c, u, s, u + h), t.closePath();
};
var mf = Math.sin(0), bf = Math.cos(0), gs = {}, ps = {}, dh = Math.PI / 40;
for (var aa = 0 * Math.PI; aa < 2 * Math.PI; aa += dh)
  gs[aa] = Math.sin(aa), ps[aa] = Math.cos(aa);
Or.drawEllipsePath = function(t, e, r, a, n) {
  if (t.beginPath && t.beginPath(), t.ellipse)
    t.ellipse(e, r, a / 2, n / 2, 0, 0, 2 * Math.PI);
  else
    for (var i, o, s = a / 2, l = n / 2, u = 0 * Math.PI; u < 2 * Math.PI; u += dh)
      i = e - s * gs[u] * mf + s * ps[u] * bf, o = r + l * ps[u] * mf + l * gs[u] * bf, u === 0 ? t.moveTo(i, o) : t.lineTo(i, o);
  t.closePath();
};
var sn = {};
sn.createBuffer = function(t, e) {
  var r = document.createElement("canvas");
  return r.width = t, r.height = e, [r, r.getContext("2d")];
};
sn.bufferCanvasImage = function(t) {
  var e = this.cy, r = e.mutableElements(), a = r.boundingBox(), n = this.findContainerClientCoords(), i = t.full ? Math.ceil(a.w) : n[2], o = t.full ? Math.ceil(a.h) : n[3], s = Te(t.maxWidth), l = Te(t.maxHeight), u = s || l, f = this.getPixelRatio(), v = 1;
  if (t.scale !== void 0)
    i *= t.scale, o *= t.scale, v = t.scale;
  else if (u) {
    var d = s && (!t.full || i > 0), h = l && (!t.full || o > 0);
    if (d || h) {
      var c = d ? t.maxWidth / i : 1 / 0, p = h ? t.maxHeight / o : 1 / 0;
      v = Math.min(c, p), i *= v, o *= v;
    }
  }
  u || (i *= f, o *= f, v *= f), t.full && v > 0 && Number.isFinite(v) && (i = Math.max(1, i), o = Math.max(1, o));
  var y = document.createElement("canvas");
  y.width = i, y.height = o, y.style.width = i + "px", y.style.height = o + "px";
  var g = y.getContext("2d");
  if (i > 0 && o > 0) {
    g.clearRect(0, 0, i, o), g.globalCompositeOperation = "source-over";
    var b = this.getCachedZSortedEles();
    if (t.full)
      g.translate(-a.x1 * v, -a.y1 * v), g.scale(v, v), this.drawElements(g, b);
    else {
      var m = e.pan(), w = {
        x: m.x * v,
        y: m.y * v
      };
      v *= e.zoom(), g.translate(w.x, w.y), g.scale(v, v), this.drawElements(g, b);
    }
    g.setTransform(1, 0, 0, 1, 0, 0), t.bg && (g.globalCompositeOperation = "destination-over", g.fillStyle = t.bg, g.fillRect(0, 0, i, o));
  }
  return y;
};
function Jm(t, e) {
  for (var r = atob(t), a = new ArrayBuffer(r.length), n = new Uint8Array(a), i = 0; i < r.length; i++)
    n[i] = r.charCodeAt(i);
  return new Blob([a], {
    type: e
  });
}
function wf(t) {
  var e = t.indexOf(",");
  return t.substr(e + 1);
}
function gh(t, e, r) {
  var a = function() {
    return e.toDataURL(r, t.quality);
  };
  switch (t.output) {
    case "blob-promise":
      return new ga(function(n, i) {
        try {
          e.toBlob(function(o) {
            o != null ? n(o) : i(new Error("`canvas.toBlob()` sent a null value in its callback"));
          }, r, t.quality);
        } catch (o) {
          i(o);
        }
      });
    case "blob":
      return Jm(wf(a()), r);
    case "base64":
      return wf(a());
    default:
      return a();
  }
}
sn.png = function(t) {
  return gh(t, this.bufferCanvasImage(t), "image/png");
};
sn.jpg = function(t) {
  return gh(t, this.bufferCanvasImage(t), "image/jpeg");
};
var ph = {};
ph.nodeShapeImpl = function(t, e, r, a, n, i, o, s) {
  switch (t) {
    case "ellipse":
      return this.drawEllipsePath(e, r, a, n, i);
    case "polygon":
      return this.drawPolygonPath(e, r, a, n, i, o);
    case "round-polygon":
      return this.drawRoundPolygonPath(e, r, a, n, i, o, s);
    case "roundrectangle":
    case "round-rectangle":
      return this.drawRoundRectanglePath(e, r, a, n, i, s);
    case "cutrectangle":
    case "cut-rectangle":
      return this.drawCutRectanglePath(e, r, a, n, i, o, s);
    case "bottomroundrectangle":
    case "bottom-round-rectangle":
      return this.drawBottomRoundRectanglePath(e, r, a, n, i, s);
    case "barrel":
      return this.drawBarrelPath(e, r, a, n, i);
  }
};
var jm = yh, Ge = yh.prototype;
Ge.CANVAS_LAYERS = 3;
Ge.SELECT_BOX = 0;
Ge.DRAG = 1;
Ge.NODE = 2;
Ge.WEBGL = 3;
Ge.CANVAS_TYPES = ["2d", "2d", "2d", "webgl2"];
Ge.BUFFER_COUNT = 3;
Ge.TEXTURE_BUFFER = 0;
Ge.MOTIONBLUR_BUFFER_NODE = 1;
Ge.MOTIONBLUR_BUFFER_DRAG = 2;
function yh(t) {
  var e = this, r = e.cy.window(), a = r.document;
  t.webgl && (Ge.CANVAS_LAYERS = e.CANVAS_LAYERS = 4, console.log("webgl rendering enabled")), e.data = {
    canvases: new Array(Ge.CANVAS_LAYERS),
    contexts: new Array(Ge.CANVAS_LAYERS),
    canvasNeedsRedraw: new Array(Ge.CANVAS_LAYERS),
    bufferCanvases: new Array(Ge.BUFFER_COUNT),
    bufferContexts: new Array(Ge.CANVAS_LAYERS)
  };
  var n = "-webkit-tap-highlight-color", i = "rgba(0,0,0,0)";
  e.data.canvasContainer = a.createElement("div");
  var o = e.data.canvasContainer.style;
  e.data.canvasContainer.style[n] = i, o.position = "relative", o.zIndex = "0", o.overflow = "hidden";
  var s = t.cy.container();
  s.appendChild(e.data.canvasContainer), s.style[n] = i;
  var l = {
    "-webkit-user-select": "none",
    "-moz-user-select": "-moz-none",
    "user-select": "none",
    "-webkit-tap-highlight-color": "rgba(0,0,0,0)",
    "outline-style": "none"
  };
  Gh() && (l["-ms-touch-action"] = "none", l["touch-action"] = "none");
  for (var u = 0; u < Ge.CANVAS_LAYERS; u++) {
    var f = e.data.canvases[u] = a.createElement("canvas"), v = Ge.CANVAS_TYPES[u];
    e.data.contexts[u] = f.getContext(v), e.data.contexts[u] || at("Could not create canvas of type " + v), Object.keys(l).forEach(function(V) {
      f.style[V] = l[V];
    }), f.style.position = "absolute", f.setAttribute("data-id", "layer" + u), f.style.zIndex = String(Ge.CANVAS_LAYERS - u), e.data.canvasContainer.appendChild(f), e.data.canvasNeedsRedraw[u] = !1;
  }
  e.data.topCanvas = e.data.canvases[0], e.data.canvases[Ge.NODE].setAttribute("data-id", "layer" + Ge.NODE + "-node"), e.data.canvases[Ge.SELECT_BOX].setAttribute("data-id", "layer" + Ge.SELECT_BOX + "-selectbox"), e.data.canvases[Ge.DRAG].setAttribute("data-id", "layer" + Ge.DRAG + "-drag"), e.data.canvases[Ge.WEBGL] && e.data.canvases[Ge.WEBGL].setAttribute("data-id", "layer" + Ge.WEBGL + "-webgl");
  for (var u = 0; u < Ge.BUFFER_COUNT; u++)
    e.data.bufferCanvases[u] = a.createElement("canvas"), e.data.bufferContexts[u] = e.data.bufferCanvases[u].getContext("2d"), e.data.bufferCanvases[u].style.position = "absolute", e.data.bufferCanvases[u].setAttribute("data-id", "buffer" + u), e.data.bufferCanvases[u].style.zIndex = String(-u - 1), e.data.bufferCanvases[u].style.visibility = "hidden";
  e.pathsEnabled = !0;
  var d = St(), h = function(G) {
    return {
      x: (G.x1 + G.x2) / 2,
      y: (G.y1 + G.y2) / 2
    };
  }, c = function(G) {
    return {
      x: -G.w / 2,
      y: -G.h / 2
    };
  }, p = function(G) {
    var H = G[0]._private, K = H.oldBackgroundTimestamp === H.backgroundTimestamp;
    return !K;
  }, y = function(G) {
    return G[0]._private.nodeKey;
  }, g = function(G) {
    return G[0]._private.labelStyleKey;
  }, b = function(G) {
    return G[0]._private.sourceLabelStyleKey;
  }, m = function(G) {
    return G[0]._private.targetLabelStyleKey;
  }, w = function(G, H, K, te, ae) {
    return e.drawElement(G, H, K, !1, !1, ae);
  }, x = function(G, H, K, te, ae) {
    return e.drawElementText(G, H, K, te, "main", ae);
  }, S = function(G, H, K, te, ae) {
    return e.drawElementText(G, H, K, te, "source", ae);
  }, T = function(G, H, K, te, ae) {
    return e.drawElementText(G, H, K, te, "target", ae);
  }, M = function(G) {
    return G.boundingBox(), G[0]._private.bodyBounds;
  }, O = function(G) {
    return G.boundingBox(), G[0]._private.labelBounds.main || d;
  }, P = function(G) {
    return G.boundingBox(), G[0]._private.labelBounds.source || d;
  }, B = function(G) {
    return G.boundingBox(), G[0]._private.labelBounds.target || d;
  }, R = function(G, H) {
    return H;
  }, I = function(G) {
    return h(M(G));
  }, E = function(G, H, K) {
    var te = G ? G + "-" : "";
    return {
      x: H.x + K.pstyle(te + "text-margin-x").pfValue,
      y: H.y + K.pstyle(te + "text-margin-y").pfValue
    };
  }, C = function(G, H, K) {
    var te = G[0]._private.rscratch;
    return {
      x: te[H],
      y: te[K]
    };
  }, A = function(G) {
    return E("", C(G, "labelX", "labelY"), G);
  }, D = function(G) {
    return E("source", C(G, "sourceLabelX", "sourceLabelY"), G);
  }, L = function(G) {
    return E("target", C(G, "targetLabelX", "targetLabelY"), G);
  }, z = function(G) {
    return c(M(G));
  }, F = function(G) {
    return c(P(G));
  }, k = function(G) {
    return c(B(G));
  }, U = function(G) {
    var H = O(G), K = c(O(G));
    if (G.isNode()) {
      switch (qa(G.pstyle("text-halign").value)) {
        case "left":
          K.x = -H.w - (H.leftPad || 0);
          break;
        case "right":
          K.x = -(H.rightPad || 0);
          break;
      }
      switch (Ya(G.pstyle("text-valign").value)) {
        case "top":
          K.y = -H.h - (H.topPad || 0);
          break;
        case "bottom":
          K.y = -(H.botPad || 0);
          break;
      }
    }
    return K;
  }, Y = e.data.eleTxrCache = new Pa(e, {
    getKey: y,
    doesEleInvalidateKey: p,
    drawElement: w,
    getBoundingBox: M,
    getRotationPoint: I,
    getRotationOffset: z,
    allowEdgeTxrCaching: !1,
    allowParentTxrCaching: !1
  }), Z = e.data.lblTxrCache = new Pa(e, {
    getKey: g,
    drawElement: x,
    getBoundingBox: O,
    getRotationPoint: A,
    getRotationOffset: U,
    isVisible: R
  }), W = e.data.slbTxrCache = new Pa(e, {
    getKey: b,
    drawElement: S,
    getBoundingBox: P,
    getRotationPoint: D,
    getRotationOffset: F,
    isVisible: R
  }), X = e.data.tlbTxrCache = new Pa(e, {
    getKey: m,
    drawElement: T,
    getBoundingBox: B,
    getRotationPoint: L,
    getRotationOffset: k,
    isVisible: R
  }), ee = e.data.lyrTxrCache = new nh(e);
  e.onUpdateEleCalcs(function(G, H) {
    Y.invalidateElements(H), Z.invalidateElements(H), W.invalidateElements(H), X.invalidateElements(H), ee.invalidateElements(H);
    for (var K = 0; K < H.length; K++) {
      var te = H[K]._private;
      te.oldBackgroundTimestamp = te.backgroundTimestamp;
    }
  });
  var re = function(G) {
    for (var H = 0; H < G.length; H++)
      ee.enqueueElementRefinement(G[H].ele);
  };
  Y.onDequeue(re), Z.onDequeue(re), W.onDequeue(re), X.onDequeue(re), t.webgl && e.initWebgl(t, {
    getStyleKey: y,
    getLabelKey: g,
    getSourceLabelKey: b,
    getTargetLabelKey: m,
    drawElement: w,
    drawLabel: x,
    drawSourceLabel: S,
    drawTargetLabel: T,
    getElementBox: M,
    getLabelBox: O,
    getSourceLabelBox: P,
    getTargetLabelBox: B,
    getElementRotationPoint: I,
    getElementRotationOffset: z,
    getLabelRotationPoint: A,
    getSourceLabelRotationPoint: D,
    getTargetLabelRotationPoint: L,
    getLabelRotationOffset: U,
    getSourceLabelRotationOffset: F,
    getTargetLabelRotationOffset: k
  });
}
Ge.redrawHint = function(t, e) {
  var r = this;
  switch (t) {
    case "eles":
      r.data.canvasNeedsRedraw[Ge.NODE] = e;
      break;
    case "drag":
      r.data.canvasNeedsRedraw[Ge.DRAG] = e;
      break;
    case "select":
      r.data.canvasNeedsRedraw[Ge.SELECT_BOX] = e;
      break;
    case "gc":
      r.data.gc = !0;
      break;
  }
};
var e0 = typeof Path2D < "u";
Ge.path2dEnabled = function(t) {
  if (t === void 0)
    return this.pathsEnabled;
  this.pathsEnabled = !!t;
};
Ge.usePaths = function() {
  return e0 && this.pathsEnabled;
};
Ge.setImgSmoothing = function(t, e) {
  t.imageSmoothingEnabled != null ? t.imageSmoothingEnabled = e : (t.webkitImageSmoothingEnabled = e, t.mozImageSmoothingEnabled = e, t.msImageSmoothingEnabled = e);
};
Ge.getImgSmoothing = function(t) {
  return t.imageSmoothingEnabled != null ? t.imageSmoothingEnabled : t.webkitImageSmoothingEnabled || t.mozImageSmoothingEnabled || t.msImageSmoothingEnabled;
};
Ge.makeOffscreenCanvas = function(t, e) {
  var r;
  if ((typeof OffscreenCanvas > "u" ? "undefined" : gt(OffscreenCanvas)) !== "undefined")
    r = new OffscreenCanvas(t, e);
  else {
    var a = this.cy.window(), n = a.document;
    r = n.createElement("canvas"), r.width = t, r.height = e;
  }
  return r;
};
[ih, or, cr, Gs, $r, Pr, Nt, fh, Or, sn, ph].forEach(function(t) {
  Ie(Ge, t);
});
var t0 = [{
  name: "null",
  impl: Yv
}, {
  name: "base",
  impl: th
}, {
  name: "canvas",
  impl: jm
}], r0 = [{
  type: "layout",
  extensions: Cy
}, {
  type: "renderer",
  extensions: t0
}], mh = {}, bh = {};
function wh(t, e, r) {
  var a = r, n = function(M) {
    Ze("Can not register `" + e + "` for `" + t + "` since `" + M + "` already exists in the prototype and can not be overridden");
  };
  if (t === "core") {
    if (Ka.prototype[e])
      return n(e);
    Ka.prototype[e] = r;
  } else if (t === "collection") {
    if (Et.prototype[e])
      return n(e);
    Et.prototype[e] = r;
  } else if (t === "layout") {
    for (var i = function(M) {
      this.options = M, r.call(this, M), Ye(this._private) || (this._private = {}), this._private.cy = M.cy, this._private.listeners = [], this.createEmitter();
    }, o = i.prototype = Object.create(r.prototype), s = [], l = 0; l < s.length; l++) {
      var u = s[l];
      o[u] = o[u] || function() {
        return this;
      };
    }
    o.start && !o.run ? o.run = function() {
      return this.start(), this;
    } : !o.start && o.run && (o.start = function() {
      return this.run(), this;
    });
    var f = r.prototype.stop;
    o.stop = function() {
      var T = this.options;
      if (T && T.animate) {
        var M = this.animations;
        if (M)
          for (var O = 0; O < M.length; O++)
            M[O].stop();
      }
      return f ? f.call(this) : this.emit("layoutstop"), this;
    }, o.destroy || (o.destroy = function() {
      return this;
    }), o.cy = function() {
      return this._private.cy;
    };
    var v = function(M) {
      return M._private.cy;
    }, d = {
      addEventFields: function(M, O) {
        O.layout = M, O.cy = v(M), O.target = M;
      },
      bubble: function() {
        return !0;
      },
      parent: function(M) {
        return v(M);
      }
    };
    Ie(o, {
      createEmitter: function() {
        return this._private.emitter = new hi(d, this), this;
      },
      emitter: function() {
        return this._private.emitter;
      },
      on: function(M, O) {
        return this.emitter().on(M, O), this;
      },
      one: function(M, O) {
        return this.emitter().one(M, O), this;
      },
      once: function(M, O) {
        return this.emitter().one(M, O), this;
      },
      removeListener: function(M, O) {
        return this.emitter().removeListener(M, O), this;
      },
      removeAllListeners: function() {
        return this.emitter().removeAllListeners(), this;
      },
      emit: function(M, O) {
        return this.emitter().emit(M, O), this;
      }
    }), _e.eventAliasesOn(o), a = i;
  } else if (t === "renderer" && e !== "null" && e !== "base") {
    var h = Eh("renderer", "base"), c = h.prototype, p = r, y = r.prototype, g = function() {
      h.apply(this, arguments), p.apply(this, arguments);
    }, b = g.prototype;
    for (var m in c) {
      var w = c[m], x = y[m] != null;
      if (x)
        return n(m);
      b[m] = w;
    }
    for (var S in y)
      b[S] = y[S];
    c.clientFunctions.forEach(function(T) {
      b[T] = b[T] || function() {
        at("Renderer does not implement `renderer." + T + "()` on its prototype");
      };
    }), a = g;
  } else if (t === "__proto__" || t === "constructor" || t === "prototype")
    return at(t + " is an illegal type to be registered, possibly lead to prototype pollutions");
  return Pf({
    map: mh,
    keys: [t, e],
    value: a
  });
}
function Eh(t, e) {
  return Of({
    map: mh,
    keys: [t, e]
  });
}
function a0(t, e, r, a, n) {
  return Pf({
    map: bh,
    keys: [t, e, r, a],
    value: n
  });
}
function n0(t, e, r, a) {
  return Of({
    map: bh,
    keys: [t, e, r, a]
  });
}
var ys = function() {
  if (arguments.length === 2)
    return Eh.apply(null, arguments);
  if (arguments.length === 3)
    return wh.apply(null, arguments);
  if (arguments.length === 4)
    return n0.apply(null, arguments);
  if (arguments.length === 5)
    return a0.apply(null, arguments);
  at("Invalid extension access syntax");
};
Ka.prototype.extension = ys;
r0.forEach(function(t) {
  t.extensions.forEach(function(e) {
    wh(t.type, e.name, e.impl);
  });
});
var ti = function() {
  if (!(this instanceof ti))
    return new ti();
  this.length = 0;
}, Xr = ti.prototype;
Xr.instanceString = function() {
  return "stylesheet";
};
Xr.selector = function(t) {
  var e = this.length++;
  return this[e] = {
    selector: t,
    properties: []
  }, this;
};
Xr.css = function(t, e) {
  var r = this.length - 1;
  if (Ne(t))
    this[r].properties.push({
      name: t,
      value: e
    });
  else if (Ye(t))
    for (var a = t, n = Object.keys(a), i = 0; i < n.length; i++) {
      var o = n[i], s = a[o];
      if (s != null) {
        var l = mt.properties[o] || mt.properties[ri(o)];
        if (l != null) {
          var u = l.name, f = s;
          this[r].properties.push({
            name: u,
            value: f
          });
        }
      }
    }
  return this;
};
Xr.style = Xr.css;
Xr.generateStyle = function(t) {
  var e = new mt(t);
  return this.appendToStyle(e);
};
Xr.appendToStyle = function(t) {
  for (var e = 0; e < this.length; e++) {
    var r = this[e], a = r.selector, n = r.properties;
    t.selector(a);
    for (var i = 0; i < n.length; i++) {
      var o = n[i];
      t.css(o.name, o.value);
    }
  }
  return t;
};
var i0 = "3.35.1", Kr = function(e) {
  if (e === void 0 && (e = {}), Ye(e))
    return new Ka(e);
  if (Ne(e))
    return ys.apply(ys, arguments);
};
Kr.use = function(t) {
  var e = Array.prototype.slice.call(arguments, 1);
  return e.unshift(Kr), t.apply(null, e), this;
};
Kr.warnings = function(t) {
  return Gf(t);
};
Kr.version = i0;
Kr.stylesheet = Kr.Stylesheet = ti;
function o0(t) {
  return t && t.__esModule && Object.prototype.hasOwnProperty.call(t, "default") ? t.default : t;
}
var Bn = { exports: {} }, Fn = { exports: {} }, kn = { exports: {} }, s0 = kn.exports, Ef;
function l0() {
  return Ef || (Ef = 1, (function(t, e) {
    (function(a, n) {
      t.exports = n();
    })(s0, function() {
      return (
        /******/
        (function(r) {
          var a = {};
          function n(i) {
            if (a[i])
              return a[i].exports;
            var o = a[i] = {
              /******/
              i,
              /******/
              l: !1,
              /******/
              exports: {}
              /******/
            };
            return r[i].call(o.exports, o, o.exports, n), o.l = !0, o.exports;
          }
          return n.m = r, n.c = a, n.i = function(i) {
            return i;
          }, n.d = function(i, o, s) {
            n.o(i, o) || Object.defineProperty(i, o, {
              /******/
              configurable: !1,
              /******/
              enumerable: !0,
              /******/
              get: s
              /******/
            });
          }, n.n = function(i) {
            var o = i && i.__esModule ? (
              /******/
              function() {
                return i.default;
              }
            ) : (
              /******/
              function() {
                return i;
              }
            );
            return n.d(o, "a", o), o;
          }, n.o = function(i, o) {
            return Object.prototype.hasOwnProperty.call(i, o);
          }, n.p = "", n(n.s = 28);
        })([
          /* 0 */
          /***/
          (function(r, a, n) {
            function i() {
            }
            i.QUALITY = 1, i.DEFAULT_CREATE_BENDS_AS_NEEDED = !1, i.DEFAULT_INCREMENTAL = !1, i.DEFAULT_ANIMATION_ON_LAYOUT = !0, i.DEFAULT_ANIMATION_DURING_LAYOUT = !1, i.DEFAULT_ANIMATION_PERIOD = 50, i.DEFAULT_UNIFORM_LEAF_NODE_SIZES = !1, i.DEFAULT_GRAPH_MARGIN = 15, i.NODE_DIMENSIONS_INCLUDE_LABELS = !1, i.SIMPLE_NODE_SIZE = 40, i.SIMPLE_NODE_HALF_SIZE = i.SIMPLE_NODE_SIZE / 2, i.EMPTY_COMPOUND_NODE_SIZE = 40, i.MIN_EDGE_LENGTH = 1, i.WORLD_BOUNDARY = 1e6, i.INITIAL_WORLD_BOUNDARY = i.WORLD_BOUNDARY / 1e3, i.WORLD_CENTER_X = 1200, i.WORLD_CENTER_Y = 900, r.exports = i;
          }),
          /* 1 */
          /***/
          (function(r, a, n) {
            var i = n(2), o = n(8), s = n(9);
            function l(f, v, d) {
              i.call(this, d), this.isOverlapingSourceAndTarget = !1, this.vGraphObject = d, this.bendpoints = [], this.source = f, this.target = v;
            }
            l.prototype = Object.create(i.prototype);
            for (var u in i)
              l[u] = i[u];
            l.prototype.getSource = function() {
              return this.source;
            }, l.prototype.getTarget = function() {
              return this.target;
            }, l.prototype.isInterGraph = function() {
              return this.isInterGraph;
            }, l.prototype.getLength = function() {
              return this.length;
            }, l.prototype.isOverlapingSourceAndTarget = function() {
              return this.isOverlapingSourceAndTarget;
            }, l.prototype.getBendpoints = function() {
              return this.bendpoints;
            }, l.prototype.getLca = function() {
              return this.lca;
            }, l.prototype.getSourceInLca = function() {
              return this.sourceInLca;
            }, l.prototype.getTargetInLca = function() {
              return this.targetInLca;
            }, l.prototype.getOtherEnd = function(f) {
              if (this.source === f)
                return this.target;
              if (this.target === f)
                return this.source;
              throw "Node is not incident with this edge";
            }, l.prototype.getOtherEndInGraph = function(f, v) {
              for (var d = this.getOtherEnd(f), h = v.getGraphManager().getRoot(); ; ) {
                if (d.getOwner() == v)
                  return d;
                if (d.getOwner() == h)
                  break;
                d = d.getOwner().getParent();
              }
              return null;
            }, l.prototype.updateLength = function() {
              var f = new Array(4);
              this.isOverlapingSourceAndTarget = o.getIntersection(this.target.getRect(), this.source.getRect(), f), this.isOverlapingSourceAndTarget || (this.lengthX = f[0] - f[2], this.lengthY = f[1] - f[3], Math.abs(this.lengthX) < 1 && (this.lengthX = s.sign(this.lengthX)), Math.abs(this.lengthY) < 1 && (this.lengthY = s.sign(this.lengthY)), this.length = Math.sqrt(this.lengthX * this.lengthX + this.lengthY * this.lengthY));
            }, l.prototype.updateLengthSimple = function() {
              this.lengthX = this.target.getCenterX() - this.source.getCenterX(), this.lengthY = this.target.getCenterY() - this.source.getCenterY(), Math.abs(this.lengthX) < 1 && (this.lengthX = s.sign(this.lengthX)), Math.abs(this.lengthY) < 1 && (this.lengthY = s.sign(this.lengthY)), this.length = Math.sqrt(this.lengthX * this.lengthX + this.lengthY * this.lengthY);
            }, r.exports = l;
          }),
          /* 2 */
          /***/
          (function(r, a, n) {
            function i(o) {
              this.vGraphObject = o;
            }
            r.exports = i;
          }),
          /* 3 */
          /***/
          (function(r, a, n) {
            var i = n(2), o = n(10), s = n(13), l = n(0), u = n(16), f = n(5);
            function v(h, c, p, y) {
              p == null && y == null && (y = c), i.call(this, y), h.graphManager != null && (h = h.graphManager), this.estimatedSize = o.MIN_VALUE, this.inclusionTreeDepth = o.MAX_VALUE, this.vGraphObject = y, this.edges = [], this.graphManager = h, p != null && c != null ? this.rect = new s(c.x, c.y, p.width, p.height) : this.rect = new s();
            }
            v.prototype = Object.create(i.prototype);
            for (var d in i)
              v[d] = i[d];
            v.prototype.getEdges = function() {
              return this.edges;
            }, v.prototype.getChild = function() {
              return this.child;
            }, v.prototype.getOwner = function() {
              return this.owner;
            }, v.prototype.getWidth = function() {
              return this.rect.width;
            }, v.prototype.setWidth = function(h) {
              this.rect.width = h;
            }, v.prototype.getHeight = function() {
              return this.rect.height;
            }, v.prototype.setHeight = function(h) {
              this.rect.height = h;
            }, v.prototype.getCenterX = function() {
              return this.rect.x + this.rect.width / 2;
            }, v.prototype.getCenterY = function() {
              return this.rect.y + this.rect.height / 2;
            }, v.prototype.getCenter = function() {
              return new f(this.rect.x + this.rect.width / 2, this.rect.y + this.rect.height / 2);
            }, v.prototype.getLocation = function() {
              return new f(this.rect.x, this.rect.y);
            }, v.prototype.getRect = function() {
              return this.rect;
            }, v.prototype.getDiagonal = function() {
              return Math.sqrt(this.rect.width * this.rect.width + this.rect.height * this.rect.height);
            }, v.prototype.getHalfTheDiagonal = function() {
              return Math.sqrt(this.rect.height * this.rect.height + this.rect.width * this.rect.width) / 2;
            }, v.prototype.setRect = function(h, c) {
              this.rect.x = h.x, this.rect.y = h.y, this.rect.width = c.width, this.rect.height = c.height;
            }, v.prototype.setCenter = function(h, c) {
              this.rect.x = h - this.rect.width / 2, this.rect.y = c - this.rect.height / 2;
            }, v.prototype.setLocation = function(h, c) {
              this.rect.x = h, this.rect.y = c;
            }, v.prototype.moveBy = function(h, c) {
              this.rect.x += h, this.rect.y += c;
            }, v.prototype.getEdgeListToNode = function(h) {
              var c = [], p = this;
              return p.edges.forEach(function(y) {
                if (y.target == h) {
                  if (y.source != p) throw "Incorrect edge source!";
                  c.push(y);
                }
              }), c;
            }, v.prototype.getEdgesBetween = function(h) {
              var c = [], p = this;
              return p.edges.forEach(function(y) {
                if (!(y.source == p || y.target == p)) throw "Incorrect edge source and/or target";
                (y.target == h || y.source == h) && c.push(y);
              }), c;
            }, v.prototype.getNeighborsList = function() {
              var h = /* @__PURE__ */ new Set(), c = this;
              return c.edges.forEach(function(p) {
                if (p.source == c)
                  h.add(p.target);
                else {
                  if (p.target != c)
                    throw "Incorrect incidency!";
                  h.add(p.source);
                }
              }), h;
            }, v.prototype.withChildren = function() {
              var h = /* @__PURE__ */ new Set(), c, p;
              if (h.add(this), this.child != null)
                for (var y = this.child.getNodes(), g = 0; g < y.length; g++)
                  c = y[g], p = c.withChildren(), p.forEach(function(b) {
                    h.add(b);
                  });
              return h;
            }, v.prototype.getNoOfChildren = function() {
              var h = 0, c;
              if (this.child == null)
                h = 1;
              else
                for (var p = this.child.getNodes(), y = 0; y < p.length; y++)
                  c = p[y], h += c.getNoOfChildren();
              return h == 0 && (h = 1), h;
            }, v.prototype.getEstimatedSize = function() {
              if (this.estimatedSize == o.MIN_VALUE)
                throw "assert failed";
              return this.estimatedSize;
            }, v.prototype.calcEstimatedSize = function() {
              return this.child == null ? this.estimatedSize = (this.rect.width + this.rect.height) / 2 : (this.estimatedSize = this.child.calcEstimatedSize(), this.rect.width = this.estimatedSize, this.rect.height = this.estimatedSize, this.estimatedSize);
            }, v.prototype.scatter = function() {
              var h, c, p = -l.INITIAL_WORLD_BOUNDARY, y = l.INITIAL_WORLD_BOUNDARY;
              h = l.WORLD_CENTER_X + u.nextDouble() * (y - p) + p;
              var g = -l.INITIAL_WORLD_BOUNDARY, b = l.INITIAL_WORLD_BOUNDARY;
              c = l.WORLD_CENTER_Y + u.nextDouble() * (b - g) + g, this.rect.x = h, this.rect.y = c;
            }, v.prototype.updateBounds = function() {
              if (this.getChild() == null)
                throw "assert failed";
              if (this.getChild().getNodes().length != 0) {
                var h = this.getChild();
                if (h.updateBounds(!0), this.rect.x = h.getLeft(), this.rect.y = h.getTop(), this.setWidth(h.getRight() - h.getLeft()), this.setHeight(h.getBottom() - h.getTop()), l.NODE_DIMENSIONS_INCLUDE_LABELS) {
                  var c = h.getRight() - h.getLeft(), p = h.getBottom() - h.getTop();
                  this.labelWidth && (this.labelPosHorizontal == "left" ? (this.rect.x -= this.labelWidth, this.setWidth(c + this.labelWidth)) : this.labelPosHorizontal == "center" && this.labelWidth > c ? (this.rect.x -= (this.labelWidth - c) / 2, this.setWidth(this.labelWidth)) : this.labelPosHorizontal == "right" && this.setWidth(c + this.labelWidth)), this.labelHeight && (this.labelPosVertical == "top" ? (this.rect.y -= this.labelHeight, this.setHeight(p + this.labelHeight)) : this.labelPosVertical == "center" && this.labelHeight > p ? (this.rect.y -= (this.labelHeight - p) / 2, this.setHeight(this.labelHeight)) : this.labelPosVertical == "bottom" && this.setHeight(p + this.labelHeight));
                }
              }
            }, v.prototype.getInclusionTreeDepth = function() {
              if (this.inclusionTreeDepth == o.MAX_VALUE)
                throw "assert failed";
              return this.inclusionTreeDepth;
            }, v.prototype.transform = function(h) {
              var c = this.rect.x;
              c > l.WORLD_BOUNDARY ? c = l.WORLD_BOUNDARY : c < -l.WORLD_BOUNDARY && (c = -l.WORLD_BOUNDARY);
              var p = this.rect.y;
              p > l.WORLD_BOUNDARY ? p = l.WORLD_BOUNDARY : p < -l.WORLD_BOUNDARY && (p = -l.WORLD_BOUNDARY);
              var y = new f(c, p), g = h.inverseTransformPoint(y);
              this.setLocation(g.x, g.y);
            }, v.prototype.getLeft = function() {
              return this.rect.x;
            }, v.prototype.getRight = function() {
              return this.rect.x + this.rect.width;
            }, v.prototype.getTop = function() {
              return this.rect.y;
            }, v.prototype.getBottom = function() {
              return this.rect.y + this.rect.height;
            }, v.prototype.getParent = function() {
              return this.owner == null ? null : this.owner.getParent();
            }, r.exports = v;
          }),
          /* 4 */
          /***/
          (function(r, a, n) {
            var i = n(0);
            function o() {
            }
            for (var s in i)
              o[s] = i[s];
            o.MAX_ITERATIONS = 2500, o.DEFAULT_EDGE_LENGTH = 50, o.DEFAULT_SPRING_STRENGTH = 0.45, o.DEFAULT_REPULSION_STRENGTH = 4500, o.DEFAULT_GRAVITY_STRENGTH = 0.4, o.DEFAULT_COMPOUND_GRAVITY_STRENGTH = 1, o.DEFAULT_GRAVITY_RANGE_FACTOR = 3.8, o.DEFAULT_COMPOUND_GRAVITY_RANGE_FACTOR = 1.5, o.DEFAULT_USE_SMART_IDEAL_EDGE_LENGTH_CALCULATION = !0, o.DEFAULT_USE_SMART_REPULSION_RANGE_CALCULATION = !0, o.DEFAULT_COOLING_FACTOR_INCREMENTAL = 0.3, o.COOLING_ADAPTATION_FACTOR = 0.33, o.ADAPTATION_LOWER_NODE_LIMIT = 1e3, o.ADAPTATION_UPPER_NODE_LIMIT = 5e3, o.MAX_NODE_DISPLACEMENT_INCREMENTAL = 100, o.MAX_NODE_DISPLACEMENT = o.MAX_NODE_DISPLACEMENT_INCREMENTAL * 3, o.MIN_REPULSION_DIST = o.DEFAULT_EDGE_LENGTH / 10, o.CONVERGENCE_CHECK_PERIOD = 100, o.PER_LEVEL_IDEAL_EDGE_LENGTH_FACTOR = 0.1, o.MIN_EDGE_LENGTH = 1, o.GRID_CALCULATION_CHECK_PERIOD = 10, r.exports = o;
          }),
          /* 5 */
          /***/
          (function(r, a, n) {
            function i(o, s) {
              o == null && s == null ? (this.x = 0, this.y = 0) : (this.x = o, this.y = s);
            }
            i.prototype.getX = function() {
              return this.x;
            }, i.prototype.getY = function() {
              return this.y;
            }, i.prototype.setX = function(o) {
              this.x = o;
            }, i.prototype.setY = function(o) {
              this.y = o;
            }, i.prototype.getDifference = function(o) {
              return new DimensionD(this.x - o.x, this.y - o.y);
            }, i.prototype.getCopy = function() {
              return new i(this.x, this.y);
            }, i.prototype.translate = function(o) {
              return this.x += o.width, this.y += o.height, this;
            }, r.exports = i;
          }),
          /* 6 */
          /***/
          (function(r, a, n) {
            var i = n(2), o = n(10), s = n(0), l = n(7), u = n(3), f = n(1), v = n(13), d = n(12), h = n(11);
            function c(y, g, b) {
              i.call(this, b), this.estimatedSize = o.MIN_VALUE, this.margin = s.DEFAULT_GRAPH_MARGIN, this.edges = [], this.nodes = [], this.isConnected = !1, this.parent = y, g != null && g instanceof l ? this.graphManager = g : g != null && g instanceof Layout && (this.graphManager = g.graphManager);
            }
            c.prototype = Object.create(i.prototype);
            for (var p in i)
              c[p] = i[p];
            c.prototype.getNodes = function() {
              return this.nodes;
            }, c.prototype.getEdges = function() {
              return this.edges;
            }, c.prototype.getGraphManager = function() {
              return this.graphManager;
            }, c.prototype.getParent = function() {
              return this.parent;
            }, c.prototype.getLeft = function() {
              return this.left;
            }, c.prototype.getRight = function() {
              return this.right;
            }, c.prototype.getTop = function() {
              return this.top;
            }, c.prototype.getBottom = function() {
              return this.bottom;
            }, c.prototype.isConnected = function() {
              return this.isConnected;
            }, c.prototype.add = function(y, g, b) {
              if (g == null && b == null) {
                var m = y;
                if (this.graphManager == null)
                  throw "Graph has no graph mgr!";
                if (this.getNodes().indexOf(m) > -1)
                  throw "Node already in graph!";
                return m.owner = this, this.getNodes().push(m), m;
              } else {
                var w = y;
                if (!(this.getNodes().indexOf(g) > -1 && this.getNodes().indexOf(b) > -1))
                  throw "Source or target not in graph!";
                if (!(g.owner == b.owner && g.owner == this))
                  throw "Both owners must be this graph!";
                return g.owner != b.owner ? null : (w.source = g, w.target = b, w.isInterGraph = !1, this.getEdges().push(w), g.edges.push(w), b != g && b.edges.push(w), w);
              }
            }, c.prototype.remove = function(y) {
              var g = y;
              if (y instanceof u) {
                if (g == null)
                  throw "Node is null!";
                if (!(g.owner != null && g.owner == this))
                  throw "Owner graph is invalid!";
                if (this.graphManager == null)
                  throw "Owner graph manager is invalid!";
                for (var b = g.edges.slice(), m, w = b.length, x = 0; x < w; x++)
                  m = b[x], m.isInterGraph ? this.graphManager.remove(m) : m.source.owner.remove(m);
                var S = this.nodes.indexOf(g);
                if (S == -1)
                  throw "Node not in owner node list!";
                this.nodes.splice(S, 1);
              } else if (y instanceof f) {
                var m = y;
                if (m == null)
                  throw "Edge is null!";
                if (!(m.source != null && m.target != null))
                  throw "Source and/or target is null!";
                if (!(m.source.owner != null && m.target.owner != null && m.source.owner == this && m.target.owner == this))
                  throw "Source and/or target owner is invalid!";
                var T = m.source.edges.indexOf(m), M = m.target.edges.indexOf(m);
                if (!(T > -1 && M > -1))
                  throw "Source and/or target doesn't know this edge!";
                m.source.edges.splice(T, 1), m.target != m.source && m.target.edges.splice(M, 1);
                var S = m.source.owner.getEdges().indexOf(m);
                if (S == -1)
                  throw "Not in owner's edge list!";
                m.source.owner.getEdges().splice(S, 1);
              }
            }, c.prototype.updateLeftTop = function() {
              for (var y = o.MAX_VALUE, g = o.MAX_VALUE, b, m, w, x = this.getNodes(), S = x.length, T = 0; T < S; T++) {
                var M = x[T];
                b = M.getTop(), m = M.getLeft(), y > b && (y = b), g > m && (g = m);
              }
              return y == o.MAX_VALUE ? null : (x[0].getParent().paddingLeft != null ? w = x[0].getParent().paddingLeft : w = this.margin, this.left = g - w, this.top = y - w, new d(this.left, this.top));
            }, c.prototype.updateBounds = function(y) {
              for (var g = o.MAX_VALUE, b = -o.MAX_VALUE, m = o.MAX_VALUE, w = -o.MAX_VALUE, x, S, T, M, O, P = this.nodes, B = P.length, R = 0; R < B; R++) {
                var I = P[R];
                y && I.child != null && I.updateBounds(), x = I.getLeft(), S = I.getRight(), T = I.getTop(), M = I.getBottom(), g > x && (g = x), b < S && (b = S), m > T && (m = T), w < M && (w = M);
              }
              var E = new v(g, m, b - g, w - m);
              g == o.MAX_VALUE && (this.left = this.parent.getLeft(), this.right = this.parent.getRight(), this.top = this.parent.getTop(), this.bottom = this.parent.getBottom()), P[0].getParent().paddingLeft != null ? O = P[0].getParent().paddingLeft : O = this.margin, this.left = E.x - O, this.right = E.x + E.width + O, this.top = E.y - O, this.bottom = E.y + E.height + O;
            }, c.calculateBounds = function(y) {
              for (var g = o.MAX_VALUE, b = -o.MAX_VALUE, m = o.MAX_VALUE, w = -o.MAX_VALUE, x, S, T, M, O = y.length, P = 0; P < O; P++) {
                var B = y[P];
                x = B.getLeft(), S = B.getRight(), T = B.getTop(), M = B.getBottom(), g > x && (g = x), b < S && (b = S), m > T && (m = T), w < M && (w = M);
              }
              var R = new v(g, m, b - g, w - m);
              return R;
            }, c.prototype.getInclusionTreeDepth = function() {
              return this == this.graphManager.getRoot() ? 1 : this.parent.getInclusionTreeDepth();
            }, c.prototype.getEstimatedSize = function() {
              if (this.estimatedSize == o.MIN_VALUE)
                throw "assert failed";
              return this.estimatedSize;
            }, c.prototype.calcEstimatedSize = function() {
              for (var y = 0, g = this.nodes, b = g.length, m = 0; m < b; m++) {
                var w = g[m];
                y += w.calcEstimatedSize();
              }
              return y == 0 ? this.estimatedSize = s.EMPTY_COMPOUND_NODE_SIZE : this.estimatedSize = y / Math.sqrt(this.nodes.length), this.estimatedSize;
            }, c.prototype.updateConnected = function() {
              var y = this;
              if (this.nodes.length == 0) {
                this.isConnected = !0;
                return;
              }
              var g = new h(), b = /* @__PURE__ */ new Set(), m = this.nodes[0], w, x, S = m.withChildren();
              for (S.forEach(function(R) {
                g.push(R), b.add(R);
              }); g.length !== 0; ) {
                m = g.shift(), w = m.getEdges();
                for (var T = w.length, M = 0; M < T; M++) {
                  var O = w[M];
                  if (x = O.getOtherEndInGraph(m, this), x != null && !b.has(x)) {
                    var P = x.withChildren();
                    P.forEach(function(R) {
                      g.push(R), b.add(R);
                    });
                  }
                }
              }
              if (this.isConnected = !1, b.size >= this.nodes.length) {
                var B = 0;
                b.forEach(function(R) {
                  R.owner == y && B++;
                }), B == this.nodes.length && (this.isConnected = !0);
              }
            }, r.exports = c;
          }),
          /* 7 */
          /***/
          (function(r, a, n) {
            var i, o = n(1);
            function s(l) {
              i = n(6), this.layout = l, this.graphs = [], this.edges = [];
            }
            s.prototype.addRoot = function() {
              var l = this.layout.newGraph(), u = this.layout.newNode(null), f = this.add(l, u);
              return this.setRootGraph(f), this.rootGraph;
            }, s.prototype.add = function(l, u, f, v, d) {
              if (f == null && v == null && d == null) {
                if (l == null)
                  throw "Graph is null!";
                if (u == null)
                  throw "Parent node is null!";
                if (this.graphs.indexOf(l) > -1)
                  throw "Graph already in this graph mgr!";
                if (this.graphs.push(l), l.parent != null)
                  throw "Already has a parent!";
                if (u.child != null)
                  throw "Already has a child!";
                return l.parent = u, u.child = l, l;
              } else {
                d = f, v = u, f = l;
                var h = v.getOwner(), c = d.getOwner();
                if (!(h != null && h.getGraphManager() == this))
                  throw "Source not in this graph mgr!";
                if (!(c != null && c.getGraphManager() == this))
                  throw "Target not in this graph mgr!";
                if (h == c)
                  return f.isInterGraph = !1, h.add(f, v, d);
                if (f.isInterGraph = !0, f.source = v, f.target = d, this.edges.indexOf(f) > -1)
                  throw "Edge already in inter-graph edge list!";
                if (this.edges.push(f), !(f.source != null && f.target != null))
                  throw "Edge source and/or target is null!";
                if (!(f.source.edges.indexOf(f) == -1 && f.target.edges.indexOf(f) == -1))
                  throw "Edge already in source and/or target incidency list!";
                return f.source.edges.push(f), f.target.edges.push(f), f;
              }
            }, s.prototype.remove = function(l) {
              if (l instanceof i) {
                var u = l;
                if (u.getGraphManager() != this)
                  throw "Graph not in this graph mgr";
                if (!(u == this.rootGraph || u.parent != null && u.parent.graphManager == this))
                  throw "Invalid parent node!";
                var f = [];
                f = f.concat(u.getEdges());
                for (var v, d = f.length, h = 0; h < d; h++)
                  v = f[h], u.remove(v);
                var c = [];
                c = c.concat(u.getNodes());
                var p;
                d = c.length;
                for (var h = 0; h < d; h++)
                  p = c[h], u.remove(p);
                u == this.rootGraph && this.setRootGraph(null);
                var y = this.graphs.indexOf(u);
                this.graphs.splice(y, 1), u.parent = null;
              } else if (l instanceof o) {
                if (v = l, v == null)
                  throw "Edge is null!";
                if (!v.isInterGraph)
                  throw "Not an inter-graph edge!";
                if (!(v.source != null && v.target != null))
                  throw "Source and/or target is null!";
                if (!(v.source.edges.indexOf(v) != -1 && v.target.edges.indexOf(v) != -1))
                  throw "Source and/or target doesn't know this edge!";
                var y = v.source.edges.indexOf(v);
                if (v.source.edges.splice(y, 1), y = v.target.edges.indexOf(v), v.target.edges.splice(y, 1), !(v.source.owner != null && v.source.owner.getGraphManager() != null))
                  throw "Edge owner graph or owner graph manager is null!";
                if (v.source.owner.getGraphManager().edges.indexOf(v) == -1)
                  throw "Not in owner graph manager's edge list!";
                var y = v.source.owner.getGraphManager().edges.indexOf(v);
                v.source.owner.getGraphManager().edges.splice(y, 1);
              }
            }, s.prototype.updateBounds = function() {
              this.rootGraph.updateBounds(!0);
            }, s.prototype.getGraphs = function() {
              return this.graphs;
            }, s.prototype.getAllNodes = function() {
              if (this.allNodes == null) {
                for (var l = [], u = this.getGraphs(), f = u.length, v = 0; v < f; v++)
                  l = l.concat(u[v].getNodes());
                this.allNodes = l;
              }
              return this.allNodes;
            }, s.prototype.resetAllNodes = function() {
              this.allNodes = null;
            }, s.prototype.resetAllEdges = function() {
              this.allEdges = null;
            }, s.prototype.resetAllNodesToApplyGravitation = function() {
              this.allNodesToApplyGravitation = null;
            }, s.prototype.getAllEdges = function() {
              if (this.allEdges == null) {
                var l = [], u = this.getGraphs();
                u.length;
                for (var f = 0; f < u.length; f++)
                  l = l.concat(u[f].getEdges());
                l = l.concat(this.edges), this.allEdges = l;
              }
              return this.allEdges;
            }, s.prototype.getAllNodesToApplyGravitation = function() {
              return this.allNodesToApplyGravitation;
            }, s.prototype.setAllNodesToApplyGravitation = function(l) {
              if (this.allNodesToApplyGravitation != null)
                throw "assert failed";
              this.allNodesToApplyGravitation = l;
            }, s.prototype.getRoot = function() {
              return this.rootGraph;
            }, s.prototype.setRootGraph = function(l) {
              if (l.getGraphManager() != this)
                throw "Root not in this graph mgr!";
              this.rootGraph = l, l.parent == null && (l.parent = this.layout.newNode("Root node"));
            }, s.prototype.getLayout = function() {
              return this.layout;
            }, s.prototype.isOneAncestorOfOther = function(l, u) {
              if (!(l != null && u != null))
                throw "assert failed";
              if (l == u)
                return !0;
              var f = l.getOwner(), v;
              do {
                if (v = f.getParent(), v == null)
                  break;
                if (v == u)
                  return !0;
                if (f = v.getOwner(), f == null)
                  break;
              } while (!0);
              f = u.getOwner();
              do {
                if (v = f.getParent(), v == null)
                  break;
                if (v == l)
                  return !0;
                if (f = v.getOwner(), f == null)
                  break;
              } while (!0);
              return !1;
            }, s.prototype.calcLowestCommonAncestors = function() {
              for (var l, u, f, v, d, h = this.getAllEdges(), c = h.length, p = 0; p < c; p++) {
                if (l = h[p], u = l.source, f = l.target, l.lca = null, l.sourceInLca = u, l.targetInLca = f, u == f) {
                  l.lca = u.getOwner();
                  continue;
                }
                for (v = u.getOwner(); l.lca == null; ) {
                  for (l.targetInLca = f, d = f.getOwner(); l.lca == null; ) {
                    if (d == v) {
                      l.lca = d;
                      break;
                    }
                    if (d == this.rootGraph)
                      break;
                    if (l.lca != null)
                      throw "assert failed";
                    l.targetInLca = d.getParent(), d = l.targetInLca.getOwner();
                  }
                  if (v == this.rootGraph)
                    break;
                  l.lca == null && (l.sourceInLca = v.getParent(), v = l.sourceInLca.getOwner());
                }
                if (l.lca == null)
                  throw "assert failed";
              }
            }, s.prototype.calcLowestCommonAncestor = function(l, u) {
              if (l == u)
                return l.getOwner();
              var f = l.getOwner();
              do {
                if (f == null)
                  break;
                var v = u.getOwner();
                do {
                  if (v == null)
                    break;
                  if (v == f)
                    return v;
                  v = v.getParent().getOwner();
                } while (!0);
                f = f.getParent().getOwner();
              } while (!0);
              return f;
            }, s.prototype.calcInclusionTreeDepths = function(l, u) {
              l == null && u == null && (l = this.rootGraph, u = 1);
              for (var f, v = l.getNodes(), d = v.length, h = 0; h < d; h++)
                f = v[h], f.inclusionTreeDepth = u, f.child != null && this.calcInclusionTreeDepths(f.child, u + 1);
            }, s.prototype.includesInvalidEdge = function() {
              for (var l, u = [], f = this.edges.length, v = 0; v < f; v++)
                l = this.edges[v], this.isOneAncestorOfOther(l.source, l.target) && u.push(l);
              for (var v = 0; v < u.length; v++)
                this.remove(u[v]);
              return !1;
            }, r.exports = s;
          }),
          /* 8 */
          /***/
          (function(r, a, n) {
            var i = n(12);
            function o() {
            }
            o.calcSeparationAmount = function(s, l, u, f) {
              if (!s.intersects(l))
                throw "assert failed";
              var v = new Array(2);
              this.decideDirectionsForOverlappingNodes(s, l, v), u[0] = Math.min(s.getRight(), l.getRight()) - Math.max(s.x, l.x), u[1] = Math.min(s.getBottom(), l.getBottom()) - Math.max(s.y, l.y), s.getX() <= l.getX() && s.getRight() >= l.getRight() ? u[0] += Math.min(l.getX() - s.getX(), s.getRight() - l.getRight()) : l.getX() <= s.getX() && l.getRight() >= s.getRight() && (u[0] += Math.min(s.getX() - l.getX(), l.getRight() - s.getRight())), s.getY() <= l.getY() && s.getBottom() >= l.getBottom() ? u[1] += Math.min(l.getY() - s.getY(), s.getBottom() - l.getBottom()) : l.getY() <= s.getY() && l.getBottom() >= s.getBottom() && (u[1] += Math.min(s.getY() - l.getY(), l.getBottom() - s.getBottom()));
              var d = Math.abs((l.getCenterY() - s.getCenterY()) / (l.getCenterX() - s.getCenterX()));
              l.getCenterY() === s.getCenterY() && l.getCenterX() === s.getCenterX() && (d = 1);
              var h = d * u[0], c = u[1] / d;
              u[0] < c ? c = u[0] : h = u[1], u[0] = -1 * v[0] * (c / 2 + f), u[1] = -1 * v[1] * (h / 2 + f);
            }, o.decideDirectionsForOverlappingNodes = function(s, l, u) {
              s.getCenterX() < l.getCenterX() ? u[0] = -1 : u[0] = 1, s.getCenterY() < l.getCenterY() ? u[1] = -1 : u[1] = 1;
            }, o.getIntersection2 = function(s, l, u) {
              var f = s.getCenterX(), v = s.getCenterY(), d = l.getCenterX(), h = l.getCenterY();
              if (s.intersects(l))
                return u[0] = f, u[1] = v, u[2] = d, u[3] = h, !0;
              var c = s.getX(), p = s.getY(), y = s.getRight(), g = s.getX(), b = s.getBottom(), m = s.getRight(), w = s.getWidthHalf(), x = s.getHeightHalf(), S = l.getX(), T = l.getY(), M = l.getRight(), O = l.getX(), P = l.getBottom(), B = l.getRight(), R = l.getWidthHalf(), I = l.getHeightHalf(), E = !1, C = !1;
              if (f === d) {
                if (v > h)
                  return u[0] = f, u[1] = p, u[2] = d, u[3] = P, !1;
                if (v < h)
                  return u[0] = f, u[1] = b, u[2] = d, u[3] = T, !1;
              } else if (v === h) {
                if (f > d)
                  return u[0] = c, u[1] = v, u[2] = M, u[3] = h, !1;
                if (f < d)
                  return u[0] = y, u[1] = v, u[2] = S, u[3] = h, !1;
              } else {
                var A = s.height / s.width, D = l.height / l.width, L = (h - v) / (d - f), z = void 0, F = void 0, k = void 0, U = void 0, Y = void 0, Z = void 0;
                if (-A === L ? f > d ? (u[0] = g, u[1] = b, E = !0) : (u[0] = y, u[1] = p, E = !0) : A === L && (f > d ? (u[0] = c, u[1] = p, E = !0) : (u[0] = m, u[1] = b, E = !0)), -D === L ? d > f ? (u[2] = O, u[3] = P, C = !0) : (u[2] = M, u[3] = T, C = !0) : D === L && (d > f ? (u[2] = S, u[3] = T, C = !0) : (u[2] = B, u[3] = P, C = !0)), E && C)
                  return !1;
                if (f > d ? v > h ? (z = this.getCardinalDirection(A, L, 4), F = this.getCardinalDirection(D, L, 2)) : (z = this.getCardinalDirection(-A, L, 3), F = this.getCardinalDirection(-D, L, 1)) : v > h ? (z = this.getCardinalDirection(-A, L, 1), F = this.getCardinalDirection(-D, L, 3)) : (z = this.getCardinalDirection(A, L, 2), F = this.getCardinalDirection(D, L, 4)), !E)
                  switch (z) {
                    case 1:
                      U = p, k = f + -x / L, u[0] = k, u[1] = U;
                      break;
                    case 2:
                      k = m, U = v + w * L, u[0] = k, u[1] = U;
                      break;
                    case 3:
                      U = b, k = f + x / L, u[0] = k, u[1] = U;
                      break;
                    case 4:
                      k = g, U = v + -w * L, u[0] = k, u[1] = U;
                      break;
                  }
                if (!C)
                  switch (F) {
                    case 1:
                      Z = T, Y = d + -I / L, u[2] = Y, u[3] = Z;
                      break;
                    case 2:
                      Y = B, Z = h + R * L, u[2] = Y, u[3] = Z;
                      break;
                    case 3:
                      Z = P, Y = d + I / L, u[2] = Y, u[3] = Z;
                      break;
                    case 4:
                      Y = O, Z = h + -R * L, u[2] = Y, u[3] = Z;
                      break;
                  }
              }
              return !1;
            }, o.getCardinalDirection = function(s, l, u) {
              return s > l ? u : 1 + u % 4;
            }, o.getIntersection = function(s, l, u, f) {
              if (f == null)
                return this.getIntersection2(s, l, u);
              var v = s.x, d = s.y, h = l.x, c = l.y, p = u.x, y = u.y, g = f.x, b = f.y, m = void 0, w = void 0, x = void 0, S = void 0, T = void 0, M = void 0, O = void 0, P = void 0, B = void 0;
              return x = c - d, T = v - h, O = h * d - v * c, S = b - y, M = p - g, P = g * y - p * b, B = x * M - S * T, B === 0 ? null : (m = (T * P - M * O) / B, w = (S * O - x * P) / B, new i(m, w));
            }, o.angleOfVector = function(s, l, u, f) {
              var v = void 0;
              return s !== u ? (v = Math.atan((f - l) / (u - s)), u < s ? v += Math.PI : f < l && (v += this.TWO_PI)) : f < l ? v = this.ONE_AND_HALF_PI : v = this.HALF_PI, v;
            }, o.doIntersect = function(s, l, u, f) {
              var v = s.x, d = s.y, h = l.x, c = l.y, p = u.x, y = u.y, g = f.x, b = f.y, m = (h - v) * (b - y) - (g - p) * (c - d);
              if (m === 0)
                return !1;
              var w = ((b - y) * (g - v) + (p - g) * (b - d)) / m, x = ((d - c) * (g - v) + (h - v) * (b - d)) / m;
              return 0 < w && w < 1 && 0 < x && x < 1;
            }, o.findCircleLineIntersections = function(s, l, u, f, v, d, h) {
              var c = (u - s) * (u - s) + (f - l) * (f - l), p = 2 * ((s - v) * (u - s) + (l - d) * (f - l)), y = (s - v) * (s - v) + (l - d) * (l - d) - h * h, g = p * p - 4 * c * y;
              if (g >= 0) {
                var b = (-p + Math.sqrt(p * p - 4 * c * y)) / (2 * c), m = (-p - Math.sqrt(p * p - 4 * c * y)) / (2 * c), w = null;
                return b >= 0 && b <= 1 ? [b] : m >= 0 && m <= 1 ? [m] : w;
              } else return null;
            }, o.HALF_PI = 0.5 * Math.PI, o.ONE_AND_HALF_PI = 1.5 * Math.PI, o.TWO_PI = 2 * Math.PI, o.THREE_PI = 3 * Math.PI, r.exports = o;
          }),
          /* 9 */
          /***/
          (function(r, a, n) {
            function i() {
            }
            i.sign = function(o) {
              return o > 0 ? 1 : o < 0 ? -1 : 0;
            }, i.floor = function(o) {
              return o < 0 ? Math.ceil(o) : Math.floor(o);
            }, i.ceil = function(o) {
              return o < 0 ? Math.floor(o) : Math.ceil(o);
            }, r.exports = i;
          }),
          /* 10 */
          /***/
          (function(r, a, n) {
            function i() {
            }
            i.MAX_VALUE = 2147483647, i.MIN_VALUE = -2147483648, r.exports = i;
          }),
          /* 11 */
          /***/
          (function(r, a, n) {
            var i = /* @__PURE__ */ (function() {
              function v(d, h) {
                for (var c = 0; c < h.length; c++) {
                  var p = h[c];
                  p.enumerable = p.enumerable || !1, p.configurable = !0, "value" in p && (p.writable = !0), Object.defineProperty(d, p.key, p);
                }
              }
              return function(d, h, c) {
                return h && v(d.prototype, h), c && v(d, c), d;
              };
            })();
            function o(v, d) {
              if (!(v instanceof d))
                throw new TypeError("Cannot call a class as a function");
            }
            var s = function(d) {
              return { value: d, next: null, prev: null };
            }, l = function(d, h, c, p) {
              return d !== null ? d.next = h : p.head = h, c !== null ? c.prev = h : p.tail = h, h.prev = d, h.next = c, p.length++, h;
            }, u = function(d, h) {
              var c = d.prev, p = d.next;
              return c !== null ? c.next = p : h.head = p, p !== null ? p.prev = c : h.tail = c, d.prev = d.next = null, h.length--, d;
            }, f = (function() {
              function v(d) {
                var h = this;
                o(this, v), this.length = 0, this.head = null, this.tail = null, d?.forEach(function(c) {
                  return h.push(c);
                });
              }
              return i(v, [{
                key: "size",
                value: function() {
                  return this.length;
                }
              }, {
                key: "insertBefore",
                value: function(h, c) {
                  return l(c.prev, s(h), c, this);
                }
              }, {
                key: "insertAfter",
                value: function(h, c) {
                  return l(c, s(h), c.next, this);
                }
              }, {
                key: "insertNodeBefore",
                value: function(h, c) {
                  return l(c.prev, h, c, this);
                }
              }, {
                key: "insertNodeAfter",
                value: function(h, c) {
                  return l(c, h, c.next, this);
                }
              }, {
                key: "push",
                value: function(h) {
                  return l(this.tail, s(h), null, this);
                }
              }, {
                key: "unshift",
                value: function(h) {
                  return l(null, s(h), this.head, this);
                }
              }, {
                key: "remove",
                value: function(h) {
                  return u(h, this);
                }
              }, {
                key: "pop",
                value: function() {
                  return u(this.tail, this).value;
                }
              }, {
                key: "popNode",
                value: function() {
                  return u(this.tail, this);
                }
              }, {
                key: "shift",
                value: function() {
                  return u(this.head, this).value;
                }
              }, {
                key: "shiftNode",
                value: function() {
                  return u(this.head, this);
                }
              }, {
                key: "get_object_at",
                value: function(h) {
                  if (h <= this.length()) {
                    for (var c = 1, p = this.head; c < h; )
                      p = p.next, c++;
                    return p.value;
                  }
                }
              }, {
                key: "set_object_at",
                value: function(h, c) {
                  if (h <= this.length()) {
                    for (var p = 1, y = this.head; p < h; )
                      y = y.next, p++;
                    y.value = c;
                  }
                }
              }]), v;
            })();
            r.exports = f;
          }),
          /* 12 */
          /***/
          (function(r, a, n) {
            function i(o, s, l) {
              this.x = null, this.y = null, o == null && s == null && l == null ? (this.x = 0, this.y = 0) : typeof o == "number" && typeof s == "number" && l == null ? (this.x = o, this.y = s) : o.constructor.name == "Point" && s == null && l == null && (l = o, this.x = l.x, this.y = l.y);
            }
            i.prototype.getX = function() {
              return this.x;
            }, i.prototype.getY = function() {
              return this.y;
            }, i.prototype.getLocation = function() {
              return new i(this.x, this.y);
            }, i.prototype.setLocation = function(o, s, l) {
              o.constructor.name == "Point" && s == null && l == null ? (l = o, this.setLocation(l.x, l.y)) : typeof o == "number" && typeof s == "number" && l == null && (parseInt(o) == o && parseInt(s) == s ? this.move(o, s) : (this.x = Math.floor(o + 0.5), this.y = Math.floor(s + 0.5)));
            }, i.prototype.move = function(o, s) {
              this.x = o, this.y = s;
            }, i.prototype.translate = function(o, s) {
              this.x += o, this.y += s;
            }, i.prototype.equals = function(o) {
              if (o.constructor.name == "Point") {
                var s = o;
                return this.x == s.x && this.y == s.y;
              }
              return this == o;
            }, i.prototype.toString = function() {
              return new i().constructor.name + "[x=" + this.x + ",y=" + this.y + "]";
            }, r.exports = i;
          }),
          /* 13 */
          /***/
          (function(r, a, n) {
            function i(o, s, l, u) {
              this.x = 0, this.y = 0, this.width = 0, this.height = 0, o != null && s != null && l != null && u != null && (this.x = o, this.y = s, this.width = l, this.height = u);
            }
            i.prototype.getX = function() {
              return this.x;
            }, i.prototype.setX = function(o) {
              this.x = o;
            }, i.prototype.getY = function() {
              return this.y;
            }, i.prototype.setY = function(o) {
              this.y = o;
            }, i.prototype.getWidth = function() {
              return this.width;
            }, i.prototype.setWidth = function(o) {
              this.width = o;
            }, i.prototype.getHeight = function() {
              return this.height;
            }, i.prototype.setHeight = function(o) {
              this.height = o;
            }, i.prototype.getRight = function() {
              return this.x + this.width;
            }, i.prototype.getBottom = function() {
              return this.y + this.height;
            }, i.prototype.intersects = function(o) {
              return !(this.getRight() < o.x || this.getBottom() < o.y || o.getRight() < this.x || o.getBottom() < this.y);
            }, i.prototype.getCenterX = function() {
              return this.x + this.width / 2;
            }, i.prototype.getMinX = function() {
              return this.getX();
            }, i.prototype.getMaxX = function() {
              return this.getX() + this.width;
            }, i.prototype.getCenterY = function() {
              return this.y + this.height / 2;
            }, i.prototype.getMinY = function() {
              return this.getY();
            }, i.prototype.getMaxY = function() {
              return this.getY() + this.height;
            }, i.prototype.getWidthHalf = function() {
              return this.width / 2;
            }, i.prototype.getHeightHalf = function() {
              return this.height / 2;
            }, r.exports = i;
          }),
          /* 14 */
          /***/
          (function(r, a, n) {
            var i = typeof Symbol == "function" && typeof Symbol.iterator == "symbol" ? function(s) {
              return typeof s;
            } : function(s) {
              return s && typeof Symbol == "function" && s.constructor === Symbol && s !== Symbol.prototype ? "symbol" : typeof s;
            };
            function o() {
            }
            o.lastID = 0, o.createID = function(s) {
              return o.isPrimitive(s) ? s : (s.uniqueID != null || (s.uniqueID = o.getString(), o.lastID++), s.uniqueID);
            }, o.getString = function(s) {
              return s == null && (s = o.lastID), "Object#" + s;
            }, o.isPrimitive = function(s) {
              var l = typeof s > "u" ? "undefined" : i(s);
              return s == null || l != "object" && l != "function";
            }, r.exports = o;
          }),
          /* 15 */
          /***/
          (function(r, a, n) {
            function i(p) {
              if (Array.isArray(p)) {
                for (var y = 0, g = Array(p.length); y < p.length; y++)
                  g[y] = p[y];
                return g;
              } else
                return Array.from(p);
            }
            var o = n(0), s = n(7), l = n(3), u = n(1), f = n(6), v = n(5), d = n(17), h = n(29);
            function c(p) {
              h.call(this), this.layoutQuality = o.QUALITY, this.createBendsAsNeeded = o.DEFAULT_CREATE_BENDS_AS_NEEDED, this.incremental = o.DEFAULT_INCREMENTAL, this.animationOnLayout = o.DEFAULT_ANIMATION_ON_LAYOUT, this.animationDuringLayout = o.DEFAULT_ANIMATION_DURING_LAYOUT, this.animationPeriod = o.DEFAULT_ANIMATION_PERIOD, this.uniformLeafNodeSizes = o.DEFAULT_UNIFORM_LEAF_NODE_SIZES, this.edgeToDummyNodes = /* @__PURE__ */ new Map(), this.graphManager = new s(this), this.isLayoutFinished = !1, this.isSubLayout = !1, this.isRemoteUse = !1, p != null && (this.isRemoteUse = p);
            }
            c.RANDOM_SEED = 1, c.prototype = Object.create(h.prototype), c.prototype.getGraphManager = function() {
              return this.graphManager;
            }, c.prototype.getAllNodes = function() {
              return this.graphManager.getAllNodes();
            }, c.prototype.getAllEdges = function() {
              return this.graphManager.getAllEdges();
            }, c.prototype.getAllNodesToApplyGravitation = function() {
              return this.graphManager.getAllNodesToApplyGravitation();
            }, c.prototype.newGraphManager = function() {
              var p = new s(this);
              return this.graphManager = p, p;
            }, c.prototype.newGraph = function(p) {
              return new f(null, this.graphManager, p);
            }, c.prototype.newNode = function(p) {
              return new l(this.graphManager, p);
            }, c.prototype.newEdge = function(p) {
              return new u(null, null, p);
            }, c.prototype.checkLayoutSuccess = function() {
              return this.graphManager.getRoot() == null || this.graphManager.getRoot().getNodes().length == 0 || this.graphManager.includesInvalidEdge();
            }, c.prototype.runLayout = function() {
              this.isLayoutFinished = !1, this.tilingPreLayout && this.tilingPreLayout(), this.initParameters();
              var p;
              return this.checkLayoutSuccess() ? p = !1 : p = this.layout(), o.ANIMATE === "during" ? !1 : (p && (this.isSubLayout || this.doPostLayout()), this.tilingPostLayout && this.tilingPostLayout(), this.isLayoutFinished = !0, p);
            }, c.prototype.doPostLayout = function() {
              this.incremental || this.transform(), this.update();
            }, c.prototype.update2 = function() {
              if (this.createBendsAsNeeded && (this.createBendpointsFromDummyNodes(), this.graphManager.resetAllEdges()), !this.isRemoteUse) {
                for (var p = this.graphManager.getAllEdges(), y = 0; y < p.length; y++)
                  p[y];
                for (var g = this.graphManager.getRoot().getNodes(), y = 0; y < g.length; y++)
                  g[y];
                this.update(this.graphManager.getRoot());
              }
            }, c.prototype.update = function(p) {
              if (p == null)
                this.update2();
              else if (p instanceof l) {
                var y = p;
                if (y.getChild() != null)
                  for (var g = y.getChild().getNodes(), b = 0; b < g.length; b++)
                    update(g[b]);
                if (y.vGraphObject != null) {
                  var m = y.vGraphObject;
                  m.update(y);
                }
              } else if (p instanceof u) {
                var w = p;
                if (w.vGraphObject != null) {
                  var x = w.vGraphObject;
                  x.update(w);
                }
              } else if (p instanceof f) {
                var S = p;
                if (S.vGraphObject != null) {
                  var T = S.vGraphObject;
                  T.update(S);
                }
              }
            }, c.prototype.initParameters = function() {
              this.isSubLayout || (this.layoutQuality = o.QUALITY, this.animationDuringLayout = o.DEFAULT_ANIMATION_DURING_LAYOUT, this.animationPeriod = o.DEFAULT_ANIMATION_PERIOD, this.animationOnLayout = o.DEFAULT_ANIMATION_ON_LAYOUT, this.incremental = o.DEFAULT_INCREMENTAL, this.createBendsAsNeeded = o.DEFAULT_CREATE_BENDS_AS_NEEDED, this.uniformLeafNodeSizes = o.DEFAULT_UNIFORM_LEAF_NODE_SIZES), this.animationDuringLayout && (this.animationOnLayout = !1);
            }, c.prototype.transform = function(p) {
              if (p == null)
                this.transform(new v(0, 0));
              else {
                var y = new d(), g = this.graphManager.getRoot().updateLeftTop();
                if (g != null) {
                  y.setWorldOrgX(p.x), y.setWorldOrgY(p.y), y.setDeviceOrgX(g.x), y.setDeviceOrgY(g.y);
                  for (var b = this.getAllNodes(), m, w = 0; w < b.length; w++)
                    m = b[w], m.transform(y);
                }
              }
            }, c.prototype.positionNodesRandomly = function(p) {
              if (p == null)
                this.positionNodesRandomly(this.getGraphManager().getRoot()), this.getGraphManager().getRoot().updateBounds(!0);
              else
                for (var y, g, b = p.getNodes(), m = 0; m < b.length; m++)
                  y = b[m], g = y.getChild(), g == null || g.getNodes().length == 0 ? y.scatter() : (this.positionNodesRandomly(g), y.updateBounds());
            }, c.prototype.getFlatForest = function() {
              for (var p = [], y = !0, g = this.graphManager.getRoot().getNodes(), b = !0, m = 0; m < g.length; m++)
                g[m].getChild() != null && (b = !1);
              if (!b)
                return p;
              var w = /* @__PURE__ */ new Set(), x = [], S = /* @__PURE__ */ new Map(), T = [];
              for (T = T.concat(g); T.length > 0 && y; ) {
                for (x.push(T[0]); x.length > 0 && y; ) {
                  var M = x[0];
                  x.splice(0, 1), w.add(M);
                  for (var O = M.getEdges(), m = 0; m < O.length; m++) {
                    var P = O[m].getOtherEnd(M);
                    if (S.get(M) != P)
                      if (!w.has(P))
                        x.push(P), S.set(P, M);
                      else {
                        y = !1;
                        break;
                      }
                  }
                }
                if (!y)
                  p = [];
                else {
                  var B = [].concat(i(w));
                  p.push(B);
                  for (var m = 0; m < B.length; m++) {
                    var R = B[m], I = T.indexOf(R);
                    I > -1 && T.splice(I, 1);
                  }
                  w = /* @__PURE__ */ new Set(), S = /* @__PURE__ */ new Map();
                }
              }
              return p;
            }, c.prototype.createDummyNodesForBendpoints = function(p) {
              for (var y = [], g = p.source, b = this.graphManager.calcLowestCommonAncestor(p.source, p.target), m = 0; m < p.bendpoints.length; m++) {
                var w = this.newNode(null);
                w.setRect(new Point(0, 0), new Dimension(1, 1)), b.add(w);
                var x = this.newEdge(null);
                this.graphManager.add(x, g, w), y.add(w), g = w;
              }
              var x = this.newEdge(null);
              return this.graphManager.add(x, g, p.target), this.edgeToDummyNodes.set(p, y), p.isInterGraph() ? this.graphManager.remove(p) : b.remove(p), y;
            }, c.prototype.createBendpointsFromDummyNodes = function() {
              var p = [];
              p = p.concat(this.graphManager.getAllEdges()), p = [].concat(i(this.edgeToDummyNodes.keys())).concat(p);
              for (var y = 0; y < p.length; y++) {
                var g = p[y];
                if (g.bendpoints.length > 0) {
                  for (var b = this.edgeToDummyNodes.get(g), m = 0; m < b.length; m++) {
                    var w = b[m], x = new v(w.getCenterX(), w.getCenterY()), S = g.bendpoints.get(m);
                    S.x = x.x, S.y = x.y, w.getOwner().remove(w);
                  }
                  this.graphManager.add(g, g.source, g.target);
                }
              }
            }, c.transform = function(p, y, g, b) {
              if (g != null && b != null) {
                var m = y;
                if (p <= 50) {
                  var w = y / g;
                  m -= (y - w) / 50 * (50 - p);
                } else {
                  var x = y * b;
                  m += (x - y) / 50 * (p - 50);
                }
                return m;
              } else {
                var S, T;
                return p <= 50 ? (S = 9 * y / 500, T = y / 10) : (S = 9 * y / 50, T = -8 * y), S * p + T;
              }
            }, c.findCenterOfTree = function(p) {
              var y = [];
              y = y.concat(p);
              var g = [], b = /* @__PURE__ */ new Map(), m = !1, w = null;
              (y.length == 1 || y.length == 2) && (m = !0, w = y[0]);
              for (var x = 0; x < y.length; x++) {
                var S = y[x], T = S.getNeighborsList().size;
                b.set(S, S.getNeighborsList().size), T == 1 && g.push(S);
              }
              var M = [];
              for (M = M.concat(g); !m; ) {
                var O = [];
                O = O.concat(M), M = [];
                for (var x = 0; x < y.length; x++) {
                  var S = y[x], P = y.indexOf(S);
                  P >= 0 && y.splice(P, 1);
                  var B = S.getNeighborsList();
                  B.forEach(function(E) {
                    if (g.indexOf(E) < 0) {
                      var C = b.get(E), A = C - 1;
                      A == 1 && M.push(E), b.set(E, A);
                    }
                  });
                }
                g = g.concat(M), (y.length == 1 || y.length == 2) && (m = !0, w = y[0]);
              }
              return w;
            }, c.prototype.setGraphManager = function(p) {
              this.graphManager = p;
            }, r.exports = c;
          }),
          /* 16 */
          /***/
          (function(r, a, n) {
            function i() {
            }
            i.seed = 1, i.x = 0, i.nextDouble = function() {
              return i.x = Math.sin(i.seed++) * 1e4, i.x - Math.floor(i.x);
            }, r.exports = i;
          }),
          /* 17 */
          /***/
          (function(r, a, n) {
            var i = n(5);
            function o(s, l) {
              this.lworldOrgX = 0, this.lworldOrgY = 0, this.ldeviceOrgX = 0, this.ldeviceOrgY = 0, this.lworldExtX = 1, this.lworldExtY = 1, this.ldeviceExtX = 1, this.ldeviceExtY = 1;
            }
            o.prototype.getWorldOrgX = function() {
              return this.lworldOrgX;
            }, o.prototype.setWorldOrgX = function(s) {
              this.lworldOrgX = s;
            }, o.prototype.getWorldOrgY = function() {
              return this.lworldOrgY;
            }, o.prototype.setWorldOrgY = function(s) {
              this.lworldOrgY = s;
            }, o.prototype.getWorldExtX = function() {
              return this.lworldExtX;
            }, o.prototype.setWorldExtX = function(s) {
              this.lworldExtX = s;
            }, o.prototype.getWorldExtY = function() {
              return this.lworldExtY;
            }, o.prototype.setWorldExtY = function(s) {
              this.lworldExtY = s;
            }, o.prototype.getDeviceOrgX = function() {
              return this.ldeviceOrgX;
            }, o.prototype.setDeviceOrgX = function(s) {
              this.ldeviceOrgX = s;
            }, o.prototype.getDeviceOrgY = function() {
              return this.ldeviceOrgY;
            }, o.prototype.setDeviceOrgY = function(s) {
              this.ldeviceOrgY = s;
            }, o.prototype.getDeviceExtX = function() {
              return this.ldeviceExtX;
            }, o.prototype.setDeviceExtX = function(s) {
              this.ldeviceExtX = s;
            }, o.prototype.getDeviceExtY = function() {
              return this.ldeviceExtY;
            }, o.prototype.setDeviceExtY = function(s) {
              this.ldeviceExtY = s;
            }, o.prototype.transformX = function(s) {
              var l = 0, u = this.lworldExtX;
              return u != 0 && (l = this.ldeviceOrgX + (s - this.lworldOrgX) * this.ldeviceExtX / u), l;
            }, o.prototype.transformY = function(s) {
              var l = 0, u = this.lworldExtY;
              return u != 0 && (l = this.ldeviceOrgY + (s - this.lworldOrgY) * this.ldeviceExtY / u), l;
            }, o.prototype.inverseTransformX = function(s) {
              var l = 0, u = this.ldeviceExtX;
              return u != 0 && (l = this.lworldOrgX + (s - this.ldeviceOrgX) * this.lworldExtX / u), l;
            }, o.prototype.inverseTransformY = function(s) {
              var l = 0, u = this.ldeviceExtY;
              return u != 0 && (l = this.lworldOrgY + (s - this.ldeviceOrgY) * this.lworldExtY / u), l;
            }, o.prototype.inverseTransformPoint = function(s) {
              var l = new i(this.inverseTransformX(s.x), this.inverseTransformY(s.y));
              return l;
            }, r.exports = o;
          }),
          /* 18 */
          /***/
          (function(r, a, n) {
            function i(h) {
              if (Array.isArray(h)) {
                for (var c = 0, p = Array(h.length); c < h.length; c++)
                  p[c] = h[c];
                return p;
              } else
                return Array.from(h);
            }
            var o = n(15), s = n(4), l = n(0), u = n(8), f = n(9);
            function v() {
              o.call(this), this.useSmartIdealEdgeLengthCalculation = s.DEFAULT_USE_SMART_IDEAL_EDGE_LENGTH_CALCULATION, this.gravityConstant = s.DEFAULT_GRAVITY_STRENGTH, this.compoundGravityConstant = s.DEFAULT_COMPOUND_GRAVITY_STRENGTH, this.gravityRangeFactor = s.DEFAULT_GRAVITY_RANGE_FACTOR, this.compoundGravityRangeFactor = s.DEFAULT_COMPOUND_GRAVITY_RANGE_FACTOR, this.displacementThresholdPerNode = 3 * s.DEFAULT_EDGE_LENGTH / 100, this.coolingFactor = s.DEFAULT_COOLING_FACTOR_INCREMENTAL, this.initialCoolingFactor = s.DEFAULT_COOLING_FACTOR_INCREMENTAL, this.totalDisplacement = 0, this.oldTotalDisplacement = 0, this.maxIterations = s.MAX_ITERATIONS;
            }
            v.prototype = Object.create(o.prototype);
            for (var d in o)
              v[d] = o[d];
            v.prototype.initParameters = function() {
              o.prototype.initParameters.call(this, arguments), this.totalIterations = 0, this.notAnimatedIterations = 0, this.useFRGridVariant = s.DEFAULT_USE_SMART_REPULSION_RANGE_CALCULATION, this.grid = [];
            }, v.prototype.calcIdealEdgeLengths = function() {
              for (var h, c, p, y, g, b, m, w = this.getGraphManager().getAllEdges(), x = 0; x < w.length; x++)
                h = w[x], c = h.idealLength, h.isInterGraph && (y = h.getSource(), g = h.getTarget(), b = h.getSourceInLca().getEstimatedSize(), m = h.getTargetInLca().getEstimatedSize(), this.useSmartIdealEdgeLengthCalculation && (h.idealLength += b + m - 2 * l.SIMPLE_NODE_SIZE), p = h.getLca().getInclusionTreeDepth(), h.idealLength += c * s.PER_LEVEL_IDEAL_EDGE_LENGTH_FACTOR * (y.getInclusionTreeDepth() + g.getInclusionTreeDepth() - 2 * p));
            }, v.prototype.initSpringEmbedder = function() {
              var h = this.getAllNodes().length;
              this.incremental ? (h > s.ADAPTATION_LOWER_NODE_LIMIT && (this.coolingFactor = Math.max(this.coolingFactor * s.COOLING_ADAPTATION_FACTOR, this.coolingFactor - (h - s.ADAPTATION_LOWER_NODE_LIMIT) / (s.ADAPTATION_UPPER_NODE_LIMIT - s.ADAPTATION_LOWER_NODE_LIMIT) * this.coolingFactor * (1 - s.COOLING_ADAPTATION_FACTOR))), this.maxNodeDisplacement = s.MAX_NODE_DISPLACEMENT_INCREMENTAL) : (h > s.ADAPTATION_LOWER_NODE_LIMIT ? this.coolingFactor = Math.max(s.COOLING_ADAPTATION_FACTOR, 1 - (h - s.ADAPTATION_LOWER_NODE_LIMIT) / (s.ADAPTATION_UPPER_NODE_LIMIT - s.ADAPTATION_LOWER_NODE_LIMIT) * (1 - s.COOLING_ADAPTATION_FACTOR)) : this.coolingFactor = 1, this.initialCoolingFactor = this.coolingFactor, this.maxNodeDisplacement = s.MAX_NODE_DISPLACEMENT), this.maxIterations = Math.max(this.getAllNodes().length * 5, this.maxIterations), this.displacementThresholdPerNode = 3 * s.DEFAULT_EDGE_LENGTH / 100, this.totalDisplacementThreshold = this.displacementThresholdPerNode * this.getAllNodes().length, this.repulsionRange = this.calcRepulsionRange();
            }, v.prototype.calcSpringForces = function() {
              for (var h = this.getAllEdges(), c, p = 0; p < h.length; p++)
                c = h[p], this.calcSpringForce(c, c.idealLength);
            }, v.prototype.calcRepulsionForces = function() {
              var h = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : !0, c = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : !1, p, y, g, b, m = this.getAllNodes(), w;
              if (this.useFRGridVariant)
                for (this.totalIterations % s.GRID_CALCULATION_CHECK_PERIOD == 1 && h && this.updateGrid(), w = /* @__PURE__ */ new Set(), p = 0; p < m.length; p++)
                  g = m[p], this.calculateRepulsionForceOfANode(g, w, h, c), w.add(g);
              else
                for (p = 0; p < m.length; p++)
                  for (g = m[p], y = p + 1; y < m.length; y++)
                    b = m[y], g.getOwner() == b.getOwner() && this.calcRepulsionForce(g, b);
            }, v.prototype.calcGravitationalForces = function() {
              for (var h, c = this.getAllNodesToApplyGravitation(), p = 0; p < c.length; p++)
                h = c[p], this.calcGravitationalForce(h);
            }, v.prototype.moveNodes = function() {
              for (var h = this.getAllNodes(), c, p = 0; p < h.length; p++)
                c = h[p], c.move();
            }, v.prototype.calcSpringForce = function(h, c) {
              var p = h.getSource(), y = h.getTarget(), g, b, m, w;
              if (this.uniformLeafNodeSizes && p.getChild() == null && y.getChild() == null)
                h.updateLengthSimple();
              else if (h.updateLength(), h.isOverlapingSourceAndTarget)
                return;
              g = h.getLength(), g != 0 && (b = h.edgeElasticity * (g - c), m = b * (h.lengthX / g), w = b * (h.lengthY / g), p.springForceX += m, p.springForceY += w, y.springForceX -= m, y.springForceY -= w);
            }, v.prototype.calcRepulsionForce = function(h, c) {
              var p = h.getRect(), y = c.getRect(), g = new Array(2), b = new Array(4), m, w, x, S, T, M, O;
              if (p.intersects(y)) {
                u.calcSeparationAmount(p, y, g, s.DEFAULT_EDGE_LENGTH / 2), M = 2 * g[0], O = 2 * g[1];
                var P = h.noOfChildren * c.noOfChildren / (h.noOfChildren + c.noOfChildren);
                h.repulsionForceX -= P * M, h.repulsionForceY -= P * O, c.repulsionForceX += P * M, c.repulsionForceY += P * O;
              } else
                this.uniformLeafNodeSizes && h.getChild() == null && c.getChild() == null ? (m = y.getCenterX() - p.getCenterX(), w = y.getCenterY() - p.getCenterY()) : (u.getIntersection(p, y, b), m = b[2] - b[0], w = b[3] - b[1]), Math.abs(m) < s.MIN_REPULSION_DIST && (m = f.sign(m) * s.MIN_REPULSION_DIST), Math.abs(w) < s.MIN_REPULSION_DIST && (w = f.sign(w) * s.MIN_REPULSION_DIST), x = m * m + w * w, S = Math.sqrt(x), T = (h.nodeRepulsion / 2 + c.nodeRepulsion / 2) * h.noOfChildren * c.noOfChildren / x, M = T * m / S, O = T * w / S, h.repulsionForceX -= M, h.repulsionForceY -= O, c.repulsionForceX += M, c.repulsionForceY += O;
            }, v.prototype.calcGravitationalForce = function(h) {
              var c, p, y, g, b, m, w, x;
              c = h.getOwner(), p = (c.getRight() + c.getLeft()) / 2, y = (c.getTop() + c.getBottom()) / 2, g = h.getCenterX() - p, b = h.getCenterY() - y, m = Math.abs(g) + h.getWidth() / 2, w = Math.abs(b) + h.getHeight() / 2, h.getOwner() == this.graphManager.getRoot() ? (x = c.getEstimatedSize() * this.gravityRangeFactor, (m > x || w > x) && (h.gravitationForceX = -this.gravityConstant * g, h.gravitationForceY = -this.gravityConstant * b)) : (x = c.getEstimatedSize() * this.compoundGravityRangeFactor, (m > x || w > x) && (h.gravitationForceX = -this.gravityConstant * g * this.compoundGravityConstant, h.gravitationForceY = -this.gravityConstant * b * this.compoundGravityConstant));
            }, v.prototype.isConverged = function() {
              var h, c = !1;
              return this.totalIterations > this.maxIterations / 3 && (c = Math.abs(this.totalDisplacement - this.oldTotalDisplacement) < 2), h = this.totalDisplacement < this.totalDisplacementThreshold, this.oldTotalDisplacement = this.totalDisplacement, h || c;
            }, v.prototype.animate = function() {
              this.animationDuringLayout && !this.isSubLayout && (this.notAnimatedIterations == this.animationPeriod ? (this.update(), this.notAnimatedIterations = 0) : this.notAnimatedIterations++);
            }, v.prototype.calcNoOfChildrenForAllNodes = function() {
              for (var h, c = this.graphManager.getAllNodes(), p = 0; p < c.length; p++)
                h = c[p], h.noOfChildren = h.getNoOfChildren();
            }, v.prototype.calcGrid = function(h) {
              var c = 0, p = 0;
              c = parseInt(Math.ceil((h.getRight() - h.getLeft()) / this.repulsionRange)), p = parseInt(Math.ceil((h.getBottom() - h.getTop()) / this.repulsionRange));
              for (var y = new Array(c), g = 0; g < c; g++)
                y[g] = new Array(p);
              for (var g = 0; g < c; g++)
                for (var b = 0; b < p; b++)
                  y[g][b] = new Array();
              return y;
            }, v.prototype.addNodeToGrid = function(h, c, p) {
              var y = 0, g = 0, b = 0, m = 0;
              y = parseInt(Math.floor((h.getRect().x - c) / this.repulsionRange)), g = parseInt(Math.floor((h.getRect().width + h.getRect().x - c) / this.repulsionRange)), b = parseInt(Math.floor((h.getRect().y - p) / this.repulsionRange)), m = parseInt(Math.floor((h.getRect().height + h.getRect().y - p) / this.repulsionRange));
              for (var w = y; w <= g; w++)
                for (var x = b; x <= m; x++)
                  this.grid[w][x].push(h), h.setGridCoordinates(y, g, b, m);
            }, v.prototype.updateGrid = function() {
              var h, c, p = this.getAllNodes();
              for (this.grid = this.calcGrid(this.graphManager.getRoot()), h = 0; h < p.length; h++)
                c = p[h], this.addNodeToGrid(c, this.graphManager.getRoot().getLeft(), this.graphManager.getRoot().getTop());
            }, v.prototype.calculateRepulsionForceOfANode = function(h, c, p, y) {
              if (this.totalIterations % s.GRID_CALCULATION_CHECK_PERIOD == 1 && p || y) {
                var g = /* @__PURE__ */ new Set();
                h.surrounding = new Array();
                for (var b, m = this.grid, w = h.startX - 1; w < h.finishX + 2; w++)
                  for (var x = h.startY - 1; x < h.finishY + 2; x++)
                    if (!(w < 0 || x < 0 || w >= m.length || x >= m[0].length)) {
                      for (var S = 0; S < m[w][x].length; S++)
                        if (b = m[w][x][S], !(h.getOwner() != b.getOwner() || h == b) && !c.has(b) && !g.has(b)) {
                          var T = Math.abs(h.getCenterX() - b.getCenterX()) - (h.getWidth() / 2 + b.getWidth() / 2), M = Math.abs(h.getCenterY() - b.getCenterY()) - (h.getHeight() / 2 + b.getHeight() / 2);
                          T <= this.repulsionRange && M <= this.repulsionRange && g.add(b);
                        }
                    }
                h.surrounding = [].concat(i(g));
              }
              for (w = 0; w < h.surrounding.length; w++)
                this.calcRepulsionForce(h, h.surrounding[w]);
            }, v.prototype.calcRepulsionRange = function() {
              return 0;
            }, r.exports = v;
          }),
          /* 19 */
          /***/
          (function(r, a, n) {
            var i = n(1), o = n(4);
            function s(u, f, v) {
              i.call(this, u, f, v), this.idealLength = o.DEFAULT_EDGE_LENGTH, this.edgeElasticity = o.DEFAULT_SPRING_STRENGTH;
            }
            s.prototype = Object.create(i.prototype);
            for (var l in i)
              s[l] = i[l];
            r.exports = s;
          }),
          /* 20 */
          /***/
          (function(r, a, n) {
            var i = n(3), o = n(4);
            function s(u, f, v, d) {
              i.call(this, u, f, v, d), this.nodeRepulsion = o.DEFAULT_REPULSION_STRENGTH, this.springForceX = 0, this.springForceY = 0, this.repulsionForceX = 0, this.repulsionForceY = 0, this.gravitationForceX = 0, this.gravitationForceY = 0, this.displacementX = 0, this.displacementY = 0, this.startX = 0, this.finishX = 0, this.startY = 0, this.finishY = 0, this.surrounding = [];
            }
            s.prototype = Object.create(i.prototype);
            for (var l in i)
              s[l] = i[l];
            s.prototype.setGridCoordinates = function(u, f, v, d) {
              this.startX = u, this.finishX = f, this.startY = v, this.finishY = d;
            }, r.exports = s;
          }),
          /* 21 */
          /***/
          (function(r, a, n) {
            function i(o, s) {
              this.width = 0, this.height = 0, o !== null && s !== null && (this.height = s, this.width = o);
            }
            i.prototype.getWidth = function() {
              return this.width;
            }, i.prototype.setWidth = function(o) {
              this.width = o;
            }, i.prototype.getHeight = function() {
              return this.height;
            }, i.prototype.setHeight = function(o) {
              this.height = o;
            }, r.exports = i;
          }),
          /* 22 */
          /***/
          (function(r, a, n) {
            var i = n(14);
            function o() {
              this.map = {}, this.keys = [];
            }
            o.prototype.put = function(s, l) {
              var u = i.createID(s);
              this.contains(u) || (this.map[u] = l, this.keys.push(s));
            }, o.prototype.contains = function(s) {
              return i.createID(s), this.map[s] != null;
            }, o.prototype.get = function(s) {
              var l = i.createID(s);
              return this.map[l];
            }, o.prototype.keySet = function() {
              return this.keys;
            }, r.exports = o;
          }),
          /* 23 */
          /***/
          (function(r, a, n) {
            var i = n(14);
            function o() {
              this.set = {};
            }
            o.prototype.add = function(s) {
              var l = i.createID(s);
              this.contains(l) || (this.set[l] = s);
            }, o.prototype.remove = function(s) {
              delete this.set[i.createID(s)];
            }, o.prototype.clear = function() {
              this.set = {};
            }, o.prototype.contains = function(s) {
              return this.set[i.createID(s)] == s;
            }, o.prototype.isEmpty = function() {
              return this.size() === 0;
            }, o.prototype.size = function() {
              return Object.keys(this.set).length;
            }, o.prototype.addAllTo = function(s) {
              for (var l = Object.keys(this.set), u = l.length, f = 0; f < u; f++)
                s.push(this.set[l[f]]);
            }, o.prototype.size = function() {
              return Object.keys(this.set).length;
            }, o.prototype.addAll = function(s) {
              for (var l = s.length, u = 0; u < l; u++) {
                var f = s[u];
                this.add(f);
              }
            }, r.exports = o;
          }),
          /* 24 */
          /***/
          (function(r, a, n) {
            function i() {
            }
            i.multMat = function(o, s) {
              for (var l = [], u = 0; u < o.length; u++) {
                l[u] = [];
                for (var f = 0; f < s[0].length; f++) {
                  l[u][f] = 0;
                  for (var v = 0; v < o[0].length; v++)
                    l[u][f] += o[u][v] * s[v][f];
                }
              }
              return l;
            }, i.transpose = function(o) {
              for (var s = [], l = 0; l < o[0].length; l++) {
                s[l] = [];
                for (var u = 0; u < o.length; u++)
                  s[l][u] = o[u][l];
              }
              return s;
            }, i.multCons = function(o, s) {
              for (var l = [], u = 0; u < o.length; u++)
                l[u] = o[u] * s;
              return l;
            }, i.minusOp = function(o, s) {
              for (var l = [], u = 0; u < o.length; u++)
                l[u] = o[u] - s[u];
              return l;
            }, i.dotProduct = function(o, s) {
              for (var l = 0, u = 0; u < o.length; u++)
                l += o[u] * s[u];
              return l;
            }, i.mag = function(o) {
              return Math.sqrt(this.dotProduct(o, o));
            }, i.normalize = function(o) {
              for (var s = [], l = this.mag(o), u = 0; u < o.length; u++)
                s[u] = o[u] / l;
              return s;
            }, i.multGamma = function(o) {
              for (var s = [], l = 0, u = 0; u < o.length; u++)
                l += o[u];
              l *= -1 / o.length;
              for (var f = 0; f < o.length; f++)
                s[f] = l + o[f];
              return s;
            }, i.multL = function(o, s, l) {
              for (var u = [], f = [], v = [], d = 0; d < s[0].length; d++) {
                for (var h = 0, c = 0; c < s.length; c++)
                  h += -0.5 * s[c][d] * o[c];
                f[d] = h;
              }
              for (var p = 0; p < l.length; p++) {
                for (var y = 0, g = 0; g < l.length; g++)
                  y += l[p][g] * f[g];
                v[p] = y;
              }
              for (var b = 0; b < s.length; b++) {
                for (var m = 0, w = 0; w < s[0].length; w++)
                  m += s[b][w] * v[w];
                u[b] = m;
              }
              return u;
            }, r.exports = i;
          }),
          /* 25 */
          /***/
          (function(r, a, n) {
            var i = /* @__PURE__ */ (function() {
              function u(f, v) {
                for (var d = 0; d < v.length; d++) {
                  var h = v[d];
                  h.enumerable = h.enumerable || !1, h.configurable = !0, "value" in h && (h.writable = !0), Object.defineProperty(f, h.key, h);
                }
              }
              return function(f, v, d) {
                return v && u(f.prototype, v), d && u(f, d), f;
              };
            })();
            function o(u, f) {
              if (!(u instanceof f))
                throw new TypeError("Cannot call a class as a function");
            }
            var s = n(11), l = (function() {
              function u(f, v) {
                o(this, u), (v !== null || v !== void 0) && (this.compareFunction = this._defaultCompareFunction);
                var d = void 0;
                f instanceof s ? d = f.size() : d = f.length, this._quicksort(f, 0, d - 1);
              }
              return i(u, [{
                key: "_quicksort",
                value: function(v, d, h) {
                  if (d < h) {
                    var c = this._partition(v, d, h);
                    this._quicksort(v, d, c), this._quicksort(v, c + 1, h);
                  }
                }
              }, {
                key: "_partition",
                value: function(v, d, h) {
                  for (var c = this._get(v, d), p = d, y = h; ; ) {
                    for (; this.compareFunction(c, this._get(v, y)); )
                      y--;
                    for (; this.compareFunction(this._get(v, p), c); )
                      p++;
                    if (p < y)
                      this._swap(v, p, y), p++, y--;
                    else return y;
                  }
                }
              }, {
                key: "_get",
                value: function(v, d) {
                  return v instanceof s ? v.get_object_at(d) : v[d];
                }
              }, {
                key: "_set",
                value: function(v, d, h) {
                  v instanceof s ? v.set_object_at(d, h) : v[d] = h;
                }
              }, {
                key: "_swap",
                value: function(v, d, h) {
                  var c = this._get(v, d);
                  this._set(v, d, this._get(v, h)), this._set(v, h, c);
                }
              }, {
                key: "_defaultCompareFunction",
                value: function(v, d) {
                  return d > v;
                }
              }]), u;
            })();
            r.exports = l;
          }),
          /* 26 */
          /***/
          (function(r, a, n) {
            function i() {
            }
            i.svd = function(o) {
              this.U = null, this.V = null, this.s = null, this.m = 0, this.n = 0, this.m = o.length, this.n = o[0].length;
              var s = Math.min(this.m, this.n);
              this.s = (function(Oe) {
                for (var Pe = []; Oe-- > 0; )
                  Pe.push(0);
                return Pe;
              })(Math.min(this.m + 1, this.n)), this.U = (function(Oe) {
                var Pe = function Ke(He) {
                  if (He.length == 0)
                    return 0;
                  for (var Je = [], $e = 0; $e < He[0]; $e++)
                    Je.push(Ke(He.slice(1)));
                  return Je;
                };
                return Pe(Oe);
              })([this.m, s]), this.V = (function(Oe) {
                var Pe = function Ke(He) {
                  if (He.length == 0)
                    return 0;
                  for (var Je = [], $e = 0; $e < He[0]; $e++)
                    Je.push(Ke(He.slice(1)));
                  return Je;
                };
                return Pe(Oe);
              })([this.n, this.n]);
              for (var l = (function(Oe) {
                for (var Pe = []; Oe-- > 0; )
                  Pe.push(0);
                return Pe;
              })(this.n), u = (function(Oe) {
                for (var Pe = []; Oe-- > 0; )
                  Pe.push(0);
                return Pe;
              })(this.m), f = !0, v = Math.min(this.m - 1, this.n), d = Math.max(0, Math.min(this.n - 2, this.m)), h = 0; h < Math.max(v, d); h++) {
                if (h < v) {
                  this.s[h] = 0;
                  for (var c = h; c < this.m; c++)
                    this.s[h] = i.hypot(this.s[h], o[c][h]);
                  if (this.s[h] !== 0) {
                    o[h][h] < 0 && (this.s[h] = -this.s[h]);
                    for (var p = h; p < this.m; p++)
                      o[p][h] /= this.s[h];
                    o[h][h] += 1;
                  }
                  this.s[h] = -this.s[h];
                }
                for (var y = h + 1; y < this.n; y++) {
                  if (/* @__PURE__ */ (function(Oe, Pe) {
                    return Oe && Pe;
                  })(h < v, this.s[h] !== 0)) {
                    for (var g = 0, b = h; b < this.m; b++)
                      g += o[b][h] * o[b][y];
                    g = -g / o[h][h];
                    for (var m = h; m < this.m; m++)
                      o[m][y] += g * o[m][h];
                  }
                  l[y] = o[h][y];
                }
                if (/* @__PURE__ */ (function(Oe, Pe) {
                  return Pe;
                })(f, h < v))
                  for (var w = h; w < this.m; w++)
                    this.U[w][h] = o[w][h];
                if (h < d) {
                  l[h] = 0;
                  for (var x = h + 1; x < this.n; x++)
                    l[h] = i.hypot(l[h], l[x]);
                  if (l[h] !== 0) {
                    l[h + 1] < 0 && (l[h] = -l[h]);
                    for (var S = h + 1; S < this.n; S++)
                      l[S] /= l[h];
                    l[h + 1] += 1;
                  }
                  if (l[h] = -l[h], /* @__PURE__ */ (function(Oe, Pe) {
                    return Oe && Pe;
                  })(h + 1 < this.m, l[h] !== 0)) {
                    for (var T = h + 1; T < this.m; T++)
                      u[T] = 0;
                    for (var M = h + 1; M < this.n; M++)
                      for (var O = h + 1; O < this.m; O++)
                        u[O] += l[M] * o[O][M];
                    for (var P = h + 1; P < this.n; P++)
                      for (var B = -l[P] / l[h + 1], R = h + 1; R < this.m; R++)
                        o[R][P] += B * u[R];
                  }
                  for (var I = h + 1; I < this.n; I++)
                    this.V[I][h] = l[I];
                }
              }
              var E = Math.min(this.n, this.m + 1);
              v < this.n && (this.s[v] = o[v][v]), this.m < E && (this.s[E - 1] = 0), d + 1 < E && (l[d] = o[d][E - 1]), l[E - 1] = 0;
              {
                for (var C = v; C < s; C++) {
                  for (var A = 0; A < this.m; A++)
                    this.U[A][C] = 0;
                  this.U[C][C] = 1;
                }
                for (var D = v - 1; D >= 0; D--)
                  if (this.s[D] !== 0) {
                    for (var L = D + 1; L < s; L++) {
                      for (var z = 0, F = D; F < this.m; F++)
                        z += this.U[F][D] * this.U[F][L];
                      z = -z / this.U[D][D];
                      for (var k = D; k < this.m; k++)
                        this.U[k][L] += z * this.U[k][D];
                    }
                    for (var U = D; U < this.m; U++)
                      this.U[U][D] = -this.U[U][D];
                    this.U[D][D] = 1 + this.U[D][D];
                    for (var Y = 0; Y < D - 1; Y++)
                      this.U[Y][D] = 0;
                  } else {
                    for (var Z = 0; Z < this.m; Z++)
                      this.U[Z][D] = 0;
                    this.U[D][D] = 1;
                  }
              }
              for (var W = this.n - 1; W >= 0; W--) {
                if (/* @__PURE__ */ (function(Oe, Pe) {
                  return Oe && Pe;
                })(W < d, l[W] !== 0))
                  for (var X = W + 1; X < s; X++) {
                    for (var ee = 0, re = W + 1; re < this.n; re++)
                      ee += this.V[re][W] * this.V[re][X];
                    ee = -ee / this.V[W + 1][W];
                    for (var V = W + 1; V < this.n; V++)
                      this.V[V][X] += ee * this.V[V][W];
                  }
                for (var G = 0; G < this.n; G++)
                  this.V[G][W] = 0;
                this.V[W][W] = 1;
              }
              for (var H = E - 1, K = Math.pow(2, -52), te = Math.pow(2, -966); E > 0; ) {
                var ae = void 0, me = void 0;
                for (ae = E - 2; ae >= -1 && ae !== -1; ae--)
                  if (Math.abs(l[ae]) <= te + K * (Math.abs(this.s[ae]) + Math.abs(this.s[ae + 1]))) {
                    l[ae] = 0;
                    break;
                  }
                if (ae === E - 2)
                  me = 4;
                else {
                  var Ae = void 0;
                  for (Ae = E - 1; Ae >= ae && Ae !== ae; Ae--) {
                    var pe = (Ae !== E ? Math.abs(l[Ae]) : 0) + (Ae !== ae + 1 ? Math.abs(l[Ae - 1]) : 0);
                    if (Math.abs(this.s[Ae]) <= te + K * pe) {
                      this.s[Ae] = 0;
                      break;
                    }
                  }
                  Ae === ae ? me = 3 : Ae === E - 1 ? me = 1 : (me = 2, ae = Ae);
                }
                switch (ae++, me) {
                  case 1:
                    {
                      var le = l[E - 2];
                      l[E - 2] = 0;
                      for (var ve = E - 2; ve >= ae; ve--) {
                        var ue = i.hypot(this.s[ve], le), ye = this.s[ve] / ue, we = le / ue;
                        this.s[ve] = ue, ve !== ae && (le = -we * l[ve - 1], l[ve - 1] = ye * l[ve - 1]);
                        for (var be = 0; be < this.n; be++)
                          ue = ye * this.V[be][ve] + we * this.V[be][E - 1], this.V[be][E - 1] = -we * this.V[be][ve] + ye * this.V[be][E - 1], this.V[be][ve] = ue;
                      }
                    }
                    break;
                  case 2:
                    {
                      var Ce = l[ae - 1];
                      l[ae - 1] = 0;
                      for (var Le = ae; Le < E; Le++) {
                        var Be = i.hypot(this.s[Le], Ce), Ve = this.s[Le] / Be, ze = Ce / Be;
                        this.s[Le] = Be, Ce = -ze * l[Le], l[Le] = Ve * l[Le];
                        for (var Fe = 0; Fe < this.m; Fe++)
                          Be = Ve * this.U[Fe][Le] + ze * this.U[Fe][ae - 1], this.U[Fe][ae - 1] = -ze * this.U[Fe][Le] + Ve * this.U[Fe][ae - 1], this.U[Fe][Le] = Be;
                      }
                    }
                    break;
                  case 3:
                    {
                      var Re = Math.max(Math.max(Math.max(Math.max(Math.abs(this.s[E - 1]), Math.abs(this.s[E - 2])), Math.abs(l[E - 2])), Math.abs(this.s[ae])), Math.abs(l[ae])), Se = this.s[E - 1] / Re, ne = this.s[E - 2] / Re, ie = l[E - 2] / Re, $ = this.s[ae] / Re, N = l[ae] / Re, q = ((ne + Se) * (ne - Se) + ie * ie) / 2, _ = Se * ie * (Se * ie), Q = 0;
                      /* @__PURE__ */ (function(Oe, Pe) {
                        return Oe || Pe;
                      })(q !== 0, _ !== 0) && (Q = Math.sqrt(q * q + _), q < 0 && (Q = -Q), Q = _ / (q + Q));
                      for (var J = ($ + Se) * ($ - Se) + Q, oe = $ * N, j = ae; j < E - 1; j++) {
                        var fe = i.hypot(J, oe), he = J / fe, ce = oe / fe;
                        j !== ae && (l[j - 1] = fe), J = he * this.s[j] + ce * l[j], l[j] = he * l[j] - ce * this.s[j], oe = ce * this.s[j + 1], this.s[j + 1] = he * this.s[j + 1];
                        for (var Me = 0; Me < this.n; Me++)
                          fe = he * this.V[Me][j] + ce * this.V[Me][j + 1], this.V[Me][j + 1] = -ce * this.V[Me][j] + he * this.V[Me][j + 1], this.V[Me][j] = fe;
                        if (fe = i.hypot(J, oe), he = J / fe, ce = oe / fe, this.s[j] = fe, J = he * l[j] + ce * this.s[j + 1], this.s[j + 1] = -ce * l[j] + he * this.s[j + 1], oe = ce * l[j + 1], l[j + 1] = he * l[j + 1], j < this.m - 1)
                          for (var ge = 0; ge < this.m; ge++)
                            fe = he * this.U[ge][j] + ce * this.U[ge][j + 1], this.U[ge][j + 1] = -ce * this.U[ge][j] + he * this.U[ge][j + 1], this.U[ge][j] = fe;
                      }
                      l[E - 2] = J;
                    }
                    break;
                  case 4:
                    {
                      if (this.s[ae] <= 0) {
                        this.s[ae] = this.s[ae] < 0 ? -this.s[ae] : 0;
                        for (var se = 0; se <= H; se++)
                          this.V[se][ae] = -this.V[se][ae];
                      }
                      for (; ae < H && !(this.s[ae] >= this.s[ae + 1]); ) {
                        var Ee = this.s[ae];
                        if (this.s[ae] = this.s[ae + 1], this.s[ae + 1] = Ee, ae < this.n - 1)
                          for (var de = 0; de < this.n; de++)
                            Ee = this.V[de][ae + 1], this.V[de][ae + 1] = this.V[de][ae], this.V[de][ae] = Ee;
                        if (ae < this.m - 1)
                          for (var xe = 0; xe < this.m; xe++)
                            Ee = this.U[xe][ae + 1], this.U[xe][ae + 1] = this.U[xe][ae], this.U[xe][ae] = Ee;
                        ae++;
                      }
                      E--;
                    }
                    break;
                }
              }
              var Ue = { U: this.U, V: this.V, S: this.s };
              return Ue;
            }, i.hypot = function(o, s) {
              var l = void 0;
              return Math.abs(o) > Math.abs(s) ? (l = s / o, l = Math.abs(o) * Math.sqrt(1 + l * l)) : s != 0 ? (l = o / s, l = Math.abs(s) * Math.sqrt(1 + l * l)) : l = 0, l;
            }, r.exports = i;
          }),
          /* 27 */
          /***/
          (function(r, a, n) {
            var i = /* @__PURE__ */ (function() {
              function l(u, f) {
                for (var v = 0; v < f.length; v++) {
                  var d = f[v];
                  d.enumerable = d.enumerable || !1, d.configurable = !0, "value" in d && (d.writable = !0), Object.defineProperty(u, d.key, d);
                }
              }
              return function(u, f, v) {
                return f && l(u.prototype, f), v && l(u, v), u;
              };
            })();
            function o(l, u) {
              if (!(l instanceof u))
                throw new TypeError("Cannot call a class as a function");
            }
            var s = (function() {
              function l(u, f) {
                var v = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : 1, d = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : -1, h = arguments.length > 4 && arguments[4] !== void 0 ? arguments[4] : -1;
                o(this, l), this.sequence1 = u, this.sequence2 = f, this.match_score = v, this.mismatch_penalty = d, this.gap_penalty = h, this.iMax = u.length + 1, this.jMax = f.length + 1, this.grid = new Array(this.iMax);
                for (var c = 0; c < this.iMax; c++) {
                  this.grid[c] = new Array(this.jMax);
                  for (var p = 0; p < this.jMax; p++)
                    this.grid[c][p] = 0;
                }
                this.tracebackGrid = new Array(this.iMax);
                for (var y = 0; y < this.iMax; y++) {
                  this.tracebackGrid[y] = new Array(this.jMax);
                  for (var g = 0; g < this.jMax; g++)
                    this.tracebackGrid[y][g] = [null, null, null];
                }
                this.alignments = [], this.score = -1, this.computeGrids();
              }
              return i(l, [{
                key: "getScore",
                value: function() {
                  return this.score;
                }
              }, {
                key: "getAlignments",
                value: function() {
                  return this.alignments;
                }
                // Main dynamic programming procedure
              }, {
                key: "computeGrids",
                value: function() {
                  for (var f = 1; f < this.jMax; f++)
                    this.grid[0][f] = this.grid[0][f - 1] + this.gap_penalty, this.tracebackGrid[0][f] = [!1, !1, !0];
                  for (var v = 1; v < this.iMax; v++)
                    this.grid[v][0] = this.grid[v - 1][0] + this.gap_penalty, this.tracebackGrid[v][0] = [!1, !0, !1];
                  for (var d = 1; d < this.iMax; d++)
                    for (var h = 1; h < this.jMax; h++) {
                      var c = void 0;
                      this.sequence1[d - 1] === this.sequence2[h - 1] ? c = this.grid[d - 1][h - 1] + this.match_score : c = this.grid[d - 1][h - 1] + this.mismatch_penalty;
                      var p = this.grid[d - 1][h] + this.gap_penalty, y = this.grid[d][h - 1] + this.gap_penalty, g = [c, p, y], b = this.arrayAllMaxIndexes(g);
                      this.grid[d][h] = g[b[0]], this.tracebackGrid[d][h] = [b.includes(0), b.includes(1), b.includes(2)];
                    }
                  this.score = this.grid[this.iMax - 1][this.jMax - 1];
                }
                // Gets all possible valid sequence combinations
              }, {
                key: "alignmentTraceback",
                value: function() {
                  var f = [];
                  for (f.push({
                    pos: [this.sequence1.length, this.sequence2.length],
                    seq1: "",
                    seq2: ""
                  }); f[0]; ) {
                    var v = f[0], d = this.tracebackGrid[v.pos[0]][v.pos[1]];
                    d[0] && f.push({
                      pos: [v.pos[0] - 1, v.pos[1] - 1],
                      seq1: this.sequence1[v.pos[0] - 1] + v.seq1,
                      seq2: this.sequence2[v.pos[1] - 1] + v.seq2
                    }), d[1] && f.push({
                      pos: [v.pos[0] - 1, v.pos[1]],
                      seq1: this.sequence1[v.pos[0] - 1] + v.seq1,
                      seq2: "-" + v.seq2
                    }), d[2] && f.push({
                      pos: [v.pos[0], v.pos[1] - 1],
                      seq1: "-" + v.seq1,
                      seq2: this.sequence2[v.pos[1] - 1] + v.seq2
                    }), v.pos[0] === 0 && v.pos[1] === 0 && this.alignments.push({
                      sequence1: v.seq1,
                      sequence2: v.seq2
                    }), f.shift();
                  }
                  return this.alignments;
                }
                // Helper Functions
              }, {
                key: "getAllIndexes",
                value: function(f, v) {
                  for (var d = [], h = -1; (h = f.indexOf(v, h + 1)) !== -1; )
                    d.push(h);
                  return d;
                }
              }, {
                key: "arrayAllMaxIndexes",
                value: function(f) {
                  return this.getAllIndexes(f, Math.max.apply(null, f));
                }
              }]), l;
            })();
            r.exports = s;
          }),
          /* 28 */
          /***/
          (function(r, a, n) {
            var i = function() {
            };
            i.FDLayout = n(18), i.FDLayoutConstants = n(4), i.FDLayoutEdge = n(19), i.FDLayoutNode = n(20), i.DimensionD = n(21), i.HashMap = n(22), i.HashSet = n(23), i.IGeometry = n(8), i.IMath = n(9), i.Integer = n(10), i.Point = n(12), i.PointD = n(5), i.RandomSeed = n(16), i.RectangleD = n(13), i.Transform = n(17), i.UniqueIDGeneretor = n(14), i.Quicksort = n(25), i.LinkedList = n(11), i.LGraphObject = n(2), i.LGraph = n(6), i.LEdge = n(1), i.LGraphManager = n(7), i.LNode = n(3), i.Layout = n(15), i.LayoutConstants = n(0), i.NeedlemanWunsch = n(27), i.Matrix = n(24), i.SVD = n(26), r.exports = i;
          }),
          /* 29 */
          /***/
          (function(r, a, n) {
            function i() {
              this.listeners = [];
            }
            var o = i.prototype;
            o.addListener = function(s, l) {
              this.listeners.push({
                event: s,
                callback: l
              });
            }, o.removeListener = function(s, l) {
              for (var u = this.listeners.length; u >= 0; u--) {
                var f = this.listeners[u];
                f.event === s && f.callback === l && this.listeners.splice(u, 1);
              }
            }, o.emit = function(s, l) {
              for (var u = 0; u < this.listeners.length; u++) {
                var f = this.listeners[u];
                s === f.event && f.callback(l);
              }
            }, r.exports = i;
          })
          /******/
        ])
      );
    });
  })(kn)), kn.exports;
}
var u0 = Fn.exports, xf;
function f0() {
  return xf || (xf = 1, (function(t, e) {
    (function(a, n) {
      t.exports = n(l0());
    })(u0, function(r) {
      return (
        /******/
        (() => {
          var a = {
            /***/
            45: (
              /***/
              ((s, l, u) => {
                var f = {};
                f.layoutBase = u(551), f.CoSEConstants = u(806), f.CoSEEdge = u(767), f.CoSEGraph = u(880), f.CoSEGraphManager = u(578), f.CoSELayout = u(765), f.CoSENode = u(991), f.ConstraintHandler = u(902), s.exports = f;
              })
            ),
            /***/
            806: (
              /***/
              ((s, l, u) => {
                var f = u(551).FDLayoutConstants;
                function v() {
                }
                for (var d in f)
                  v[d] = f[d];
                v.DEFAULT_USE_MULTI_LEVEL_SCALING = !1, v.DEFAULT_RADIAL_SEPARATION = f.DEFAULT_EDGE_LENGTH, v.DEFAULT_COMPONENT_SEPERATION = 60, v.TILE = !0, v.TILING_PADDING_VERTICAL = 10, v.TILING_PADDING_HORIZONTAL = 10, v.TRANSFORM_ON_CONSTRAINT_HANDLING = !0, v.ENFORCE_CONSTRAINTS = !0, v.APPLY_LAYOUT = !0, v.RELAX_MOVEMENT_ON_CONSTRAINTS = !0, v.TREE_REDUCTION_ON_INCREMENTAL = !0, v.PURE_INCREMENTAL = v.DEFAULT_INCREMENTAL, s.exports = v;
              })
            ),
            /***/
            767: (
              /***/
              ((s, l, u) => {
                var f = u(551).FDLayoutEdge;
                function v(h, c, p) {
                  f.call(this, h, c, p);
                }
                v.prototype = Object.create(f.prototype);
                for (var d in f)
                  v[d] = f[d];
                s.exports = v;
              })
            ),
            /***/
            880: (
              /***/
              ((s, l, u) => {
                var f = u(551).LGraph;
                function v(h, c, p) {
                  f.call(this, h, c, p);
                }
                v.prototype = Object.create(f.prototype);
                for (var d in f)
                  v[d] = f[d];
                s.exports = v;
              })
            ),
            /***/
            578: (
              /***/
              ((s, l, u) => {
                var f = u(551).LGraphManager;
                function v(h) {
                  f.call(this, h);
                }
                v.prototype = Object.create(f.prototype);
                for (var d in f)
                  v[d] = f[d];
                s.exports = v;
              })
            ),
            /***/
            765: (
              /***/
              ((s, l, u) => {
                var f = u(551).FDLayout, v = u(578), d = u(880), h = u(991), c = u(767), p = u(806), y = u(902), g = u(551).FDLayoutConstants, b = u(551).LayoutConstants, m = u(551).Point, w = u(551).PointD, x = u(551).DimensionD, S = u(551).Layout, T = u(551).Integer, M = u(551).IGeometry, O = u(551).LGraph, P = u(551).Transform, B = u(551).LinkedList;
                function R() {
                  f.call(this), this.toBeTiled = {}, this.constraints = {};
                }
                R.prototype = Object.create(f.prototype);
                for (var I in f)
                  R[I] = f[I];
                R.prototype.newGraphManager = function() {
                  var E = new v(this);
                  return this.graphManager = E, E;
                }, R.prototype.newGraph = function(E) {
                  return new d(null, this.graphManager, E);
                }, R.prototype.newNode = function(E) {
                  return new h(this.graphManager, E);
                }, R.prototype.newEdge = function(E) {
                  return new c(null, null, E);
                }, R.prototype.initParameters = function() {
                  f.prototype.initParameters.call(this, arguments), this.isSubLayout || (p.DEFAULT_EDGE_LENGTH < 10 ? this.idealEdgeLength = 10 : this.idealEdgeLength = p.DEFAULT_EDGE_LENGTH, this.useSmartIdealEdgeLengthCalculation = p.DEFAULT_USE_SMART_IDEAL_EDGE_LENGTH_CALCULATION, this.gravityConstant = g.DEFAULT_GRAVITY_STRENGTH, this.compoundGravityConstant = g.DEFAULT_COMPOUND_GRAVITY_STRENGTH, this.gravityRangeFactor = g.DEFAULT_GRAVITY_RANGE_FACTOR, this.compoundGravityRangeFactor = g.DEFAULT_COMPOUND_GRAVITY_RANGE_FACTOR, this.prunedNodesAll = [], this.growTreeIterations = 0, this.afterGrowthIterations = 0, this.isTreeGrowing = !1, this.isGrowthFinished = !1);
                }, R.prototype.initSpringEmbedder = function() {
                  f.prototype.initSpringEmbedder.call(this), this.coolingCycle = 0, this.maxCoolingCycle = this.maxIterations / g.CONVERGENCE_CHECK_PERIOD, this.finalTemperature = 0.04, this.coolingAdjuster = 1;
                }, R.prototype.layout = function() {
                  var E = b.DEFAULT_CREATE_BENDS_AS_NEEDED;
                  return E && (this.createBendpoints(), this.graphManager.resetAllEdges()), this.level = 0, this.classicLayout();
                }, R.prototype.classicLayout = function() {
                  if (this.nodesWithGravity = this.calculateNodesToApplyGravitationTo(), this.graphManager.setAllNodesToApplyGravitation(this.nodesWithGravity), this.calcNoOfChildrenForAllNodes(), this.graphManager.calcLowestCommonAncestors(), this.graphManager.calcInclusionTreeDepths(), this.graphManager.getRoot().calcEstimatedSize(), this.calcIdealEdgeLengths(), this.incremental) {
                    if (p.TREE_REDUCTION_ON_INCREMENTAL) {
                      this.reduceTrees(), this.graphManager.resetAllNodesToApplyGravitation();
                      var C = new Set(this.getAllNodes()), A = this.nodesWithGravity.filter(function(z) {
                        return C.has(z);
                      });
                      this.graphManager.setAllNodesToApplyGravitation(A);
                    }
                  } else {
                    var E = this.getFlatForest();
                    if (E.length > 0)
                      this.positionNodesRadially(E);
                    else {
                      this.reduceTrees(), this.graphManager.resetAllNodesToApplyGravitation();
                      var C = new Set(this.getAllNodes()), A = this.nodesWithGravity.filter(function(D) {
                        return C.has(D);
                      });
                      this.graphManager.setAllNodesToApplyGravitation(A), this.positionNodesRandomly();
                    }
                  }
                  return Object.keys(this.constraints).length > 0 && (y.handleConstraints(this), this.initConstraintVariables()), this.initSpringEmbedder(), p.APPLY_LAYOUT && this.runSpringEmbedder(), !0;
                }, R.prototype.tick = function() {
                  if (this.totalIterations++, this.totalIterations === this.maxIterations && !this.isTreeGrowing && !this.isGrowthFinished)
                    if (this.prunedNodesAll.length > 0)
                      this.isTreeGrowing = !0;
                    else
                      return !0;
                  if (this.totalIterations % g.CONVERGENCE_CHECK_PERIOD == 0 && !this.isTreeGrowing && !this.isGrowthFinished) {
                    if (this.isConverged())
                      if (this.prunedNodesAll.length > 0)
                        this.isTreeGrowing = !0;
                      else
                        return !0;
                    this.coolingCycle++, this.layoutQuality == 0 ? this.coolingAdjuster = this.coolingCycle : this.layoutQuality == 1 && (this.coolingAdjuster = this.coolingCycle / 3), this.coolingFactor = Math.max(this.initialCoolingFactor - Math.pow(this.coolingCycle, Math.log(100 * (this.initialCoolingFactor - this.finalTemperature)) / Math.log(this.maxCoolingCycle)) / 100 * this.coolingAdjuster, this.finalTemperature), this.animationPeriod = Math.ceil(this.initialAnimationPeriod * Math.sqrt(this.coolingFactor));
                  }
                  if (this.isTreeGrowing) {
                    if (this.growTreeIterations % 10 == 0)
                      if (this.prunedNodesAll.length > 0) {
                        this.graphManager.updateBounds(), this.updateGrid(), this.growTree(this.prunedNodesAll), this.graphManager.resetAllNodesToApplyGravitation();
                        var E = new Set(this.getAllNodes()), C = this.nodesWithGravity.filter(function(L) {
                          return E.has(L);
                        });
                        this.graphManager.setAllNodesToApplyGravitation(C), this.graphManager.updateBounds(), this.updateGrid(), p.PURE_INCREMENTAL ? this.coolingFactor = g.DEFAULT_COOLING_FACTOR_INCREMENTAL / 2 : this.coolingFactor = g.DEFAULT_COOLING_FACTOR_INCREMENTAL;
                      } else
                        this.isTreeGrowing = !1, this.isGrowthFinished = !0;
                    this.growTreeIterations++;
                  }
                  if (this.isGrowthFinished) {
                    if (this.isConverged())
                      return !0;
                    this.afterGrowthIterations % 10 == 0 && (this.graphManager.updateBounds(), this.updateGrid()), p.PURE_INCREMENTAL ? this.coolingFactor = g.DEFAULT_COOLING_FACTOR_INCREMENTAL / 2 * ((100 - this.afterGrowthIterations) / 100) : this.coolingFactor = g.DEFAULT_COOLING_FACTOR_INCREMENTAL * ((100 - this.afterGrowthIterations) / 100), this.afterGrowthIterations++;
                  }
                  var A = !this.isTreeGrowing && !this.isGrowthFinished, D = this.growTreeIterations % 10 == 1 && this.isTreeGrowing || this.afterGrowthIterations % 10 == 1 && this.isGrowthFinished;
                  return this.totalDisplacement = 0, this.graphManager.updateBounds(), this.calcSpringForces(), this.calcRepulsionForces(A, D), this.calcGravitationalForces(), this.moveNodes(), this.animate(), !1;
                }, R.prototype.getPositionsData = function() {
                  for (var E = this.graphManager.getAllNodes(), C = {}, A = 0; A < E.length; A++) {
                    var D = E[A].rect, L = E[A].id;
                    C[L] = {
                      id: L,
                      x: D.getCenterX(),
                      y: D.getCenterY(),
                      w: D.width,
                      h: D.height
                    };
                  }
                  return C;
                }, R.prototype.runSpringEmbedder = function() {
                  this.initialAnimationPeriod = 25, this.animationPeriod = this.initialAnimationPeriod;
                  var E = !1;
                  if (g.ANIMATE === "during")
                    this.emit("layoutstarted");
                  else {
                    for (; !E; )
                      E = this.tick();
                    this.graphManager.updateBounds();
                  }
                }, R.prototype.moveNodes = function() {
                  for (var E = this.getAllNodes(), C, A = 0; A < E.length; A++)
                    C = E[A], C.calculateDisplacement();
                  Object.keys(this.constraints).length > 0 && this.updateDisplacements();
                  for (var A = 0; A < E.length; A++)
                    C = E[A], C.move();
                }, R.prototype.initConstraintVariables = function() {
                  var E = this;
                  this.idToNodeMap = /* @__PURE__ */ new Map(), this.fixedNodeSet = /* @__PURE__ */ new Set();
                  for (var C = this.graphManager.getAllNodes(), A = 0; A < C.length; A++) {
                    var D = C[A];
                    this.idToNodeMap.set(D.id, D);
                  }
                  var L = function V(G) {
                    for (var H = G.getChild().getNodes(), K, te = 0, ae = 0; ae < H.length; ae++)
                      K = H[ae], K.getChild() == null ? E.fixedNodeSet.has(K.id) && (te += 100) : te += V(K);
                    return te;
                  };
                  if (this.constraints.fixedNodeConstraint) {
                    this.constraints.fixedNodeConstraint.forEach(function(H) {
                      E.fixedNodeSet.add(H.nodeId);
                    });
                    for (var C = this.graphManager.getAllNodes(), D, A = 0; A < C.length; A++)
                      if (D = C[A], D.getChild() != null) {
                        var z = L(D);
                        z > 0 && (D.fixedNodeWeight = z);
                      }
                  }
                  if (this.constraints.relativePlacementConstraint) {
                    var F = /* @__PURE__ */ new Map(), k = /* @__PURE__ */ new Map();
                    if (this.dummyToNodeForVerticalAlignment = /* @__PURE__ */ new Map(), this.dummyToNodeForHorizontalAlignment = /* @__PURE__ */ new Map(), this.fixedNodesOnHorizontal = /* @__PURE__ */ new Set(), this.fixedNodesOnVertical = /* @__PURE__ */ new Set(), this.fixedNodeSet.forEach(function(V) {
                      E.fixedNodesOnHorizontal.add(V), E.fixedNodesOnVertical.add(V);
                    }), this.constraints.alignmentConstraint) {
                      if (this.constraints.alignmentConstraint.vertical)
                        for (var U = this.constraints.alignmentConstraint.vertical, A = 0; A < U.length; A++)
                          this.dummyToNodeForVerticalAlignment.set("dummy" + A, []), U[A].forEach(function(G) {
                            F.set(G, "dummy" + A), E.dummyToNodeForVerticalAlignment.get("dummy" + A).push(G), E.fixedNodeSet.has(G) && E.fixedNodesOnHorizontal.add("dummy" + A);
                          });
                      if (this.constraints.alignmentConstraint.horizontal)
                        for (var Y = this.constraints.alignmentConstraint.horizontal, A = 0; A < Y.length; A++)
                          this.dummyToNodeForHorizontalAlignment.set("dummy" + A, []), Y[A].forEach(function(G) {
                            k.set(G, "dummy" + A), E.dummyToNodeForHorizontalAlignment.get("dummy" + A).push(G), E.fixedNodeSet.has(G) && E.fixedNodesOnVertical.add("dummy" + A);
                          });
                    }
                    if (p.RELAX_MOVEMENT_ON_CONSTRAINTS)
                      this.shuffle = function(V) {
                        var G, H, K;
                        for (K = V.length - 1; K >= 2 * V.length / 3; K--)
                          G = Math.floor(Math.random() * (K + 1)), H = V[K], V[K] = V[G], V[G] = H;
                        return V;
                      }, this.nodesInRelativeHorizontal = [], this.nodesInRelativeVertical = [], this.nodeToRelativeConstraintMapHorizontal = /* @__PURE__ */ new Map(), this.nodeToRelativeConstraintMapVertical = /* @__PURE__ */ new Map(), this.nodeToTempPositionMapHorizontal = /* @__PURE__ */ new Map(), this.nodeToTempPositionMapVertical = /* @__PURE__ */ new Map(), this.constraints.relativePlacementConstraint.forEach(function(V) {
                        if (V.left) {
                          var G = F.has(V.left) ? F.get(V.left) : V.left, H = F.has(V.right) ? F.get(V.right) : V.right;
                          E.nodesInRelativeHorizontal.includes(G) || (E.nodesInRelativeHorizontal.push(G), E.nodeToRelativeConstraintMapHorizontal.set(G, []), E.dummyToNodeForVerticalAlignment.has(G) ? E.nodeToTempPositionMapHorizontal.set(G, E.idToNodeMap.get(E.dummyToNodeForVerticalAlignment.get(G)[0]).getCenterX()) : E.nodeToTempPositionMapHorizontal.set(G, E.idToNodeMap.get(G).getCenterX())), E.nodesInRelativeHorizontal.includes(H) || (E.nodesInRelativeHorizontal.push(H), E.nodeToRelativeConstraintMapHorizontal.set(H, []), E.dummyToNodeForVerticalAlignment.has(H) ? E.nodeToTempPositionMapHorizontal.set(H, E.idToNodeMap.get(E.dummyToNodeForVerticalAlignment.get(H)[0]).getCenterX()) : E.nodeToTempPositionMapHorizontal.set(H, E.idToNodeMap.get(H).getCenterX())), E.nodeToRelativeConstraintMapHorizontal.get(G).push({ right: H, gap: V.gap }), E.nodeToRelativeConstraintMapHorizontal.get(H).push({ left: G, gap: V.gap });
                        } else {
                          var K = k.has(V.top) ? k.get(V.top) : V.top, te = k.has(V.bottom) ? k.get(V.bottom) : V.bottom;
                          E.nodesInRelativeVertical.includes(K) || (E.nodesInRelativeVertical.push(K), E.nodeToRelativeConstraintMapVertical.set(K, []), E.dummyToNodeForHorizontalAlignment.has(K) ? E.nodeToTempPositionMapVertical.set(K, E.idToNodeMap.get(E.dummyToNodeForHorizontalAlignment.get(K)[0]).getCenterY()) : E.nodeToTempPositionMapVertical.set(K, E.idToNodeMap.get(K).getCenterY())), E.nodesInRelativeVertical.includes(te) || (E.nodesInRelativeVertical.push(te), E.nodeToRelativeConstraintMapVertical.set(te, []), E.dummyToNodeForHorizontalAlignment.has(te) ? E.nodeToTempPositionMapVertical.set(te, E.idToNodeMap.get(E.dummyToNodeForHorizontalAlignment.get(te)[0]).getCenterY()) : E.nodeToTempPositionMapVertical.set(te, E.idToNodeMap.get(te).getCenterY())), E.nodeToRelativeConstraintMapVertical.get(K).push({ bottom: te, gap: V.gap }), E.nodeToRelativeConstraintMapVertical.get(te).push({ top: K, gap: V.gap });
                        }
                      });
                    else {
                      var Z = /* @__PURE__ */ new Map(), W = /* @__PURE__ */ new Map();
                      this.constraints.relativePlacementConstraint.forEach(function(V) {
                        if (V.left) {
                          var G = F.has(V.left) ? F.get(V.left) : V.left, H = F.has(V.right) ? F.get(V.right) : V.right;
                          Z.has(G) ? Z.get(G).push(H) : Z.set(G, [H]), Z.has(H) ? Z.get(H).push(G) : Z.set(H, [G]);
                        } else {
                          var K = k.has(V.top) ? k.get(V.top) : V.top, te = k.has(V.bottom) ? k.get(V.bottom) : V.bottom;
                          W.has(K) ? W.get(K).push(te) : W.set(K, [te]), W.has(te) ? W.get(te).push(K) : W.set(te, [K]);
                        }
                      });
                      var X = function(G, H) {
                        var K = [], te = [], ae = new B(), me = /* @__PURE__ */ new Set(), Ae = 0;
                        return G.forEach(function(pe, le) {
                          if (!me.has(le)) {
                            K[Ae] = [], te[Ae] = !1;
                            var ve = le;
                            for (ae.push(ve), me.add(ve), K[Ae].push(ve); ae.length != 0; ) {
                              ve = ae.shift(), H.has(ve) && (te[Ae] = !0);
                              var ue = G.get(ve);
                              ue.forEach(function(ye) {
                                me.has(ye) || (ae.push(ye), me.add(ye), K[Ae].push(ye));
                              });
                            }
                            Ae++;
                          }
                        }), { components: K, isFixed: te };
                      }, ee = X(Z, E.fixedNodesOnHorizontal);
                      this.componentsOnHorizontal = ee.components, this.fixedComponentsOnHorizontal = ee.isFixed;
                      var re = X(W, E.fixedNodesOnVertical);
                      this.componentsOnVertical = re.components, this.fixedComponentsOnVertical = re.isFixed;
                    }
                  }
                }, R.prototype.updateDisplacements = function() {
                  var E = this;
                  if (this.constraints.fixedNodeConstraint && this.constraints.fixedNodeConstraint.forEach(function(re) {
                    var V = E.idToNodeMap.get(re.nodeId);
                    V.displacementX = 0, V.displacementY = 0;
                  }), this.constraints.alignmentConstraint) {
                    if (this.constraints.alignmentConstraint.vertical)
                      for (var C = this.constraints.alignmentConstraint.vertical, A = 0; A < C.length; A++) {
                        for (var D = 0, L = 0; L < C[A].length; L++) {
                          if (this.fixedNodeSet.has(C[A][L])) {
                            D = 0;
                            break;
                          }
                          D += this.idToNodeMap.get(C[A][L]).displacementX;
                        }
                        for (var z = D / C[A].length, L = 0; L < C[A].length; L++)
                          this.idToNodeMap.get(C[A][L]).displacementX = z;
                      }
                    if (this.constraints.alignmentConstraint.horizontal)
                      for (var F = this.constraints.alignmentConstraint.horizontal, A = 0; A < F.length; A++) {
                        for (var k = 0, L = 0; L < F[A].length; L++) {
                          if (this.fixedNodeSet.has(F[A][L])) {
                            k = 0;
                            break;
                          }
                          k += this.idToNodeMap.get(F[A][L]).displacementY;
                        }
                        for (var U = k / F[A].length, L = 0; L < F[A].length; L++)
                          this.idToNodeMap.get(F[A][L]).displacementY = U;
                      }
                  }
                  if (this.constraints.relativePlacementConstraint)
                    if (p.RELAX_MOVEMENT_ON_CONSTRAINTS)
                      this.totalIterations % 10 == 0 && (this.shuffle(this.nodesInRelativeHorizontal), this.shuffle(this.nodesInRelativeVertical)), this.nodesInRelativeHorizontal.forEach(function(re) {
                        if (!E.fixedNodesOnHorizontal.has(re)) {
                          var V = 0;
                          E.dummyToNodeForVerticalAlignment.has(re) ? V = E.idToNodeMap.get(E.dummyToNodeForVerticalAlignment.get(re)[0]).displacementX : V = E.idToNodeMap.get(re).displacementX, E.nodeToRelativeConstraintMapHorizontal.get(re).forEach(function(G) {
                            if (G.right) {
                              var H = E.nodeToTempPositionMapHorizontal.get(G.right) - E.nodeToTempPositionMapHorizontal.get(re) - V;
                              H < G.gap && (V -= G.gap - H);
                            } else {
                              var H = E.nodeToTempPositionMapHorizontal.get(re) - E.nodeToTempPositionMapHorizontal.get(G.left) + V;
                              H < G.gap && (V += G.gap - H);
                            }
                          }), E.nodeToTempPositionMapHorizontal.set(re, E.nodeToTempPositionMapHorizontal.get(re) + V), E.dummyToNodeForVerticalAlignment.has(re) ? E.dummyToNodeForVerticalAlignment.get(re).forEach(function(G) {
                            E.idToNodeMap.get(G).displacementX = V;
                          }) : E.idToNodeMap.get(re).displacementX = V;
                        }
                      }), this.nodesInRelativeVertical.forEach(function(re) {
                        if (!E.fixedNodesOnHorizontal.has(re)) {
                          var V = 0;
                          E.dummyToNodeForHorizontalAlignment.has(re) ? V = E.idToNodeMap.get(E.dummyToNodeForHorizontalAlignment.get(re)[0]).displacementY : V = E.idToNodeMap.get(re).displacementY, E.nodeToRelativeConstraintMapVertical.get(re).forEach(function(G) {
                            if (G.bottom) {
                              var H = E.nodeToTempPositionMapVertical.get(G.bottom) - E.nodeToTempPositionMapVertical.get(re) - V;
                              H < G.gap && (V -= G.gap - H);
                            } else {
                              var H = E.nodeToTempPositionMapVertical.get(re) - E.nodeToTempPositionMapVertical.get(G.top) + V;
                              H < G.gap && (V += G.gap - H);
                            }
                          }), E.nodeToTempPositionMapVertical.set(re, E.nodeToTempPositionMapVertical.get(re) + V), E.dummyToNodeForHorizontalAlignment.has(re) ? E.dummyToNodeForHorizontalAlignment.get(re).forEach(function(G) {
                            E.idToNodeMap.get(G).displacementY = V;
                          }) : E.idToNodeMap.get(re).displacementY = V;
                        }
                      });
                    else {
                      for (var A = 0; A < this.componentsOnHorizontal.length; A++) {
                        var Y = this.componentsOnHorizontal[A];
                        if (this.fixedComponentsOnHorizontal[A])
                          for (var L = 0; L < Y.length; L++)
                            this.dummyToNodeForVerticalAlignment.has(Y[L]) ? this.dummyToNodeForVerticalAlignment.get(Y[L]).forEach(function(G) {
                              E.idToNodeMap.get(G).displacementX = 0;
                            }) : this.idToNodeMap.get(Y[L]).displacementX = 0;
                        else {
                          for (var Z = 0, W = 0, L = 0; L < Y.length; L++)
                            if (this.dummyToNodeForVerticalAlignment.has(Y[L])) {
                              var X = this.dummyToNodeForVerticalAlignment.get(Y[L]);
                              Z += X.length * this.idToNodeMap.get(X[0]).displacementX, W += X.length;
                            } else
                              Z += this.idToNodeMap.get(Y[L]).displacementX, W++;
                          for (var ee = Z / W, L = 0; L < Y.length; L++)
                            this.dummyToNodeForVerticalAlignment.has(Y[L]) ? this.dummyToNodeForVerticalAlignment.get(Y[L]).forEach(function(G) {
                              E.idToNodeMap.get(G).displacementX = ee;
                            }) : this.idToNodeMap.get(Y[L]).displacementX = ee;
                        }
                      }
                      for (var A = 0; A < this.componentsOnVertical.length; A++) {
                        var Y = this.componentsOnVertical[A];
                        if (this.fixedComponentsOnVertical[A])
                          for (var L = 0; L < Y.length; L++)
                            this.dummyToNodeForHorizontalAlignment.has(Y[L]) ? this.dummyToNodeForHorizontalAlignment.get(Y[L]).forEach(function(H) {
                              E.idToNodeMap.get(H).displacementY = 0;
                            }) : this.idToNodeMap.get(Y[L]).displacementY = 0;
                        else {
                          for (var Z = 0, W = 0, L = 0; L < Y.length; L++)
                            if (this.dummyToNodeForHorizontalAlignment.has(Y[L])) {
                              var X = this.dummyToNodeForHorizontalAlignment.get(Y[L]);
                              Z += X.length * this.idToNodeMap.get(X[0]).displacementY, W += X.length;
                            } else
                              Z += this.idToNodeMap.get(Y[L]).displacementY, W++;
                          for (var ee = Z / W, L = 0; L < Y.length; L++)
                            this.dummyToNodeForHorizontalAlignment.has(Y[L]) ? this.dummyToNodeForHorizontalAlignment.get(Y[L]).forEach(function(ae) {
                              E.idToNodeMap.get(ae).displacementY = ee;
                            }) : this.idToNodeMap.get(Y[L]).displacementY = ee;
                        }
                      }
                    }
                }, R.prototype.calculateNodesToApplyGravitationTo = function() {
                  var E = [], C, A = this.graphManager.getGraphs(), D = A.length, L;
                  for (L = 0; L < D; L++)
                    C = A[L], C.updateConnected(), C.isConnected || (E = E.concat(C.getNodes()));
                  return E;
                }, R.prototype.createBendpoints = function() {
                  var E = [];
                  E = E.concat(this.graphManager.getAllEdges());
                  var C = /* @__PURE__ */ new Set(), A;
                  for (A = 0; A < E.length; A++) {
                    var D = E[A];
                    if (!C.has(D)) {
                      var L = D.getSource(), z = D.getTarget();
                      if (L == z)
                        D.getBendpoints().push(new w()), D.getBendpoints().push(new w()), this.createDummyNodesForBendpoints(D), C.add(D);
                      else {
                        var F = [];
                        if (F = F.concat(L.getEdgeListToNode(z)), F = F.concat(z.getEdgeListToNode(L)), !C.has(F[0])) {
                          if (F.length > 1) {
                            var k;
                            for (k = 0; k < F.length; k++) {
                              var U = F[k];
                              U.getBendpoints().push(new w()), this.createDummyNodesForBendpoints(U);
                            }
                          }
                          F.forEach(function(Y) {
                            C.add(Y);
                          });
                        }
                      }
                    }
                    if (C.size == E.length)
                      break;
                  }
                }, R.prototype.positionNodesRadially = function(E) {
                  for (var C = new m(0, 0), A = Math.ceil(Math.sqrt(E.length)), D = 0, L = 0, z = 0, F = new w(0, 0), k = 0; k < E.length; k++) {
                    k % A == 0 && (z = 0, L = D, k != 0 && (L += p.DEFAULT_COMPONENT_SEPERATION), D = 0);
                    var U = E[k], Y = S.findCenterOfTree(U);
                    C.x = z, C.y = L, F = R.radialLayout(U, Y, C), F.y > D && (D = Math.floor(F.y)), z = Math.floor(F.x + p.DEFAULT_COMPONENT_SEPERATION);
                  }
                  this.transform(new w(b.WORLD_CENTER_X - F.x / 2, b.WORLD_CENTER_Y - F.y / 2));
                }, R.radialLayout = function(E, C, A) {
                  var D = Math.max(this.maxDiagonalInTree(E), p.DEFAULT_RADIAL_SEPARATION);
                  R.branchRadialLayout(C, null, 0, 359, 0, D);
                  var L = O.calculateBounds(E), z = new P();
                  z.setDeviceOrgX(L.getMinX()), z.setDeviceOrgY(L.getMinY()), z.setWorldOrgX(A.x), z.setWorldOrgY(A.y);
                  for (var F = 0; F < E.length; F++) {
                    var k = E[F];
                    k.transform(z);
                  }
                  var U = new w(L.getMaxX(), L.getMaxY());
                  return z.inverseTransformPoint(U);
                }, R.branchRadialLayout = function(E, C, A, D, L, z) {
                  var F = (D - A + 1) / 2;
                  F < 0 && (F += 180);
                  var k = (F + A) % 360, U = k * M.TWO_PI / 360, Y = L * Math.cos(U), Z = L * Math.sin(U);
                  E.setCenter(Y, Z);
                  var W = [];
                  W = W.concat(E.getEdges());
                  var X = W.length;
                  C != null && X--;
                  for (var ee = 0, re = W.length, V, G = E.getEdgesBetween(C); G.length > 1; ) {
                    var H = G[0];
                    G.splice(0, 1);
                    var K = W.indexOf(H);
                    K >= 0 && W.splice(K, 1), re--, X--;
                  }
                  C != null ? V = (W.indexOf(G[0]) + 1) % re : V = 0;
                  for (var te = Math.abs(D - A) / X, ae = V; ee != X; ae = ++ae % re) {
                    var me = W[ae].getOtherEnd(E);
                    if (me != C) {
                      var Ae = (A + ee * te) % 360, pe = (Ae + te) % 360;
                      R.branchRadialLayout(me, E, Ae, pe, L + z, z), ee++;
                    }
                  }
                }, R.maxDiagonalInTree = function(E) {
                  for (var C = T.MIN_VALUE, A = 0; A < E.length; A++) {
                    var D = E[A], L = D.getDiagonal();
                    L > C && (C = L);
                  }
                  return C;
                }, R.prototype.calcRepulsionRange = function() {
                  return 2 * (this.level + 1) * this.idealEdgeLength;
                }, R.prototype.groupZeroDegreeMembers = function() {
                  var E = this, C = {};
                  this.memberGroups = {}, this.idToDummyNode = {};
                  for (var A = [], D = this.graphManager.getAllNodes(), L = 0; L < D.length; L++) {
                    var z = D[L], F = z.getParent();
                    this.getNodeDegreeWithChildren(z) === 0 && (F.id == null || !this.getToBeTiled(F)) && A.push(z);
                  }
                  for (var L = 0; L < A.length; L++) {
                    var z = A[L], k = z.getParent().id;
                    typeof C[k] > "u" && (C[k] = []), C[k] = C[k].concat(z);
                  }
                  Object.keys(C).forEach(function(U) {
                    if (C[U].length > 1) {
                      var Y = "DummyCompound_" + U;
                      E.memberGroups[Y] = C[U];
                      var Z = C[U][0].getParent(), W = new h(E.graphManager);
                      W.id = Y, W.paddingLeft = Z.paddingLeft || 0, W.paddingRight = Z.paddingRight || 0, W.paddingBottom = Z.paddingBottom || 0, W.paddingTop = Z.paddingTop || 0, E.idToDummyNode[Y] = W;
                      var X = E.getGraphManager().add(E.newGraph(), W), ee = Z.getChild();
                      ee.add(W);
                      for (var re = 0; re < C[U].length; re++) {
                        var V = C[U][re];
                        ee.remove(V), X.add(V);
                      }
                    }
                  });
                }, R.prototype.clearCompounds = function() {
                  var E = {}, C = {};
                  this.performDFSOnCompounds();
                  for (var A = 0; A < this.compoundOrder.length; A++)
                    C[this.compoundOrder[A].id] = this.compoundOrder[A], E[this.compoundOrder[A].id] = [].concat(this.compoundOrder[A].getChild().getNodes()), this.graphManager.remove(this.compoundOrder[A].getChild()), this.compoundOrder[A].child = null;
                  this.graphManager.resetAllNodes(), this.tileCompoundMembers(E, C);
                }, R.prototype.clearZeroDegreeMembers = function() {
                  var E = this, C = this.tiledZeroDegreePack = [];
                  Object.keys(this.memberGroups).forEach(function(A) {
                    var D = E.idToDummyNode[A];
                    if (C[A] = E.tileNodes(E.memberGroups[A], D.paddingLeft + D.paddingRight), D.rect.width = C[A].width, D.rect.height = C[A].height, D.setCenter(C[A].centerX, C[A].centerY), D.labelMarginLeft = 0, D.labelMarginTop = 0, p.NODE_DIMENSIONS_INCLUDE_LABELS) {
                      var L = D.rect.width, z = D.rect.height;
                      D.labelWidth && (D.labelPosHorizontal == "left" ? (D.rect.x -= D.labelWidth, D.setWidth(L + D.labelWidth), D.labelMarginLeft = D.labelWidth) : D.labelPosHorizontal == "center" && D.labelWidth > L ? (D.rect.x -= (D.labelWidth - L) / 2, D.setWidth(D.labelWidth), D.labelMarginLeft = (D.labelWidth - L) / 2) : D.labelPosHorizontal == "right" && D.setWidth(L + D.labelWidth)), D.labelHeight && (D.labelPosVertical == "top" ? (D.rect.y -= D.labelHeight, D.setHeight(z + D.labelHeight), D.labelMarginTop = D.labelHeight) : D.labelPosVertical == "center" && D.labelHeight > z ? (D.rect.y -= (D.labelHeight - z) / 2, D.setHeight(D.labelHeight), D.labelMarginTop = (D.labelHeight - z) / 2) : D.labelPosVertical == "bottom" && D.setHeight(z + D.labelHeight));
                    }
                  });
                }, R.prototype.repopulateCompounds = function() {
                  for (var E = this.compoundOrder.length - 1; E >= 0; E--) {
                    var C = this.compoundOrder[E], A = C.id, D = C.paddingLeft, L = C.paddingTop, z = C.labelMarginLeft, F = C.labelMarginTop;
                    this.adjustLocations(this.tiledMemberPack[A], C.rect.x, C.rect.y, D, L, z, F);
                  }
                }, R.prototype.repopulateZeroDegreeMembers = function() {
                  var E = this, C = this.tiledZeroDegreePack;
                  Object.keys(C).forEach(function(A) {
                    var D = E.idToDummyNode[A], L = D.paddingLeft, z = D.paddingTop, F = D.labelMarginLeft, k = D.labelMarginTop;
                    E.adjustLocations(C[A], D.rect.x, D.rect.y, L, z, F, k);
                  });
                }, R.prototype.getToBeTiled = function(E) {
                  var C = E.id;
                  if (this.toBeTiled[C] != null)
                    return this.toBeTiled[C];
                  var A = E.getChild();
                  if (A == null)
                    return this.toBeTiled[C] = !1, !1;
                  for (var D = A.getNodes(), L = 0; L < D.length; L++) {
                    var z = D[L];
                    if (this.getNodeDegree(z) > 0)
                      return this.toBeTiled[C] = !1, !1;
                    if (z.getChild() == null) {
                      this.toBeTiled[z.id] = !1;
                      continue;
                    }
                    if (!this.getToBeTiled(z))
                      return this.toBeTiled[C] = !1, !1;
                  }
                  return this.toBeTiled[C] = !0, !0;
                }, R.prototype.getNodeDegree = function(E) {
                  E.id;
                  for (var C = E.getEdges(), A = 0, D = 0; D < C.length; D++) {
                    var L = C[D];
                    L.getSource().id !== L.getTarget().id && (A = A + 1);
                  }
                  return A;
                }, R.prototype.getNodeDegreeWithChildren = function(E) {
                  var C = this.getNodeDegree(E);
                  if (E.getChild() == null)
                    return C;
                  for (var A = E.getChild().getNodes(), D = 0; D < A.length; D++) {
                    var L = A[D];
                    C += this.getNodeDegreeWithChildren(L);
                  }
                  return C;
                }, R.prototype.performDFSOnCompounds = function() {
                  this.compoundOrder = [], this.fillCompexOrderByDFS(this.graphManager.getRoot().getNodes());
                }, R.prototype.fillCompexOrderByDFS = function(E) {
                  for (var C = 0; C < E.length; C++) {
                    var A = E[C];
                    A.getChild() != null && this.fillCompexOrderByDFS(A.getChild().getNodes()), this.getToBeTiled(A) && this.compoundOrder.push(A);
                  }
                }, R.prototype.adjustLocations = function(E, C, A, D, L, z, F) {
                  C += D + z, A += L + F;
                  for (var k = C, U = 0; U < E.rows.length; U++) {
                    var Y = E.rows[U];
                    C = k;
                    for (var Z = 0, W = 0; W < Y.length; W++) {
                      var X = Y[W];
                      X.rect.x = C, X.rect.y = A, C += X.rect.width + E.horizontalPadding, X.rect.height > Z && (Z = X.rect.height);
                    }
                    A += Z + E.verticalPadding;
                  }
                }, R.prototype.tileCompoundMembers = function(E, C) {
                  var A = this;
                  this.tiledMemberPack = [], Object.keys(E).forEach(function(D) {
                    var L = C[D];
                    if (A.tiledMemberPack[D] = A.tileNodes(E[D], L.paddingLeft + L.paddingRight), L.rect.width = A.tiledMemberPack[D].width, L.rect.height = A.tiledMemberPack[D].height, L.setCenter(A.tiledMemberPack[D].centerX, A.tiledMemberPack[D].centerY), L.labelMarginLeft = 0, L.labelMarginTop = 0, p.NODE_DIMENSIONS_INCLUDE_LABELS) {
                      var z = L.rect.width, F = L.rect.height;
                      L.labelWidth && (L.labelPosHorizontal == "left" ? (L.rect.x -= L.labelWidth, L.setWidth(z + L.labelWidth), L.labelMarginLeft = L.labelWidth) : L.labelPosHorizontal == "center" && L.labelWidth > z ? (L.rect.x -= (L.labelWidth - z) / 2, L.setWidth(L.labelWidth), L.labelMarginLeft = (L.labelWidth - z) / 2) : L.labelPosHorizontal == "right" && L.setWidth(z + L.labelWidth)), L.labelHeight && (L.labelPosVertical == "top" ? (L.rect.y -= L.labelHeight, L.setHeight(F + L.labelHeight), L.labelMarginTop = L.labelHeight) : L.labelPosVertical == "center" && L.labelHeight > F ? (L.rect.y -= (L.labelHeight - F) / 2, L.setHeight(L.labelHeight), L.labelMarginTop = (L.labelHeight - F) / 2) : L.labelPosVertical == "bottom" && L.setHeight(F + L.labelHeight));
                    }
                  });
                }, R.prototype.tileNodes = function(E, C) {
                  var A = this.tileNodesByFavoringDim(E, C, !0), D = this.tileNodesByFavoringDim(E, C, !1), L = this.getOrgRatio(A), z = this.getOrgRatio(D), F;
                  return z < L ? F = D : F = A, F;
                }, R.prototype.getOrgRatio = function(E) {
                  var C = E.width, A = E.height, D = C / A;
                  return D < 1 && (D = 1 / D), D;
                }, R.prototype.calcIdealRowWidth = function(E, C) {
                  var A = p.TILING_PADDING_VERTICAL, D = p.TILING_PADDING_HORIZONTAL, L = E.length, z = 0, F = 0, k = 0;
                  E.forEach(function(re) {
                    z += re.getWidth(), F += re.getHeight(), re.getWidth() > k && (k = re.getWidth());
                  });
                  var U = z / L, Y = F / L, Z = Math.pow(A - D, 2) + 4 * (U + D) * (Y + A) * L, W = (D - A + Math.sqrt(Z)) / (2 * (U + D)), X;
                  C ? (X = Math.ceil(W), X == W && X++) : X = Math.floor(W);
                  var ee = X * (U + D) - D;
                  return k > ee && (ee = k), ee += D * 2, ee;
                }, R.prototype.tileNodesByFavoringDim = function(E, C, A) {
                  var D = p.TILING_PADDING_VERTICAL, L = p.TILING_PADDING_HORIZONTAL, z = p.TILING_COMPARE_BY, F = {
                    rows: [],
                    rowWidth: [],
                    rowHeight: [],
                    width: 0,
                    height: C,
                    // assume minHeight equals to minWidth
                    verticalPadding: D,
                    horizontalPadding: L,
                    centerX: 0,
                    centerY: 0
                  };
                  z && (F.idealRowWidth = this.calcIdealRowWidth(E, A));
                  var k = function(V) {
                    return V.rect.width * V.rect.height;
                  }, U = function(V, G) {
                    return k(G) - k(V);
                  };
                  E.sort(function(re, V) {
                    var G = U;
                    return F.idealRowWidth ? (G = z, G(re.id, V.id)) : G(re, V);
                  });
                  for (var Y = 0, Z = 0, W = 0; W < E.length; W++) {
                    var X = E[W];
                    Y += X.getCenterX(), Z += X.getCenterY();
                  }
                  F.centerX = Y / E.length, F.centerY = Z / E.length;
                  for (var W = 0; W < E.length; W++) {
                    var X = E[W];
                    if (F.rows.length == 0)
                      this.insertNodeToRow(F, X, 0, C);
                    else if (this.canAddHorizontal(F, X.rect.width, X.rect.height)) {
                      var ee = F.rows.length - 1;
                      F.idealRowWidth || (ee = this.getShortestRowIndex(F)), this.insertNodeToRow(F, X, ee, C);
                    } else
                      this.insertNodeToRow(F, X, F.rows.length, C);
                    this.shiftToLastRow(F);
                  }
                  return F;
                }, R.prototype.insertNodeToRow = function(E, C, A, D) {
                  var L = D;
                  if (A == E.rows.length) {
                    var z = [];
                    E.rows.push(z), E.rowWidth.push(L), E.rowHeight.push(0);
                  }
                  var F = E.rowWidth[A] + C.rect.width;
                  E.rows[A].length > 0 && (F += E.horizontalPadding), E.rowWidth[A] = F, E.width < F && (E.width = F);
                  var k = C.rect.height;
                  A > 0 && (k += E.verticalPadding);
                  var U = 0;
                  k > E.rowHeight[A] && (U = E.rowHeight[A], E.rowHeight[A] = k, U = E.rowHeight[A] - U), E.height += U, E.rows[A].push(C);
                }, R.prototype.getShortestRowIndex = function(E) {
                  for (var C = -1, A = Number.MAX_VALUE, D = 0; D < E.rows.length; D++)
                    E.rowWidth[D] < A && (C = D, A = E.rowWidth[D]);
                  return C;
                }, R.prototype.getLongestRowIndex = function(E) {
                  for (var C = -1, A = Number.MIN_VALUE, D = 0; D < E.rows.length; D++)
                    E.rowWidth[D] > A && (C = D, A = E.rowWidth[D]);
                  return C;
                }, R.prototype.canAddHorizontal = function(E, C, A) {
                  if (E.idealRowWidth) {
                    var D = E.rows.length - 1, L = E.rowWidth[D];
                    return L + C + E.horizontalPadding <= E.idealRowWidth;
                  }
                  var z = this.getShortestRowIndex(E);
                  if (z < 0)
                    return !0;
                  var F = E.rowWidth[z];
                  if (F + E.horizontalPadding + C <= E.width) return !0;
                  var k = 0;
                  E.rowHeight[z] < A && z > 0 && (k = A + E.verticalPadding - E.rowHeight[z]);
                  var U;
                  E.width - F >= C + E.horizontalPadding ? U = (E.height + k) / (F + C + E.horizontalPadding) : U = (E.height + k) / E.width, k = A + E.verticalPadding;
                  var Y;
                  return E.width < C ? Y = (E.height + k) / C : Y = (E.height + k) / E.width, Y < 1 && (Y = 1 / Y), U < 1 && (U = 1 / U), U < Y;
                }, R.prototype.shiftToLastRow = function(E) {
                  var C = this.getLongestRowIndex(E), A = E.rowWidth.length - 1, D = E.rows[C], L = D[D.length - 1], z = L.width + E.horizontalPadding;
                  if (E.width - E.rowWidth[A] > z && C != A) {
                    D.splice(-1, 1), E.rows[A].push(L), E.rowWidth[C] = E.rowWidth[C] - z, E.rowWidth[A] = E.rowWidth[A] + z, E.width = E.rowWidth[instance.getLongestRowIndex(E)];
                    for (var F = Number.MIN_VALUE, k = 0; k < D.length; k++)
                      D[k].height > F && (F = D[k].height);
                    C > 0 && (F += E.verticalPadding);
                    var U = E.rowHeight[C] + E.rowHeight[A];
                    E.rowHeight[C] = F, E.rowHeight[A] < L.height + E.verticalPadding && (E.rowHeight[A] = L.height + E.verticalPadding);
                    var Y = E.rowHeight[C] + E.rowHeight[A];
                    E.height += Y - U, this.shiftToLastRow(E);
                  }
                }, R.prototype.tilingPreLayout = function() {
                  p.TILE && (this.groupZeroDegreeMembers(), this.clearCompounds(), this.clearZeroDegreeMembers());
                }, R.prototype.tilingPostLayout = function() {
                  p.TILE && (this.repopulateZeroDegreeMembers(), this.repopulateCompounds());
                }, R.prototype.reduceTrees = function() {
                  for (var E = [], C = !0, A; C; ) {
                    var D = this.graphManager.getAllNodes(), L = [];
                    C = !1;
                    for (var z = 0; z < D.length; z++)
                      if (A = D[z], A.getEdges().length == 1 && !A.getEdges()[0].isInterGraph && A.getChild() == null) {
                        if (p.PURE_INCREMENTAL) {
                          var F = A.getEdges()[0].getOtherEnd(A), k = new x(A.getCenterX() - F.getCenterX(), A.getCenterY() - F.getCenterY());
                          L.push([A, A.getEdges()[0], A.getOwner(), k]);
                        } else
                          L.push([A, A.getEdges()[0], A.getOwner()]);
                        C = !0;
                      }
                    if (C == !0) {
                      for (var U = [], Y = 0; Y < L.length; Y++)
                        L[Y][0].getEdges().length == 1 && (U.push(L[Y]), L[Y][0].getOwner().remove(L[Y][0]));
                      E.push(U), this.graphManager.resetAllNodes(), this.graphManager.resetAllEdges();
                    }
                  }
                  this.prunedNodesAll = E;
                }, R.prototype.growTree = function(E) {
                  for (var C = E.length, A = E[C - 1], D, L = 0; L < A.length; L++)
                    D = A[L], this.findPlaceforPrunedNode(D), D[2].add(D[0]), D[2].add(D[1], D[1].source, D[1].target);
                  E.splice(E.length - 1, 1), this.graphManager.resetAllNodes(), this.graphManager.resetAllEdges();
                }, R.prototype.findPlaceforPrunedNode = function(E) {
                  var C, A, D = E[0];
                  if (D == E[1].source ? A = E[1].target : A = E[1].source, p.PURE_INCREMENTAL)
                    D.setCenter(A.getCenterX() + E[3].getWidth(), A.getCenterY() + E[3].getHeight());
                  else {
                    var L = A.startX, z = A.finishX, F = A.startY, k = A.finishY, U = 0, Y = 0, Z = 0, W = 0, X = [U, Z, Y, W];
                    if (F > 0)
                      for (var ee = L; ee <= z; ee++)
                        X[0] += this.grid[ee][F - 1].length + this.grid[ee][F].length - 1;
                    if (z < this.grid.length - 1)
                      for (var ee = F; ee <= k; ee++)
                        X[1] += this.grid[z + 1][ee].length + this.grid[z][ee].length - 1;
                    if (k < this.grid[0].length - 1)
                      for (var ee = L; ee <= z; ee++)
                        X[2] += this.grid[ee][k + 1].length + this.grid[ee][k].length - 1;
                    if (L > 0)
                      for (var ee = F; ee <= k; ee++)
                        X[3] += this.grid[L - 1][ee].length + this.grid[L][ee].length - 1;
                    for (var re = T.MAX_VALUE, V, G, H = 0; H < X.length; H++)
                      X[H] < re ? (re = X[H], V = 1, G = H) : X[H] == re && V++;
                    if (V == 3 && re == 0)
                      X[0] == 0 && X[1] == 0 && X[2] == 0 ? C = 1 : X[0] == 0 && X[1] == 0 && X[3] == 0 ? C = 0 : X[0] == 0 && X[2] == 0 && X[3] == 0 ? C = 3 : X[1] == 0 && X[2] == 0 && X[3] == 0 && (C = 2);
                    else if (V == 2 && re == 0) {
                      var K = Math.floor(Math.random() * 2);
                      X[0] == 0 && X[1] == 0 ? K == 0 ? C = 0 : C = 1 : X[0] == 0 && X[2] == 0 ? K == 0 ? C = 0 : C = 2 : X[0] == 0 && X[3] == 0 ? K == 0 ? C = 0 : C = 3 : X[1] == 0 && X[2] == 0 ? K == 0 ? C = 1 : C = 2 : X[1] == 0 && X[3] == 0 ? K == 0 ? C = 1 : C = 3 : K == 0 ? C = 2 : C = 3;
                    } else if (V == 4 && re == 0) {
                      var K = Math.floor(Math.random() * 4);
                      C = K;
                    } else
                      C = G;
                    C == 0 ? D.setCenter(A.getCenterX(), A.getCenterY() - A.getHeight() / 2 - g.DEFAULT_EDGE_LENGTH - D.getHeight() / 2) : C == 1 ? D.setCenter(A.getCenterX() + A.getWidth() / 2 + g.DEFAULT_EDGE_LENGTH + D.getWidth() / 2, A.getCenterY()) : C == 2 ? D.setCenter(A.getCenterX(), A.getCenterY() + A.getHeight() / 2 + g.DEFAULT_EDGE_LENGTH + D.getHeight() / 2) : D.setCenter(A.getCenterX() - A.getWidth() / 2 - g.DEFAULT_EDGE_LENGTH - D.getWidth() / 2, A.getCenterY());
                  }
                }, s.exports = R;
              })
            ),
            /***/
            991: (
              /***/
              ((s, l, u) => {
                var f = u(551).FDLayoutNode, v = u(551).IMath;
                function d(c, p, y, g) {
                  f.call(this, c, p, y, g);
                }
                d.prototype = Object.create(f.prototype);
                for (var h in f)
                  d[h] = f[h];
                d.prototype.calculateDisplacement = function() {
                  var c = this.graphManager.getLayout();
                  this.getChild() != null && this.fixedNodeWeight ? (this.displacementX += c.coolingFactor * (this.springForceX + this.repulsionForceX + this.gravitationForceX) / this.fixedNodeWeight, this.displacementY += c.coolingFactor * (this.springForceY + this.repulsionForceY + this.gravitationForceY) / this.fixedNodeWeight) : (this.displacementX += c.coolingFactor * (this.springForceX + this.repulsionForceX + this.gravitationForceX) / this.noOfChildren, this.displacementY += c.coolingFactor * (this.springForceY + this.repulsionForceY + this.gravitationForceY) / this.noOfChildren), Math.abs(this.displacementX) > c.coolingFactor * c.maxNodeDisplacement && (this.displacementX = c.coolingFactor * c.maxNodeDisplacement * v.sign(this.displacementX)), Math.abs(this.displacementY) > c.coolingFactor * c.maxNodeDisplacement && (this.displacementY = c.coolingFactor * c.maxNodeDisplacement * v.sign(this.displacementY)), this.child && this.child.getNodes().length > 0 && this.propogateDisplacementToChildren(this.displacementX, this.displacementY);
                }, d.prototype.propogateDisplacementToChildren = function(c, p) {
                  for (var y = this.getChild().getNodes(), g, b = 0; b < y.length; b++)
                    g = y[b], g.getChild() == null ? (g.displacementX += c, g.displacementY += p) : g.propogateDisplacementToChildren(c, p);
                }, d.prototype.move = function() {
                  var c = this.graphManager.getLayout();
                  (this.child == null || this.child.getNodes().length == 0) && (this.moveBy(this.displacementX, this.displacementY), c.totalDisplacement += Math.abs(this.displacementX) + Math.abs(this.displacementY)), this.springForceX = 0, this.springForceY = 0, this.repulsionForceX = 0, this.repulsionForceY = 0, this.gravitationForceX = 0, this.gravitationForceY = 0, this.displacementX = 0, this.displacementY = 0;
                }, d.prototype.setPred1 = function(c) {
                  this.pred1 = c;
                }, d.prototype.getPred1 = function() {
                  return pred1;
                }, d.prototype.getPred2 = function() {
                  return pred2;
                }, d.prototype.setNext = function(c) {
                  this.next = c;
                }, d.prototype.getNext = function() {
                  return next;
                }, d.prototype.setProcessed = function(c) {
                  this.processed = c;
                }, d.prototype.isProcessed = function() {
                  return processed;
                }, s.exports = d;
              })
            ),
            /***/
            902: (
              /***/
              ((s, l, u) => {
                function f(y) {
                  if (Array.isArray(y)) {
                    for (var g = 0, b = Array(y.length); g < y.length; g++)
                      b[g] = y[g];
                    return b;
                  } else
                    return Array.from(y);
                }
                var v = u(806), d = u(551).LinkedList, h = u(551).Matrix, c = u(551).SVD;
                function p() {
                }
                p.handleConstraints = function(y) {
                  var g = {};
                  g.fixedNodeConstraint = y.constraints.fixedNodeConstraint, g.alignmentConstraint = y.constraints.alignmentConstraint, g.relativePlacementConstraint = y.constraints.relativePlacementConstraint;
                  for (var b = /* @__PURE__ */ new Map(), m = /* @__PURE__ */ new Map(), w = [], x = [], S = y.getAllNodes(), T = 0, M = 0; M < S.length; M++) {
                    var O = S[M];
                    O.getChild() == null && (m.set(O.id, T++), w.push(O.getCenterX()), x.push(O.getCenterY()), b.set(O.id, O));
                  }
                  g.relativePlacementConstraint && g.relativePlacementConstraint.forEach(function(ne) {
                    !ne.gap && ne.gap != 0 && (ne.left ? ne.gap = v.DEFAULT_EDGE_LENGTH + b.get(ne.left).getWidth() / 2 + b.get(ne.right).getWidth() / 2 : ne.gap = v.DEFAULT_EDGE_LENGTH + b.get(ne.top).getHeight() / 2 + b.get(ne.bottom).getHeight() / 2);
                  });
                  var P = function(ie, $) {
                    return { x: ie.x - $.x, y: ie.y - $.y };
                  }, B = function(ie) {
                    var $ = 0, N = 0;
                    return ie.forEach(function(q) {
                      $ += w[m.get(q)], N += x[m.get(q)];
                    }), { x: $ / ie.size, y: N / ie.size };
                  }, R = function(ie, $, N, q, _) {
                    function Q(ge, se) {
                      var Ee = new Set(ge), de = !0, xe = !1, Ue = void 0;
                      try {
                        for (var Oe = se[Symbol.iterator](), Pe; !(de = (Pe = Oe.next()).done); de = !0) {
                          var Ke = Pe.value;
                          Ee.add(Ke);
                        }
                      } catch (He) {
                        xe = !0, Ue = He;
                      } finally {
                        try {
                          !de && Oe.return && Oe.return();
                        } finally {
                          if (xe)
                            throw Ue;
                        }
                      }
                      return Ee;
                    }
                    var J = /* @__PURE__ */ new Map();
                    ie.forEach(function(ge, se) {
                      J.set(se, 0);
                    }), ie.forEach(function(ge, se) {
                      ge.forEach(function(Ee) {
                        J.set(Ee.id, J.get(Ee.id) + 1);
                      });
                    });
                    var oe = /* @__PURE__ */ new Map(), j = /* @__PURE__ */ new Map(), fe = new d();
                    J.forEach(function(ge, se) {
                      ge == 0 ? (fe.push(se), N || ($ == "horizontal" ? oe.set(se, m.has(se) ? w[m.get(se)] : q.get(se)) : oe.set(se, m.has(se) ? x[m.get(se)] : q.get(se)))) : oe.set(se, Number.NEGATIVE_INFINITY), N && j.set(se, /* @__PURE__ */ new Set([se]));
                    }), N && _.forEach(function(ge) {
                      var se = [];
                      if (ge.forEach(function(xe) {
                        N.has(xe) && se.push(xe);
                      }), se.length > 0) {
                        var Ee = 0;
                        se.forEach(function(xe) {
                          $ == "horizontal" ? (oe.set(xe, m.has(xe) ? w[m.get(xe)] : q.get(xe)), Ee += oe.get(xe)) : (oe.set(xe, m.has(xe) ? x[m.get(xe)] : q.get(xe)), Ee += oe.get(xe));
                        }), Ee = Ee / se.length, ge.forEach(function(xe) {
                          N.has(xe) || oe.set(xe, Ee);
                        });
                      } else {
                        var de = 0;
                        ge.forEach(function(xe) {
                          $ == "horizontal" ? de += m.has(xe) ? w[m.get(xe)] : q.get(xe) : de += m.has(xe) ? x[m.get(xe)] : q.get(xe);
                        }), de = de / ge.length, ge.forEach(function(xe) {
                          oe.set(xe, de);
                        });
                      }
                    });
                    for (var he = function() {
                      var se = fe.shift(), Ee = ie.get(se);
                      Ee.forEach(function(de) {
                        if (oe.get(de.id) < oe.get(se) + de.gap)
                          if (N && N.has(de.id)) {
                            var xe = void 0;
                            if ($ == "horizontal" ? xe = m.has(de.id) ? w[m.get(de.id)] : q.get(de.id) : xe = m.has(de.id) ? x[m.get(de.id)] : q.get(de.id), oe.set(de.id, xe), xe < oe.get(se) + de.gap) {
                              var Ue = oe.get(se) + de.gap - xe;
                              j.get(se).forEach(function(Oe) {
                                oe.set(Oe, oe.get(Oe) - Ue);
                              });
                            }
                          } else
                            oe.set(de.id, oe.get(se) + de.gap);
                        J.set(de.id, J.get(de.id) - 1), J.get(de.id) == 0 && fe.push(de.id), N && j.set(de.id, Q(j.get(se), j.get(de.id)));
                      });
                    }; fe.length != 0; )
                      he();
                    if (N) {
                      var ce = /* @__PURE__ */ new Set();
                      ie.forEach(function(ge, se) {
                        ge.length == 0 && ce.add(se);
                      });
                      var Me = [];
                      j.forEach(function(ge, se) {
                        if (ce.has(se)) {
                          var Ee = !1, de = !0, xe = !1, Ue = void 0;
                          try {
                            for (var Oe = ge[Symbol.iterator](), Pe; !(de = (Pe = Oe.next()).done); de = !0) {
                              var Ke = Pe.value;
                              N.has(Ke) && (Ee = !0);
                            }
                          } catch ($e) {
                            xe = !0, Ue = $e;
                          } finally {
                            try {
                              !de && Oe.return && Oe.return();
                            } finally {
                              if (xe)
                                throw Ue;
                            }
                          }
                          if (!Ee) {
                            var He = !1, Je = void 0;
                            Me.forEach(function($e, Qe) {
                              $e.has([].concat(f(ge))[0]) && (He = !0, Je = Qe);
                            }), He ? ge.forEach(function($e) {
                              Me[Je].add($e);
                            }) : Me.push(new Set(ge));
                          }
                        }
                      }), Me.forEach(function(ge, se) {
                        var Ee = Number.POSITIVE_INFINITY, de = Number.POSITIVE_INFINITY, xe = Number.NEGATIVE_INFINITY, Ue = Number.NEGATIVE_INFINITY, Oe = !0, Pe = !1, Ke = void 0;
                        try {
                          for (var He = ge[Symbol.iterator](), Je; !(Oe = (Je = He.next()).done); Oe = !0) {
                            var $e = Je.value, Qe = void 0;
                            $ == "horizontal" ? Qe = m.has($e) ? w[m.get($e)] : q.get($e) : Qe = m.has($e) ? x[m.get($e)] : q.get($e);
                            var Pt = oe.get($e);
                            Qe < Ee && (Ee = Qe), Qe > xe && (xe = Qe), Pt < de && (de = Pt), Pt > Ue && (Ue = Pt);
                          }
                        } catch (Gt) {
                          Pe = !0, Ke = Gt;
                        } finally {
                          try {
                            !Oe && He.return && He.return();
                          } finally {
                            if (Pe)
                              throw Ke;
                          }
                        }
                        var zt = (Ee + xe) / 2 - (de + Ue) / 2, Ot = !0, Xt = !1, It = void 0;
                        try {
                          for (var st = ge[Symbol.iterator](), it; !(Ot = (it = st.next()).done); Ot = !0) {
                            var ut = it.value;
                            oe.set(ut, oe.get(ut) + zt);
                          }
                        } catch (Gt) {
                          Xt = !0, It = Gt;
                        } finally {
                          try {
                            !Ot && st.return && st.return();
                          } finally {
                            if (Xt)
                              throw It;
                          }
                        }
                      });
                    }
                    return oe;
                  }, I = function(ie) {
                    var $ = 0, N = 0, q = 0, _ = 0;
                    if (ie.forEach(function(j) {
                      j.left ? w[m.get(j.left)] - w[m.get(j.right)] >= 0 ? $++ : N++ : x[m.get(j.top)] - x[m.get(j.bottom)] >= 0 ? q++ : _++;
                    }), $ > N && q > _)
                      for (var Q = 0; Q < m.size; Q++)
                        w[Q] = -1 * w[Q], x[Q] = -1 * x[Q];
                    else if ($ > N)
                      for (var J = 0; J < m.size; J++)
                        w[J] = -1 * w[J];
                    else if (q > _)
                      for (var oe = 0; oe < m.size; oe++)
                        x[oe] = -1 * x[oe];
                  }, E = function(ie) {
                    var $ = [], N = new d(), q = /* @__PURE__ */ new Set(), _ = 0;
                    return ie.forEach(function(Q, J) {
                      if (!q.has(J)) {
                        $[_] = [];
                        var oe = J;
                        for (N.push(oe), q.add(oe), $[_].push(oe); N.length != 0; ) {
                          oe = N.shift();
                          var j = ie.get(oe);
                          j.forEach(function(fe) {
                            q.has(fe.id) || (N.push(fe.id), q.add(fe.id), $[_].push(fe.id));
                          });
                        }
                        _++;
                      }
                    }), $;
                  }, C = function(ie) {
                    var $ = /* @__PURE__ */ new Map();
                    return ie.forEach(function(N, q) {
                      $.set(q, []);
                    }), ie.forEach(function(N, q) {
                      N.forEach(function(_) {
                        $.get(q).push(_), $.get(_.id).push({ id: q, gap: _.gap, direction: _.direction });
                      });
                    }), $;
                  }, A = function(ie) {
                    var $ = /* @__PURE__ */ new Map();
                    return ie.forEach(function(N, q) {
                      $.set(q, []);
                    }), ie.forEach(function(N, q) {
                      N.forEach(function(_) {
                        $.get(_.id).push({ id: q, gap: _.gap, direction: _.direction });
                      });
                    }), $;
                  }, D = [], L = [], z = !1, F = !1, k = /* @__PURE__ */ new Set(), U = /* @__PURE__ */ new Map(), Y = /* @__PURE__ */ new Map(), Z = [];
                  if (g.fixedNodeConstraint && g.fixedNodeConstraint.forEach(function(ne) {
                    k.add(ne.nodeId);
                  }), g.relativePlacementConstraint && (g.relativePlacementConstraint.forEach(function(ne) {
                    ne.left ? (U.has(ne.left) ? U.get(ne.left).push({ id: ne.right, gap: ne.gap, direction: "horizontal" }) : U.set(ne.left, [{ id: ne.right, gap: ne.gap, direction: "horizontal" }]), U.has(ne.right) || U.set(ne.right, [])) : (U.has(ne.top) ? U.get(ne.top).push({ id: ne.bottom, gap: ne.gap, direction: "vertical" }) : U.set(ne.top, [{ id: ne.bottom, gap: ne.gap, direction: "vertical" }]), U.has(ne.bottom) || U.set(ne.bottom, []));
                  }), Y = C(U), Z = E(Y)), v.TRANSFORM_ON_CONSTRAINT_HANDLING) {
                    if (g.fixedNodeConstraint && g.fixedNodeConstraint.length > 1)
                      g.fixedNodeConstraint.forEach(function(ne, ie) {
                        D[ie] = [ne.position.x, ne.position.y], L[ie] = [w[m.get(ne.nodeId)], x[m.get(ne.nodeId)]];
                      }), z = !0;
                    else if (g.alignmentConstraint)
                      (function() {
                        var ne = 0;
                        if (g.alignmentConstraint.vertical) {
                          for (var ie = g.alignmentConstraint.vertical, $ = function(oe) {
                            var j = /* @__PURE__ */ new Set();
                            ie[oe].forEach(function(ce) {
                              j.add(ce);
                            });
                            var fe = new Set([].concat(f(j)).filter(function(ce) {
                              return k.has(ce);
                            })), he = void 0;
                            fe.size > 0 ? he = w[m.get(fe.values().next().value)] : he = B(j).x, ie[oe].forEach(function(ce) {
                              D[ne] = [he, x[m.get(ce)]], L[ne] = [w[m.get(ce)], x[m.get(ce)]], ne++;
                            });
                          }, N = 0; N < ie.length; N++)
                            $(N);
                          z = !0;
                        }
                        if (g.alignmentConstraint.horizontal) {
                          for (var q = g.alignmentConstraint.horizontal, _ = function(oe) {
                            var j = /* @__PURE__ */ new Set();
                            q[oe].forEach(function(ce) {
                              j.add(ce);
                            });
                            var fe = new Set([].concat(f(j)).filter(function(ce) {
                              return k.has(ce);
                            })), he = void 0;
                            fe.size > 0 ? he = w[m.get(fe.values().next().value)] : he = B(j).y, q[oe].forEach(function(ce) {
                              D[ne] = [w[m.get(ce)], he], L[ne] = [w[m.get(ce)], x[m.get(ce)]], ne++;
                            });
                          }, Q = 0; Q < q.length; Q++)
                            _(Q);
                          z = !0;
                        }
                        g.relativePlacementConstraint && (F = !0);
                      })();
                    else if (g.relativePlacementConstraint) {
                      for (var W = 0, X = 0, ee = 0; ee < Z.length; ee++)
                        Z[ee].length > W && (W = Z[ee].length, X = ee);
                      if (W < Y.size / 2)
                        I(g.relativePlacementConstraint), z = !1, F = !1;
                      else {
                        var re = /* @__PURE__ */ new Map(), V = /* @__PURE__ */ new Map(), G = [];
                        Z[X].forEach(function(ne) {
                          U.get(ne).forEach(function(ie) {
                            ie.direction == "horizontal" ? (re.has(ne) ? re.get(ne).push(ie) : re.set(ne, [ie]), re.has(ie.id) || re.set(ie.id, []), G.push({ left: ne, right: ie.id })) : (V.has(ne) ? V.get(ne).push(ie) : V.set(ne, [ie]), V.has(ie.id) || V.set(ie.id, []), G.push({ top: ne, bottom: ie.id }));
                          });
                        }), I(G), F = !1;
                        var H = R(re, "horizontal"), K = R(V, "vertical");
                        Z[X].forEach(function(ne, ie) {
                          L[ie] = [w[m.get(ne)], x[m.get(ne)]], D[ie] = [], H.has(ne) ? D[ie][0] = H.get(ne) : D[ie][0] = w[m.get(ne)], K.has(ne) ? D[ie][1] = K.get(ne) : D[ie][1] = x[m.get(ne)];
                        }), z = !0;
                      }
                    }
                    if (z) {
                      for (var te = void 0, ae = h.transpose(D), me = h.transpose(L), Ae = 0; Ae < ae.length; Ae++)
                        ae[Ae] = h.multGamma(ae[Ae]), me[Ae] = h.multGamma(me[Ae]);
                      var pe = h.multMat(ae, h.transpose(me)), le = c.svd(pe);
                      te = h.multMat(le.V, h.transpose(le.U));
                      for (var ve = 0; ve < m.size; ve++) {
                        var ue = [w[ve], x[ve]], ye = [te[0][0], te[1][0]], we = [te[0][1], te[1][1]];
                        w[ve] = h.dotProduct(ue, ye), x[ve] = h.dotProduct(ue, we);
                      }
                      F && I(g.relativePlacementConstraint);
                    }
                  }
                  if (v.ENFORCE_CONSTRAINTS) {
                    if (g.fixedNodeConstraint && g.fixedNodeConstraint.length > 0) {
                      var be = { x: 0, y: 0 };
                      g.fixedNodeConstraint.forEach(function(ne, ie) {
                        var $ = { x: w[m.get(ne.nodeId)], y: x[m.get(ne.nodeId)] }, N = ne.position, q = P(N, $);
                        be.x += q.x, be.y += q.y;
                      }), be.x /= g.fixedNodeConstraint.length, be.y /= g.fixedNodeConstraint.length, w.forEach(function(ne, ie) {
                        w[ie] += be.x;
                      }), x.forEach(function(ne, ie) {
                        x[ie] += be.y;
                      }), g.fixedNodeConstraint.forEach(function(ne) {
                        w[m.get(ne.nodeId)] = ne.position.x, x[m.get(ne.nodeId)] = ne.position.y;
                      });
                    }
                    if (g.alignmentConstraint) {
                      if (g.alignmentConstraint.vertical)
                        for (var Ce = g.alignmentConstraint.vertical, Le = function(ie) {
                          var $ = /* @__PURE__ */ new Set();
                          Ce[ie].forEach(function(_) {
                            $.add(_);
                          });
                          var N = new Set([].concat(f($)).filter(function(_) {
                            return k.has(_);
                          })), q = void 0;
                          N.size > 0 ? q = w[m.get(N.values().next().value)] : q = B($).x, $.forEach(function(_) {
                            k.has(_) || (w[m.get(_)] = q);
                          });
                        }, Be = 0; Be < Ce.length; Be++)
                          Le(Be);
                      if (g.alignmentConstraint.horizontal)
                        for (var Ve = g.alignmentConstraint.horizontal, ze = function(ie) {
                          var $ = /* @__PURE__ */ new Set();
                          Ve[ie].forEach(function(_) {
                            $.add(_);
                          });
                          var N = new Set([].concat(f($)).filter(function(_) {
                            return k.has(_);
                          })), q = void 0;
                          N.size > 0 ? q = x[m.get(N.values().next().value)] : q = B($).y, $.forEach(function(_) {
                            k.has(_) || (x[m.get(_)] = q);
                          });
                        }, Fe = 0; Fe < Ve.length; Fe++)
                          ze(Fe);
                    }
                    g.relativePlacementConstraint && (function() {
                      var ne = /* @__PURE__ */ new Map(), ie = /* @__PURE__ */ new Map(), $ = /* @__PURE__ */ new Map(), N = /* @__PURE__ */ new Map(), q = /* @__PURE__ */ new Map(), _ = /* @__PURE__ */ new Map(), Q = /* @__PURE__ */ new Set(), J = /* @__PURE__ */ new Set();
                      if (k.forEach(function(ft) {
                        Q.add(ft), J.add(ft);
                      }), g.alignmentConstraint) {
                        if (g.alignmentConstraint.vertical)
                          for (var oe = g.alignmentConstraint.vertical, j = function(ke) {
                            $.set("dummy" + ke, []), oe[ke].forEach(function(We) {
                              ne.set(We, "dummy" + ke), $.get("dummy" + ke).push(We), k.has(We) && Q.add("dummy" + ke);
                            }), q.set("dummy" + ke, w[m.get(oe[ke][0])]);
                          }, fe = 0; fe < oe.length; fe++)
                            j(fe);
                        if (g.alignmentConstraint.horizontal)
                          for (var he = g.alignmentConstraint.horizontal, ce = function(ke) {
                            N.set("dummy" + ke, []), he[ke].forEach(function(We) {
                              ie.set(We, "dummy" + ke), N.get("dummy" + ke).push(We), k.has(We) && J.add("dummy" + ke);
                            }), _.set("dummy" + ke, x[m.get(he[ke][0])]);
                          }, Me = 0; Me < he.length; Me++)
                            ce(Me);
                      }
                      var ge = /* @__PURE__ */ new Map(), se = /* @__PURE__ */ new Map(), Ee = function(ke) {
                        U.get(ke).forEach(function(We) {
                          var Kt = void 0, Bt = void 0;
                          We.direction == "horizontal" ? (Kt = ne.get(ke) ? ne.get(ke) : ke, ne.get(We.id) ? Bt = { id: ne.get(We.id), gap: We.gap, direction: We.direction } : Bt = We, ge.has(Kt) ? ge.get(Kt).push(Bt) : ge.set(Kt, [Bt]), ge.has(Bt.id) || ge.set(Bt.id, [])) : (Kt = ie.get(ke) ? ie.get(ke) : ke, ie.get(We.id) ? Bt = { id: ie.get(We.id), gap: We.gap, direction: We.direction } : Bt = We, se.has(Kt) ? se.get(Kt).push(Bt) : se.set(Kt, [Bt]), se.has(Bt.id) || se.set(Bt.id, []));
                        });
                      }, de = !0, xe = !1, Ue = void 0;
                      try {
                        for (var Oe = U.keys()[Symbol.iterator](), Pe; !(de = (Pe = Oe.next()).done); de = !0) {
                          var Ke = Pe.value;
                          Ee(Ke);
                        }
                      } catch (ft) {
                        xe = !0, Ue = ft;
                      } finally {
                        try {
                          !de && Oe.return && Oe.return();
                        } finally {
                          if (xe)
                            throw Ue;
                        }
                      }
                      var He = C(ge), Je = C(se), $e = E(He), Qe = E(Je), Pt = A(ge), zt = A(se), Ot = [], Xt = [];
                      $e.forEach(function(ft, ke) {
                        Ot[ke] = [], ft.forEach(function(We) {
                          Pt.get(We).length == 0 && Ot[ke].push(We);
                        });
                      }), Qe.forEach(function(ft, ke) {
                        Xt[ke] = [], ft.forEach(function(We) {
                          zt.get(We).length == 0 && Xt[ke].push(We);
                        });
                      });
                      var It = R(ge, "horizontal", Q, q, Ot), st = R(se, "vertical", J, _, Xt), it = function(ke) {
                        $.get(ke) ? $.get(ke).forEach(function(We) {
                          w[m.get(We)] = It.get(ke);
                        }) : w[m.get(ke)] = It.get(ke);
                      }, ut = !0, Gt = !1, Mt = void 0;
                      try {
                        for (var _r = It.keys()[Symbol.iterator](), ln; !(ut = (ln = _r.next()).done); ut = !0) {
                          var wa = ln.value;
                          it(wa);
                        }
                      } catch (ft) {
                        Gt = !0, Mt = ft;
                      } finally {
                        try {
                          !ut && _r.return && _r.return();
                        } finally {
                          if (Gt)
                            throw Mt;
                        }
                      }
                      var wi = function(ke) {
                        N.get(ke) ? N.get(ke).forEach(function(We) {
                          x[m.get(We)] = st.get(ke);
                        }) : x[m.get(ke)] = st.get(ke);
                      }, Ea = !0, un = !1, fn = void 0;
                      try {
                        for (var xa = st.keys()[Symbol.iterator](), dr; !(Ea = (dr = xa.next()).done); Ea = !0) {
                          var wa = dr.value;
                          wi(wa);
                        }
                      } catch (ft) {
                        un = !0, fn = ft;
                      } finally {
                        try {
                          !Ea && xa.return && xa.return();
                        } finally {
                          if (un)
                            throw fn;
                        }
                      }
                    })();
                  }
                  for (var Re = 0; Re < S.length; Re++) {
                    var Se = S[Re];
                    Se.getChild() == null && Se.setCenter(w[m.get(Se.id)], x[m.get(Se.id)]);
                  }
                }, s.exports = p;
              })
            ),
            /***/
            551: (
              /***/
              ((s) => {
                s.exports = r;
              })
            )
            /******/
          }, n = {};
          function i(s) {
            var l = n[s];
            if (l !== void 0)
              return l.exports;
            var u = n[s] = {
              /******/
              // no module.id needed
              /******/
              // no module.loaded needed
              /******/
              exports: {}
              /******/
            };
            return a[s](u, u.exports, i), u.exports;
          }
          var o = i(45);
          return o;
        })()
      );
    });
  })(Fn)), Fn.exports;
}
var v0 = Bn.exports, Tf;
function h0() {
  return Tf || (Tf = 1, (function(t, e) {
    (function(a, n) {
      t.exports = n(f0());
    })(v0, function(r) {
      return (
        /******/
        (() => {
          var a = {
            /***/
            658: (
              /***/
              ((s) => {
                s.exports = Object.assign != null ? Object.assign.bind(Object) : function(l) {
                  for (var u = arguments.length, f = Array(u > 1 ? u - 1 : 0), v = 1; v < u; v++)
                    f[v - 1] = arguments[v];
                  return f.forEach(function(d) {
                    Object.keys(d).forEach(function(h) {
                      return l[h] = d[h];
                    });
                  }), l;
                };
              })
            ),
            /***/
            548: (
              /***/
              ((s, l, u) => {
                var f = /* @__PURE__ */ (function() {
                  function h(c, p) {
                    var y = [], g = !0, b = !1, m = void 0;
                    try {
                      for (var w = c[Symbol.iterator](), x; !(g = (x = w.next()).done) && (y.push(x.value), !(p && y.length === p)); g = !0)
                        ;
                    } catch (S) {
                      b = !0, m = S;
                    } finally {
                      try {
                        !g && w.return && w.return();
                      } finally {
                        if (b) throw m;
                      }
                    }
                    return y;
                  }
                  return function(c, p) {
                    if (Array.isArray(c))
                      return c;
                    if (Symbol.iterator in Object(c))
                      return h(c, p);
                    throw new TypeError("Invalid attempt to destructure non-iterable instance");
                  };
                })(), v = u(140).layoutBase.LinkedList, d = {};
                d.getTopMostNodes = function(h) {
                  for (var c = {}, p = 0; p < h.length; p++)
                    c[h[p].id()] = !0;
                  var y = h.filter(function(g, b) {
                    typeof g == "number" && (g = b);
                    for (var m = g.parent()[0]; m != null; ) {
                      if (c[m.id()])
                        return !1;
                      m = m.parent()[0];
                    }
                    return !0;
                  });
                  return y;
                }, d.connectComponents = function(h, c, p, y) {
                  var g = new v(), b = /* @__PURE__ */ new Set(), m = [], w = void 0, x = void 0, S = void 0, T = !1, M = 1, O = [], P = [], B = function() {
                    var I = h.collection();
                    P.push(I);
                    var E = p[0], C = h.collection();
                    C.merge(E).merge(E.descendants().intersection(c)), m.push(E), C.forEach(function(L) {
                      g.push(L), b.add(L), I.merge(L);
                    });
                    for (var A = function() {
                      E = g.shift();
                      var z = h.collection();
                      E.neighborhood().nodes().forEach(function(Y) {
                        c.intersection(E.edgesWith(Y)).length > 0 && z.merge(Y);
                      });
                      for (var F = 0; F < z.length; F++) {
                        var k = z[F];
                        if (w = p.intersection(k.union(k.ancestors())), w != null && !b.has(w[0])) {
                          var U = w.union(w.descendants());
                          U.forEach(function(Y) {
                            g.push(Y), b.add(Y), I.merge(Y), p.has(Y) && m.push(Y);
                          });
                        }
                      }
                    }; g.length != 0; )
                      A();
                    if (I.forEach(function(L) {
                      c.intersection(L.connectedEdges()).forEach(function(z) {
                        I.has(z.source()) && I.has(z.target()) && I.merge(z);
                      });
                    }), m.length == p.length && (T = !0), !T || T && M > 1) {
                      x = m[0], S = x.connectedEdges().length, m.forEach(function(L) {
                        L.connectedEdges().length < S && (S = L.connectedEdges().length, x = L);
                      }), O.push(x.id());
                      var D = h.collection();
                      D.merge(m[0]), m.forEach(function(L) {
                        D.merge(L);
                      }), m = [], p = p.difference(D), M++;
                    }
                  };
                  do
                    B();
                  while (!T);
                  return y && O.length > 0 && y.set("dummy" + (y.size + 1), O), P;
                }, d.relocateComponent = function(h, c, p) {
                  if (!p.fixedNodeConstraint) {
                    var y = Number.POSITIVE_INFINITY, g = Number.NEGATIVE_INFINITY, b = Number.POSITIVE_INFINITY, m = Number.NEGATIVE_INFINITY;
                    if (p.quality == "draft") {
                      var w = !0, x = !1, S = void 0;
                      try {
                        for (var T = c.nodeIndexes[Symbol.iterator](), M; !(w = (M = T.next()).done); w = !0) {
                          var O = M.value, P = f(O, 2), B = P[0], R = P[1], I = p.cy.getElementById(B);
                          if (I) {
                            var E = I.boundingBox(), C = c.xCoords[R] - E.w / 2, A = c.xCoords[R] + E.w / 2, D = c.yCoords[R] - E.h / 2, L = c.yCoords[R] + E.h / 2;
                            C < y && (y = C), A > g && (g = A), D < b && (b = D), L > m && (m = L);
                          }
                        }
                      } catch (Y) {
                        x = !0, S = Y;
                      } finally {
                        try {
                          !w && T.return && T.return();
                        } finally {
                          if (x)
                            throw S;
                        }
                      }
                      var z = h.x - (g + y) / 2, F = h.y - (m + b) / 2;
                      c.xCoords = c.xCoords.map(function(Y) {
                        return Y + z;
                      }), c.yCoords = c.yCoords.map(function(Y) {
                        return Y + F;
                      });
                    } else {
                      Object.keys(c).forEach(function(Y) {
                        var Z = c[Y], W = Z.getRect().x, X = Z.getRect().x + Z.getRect().width, ee = Z.getRect().y, re = Z.getRect().y + Z.getRect().height;
                        W < y && (y = W), X > g && (g = X), ee < b && (b = ee), re > m && (m = re);
                      });
                      var k = h.x - (g + y) / 2, U = h.y - (m + b) / 2;
                      Object.keys(c).forEach(function(Y) {
                        var Z = c[Y];
                        Z.setCenter(Z.getCenterX() + k, Z.getCenterY() + U);
                      });
                    }
                  }
                }, d.calcBoundingBox = function(h, c, p, y) {
                  for (var g = Number.MAX_SAFE_INTEGER, b = Number.MIN_SAFE_INTEGER, m = Number.MAX_SAFE_INTEGER, w = Number.MIN_SAFE_INTEGER, x = void 0, S = void 0, T = void 0, M = void 0, O = h.descendants().not(":parent"), P = O.length, B = 0; B < P; B++) {
                    var R = O[B];
                    x = c[y.get(R.id())] - R.width() / 2, S = c[y.get(R.id())] + R.width() / 2, T = p[y.get(R.id())] - R.height() / 2, M = p[y.get(R.id())] + R.height() / 2, g > x && (g = x), b < S && (b = S), m > T && (m = T), w < M && (w = M);
                  }
                  var I = {};
                  return I.topLeftX = g, I.topLeftY = m, I.width = b - g, I.height = w - m, I;
                }, d.calcParentsWithoutChildren = function(h, c) {
                  var p = h.collection();
                  return c.nodes(":parent").forEach(function(y) {
                    var g = !1;
                    y.children().forEach(function(b) {
                      b.css("display") != "none" && (g = !0);
                    }), g || p.merge(y);
                  }), p;
                }, s.exports = d;
              })
            ),
            /***/
            816: (
              /***/
              ((s, l, u) => {
                var f = u(548), v = u(140).CoSELayout, d = u(140).CoSENode, h = u(140).layoutBase.PointD, c = u(140).layoutBase.DimensionD, p = u(140).layoutBase.LayoutConstants, y = u(140).layoutBase.FDLayoutConstants, g = u(140).CoSEConstants, b = function(w, x) {
                  var S = w.cy, T = w.eles, M = T.nodes(), O = T.edges(), P = void 0, B = void 0, R = void 0, I = {};
                  w.randomize && (P = x.nodeIndexes, B = x.xCoords, R = x.yCoords);
                  var E = function(Y) {
                    return typeof Y == "function";
                  }, C = function(Y, Z) {
                    return E(Y) ? Y(Z) : Y;
                  }, A = f.calcParentsWithoutChildren(S, T), D = function U(Y, Z, W, X) {
                    for (var ee = Z.length, re = 0; re < ee; re++) {
                      var V = Z[re], G = null;
                      V.intersection(A).length == 0 && (G = V.children());
                      var H = void 0, K = V.layoutDimensions({
                        nodeDimensionsIncludeLabels: X.nodeDimensionsIncludeLabels
                      });
                      if (V.outerWidth() != null && V.outerHeight() != null)
                        if (X.randomize)
                          if (!V.isParent())
                            H = Y.add(new d(W.graphManager, new h(B[P.get(V.id())] - K.w / 2, R[P.get(V.id())] - K.h / 2), new c(parseFloat(K.w), parseFloat(K.h))));
                          else {
                            var te = f.calcBoundingBox(V, B, R, P);
                            V.intersection(A).length == 0 ? H = Y.add(new d(W.graphManager, new h(te.topLeftX, te.topLeftY), new c(te.width, te.height))) : H = Y.add(new d(W.graphManager, new h(te.topLeftX, te.topLeftY), new c(parseFloat(K.w), parseFloat(K.h))));
                          }
                        else
                          H = Y.add(new d(W.graphManager, new h(V.position("x") - K.w / 2, V.position("y") - K.h / 2), new c(parseFloat(K.w), parseFloat(K.h))));
                      else
                        H = Y.add(new d(this.graphManager));
                      if (H.id = V.data("id"), H.nodeRepulsion = C(X.nodeRepulsion, V), H.paddingLeft = parseInt(V.css("padding")), H.paddingTop = parseInt(V.css("padding")), H.paddingRight = parseInt(V.css("padding")), H.paddingBottom = parseInt(V.css("padding")), X.nodeDimensionsIncludeLabels && (H.labelWidth = V.boundingBox({ includeLabels: !0, includeNodes: !1, includeOverlays: !1 }).w, H.labelHeight = V.boundingBox({ includeLabels: !0, includeNodes: !1, includeOverlays: !1 }).h, H.labelPosVertical = V.css("text-valign"), H.labelPosHorizontal = V.css("text-halign")), I[V.data("id")] = H, isNaN(H.rect.x) && (H.rect.x = 0), isNaN(H.rect.y) && (H.rect.y = 0), G != null && G.length > 0) {
                        var ae = void 0;
                        ae = W.getGraphManager().add(W.newGraph(), H), U(ae, G, W, X);
                      }
                    }
                  }, L = function(Y, Z, W) {
                    for (var X = 0, ee = 0, re = 0; re < W.length; re++) {
                      var V = W[re], G = I[V.data("source")], H = I[V.data("target")];
                      if (G && H && G !== H && G.getEdgesBetween(H).length == 0) {
                        var K = Z.add(Y.newEdge(), G, H);
                        K.id = V.id(), K.idealLength = C(w.idealEdgeLength, V), K.edgeElasticity = C(w.edgeElasticity, V), X += K.idealLength, ee++;
                      }
                    }
                    w.idealEdgeLength != null && (ee > 0 ? g.DEFAULT_EDGE_LENGTH = y.DEFAULT_EDGE_LENGTH = X / ee : E(w.idealEdgeLength) ? g.DEFAULT_EDGE_LENGTH = y.DEFAULT_EDGE_LENGTH = 50 : g.DEFAULT_EDGE_LENGTH = y.DEFAULT_EDGE_LENGTH = w.idealEdgeLength, g.MIN_REPULSION_DIST = y.MIN_REPULSION_DIST = y.DEFAULT_EDGE_LENGTH / 10, g.DEFAULT_RADIAL_SEPARATION = y.DEFAULT_EDGE_LENGTH);
                  }, z = function(Y, Z) {
                    Z.fixedNodeConstraint && (Y.constraints.fixedNodeConstraint = Z.fixedNodeConstraint), Z.alignmentConstraint && (Y.constraints.alignmentConstraint = Z.alignmentConstraint), Z.relativePlacementConstraint && (Y.constraints.relativePlacementConstraint = Z.relativePlacementConstraint);
                  };
                  w.nestingFactor != null && (g.PER_LEVEL_IDEAL_EDGE_LENGTH_FACTOR = y.PER_LEVEL_IDEAL_EDGE_LENGTH_FACTOR = w.nestingFactor), w.gravity != null && (g.DEFAULT_GRAVITY_STRENGTH = y.DEFAULT_GRAVITY_STRENGTH = w.gravity), w.numIter != null && (g.MAX_ITERATIONS = y.MAX_ITERATIONS = w.numIter), w.gravityRange != null && (g.DEFAULT_GRAVITY_RANGE_FACTOR = y.DEFAULT_GRAVITY_RANGE_FACTOR = w.gravityRange), w.gravityCompound != null && (g.DEFAULT_COMPOUND_GRAVITY_STRENGTH = y.DEFAULT_COMPOUND_GRAVITY_STRENGTH = w.gravityCompound), w.gravityRangeCompound != null && (g.DEFAULT_COMPOUND_GRAVITY_RANGE_FACTOR = y.DEFAULT_COMPOUND_GRAVITY_RANGE_FACTOR = w.gravityRangeCompound), w.initialEnergyOnIncremental != null && (g.DEFAULT_COOLING_FACTOR_INCREMENTAL = y.DEFAULT_COOLING_FACTOR_INCREMENTAL = w.initialEnergyOnIncremental), w.tilingCompareBy != null && (g.TILING_COMPARE_BY = w.tilingCompareBy), w.quality == "proof" ? p.QUALITY = 2 : p.QUALITY = 0, g.NODE_DIMENSIONS_INCLUDE_LABELS = y.NODE_DIMENSIONS_INCLUDE_LABELS = p.NODE_DIMENSIONS_INCLUDE_LABELS = w.nodeDimensionsIncludeLabels, g.DEFAULT_INCREMENTAL = y.DEFAULT_INCREMENTAL = p.DEFAULT_INCREMENTAL = !w.randomize, g.ANIMATE = y.ANIMATE = p.ANIMATE = w.animate, g.TILE = w.tile, g.TILING_PADDING_VERTICAL = typeof w.tilingPaddingVertical == "function" ? w.tilingPaddingVertical.call() : w.tilingPaddingVertical, g.TILING_PADDING_HORIZONTAL = typeof w.tilingPaddingHorizontal == "function" ? w.tilingPaddingHorizontal.call() : w.tilingPaddingHorizontal, g.DEFAULT_INCREMENTAL = y.DEFAULT_INCREMENTAL = p.DEFAULT_INCREMENTAL = !0, g.PURE_INCREMENTAL = !w.randomize, p.DEFAULT_UNIFORM_LEAF_NODE_SIZES = w.uniformNodeDimensions, w.step == "transformed" && (g.TRANSFORM_ON_CONSTRAINT_HANDLING = !0, g.ENFORCE_CONSTRAINTS = !1, g.APPLY_LAYOUT = !1), w.step == "enforced" && (g.TRANSFORM_ON_CONSTRAINT_HANDLING = !1, g.ENFORCE_CONSTRAINTS = !0, g.APPLY_LAYOUT = !1), w.step == "cose" && (g.TRANSFORM_ON_CONSTRAINT_HANDLING = !1, g.ENFORCE_CONSTRAINTS = !1, g.APPLY_LAYOUT = !0), w.step == "all" && (w.randomize ? g.TRANSFORM_ON_CONSTRAINT_HANDLING = !0 : g.TRANSFORM_ON_CONSTRAINT_HANDLING = !1, g.ENFORCE_CONSTRAINTS = !0, g.APPLY_LAYOUT = !0), w.fixedNodeConstraint || w.alignmentConstraint || w.relativePlacementConstraint ? g.TREE_REDUCTION_ON_INCREMENTAL = !1 : g.TREE_REDUCTION_ON_INCREMENTAL = !0;
                  var F = new v(), k = F.newGraphManager();
                  return D(k.addRoot(), f.getTopMostNodes(M), F, w), L(F, k, O), z(F, w), F.runLayout(), I;
                };
                s.exports = { coseLayout: b };
              })
            ),
            /***/
            212: (
              /***/
              ((s, l, u) => {
                var f = /* @__PURE__ */ (function() {
                  function w(x, S) {
                    for (var T = 0; T < S.length; T++) {
                      var M = S[T];
                      M.enumerable = M.enumerable || !1, M.configurable = !0, "value" in M && (M.writable = !0), Object.defineProperty(x, M.key, M);
                    }
                  }
                  return function(x, S, T) {
                    return S && w(x.prototype, S), T && w(x, T), x;
                  };
                })();
                function v(w, x) {
                  if (!(w instanceof x))
                    throw new TypeError("Cannot call a class as a function");
                }
                var d = u(658), h = u(548), c = u(657), p = c.spectralLayout, y = u(816), g = y.coseLayout, b = Object.freeze({
                  // 'draft', 'default' or 'proof' 
                  // - 'draft' only applies spectral layout 
                  // - 'default' improves the quality with subsequent CoSE layout (fast cooling rate)
                  // - 'proof' improves the quality with subsequent CoSE layout (slow cooling rate) 
                  quality: "default",
                  // Use random node positions at beginning of layout
                  // if this is set to false, then quality option must be "proof"
                  randomize: !0,
                  // Whether or not to animate the layout
                  animate: !0,
                  // Duration of animation in ms, if enabled
                  animationDuration: 1e3,
                  // Easing of animation, if enabled
                  animationEasing: void 0,
                  // Fit the viewport to the repositioned nodes
                  fit: !0,
                  // Padding around layout
                  padding: 30,
                  // Whether to include labels in node dimensions. Valid in "proof" quality
                  nodeDimensionsIncludeLabels: !1,
                  // Whether or not simple nodes (non-compound nodes) are of uniform dimensions
                  uniformNodeDimensions: !1,
                  // Whether to pack disconnected components - valid only if randomize: true
                  packComponents: !0,
                  // Layout step - all, transformed, enforced, cose - for debug purpose only
                  step: "all",
                  /* spectral layout options */
                  // False for random, true for greedy
                  samplingType: !0,
                  // Sample size to construct distance matrix
                  sampleSize: 25,
                  // Separation amount between nodes
                  nodeSeparation: 75,
                  // Power iteration tolerance
                  piTol: 1e-7,
                  /* CoSE layout options */
                  // Node repulsion (non overlapping) multiplier
                  nodeRepulsion: function(x) {
                    return 4500;
                  },
                  // Ideal edge (non nested) length
                  idealEdgeLength: function(x) {
                    return 50;
                  },
                  // Divisor to compute edge forces
                  edgeElasticity: function(x) {
                    return 0.45;
                  },
                  // Nesting factor (multiplier) to compute ideal edge length for nested edges
                  nestingFactor: 0.1,
                  // Gravity force (constant)
                  gravity: 0.25,
                  // Maximum number of iterations to perform
                  numIter: 2500,
                  // For enabling tiling
                  tile: !0,
                  // The function that specifies the criteria for comparing nodes while sorting them during tiling operation.
                  // Takes the node id as a parameter and the default tiling operation is perfomed when this option is not set.
                  tilingCompareBy: void 0,
                  // Represents the amount of the vertical space to put between the zero degree members during the tiling operation(can also be a function)
                  tilingPaddingVertical: 10,
                  // Represents the amount of the horizontal space to put between the zero degree members during the tiling operation(can also be a function)
                  tilingPaddingHorizontal: 10,
                  // Gravity range (constant) for compounds
                  gravityRangeCompound: 1.5,
                  // Gravity force (constant) for compounds
                  gravityCompound: 1,
                  // Gravity range (constant)
                  gravityRange: 3.8,
                  // Initial cooling factor for incremental layout  
                  initialEnergyOnIncremental: 0.3,
                  /* constraint options */
                  // Fix required nodes to predefined positions
                  // [{nodeId: 'n1', position: {x: 100, y: 200}, {...}]
                  fixedNodeConstraint: void 0,
                  // Align required nodes in vertical/horizontal direction
                  // {vertical: [['n1', 'n2')], ['n3', 'n4']], horizontal: ['n2', 'n4']}
                  alignmentConstraint: void 0,
                  // Place two nodes relatively in vertical/horizontal direction 
                  // [{top: 'n1', bottom: 'n2', gap: 100}, {left: 'n3', right: 'n4', gap: 75}]
                  relativePlacementConstraint: void 0,
                  /* layout event callbacks */
                  ready: function() {
                  },
                  // on layoutready
                  stop: function() {
                  }
                  // on layoutstop
                }), m = (function() {
                  function w(x) {
                    v(this, w), this.options = d({}, b, x);
                  }
                  return f(w, [{
                    key: "run",
                    value: function() {
                      var S = this, T = this.options, M = T.cy, O = T.eles, P = [], B = [], R = void 0, I = [];
                      T.fixedNodeConstraint && (!Array.isArray(T.fixedNodeConstraint) || T.fixedNodeConstraint.length == 0) && (T.fixedNodeConstraint = void 0), T.alignmentConstraint && (T.alignmentConstraint.vertical && (!Array.isArray(T.alignmentConstraint.vertical) || T.alignmentConstraint.vertical.length == 0) && (T.alignmentConstraint.vertical = void 0), T.alignmentConstraint.horizontal && (!Array.isArray(T.alignmentConstraint.horizontal) || T.alignmentConstraint.horizontal.length == 0) && (T.alignmentConstraint.horizontal = void 0)), T.relativePlacementConstraint && (!Array.isArray(T.relativePlacementConstraint) || T.relativePlacementConstraint.length == 0) && (T.relativePlacementConstraint = void 0);
                      var E = T.fixedNodeConstraint || T.alignmentConstraint || T.relativePlacementConstraint;
                      E && (T.tile = !1, T.packComponents = !1);
                      var C = void 0, A = !1;
                      if (M.layoutUtilities && T.packComponents && (C = M.layoutUtilities("get"), C || (C = M.layoutUtilities()), A = !0), O.nodes().length > 0)
                        if (A) {
                          var z = h.getTopMostNodes(T.eles.nodes());
                          if (R = h.connectComponents(M, T.eles, z), R.forEach(function(pe) {
                            var le = pe.boundingBox();
                            I.push({ x: le.x1 + le.w / 2, y: le.y1 + le.h / 2 });
                          }), T.randomize && R.forEach(function(pe) {
                            T.eles = pe, P.push(p(T));
                          }), T.quality == "default" || T.quality == "proof") {
                            var F = M.collection();
                            if (T.tile) {
                              var k = /* @__PURE__ */ new Map(), U = [], Y = [], Z = 0, W = { nodeIndexes: k, xCoords: U, yCoords: Y }, X = [];
                              if (R.forEach(function(pe, le) {
                                pe.edges().length == 0 && (pe.nodes().forEach(function(ve, ue) {
                                  F.merge(pe.nodes()[ue]), ve.isParent() || (W.nodeIndexes.set(pe.nodes()[ue].id(), Z++), W.xCoords.push(pe.nodes()[0].position().x), W.yCoords.push(pe.nodes()[0].position().y));
                                }), X.push(le));
                              }), F.length > 1) {
                                var ee = F.boundingBox();
                                I.push({ x: ee.x1 + ee.w / 2, y: ee.y1 + ee.h / 2 }), R.push(F), P.push(W);
                                for (var re = X.length - 1; re >= 0; re--)
                                  R.splice(X[re], 1), P.splice(X[re], 1), I.splice(X[re], 1);
                              }
                            }
                            R.forEach(function(pe, le) {
                              T.eles = pe, B.push(g(T, P[le])), h.relocateComponent(I[le], B[le], T);
                            });
                          } else
                            R.forEach(function(pe, le) {
                              h.relocateComponent(I[le], P[le], T);
                            });
                          var V = /* @__PURE__ */ new Set();
                          if (R.length > 1) {
                            var G = [], H = O.filter(function(pe) {
                              return pe.css("display") == "none";
                            });
                            R.forEach(function(pe, le) {
                              var ve = void 0;
                              if (T.quality == "draft" && (ve = P[le].nodeIndexes), pe.nodes().not(H).length > 0) {
                                var ue = {};
                                ue.edges = [], ue.nodes = [];
                                var ye = void 0;
                                pe.nodes().not(H).forEach(function(we) {
                                  if (T.quality == "draft")
                                    if (!we.isParent())
                                      ye = ve.get(we.id()), ue.nodes.push({ x: P[le].xCoords[ye] - we.boundingbox().w / 2, y: P[le].yCoords[ye] - we.boundingbox().h / 2, width: we.boundingbox().w, height: we.boundingbox().h });
                                    else {
                                      var be = h.calcBoundingBox(we, P[le].xCoords, P[le].yCoords, ve);
                                      ue.nodes.push({ x: be.topLeftX, y: be.topLeftY, width: be.width, height: be.height });
                                    }
                                  else
                                    B[le][we.id()] && ue.nodes.push({ x: B[le][we.id()].getLeft(), y: B[le][we.id()].getTop(), width: B[le][we.id()].getWidth(), height: B[le][we.id()].getHeight() });
                                }), pe.edges().forEach(function(we) {
                                  var be = we.source(), Ce = we.target();
                                  if (be.css("display") != "none" && Ce.css("display") != "none")
                                    if (T.quality == "draft") {
                                      var Le = ve.get(be.id()), Be = ve.get(Ce.id()), Ve = [], ze = [];
                                      if (be.isParent()) {
                                        var Fe = h.calcBoundingBox(be, P[le].xCoords, P[le].yCoords, ve);
                                        Ve.push(Fe.topLeftX + Fe.width / 2), Ve.push(Fe.topLeftY + Fe.height / 2);
                                      } else
                                        Ve.push(P[le].xCoords[Le]), Ve.push(P[le].yCoords[Le]);
                                      if (Ce.isParent()) {
                                        var Re = h.calcBoundingBox(Ce, P[le].xCoords, P[le].yCoords, ve);
                                        ze.push(Re.topLeftX + Re.width / 2), ze.push(Re.topLeftY + Re.height / 2);
                                      } else
                                        ze.push(P[le].xCoords[Be]), ze.push(P[le].yCoords[Be]);
                                      ue.edges.push({ startX: Ve[0], startY: Ve[1], endX: ze[0], endY: ze[1] });
                                    } else
                                      B[le][be.id()] && B[le][Ce.id()] && ue.edges.push({ startX: B[le][be.id()].getCenterX(), startY: B[le][be.id()].getCenterY(), endX: B[le][Ce.id()].getCenterX(), endY: B[le][Ce.id()].getCenterY() });
                                }), ue.nodes.length > 0 && (G.push(ue), V.add(le));
                              }
                            });
                            var K = C.packComponents(G, T.randomize).shifts;
                            if (T.quality == "draft")
                              P.forEach(function(pe, le) {
                                var ve = pe.xCoords.map(function(ye) {
                                  return ye + K[le].dx;
                                }), ue = pe.yCoords.map(function(ye) {
                                  return ye + K[le].dy;
                                });
                                pe.xCoords = ve, pe.yCoords = ue;
                              });
                            else {
                              var te = 0;
                              V.forEach(function(pe) {
                                Object.keys(B[pe]).forEach(function(le) {
                                  var ve = B[pe][le];
                                  ve.setCenter(ve.getCenterX() + K[te].dx, ve.getCenterY() + K[te].dy);
                                }), te++;
                              });
                            }
                          }
                        } else {
                          var D = T.eles.boundingBox();
                          if (I.push({ x: D.x1 + D.w / 2, y: D.y1 + D.h / 2 }), T.randomize) {
                            var L = p(T);
                            P.push(L);
                          }
                          T.quality == "default" || T.quality == "proof" ? (B.push(g(T, P[0])), h.relocateComponent(I[0], B[0], T)) : h.relocateComponent(I[0], P[0], T);
                        }
                      var ae = function(le, ve) {
                        if (T.quality == "default" || T.quality == "proof") {
                          typeof le == "number" && (le = ve);
                          var ue = void 0, ye = void 0, we = le.data("id");
                          return B.forEach(function(Ce) {
                            we in Ce && (ue = { x: Ce[we].getRect().getCenterX(), y: Ce[we].getRect().getCenterY() }, ye = Ce[we]);
                          }), T.nodeDimensionsIncludeLabels && (ye.labelWidth && (ye.labelPosHorizontal == "left" ? ue.x += ye.labelWidth / 2 : ye.labelPosHorizontal == "right" && (ue.x -= ye.labelWidth / 2)), ye.labelHeight && (ye.labelPosVertical == "top" ? ue.y += ye.labelHeight / 2 : ye.labelPosVertical == "bottom" && (ue.y -= ye.labelHeight / 2))), ue == null && (ue = { x: le.position("x"), y: le.position("y") }), {
                            x: ue.x,
                            y: ue.y
                          };
                        } else {
                          var be = void 0;
                          return P.forEach(function(Ce) {
                            var Le = Ce.nodeIndexes.get(le.id());
                            Le != null && (be = { x: Ce.xCoords[Le], y: Ce.yCoords[Le] });
                          }), be == null && (be = { x: le.position("x"), y: le.position("y") }), {
                            x: be.x,
                            y: be.y
                          };
                        }
                      };
                      if (T.quality == "default" || T.quality == "proof" || T.randomize) {
                        var me = h.calcParentsWithoutChildren(M, O), Ae = O.filter(function(pe) {
                          return pe.css("display") == "none";
                        });
                        T.eles = O.not(Ae), O.nodes().not(":parent").not(Ae).layoutPositions(S, T, ae), me.length > 0 && me.forEach(function(pe) {
                          pe.position(ae(pe));
                        });
                      } else
                        console.log("If randomize option is set to false, then quality option must be 'default' or 'proof'.");
                    }
                  }]), w;
                })();
                s.exports = m;
              })
            ),
            /***/
            657: (
              /***/
              ((s, l, u) => {
                var f = u(548), v = u(140).layoutBase.Matrix, d = u(140).layoutBase.SVD, h = function(p) {
                  var y = p.cy, g = p.eles, b = g.nodes(), m = g.nodes(":parent"), w = /* @__PURE__ */ new Map(), x = /* @__PURE__ */ new Map(), S = /* @__PURE__ */ new Map(), T = [], M = [], O = [], P = [], B = [], R = [], I = [], E = [], C = void 0, A = 1e8, D = 1e-9, L = p.piTol, z = p.samplingType, F = p.nodeSeparation, k = void 0, U = function() {
                    for (var ie = 0, $ = 0, N = !1; $ < k; ) {
                      ie = Math.floor(Math.random() * C), N = !1;
                      for (var q = 0; q < $; q++)
                        if (P[q] == ie) {
                          N = !0;
                          break;
                        }
                      if (!N)
                        P[$] = ie, $++;
                      else
                        continue;
                    }
                  }, Y = function(ie, $, N) {
                    for (var q = [], _ = 0, Q = 0, J = 0, oe = void 0, j = [], fe = 0, he = 1, ce = 0; ce < C; ce++)
                      j[ce] = A;
                    for (q[Q] = ie, j[ie] = 0; Q >= _; ) {
                      J = q[_++];
                      for (var Me = T[J], ge = 0; ge < Me.length; ge++)
                        oe = x.get(Me[ge]), j[oe] == A && (j[oe] = j[J] + 1, q[++Q] = oe);
                      R[J][$] = j[J] * F;
                    }
                    if (N) {
                      for (var se = 0; se < C; se++)
                        R[se][$] < B[se] && (B[se] = R[se][$]);
                      for (var Ee = 0; Ee < C; Ee++)
                        B[Ee] > fe && (fe = B[Ee], he = Ee);
                    }
                    return he;
                  }, Z = function(ie) {
                    var $ = void 0;
                    if (ie) {
                      $ = Math.floor(Math.random() * C);
                      for (var q = 0; q < C; q++)
                        B[q] = A;
                      for (var _ = 0; _ < k; _++)
                        P[_] = $, $ = Y($, _, ie);
                    } else {
                      U();
                      for (var N = 0; N < k; N++)
                        Y(P[N], N, ie);
                    }
                    for (var Q = 0; Q < C; Q++)
                      for (var J = 0; J < k; J++)
                        R[Q][J] *= R[Q][J];
                    for (var oe = 0; oe < k; oe++)
                      I[oe] = [];
                    for (var j = 0; j < k; j++)
                      for (var fe = 0; fe < k; fe++)
                        I[j][fe] = R[P[fe]][j];
                  }, W = function() {
                    for (var ie = d.svd(I), $ = ie.S, N = ie.U, q = ie.V, _ = $[0] * $[0] * $[0], Q = [], J = 0; J < k; J++) {
                      Q[J] = [];
                      for (var oe = 0; oe < k; oe++)
                        Q[J][oe] = 0, J == oe && (Q[J][oe] = $[J] / ($[J] * $[J] + _ / ($[J] * $[J])));
                    }
                    E = v.multMat(v.multMat(q, Q), v.transpose(N));
                  }, X = function() {
                    for (var ie = void 0, $ = void 0, N = [], q = [], _ = [], Q = [], J = 0; J < C; J++)
                      N[J] = Math.random(), q[J] = Math.random();
                    N = v.normalize(N), q = v.normalize(q);
                    for (var oe = D, j = D, fe = void 0; ; ) {
                      for (var he = 0; he < C; he++)
                        _[he] = N[he];
                      if (N = v.multGamma(v.multL(v.multGamma(_), R, E)), ie = v.dotProduct(_, N), N = v.normalize(N), oe = v.dotProduct(_, N), fe = Math.abs(oe / j), fe <= 1 + L && fe >= 1)
                        break;
                      j = oe;
                    }
                    for (var ce = 0; ce < C; ce++)
                      _[ce] = N[ce];
                    for (j = D; ; ) {
                      for (var Me = 0; Me < C; Me++)
                        Q[Me] = q[Me];
                      if (Q = v.minusOp(Q, v.multCons(_, v.dotProduct(_, Q))), q = v.multGamma(v.multL(v.multGamma(Q), R, E)), $ = v.dotProduct(Q, q), q = v.normalize(q), oe = v.dotProduct(Q, q), fe = Math.abs(oe / j), fe <= 1 + L && fe >= 1)
                        break;
                      j = oe;
                    }
                    for (var ge = 0; ge < C; ge++)
                      Q[ge] = q[ge];
                    M = v.multCons(_, Math.sqrt(Math.abs(ie))), O = v.multCons(Q, Math.sqrt(Math.abs($)));
                  };
                  f.connectComponents(y, g, f.getTopMostNodes(b), w), m.forEach(function(ne) {
                    f.connectComponents(y, g, f.getTopMostNodes(ne.descendants().intersection(g)), w);
                  });
                  for (var ee = 0, re = 0; re < b.length; re++)
                    b[re].isParent() || x.set(b[re].id(), ee++);
                  var V = !0, G = !1, H = void 0;
                  try {
                    for (var K = w.keys()[Symbol.iterator](), te; !(V = (te = K.next()).done); V = !0) {
                      var ae = te.value;
                      x.set(ae, ee++);
                    }
                  } catch (ne) {
                    G = !0, H = ne;
                  } finally {
                    try {
                      !V && K.return && K.return();
                    } finally {
                      if (G)
                        throw H;
                    }
                  }
                  for (var me = 0; me < x.size; me++)
                    T[me] = [];
                  m.forEach(function(ne) {
                    for (var ie = ne.children().intersection(g); ie.nodes(":childless").length == 0; )
                      ie = ie.nodes()[0].children().intersection(g);
                    var $ = 0, N = ie.nodes(":childless")[0].connectedEdges().length;
                    ie.nodes(":childless").forEach(function(q, _) {
                      q.connectedEdges().length < N && (N = q.connectedEdges().length, $ = _);
                    }), S.set(ne.id(), ie.nodes(":childless")[$].id());
                  }), b.forEach(function(ne) {
                    var ie = void 0;
                    ne.isParent() ? ie = x.get(S.get(ne.id())) : ie = x.get(ne.id()), ne.neighborhood().nodes().forEach(function($) {
                      g.intersection(ne.edgesWith($)).length > 0 && ($.isParent() ? T[ie].push(S.get($.id())) : T[ie].push($.id()));
                    });
                  });
                  var Ae = function(ie) {
                    var $ = x.get(ie), N = void 0;
                    w.get(ie).forEach(function(q) {
                      y.getElementById(q).isParent() ? N = S.get(q) : N = q, T[$].push(N), T[x.get(N)].push(ie);
                    });
                  }, pe = !0, le = !1, ve = void 0;
                  try {
                    for (var ue = w.keys()[Symbol.iterator](), ye; !(pe = (ye = ue.next()).done); pe = !0) {
                      var we = ye.value;
                      Ae(we);
                    }
                  } catch (ne) {
                    le = !0, ve = ne;
                  } finally {
                    try {
                      !pe && ue.return && ue.return();
                    } finally {
                      if (le)
                        throw ve;
                    }
                  }
                  C = x.size;
                  var be = void 0;
                  if (C > 2) {
                    k = C < p.sampleSize ? C : p.sampleSize;
                    for (var Ce = 0; Ce < C; Ce++)
                      R[Ce] = [];
                    for (var Le = 0; Le < k; Le++)
                      E[Le] = [];
                    return p.quality == "draft" || p.step == "all" ? (Z(z), W(), X(), be = { nodeIndexes: x, xCoords: M, yCoords: O }) : (x.forEach(function(ne, ie) {
                      M.push(y.getElementById(ie).position("x")), O.push(y.getElementById(ie).position("y"));
                    }), be = { nodeIndexes: x, xCoords: M, yCoords: O }), be;
                  } else {
                    var Be = x.keys(), Ve = y.getElementById(Be.next().value), ze = Ve.position(), Fe = Ve.outerWidth();
                    if (M.push(ze.x), O.push(ze.y), C == 2) {
                      var Re = y.getElementById(Be.next().value), Se = Re.outerWidth();
                      M.push(ze.x + Fe / 2 + Se / 2 + p.idealEdgeLength), O.push(ze.y);
                    }
                    return be = { nodeIndexes: x, xCoords: M, yCoords: O }, be;
                  }
                };
                s.exports = { spectralLayout: h };
              })
            ),
            /***/
            579: (
              /***/
              ((s, l, u) => {
                var f = u(212), v = function(h) {
                  h && h("layout", "fcose", f);
                };
                typeof cytoscape < "u" && v(cytoscape), s.exports = v;
              })
            ),
            /***/
            140: (
              /***/
              ((s) => {
                s.exports = r;
              })
            )
            /******/
          }, n = {};
          function i(s) {
            var l = n[s];
            if (l !== void 0)
              return l.exports;
            var u = n[s] = {
              /******/
              // no module.id needed
              /******/
              // no module.loaded needed
              /******/
              exports: {}
              /******/
            };
            return a[s](u, u.exports, i), u.exports;
          }
          var o = i(579);
          return o;
        })()
      );
    });
  })(Bn)), Bn.exports;
}
var c0 = h0();
const d0 = /* @__PURE__ */ o0(c0);
Kr.use(d0);
const p0 = "3.35.1";
export {
  p0 as CYTOSCAPE_VERSION,
  Kr as cytoscape,
  Kr as default
};
