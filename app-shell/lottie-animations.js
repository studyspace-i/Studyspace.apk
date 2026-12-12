/* Study Space — Lottie Animation System
   Lightweight wrapper for dotLottie-web with pre-built animations.
   Adds delightful micro-interactions without heavy dependencies.
*/

(function () {
  "use strict";

  var Core = window.AppCore;
  var N = window.Native;

  // Embedded dotLottie-web minimal runtime (ESM-compatible)
  // In production, use: import { DotLottie } from '@lottiefiles/dotlottie-web'
  var LOTTIE = {
    _loaded: false,
    _queue: [],

    // Load dotLottie from CDN
    load: function () {
      if (LOTTIE._loaded) return Promise.resolve();
      if (window.DotLottie) { LOTTIE._loaded = true; return Promise.resolve(); }

      return new Promise(function (resolve, reject) {
        var script = document.createElement("script");
        script.type = "module";
        script.src = "https://cdn.jsdelivr.net/npm/@lottiefiles/dotlottie-web@1.0.0/+esm";
        script.onload = function () {
          // Wait for module to be available
          var check = setInterval(function () {
            if (window.DotLottie) {
              clearInterval(check);
              LOTTIE._loaded = true;
              LOTTIE._queue.forEach(function (fn) { fn(); });
              LOTTIE._queue = [];
              resolve();
            }
          }, 50);
        };
        script.onerror = reject;
        document.head.appendChild(script);
      });
    },

    // Queue function to run after load
    ready: function (fn) {
      if (LOTTIE._loaded) fn();
      else LOTTIE._queue.push(fn);
    },

    // Create a dotLottie instance
    create: function (canvas, options) {
      return LOTTIE.load().then(function () {
        return new window.DotLottie({
          canvas: canvas,
          src: options.src,
          autoplay: options.autoplay !== false,
          loop: options.loop !== false,
          speed: options.speed || 1,
          background: options.background || "transparent",
          renderer: options.renderer || "canvas"
        });
      });
    },

    // Play segment (for hover/tap interactions)
    playSegment: function (dotLottie, frames, loop) {
      if (!dotLottie) return;
      dotLottie.play({ frame: frames[0], endFrame: frames[1], loop: loop || false });
    },

    // Seek to frame
    seek: function (dotLottie, frame) {
      if (!dotLottie) return;
      dotLottie.setFrame(frame);
    },

    // Event listeners
    on: function (dotLottie, event, handler) {
      if (!dotLottie) return function () {};
      dotLottie.addEventListener(event, handler);
      return function () { dotLottie.removeEventListener(event, handler); };
    }
  };

  // ============================================================
  // PRE-BUILT ANIMATIONS (inline dotLottie JSON)
  // These are minimal, optimized animations for common UI states
  // ============================================================

  var ANIMATIONS = {
    // Success checkmark - plays once
    success: {
      src: "data:application/json;base64," + btoa(JSON.stringify({
        v: "5.7.4", fr: 30, ip: 60, op: 60, w: 100, h: 100,
        nm: "Success", ddd: 0, assets: [], layers: [{
          ddd: 0, ind: 1, ty: 4, nm: "Check", sr: 1, ks: {
            o: { a: 0, k: 100 }, r: { a: 0, k: 0 },
            p: { a: 0, k: [50, 50, 0] }, a: { a: 0, k: [0, 0, 0] },
            s: { a: 0, k: [100, 100, 100] }
          }, ao: 0, shapes: [{
            ty: "gr", it: [{
              d: 1, ty: "el", s: { a: 0, k: [56, 56] }, p: { a: 0, k: [0, 0] }
            }, {
              ty: "st", c: { a: 0, k: [0.059, 0.592, 0.365, 1] }, o: { a: 0, k: 100 },
              w: { a: 0, k: 4 }, lc: 2, lj: 2, bm: 0
            }, {
              ty: "tr", p: { a: 1, k: [{ t: 0, s: [0, 0] }, { t: 15, s: [56, 56], e: 1 }] }
            }]
          }, {
            ty: "gr", it: [{
              d: 1, ty: "sh", ks: {
                a: 0, k: { i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]], v: [[-10, -2], [2, 8], [14, -10]], c: false
              }
            }, {
              ty: "st", c: { a: 0, k: [1, 1, 1, 1] }, o: { a: 0, k: 100 },
              w: { a: 0, k: 5 }, lc: 2, lj: 2, bm: 0
            }, {
              ty: "tr", p: { a: 1, k: [{ t: 10, s: [0, 0] }, { t: 25, s: [0, 0], e: 1 }] },
              op: { a: 1, k: [{ t: 10, s: 100 }, { t: 25, s: 100, e: 1 }] }
            }]
          }]
        }]
      })),
      frames: [0, 60],
      loop: false
    },

    // Loading spinner - loops
    loading: {
      src: "data:application/json;base64," + btoa(JSON.stringify({
        v: "5.7.4", fr: 30, ip: 60, op: 60, w: 48, h: 48,
        nm: "Spinner", ddd: 0, assets: [], layers: [{
          ddd: 0, ind: 1, ty: 4, nm: "Ring", sr: 1, ks: {
            o: { a: 0, k: 100 }, r: { a: 1, k: [{ t: 0, s: 0 }, { t: 60, s: 360 }] },
            p: { a: 0, k: [24, 24, 0] }, a: { a: 0, k: [0, 0, 0] },
            s: { a: 0, k: [100, 100, 100] }
          }, ao: 0, shapes: [{
            ty: "gr", it: [{
              d: 1, ty: "el", s: { a: 0, k: [20, 20] }, p: { a: 0, k: [0, 0] }
            }, {
              ty: "st", c: { a: 0, k: [0.31, 0.275, 0.91, 1] }, o: { a: 0, k: 100 },
              w: { a: 0, k: 3 }, lc: 2, lj: 2, bm: 0,
              da: { a: 0, k: [{ n: "dash", v: 15 }, { n: "gap", v: 10 }] }
            }]
          }]
        }]
      })),
      frames: [0, 60],
      loop: true
    },

    // Heart pulse - for favorites/likes
    heart: {
      src: "data:application/json;base64," + btoa(JSON.stringify({
        v: "5.7.4", fr: 30, ip: 30, op: 30, w: 48, h: 48,
        nm: "Heart", ddd: 0, assets: [], layers: [{
          ddd: 0, ind: 1, ty: 4, nm: "Heart", sr: 1, ks: {
            o: { a: 0, k: 100 }, r: { a: 0, k: 0 },
            p: { a: 0, k: [24, 24, 0] }, a: { a: 0, k: [0, 0, 0] },
            s: { a: 1, k: [{ t: 0, s: [100, 100] }, { t: 5, s: [130, 130] }, { t: 15, s: [100, 100] }] }
          }, ao: 0, shapes: [{
            ty: "gr", it: [{
              d: 1, ty: "sh", ks: {
                a: 0, k: { i: [[0,0],[0,0]], o: [[0,0],[0,0]], v: [[0,-12],[-10,-2],[0,10],[10,-2]], c: true
              }
            }, {
              ty: "fl", c: { a: 0, k: [0.93, 0.28, 0.28, 1] }, o: { a: 0, k: 100 }
            }]
          }]
        }]
      })),
      frames: [0, 30],
      loop: false
    },

    // Download arrow - for update/download actions
    download: {
      src: "data:application/json;base64," + btoa(JSON.stringify({
        v: "5.7.4", fr: 30, ip: 45, op: 45, w: 48, h: 48,
        nm: "Download", ddd: 0, assets: [], layers: [{
          ddd: 0, ind: 1, ty: 4, nm: "Arrow", sr: 1, ks: {
            o: { a: 0, k: 100 }, r: { a: 0, k: 0 },
            p: { a: 1, k: [{ t: 0, s: [24, 40] }, { t: 20, s: [24, 16], e: 1 }, { t: 40, s: [24, 40] }] },
            a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] }
          }, ao: 0, shapes: [{
            ty: "gr", it: [{
              d: 1, ty: "sh", ks: {
                a: 0, k: { i: [[0,0],[0,0]], o: [[0,0],[0,0]], v: [[-10,0],[0,10],[10,0]], c: false
              }
            }, {
              ty: "st", c: { a: 0, k: [0.31, 0.275, 0.91, 1] }, o: { a: 0, k: 100 },
              w: { a: 0, k: 3 }, lc: 2, lj: 2, bm: 0
            }, {
              ty: "sh", ks: {
                a: 0, k: { i: [[0,0]], o: [[0,0]], v: [[0,0],[0,14]], c: false
              }
            }, {
              ty: "st", c: { a: 0, k: [0.31, 0.275, 0.91, 1] }, o: { a: 0, k: 100 },
              w: { a: 0, k: 3 }, lc: 2, lj: 2, bm: 0
            }]
          }]
        }]
      })),
      frames: [0, 45],
      loop: true
    },

    // Bell notification - for new notifications
    bell: {
      src: "data:application/json;base64," + btoa(JSON.stringify({
        v: "5.7.4", fr: 30, ip: 30, op: 30, w: 48, h: 48,
        nm: "Bell", ddd: 0, assets: [], layers: [{
          ddd: 0, ind: 1, ty: 4, nm: "Bell", sr: 1, ks: {
            o: { a: 0, k: 100 }, r: { a: 1, k: [{ t: 0, s: 0 }, { t: 3, s: 15 }, { t: 6, s: -15 }, { t: 9, s: 10 }, { t: 12, s: -8 }, { t: 15, s: 5 }, { t: 18, s: -3 }, { t: 21, s: 0 }] },
            p: { a: 0, k: [24, 24, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] }
          }, ao: 0, shapes: [{
            ty: "gr", it: [{
              d: 1, ty: "sh", ks: {
                a: 0, k: { i: [[0,0],[0,0],[0,0]], o: [[0,0],[0,0],[0,0]], v: [[-12,0],[0,-16],[12,0]], c: false
              }
            }, {
              ty: "st", c: { a: 0, k: [1, 0.8, 0.1, 1] }, o: { a: 0, k: 100 },
              w: { a: 0, k: 2.5 }, lc: 2, lj: 2, bm: 0
            }, {
              ty: "sh", ks: {
                a: 0, k: { i: [[0,0]], o: [[0,0]], v: [[-4,-16],[4,-16]], c: false
              }
            }, {
              ty: "st", c: { a: 0, k: [1, 0.8, 0.1, 1] }, o: { a: 0, k: 100 },
              w: { a: 0, k: 3 }, lc: 1, lj: 1, bm: 0
            }, {
              ty: "el", s: { a: 0, k: [6, 6] }, p: { a: 0, k: [0, -20] }
            }, {
              ty: "fl", c: { a: 0, k: [1, 0.8, 0.1, 1] }, o: { a: 0, k: 100 }
            }]
          }]
        }]
      })),
      frames: [0, 30],
      loop: false
    },

    // Confetti celebration - for achievements/completions
    confetti: {
      src: "data:application/json;base64," + btoa(JSON.stringify({
        v: "5.7.4", fr: 30, ip: 90, op: 90, w: 200, h: 200,
        nm: "Confetti", ddd: 0, assets: [], layers: [
          { ddd: 0, ind: 1, ty: 4, nm: "Piece 1", sr: 1, ks: {
            o: { a: 0, k: 100 }, r: { a: 1, k: [{ t: 0, s: 0 }, { t: 90, s: 720 }] },
            p: { a: 1, k: [{ t: 0, s: [100, -20] }, { t: 90, s: [100, 220] }] },
            a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] }
          }, ao: 0, shapes: [{
            ty: "gr", it: [{
              d: 1, ty: "rc", s: { a: 0, k: [8, 12] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 2 }
            }, {
              ty: "fl", c: { a: 0, k: [0.31, 0.275, 0.91, 1] }, o: { a: 0, k: 100 }
            }]
          }] },
          { ddd: 0, ind: 2, ty: 4, nm: "Piece 2", sr: 1, ks: {
            o: { a: 0, k: 100 }, r: { a: 1, k: [{ t: 0, s: 45 }, { t: 90, s: -720 }] },
            p: { a: 1, k: [{ t: 0, s: [70, -20] }, { t: 90, s: [70, 220] }] },
            a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [80, 80, 100] }
          }, ao: 0, shapes: [{
            ty: "gr", it: [{
              d: 1, ty: "el", s: { a: 0, k: [10, 10] }, p: { a: 0, k: [0, 0] }
            }, {
              ty: "fl", c: { a: 0, k: [0.93, 0.28, 0.28, 1] }, o: { a: 0, k: 100 }
            }]
          }] },
          { ddd: 0, ind: 3, ty: 4, nm: "Piece 3", sr: 1, ks: {
            o: { a: 0, k: 100 }, r: { a: 1, k: [{ t: 0, s: -30 }, { t: 90, s: 720 }] },
            p: { a: 1, k: [{ t: 0, s: [130, -20] }, { t: 90, s: [130, 220] }] },
            a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [120, 120, 100] }
          }, ao: 0, shapes: [{
            ty: "gr", it: [{
              d: 1, ty: "rc", s: { a: 0, k: [6, 6] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 50 }
            }, {
              ty: "fl", c: { a: 0, k: [0.059, 0.592, 0.365, 1] }, o: { a: 0, k: 100 }
            }]
          }] }
        ]
      })),
      frames: [0, 90],
      loop: false
    }
  };

  // ============================================================
  // HIGH-LEVEL ANIMATION COMPONENTS
  // ============================================================

  var AnimationUI = {
    // Create a canvas element for animation
    _createCanvas: function (size, className) {
      var canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      canvas.style.width = size + "px";
      canvas.style.height = size + "px";
      if (className) canvas.className = className;
      return canvas;
    },

    // Show a one-shot animation in a toast-like overlay
    toast: function (name, options) {
      options = options || {};
      var anim = ANIMATIONS[name];
      if (!anim) return Promise.resolve();

      return LOTTIE.load().then(function () {
        var canvas = AnimationUI._createCanvas(options.size || 56, "lottie-toast");
        var container = document.createElement("div");
        container.className = "lottie-toast-container";
        container.style.cssText = "position:fixed;bottom:120px;left:50%;transform:translateX(-50%);z-index:1100;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:8px;";
        container.appendChild(canvas);

        if (options.message) {
          var msg = document.createElement("div");
          msg.textContent = options.message;
          msg.style.cssText = "color:#111827;font-size:14px;font-weight:500;background:rgba(255,255,255,0.9);backdrop-filter:blur(20px);padding:8px 16px;border-radius:12px;box-shadow:0 4px 24px rgba(0,0,0,0.15);";
          container.appendChild(msg);
        }

        document.body.appendChild(container);

        var dotLottie = new window.DotLottie({
          canvas: canvas,
          src: anim.src,
          autoplay: true,
          loop: anim.loop,
          background: "transparent"
        });

        return new Promise(function (resolve) {
          var duration = (anim.frames[1] - anim.frames[0]) / 30 * 1000;
          setTimeout(function () {
            container.style.opacity = "0";
            container.style.transition = "opacity 300ms";
            setTimeout(function () { container.remove(); resolve(); }, 300);
          }, options.duration || duration + 500);
        });
      });
    },

    // Attach animation to a button (plays on click/tap)
    button: function (btn, name, options) {
      options = options || {};
      var anim = ANIMATIONS[name];
      if (!anim) return;

      var canvas = AnimationUI._createCanvas(options.size || 24, "lottie-btn-icon");
      var originalContent = btn.innerHTML;
      btn.innerHTML = "";
      btn.appendChild(canvas);
      btn.style.display = "inline-flex";
      btn.style.alignItems = "center";
      btn.style.gap = "8px";

      LOTTIE.ready(function () {
        var dotLottie = new window.DotLottie({
          canvas: canvas,
          src: anim.src,
          autoplay: false,
          loop: anim.loop,
          background: "transparent"
        });

        var playing = false;
        btn.addEventListener("click", function () {
          if (playing) return;
          playing = true;
          dotLottie.play({ frame: anim.frames[0], endFrame: anim.frames[1], loop: anim.loop });
          setTimeout(function () { playing = false; }, (anim.frames[1] - anim.frames[0]) / 30 * 1000 + 100);
        });

        // Cleanup
        var originalRemove = btn.remove;
        btn.remove = function () {
          dotLottie.destroy();
          originalRemove.call(this);
        };
      });
    },

    // Loading spinner in a container
    loading: function (container, options) {
      options = options || {};
      var canvas = AnimationUI._createCanvas(options.size || 32);
      canvas.style.display = "block";
      canvas.style.margin = "0 auto";

      var wrapper = document.createElement("div");
      wrapper.style.display = "flex";
      wrapper.style.flexDirection = "column";
      wrapper.style.alignItems = "center";
      wrapper.style.gap = "12px";
      wrapper.appendChild(canvas);

      if (options.message) {
        var msg = document.createElement("div");
        msg.textContent = options.message;
        msg.style.cssText = "color:#6b7280;font-size:14px;text-align:center;";
        wrapper.appendChild(msg);
      }

      var originalContent = container.innerHTML;
      container.innerHTML = "";
      container.appendChild(wrapper);

      LOTTIE.ready(function () {
        new window.DotLottie({
          canvas: canvas,
          src: ANIMATIONS.loading.src,
          autoplay: true,
          loop: true,
          background: "transparent"
        });
      });

      return function () {
        container.innerHTML = originalContent;
      };
    },

    // Empty state with animation
    emptyState: function (container, name, message, action) {
      var anim = ANIMATIONS[name];
      if (!anim) return;

      var canvas = AnimationUI._createCanvas(120);
      canvas.style.display = "block";
      canvas.style.margin = "0 auto 16px";

      var wrapper = document.createElement("div");
      wrapper.style.cssText = "display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 24px;text-align:center;gap:16px;";
      wrapper.appendChild(canvas);

      var msg = document.createElement("div");
      msg.textContent = message;
      msg.style.cssText = "color:#6b7280;font-size:16px;line-height:1.5;max-width:280px;";
      wrapper.appendChild(msg);

      if (action) {
        var btn = document.createElement("button");
        btn.textContent = action.label;
        btn.className = "btn-glass btn-glass-prominent";
        btn.onclick = action.onClick;
        wrapper.appendChild(btn);
      }

      container.innerHTML = "";
      container.appendChild(wrapper);

      LOTTIE.ready(function () {
        new window.DotLottie({
          canvas: canvas,
          src: anim.src,
          autoplay: true,
          loop: anim.loop,
          background: "transparent"
        });
      });
    },

    // Celebration confetti burst
    celebrate: function (options) {
      return AnimationUI.toast("confetti", { duration: 2000, message: options?.message });
    }
  };

  // ============================================================
  // PUBLIC API
  // ============================================================

  window.AppAnimations = {
    LOTTIE: LOTTIE,
    ANIMATIONS: ANIMATIONS,
    UI: AnimationUI,
    // Convenience methods
    toast: AnimationUI.toast,
    button: AnimationUI.button,
    loading: AnimationUI.loading,
    emptyState: AnimationUI.emptyState,
    celebrate: AnimationUI.celebrate
  };

  // Pre-load on idle
  if ("requestIdleCallback" in window) {
    requestIdleCallback(function () { LOTTIE.load(); });
  } else {
    setTimeout(function () { LOTTIE.load(); }, 2000);
  }

})();