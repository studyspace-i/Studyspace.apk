/* Study Space — turns the text lines read from an Aadhaar card (front / back) into form fields.
 *   AadhaarParse.front(lines) -> { number, valid, name, dob, yob, gender, careOf:{rel,name}|null }
 *   AadhaarParse.back(lines)  -> { careOf:{rel,name}|null, address, city, district, state, pincode, raw, number }
 * `lines` = [{text, y, x}] top -> bottom (or plain strings). Works with English text only (Hindi / other scripts are ignored).
 */
(function (root) {
  "use strict";

  var D = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
  var P = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
  function verhoeff(n) { var c = 0, a = String(n).split("").reverse(); for (var i = 0; i < a.length; i++) c = D[c][P[i % 8][+a[i]]]; return c === 0; }
  function valid(n) { return /^[2-9]\d{11}$/.test(n) && verhoeff(n); }

  function T(l) { return typeof l === "string" ? l : String(l && l.text || ""); }
  function ascii(s) { return s.replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim(); }
  /** a line is "English" when most of its letters are plain A-Z */
  function isEnglish(s) {
    var letters = s.replace(/[\s\d\W_]/g, "").length, all = s.replace(/[\s\d]/g, "").length;
    return all > 0 && letters / all >= 0.8 && letters >= 2;
  }
  function title(s) {
    return s.toLowerCase().replace(/(^|[\s.'-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }).replace(/\s+/g, " ").trim();
  }
  var STOP = /(government|govt|india|aadhaar|aadhar|unique|identification|authority|uidai|www\.|help@|dob|date of birth|year of birth|birth|male|female|transgender|address|download|issue|enrol|vid\b|virtual|proof|citizenship|verify|offline|xml|qr|scan|signature|digitally|1947|1800|mera)/i;

  // ---------- number ----------
  function findNumber(lines) {
    // tier 3 = printed as 4-4-4 on one line (trusted) ; tier 2 = 12 digits inside one line ; tier 1 = digits joined across lines (last resort)
    var cands = [];
    function push(s, tier) { if (/^\d{12}$/.test(s)) cands.push({ n: s, score: tier * 100 }); }
    var fix = function (t) { return t.replace(/[Oo]/g, "0").replace(/[Il|]/g, "1").replace(/S/g, "5").replace(/[^0-9 ]/g, ""); };
    var usable = lines.filter(function (l) { return !/\bvid\b|virtual/i.test(ascii(T(l))); });
    usable.forEach(function (l) {
      var t = fix(ascii(T(l))).replace(/\s+/g, " ").trim();
      if (t.replace(/\s/g, "").length > 12 && /\bvid\b/i.test(T(l))) return;
      (t.match(/(?:^|\s)\d{4}\s\d{4}\s\d{4}(?=\s|$)/g) || []).forEach(function (x) { push(x.replace(/\s/g, ""), 3); });
      var flat = t.replace(/\s/g, ""); if (flat.length >= 12 && flat.length <= 14) for (var i = 0; i + 12 <= flat.length; i++) push(flat.slice(i, i + 12), 2);
    });
    if (!cands.length) {
      var all = usable.map(function (l) { return fix(ascii(T(l))).replace(/\s/g, ""); }).join("");
      for (var j = 0; j + 12 <= all.length; j++) push(all.slice(j, j + 12), 1);
    }
    cands = cands.filter(function (c) { return c.score >= 200 || valid(c.n); });      // joined-across-lines guesses only when the checksum agrees
    cands.forEach(function (c) { if (valid(c.n)) c.score += 10; else if (/^[2-9]/.test(c.n)) c.score += 1; });
    cands.sort(function (a, b) { return b.score - a.score; });
    return { number: cands[0] ? cands[0].n : "", valid: cands[0] ? valid(cands[0].n) : false, candidates: cands.map(function (c) { return c.n; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).slice(0, 5) };
  }

  var REL = /\b([SDWCH])\s*\/\s*O\b\.?\s*[:.\-,]?\s*/i;
  function careOfFrom(text) {
    var m = REL.exec(text); if (!m) return null;
    var rest = text.slice(m.index + m[0].length), name = rest.split(/[,;\n]|\s{2,}|\b(?:house|h\.?no|flat|village|vill|vtc|post|po|p\.o|dist|district|near|at)\b/i)[0].replace(/[^A-Za-z .'-]/g, " ").replace(/\s+/g, " ").trim();
    if (name.length < 2) return null;
    return { rel: m[1].toUpperCase() + "/O", name: title(name) };
  }

  // ---------- front ----------
  function front(lines) {
    var out = { number: "", valid: false, name: "", dob: "", yob: "", gender: "", careOf: null, candidates: [] };
    var n = findNumber(lines); out.number = n.number; out.valid = n.valid; out.candidates = n.candidates;
    var txt = lines.map(function (l) { return ascii(T(l)); });
    var dobIdx = -1;
    txt.forEach(function (t, i) {
      var m = t.match(/(\d{2})\s*[\/\-.]\s*(\d{2})\s*[\/\-.]\s*(\d{4})/);
      if (m && dobIdx < 0) { out.dob = m[1] + "/" + m[2] + "/" + m[3]; dobIdx = i; }
      var y = t.match(/year of birth\s*[:\-]?\s*(\d{4})/i); if (y && dobIdx < 0) { out.yob = y[1]; dobIdx = i; }
      if (!out.gender) { if (/\bfemale\b/i.test(t)) out.gender = "Female"; else if (/\bmale\b/i.test(t)) out.gender = "Male"; else if (/\btransgender\b/i.test(t)) out.gender = "Transgender"; }
      if (!out.careOf) out.careOf = careOfFrom(t);
    });
    if (dobIdx > 0) {                                          // the English name is the nearest clean English line above the DOB
      for (var i = dobIdx - 1; i >= Math.max(0, dobIdx - 4); i--) {
        var t = txt[i].replace(/[^A-Za-z .'-]/g, " ").replace(/\s+/g, " ").trim();
        if (isEnglish(txt[i]) && !STOP.test(t) && !REL.test(txt[i]) && t.length >= 3) { out.name = title(t); break; }
      }
    }
    return out;
  }

  // ---------- back ----------
  var GEO = function () { return root.IndiaGeo || null; };
  var PINS = function () { return root.IndiaPins || null; };
  var norm = function (s) { return String(s).toLowerCase().replace(/\(.*?\)/g, " ").replace(/[^a-z]/g, ""); };

  function back(lines) {
    var out = { careOf: null, address: "", city: "", district: "", state: "", pincode: "", raw: "", number: "" };
    var n = findNumber(lines); out.number = n.valid ? n.number : "";
    var txt = lines.map(function (l) { return ascii(T(l)); });
    // 1) keep the English address lines (from "Address" / "S/O" until the footer)
    var start = -1;
    txt.forEach(function (t, i) { if (start < 0 && (/\baddress\b/i.test(t) || REL.test(t))) start = i; });
    if (start < 0) {                                           // some cards have no "Address" word: first English line with a comma
      txt.forEach(function (t, i) { if (start < 0 && isEnglish(t) && t.indexOf(",") > -1 && !STOP.test(t)) start = i; });
    }
    var parts = [];
    for (var i = Math.max(0, start); i < txt.length && start >= 0; i++) {
      var t = txt[i];
      if (/(uidai|\bwww\b|help@|1947|1800|aadhaar is|proof of|verify|download|\bvid\b)/i.test(t)) { if (parts.length) break; else continue; }
      if (/^\d{4}\s?\d{4}\s?\d{4}$/.test(t.replace(/[Oo]/g, "0"))) continue;      // the number printed on the back
      if (!isEnglish(t) && !/\d{6}/.test(t)) continue;                             // Hindi / regional lines
      parts.push(t);
    }
    var raw = parts.join(", ").replace(/\baddress\b\s*[:\-]?/i, "").replace(/,\s*,/g, ",").replace(/\s+,/g, ",").trim();
    raw = raw.replace(/^[,\s]+|[,\s]+$/g, ""); out.raw = raw;
    if (!raw) return out;

    // 2) pincode (last 6-digit group) -> state / district from India Post data
    var pm = raw.match(/\b(\d{3})\s?(\d{3})\b(?!.*\b\d{6}\b)/); if (pm) out.pincode = pm[1] + pm[2];
    var pins = PINS(), geo = GEO();
    if (out.pincode && pins) { var r = pins.reverse(out.pincode); if (r) { out.state = r.state; out.district = r.district; } }

    // 3) labelled parts (newer cards): VTC / PO / District / State
    var lab = function (re) { var m = raw.match(re); return m ? m[1].replace(/[^A-Za-z .()'-]/g, " ").replace(/\s+/g, " ").trim() : ""; };
    var vtc = lab(/\bVTC\s*[:\-]?\s*([^,]+)/i), po = lab(/\bP\.?\s?O\b\.?\s*[:\-]\s*([^,]+)/i);
    var dLab = lab(/\bDist(?:rict)?\b\.?\s*[:\-]?\s*([^,]+)/i), sLab = lab(/\bState\s*[:\-]?\s*([^,]+)/i);
    out.careOf = careOfFrom(raw);

    // 4) state / district by name when the pincode did not settle it
    if (geo) {
      var hay = norm(raw.replace(/\b\d{6}\b/g, " "));
      if (!out.state) {
        var cand = (sLab ? [sLab] : []).concat(geo.states);
        for (var a = 0; a < cand.length && !out.state; a++) if (norm(cand[a]) && hay.indexOf(norm(cand[a])) > -1) out.state = geo.states.filter(function (s) { return norm(s) === norm(cand[a]) || hay.indexOf(norm(s)) > -1 && norm(s) === norm(cand[a]); })[0] || cand[a];
        if (out.state && geo.states.indexOf(out.state) < 0) out.state = "";
      }
      if (out.state && !out.district) {
        var best = "", ds = geo.districts(out.state);
        if (dLab) ds.forEach(function (d) { if (norm(d) === norm(dLab) || norm(d).indexOf(norm(dLab)) === 0) best = d; });
        if (!best) ds.forEach(function (d) { var nd = norm(d); if (nd.length > 3 && hay.indexOf(nd) > -1 && nd.length > norm(best).length) best = d; });
        out.district = best;
      }
    }

    // 5) address line = text without care-of, district, state, pincode and labels; city = VTC / PO / village
    var a2 = raw.replace(REL, function (m) { return m; });
    var tokens = a2.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    var drop = function (tk) {
      var l = norm(tk.replace(/^(dist(rict)?|state|vtc|po|p\.o|pin\s*code|pincode|pin|sub\s*district|village|vill|post|ps)\s*[:\-.]?\s*/i, ""));
      if (!l) return true;
      if (/^\d{6}$/.test(tk.replace(/\D/g, "")) && tk.replace(/\D/g, "").length === 6 && !/[a-z]{3}/i.test(tk.replace(/pin\s*code|pincode|pin/ig, ""))) return true;
      if (out.state && l === norm(out.state)) return true;
      if (out.district && (l === norm(out.district) || norm(out.district).indexOf(l) === 0 && l.length > 3)) return true;
      if (/^india$/i.test(tk)) return true;
      if (/^(dist(rict)?|state|pin\s*code|sub\s*district)\s*[:\-]/i.test(tk)) return true;
      return false;
    };
    var keep = [];
    tokens.forEach(function (tk, i) {
      if (i === 0 && REL.test(tk) && careOfFrom(tk)) {                   // "S/O: Ram Kumar" itself
        var rest = tk.replace(REL, "").replace(out.careOf ? new RegExp(out.careOf.name.replace(/\s+/g, "\\s+"), "i") : /$^/, "").trim(); if (rest.length > 3) keep.push(rest); return;
      }
      tk = tk.replace(/\b\d{3}\s?\d{3}\b/g, " ").replace(/\s+/g, " ").trim();          // a pincode that landed inside a word group
      if (!tk || /^(www|https?|help|gov|in|uidai|india)\b\.?$/i.test(tk)) return;       // footer scraps
      if (drop(tk)) return;
      keep.push(tk.replace(/^(vtc|p\.?\s?o\.?)\s*[:\-.]\s*/i, "").trim());
    });
    // OCR often repeats / splits words ("Dayal Bagh", "Dayal", "Bagh"): drop a piece when a longer piece already holds all its words
    var wordsOf = function (t) { return t.toLowerCase().split(/\s+/).filter(Boolean); };
    keep = keep.filter(function (v, i, a) {
      var w = wordsOf(v);
      return !a.some(function (o, j) { if (j === i) return false; var ow = wordsOf(o); return (ow.length > w.length || (ow.length === w.length && j < i)) && w.every(function (x) { return ow.indexOf(x) > -1; }); });
    });
    // a village name cut in two by OCR ("Kaushal", "pur") -> "Kaushalpur"
    var TAIL = /^(pur|pura|puri|garh|gadh|nagar|ganj|abad|wala|khera|kheda|pali|gaon|ganv|ka|ki|nai|pet|palli|halli|wadi|kot|bad|ram|dih|tola|chak)$/i;
    var merged = [];
    keep.forEach(function (v) {
      var last = merged.length - 1;
      if (last >= 0 && /^[A-Za-z]+$/.test(v) && v.length <= 5 && (TAIL.test(v) || /^[a-z]/.test(v)) && /^[A-Za-z]+$/.test(merged[last])) merged[last] = merged[last] + v.toLowerCase();
      else merged.push(v);
    });
    keep = merged;
    out.city = vtc || (po && !/^\d+$/.test(po) ? po : "");
    var HOUSE = /^(h\.?\s?no|house|flat|plot|ward|gali|street|st\.?|lane|road|rd|sector|block|near|opp|behind|room|door|\d)/i;
    if (!out.city) {                                                    // 1st choice: a labelled "Village X" / "Vill. X"
      for (var k = 0; k < keep.length && !out.city; k++) { var m2 = keep[k].match(/^(?:village|vill)\b\.?\s*[:\-]?\s*(.+)$/i); if (m2) { out.city = title(m2[1]); keep.splice(k, 1); } }
      for (var k2 = 0; k2 < keep.length && !out.city; k2++) { var m3 = keep[k2].match(/^(?:post|p\.?\s?o\.?)\b\.?\s*[:\-]?\s*(.+)$/i); if (m3) out.city = title(m3[1]); }
    }
    if (!out.city) {                                                    // 2nd choice: the first name right after "S/O: …" that is not a house / street
      for (var k3 = 0; k3 < keep.length; k3++) { if (keep[k3].length > 2 && !HOUSE.test(keep[k3])) { out.city = title(keep[k3]); keep.splice(k3, 1); break; } }
    }
    out.city = out.city ? title(out.city) : "";
    out.address = keep.filter(Boolean).join(", ").replace(/\s+/g, " ").trim();
    return out;
  }

  root.AadhaarParse = { front: front, back: back, findNumber: findNumber, verhoeff: verhoeff, valid: valid, title: title };
})(typeof window !== "undefined" ? window : globalThis);
