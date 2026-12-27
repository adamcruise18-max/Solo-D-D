(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // node_modules/zzfx/ZzFX.js
  var ZzFX_exports = {};
  __export(ZzFX_exports, {
    ZZFX: () => ZZFX,
    ZZFXSound: () => ZZFXSound,
    zzfx: () => zzfx
  });
  function zzfx(...parameters) {
    return ZZFX.play(...parameters);
  }
  var ZZFX, ZZFXSound;
  var init_ZzFX = __esm({
    "node_modules/zzfx/ZzFX.js"() {
      "use strict";
      ZZFX = {
        // master volume scale
        volume: 0.3,
        // sample rate for audio
        sampleRate: 44100,
        // create shared audio context
        audioContext: new AudioContext(),
        // play a sound from zzfx paramerters
        play: function(...parameters) {
          return this.playSamples([this.buildSamples(...parameters)]);
        },
        // play an array of samples
        playSamples: function(sampleChannels, volumeScale = 1, rate = 1, pan = 0, loop = false) {
          const channelCount = sampleChannels.length;
          const sampleLength = sampleChannels[0].length;
          const buffer = this.audioContext.createBuffer(channelCount, sampleLength, this.sampleRate);
          const source3 = this.audioContext.createBufferSource();
          sampleChannels.forEach((c, i) => buffer.getChannelData(i).set(c));
          source3.buffer = buffer;
          source3.playbackRate.value = rate;
          source3.loop = loop;
          const gainNode = this.audioContext.createGain();
          gainNode.gain.value = this.volume * volumeScale;
          gainNode.connect(this.audioContext.destination);
          source3.gainNode = gainNode;
          const pannerNode = new StereoPannerNode(this.audioContext, { "pan": pan });
          source3.connect(pannerNode).connect(gainNode);
          source3.start();
          return source3;
        },
        // build an array of samples
        buildSamples: function(volume = 1, randomness = 0.05, frequency = 220, attack = 0, sustain = 0, release = 0.1, shape = 0, shapeCurve = 1, slide = 0, deltaSlide = 0, pitchJump = 0, pitchJumpTime = 0, repeatTime = 0, noise = 0, modulation = 0, bitCrush = 0, delay = 0, sustainVolume = 1, decay = 0, tremolo = 0, filter = 0) {
          let sampleRate = this.sampleRate, PI2 = Math.PI * 2, abs = Math.abs, sign = (v2) => v2 < 0 ? -1 : 1, startSlide = slide *= 500 * PI2 / sampleRate / sampleRate, startFrequency = frequency *= (1 + randomness * 2 * Math.random() - randomness) * PI2 / sampleRate, modOffset = 0, repeat = 0, crush = 0, jump = 1, length, b2, t = 0, i = 0, s = 0, f, quality = 2, w2 = PI2 * abs(filter) * 2 / sampleRate, cos = Math.cos(w2), alpha = Math.sin(w2) / 2 / quality, a0 = 1 + alpha, a1 = -2 * cos / a0, a2 = (1 - alpha) / a0, b0 = (1 + sign(filter) * cos) / 2 / a0, b1 = -(sign(filter) + cos) / a0, b22 = b0, x2 = 0, x1 = 0, y2 = 0, y1 = 0;
          const minAttack = 9;
          attack = attack * sampleRate || minAttack;
          decay *= sampleRate;
          sustain *= sampleRate;
          release *= sampleRate;
          delay *= sampleRate;
          deltaSlide *= 500 * PI2 / sampleRate ** 3;
          modulation *= PI2 / sampleRate;
          pitchJump *= PI2 / sampleRate;
          pitchJumpTime *= sampleRate;
          repeatTime = repeatTime * sampleRate | 0;
          length = attack + decay + sustain + release + delay | 0;
          b2 = new Float32Array(length > 0 ? length : 0);
          for (; i < length; b2[i++] = s * volume) {
            if (!(++crush % (bitCrush * 100 | 0))) {
              s = shape ? shape > 1 ? shape > 2 ? shape > 3 ? shape > 4 ? (
                // wave shape
                t / PI2 % 1 < shapeCurve / 2 ? 1 : -1
              ) : (
                // 5 square duty
                Math.sin(t ** 3)
              ) : (
                // 4 noise
                Math.max(Math.min(Math.tan(t), 1), -1)
              ) : (
                // 3 tan
                1 - (2 * t / PI2 % 2 + 2) % 2
              ) : (
                // 2 saw
                1 - 4 * abs(Math.round(t / PI2) - t / PI2)
              ) : (
                // 1 triangle
                Math.sin(t)
              );
              s = (repeatTime ? 1 - tremolo + tremolo * Math.sin(PI2 * i / repeatTime) : 1) * (shape > 4 ? s : sign(s) * abs(s) ** shapeCurve) * // shape curve
              (i < attack ? i / attack : (
                // attack
                i < attack + decay ? (
                  // decay
                  1 - (i - attack) / decay * (1 - sustainVolume)
                ) : (
                  // decay falloff
                  i < attack + decay + sustain ? (
                    // sustain
                    sustainVolume
                  ) : (
                    // sustain volume
                    i < length - delay ? (
                      // release
                      (length - i - delay) / release * // release falloff
                      sustainVolume
                    ) : (
                      // release volume
                      0
                    )
                  )
                )
              ));
              s = delay ? s / 2 + (delay > i ? 0 : (
                // delay
                (i < length - delay ? 1 : (length - i) / delay) * // release delay 
                b2[i - delay | 0] / 2 / volume
              )) : s;
              if (filter)
                s = y1 = b22 * x2 + b1 * (x2 = x1) + b0 * (x1 = s) - a2 * y2 - a1 * (y2 = y1);
            }
            f = (frequency += slide += deltaSlide) * // frequency
            Math.cos(modulation * modOffset++);
            t += f + f * noise * (i * i * PI2 % 2 - 1);
            if (jump && ++jump > pitchJumpTime) {
              frequency += pitchJump;
              startFrequency += pitchJump;
              jump = 0;
            }
            if (repeatTime && !(++repeat % repeatTime)) {
              frequency = startFrequency;
              slide = startSlide;
              jump || (jump = 1);
            }
          }
          return b2;
        },
        // get frequency of a musical note on a diatonic scale
        getNote: function(semitoneOffset = 0, rootNoteFrequency = 440) {
          return rootNoteFrequency * 2 ** (semitoneOffset / 12);
        }
      };
      ZZFXSound = class {
        constructor(zzfxSound = []) {
          this.zzfxSound = zzfxSound;
          this.randomness = zzfxSound[1] != void 0 ? zzfxSound[1] : 0.05;
          zzfxSound[1] = 0;
          this.samples = ZZFX.buildSamples(...zzfxSound);
        }
        play(volume = 1, pitch = 1, randomnessScale = 1, pan = 0, loop = false) {
          if (!this.samples) return;
          const playbackRate = pitch + pitch * this.randomness * randomnessScale * (Math.random() * 2 - 1);
          this.source = ZZFX.playSamples([this.samples], volume, playbackRate, pan, loop);
          return this.source;
        }
      };
    }
  });

  // node_modules/howler/dist/howler.js
  var require_howler = __commonJS({
    "node_modules/howler/dist/howler.js"(exports) {
      (function() {
        "use strict";
        var HowlerGlobal2 = function() {
          this.init();
        };
        HowlerGlobal2.prototype = {
          /**
           * Initialize the global Howler object.
           * @return {Howler}
           */
          init: function() {
            var self = this || Howler2;
            self._counter = 1e3;
            self._html5AudioPool = [];
            self.html5PoolSize = 10;
            self._codecs = {};
            self._howls = [];
            self._muted = false;
            self._volume = 1;
            self._canPlayEvent = "canplaythrough";
            self._navigator = typeof window !== "undefined" && window.navigator ? window.navigator : null;
            self.masterGain = null;
            self.noAudio = false;
            self.usingWebAudio = true;
            self.autoSuspend = true;
            self.ctx = null;
            self.autoUnlock = true;
            self._setup();
            return self;
          },
          /**
           * Get/set the global volume for all sounds.
           * @param  {Float} vol Volume from 0.0 to 1.0.
           * @return {Howler/Float}     Returns self or current volume.
           */
          volume: function(vol) {
            var self = this || Howler2;
            vol = parseFloat(vol);
            if (!self.ctx) {
              setupAudioContext();
            }
            if (typeof vol !== "undefined" && vol >= 0 && vol <= 1) {
              self._volume = vol;
              if (self._muted) {
                return self;
              }
              if (self.usingWebAudio) {
                self.masterGain.gain.setValueAtTime(vol, Howler2.ctx.currentTime);
              }
              for (var i = 0; i < self._howls.length; i++) {
                if (!self._howls[i]._webAudio) {
                  var ids = self._howls[i]._getSoundIds();
                  for (var j2 = 0; j2 < ids.length; j2++) {
                    var sound = self._howls[i]._soundById(ids[j2]);
                    if (sound && sound._node) {
                      sound._node.volume = sound._volume * vol;
                    }
                  }
                }
              }
              return self;
            }
            return self._volume;
          },
          /**
           * Handle muting and unmuting globally.
           * @param  {Boolean} muted Is muted or not.
           */
          mute: function(muted) {
            var self = this || Howler2;
            if (!self.ctx) {
              setupAudioContext();
            }
            self._muted = muted;
            if (self.usingWebAudio) {
              self.masterGain.gain.setValueAtTime(muted ? 0 : self._volume, Howler2.ctx.currentTime);
            }
            for (var i = 0; i < self._howls.length; i++) {
              if (!self._howls[i]._webAudio) {
                var ids = self._howls[i]._getSoundIds();
                for (var j2 = 0; j2 < ids.length; j2++) {
                  var sound = self._howls[i]._soundById(ids[j2]);
                  if (sound && sound._node) {
                    sound._node.muted = muted ? true : sound._muted;
                  }
                }
              }
            }
            return self;
          },
          /**
           * Handle stopping all sounds globally.
           */
          stop: function() {
            var self = this || Howler2;
            for (var i = 0; i < self._howls.length; i++) {
              self._howls[i].stop();
            }
            return self;
          },
          /**
           * Unload and destroy all currently loaded Howl objects.
           * @return {Howler}
           */
          unload: function() {
            var self = this || Howler2;
            for (var i = self._howls.length - 1; i >= 0; i--) {
              self._howls[i].unload();
            }
            if (self.usingWebAudio && self.ctx && typeof self.ctx.close !== "undefined") {
              self.ctx.close();
              self.ctx = null;
              setupAudioContext();
            }
            return self;
          },
          /**
           * Check for codec support of specific extension.
           * @param  {String} ext Audio file extention.
           * @return {Boolean}
           */
          codecs: function(ext) {
            return (this || Howler2)._codecs[ext.replace(/^x-/, "")];
          },
          /**
           * Setup various state values for global tracking.
           * @return {Howler}
           */
          _setup: function() {
            var self = this || Howler2;
            self.state = self.ctx ? self.ctx.state || "suspended" : "suspended";
            self._autoSuspend();
            if (!self.usingWebAudio) {
              if (typeof Audio !== "undefined") {
                try {
                  var test = new Audio();
                  if (typeof test.oncanplaythrough === "undefined") {
                    self._canPlayEvent = "canplay";
                  }
                } catch (e) {
                  self.noAudio = true;
                }
              } else {
                self.noAudio = true;
              }
            }
            try {
              var test = new Audio();
              if (test.muted) {
                self.noAudio = true;
              }
            } catch (e) {
            }
            if (!self.noAudio) {
              self._setupCodecs();
            }
            return self;
          },
          /**
           * Check for browser support for various codecs and cache the results.
           * @return {Howler}
           */
          _setupCodecs: function() {
            var self = this || Howler2;
            var audioTest = null;
            try {
              audioTest = typeof Audio !== "undefined" ? new Audio() : null;
            } catch (err2) {
              return self;
            }
            if (!audioTest || typeof audioTest.canPlayType !== "function") {
              return self;
            }
            var mpegTest = audioTest.canPlayType("audio/mpeg;").replace(/^no$/, "");
            var ua = self._navigator ? self._navigator.userAgent : "";
            var checkOpera = ua.match(/OPR\/(\d+)/g);
            var isOldOpera = checkOpera && parseInt(checkOpera[0].split("/")[1], 10) < 33;
            var checkSafari = ua.indexOf("Safari") !== -1 && ua.indexOf("Chrome") === -1;
            var safariVersion = ua.match(/Version\/(.*?) /);
            var isOldSafari = checkSafari && safariVersion && parseInt(safariVersion[1], 10) < 15;
            self._codecs = {
              mp3: !!(!isOldOpera && (mpegTest || audioTest.canPlayType("audio/mp3;").replace(/^no$/, ""))),
              mpeg: !!mpegTest,
              opus: !!audioTest.canPlayType('audio/ogg; codecs="opus"').replace(/^no$/, ""),
              ogg: !!audioTest.canPlayType('audio/ogg; codecs="vorbis"').replace(/^no$/, ""),
              oga: !!audioTest.canPlayType('audio/ogg; codecs="vorbis"').replace(/^no$/, ""),
              wav: !!(audioTest.canPlayType('audio/wav; codecs="1"') || audioTest.canPlayType("audio/wav")).replace(/^no$/, ""),
              aac: !!audioTest.canPlayType("audio/aac;").replace(/^no$/, ""),
              caf: !!audioTest.canPlayType("audio/x-caf;").replace(/^no$/, ""),
              m4a: !!(audioTest.canPlayType("audio/x-m4a;") || audioTest.canPlayType("audio/m4a;") || audioTest.canPlayType("audio/aac;")).replace(/^no$/, ""),
              m4b: !!(audioTest.canPlayType("audio/x-m4b;") || audioTest.canPlayType("audio/m4b;") || audioTest.canPlayType("audio/aac;")).replace(/^no$/, ""),
              mp4: !!(audioTest.canPlayType("audio/x-mp4;") || audioTest.canPlayType("audio/mp4;") || audioTest.canPlayType("audio/aac;")).replace(/^no$/, ""),
              weba: !!(!isOldSafari && audioTest.canPlayType('audio/webm; codecs="vorbis"').replace(/^no$/, "")),
              webm: !!(!isOldSafari && audioTest.canPlayType('audio/webm; codecs="vorbis"').replace(/^no$/, "")),
              dolby: !!audioTest.canPlayType('audio/mp4; codecs="ec-3"').replace(/^no$/, ""),
              flac: !!(audioTest.canPlayType("audio/x-flac;") || audioTest.canPlayType("audio/flac;")).replace(/^no$/, "")
            };
            return self;
          },
          /**
           * Some browsers/devices will only allow audio to be played after a user interaction.
           * Attempt to automatically unlock audio on the first user interaction.
           * Concept from: http://paulbakaus.com/tutorials/html5/web-audio-on-ios/
           * @return {Howler}
           */
          _unlockAudio: function() {
            var self = this || Howler2;
            if (self._audioUnlocked || !self.ctx) {
              return;
            }
            self._audioUnlocked = false;
            self.autoUnlock = false;
            if (!self._mobileUnloaded && self.ctx.sampleRate !== 44100) {
              self._mobileUnloaded = true;
              self.unload();
            }
            self._scratchBuffer = self.ctx.createBuffer(1, 1, 22050);
            var unlock2 = function(e) {
              while (self._html5AudioPool.length < self.html5PoolSize) {
                try {
                  var audioNode = new Audio();
                  audioNode._unlocked = true;
                  self._releaseHtml5Audio(audioNode);
                } catch (e2) {
                  self.noAudio = true;
                  break;
                }
              }
              for (var i = 0; i < self._howls.length; i++) {
                if (!self._howls[i]._webAudio) {
                  var ids = self._howls[i]._getSoundIds();
                  for (var j2 = 0; j2 < ids.length; j2++) {
                    var sound = self._howls[i]._soundById(ids[j2]);
                    if (sound && sound._node && !sound._node._unlocked) {
                      sound._node._unlocked = true;
                      sound._node.load();
                    }
                  }
                }
              }
              self._autoResume();
              var source3 = self.ctx.createBufferSource();
              source3.buffer = self._scratchBuffer;
              source3.connect(self.ctx.destination);
              if (typeof source3.start === "undefined") {
                source3.noteOn(0);
              } else {
                source3.start(0);
              }
              if (typeof self.ctx.resume === "function") {
                self.ctx.resume();
              }
              source3.onended = function() {
                source3.disconnect(0);
                self._audioUnlocked = true;
                document.removeEventListener("touchstart", unlock2, true);
                document.removeEventListener("touchend", unlock2, true);
                document.removeEventListener("click", unlock2, true);
                document.removeEventListener("keydown", unlock2, true);
                for (var i2 = 0; i2 < self._howls.length; i2++) {
                  self._howls[i2]._emit("unlock");
                }
              };
            };
            document.addEventListener("touchstart", unlock2, true);
            document.addEventListener("touchend", unlock2, true);
            document.addEventListener("click", unlock2, true);
            document.addEventListener("keydown", unlock2, true);
            return self;
          },
          /**
           * Get an unlocked HTML5 Audio object from the pool. If none are left,
           * return a new Audio object and throw a warning.
           * @return {Audio} HTML5 Audio object.
           */
          _obtainHtml5Audio: function() {
            var self = this || Howler2;
            if (self._html5AudioPool.length) {
              return self._html5AudioPool.pop();
            }
            var testPlay = new Audio().play();
            if (testPlay && typeof Promise !== "undefined" && (testPlay instanceof Promise || typeof testPlay.then === "function")) {
              testPlay.catch(function() {
                console.warn("HTML5 Audio pool exhausted, returning potentially locked audio object.");
              });
            }
            return new Audio();
          },
          /**
           * Return an activated HTML5 Audio object to the pool.
           * @return {Howler}
           */
          _releaseHtml5Audio: function(audio) {
            var self = this || Howler2;
            if (audio._unlocked) {
              self._html5AudioPool.push(audio);
            }
            return self;
          },
          /**
           * Automatically suspend the Web Audio AudioContext after no sound has played for 30 seconds.
           * This saves processing/energy and fixes various browser-specific bugs with audio getting stuck.
           * @return {Howler}
           */
          _autoSuspend: function() {
            var self = this;
            if (!self.autoSuspend || !self.ctx || typeof self.ctx.suspend === "undefined" || !Howler2.usingWebAudio) {
              return;
            }
            for (var i = 0; i < self._howls.length; i++) {
              if (self._howls[i]._webAudio) {
                for (var j2 = 0; j2 < self._howls[i]._sounds.length; j2++) {
                  if (!self._howls[i]._sounds[j2]._paused) {
                    return self;
                  }
                }
              }
            }
            if (self._suspendTimer) {
              clearTimeout(self._suspendTimer);
            }
            self._suspendTimer = setTimeout(function() {
              if (!self.autoSuspend) {
                return;
              }
              self._suspendTimer = null;
              self.state = "suspending";
              var handleSuspension = function() {
                self.state = "suspended";
                if (self._resumeAfterSuspend) {
                  delete self._resumeAfterSuspend;
                  self._autoResume();
                }
              };
              self.ctx.suspend().then(handleSuspension, handleSuspension);
            }, 3e4);
            return self;
          },
          /**
           * Automatically resume the Web Audio AudioContext when a new sound is played.
           * @return {Howler}
           */
          _autoResume: function() {
            var self = this;
            if (!self.ctx || typeof self.ctx.resume === "undefined" || !Howler2.usingWebAudio) {
              return;
            }
            if (self.state === "running" && self.ctx.state !== "interrupted" && self._suspendTimer) {
              clearTimeout(self._suspendTimer);
              self._suspendTimer = null;
            } else if (self.state === "suspended" || self.state === "running" && self.ctx.state === "interrupted") {
              self.ctx.resume().then(function() {
                self.state = "running";
                for (var i = 0; i < self._howls.length; i++) {
                  self._howls[i]._emit("resume");
                }
              });
              if (self._suspendTimer) {
                clearTimeout(self._suspendTimer);
                self._suspendTimer = null;
              }
            } else if (self.state === "suspending") {
              self._resumeAfterSuspend = true;
            }
            return self;
          }
        };
        var Howler2 = new HowlerGlobal2();
        var Howl2 = function(o) {
          var self = this;
          if (!o.src || o.src.length === 0) {
            console.error("An array of source files must be passed with any new Howl.");
            return;
          }
          self.init(o);
        };
        Howl2.prototype = {
          /**
           * Initialize a new Howl group object.
           * @param  {Object} o Passed in properties for this group.
           * @return {Howl}
           */
          init: function(o) {
            var self = this;
            if (!Howler2.ctx) {
              setupAudioContext();
            }
            self._autoplay = o.autoplay || false;
            self._format = typeof o.format !== "string" ? o.format : [o.format];
            self._html5 = o.html5 || false;
            self._muted = o.mute || false;
            self._loop = o.loop || false;
            self._pool = o.pool || 5;
            self._preload = typeof o.preload === "boolean" || o.preload === "metadata" ? o.preload : true;
            self._rate = o.rate || 1;
            self._sprite = o.sprite || {};
            self._src = typeof o.src !== "string" ? o.src : [o.src];
            self._volume = o.volume !== void 0 ? o.volume : 1;
            self._xhr = {
              method: o.xhr && o.xhr.method ? o.xhr.method : "GET",
              headers: o.xhr && o.xhr.headers ? o.xhr.headers : null,
              withCredentials: o.xhr && o.xhr.withCredentials ? o.xhr.withCredentials : false
            };
            self._duration = 0;
            self._state = "unloaded";
            self._sounds = [];
            self._endTimers = {};
            self._queue = [];
            self._playLock = false;
            self._onend = o.onend ? [{ fn: o.onend }] : [];
            self._onfade = o.onfade ? [{ fn: o.onfade }] : [];
            self._onload = o.onload ? [{ fn: o.onload }] : [];
            self._onloaderror = o.onloaderror ? [{ fn: o.onloaderror }] : [];
            self._onplayerror = o.onplayerror ? [{ fn: o.onplayerror }] : [];
            self._onpause = o.onpause ? [{ fn: o.onpause }] : [];
            self._onplay = o.onplay ? [{ fn: o.onplay }] : [];
            self._onstop = o.onstop ? [{ fn: o.onstop }] : [];
            self._onmute = o.onmute ? [{ fn: o.onmute }] : [];
            self._onvolume = o.onvolume ? [{ fn: o.onvolume }] : [];
            self._onrate = o.onrate ? [{ fn: o.onrate }] : [];
            self._onseek = o.onseek ? [{ fn: o.onseek }] : [];
            self._onunlock = o.onunlock ? [{ fn: o.onunlock }] : [];
            self._onresume = [];
            self._webAudio = Howler2.usingWebAudio && !self._html5;
            if (typeof Howler2.ctx !== "undefined" && Howler2.ctx && Howler2.autoUnlock) {
              Howler2._unlockAudio();
            }
            Howler2._howls.push(self);
            if (self._autoplay) {
              self._queue.push({
                event: "play",
                action: function() {
                  self.play();
                }
              });
            }
            if (self._preload && self._preload !== "none") {
              self.load();
            }
            return self;
          },
          /**
           * Load the audio file.
           * @return {Howler}
           */
          load: function() {
            var self = this;
            var url = null;
            if (Howler2.noAudio) {
              self._emit("loaderror", null, "No audio support.");
              return;
            }
            if (typeof self._src === "string") {
              self._src = [self._src];
            }
            for (var i = 0; i < self._src.length; i++) {
              var ext, str;
              if (self._format && self._format[i]) {
                ext = self._format[i];
              } else {
                str = self._src[i];
                if (typeof str !== "string") {
                  self._emit("loaderror", null, "Non-string found in selected audio sources - ignoring.");
                  continue;
                }
                ext = /^data:audio\/([^;,]+);/i.exec(str);
                if (!ext) {
                  ext = /\.([^.]+)$/.exec(str.split("?", 1)[0]);
                }
                if (ext) {
                  ext = ext[1].toLowerCase();
                }
              }
              if (!ext) {
                console.warn('No file extension was found. Consider using the "format" property or specify an extension.');
              }
              if (ext && Howler2.codecs(ext)) {
                url = self._src[i];
                break;
              }
            }
            if (!url) {
              self._emit("loaderror", null, "No codec support for selected audio sources.");
              return;
            }
            self._src = url;
            self._state = "loading";
            if (window.location.protocol === "https:" && url.slice(0, 5) === "http:") {
              self._html5 = true;
              self._webAudio = false;
            }
            new Sound2(self);
            if (self._webAudio) {
              loadBuffer(self);
            }
            return self;
          },
          /**
           * Play a sound or resume previous playback.
           * @param  {String/Number} sprite   Sprite name for sprite playback or sound id to continue previous.
           * @param  {Boolean} internal Internal Use: true prevents event firing.
           * @return {Number}          Sound ID.
           */
          play: function(sprite, internal) {
            var self = this;
            var id = null;
            if (typeof sprite === "number") {
              id = sprite;
              sprite = null;
            } else if (typeof sprite === "string" && self._state === "loaded" && !self._sprite[sprite]) {
              return null;
            } else if (typeof sprite === "undefined") {
              sprite = "__default";
              if (!self._playLock) {
                var num = 0;
                for (var i = 0; i < self._sounds.length; i++) {
                  if (self._sounds[i]._paused && !self._sounds[i]._ended) {
                    num++;
                    id = self._sounds[i]._id;
                  }
                }
                if (num === 1) {
                  sprite = null;
                } else {
                  id = null;
                }
              }
            }
            var sound = id ? self._soundById(id) : self._inactiveSound();
            if (!sound) {
              return null;
            }
            if (id && !sprite) {
              sprite = sound._sprite || "__default";
            }
            if (self._state !== "loaded") {
              sound._sprite = sprite;
              sound._ended = false;
              var soundId = sound._id;
              self._queue.push({
                event: "play",
                action: function() {
                  self.play(soundId);
                }
              });
              return soundId;
            }
            if (id && !sound._paused) {
              if (!internal) {
                self._loadQueue("play");
              }
              return sound._id;
            }
            if (self._webAudio) {
              Howler2._autoResume();
            }
            var seek = Math.max(0, sound._seek > 0 ? sound._seek : self._sprite[sprite][0] / 1e3);
            var duration = Math.max(0, (self._sprite[sprite][0] + self._sprite[sprite][1]) / 1e3 - seek);
            var timeout = duration * 1e3 / Math.abs(sound._rate);
            var start2 = self._sprite[sprite][0] / 1e3;
            var stop = (self._sprite[sprite][0] + self._sprite[sprite][1]) / 1e3;
            sound._sprite = sprite;
            sound._ended = false;
            var setParams = function() {
              sound._paused = false;
              sound._seek = seek;
              sound._start = start2;
              sound._stop = stop;
              sound._loop = !!(sound._loop || self._sprite[sprite][2]);
            };
            if (seek >= stop) {
              self._ended(sound);
              return;
            }
            var node = sound._node;
            if (self._webAudio) {
              var playWebAudio = function() {
                self._playLock = false;
                setParams();
                self._refreshBuffer(sound);
                var vol = sound._muted || self._muted ? 0 : sound._volume;
                node.gain.setValueAtTime(vol, Howler2.ctx.currentTime);
                sound._playStart = Howler2.ctx.currentTime;
                if (typeof node.bufferSource.start === "undefined") {
                  sound._loop ? node.bufferSource.noteGrainOn(0, seek, 86400) : node.bufferSource.noteGrainOn(0, seek, duration);
                } else {
                  sound._loop ? node.bufferSource.start(0, seek, 86400) : node.bufferSource.start(0, seek, duration);
                }
                if (timeout !== Infinity) {
                  self._endTimers[sound._id] = setTimeout(self._ended.bind(self, sound), timeout);
                }
                if (!internal) {
                  setTimeout(function() {
                    self._emit("play", sound._id);
                    self._loadQueue();
                  }, 0);
                }
              };
              if (Howler2.state === "running" && Howler2.ctx.state !== "interrupted") {
                playWebAudio();
              } else {
                self._playLock = true;
                self.once("resume", playWebAudio);
                self._clearTimer(sound._id);
              }
            } else {
              var playHtml5 = function() {
                node.currentTime = seek;
                node.muted = sound._muted || self._muted || Howler2._muted || node.muted;
                node.volume = sound._volume * Howler2.volume();
                node.playbackRate = sound._rate;
                try {
                  var play = node.play();
                  if (play && typeof Promise !== "undefined" && (play instanceof Promise || typeof play.then === "function")) {
                    self._playLock = true;
                    setParams();
                    play.then(function() {
                      self._playLock = false;
                      node._unlocked = true;
                      if (!internal) {
                        self._emit("play", sound._id);
                      } else {
                        self._loadQueue();
                      }
                    }).catch(function() {
                      self._playLock = false;
                      self._emit("playerror", sound._id, "Playback was unable to start. This is most commonly an issue on mobile devices and Chrome where playback was not within a user interaction.");
                      sound._ended = true;
                      sound._paused = true;
                    });
                  } else if (!internal) {
                    self._playLock = false;
                    setParams();
                    self._emit("play", sound._id);
                  }
                  node.playbackRate = sound._rate;
                  if (node.paused) {
                    self._emit("playerror", sound._id, "Playback was unable to start. This is most commonly an issue on mobile devices and Chrome where playback was not within a user interaction.");
                    return;
                  }
                  if (sprite !== "__default" || sound._loop) {
                    self._endTimers[sound._id] = setTimeout(self._ended.bind(self, sound), timeout);
                  } else {
                    self._endTimers[sound._id] = function() {
                      self._ended(sound);
                      node.removeEventListener("ended", self._endTimers[sound._id], false);
                    };
                    node.addEventListener("ended", self._endTimers[sound._id], false);
                  }
                } catch (err2) {
                  self._emit("playerror", sound._id, err2);
                }
              };
              if (node.src === "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA") {
                node.src = self._src;
                node.load();
              }
              var loadedNoReadyState = window && window.ejecta || !node.readyState && Howler2._navigator.isCocoonJS;
              if (node.readyState >= 3 || loadedNoReadyState) {
                playHtml5();
              } else {
                self._playLock = true;
                self._state = "loading";
                var listener = function() {
                  self._state = "loaded";
                  playHtml5();
                  node.removeEventListener(Howler2._canPlayEvent, listener, false);
                };
                node.addEventListener(Howler2._canPlayEvent, listener, false);
                self._clearTimer(sound._id);
              }
            }
            return sound._id;
          },
          /**
           * Pause playback and save current position.
           * @param  {Number} id The sound ID (empty to pause all in group).
           * @return {Howl}
           */
          pause: function(id) {
            var self = this;
            if (self._state !== "loaded" || self._playLock) {
              self._queue.push({
                event: "pause",
                action: function() {
                  self.pause(id);
                }
              });
              return self;
            }
            var ids = self._getSoundIds(id);
            for (var i = 0; i < ids.length; i++) {
              self._clearTimer(ids[i]);
              var sound = self._soundById(ids[i]);
              if (sound && !sound._paused) {
                sound._seek = self.seek(ids[i]);
                sound._rateSeek = 0;
                sound._paused = true;
                self._stopFade(ids[i]);
                if (sound._node) {
                  if (self._webAudio) {
                    if (!sound._node.bufferSource) {
                      continue;
                    }
                    if (typeof sound._node.bufferSource.stop === "undefined") {
                      sound._node.bufferSource.noteOff(0);
                    } else {
                      sound._node.bufferSource.stop(0);
                    }
                    self._cleanBuffer(sound._node);
                  } else if (!isNaN(sound._node.duration) || sound._node.duration === Infinity) {
                    sound._node.pause();
                  }
                }
              }
              if (!arguments[1]) {
                self._emit("pause", sound ? sound._id : null);
              }
            }
            return self;
          },
          /**
           * Stop playback and reset to start.
           * @param  {Number} id The sound ID (empty to stop all in group).
           * @param  {Boolean} internal Internal Use: true prevents event firing.
           * @return {Howl}
           */
          stop: function(id, internal) {
            var self = this;
            if (self._state !== "loaded" || self._playLock) {
              self._queue.push({
                event: "stop",
                action: function() {
                  self.stop(id);
                }
              });
              return self;
            }
            var ids = self._getSoundIds(id);
            for (var i = 0; i < ids.length; i++) {
              self._clearTimer(ids[i]);
              var sound = self._soundById(ids[i]);
              if (sound) {
                sound._seek = sound._start || 0;
                sound._rateSeek = 0;
                sound._paused = true;
                sound._ended = true;
                self._stopFade(ids[i]);
                if (sound._node) {
                  if (self._webAudio) {
                    if (sound._node.bufferSource) {
                      if (typeof sound._node.bufferSource.stop === "undefined") {
                        sound._node.bufferSource.noteOff(0);
                      } else {
                        sound._node.bufferSource.stop(0);
                      }
                      self._cleanBuffer(sound._node);
                    }
                  } else if (!isNaN(sound._node.duration) || sound._node.duration === Infinity) {
                    sound._node.currentTime = sound._start || 0;
                    sound._node.pause();
                    if (sound._node.duration === Infinity) {
                      self._clearSound(sound._node);
                    }
                  }
                }
                if (!internal) {
                  self._emit("stop", sound._id);
                }
              }
            }
            return self;
          },
          /**
           * Mute/unmute a single sound or all sounds in this Howl group.
           * @param  {Boolean} muted Set to true to mute and false to unmute.
           * @param  {Number} id    The sound ID to update (omit to mute/unmute all).
           * @return {Howl}
           */
          mute: function(muted, id) {
            var self = this;
            if (self._state !== "loaded" || self._playLock) {
              self._queue.push({
                event: "mute",
                action: function() {
                  self.mute(muted, id);
                }
              });
              return self;
            }
            if (typeof id === "undefined") {
              if (typeof muted === "boolean") {
                self._muted = muted;
              } else {
                return self._muted;
              }
            }
            var ids = self._getSoundIds(id);
            for (var i = 0; i < ids.length; i++) {
              var sound = self._soundById(ids[i]);
              if (sound) {
                sound._muted = muted;
                if (sound._interval) {
                  self._stopFade(sound._id);
                }
                if (self._webAudio && sound._node) {
                  sound._node.gain.setValueAtTime(muted ? 0 : sound._volume, Howler2.ctx.currentTime);
                } else if (sound._node) {
                  sound._node.muted = Howler2._muted ? true : muted;
                }
                self._emit("mute", sound._id);
              }
            }
            return self;
          },
          /**
           * Get/set the volume of this sound or of the Howl group. This method can optionally take 0, 1 or 2 arguments.
           *   volume() -> Returns the group's volume value.
           *   volume(id) -> Returns the sound id's current volume.
           *   volume(vol) -> Sets the volume of all sounds in this Howl group.
           *   volume(vol, id) -> Sets the volume of passed sound id.
           * @return {Howl/Number} Returns self or current volume.
           */
          volume: function() {
            var self = this;
            var args = arguments;
            var vol, id;
            if (args.length === 0) {
              return self._volume;
            } else if (args.length === 1 || args.length === 2 && typeof args[1] === "undefined") {
              var ids = self._getSoundIds();
              var index = ids.indexOf(args[0]);
              if (index >= 0) {
                id = parseInt(args[0], 10);
              } else {
                vol = parseFloat(args[0]);
              }
            } else if (args.length >= 2) {
              vol = parseFloat(args[0]);
              id = parseInt(args[1], 10);
            }
            var sound;
            if (typeof vol !== "undefined" && vol >= 0 && vol <= 1) {
              if (self._state !== "loaded" || self._playLock) {
                self._queue.push({
                  event: "volume",
                  action: function() {
                    self.volume.apply(self, args);
                  }
                });
                return self;
              }
              if (typeof id === "undefined") {
                self._volume = vol;
              }
              id = self._getSoundIds(id);
              for (var i = 0; i < id.length; i++) {
                sound = self._soundById(id[i]);
                if (sound) {
                  sound._volume = vol;
                  if (!args[2]) {
                    self._stopFade(id[i]);
                  }
                  if (self._webAudio && sound._node && !sound._muted) {
                    sound._node.gain.setValueAtTime(vol, Howler2.ctx.currentTime);
                  } else if (sound._node && !sound._muted) {
                    sound._node.volume = vol * Howler2.volume();
                  }
                  self._emit("volume", sound._id);
                }
              }
            } else {
              sound = id ? self._soundById(id) : self._sounds[0];
              return sound ? sound._volume : 0;
            }
            return self;
          },
          /**
           * Fade a currently playing sound between two volumes (if no id is passed, all sounds will fade).
           * @param  {Number} from The value to fade from (0.0 to 1.0).
           * @param  {Number} to   The volume to fade to (0.0 to 1.0).
           * @param  {Number} len  Time in milliseconds to fade.
           * @param  {Number} id   The sound id (omit to fade all sounds).
           * @return {Howl}
           */
          fade: function(from, to, len, id) {
            var self = this;
            if (self._state !== "loaded" || self._playLock) {
              self._queue.push({
                event: "fade",
                action: function() {
                  self.fade(from, to, len, id);
                }
              });
              return self;
            }
            from = Math.min(Math.max(0, parseFloat(from)), 1);
            to = Math.min(Math.max(0, parseFloat(to)), 1);
            len = parseFloat(len);
            self.volume(from, id);
            var ids = self._getSoundIds(id);
            for (var i = 0; i < ids.length; i++) {
              var sound = self._soundById(ids[i]);
              if (sound) {
                if (!id) {
                  self._stopFade(ids[i]);
                }
                if (self._webAudio && !sound._muted) {
                  var currentTime = Howler2.ctx.currentTime;
                  var end = currentTime + len / 1e3;
                  sound._volume = from;
                  sound._node.gain.setValueAtTime(from, currentTime);
                  sound._node.gain.linearRampToValueAtTime(to, end);
                }
                self._startFadeInterval(sound, from, to, len, ids[i], typeof id === "undefined");
              }
            }
            return self;
          },
          /**
           * Starts the internal interval to fade a sound.
           * @param  {Object} sound Reference to sound to fade.
           * @param  {Number} from The value to fade from (0.0 to 1.0).
           * @param  {Number} to   The volume to fade to (0.0 to 1.0).
           * @param  {Number} len  Time in milliseconds to fade.
           * @param  {Number} id   The sound id to fade.
           * @param  {Boolean} isGroup   If true, set the volume on the group.
           */
          _startFadeInterval: function(sound, from, to, len, id, isGroup) {
            var self = this;
            var vol = from;
            var diff = to - from;
            var steps = Math.abs(diff / 0.01);
            var stepLen = Math.max(4, steps > 0 ? len / steps : len);
            var lastTick = Date.now();
            sound._fadeTo = to;
            sound._interval = setInterval(function() {
              var tick = (Date.now() - lastTick) / len;
              lastTick = Date.now();
              vol += diff * tick;
              vol = Math.round(vol * 100) / 100;
              if (diff < 0) {
                vol = Math.max(to, vol);
              } else {
                vol = Math.min(to, vol);
              }
              if (self._webAudio) {
                sound._volume = vol;
              } else {
                self.volume(vol, sound._id, true);
              }
              if (isGroup) {
                self._volume = vol;
              }
              if (to < from && vol <= to || to > from && vol >= to) {
                clearInterval(sound._interval);
                sound._interval = null;
                sound._fadeTo = null;
                self.volume(to, sound._id);
                self._emit("fade", sound._id);
              }
            }, stepLen);
          },
          /**
           * Internal method that stops the currently playing fade when
           * a new fade starts, volume is changed or the sound is stopped.
           * @param  {Number} id The sound id.
           * @return {Howl}
           */
          _stopFade: function(id) {
            var self = this;
            var sound = self._soundById(id);
            if (sound && sound._interval) {
              if (self._webAudio) {
                sound._node.gain.cancelScheduledValues(Howler2.ctx.currentTime);
              }
              clearInterval(sound._interval);
              sound._interval = null;
              self.volume(sound._fadeTo, id);
              sound._fadeTo = null;
              self._emit("fade", id);
            }
            return self;
          },
          /**
           * Get/set the loop parameter on a sound. This method can optionally take 0, 1 or 2 arguments.
           *   loop() -> Returns the group's loop value.
           *   loop(id) -> Returns the sound id's loop value.
           *   loop(loop) -> Sets the loop value for all sounds in this Howl group.
           *   loop(loop, id) -> Sets the loop value of passed sound id.
           * @return {Howl/Boolean} Returns self or current loop value.
           */
          loop: function() {
            var self = this;
            var args = arguments;
            var loop, id, sound;
            if (args.length === 0) {
              return self._loop;
            } else if (args.length === 1) {
              if (typeof args[0] === "boolean") {
                loop = args[0];
                self._loop = loop;
              } else {
                sound = self._soundById(parseInt(args[0], 10));
                return sound ? sound._loop : false;
              }
            } else if (args.length === 2) {
              loop = args[0];
              id = parseInt(args[1], 10);
            }
            var ids = self._getSoundIds(id);
            for (var i = 0; i < ids.length; i++) {
              sound = self._soundById(ids[i]);
              if (sound) {
                sound._loop = loop;
                if (self._webAudio && sound._node && sound._node.bufferSource) {
                  sound._node.bufferSource.loop = loop;
                  if (loop) {
                    sound._node.bufferSource.loopStart = sound._start || 0;
                    sound._node.bufferSource.loopEnd = sound._stop;
                    if (self.playing(ids[i])) {
                      self.pause(ids[i], true);
                      self.play(ids[i], true);
                    }
                  }
                }
              }
            }
            return self;
          },
          /**
           * Get/set the playback rate of a sound. This method can optionally take 0, 1 or 2 arguments.
           *   rate() -> Returns the first sound node's current playback rate.
           *   rate(id) -> Returns the sound id's current playback rate.
           *   rate(rate) -> Sets the playback rate of all sounds in this Howl group.
           *   rate(rate, id) -> Sets the playback rate of passed sound id.
           * @return {Howl/Number} Returns self or the current playback rate.
           */
          rate: function() {
            var self = this;
            var args = arguments;
            var rate, id;
            if (args.length === 0) {
              id = self._sounds[0]._id;
            } else if (args.length === 1) {
              var ids = self._getSoundIds();
              var index = ids.indexOf(args[0]);
              if (index >= 0) {
                id = parseInt(args[0], 10);
              } else {
                rate = parseFloat(args[0]);
              }
            } else if (args.length === 2) {
              rate = parseFloat(args[0]);
              id = parseInt(args[1], 10);
            }
            var sound;
            if (typeof rate === "number") {
              if (self._state !== "loaded" || self._playLock) {
                self._queue.push({
                  event: "rate",
                  action: function() {
                    self.rate.apply(self, args);
                  }
                });
                return self;
              }
              if (typeof id === "undefined") {
                self._rate = rate;
              }
              id = self._getSoundIds(id);
              for (var i = 0; i < id.length; i++) {
                sound = self._soundById(id[i]);
                if (sound) {
                  if (self.playing(id[i])) {
                    sound._rateSeek = self.seek(id[i]);
                    sound._playStart = self._webAudio ? Howler2.ctx.currentTime : sound._playStart;
                  }
                  sound._rate = rate;
                  if (self._webAudio && sound._node && sound._node.bufferSource) {
                    sound._node.bufferSource.playbackRate.setValueAtTime(rate, Howler2.ctx.currentTime);
                  } else if (sound._node) {
                    sound._node.playbackRate = rate;
                  }
                  var seek = self.seek(id[i]);
                  var duration = (self._sprite[sound._sprite][0] + self._sprite[sound._sprite][1]) / 1e3 - seek;
                  var timeout = duration * 1e3 / Math.abs(sound._rate);
                  if (self._endTimers[id[i]] || !sound._paused) {
                    self._clearTimer(id[i]);
                    self._endTimers[id[i]] = setTimeout(self._ended.bind(self, sound), timeout);
                  }
                  self._emit("rate", sound._id);
                }
              }
            } else {
              sound = self._soundById(id);
              return sound ? sound._rate : self._rate;
            }
            return self;
          },
          /**
           * Get/set the seek position of a sound. This method can optionally take 0, 1 or 2 arguments.
           *   seek() -> Returns the first sound node's current seek position.
           *   seek(id) -> Returns the sound id's current seek position.
           *   seek(seek) -> Sets the seek position of the first sound node.
           *   seek(seek, id) -> Sets the seek position of passed sound id.
           * @return {Howl/Number} Returns self or the current seek position.
           */
          seek: function() {
            var self = this;
            var args = arguments;
            var seek, id;
            if (args.length === 0) {
              if (self._sounds.length) {
                id = self._sounds[0]._id;
              }
            } else if (args.length === 1) {
              var ids = self._getSoundIds();
              var index = ids.indexOf(args[0]);
              if (index >= 0) {
                id = parseInt(args[0], 10);
              } else if (self._sounds.length) {
                id = self._sounds[0]._id;
                seek = parseFloat(args[0]);
              }
            } else if (args.length === 2) {
              seek = parseFloat(args[0]);
              id = parseInt(args[1], 10);
            }
            if (typeof id === "undefined") {
              return 0;
            }
            if (typeof seek === "number" && (self._state !== "loaded" || self._playLock)) {
              self._queue.push({
                event: "seek",
                action: function() {
                  self.seek.apply(self, args);
                }
              });
              return self;
            }
            var sound = self._soundById(id);
            if (sound) {
              if (typeof seek === "number" && seek >= 0) {
                var playing = self.playing(id);
                if (playing) {
                  self.pause(id, true);
                }
                sound._seek = seek;
                sound._ended = false;
                self._clearTimer(id);
                if (!self._webAudio && sound._node && !isNaN(sound._node.duration)) {
                  sound._node.currentTime = seek;
                }
                var seekAndEmit = function() {
                  if (playing) {
                    self.play(id, true);
                  }
                  self._emit("seek", id);
                };
                if (playing && !self._webAudio) {
                  var emitSeek = function() {
                    if (!self._playLock) {
                      seekAndEmit();
                    } else {
                      setTimeout(emitSeek, 0);
                    }
                  };
                  setTimeout(emitSeek, 0);
                } else {
                  seekAndEmit();
                }
              } else {
                if (self._webAudio) {
                  var realTime = self.playing(id) ? Howler2.ctx.currentTime - sound._playStart : 0;
                  var rateSeek = sound._rateSeek ? sound._rateSeek - sound._seek : 0;
                  return sound._seek + (rateSeek + realTime * Math.abs(sound._rate));
                } else {
                  return sound._node.currentTime;
                }
              }
            }
            return self;
          },
          /**
           * Check if a specific sound is currently playing or not (if id is provided), or check if at least one of the sounds in the group is playing or not.
           * @param  {Number}  id The sound id to check. If none is passed, the whole sound group is checked.
           * @return {Boolean} True if playing and false if not.
           */
          playing: function(id) {
            var self = this;
            if (typeof id === "number") {
              var sound = self._soundById(id);
              return sound ? !sound._paused : false;
            }
            for (var i = 0; i < self._sounds.length; i++) {
              if (!self._sounds[i]._paused) {
                return true;
              }
            }
            return false;
          },
          /**
           * Get the duration of this sound. Passing a sound id will return the sprite duration.
           * @param  {Number} id The sound id to check. If none is passed, return full source duration.
           * @return {Number} Audio duration in seconds.
           */
          duration: function(id) {
            var self = this;
            var duration = self._duration;
            var sound = self._soundById(id);
            if (sound) {
              duration = self._sprite[sound._sprite][1] / 1e3;
            }
            return duration;
          },
          /**
           * Returns the current loaded state of this Howl.
           * @return {String} 'unloaded', 'loading', 'loaded'
           */
          state: function() {
            return this._state;
          },
          /**
           * Unload and destroy the current Howl object.
           * This will immediately stop all sound instances attached to this group.
           */
          unload: function() {
            var self = this;
            var sounds = self._sounds;
            for (var i = 0; i < sounds.length; i++) {
              if (!sounds[i]._paused) {
                self.stop(sounds[i]._id);
              }
              if (!self._webAudio) {
                self._clearSound(sounds[i]._node);
                sounds[i]._node.removeEventListener("error", sounds[i]._errorFn, false);
                sounds[i]._node.removeEventListener(Howler2._canPlayEvent, sounds[i]._loadFn, false);
                sounds[i]._node.removeEventListener("ended", sounds[i]._endFn, false);
                Howler2._releaseHtml5Audio(sounds[i]._node);
              }
              delete sounds[i]._node;
              self._clearTimer(sounds[i]._id);
            }
            var index = Howler2._howls.indexOf(self);
            if (index >= 0) {
              Howler2._howls.splice(index, 1);
            }
            var remCache = true;
            for (i = 0; i < Howler2._howls.length; i++) {
              if (Howler2._howls[i]._src === self._src || self._src.indexOf(Howler2._howls[i]._src) >= 0) {
                remCache = false;
                break;
              }
            }
            if (cache && remCache) {
              delete cache[self._src];
            }
            Howler2.noAudio = false;
            self._state = "unloaded";
            self._sounds = [];
            self = null;
            return null;
          },
          /**
           * Listen to a custom event.
           * @param  {String}   event Event name.
           * @param  {Function} fn    Listener to call.
           * @param  {Number}   id    (optional) Only listen to events for this sound.
           * @param  {Number}   once  (INTERNAL) Marks event to fire only once.
           * @return {Howl}
           */
          on: function(event, fn, id, once) {
            var self = this;
            var events = self["_on" + event];
            if (typeof fn === "function") {
              events.push(once ? { id, fn, once } : { id, fn });
            }
            return self;
          },
          /**
           * Remove a custom event. Call without parameters to remove all events.
           * @param  {String}   event Event name.
           * @param  {Function} fn    Listener to remove. Leave empty to remove all.
           * @param  {Number}   id    (optional) Only remove events for this sound.
           * @return {Howl}
           */
          off: function(event, fn, id) {
            var self = this;
            var events = self["_on" + event];
            var i = 0;
            if (typeof fn === "number") {
              id = fn;
              fn = null;
            }
            if (fn || id) {
              for (i = 0; i < events.length; i++) {
                var isId = id === events[i].id;
                if (fn === events[i].fn && isId || !fn && isId) {
                  events.splice(i, 1);
                  break;
                }
              }
            } else if (event) {
              self["_on" + event] = [];
            } else {
              var keys = Object.keys(self);
              for (i = 0; i < keys.length; i++) {
                if (keys[i].indexOf("_on") === 0 && Array.isArray(self[keys[i]])) {
                  self[keys[i]] = [];
                }
              }
            }
            return self;
          },
          /**
           * Listen to a custom event and remove it once fired.
           * @param  {String}   event Event name.
           * @param  {Function} fn    Listener to call.
           * @param  {Number}   id    (optional) Only listen to events for this sound.
           * @return {Howl}
           */
          once: function(event, fn, id) {
            var self = this;
            self.on(event, fn, id, 1);
            return self;
          },
          /**
           * Emit all events of a specific type and pass the sound id.
           * @param  {String} event Event name.
           * @param  {Number} id    Sound ID.
           * @param  {Number} msg   Message to go with event.
           * @return {Howl}
           */
          _emit: function(event, id, msg) {
            var self = this;
            var events = self["_on" + event];
            for (var i = events.length - 1; i >= 0; i--) {
              if (!events[i].id || events[i].id === id || event === "load") {
                setTimeout(function(fn) {
                  fn.call(this, id, msg);
                }.bind(self, events[i].fn), 0);
                if (events[i].once) {
                  self.off(event, events[i].fn, events[i].id);
                }
              }
            }
            self._loadQueue(event);
            return self;
          },
          /**
           * Queue of actions initiated before the sound has loaded.
           * These will be called in sequence, with the next only firing
           * after the previous has finished executing (even if async like play).
           * @return {Howl}
           */
          _loadQueue: function(event) {
            var self = this;
            if (self._queue.length > 0) {
              var task = self._queue[0];
              if (task.event === event) {
                self._queue.shift();
                self._loadQueue();
              }
              if (!event) {
                task.action();
              }
            }
            return self;
          },
          /**
           * Fired when playback ends at the end of the duration.
           * @param  {Sound} sound The sound object to work with.
           * @return {Howl}
           */
          _ended: function(sound) {
            var self = this;
            var sprite = sound._sprite;
            if (!self._webAudio && sound._node && !sound._node.paused && !sound._node.ended && sound._node.currentTime < sound._stop) {
              setTimeout(self._ended.bind(self, sound), 100);
              return self;
            }
            var loop = !!(sound._loop || self._sprite[sprite][2]);
            self._emit("end", sound._id);
            if (!self._webAudio && loop) {
              self.stop(sound._id, true).play(sound._id);
            }
            if (self._webAudio && loop) {
              self._emit("play", sound._id);
              sound._seek = sound._start || 0;
              sound._rateSeek = 0;
              sound._playStart = Howler2.ctx.currentTime;
              var timeout = (sound._stop - sound._start) * 1e3 / Math.abs(sound._rate);
              self._endTimers[sound._id] = setTimeout(self._ended.bind(self, sound), timeout);
            }
            if (self._webAudio && !loop) {
              sound._paused = true;
              sound._ended = true;
              sound._seek = sound._start || 0;
              sound._rateSeek = 0;
              self._clearTimer(sound._id);
              self._cleanBuffer(sound._node);
              Howler2._autoSuspend();
            }
            if (!self._webAudio && !loop) {
              self.stop(sound._id, true);
            }
            return self;
          },
          /**
           * Clear the end timer for a sound playback.
           * @param  {Number} id The sound ID.
           * @return {Howl}
           */
          _clearTimer: function(id) {
            var self = this;
            if (self._endTimers[id]) {
              if (typeof self._endTimers[id] !== "function") {
                clearTimeout(self._endTimers[id]);
              } else {
                var sound = self._soundById(id);
                if (sound && sound._node) {
                  sound._node.removeEventListener("ended", self._endTimers[id], false);
                }
              }
              delete self._endTimers[id];
            }
            return self;
          },
          /**
           * Return the sound identified by this ID, or return null.
           * @param  {Number} id Sound ID
           * @return {Object}    Sound object or null.
           */
          _soundById: function(id) {
            var self = this;
            for (var i = 0; i < self._sounds.length; i++) {
              if (id === self._sounds[i]._id) {
                return self._sounds[i];
              }
            }
            return null;
          },
          /**
           * Return an inactive sound from the pool or create a new one.
           * @return {Sound} Sound playback object.
           */
          _inactiveSound: function() {
            var self = this;
            self._drain();
            for (var i = 0; i < self._sounds.length; i++) {
              if (self._sounds[i]._ended) {
                return self._sounds[i].reset();
              }
            }
            return new Sound2(self);
          },
          /**
           * Drain excess inactive sounds from the pool.
           */
          _drain: function() {
            var self = this;
            var limit = self._pool;
            var cnt = 0;
            var i = 0;
            if (self._sounds.length < limit) {
              return;
            }
            for (i = 0; i < self._sounds.length; i++) {
              if (self._sounds[i]._ended) {
                cnt++;
              }
            }
            for (i = self._sounds.length - 1; i >= 0; i--) {
              if (cnt <= limit) {
                return;
              }
              if (self._sounds[i]._ended) {
                if (self._webAudio && self._sounds[i]._node) {
                  self._sounds[i]._node.disconnect(0);
                }
                self._sounds.splice(i, 1);
                cnt--;
              }
            }
          },
          /**
           * Get all ID's from the sounds pool.
           * @param  {Number} id Only return one ID if one is passed.
           * @return {Array}    Array of IDs.
           */
          _getSoundIds: function(id) {
            var self = this;
            if (typeof id === "undefined") {
              var ids = [];
              for (var i = 0; i < self._sounds.length; i++) {
                ids.push(self._sounds[i]._id);
              }
              return ids;
            } else {
              return [id];
            }
          },
          /**
           * Load the sound back into the buffer source.
           * @param  {Sound} sound The sound object to work with.
           * @return {Howl}
           */
          _refreshBuffer: function(sound) {
            var self = this;
            sound._node.bufferSource = Howler2.ctx.createBufferSource();
            sound._node.bufferSource.buffer = cache[self._src];
            if (sound._panner) {
              sound._node.bufferSource.connect(sound._panner);
            } else {
              sound._node.bufferSource.connect(sound._node);
            }
            sound._node.bufferSource.loop = sound._loop;
            if (sound._loop) {
              sound._node.bufferSource.loopStart = sound._start || 0;
              sound._node.bufferSource.loopEnd = sound._stop || 0;
            }
            sound._node.bufferSource.playbackRate.setValueAtTime(sound._rate, Howler2.ctx.currentTime);
            return self;
          },
          /**
           * Prevent memory leaks by cleaning up the buffer source after playback.
           * @param  {Object} node Sound's audio node containing the buffer source.
           * @return {Howl}
           */
          _cleanBuffer: function(node) {
            var self = this;
            var isIOS = Howler2._navigator && Howler2._navigator.vendor.indexOf("Apple") >= 0;
            if (!node.bufferSource) {
              return self;
            }
            if (Howler2._scratchBuffer && node.bufferSource) {
              node.bufferSource.onended = null;
              node.bufferSource.disconnect(0);
              if (isIOS) {
                try {
                  node.bufferSource.buffer = Howler2._scratchBuffer;
                } catch (e) {
                }
              }
            }
            node.bufferSource = null;
            return self;
          },
          /**
           * Set the source to a 0-second silence to stop any downloading (except in IE).
           * @param  {Object} node Audio node to clear.
           */
          _clearSound: function(node) {
            var checkIE = /MSIE |Trident\//.test(Howler2._navigator && Howler2._navigator.userAgent);
            if (!checkIE) {
              node.src = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
            }
          }
        };
        var Sound2 = function(howl) {
          this._parent = howl;
          this.init();
        };
        Sound2.prototype = {
          /**
           * Initialize a new Sound object.
           * @return {Sound}
           */
          init: function() {
            var self = this;
            var parent = self._parent;
            self._muted = parent._muted;
            self._loop = parent._loop;
            self._volume = parent._volume;
            self._rate = parent._rate;
            self._seek = 0;
            self._paused = true;
            self._ended = true;
            self._sprite = "__default";
            self._id = ++Howler2._counter;
            parent._sounds.push(self);
            self.create();
            return self;
          },
          /**
           * Create and setup a new sound object, whether HTML5 Audio or Web Audio.
           * @return {Sound}
           */
          create: function() {
            var self = this;
            var parent = self._parent;
            var volume = Howler2._muted || self._muted || self._parent._muted ? 0 : self._volume;
            if (parent._webAudio) {
              self._node = typeof Howler2.ctx.createGain === "undefined" ? Howler2.ctx.createGainNode() : Howler2.ctx.createGain();
              self._node.gain.setValueAtTime(volume, Howler2.ctx.currentTime);
              self._node.paused = true;
              self._node.connect(Howler2.masterGain);
            } else if (!Howler2.noAudio) {
              self._node = Howler2._obtainHtml5Audio();
              self._errorFn = self._errorListener.bind(self);
              self._node.addEventListener("error", self._errorFn, false);
              self._loadFn = self._loadListener.bind(self);
              self._node.addEventListener(Howler2._canPlayEvent, self._loadFn, false);
              self._endFn = self._endListener.bind(self);
              self._node.addEventListener("ended", self._endFn, false);
              self._node.src = parent._src;
              self._node.preload = parent._preload === true ? "auto" : parent._preload;
              self._node.volume = volume * Howler2.volume();
              self._node.load();
            }
            return self;
          },
          /**
           * Reset the parameters of this sound to the original state (for recycle).
           * @return {Sound}
           */
          reset: function() {
            var self = this;
            var parent = self._parent;
            self._muted = parent._muted;
            self._loop = parent._loop;
            self._volume = parent._volume;
            self._rate = parent._rate;
            self._seek = 0;
            self._rateSeek = 0;
            self._paused = true;
            self._ended = true;
            self._sprite = "__default";
            self._id = ++Howler2._counter;
            return self;
          },
          /**
           * HTML5 Audio error listener callback.
           */
          _errorListener: function() {
            var self = this;
            self._parent._emit("loaderror", self._id, self._node.error ? self._node.error.code : 0);
            self._node.removeEventListener("error", self._errorFn, false);
          },
          /**
           * HTML5 Audio canplaythrough listener callback.
           */
          _loadListener: function() {
            var self = this;
            var parent = self._parent;
            parent._duration = Math.ceil(self._node.duration * 10) / 10;
            if (Object.keys(parent._sprite).length === 0) {
              parent._sprite = { __default: [0, parent._duration * 1e3] };
            }
            if (parent._state !== "loaded") {
              parent._state = "loaded";
              parent._emit("load");
              parent._loadQueue();
            }
            self._node.removeEventListener(Howler2._canPlayEvent, self._loadFn, false);
          },
          /**
           * HTML5 Audio ended listener callback.
           */
          _endListener: function() {
            var self = this;
            var parent = self._parent;
            if (parent._duration === Infinity) {
              parent._duration = Math.ceil(self._node.duration * 10) / 10;
              if (parent._sprite.__default[1] === Infinity) {
                parent._sprite.__default[1] = parent._duration * 1e3;
              }
              parent._ended(self);
            }
            self._node.removeEventListener("ended", self._endFn, false);
          }
        };
        var cache = {};
        var loadBuffer = function(self) {
          var url = self._src;
          if (cache[url]) {
            self._duration = cache[url].duration;
            loadSound(self);
            return;
          }
          if (/^data:[^;]+;base64,/.test(url)) {
            var data = atob(url.split(",")[1]);
            var dataView = new Uint8Array(data.length);
            for (var i = 0; i < data.length; ++i) {
              dataView[i] = data.charCodeAt(i);
            }
            decodeAudioData(dataView.buffer, self);
          } else {
            var xhr = new XMLHttpRequest();
            xhr.open(self._xhr.method, url, true);
            xhr.withCredentials = self._xhr.withCredentials;
            xhr.responseType = "arraybuffer";
            if (self._xhr.headers) {
              Object.keys(self._xhr.headers).forEach(function(key) {
                xhr.setRequestHeader(key, self._xhr.headers[key]);
              });
            }
            xhr.onload = function() {
              var code = (xhr.status + "")[0];
              if (code !== "0" && code !== "2" && code !== "3") {
                self._emit("loaderror", null, "Failed loading audio file with status: " + xhr.status + ".");
                return;
              }
              decodeAudioData(xhr.response, self);
            };
            xhr.onerror = function() {
              if (self._webAudio) {
                self._html5 = true;
                self._webAudio = false;
                self._sounds = [];
                delete cache[url];
                self.load();
              }
            };
            safeXhrSend(xhr);
          }
        };
        var safeXhrSend = function(xhr) {
          try {
            xhr.send();
          } catch (e) {
            xhr.onerror();
          }
        };
        var decodeAudioData = function(arraybuffer, self) {
          var error = function() {
            self._emit("loaderror", null, "Decoding audio data failed.");
          };
          var success = function(buffer) {
            if (buffer && self._sounds.length > 0) {
              cache[self._src] = buffer;
              loadSound(self, buffer);
            } else {
              error();
            }
          };
          if (typeof Promise !== "undefined" && Howler2.ctx.decodeAudioData.length === 1) {
            Howler2.ctx.decodeAudioData(arraybuffer).then(success).catch(error);
          } else {
            Howler2.ctx.decodeAudioData(arraybuffer, success, error);
          }
        };
        var loadSound = function(self, buffer) {
          if (buffer && !self._duration) {
            self._duration = buffer.duration;
          }
          if (Object.keys(self._sprite).length === 0) {
            self._sprite = { __default: [0, self._duration * 1e3] };
          }
          if (self._state !== "loaded") {
            self._state = "loaded";
            self._emit("load");
            self._loadQueue();
          }
        };
        var setupAudioContext = function() {
          if (!Howler2.usingWebAudio) {
            return;
          }
          try {
            if (typeof AudioContext !== "undefined") {
              Howler2.ctx = new AudioContext();
            } else if (typeof webkitAudioContext !== "undefined") {
              Howler2.ctx = new webkitAudioContext();
            } else {
              Howler2.usingWebAudio = false;
            }
          } catch (e) {
            Howler2.usingWebAudio = false;
          }
          if (!Howler2.ctx) {
            Howler2.usingWebAudio = false;
          }
          var iOS = /iP(hone|od|ad)/.test(Howler2._navigator && Howler2._navigator.platform);
          var appVersion = Howler2._navigator && Howler2._navigator.appVersion.match(/OS (\d+)_(\d+)_?(\d+)?/);
          var version = appVersion ? parseInt(appVersion[1], 10) : null;
          if (iOS && version && version < 9) {
            var safari = /safari/.test(Howler2._navigator && Howler2._navigator.userAgent.toLowerCase());
            if (Howler2._navigator && !safari) {
              Howler2.usingWebAudio = false;
            }
          }
          if (Howler2.usingWebAudio) {
            Howler2.masterGain = typeof Howler2.ctx.createGain === "undefined" ? Howler2.ctx.createGainNode() : Howler2.ctx.createGain();
            Howler2.masterGain.gain.setValueAtTime(Howler2._muted ? 0 : Howler2._volume, Howler2.ctx.currentTime);
            Howler2.masterGain.connect(Howler2.ctx.destination);
          }
          Howler2._setup();
        };
        if (typeof define === "function" && define.amd) {
          define([], function() {
            return {
              Howler: Howler2,
              Howl: Howl2
            };
          });
        }
        if (typeof exports !== "undefined") {
          exports.Howler = Howler2;
          exports.Howl = Howl2;
        }
        if (typeof global !== "undefined") {
          global.HowlerGlobal = HowlerGlobal2;
          global.Howler = Howler2;
          global.Howl = Howl2;
          global.Sound = Sound2;
        } else if (typeof window !== "undefined") {
          window.HowlerGlobal = HowlerGlobal2;
          window.Howler = Howler2;
          window.Howl = Howl2;
          window.Sound = Sound2;
        }
      })();
      (function() {
        "use strict";
        HowlerGlobal.prototype._pos = [0, 0, 0];
        HowlerGlobal.prototype._orientation = [0, 0, -1, 0, 1, 0];
        HowlerGlobal.prototype.stereo = function(pan) {
          var self = this;
          if (!self.ctx || !self.ctx.listener) {
            return self;
          }
          for (var i = self._howls.length - 1; i >= 0; i--) {
            self._howls[i].stereo(pan);
          }
          return self;
        };
        HowlerGlobal.prototype.pos = function(x2, y2, z2) {
          var self = this;
          if (!self.ctx || !self.ctx.listener) {
            return self;
          }
          y2 = typeof y2 !== "number" ? self._pos[1] : y2;
          z2 = typeof z2 !== "number" ? self._pos[2] : z2;
          if (typeof x2 === "number") {
            self._pos = [x2, y2, z2];
            if (typeof self.ctx.listener.positionX !== "undefined") {
              self.ctx.listener.positionX.setTargetAtTime(self._pos[0], Howler.ctx.currentTime, 0.1);
              self.ctx.listener.positionY.setTargetAtTime(self._pos[1], Howler.ctx.currentTime, 0.1);
              self.ctx.listener.positionZ.setTargetAtTime(self._pos[2], Howler.ctx.currentTime, 0.1);
            } else {
              self.ctx.listener.setPosition(self._pos[0], self._pos[1], self._pos[2]);
            }
          } else {
            return self._pos;
          }
          return self;
        };
        HowlerGlobal.prototype.orientation = function(x2, y2, z2, xUp, yUp, zUp) {
          var self = this;
          if (!self.ctx || !self.ctx.listener) {
            return self;
          }
          var or = self._orientation;
          y2 = typeof y2 !== "number" ? or[1] : y2;
          z2 = typeof z2 !== "number" ? or[2] : z2;
          xUp = typeof xUp !== "number" ? or[3] : xUp;
          yUp = typeof yUp !== "number" ? or[4] : yUp;
          zUp = typeof zUp !== "number" ? or[5] : zUp;
          if (typeof x2 === "number") {
            self._orientation = [x2, y2, z2, xUp, yUp, zUp];
            if (typeof self.ctx.listener.forwardX !== "undefined") {
              self.ctx.listener.forwardX.setTargetAtTime(x2, Howler.ctx.currentTime, 0.1);
              self.ctx.listener.forwardY.setTargetAtTime(y2, Howler.ctx.currentTime, 0.1);
              self.ctx.listener.forwardZ.setTargetAtTime(z2, Howler.ctx.currentTime, 0.1);
              self.ctx.listener.upX.setTargetAtTime(xUp, Howler.ctx.currentTime, 0.1);
              self.ctx.listener.upY.setTargetAtTime(yUp, Howler.ctx.currentTime, 0.1);
              self.ctx.listener.upZ.setTargetAtTime(zUp, Howler.ctx.currentTime, 0.1);
            } else {
              self.ctx.listener.setOrientation(x2, y2, z2, xUp, yUp, zUp);
            }
          } else {
            return or;
          }
          return self;
        };
        Howl.prototype.init = /* @__PURE__ */ function(_super) {
          return function(o) {
            var self = this;
            self._orientation = o.orientation || [1, 0, 0];
            self._stereo = o.stereo || null;
            self._pos = o.pos || null;
            self._pannerAttr = {
              coneInnerAngle: typeof o.coneInnerAngle !== "undefined" ? o.coneInnerAngle : 360,
              coneOuterAngle: typeof o.coneOuterAngle !== "undefined" ? o.coneOuterAngle : 360,
              coneOuterGain: typeof o.coneOuterGain !== "undefined" ? o.coneOuterGain : 0,
              distanceModel: typeof o.distanceModel !== "undefined" ? o.distanceModel : "inverse",
              maxDistance: typeof o.maxDistance !== "undefined" ? o.maxDistance : 1e4,
              panningModel: typeof o.panningModel !== "undefined" ? o.panningModel : "HRTF",
              refDistance: typeof o.refDistance !== "undefined" ? o.refDistance : 1,
              rolloffFactor: typeof o.rolloffFactor !== "undefined" ? o.rolloffFactor : 1
            };
            self._onstereo = o.onstereo ? [{ fn: o.onstereo }] : [];
            self._onpos = o.onpos ? [{ fn: o.onpos }] : [];
            self._onorientation = o.onorientation ? [{ fn: o.onorientation }] : [];
            return _super.call(this, o);
          };
        }(Howl.prototype.init);
        Howl.prototype.stereo = function(pan, id) {
          var self = this;
          if (!self._webAudio) {
            return self;
          }
          if (self._state !== "loaded") {
            self._queue.push({
              event: "stereo",
              action: function() {
                self.stereo(pan, id);
              }
            });
            return self;
          }
          var pannerType = typeof Howler.ctx.createStereoPanner === "undefined" ? "spatial" : "stereo";
          if (typeof id === "undefined") {
            if (typeof pan === "number") {
              self._stereo = pan;
              self._pos = [pan, 0, 0];
            } else {
              return self._stereo;
            }
          }
          var ids = self._getSoundIds(id);
          for (var i = 0; i < ids.length; i++) {
            var sound = self._soundById(ids[i]);
            if (sound) {
              if (typeof pan === "number") {
                sound._stereo = pan;
                sound._pos = [pan, 0, 0];
                if (sound._node) {
                  sound._pannerAttr.panningModel = "equalpower";
                  if (!sound._panner || !sound._panner.pan) {
                    setupPanner(sound, pannerType);
                  }
                  if (pannerType === "spatial") {
                    if (typeof sound._panner.positionX !== "undefined") {
                      sound._panner.positionX.setValueAtTime(pan, Howler.ctx.currentTime);
                      sound._panner.positionY.setValueAtTime(0, Howler.ctx.currentTime);
                      sound._panner.positionZ.setValueAtTime(0, Howler.ctx.currentTime);
                    } else {
                      sound._panner.setPosition(pan, 0, 0);
                    }
                  } else {
                    sound._panner.pan.setValueAtTime(pan, Howler.ctx.currentTime);
                  }
                }
                self._emit("stereo", sound._id);
              } else {
                return sound._stereo;
              }
            }
          }
          return self;
        };
        Howl.prototype.pos = function(x2, y2, z2, id) {
          var self = this;
          if (!self._webAudio) {
            return self;
          }
          if (self._state !== "loaded") {
            self._queue.push({
              event: "pos",
              action: function() {
                self.pos(x2, y2, z2, id);
              }
            });
            return self;
          }
          y2 = typeof y2 !== "number" ? 0 : y2;
          z2 = typeof z2 !== "number" ? -0.5 : z2;
          if (typeof id === "undefined") {
            if (typeof x2 === "number") {
              self._pos = [x2, y2, z2];
            } else {
              return self._pos;
            }
          }
          var ids = self._getSoundIds(id);
          for (var i = 0; i < ids.length; i++) {
            var sound = self._soundById(ids[i]);
            if (sound) {
              if (typeof x2 === "number") {
                sound._pos = [x2, y2, z2];
                if (sound._node) {
                  if (!sound._panner || sound._panner.pan) {
                    setupPanner(sound, "spatial");
                  }
                  if (typeof sound._panner.positionX !== "undefined") {
                    sound._panner.positionX.setValueAtTime(x2, Howler.ctx.currentTime);
                    sound._panner.positionY.setValueAtTime(y2, Howler.ctx.currentTime);
                    sound._panner.positionZ.setValueAtTime(z2, Howler.ctx.currentTime);
                  } else {
                    sound._panner.setPosition(x2, y2, z2);
                  }
                }
                self._emit("pos", sound._id);
              } else {
                return sound._pos;
              }
            }
          }
          return self;
        };
        Howl.prototype.orientation = function(x2, y2, z2, id) {
          var self = this;
          if (!self._webAudio) {
            return self;
          }
          if (self._state !== "loaded") {
            self._queue.push({
              event: "orientation",
              action: function() {
                self.orientation(x2, y2, z2, id);
              }
            });
            return self;
          }
          y2 = typeof y2 !== "number" ? self._orientation[1] : y2;
          z2 = typeof z2 !== "number" ? self._orientation[2] : z2;
          if (typeof id === "undefined") {
            if (typeof x2 === "number") {
              self._orientation = [x2, y2, z2];
            } else {
              return self._orientation;
            }
          }
          var ids = self._getSoundIds(id);
          for (var i = 0; i < ids.length; i++) {
            var sound = self._soundById(ids[i]);
            if (sound) {
              if (typeof x2 === "number") {
                sound._orientation = [x2, y2, z2];
                if (sound._node) {
                  if (!sound._panner) {
                    if (!sound._pos) {
                      sound._pos = self._pos || [0, 0, -0.5];
                    }
                    setupPanner(sound, "spatial");
                  }
                  if (typeof sound._panner.orientationX !== "undefined") {
                    sound._panner.orientationX.setValueAtTime(x2, Howler.ctx.currentTime);
                    sound._panner.orientationY.setValueAtTime(y2, Howler.ctx.currentTime);
                    sound._panner.orientationZ.setValueAtTime(z2, Howler.ctx.currentTime);
                  } else {
                    sound._panner.setOrientation(x2, y2, z2);
                  }
                }
                self._emit("orientation", sound._id);
              } else {
                return sound._orientation;
              }
            }
          }
          return self;
        };
        Howl.prototype.pannerAttr = function() {
          var self = this;
          var args = arguments;
          var o, id, sound;
          if (!self._webAudio) {
            return self;
          }
          if (args.length === 0) {
            return self._pannerAttr;
          } else if (args.length === 1) {
            if (typeof args[0] === "object") {
              o = args[0];
              if (typeof id === "undefined") {
                if (!o.pannerAttr) {
                  o.pannerAttr = {
                    coneInnerAngle: o.coneInnerAngle,
                    coneOuterAngle: o.coneOuterAngle,
                    coneOuterGain: o.coneOuterGain,
                    distanceModel: o.distanceModel,
                    maxDistance: o.maxDistance,
                    refDistance: o.refDistance,
                    rolloffFactor: o.rolloffFactor,
                    panningModel: o.panningModel
                  };
                }
                self._pannerAttr = {
                  coneInnerAngle: typeof o.pannerAttr.coneInnerAngle !== "undefined" ? o.pannerAttr.coneInnerAngle : self._coneInnerAngle,
                  coneOuterAngle: typeof o.pannerAttr.coneOuterAngle !== "undefined" ? o.pannerAttr.coneOuterAngle : self._coneOuterAngle,
                  coneOuterGain: typeof o.pannerAttr.coneOuterGain !== "undefined" ? o.pannerAttr.coneOuterGain : self._coneOuterGain,
                  distanceModel: typeof o.pannerAttr.distanceModel !== "undefined" ? o.pannerAttr.distanceModel : self._distanceModel,
                  maxDistance: typeof o.pannerAttr.maxDistance !== "undefined" ? o.pannerAttr.maxDistance : self._maxDistance,
                  refDistance: typeof o.pannerAttr.refDistance !== "undefined" ? o.pannerAttr.refDistance : self._refDistance,
                  rolloffFactor: typeof o.pannerAttr.rolloffFactor !== "undefined" ? o.pannerAttr.rolloffFactor : self._rolloffFactor,
                  panningModel: typeof o.pannerAttr.panningModel !== "undefined" ? o.pannerAttr.panningModel : self._panningModel
                };
              }
            } else {
              sound = self._soundById(parseInt(args[0], 10));
              return sound ? sound._pannerAttr : self._pannerAttr;
            }
          } else if (args.length === 2) {
            o = args[0];
            id = parseInt(args[1], 10);
          }
          var ids = self._getSoundIds(id);
          for (var i = 0; i < ids.length; i++) {
            sound = self._soundById(ids[i]);
            if (sound) {
              var pa = sound._pannerAttr;
              pa = {
                coneInnerAngle: typeof o.coneInnerAngle !== "undefined" ? o.coneInnerAngle : pa.coneInnerAngle,
                coneOuterAngle: typeof o.coneOuterAngle !== "undefined" ? o.coneOuterAngle : pa.coneOuterAngle,
                coneOuterGain: typeof o.coneOuterGain !== "undefined" ? o.coneOuterGain : pa.coneOuterGain,
                distanceModel: typeof o.distanceModel !== "undefined" ? o.distanceModel : pa.distanceModel,
                maxDistance: typeof o.maxDistance !== "undefined" ? o.maxDistance : pa.maxDistance,
                refDistance: typeof o.refDistance !== "undefined" ? o.refDistance : pa.refDistance,
                rolloffFactor: typeof o.rolloffFactor !== "undefined" ? o.rolloffFactor : pa.rolloffFactor,
                panningModel: typeof o.panningModel !== "undefined" ? o.panningModel : pa.panningModel
              };
              var panner = sound._panner;
              if (!panner) {
                if (!sound._pos) {
                  sound._pos = self._pos || [0, 0, -0.5];
                }
                setupPanner(sound, "spatial");
                panner = sound._panner;
              }
              panner.coneInnerAngle = pa.coneInnerAngle;
              panner.coneOuterAngle = pa.coneOuterAngle;
              panner.coneOuterGain = pa.coneOuterGain;
              panner.distanceModel = pa.distanceModel;
              panner.maxDistance = pa.maxDistance;
              panner.refDistance = pa.refDistance;
              panner.rolloffFactor = pa.rolloffFactor;
              panner.panningModel = pa.panningModel;
            }
          }
          return self;
        };
        Sound.prototype.init = /* @__PURE__ */ function(_super) {
          return function() {
            var self = this;
            var parent = self._parent;
            self._orientation = parent._orientation;
            self._stereo = parent._stereo;
            self._pos = parent._pos;
            self._pannerAttr = parent._pannerAttr;
            _super.call(this);
            if (self._stereo) {
              parent.stereo(self._stereo);
            } else if (self._pos) {
              parent.pos(self._pos[0], self._pos[1], self._pos[2], self._id);
            }
          };
        }(Sound.prototype.init);
        Sound.prototype.reset = /* @__PURE__ */ function(_super) {
          return function() {
            var self = this;
            var parent = self._parent;
            self._orientation = parent._orientation;
            self._stereo = parent._stereo;
            self._pos = parent._pos;
            self._pannerAttr = parent._pannerAttr;
            if (self._stereo) {
              parent.stereo(self._stereo);
            } else if (self._pos) {
              parent.pos(self._pos[0], self._pos[1], self._pos[2], self._id);
            } else if (self._panner) {
              self._panner.disconnect(0);
              self._panner = void 0;
              parent._refreshBuffer(self);
            }
            return _super.call(this);
          };
        }(Sound.prototype.reset);
        var setupPanner = function(sound, type) {
          type = type || "spatial";
          if (type === "spatial") {
            sound._panner = Howler.ctx.createPanner();
            sound._panner.coneInnerAngle = sound._pannerAttr.coneInnerAngle;
            sound._panner.coneOuterAngle = sound._pannerAttr.coneOuterAngle;
            sound._panner.coneOuterGain = sound._pannerAttr.coneOuterGain;
            sound._panner.distanceModel = sound._pannerAttr.distanceModel;
            sound._panner.maxDistance = sound._pannerAttr.maxDistance;
            sound._panner.refDistance = sound._pannerAttr.refDistance;
            sound._panner.rolloffFactor = sound._pannerAttr.rolloffFactor;
            sound._panner.panningModel = sound._pannerAttr.panningModel;
            if (typeof sound._panner.positionX !== "undefined") {
              sound._panner.positionX.setValueAtTime(sound._pos[0], Howler.ctx.currentTime);
              sound._panner.positionY.setValueAtTime(sound._pos[1], Howler.ctx.currentTime);
              sound._panner.positionZ.setValueAtTime(sound._pos[2], Howler.ctx.currentTime);
            } else {
              sound._panner.setPosition(sound._pos[0], sound._pos[1], sound._pos[2]);
            }
            if (typeof sound._panner.orientationX !== "undefined") {
              sound._panner.orientationX.setValueAtTime(sound._orientation[0], Howler.ctx.currentTime);
              sound._panner.orientationY.setValueAtTime(sound._orientation[1], Howler.ctx.currentTime);
              sound._panner.orientationZ.setValueAtTime(sound._orientation[2], Howler.ctx.currentTime);
            } else {
              sound._panner.setOrientation(sound._orientation[0], sound._orientation[1], sound._orientation[2]);
            }
          } else {
            sound._panner = Howler.ctx.createStereoPanner();
            sound._panner.pan.setValueAtTime(sound._stereo, Howler.ctx.currentTime);
          }
          sound._panner.connect(sound._node);
          if (!sound._paused) {
            sound._parent.pause(sound._id, true).play(sound._id, true);
          }
        };
      })();
    }
  });

  // src/data/items.js
  var ITEMS = {
    canned_food: { name: "Canned food", unit: "can", weight: 1, kind: "food", cal: 400, portion: 1 },
    dry_food: { name: "Rice or pasta (bag)", unit: "bag", weight: 2, kind: "food", cal: 3e3, portion: 0.25, needsCooking: true },
    peanut_butter: { name: "Peanut butter", unit: "jar", weight: 1, kind: "food", cal: 2600, portion: 0.25 },
    snacks: { name: "Snacks (crackers, bars)", unit: "pack", weight: 0.5, kind: "food", cal: 600, portion: 0.5 },
    formula: { name: "Liquid nutrition bag", unit: "bag", weight: 1, kind: "food", cal: 250, water: 8, portion: 1 },
    dog_food: { name: "Dog food bag", unit: "bag", weight: 15, kind: "dogfood", portion: 1 / 15 },
    energy_bar: { name: "Energy bar", unit: "bar", weight: 0.15, kind: "food", cal: 250, portion: 1 },
    canned_fruit: { name: "Canned fruit", unit: "can", weight: 1, kind: "food", cal: 300, water: 6, portion: 1 },
    instant_noodles: { name: "Instant noodles", unit: "pack", weight: 0.2, kind: "food", cal: 380, portion: 1 },
    chips: { name: "Bag of chips", unit: "bag", weight: 0.6, kind: "food", cal: 1400, portion: 0.5 },
    // From store cold cases, only until the store's fridges fail (decay row store_fridges).
    waxed_cheese: { name: "Waxed hard cheese", unit: "block", weight: 1, kind: "food", cal: 1600, portion: 0.25 },
    jerky: { name: "Beef jerky", unit: "pack", weight: 0.2, kind: "food", cal: 400, portion: 0.5 },
    // Fresh food spoils (perish: days at room temperature; engine/food.js). From fishing and hunting.
    fresh_fish: { name: "Fresh fish", unit: "fish", weight: 1.5, kind: "food", cal: 700, portion: 1, needsCooking: true, perish: 2 },
    raw_meat: { name: "Raw meat", unit: "lb", weight: 1, kind: "food", cal: 900, portion: 1, needsCooking: true, perish: 2 },
    // From the garden (engine/garden.js, data/crops.js). Fresh: they spoil.
    kale: { name: "Kale (bunch)", unit: "bunch", weight: 0.5, kind: "food", cal: 100, portion: 1, perish: 7 },
    potatoes: { name: "Potatoes (lb)", unit: "lb", weight: 1, kind: "food", cal: 350, portion: 1, needsCooking: true, perish: 60 },
    green_beans: { name: "Green beans (lb)", unit: "lb", weight: 1, kind: "food", cal: 140, portion: 1, perish: 6 },
    squash: { name: "Winter squash", unit: "squash", weight: 3, kind: "food", cal: 450, portion: 0.5, needsCooking: true, perish: 90 },
    salad_greens: { name: "Salad greens (bag)", unit: "bag", weight: 0.3, kind: "food", cal: 30, portion: 1, perish: 5 },
    fava_beans: { name: "Fava beans (lb)", unit: "lb", weight: 1, kind: "food", cal: 340, portion: 1, needsCooking: true, perish: 7 },
    garlic: { name: "Garlic (head)", unit: "head", weight: 0.1, kind: "food", cal: 60, portion: 1, perish: 120 },
    oatmeal: { name: "Oatmeal (canister)", unit: "can", weight: 2.6, kind: "food", cal: 4500, portion: 0.1, needsCooking: true },
    water_bottle: { name: "Bottled water (1 gal)", unit: "gal", weight: 8.3, kind: "drink", water: 25, portion: 0.25 },
    saline: { name: "Saline bag (sterile)", unit: "bag", weight: 2.2, kind: "drink", water: 27, portion: 1 },
    ors: { name: "Oral rehydration salts", unit: "pack", weight: 0.1, kind: "med", med: "ors", portion: 1 },
    soda: { name: "Soda (2 liter)", unit: "bottle", weight: 4.6, kind: "drink", water: 25, portion: 0.5 },
    sports_drink: { name: "Sports drink", unit: "bottle", weight: 1.8, kind: "drink", water: 20, portion: 1 },
    first_aid: { name: "First aid kit", unit: "kit", weight: 1, kind: "med", med: "bandage", portion: 0.2 },
    antibiotics: { name: "Antibiotics (one course)", unit: "course", weight: 0.1, kind: "med", med: "antibiotics", portion: 1 },
    pain_pills: { name: "Pain pills", unit: "bottle", weight: 0.2, kind: "med", med: "pain", portion: 0.1 },
    bandages: { name: "Bandages and gauze", unit: "box", weight: 0.3, kind: "med", med: "bandage", portion: 0.25 },
    ibuprofen: { name: "Ibuprofen", unit: "bottle", weight: 0.2, kind: "med", med: "pain", portion: 0.1 },
    flashlight: { name: "Flashlight", unit: "pc", weight: 0.5, kind: "tool" },
    batteries: { name: "Batteries (1 set)", unit: "set", weight: 0.2, kind: "batteries", portion: 1 },
    pry_bar: { name: "Pry bar", unit: "pc", weight: 3, kind: "tool" },
    backpack: { name: "Backpack", unit: "pc", weight: 1, kind: "wear", slot: "back", warmth: 0, short: "backpack" },
    winter_coat: { name: "Winter coat (down)", unit: "pc", weight: 3, kind: "wear", slot: "mid", warmth: 18, wind: 0.5, wetWarm: false, short: "winter coat" },
    winter_hat: { name: "Winter hat (wool)", unit: "pc", weight: 0.3, kind: "wear", slot: "hat", warmth: 4, wetWarm: true, short: "hat" },
    gloves: { name: "Winter gloves", unit: "pair", weight: 0.3, kind: "wear", slot: "gloves", warmth: 3, wetWarm: false, short: "gloves" },
    boots: { name: "Winter boots", unit: "pair", weight: 2.5, kind: "wear", slot: "boots", warmth: 4, wetWarm: true, short: "boots" },
    rain_jacket: { name: "Rain jacket", unit: "pc", weight: 1, kind: "wear", slot: "shell", warmth: 3, wind: 0.8, wetWarm: true, waterproof: true, short: "rain jacket" },
    thermal_underwear: { name: "Thermal underwear (synthetic)", unit: "set", weight: 0.5, kind: "wear", slot: "base", warmth: 6, wetWarm: true, short: "thermals" },
    fleece_jacket: { name: "Fleece jacket", unit: "pc", weight: 1, kind: "wear", slot: "mid", warmth: 10, wind: 0.2, wetWarm: true, short: "fleece" },
    wool_sweater: { name: "Wool sweater", unit: "pc", weight: 1.2, kind: "wear", slot: "mid", warmth: 9, wind: 0.2, wetWarm: true, short: "wool sweater" },
    cotton_hoodie: { name: "Cotton hoodie", unit: "pc", weight: 1, kind: "wear", slot: "mid", warmth: 6, wind: 0.1, wetWarm: false, short: "hoodie" },
    windbreaker: { name: "Windbreaker", unit: "pc", weight: 0.6, kind: "wear", slot: "shell", warmth: 2, wind: 0.7, wetWarm: true, short: "windbreaker" },
    firewood: { name: "Firewood bundle", unit: "bundle", weight: 20, kind: "fuel" },
    // Gasoline goes stale (decay row stale_gas): an old can may not start the generator.
    gas_can: { name: "Gas can (1 gal)", unit: "can", weight: 7, kind: "fuel" },
    generator: { name: "Small generator", unit: "pc", weight: 32, kind: "tool" },
    propane_1lb: { name: "Propane cylinder (1 lb)", unit: "can", weight: 1.5, kind: "misc" },
    tarp: { name: "Tarp", unit: "pc", weight: 3, kind: "misc" },
    bleach: { name: "Unscented bleach", unit: "jug", weight: 8, kind: "misc" },
    water_filter: { name: "Water filter (squeeze)", unit: "pc", weight: 0.3, kind: "misc" },
    n95: { name: "N95 mask", unit: "pc", weight: 0.05, kind: "misc" },
    flea_spray: { name: "Flea spray", unit: "can", weight: 1, kind: "misc" },
    seeds: { name: "Seed packet", unit: "pack", weight: 0.05, kind: "misc" },
    lighter: { name: "Lighter", unit: "pc", weight: 0.05, kind: "misc" },
    comfort: { name: "Book or deck of cards", unit: "pc", weight: 1, kind: "comfort", comfortText: "You read and play cards for a while. Your mind is calmer." },
    radio: { name: "Hand-crank radio", unit: "pc", weight: 1.2, kind: "comfort", comfortText: "You turn the crank and scan the bands. Only static and an old emergency loop. Still, a voice helps." },
    // Supplies with no use of their own yet (more uses come with crafting and home projects).
    candles: { name: "Candles", unit: "box", weight: 0.8, kind: "comfort", portion: 0.1, comfortText: "You light a candle and sit by the small flame for a while. The dark feels less heavy." },
    matches: { name: "Matches", unit: "box", weight: 0.1, kind: "misc" },
    duct_tape: { name: "Duct tape", unit: "roll", weight: 0.6, kind: "part" },
    rope: { name: "Rope (50 ft)", unit: "coil", weight: 2, kind: "misc" },
    fishing_rod: { name: "Fishing rod and reel", unit: "pc", weight: 1.5, kind: "tool" },
    fishing_line: { name: "Fishing line and hooks", unit: "kit", weight: 0.2, kind: "tool" },
    bow: { name: "Hunting bow", unit: "pc", weight: 4, kind: "tool" },
    arrows: { name: "Arrows (set of 6)", unit: "set", weight: 0.6, kind: "tool" },
    rifle: { name: "Hunting rifle", unit: "pc", weight: 8, kind: "tool" },
    rifle_rounds: { name: "Rifle rounds (box of 20)", unit: "box", weight: 1, kind: "tool" },
    snare_wire: { name: "Snare wire", unit: "coil", weight: 0.2, kind: "tool" },
    phone: { name: "Smartphone (charged)", unit: "pc", weight: 0.4, kind: "tool" },
    knife: { name: "Folding knife", unit: "pc", weight: 0.3, kind: "misc" },
    multitool: { name: "Multitool", unit: "pc", weight: 0.5, kind: "misc" },
    can_opener: { name: "Can opener", unit: "pc", weight: 0.2, kind: "misc" },
    cooking_pot: { name: "Cooking pot", unit: "pc", weight: 2, kind: "misc" },
    blanket: { name: "Wool blanket", unit: "pc", weight: 3, kind: "misc", sleepWarm: 8 },
    sleeping_bag: { name: "Sleeping bag (winter)", unit: "pc", weight: 4, kind: "misc", sleepWarm: 15 },
    hand_warmers: { name: "Hand warmers", unit: "pair", weight: 0.1, kind: "warm", warmth: 15, portion: 1 },
    wool_socks: { name: "Wool socks", unit: "pair", weight: 0.2, kind: "wear", slot: "socks", warmth: 2, wetWarm: true, short: "wool socks" },
    trash_bags: { name: "Trash bags (box)", unit: "box", weight: 1, kind: "misc" },
    paper_map: { name: "Paper map of Portland", unit: "pc", weight: 0.2, kind: "misc" },
    toilet_paper: { name: "Toilet paper", unit: "roll", weight: 0.3, kind: "misc" },
    soap: { name: "Bar of soap", unit: "bar", weight: 0.25, kind: "comfort", portion: 0.1, comfortText: "You wash with soap and cold water. You feel more like yourself." },
    toothpaste: { name: "Toothpaste", unit: "tube", weight: 0.25, kind: "misc" },
    water_tablets: { name: "Water purification tablets", unit: "pack", weight: 0.05, kind: "misc", portion: 0.1 },
    vitamins: { name: "Vitamins", unit: "bottle", weight: 0.3, kind: "misc" },
    // Books teach a skill once (kind 'book', skill: a key of SKILLS in engine/skills.js).
    book_first_aid: { name: "First-aid handbook", unit: "pc", weight: 0.8, kind: "book", skill: "first_aid" },
    book_repair: { name: "Home repair manual", unit: "pc", weight: 1, kind: "book", skill: "tinkering" },
    book_cooking: { name: "Camp cooking book", unit: "pc", weight: 0.8, kind: "book", skill: "cooking" },
    book_survival: { name: "Wilderness survival guide", unit: "pc", weight: 0.8, kind: "book", skill: "survival" },
    // Parts for home base projects (kind 'part': no use on their own).
    toolkit: { name: "Tool kit", unit: "kit", weight: 6, kind: "tool" },
    // Junk: worth little as it is; take it apart for parts (src/data/salvage.js).
    broken_radio: { name: "Broken clock radio", unit: "pc", weight: 1.5, kind: "junk" },
    old_toaster: { name: "Old toaster", unit: "pc", weight: 3, kind: "junk" },
    desk_lamp: { name: "Desk lamp", unit: "pc", weight: 2, kind: "junk" },
    extension_cord: { name: "Extension cord", unit: "pc", weight: 1.5, kind: "junk" },
    wooden_chair: { name: "Wooden chair", unit: "pc", weight: 9, kind: "junk" },
    garden_hose: { name: "Garden hose", unit: "pc", weight: 5, kind: "junk" },
    broken_bike: { name: "Broken bicycle", unit: "pc", weight: 25, kind: "junk" },
    car_battery: { name: "Car battery (12 V)", unit: "pc", weight: 35, kind: "part" },
    scrap_wood: { name: "Lumber and plywood", unit: "pc", weight: 6, kind: "part" },
    hardware_parts: { name: "Nails, screws and brackets", unit: "box", weight: 1, kind: "part" },
    wiring: { name: "Electrical wire and connectors", unit: "roll", weight: 2, kind: "part" },
    pipe_fittings: { name: "Pipe, hose and fittings", unit: "set", weight: 2, kind: "part" },
    plastic_sheet: { name: "Plastic sheeting", unit: "roll", weight: 3, kind: "part" },
    insulation: { name: "Foam board insulation", unit: "pack", weight: 4, kind: "part" },
    metal_bin: { name: "Metal can with lid", unit: "pc", weight: 8, kind: "part" },
    rain_barrel: { name: "Rain barrel (55 gal, empty)", unit: "pc", weight: 15, kind: "part" },
    stove_kit: { name: "Wood stove and pipe kit", unit: "kit", weight: 40, kind: "part" },
    battery_module: { name: "Home battery module", unit: "pc", weight: 40, kind: "part" }
  };
  function itemName(id) {
    return ITEMS[id] ? ITEMS[id].name : id;
  }

  // src/data/places.js
  var CATEGORIES = {
    supermarket: {
      label: "Supermarket",
      color: "#d9a441",
      stock: 0.85,
      zones: 8,
      zoneMinutes: 12,
      dark: true,
      zoneName: "aisle",
      loot: [
        { id: "canned_food", w: 30 },
        { id: "dry_food", w: 18 },
        { id: "water_bottle", w: 10 },
        { id: "peanut_butter", w: 8 },
        { id: "snacks", w: 10 },
        { id: "dog_food", w: 6 },
        { id: "batteries", w: 6 },
        { id: "bleach", w: 3 },
        { id: "pain_pills", w: 3 },
        { id: "flea_spray", w: 2 },
        { id: "lighter", w: 3 },
        { id: "comfort", w: 2 },
        { id: "canned_fruit", w: 8 },
        { id: "instant_noodles", w: 8 },
        { id: "chips", w: 5 },
        { id: "oatmeal", w: 5 },
        { id: "soda", w: 4 },
        { id: "sports_drink", w: 4 },
        { id: "candles", w: 2 },
        { id: "matches", w: 2 },
        { id: "trash_bags", w: 2 },
        { id: "toilet_paper", w: 3 },
        { id: "soap", w: 2 },
        { id: "toothpaste", w: 2 },
        { id: "can_opener", w: 1 },
        { id: "cooking_pot", w: 1 },
        { id: "vitamins", w: 1 },
        { id: "book_cooking", w: 0.6 },
        { id: "waxed_cheese", w: 5, fridge: true },
        { id: "cotton_hoodie", w: 0.8 }
      ],
      entryText: "The doors are open. The air smells of rotten food. It is dark inside."
    },
    convenience: {
      label: "Convenience store",
      color: "#c98b3c",
      stock: 0.75,
      zones: 2,
      zoneMinutes: 8,
      zoneName: "shelf area",
      loot: [
        { id: "snacks", w: 30 },
        { id: "water_bottle", w: 15 },
        { id: "canned_food", w: 10 },
        { id: "batteries", w: 12 },
        { id: "lighter", w: 12 },
        { id: "pain_pills", w: 5 },
        { id: "energy_bar", w: 10 },
        { id: "jerky", w: 8 },
        { id: "chips", w: 10 },
        { id: "soda", w: 8 },
        { id: "sports_drink", w: 6 },
        { id: "instant_noodles", w: 5 },
        { id: "matches", w: 3 },
        { id: "ibuprofen", w: 3 },
        { id: "hand_warmers", w: 2 },
        { id: "waxed_cheese", w: 3, fridge: true }
      ],
      entryText: "The glass door is broken. Shelves are half empty."
    },
    gas: {
      label: "Gas station",
      color: "#9c6b3a",
      stock: 0.75,
      zones: 2,
      zoneMinutes: 10,
      zoneName: "shop area",
      loot: [
        { id: "snacks", w: 30 },
        { id: "water_bottle", w: 12 },
        { id: "lighter", w: 12 },
        { id: "batteries", w: 8 },
        { id: "propane_1lb", w: 8 },
        { id: "tarp", w: 3 },
        { id: "wiring", w: 4 },
        { id: "pipe_fittings", w: 3 },
        { id: "metal_bin", w: 3 },
        { id: "energy_bar", w: 8 },
        { id: "jerky", w: 8 },
        { id: "chips", w: 8 },
        { id: "soda", w: 6 },
        { id: "sports_drink", w: 5 },
        { id: "duct_tape", w: 3 },
        { id: "paper_map", w: 4 },
        { id: "hand_warmers", w: 2 },
        { id: "gas_can", w: 6 }
      ],
      entryText: "The pumps have no power. The small shop is still closed."
    },
    pharmacy: {
      label: "Pharmacy",
      color: "#5fb3a6",
      stock: 0.4,
      zones: 4,
      zoneMinutes: 20,
      dark: true,
      zoneName: "section",
      lockedZone: { dc: 12, name: "pharmacy counter" },
      loot: [
        { id: "pain_pills", w: 15 },
        { id: "first_aid", w: 15 },
        { id: "antibiotics", w: 8 },
        { id: "ors", w: 10 },
        { id: "snacks", w: 10 },
        { id: "water_bottle", w: 6 },
        { id: "n95", w: 8 },
        { id: "batteries", w: 6 },
        { id: "flea_spray", w: 3 },
        { id: "bandages", w: 12 },
        { id: "ibuprofen", w: 10 },
        { id: "vitamins", w: 5 },
        { id: "sports_drink", w: 4 },
        { id: "energy_bar", w: 4 },
        { id: "soap", w: 3 },
        { id: "toothpaste", w: 3 },
        { id: "toilet_paper", w: 3 },
        { id: "water_tablets", w: 2 },
        { id: "hand_warmers", w: 2 },
        { id: "book_first_aid", w: 1.5 }
      ],
      entryText: "The store is dark. The pharmacy counter at the back has a metal gate."
    },
    clinic: {
      label: "Clinic",
      color: "#4f9c92",
      stock: 0.7,
      zones: 3,
      zoneMinutes: 20,
      zoneName: "room",
      bodies: true,
      loot: [
        { id: "first_aid", w: 20 },
        { id: "antibiotics", w: 3 },
        { id: "n95", w: 15 },
        { id: "pain_pills", w: 10 },
        { id: "saline", w: 10 },
        { id: "ors", w: 6 },
        { id: "bandages", w: 15 },
        { id: "ibuprofen", w: 6 },
        { id: "soap", w: 3 },
        { id: "book_first_aid", w: 1.5 }
      ],
      entryText: "Notices about the outbreak cover the door."
    },
    hospital: {
      label: "Hospital",
      color: "#7fd1c4",
      stock: 0.7,
      zones: 12,
      zoneMinutes: 30,
      dark: true,
      zoneName: "ward",
      bodies: true,
      entryMorale: -5,
      loot: [
        { id: "first_aid", w: 18 },
        { id: "antibiotics", w: 6 },
        { id: "saline", w: 15 },
        { id: "pain_pills", w: 12 },
        { id: "n95", w: 12 },
        { id: "ors", w: 8 },
        { id: "snacks", w: 5 },
        { id: "bandages", w: 15 },
        { id: "ibuprofen", w: 6 },
        { id: "blanket", w: 4 },
        { id: "sports_drink", w: 3 },
        { id: "book_first_aid", w: 1 }
      ],
      entryText: "The hospital is dark and silent. Many people came here at the end."
    },
    hardware: {
      label: "Hardware store",
      color: "#8a8f99",
      stock: 0.7,
      zones: 8,
      zoneMinutes: 20,
      dark: true,
      zoneName: "aisle",
      loot: [
        { id: "tarp", w: 15 },
        { id: "pry_bar", w: 6 },
        { id: "propane_1lb", w: 12 },
        { id: "batteries", w: 10 },
        { id: "flashlight", w: 6 },
        { id: "gloves", w: 8 },
        { id: "seeds", w: 8 },
        { id: "bleach", w: 5 },
        { id: "lighter", w: 6 },
        { id: "firewood", w: 4 },
        { id: "toolkit", w: 6 },
        { id: "scrap_wood", w: 12 },
        { id: "hardware_parts", w: 14 },
        { id: "wiring", w: 10 },
        { id: "pipe_fittings", w: 10 },
        { id: "plastic_sheet", w: 10 },
        { id: "insulation", w: 8 },
        { id: "metal_bin", w: 6 },
        { id: "rain_barrel", w: 5 },
        { id: "stove_kit", w: 2 },
        { id: "water_filter", w: 3 },
        { id: "snare_wire", w: 4 },
        { id: "duct_tape", w: 10 },
        { id: "rope", w: 6 },
        { id: "multitool", w: 3 },
        { id: "knife", w: 3 },
        { id: "candles", w: 3 },
        { id: "matches", w: 3 },
        { id: "trash_bags", w: 5 },
        { id: "radio", w: 2 },
        { id: "book_repair", w: 1.5 },
        { id: "gas_can", w: 3 },
        { id: "generator", w: 1.2 }
      ],
      entryText: "Long dark aisles. The tool racks are partly empty."
    },
    outdoor: {
      label: "Outdoor store",
      color: "#6f9a5b",
      stock: 0.5,
      zones: 4,
      zoneMinutes: 20,
      zoneName: "section",
      loot: [
        { id: "water_filter", w: 10 },
        { id: "winter_coat", w: 8 },
        { id: "winter_hat", w: 10 },
        { id: "gloves", w: 10 },
        { id: "boots", w: 8 },
        { id: "rain_jacket", w: 10 },
        { id: "propane_1lb", w: 8 },
        { id: "flashlight", w: 6 },
        { id: "snacks", w: 6 },
        { id: "backpack", w: 3 },
        { id: "plastic_sheet", w: 6 },
        { id: "sleeping_bag", w: 6 },
        { id: "wool_socks", w: 8 },
        { id: "hand_warmers", w: 8 },
        { id: "rope", w: 6 },
        { id: "knife", w: 5 },
        { id: "multitool", w: 4 },
        { id: "cooking_pot", w: 4 },
        { id: "water_tablets", w: 6 },
        { id: "energy_bar", w: 6 },
        { id: "jerky", w: 5 },
        { id: "paper_map", w: 3 },
        { id: "radio", w: 3 },
        { id: "matches", w: 4 },
        { id: "book_survival", w: 2 },
        { id: "book_cooking", w: 1 },
        { id: "fishing_rod", w: 5 },
        { id: "fishing_line", w: 6 },
        { id: "bow", w: 4 },
        { id: "arrows", w: 6 },
        { id: "snare_wire", w: 4 },
        { id: "rifle_rounds", w: 1.5 },
        { id: "rifle", w: 0.5 },
        { id: "thermal_underwear", w: 6 },
        { id: "fleece_jacket", w: 6 },
        { id: "wool_sweater", w: 3 },
        { id: "windbreaker", w: 3 }
      ],
      entryText: "Racks of jackets and boots. This place has good winter gear."
    },
    fire: {
      label: "Fire station",
      color: "#c0584a",
      stock: 0.9,
      zones: 3,
      zoneMinutes: 20,
      zoneName: "room",
      locked: true,
      loot: [
        { id: "first_aid", w: 20 },
        { id: "n95", w: 15 },
        { id: "pry_bar", w: 6 },
        { id: "flashlight", w: 8 },
        { id: "batteries", w: 8 },
        { id: "water_bottle", w: 10 },
        { id: "gloves", w: 6 },
        { id: "toolkit", w: 8 },
        { id: "bandages", w: 12 },
        { id: "blanket", w: 6 },
        { id: "rope", w: 6 },
        { id: "radio", w: 3 },
        { id: "energy_bar", w: 6 },
        { id: "book_first_aid", w: 1 },
        { id: "book_survival", w: 0.5 },
        { id: "thermal_underwear", w: 1 }
      ],
      entryText: "The engine bay is empty. The crews went out on calls and did not come back."
    },
    house: {
      label: "House",
      color: "#aaaaaa",
      stock: 0.8,
      zones: 6,
      zoneMinutes: 18,
      zoneName: "room",
      loot: [
        { id: "canned_food", w: 10 },
        { id: "dry_food", w: 4 },
        { id: "snacks", w: 4 },
        { id: "broken_radio", w: 1 },
        { id: "old_toaster", w: 1 },
        { id: "desk_lamp", w: 1.25 },
        { id: "extension_cord", w: 1.5 },
        { id: "wooden_chair", w: 0.75 },
        { id: "garden_hose", w: 0.75 },
        { id: "broken_bike", w: 0.25 },
        { id: "peanut_butter", w: 2.5 },
        { id: "water_bottle", w: 5 },
        { id: "pain_pills", w: 6 },
        { id: "first_aid", w: 4 },
        { id: "antibiotics", w: 2 },
        { id: "batteries", w: 6 },
        { id: "winter_hat", w: 4 },
        { id: "gloves", w: 4 },
        { id: "rain_jacket", w: 3 },
        { id: "comfort", w: 5 },
        { id: "firewood", w: 4 },
        { id: "dog_food", w: 2 },
        { id: "lighter", w: 4 },
        { id: "toolkit", w: 2 },
        { id: "scrap_wood", w: 3 },
        { id: "hardware_parts", w: 3 },
        { id: "wiring", w: 2 },
        { id: "pipe_fittings", w: 2 },
        { id: "metal_bin", w: 2 },
        { id: "rain_barrel", w: 1 },
        { id: "battery_module", w: 0.6 },
        { id: "gas_can", w: 1.5 },
        { id: "generator", w: 0.4 },
        { id: "canned_fruit", w: 2.5 },
        { id: "instant_noodles", w: 2 },
        { id: "oatmeal", w: 1.5 },
        { id: "chips", w: 1.5 },
        { id: "soda", w: 3 },
        { id: "bandages", w: 3 },
        { id: "ibuprofen", w: 3 },
        { id: "candles", w: 4 },
        { id: "matches", w: 3 },
        { id: "blanket", w: 4 },
        { id: "wool_socks", w: 3 },
        { id: "toilet_paper", w: 4 },
        { id: "soap", w: 3 },
        { id: "toothpaste", w: 2 },
        { id: "can_opener", w: 2 },
        { id: "cooking_pot", w: 2 },
        { id: "duct_tape", w: 2 },
        { id: "knife", w: 1 },
        { id: "radio", w: 1 },
        { id: "book_first_aid", w: 0.6 },
        { id: "book_repair", w: 0.6 },
        { id: "book_cooking", w: 0.8 },
        { id: "book_survival", w: 0.4 },
        { id: "thermal_underwear", w: 2 },
        { id: "wool_sweater", w: 3 },
        { id: "cotton_hoodie", w: 4 },
        { id: "fleece_jacket", w: 2 },
        { id: "windbreaker", w: 1 },
        { id: "fishing_rod", w: 1.5 },
        { id: "fishing_line", w: 1 },
        { id: "rifle", w: 0.3 },
        { id: "rifle_rounds", w: 0.4 },
        { id: "phone", w: 1.5 },
        { id: "bow", w: 0.3 },
        { id: "arrows", w: 0.4 },
        { id: "backpack", w: 1 }
      ]
    }
  };
  var BIG_BRANDS = ["Costco", "WinCo", "Fred Meyer", "Walmart", "Home Depot", "Lowe's", "Target"];
  var HOUSE_ROOMS = ["kitchen", "living room", "bedroom", "bathroom", "second bedroom", "garage"];

  // src/rng.js
  function mulberry32(a) {
    return function next2() {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hashString(str) {
    let h3 = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h3 ^= str.charCodeAt(i);
      h3 = Math.imul(h3, 16777619);
    }
    return h3 >>> 0;
  }
  function rand(state3) {
    let a = state3.rngState | 0;
    a = a + 1831565813 | 0;
    state3.rngState = a;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  function randInt(state3, min, max2) {
    return min + Math.floor(rand(state3) * (max2 - min + 1));
  }
  function chance(state3, p) {
    return rand(state3) < p;
  }
  function weightedPick(rng, entries) {
    const total = entries.reduce((s, e) => s + e.w, 0);
    let r = rng() * total;
    for (const e of entries) {
      r -= e.w;
      if (r <= 0) return e;
    }
    return entries[entries.length - 1];
  }

  // src/sun.js
  var HOME_LAT = 45.4826;
  var HOME_LON = -122.8738;
  var RAD = Math.PI / 180;
  var EPOCH_UTC_MS = Date.UTC(2026, 10, 24, 8, 0, 0);
  function sunTimes(day, lat = HOME_LAT, lon = HOME_LON) {
    const localNoonMs = EPOCH_UTC_MS + day * 864e5 + 12 * 36e5;
    const jd = localNoonMs / 864e5 + 24405875e-1;
    const n = Math.round(jd - 2451545 + 8e-4);
    const jStar = n - lon / 360;
    const M3 = (357.5291 + 0.98560028 * jStar) % 360;
    const C2 = 1.9148 * Math.sin(M3 * RAD) + 0.02 * Math.sin(2 * M3 * RAD) + 3e-4 * Math.sin(3 * M3 * RAD);
    const lambda = (M3 + C2 + 180 + 102.9372) % 360;
    const jTransit = 2451545 + jStar + 53e-4 * Math.sin(M3 * RAD) - 69e-4 * Math.sin(2 * lambda * RAD);
    const sinDec = Math.sin(lambda * RAD) * Math.sin(23.44 * RAD);
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosW = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * sinDec) / (Math.cos(lat * RAD) * cosDec);
    const w2 = Math.acos(Math.max(-1, Math.min(1, cosW))) / RAD;
    const toLocalMin = (j2) => ((j2 - 24405875e-1) * 864e5 - (EPOCH_UTC_MS + day * 864e5)) / 6e4;
    return { rise: toLocalMin(jTransit - w2 / 360), set: toLocalMin(jTransit + w2 / 360) };
  }

  // src/data/climate.js
  var CLIMATE = [
    { high: 48, low: 36, rainDays: 18, solar: 5 },
    { high: 52, low: 37, rainDays: 15, solar: 9 },
    { high: 57, low: 40, rainDays: 17, solar: 15 },
    { high: 62, low: 43, rainDays: 15, solar: 22 },
    { high: 69, low: 48, rainDays: 11, solar: 27 },
    { high: 74, low: 53, rainDays: 7, solar: 30 },
    { high: 82, low: 57, rainDays: 2, solar: 34 },
    { high: 82, low: 58, rainDays: 3, solar: 30 },
    { high: 76, low: 53, rainDays: 6, solar: 22 },
    { high: 64, low: 46, rainDays: 12, solar: 12 },
    { high: 52, low: 40, rainDays: 18, solar: 6 },
    { high: 47, low: 36, rainDays: 19, solar: 4 }
  ];
  var WEATHER_TYPES = {
    clear: { label: "Clear", solar: 1.4 },
    cloudy: { label: "Cloudy", solar: 0.8 },
    fog: { label: "Fog", solar: 0.6 },
    rain: { label: "Rain", solar: 0.5, wetAfter: 30 },
    heavy_rain: { label: "Heavy rain", solar: 0.3, wetAfter: 10 },
    windstorm: { label: "Windstorm", solar: 0.5, wetAfter: 30 },
    snow: { label: "Snow", solar: 0.1, speed: 0.6 },
    // Rare weather spells (src/engine/rareweather.js).
    ice_storm: { label: "Ice storm", solar: 0.2, wetAfter: 20, speed: 0.5 },
    heat_wave: { label: "Heat wave", solar: 1.5 },
    smoke: { label: "Wildfire smoke", solar: 0.4 }
  };

  // src/engine/hazards.js
  var HAZARDS = {
    feral_dogs: { label: "loose dogs, you take side streets", walk: 0.9 },
    black_ice: { label: "black ice", walk: 0.8 },
    road_blocked: { label: "fallen trees and lines on the roads", walk: 0.9 },
    flood: { label: "flooded low streets", walk: 0.85 },
    cold_snap: { label: "cold snap", colder: 12 }
  };
  function startHazard(state3, id, hours) {
    var _a2;
    if (!HAZARDS[id]) throw new Error(`Unknown hazard "${id}"`);
    state3.flags || (state3.flags = {});
    clearOldHazards(state3);
    const hz = (_a2 = state3.flags).hazards || (_a2.hazards = {});
    hz[id] = Math.max(hz[id] || 0, state3.time + hours * 60);
  }
  function hazardOn(state3, id, t = state3.time) {
    const end = state3.flags?.hazards?.[id];
    return end != null && t < end;
  }
  function activeHazards(state3, t = state3.time) {
    const hz = state3.flags?.hazards || {};
    return Object.keys(hz).filter((id) => HAZARDS[id] && t < hz[id]).map((id) => ({ id, ...HAZARDS[id], endsAt: hz[id] }));
  }
  function hazardColder(state3, t = state3.time) {
    return activeHazards(state3, t).reduce((a, h3) => a + (h3.colder || 0), 0);
  }
  function clearOldHazards(state3) {
    const hz = state3.flags?.hazards;
    if (!hz) return;
    for (const id of Object.keys(hz)) if (state3.time >= hz[id]) delete hz[id];
  }

  // src/engine/world.js
  var dayOf = (t) => Math.floor(t / 1440);
  function monthOfDay(day) {
    return new Date(Date.UTC(2026, 10, 24) + day * 864e5).getUTCMonth();
  }
  function rollType(state3, month, prevType) {
    const c = CLIMATE[month];
    const winter = month >= 10 || month <= 2;
    if (winter && prevType && rand(state3) < 0.6) return prevType === "windstorm" ? "rain" : prevType;
    if (winter && rand(state3) < 0.04) return "windstorm";
    if (rand(state3) < c.rainDays / 30) return rand(state3) < 0.2 ? "heavy_rain" : "rain";
    const r = rand(state3);
    return r < 0.35 ? "clear" : r < 0.85 ? "cloudy" : "fog";
  }
  function windFor(state3, type) {
    if (type === "windstorm") return randInt(state3, 30, 60);
    if (type === "rain" || type === "heavy_rain") return randInt(state3, 5, 20);
    return randInt(state3, 0, 10);
  }
  function finishDay(state3, w2, month) {
    if ((w2.type === "rain" || w2.type === "heavy_rain") && w2.low <= 32 && (month === 11 || month <= 1)) {
      w2.type = "snow";
      w2.snowInches = randInt(state3, 1, 6);
    } else if (w2.type === "snow") {
      if (w2.low > 34 || !(month === 11 || month <= 1)) {
        w2.type = "rain";
        delete w2.snowInches;
      } else if (w2.snowInches == null) w2.snowInches = randInt(state3, 1, 6);
    }
    if (w2.type === "clear") w2.nextLow -= 5;
    w2.nextLow = Math.min(w2.nextLow, w2.high - 3);
    return w2;
  }
  function initWeather(state3) {
    const day = 0;
    const month = monthOfDay(day);
    const c = CLIMATE[month];
    const delta = randInt(state3, -6, 6);
    const type = rollType(state3, month, null);
    state3.weather = finishDay(state3, {
      day,
      type,
      wind: windFor(state3, type),
      low: c.low + delta,
      high: c.high + delta,
      prevHigh: c.high + delta,
      nextLow: c.low + randInt(state3, -8, 8)
    }, month);
  }
  function rollWeather(state3, day) {
    const month = monthOfDay(day);
    const c = CLIMATE[month];
    const old = state3.weather;
    const type = rollType(state3, month, old.baseType || old.type);
    const low = old.nextLow;
    state3.weather = finishDay(state3, {
      day,
      type,
      wind: windFor(state3, type),
      low,
      high: low + (c.high - c.low) + randInt(state3, -3, 3),
      prevHigh: old.high,
      nextLow: c.low + randInt(state3, -8, 8)
    }, month);
  }
  function sunFor(t) {
    return sunTimes(dayOf(t));
  }
  function isNight(t) {
    const m = (t % 1440 + 1440) % 1440;
    const s = sunFor(t);
    return m < s.rise || m > s.set;
  }
  function airTemp(state3, t) {
    return baseAirTemp(state3, t) - hazardColder(state3, t);
  }
  function baseAirTemp(state3, t) {
    const w2 = state3.weather;
    const m = (t % 1440 + 1440) % 1440;
    const s = sunFor(t);
    const peak = 15 * 60;
    const ease = (a, b2, f) => a + (b2 - a) * (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, f)))) / 2;
    if (m < s.rise) {
      const span2 = 1440 - peak + s.rise;
      const f = (m + 1440 - peak) / span2;
      return Math.floor(t / 1440) === w2.day ? ease(w2.prevHigh, w2.low, f) : ease(w2.high, w2.nextLow, f);
    }
    if (m <= peak) return ease(w2.low, w2.high, (m - s.rise) / (peak - s.rise));
    const span = 1440 - peak + s.rise;
    return ease(w2.high, w2.nextLow, (m - peak) / span);
  }
  function weatherInfo(state3) {
    return WEATHER_TYPES[state3.weather.type];
  }
  function isBadWeather(state3) {
    return ["heavy_rain", "windstorm", "snow", "ice_storm", "smoke"].includes(state3.weather.type);
  }
  function solarToday(state3) {
    const month = monthOfDay(state3.weather.day);
    return CLIMATE[month].solar * WEATHER_TYPES[state3.weather.type].solar;
  }

  // src/engine/skills.js
  var SKILLS = {
    scavenging: {
      name: "Scavenging",
      how: "Take items, search shelves and rooms, open boxes.",
      perLevel: "Searches take 8% less time per level.",
      notice: ["", "You notice how many items are near you.", "You hear how many items are in a closed box.", "You notice items a little further away.", "", "You see loot from far away."]
    },
    tinkering: {
      name: "Tinkering",
      how: "Force doors and gates, break furniture for wood.",
      perLevel: "+1 to force doors and gates per level.",
      notice: []
    },
    first_aid: {
      name: "First aid",
      how: "Bandage wounds, treat illness.",
      perLevel: "A bandaged wound heals 8% faster per level. Wound infection risk is 10% lower per level.",
      notice: []
    },
    cooking: {
      name: "Cooking",
      how: "Cook hot meals, boil and treat water.",
      perLevel: "Hot meals give +1 morale per level. Boiling takes 10% less time per level.",
      notice: []
    },
    survival: {
      name: "Survival",
      how: "Keep a fire, collect and filter water.",
      perLevel: "Firewood burns 6% longer per level. Stomach bug risk from raw water is 10% lower per level.",
      notice: []
    },
    fishing: {
      name: "Fishing",
      how: "Fish from a river, creek or lake bank.",
      perLevel: "+1 to fishing rolls per level.",
      notice: ["", "", "You can read the water: where the fish hold.", "", "", ""]
    },
    hunting: {
      name: "Hunting",
      how: "Hunt with a bow or rifle, set and check snares.",
      perLevel: "+1 to shots per level. Snares catch more.",
      notice: ["", "You notice tracks and droppings on the trails.", "", "You can tell how fresh a track is.", "", ""]
    }
  };
  var LEVEL_XP = [0, 15, 40, 80, 140, 220];
  var MAX_LEVEL = 5;
  var BOOK_XP = 25;
  var READ_MINUTES = 120;
  function skillsOf(state3) {
    if (!state3.skills || typeof state3.skills !== "object") state3.skills = {};
    const s = state3.skills;
    if (!s.xp || typeof s.xp !== "object") s.xp = {};
    if (!Array.isArray(s.books)) s.books = [];
    return s;
  }
  function levelFor(xp) {
    let lvl = 0;
    for (let i = 1; i <= MAX_LEVEL; i++) if (xp >= LEVEL_XP[i]) lvl = i;
    return lvl;
  }
  function skillLevel(state3, key) {
    const xp = state3.skills && state3.skills.xp ? state3.skills.xp[key] || 0 : 0;
    return levelFor(xp);
  }
  var DAILY_FULL = 20;
  function practice(state3, key, amount = 1, { book = false } = {}) {
    if (!SKILLS[key] || !(amount > 0)) return skillLevel(state3, key);
    const s = skillsOf(state3);
    if (!book) {
      const day = dayIndex(state3.time);
      if (!s.today || s.today.day !== day) s.today = { day, uses: {} };
      const n = (s.today.uses[key] || 0) + 1;
      s.today.uses[key] = n;
      if (n > DAILY_FULL) amount /= 2;
    }
    amount *= xpFactor(state3);
    const before = levelFor(s.xp[key] || 0);
    s.xp[key] = (s.xp[key] || 0) + amount;
    const after = levelFor(s.xp[key]);
    if (after > before) {
      const sk = SKILLS[key];
      const extra = sk.notice[after] ? ` ${sk.notice[after]}` : "";
      log(state3, `${sk.name} skill is now level ${after}. ${sk.perLevel}${extra}`, "good");
    }
    return after;
  }
  function skillProgress(state3, key) {
    const xp = state3.skills && state3.skills.xp ? state3.skills.xp[key] || 0 : 0;
    const lvl = levelFor(xp);
    if (lvl >= MAX_LEVEL) return { key, name: SKILLS[key].name, level: lvl, xp, next: null, frac: 1 };
    const lo = LEVEL_XP[lvl];
    const hi = LEVEL_XP[lvl + 1];
    return { key, name: SKILLS[key].name, level: lvl, xp, next: hi - xp, frac: (xp - lo) / (hi - lo) };
  }
  function allSkills(state3) {
    return Object.keys(SKILLS).map((k) => skillProgress(state3, k));
  }
  function hasRead(state3, bookId) {
    return !!(state3.skills && Array.isArray(state3.skills.books) && state3.skills.books.includes(bookId));
  }
  function searchTimeFactor(state3) {
    return 1 - 0.08 * skillLevel(state3, "scavenging");
  }
  function forceBonus(state3) {
    const l = skillLevel(state3, "tinkering");
    return l ? [["tinkering", l]] : [];
  }
  function bandageHealFactor(state3) {
    return 1 - 0.08 * skillLevel(state3, "first_aid");
  }
  function infectRiskFactor(state3) {
    return 1 - 0.1 * skillLevel(state3, "first_aid");
  }
  function cookMoraleBonus(state3) {
    return skillLevel(state3, "cooking");
  }
  function boilTimeFactor(state3) {
    return 1 - 0.1 * skillLevel(state3, "cooking");
  }
  function fireBonusFactor(state3) {
    return 1 + 0.06 * skillLevel(state3, "survival");
  }
  function rawWaterRiskFactor(state3) {
    return 1 - 0.1 * skillLevel(state3, "survival");
  }
  function noticeOf(state3) {
    const l = skillLevel(state3, "scavenging");
    return {
      level: l,
      countRadius: l >= 1 ? l >= 3 ? 8 : 5 : 0,
      boxCount: l >= 2,
      lootGlow: l >= 5 ? 1 : l >= 3 ? 0.5 : 0
    };
  }

  // src/data/projects.js
  var WINGS = {
    power: { label: "Power", icon: "\u26A1", blurb: "Solar panels and the home battery." },
    water: { label: "Water", icon: "\u{1F4A7}", blurb: "Collect, store and clean water." },
    heat: { label: "Heat and shelter", icon: "\u{1F525}", blurb: "Keep the living room warm with less fuel." },
    medical: { label: "Medical", icon: "\u271A", blurb: "Heal faster and stay healthy." },
    food: { label: "Food", icon: "\u{1F96B}", blurb: "Cook and store food." }
  };
  var PROJECTS = [
    // ---- Power ----
    {
      id: "led_lights",
      wing: "power",
      name: "LED lights on the battery",
      effect: "Light at home after dark. Morale +3 each day.",
      needs: { wiring: 1, hardware_parts: 1 },
      tools: ["toolkit"],
      hours: 2
    },
    {
      id: "second_battery",
      wing: "power",
      name: "Second battery",
      effect: "Battery storage 13.5 \u2192 27 kWh.",
      needs: { battery_module: 1, wiring: 2 },
      tools: ["toolkit"],
      requires: ["led_lights"],
      hours: 8
    },
    // ---- Water ----
    {
      id: "rain_barrels",
      wing: "water",
      name: "Rain barrel system",
      effect: "Rain fills 2 barrels from the gutter (110 gal). Boil or filter it before you drink.",
      needs: { rain_barrel: 2, pipe_fittings: 1 },
      tools: [],
      hours: 3
    },
    {
      id: "filter_station",
      wing: "water",
      name: "Water filter station",
      effect: "Each night it filters up to 12 gal of rain water into clean water by itself (tank holds 40 gal). You can also filter 2 gal by hand in 10 min, with no fire or power.",
      needs: { water_filter: 1, pipe_fittings: 1, scrap_wood: 1 },
      tools: [],
      requires: ["rain_barrels"],
      hours: 2
    },
    // ---- Garden ----
    {
      id: "garden_beds",
      wing: "food",
      name: "Raised garden beds",
      effect: "Four beds in the back yard. Plant seeds, water them, and harvest fresh food.",
      needs: { scrap_wood: 4, hardware_parts: 1 },
      tools: [],
      hours: 6
    },
    // ---- Heat ----
    {
      id: "insulate_living",
      wing: "heat",
      name: "Insulate the living room",
      effect: "The house loses heat half as fast.",
      needs: { insulation: 2, plastic_sheet: 1, hardware_parts: 1 },
      tools: [],
      hours: 4
    },
    {
      id: "wood_stove",
      wing: "heat",
      name: "Wood stove",
      effect: "Fire gives more heat (+30 \xB0F), and one bundle burns 4 h, not 2 h.",
      needs: { stove_kit: 1, pipe_fittings: 1, hardware_parts: 2 },
      tools: ["toolkit"],
      requires: ["insulate_living"],
      hours: 16
    },
    // ---- Medical ----
    {
      id: "sick_room",
      wing: "medical",
      name: "Clean sick room",
      effect: "When you sleep at home, injuries heal 50% faster and you get back more Health.",
      needs: { bleach: 1, plastic_sheet: 1, first_aid: 1 },
      tools: [],
      hours: 2
    },
    {
      id: "med_cabinet",
      wing: "medical",
      name: "Locked medicine cabinet",
      effect: "Medicine is sorted and ready: pain pills work 9 h, not 6 h.",
      needs: { scrap_wood: 2, hardware_parts: 1 },
      tools: ["toolkit"],
      requires: ["sick_room"],
      hours: 3
    },
    // ---- Food ----
    {
      id: "rocket_stove",
      wing: "food",
      name: "Rocket stove in the garage",
      effect: "Cook and boil water with scrap wood: no fire in the fireplace and no battery power needed.",
      needs: { metal_bin: 1, hardware_parts: 1, scrap_wood: 1 },
      tools: [],
      hours: 3
    },
    {
      id: "sealed_store",
      wing: "food",
      name: "Sealed food store",
      effect: "Morale +5 one time. Then Morale +2 each day while 10 or more food items are in storage.",
      needs: { metal_bin: 3 },
      tools: [],
      requires: ["rocket_stove"],
      hours: 1
    }
  ];
  var PROJECT_BY_ID = Object.fromEntries(PROJECTS.map((p) => [p.id, p]));

  // src/core/rng.js
  function next(pos) {
    let a = pos + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return { pos: a, value: ((t ^ t >>> 14) >>> 0) / 4294967296 };
  }
  function stream(state3, name) {
    if (!name || typeof name !== "string") throw new Error("A random stream needs a name");
    if (state3.seed == null) throw new Error("A random stream needs a game seed");
    const start2 = () => hashString(`${state3.seed}:stream:${name}`) | 0;
    return function rng() {
      const all = state3.rngStreams = state3.rngStreams || {};
      const r = next(all[name] ?? start2());
      all[name] = r.pos;
      return r.value;
    };
  }

  // src/engine/vitals.js
  var CAL_PER_FOOD_POINT = 70;
  var WATER_PER_QUART = 25;
  var NEED_PACE = 0.85;
  var FOOD_LOSS_PER_HOUR = 1.5 * NEED_PACE;
  var WATER_LOSS_PER_HOUR = 2.5 * NEED_PACE;
  var WORK_FACTOR = 1.5;
  var SLEEP_FACTOR = 0.75;
  var ENERGY_LOSS = { rest: 3 * NEED_PACE, work: 5 * NEED_PACE, walk: 6 * NEED_PACE, heavy: 9 * NEED_PACE };
  var REST_ENERGY_PER_HOUR = 0.25;
  var INJURY_RATE = 0.75;
  var STARVING_DAMAGE = 0.2;
  var DEHYDRATED_DAMAGE = 2;
  var SEARCH_INJURY_CHANCE = 0.03;

  // src/engine/rareweather.js
  var monthOfDay2 = (day) => new Date(Date.UTC(2026, 10, 24) + day * 864e5).getUTCMonth();
  var SPELLS = {
    ice_storm: {
      months: [11, 0, 1],
      fits: (w2) => ["rain", "heavy_rain", "snow"].includes(w2.type) && w2.low <= 34,
      chance: 0.02,
      days: [1, 2],
      shape: (w2, r) => {
        w2.high = Math.min(w2.high, 33);
        w2.nextLow = Math.min(w2.nextLow, 28);
        w2.wind = 15 + Math.floor(r() * 21);
        delete w2.snowInches;
      },
      start: "Freezing rain. Every branch and wire wears a coat of ice. Trees and power lines will come down, and the roads are glass."
    },
    heat_wave: {
      months: [6, 7],
      fits: (w2) => ["clear", "cloudy"].includes(w2.type),
      chance: 0.012,
      days: [3, 5],
      shape: (w2, r) => {
        w2.high = 98 + Math.floor(r() * 9);
        w2.nextLow = Math.max(w2.nextLow, 64);
        w2.wind = Math.floor(r() * 6);
      },
      start: "A heat wave. It will be over 100\xB0F in the afternoon. Drink more, and stay in the shade from noon to evening."
    },
    smoke: {
      months: [7, 8],
      fits: (w2) => ["clear", "cloudy", "fog"].includes(w2.type),
      chance: 0.012,
      days: [3, 7],
      shape: (w2) => {
        w2.high -= 4;
      },
      start: "Wildfire smoke. The sky is orange and the sun is a red disc. The air burns your throat outside; an N95 mask helps."
    }
  };
  var pickInt = (r, [a, b2]) => a + Math.floor(r() * (b2 - a + 1));
  var SNOW_KEEP = 0.28;
  function rollSpell(state3, day, old = {}) {
    const prev = old.spell;
    const w2 = state3.weather;
    const r = stream(state3, "weather-rare");
    const month = monthOfDay2(day);
    if (w2.type === "snow") {
      const keep = old.type === "snow" || r() < SNOW_KEEP;
      if (!keep) {
        w2.type = "rain";
        delete w2.snowInches;
      }
    }
    let spell = null;
    if (prev && prev.daysLeft > 1) spell = { id: prev.id, daysLeft: prev.daysLeft - 1, started: false };
    else {
      for (const [id, s] of Object.entries(SPELLS)) {
        if (!s.months.includes(month) || !s.fits(w2)) continue;
        if (r() < s.chance) {
          spell = { id, daysLeft: pickInt(r, s.days), started: true };
          break;
        }
      }
    }
    if (!spell) return null;
    w2.baseType = w2.type;
    w2.type = spell.id;
    SPELLS[spell.id].shape(w2, r);
    w2.nextLow = Math.min(w2.nextLow, w2.high - 3);
    w2.spell = { id: spell.id, daysLeft: spell.daysLeft, first: spell.started };
    return spell;
  }
  function spellStartText(id) {
    return SPELLS[id]?.start || "";
  }

  // src/engine/home.js
  function homeStep(state3, dt, env) {
    const h3 = state3.home;
    const air = env.air;
    let heat = 0;
    if (h3.fireHours > 0) {
      heat += fireHeat(state3);
      h3.fireHours = Math.max(0, h3.fireHours - dt);
      if (h3.fireHours === 0 && state3.location.kind === "home") log(state3, "The fire in the fireplace burns out.");
    }
    if (h3.heaterOn) {
      h3.battery -= 1.5 * dt;
      heat += 20;
      if (h3.battery <= 0) {
        h3.battery = 0;
        h3.heaterOn = false;
        log(state3, "The home battery is empty. The electric heater stops.", "warn");
      }
    }
    const passive = air + 6;
    const lw = windowLoss(h3, "living");
    const target = Math.min(75, passive + heat / lw);
    const rate = heat > 0 ? 0.25 : Math.min(0.9, 0.05 * heatLossFactor(state3) * lw);
    h3.indoorTemp += (target - h3.indoorTemp) * (1 - Math.pow(1 - rate, dt));
    roomsStep(h3, passive, dt);
    const m = (state3.time % 1440 + 1440) % 1440;
    const s = sunFor(state3.time);
    if (m > s.rise && m < s.set) {
      const hours = (s.set - s.rise) / 60;
      h3.battery = Math.min(h3.batteryMax, h3.battery + solarToday(state3) / hours * dt);
    }
    if (built(state3, "rain_barrels") && h3.rawGal < 110) {
      const t = state3.weather.type;
      const perH = t === "heavy_rain" ? 5 : t === "rain" || t === "windstorm" ? 2 : 0;
      if (perH) h3.rawGal = Math.min(110, h3.rawGal + perH * dt);
    }
    if (h3.tapWorks && (air < 25 || dayIndex(state3.time) >= h3.tapStopDay)) {
      h3.tapWorks = false;
      log(state3, air < 25 ? "Hard freeze. The water pipes are frozen. The kitchen tap stops." : "The kitchen tap coughs and stops. The city water is gone now.", "warn");
    }
  }
  var ROOMS = [
    { id: "living", label: "Living room" },
    { id: "kitchen", label: "Kitchen" },
    { id: "bedroom", label: "Bedroom" },
    { id: "bath", label: "Bathroom" }
  ];
  var OUT_RATE = 0.05;
  var DOOR_OPEN = 0.15;
  var DOOR_CLOSED = 0.02;
  var BROKEN = 1.5;
  var BOARDED = 0.3;
  function ensureRooms(h3) {
    if (!h3.rooms) {
      h3.rooms = {};
      for (const r of ROOMS) if (r.id !== "living") h3.rooms[r.id] = { temp: h3.indoorTemp };
    }
    if (!h3.windows) h3.windows = {};
    if (!h3.doorsClosed) h3.doorsClosed = {};
    return h3;
  }
  function windowLoss(h3, room) {
    const w2 = h3.windows?.[room];
    if (!w2) return 1;
    return 1 + BROKEN * Math.max(0, (w2.broken || 0) - (w2.boarded || 0)) + BROKEN * BOARDED * (w2.boarded || 0);
  }
  var LIVING_SHARE = 1 / 3;
  function roomsStep(h3, passive, dt) {
    ensureRooms(h3);
    for (const [id, r] of Object.entries(h3.rooms)) {
      const kDoor = (h3.doorsClosed[id] ? DOOR_CLOSED : DOOR_OPEN) * LIVING_SHARE;
      h3.indoorTemp += (r.temp - h3.indoorTemp) * (1 - Math.pow(1 - kDoor, dt));
    }
    for (const [id, r] of Object.entries(h3.rooms)) {
      const kOut = OUT_RATE * windowLoss(h3, id);
      const kDoor = h3.doorsClosed[id] ? DOOR_CLOSED : DOOR_OPEN;
      const target = (kOut * passive + kDoor * h3.indoorTemp) / (kOut + kDoor);
      const rate = Math.min(0.9, kOut + kDoor);
      r.temp += (target - r.temp) * (1 - Math.pow(1 - rate, dt));
    }
  }
  function roomTemp(state3, room) {
    const h3 = state3.home;
    if (room === "living" || !h3.rooms?.[room]) return h3.indoorTemp;
    return h3.rooms[room].temp;
  }
  function breakWindow(state3, room) {
    var _a2;
    const h3 = ensureRooms(state3.home);
    const w2 = (_a2 = h3.windows)[room] || (_a2[room] = { broken: 0, boarded: 0 });
    w2.broken += 1;
  }
  function boardWindow(state3, room) {
    const h3 = ensureRooms(state3.home);
    const w2 = h3.windows[room];
    if (!w2 || (w2.boarded || 0) >= (w2.broken || 0)) return false;
    w2.boarded = (w2.boarded || 0) + 1;
    return true;
  }
  var SLEEP_SPOTS = { bedroom: { label: "Bedroom", bed: 10 }, living: { label: "By the fire", bed: 6 } };
  function sleepSpot(state3) {
    return SLEEP_SPOTS[state3.home.sleepSpot] ? state3.home.sleepSpot : "bedroom";
  }
  function setSleepSpot(state3, spot) {
    if (!SLEEP_SPOTS[spot]) return false;
    state3.home.sleepSpot = spot;
    return true;
  }
  function sleepTemp(state3) {
    const spot = sleepSpot(state3);
    return { temp: roomTemp(state3, spot), bed: SLEEP_SPOTS[spot].bed, spot };
  }
  function setDoor(state3, room, closed) {
    const h3 = ensureRooms(state3.home);
    if (!h3.rooms[room]) return false;
    h3.doorsClosed[room] = !!closed;
    return true;
  }
  function homeHeat(state3) {
    const h3 = state3.home;
    const air = environment(state3, "rest").air;
    return {
      outside: Math.round(air),
      sources: { fire: h3.fireHours > 0 ? fireHeat(state3) : 0, fireHours: h3.fireHours, heater: h3.heaterOn ? 20 : 0, stove: built(state3, "wood_stove") },
      insulated: built(state3, "insulate_living"),
      sleepSpot: sleepSpot(state3),
      rooms: ROOMS.map((r) => {
        const w2 = h3.windows?.[r.id] || { broken: 0, boarded: 0 };
        return {
          id: r.id,
          label: r.label,
          temp: Math.round(roomTemp(state3, r.id) * 10) / 10,
          brokenWindows: (w2.broken || 0) - (w2.boarded || 0),
          boardedWindows: w2.boarded || 0,
          doorClosed: r.id === "living" ? null : !!h3.doorsClosed?.[r.id],
          loss: Math.round(windowLoss(h3, r.id) * 100) / 100
          // 1 = a whole, closed-up room
        };
      })
    };
  }
  var WINDOW_BREAK = { windstorm: 0.08, ice_storm: 0.1, heavy_rain: 0.01 };
  var WINDOW_ROOMS = ["living", "kitchen", "bedroom", "bath"];
  function stormWindows(state3) {
    const p = WINDOW_BREAK[state3.weather?.type];
    if (!p) return null;
    const r = stream(state3, "home");
    if (r() >= p) return null;
    const room = WINDOW_ROOMS[Math.floor(r() * WINDOW_ROOMS.length)];
    breakWindow(state3, room);
    const label = ROOMS.find((x2) => x2.id === room)?.label?.toLowerCase() || room;
    log(state3, `A crash in the night: the storm broke a window in the ${label}. Cold air pours in. Board it up.`, "warn");
    return room;
  }
  var WATER_WARN = [10, 3];
  function waterWarning(state3) {
    const h3 = state3.home;
    if (h3.tapWorks) return null;
    const gal = (h3.tankGal || 0) + (h3.safeGal || 0);
    const lvl = WATER_WARN.filter((x2) => gal < x2).pop() ?? null;
    if (lvl == null) {
      delete h3.waterWarned;
      return null;
    }
    if (h3.waterWarned != null && h3.waterWarned <= lvl) return null;
    h3.waterWarned = lvl;
    log(state3, lvl <= 3 ? `Only ${gal.toFixed(1)} gal of clean water left. Find water today: rain, a creek to boil, or bottles in stores.` : `The stored water is getting low (${gal.toFixed(1)} gal). Rain barrels and a filter would keep it full.`, lvl <= 3 ? "danger" : "warn");
    return lvl;
  }
  function homeDaily(state3) {
    stormWindows(state3);
    waterWarning(state3);
    const filtered = runAutoFilter(state3);
    if (filtered >= 0.25) log(state3, `The filter station cleaned ${filtered.toFixed(1)} gal of rain water overnight.`, "good");
  }
  var homeSystem = {
    id: "home",
    label: "Home base",
    order: 1005,
    // right after the legacy rules, before the dog: the same order as before
    version: 1,
    legacy: true,
    // state.home was in saves before the engine; newGame() makes it
    owns: ["home"],
    // The fire and the battery run out inside a day.
    catchUp: "event",
    step: (state3, dtHours, ctx) => homeStep(state3, dtHours, environment(state3, ctx.mode)),
    daily: (state3) => homeDaily(state3)
  };

  // src/engine/placesdb.js
  var LIST = [];
  var INDEX = {};
  function setPlaces(list) {
    LIST = list;
    INDEX = Object.fromEntries(list.map((p) => [p.id, p]));
  }
  var getPlace = (id) => INDEX[id];
  var allPlaces = () => LIST;

  // src/engine/season.js
  var SEASONS = {
    winter: { label: "Winter", months: [10, 11, 0, 1] },
    // Nov to Feb: cold, wet, dark
    spring: { label: "Spring", months: [2, 3, 4] },
    summer: { label: "Summer", months: [5, 6, 7] },
    fall: { label: "Fall", months: [8, 9] }
  };
  function seasonOf(t) {
    const m = calendar(t).month;
    return Object.keys(SEASONS).find((k) => SEASONS[k].months.includes(m));
  }
  function overgrowth(t) {
    const days = Math.max(0, dayIndex(t));
    return Math.min(1, 0.08 + days / 730);
  }
  var SEASON_START_TEXT = {
    spring: "Spring. The days are longer. Green shoots push up through the cracks in the roads.",
    summer: "Summer. The city is green and quiet. Grass grows tall in the streets and on the lawns.",
    fall: "Fall. The leaves turn and drop. They pile up on the cars and fill the gutters.",
    winter: "Winter. Cold rain and short days. Dead weeds bend over the sidewalks."
  };
  var GROWTH_TEXT = [
    "Moss grows on the north side of the parked cars.",
    "Weeds come up in the cracks of the parking lots.",
    "Blackberry vines climb over the fences on your street.",
    "Ivy covers the walls of the stores. Some windows are green now.",
    "Small trees grow in the gutters and on the flat roofs.",
    "The lawns are fields now. Deer walk down the middle of the street.",
    "Grass hides the road lines. Some side streets look like trails.",
    "Young alder trees stand in the parking lots, taller than the cars."
  ];
  function seasonDaily(state3, day) {
    const t = day * 1440;
    const prev = state3.season || seasonOf(t);
    const now = seasonOf(t);
    if (now !== prev) log(state3, SEASON_START_TEXT[now], "story");
    state3.season = now;
    if (calendar(t).date === 24 && day > 0) {
      const n = Math.round(day / 30.4) - 1;
      log(state3, GROWTH_TEXT[Math.min(GROWTH_TEXT.length - 1, Math.max(0, n))], "story");
    }
  }
  var LEAF = { winter: 0.4, spring: 0.8, summer: 1, fall: 0.7 };
  function overgrowthWalk(t) {
    const og = overgrowth(t);
    if (og <= 0.25) return 1;
    return 1 - 0.15 * ((og - 0.25) / 0.75) * LEAF[seasonOf(t)];
  }
  function animalCover(t) {
    return Math.min(1, overgrowth(t) * LEAF[seasonOf(t)] * 1.2);
  }

  // src/core/activity.js
  var source = { sys: null, hook: null };
  function currentSource() {
    return source;
  }
  function withSource(src, fn) {
    const old = source;
    source = { ...old, ...src };
    try {
      return fn();
    } finally {
      source = old;
    }
  }
  var SPLIT = /* @__PURE__ */ new Set(["player", "home", "location", "dog", "weather", "stats", "places", "houses", "houseAreas", "flags", "world", "systemVersions", "rngStreams"]);
  var SKIP = /* @__PURE__ */ new Set(["log", "journal"]);
  var h = (v2) => hashString(JSON.stringify(v2 ?? null)).toString(36);
  function fieldHashes(s) {
    const out = {};
    for (const [k, v2] of Object.entries(s)) {
      if (SKIP.has(k)) continue;
      if (SPLIT.has(k) && v2 && typeof v2 === "object" && !Array.isArray(v2)) {
        for (const [k2, v22] of Object.entries(v2)) out[`${k}.${k2}`] = h(v22);
      } else out[k] = h(v2);
    }
    return out;
  }
  function changedPaths(before, after) {
    const keys = /* @__PURE__ */ new Set([...Object.keys(before), ...Object.keys(after)]);
    return [...keys].filter((k) => before[k] !== after[k]).sort();
  }
  function createActivity({ limit = 100 } = {}) {
    const records = [];
    let open = null;
    let snap = null;
    let n = 0;
    let deep = false;
    function begin(state3, action) {
      if (open) end(state3);
      open = {
        n: ++n,
        action,
        t0: state3.time,
        t1: state3.time,
        minutes: 0,
        lines: [],
        rng: { shared: false, streams: [] },
        changed: null
      };
      snap = {
        rngState: state3.rngState,
        streams: { ...state3.rngStreams || {} },
        fields: deep ? fieldHashes(state3) : null
      };
      return open;
    }
    function end(state3) {
      if (!open) return null;
      const r = open;
      r.t1 = state3.time;
      r.minutes = r.t1 - r.t0;
      r.rng.shared = state3.rngState !== snap.rngState;
      const now = state3.rngStreams || {};
      r.rng.streams = Object.keys(now).filter((k) => now[k] !== snap.streams[k]).sort();
      if (snap.fields) r.changed = changedPaths(snap.fields, fieldHashes(state3));
      records.push(r);
      if (records.length > limit) records.splice(0, records.length - limit);
      open = null;
      snap = null;
      return r;
    }
    function line(state3, entry) {
      const src = currentSource();
      const l = { t: entry.t, text: entry.text, kind: entry.kind, sys: src.sys || null, hook: src.hook || null };
      if (open) open.lines.push(l);
      else {
        records.push({ n: ++n, action: "other", t0: entry.t, t1: entry.t, minutes: 0, lines: [l], rng: null, changed: null });
        if (records.length > limit) records.splice(0, records.length - limit);
      }
    }
    return {
      begin,
      end,
      line,
      records: (count2 = limit) => records.slice(-count2),
      clear: () => {
        records.length = 0;
        open = null;
        snap = null;
      },
      setDeep: (on) => {
        deep = !!on;
      },
      isDeep: () => deep
    };
  }

  // src/core/systems.js
  var HOOKS = ["init", "step", "daily"];
  var KNOWN = /* @__PURE__ */ new Set(["id", "order", "version", "migrations", "label", "legacy", "owns", "effects", "catchUp", ...HOOKS]);
  var CATCH_UP = ["exact", "approx", "event"];
  function defineSystem(sys) {
    if (!sys || typeof sys.id !== "string" || !sys.id) throw new Error("A system needs an id");
    for (const k of Object.keys(sys)) {
      if (!KNOWN.has(k)) throw new Error(`System "${sys.id}": unknown field "${k}"`);
    }
    for (const h3 of HOOKS) {
      if (sys[h3] != null && typeof sys[h3] !== "function") throw new Error(`System "${sys.id}": ${h3} must be a function`);
    }
    const version = sys.version ?? 1;
    if (!Number.isInteger(version) || version < 1) throw new Error(`System "${sys.id}": version must be a whole number from 1`);
    if (sys.owns != null && (!Array.isArray(sys.owns) || sys.owns.some((f) => typeof f !== "string" || !f))) {
      throw new Error(`System "${sys.id}": owns must be a list of state field names`);
    }
    if (sys.catchUp != null && !CATCH_UP.includes(sys.catchUp)) {
      throw new Error(`System "${sys.id}": catchUp must be one of ${CATCH_UP.join(", ")}`);
    }
    const migrations = sys.migrations || {};
    for (let v2 = 2; v2 <= version; v2++) {
      if (typeof migrations[v2] !== "function") throw new Error(`System "${sys.id}": no migration to version ${v2}`);
    }
    return Object.freeze({ order: 100, ...sys, version, migrations });
  }
  function createSystems(list = [], { dev = false } = {}) {
    const byId3 = /* @__PURE__ */ new Map();
    const owner = /* @__PURE__ */ new Map();
    let ordered = [];
    function add(sys) {
      const s = defineSystem(sys);
      if (byId3.has(s.id)) throw new Error(`System "${s.id}" is already in the list`);
      for (const f of s.owns || []) {
        if (owner.has(f)) throw new Error(`Field "${f}" is owned by both "${owner.get(f)}" and "${s.id}"`);
      }
      for (const f of s.owns || []) owner.set(f, s.id);
      byId3.set(s.id, s);
      ordered = [...byId3.values()].sort((a, b2) => a.order - b2.order);
      return s;
    }
    for (const s of list) add(s);
    const snapOthers = (state3, id) => {
      const allowed = new Set(byId3.get(id)?.effects || []);
      const out = {};
      for (const [f, who] of owner) if (who !== id && !allowed.has(f)) out[f] = JSON.stringify(state3[f] ?? null);
      return out;
    };
    function run2(hook, state3, arg, ctx) {
      for (const s of ordered) {
        if (!s[hook]) continue;
        const call = () => s[hook](state3, arg, ctx);
        if (!dev || !owner.size) {
          withSource({ sys: s.id, hook }, call);
          continue;
        }
        const before = snapOthers(state3, s.id);
        withSource({ sys: s.id, hook }, call);
        for (const [f, v2] of Object.entries(before)) {
          if (JSON.stringify(state3[f] ?? null) !== v2) {
            throw new Error(`Dual write: system "${s.id}" changed "${f}" in ${hook}(), but "${owner.get(f)}" owns it`);
          }
        }
      }
    }
    return {
      add,
      get: (id) => byId3.get(id),
      ids: () => ordered.map((s) => s.id),
      ownerOf: (field) => owner.get(field) || null,
      // Systems that have not said how they catch up: reduced or abstract
      // simulation must not skip time for these.
      missingCatchUp: () => ordered.filter((s) => !s.catchUp).map((s) => s.id),
      list: () => ordered.slice(),
      init: (state3, ctx) => {
        run2("init", state3, void 0, ctx);
        state3.systemVersions = Object.fromEntries(ordered.map((s) => [s.id, s.version]));
      },
      step: (state3, dtHours, ctx) => run2("step", state3, dtHours, ctx),
      daily: (state3, day, ctx) => run2("daily", state3, day, ctx)
    };
  }

  // src/core/clock.js
  var STEP_MINUTES = 10;
  var DAY_START_MINUTE = 5 * 60;
  var dayIndex2 = (t) => Math.floor(t / 1440);
  var gameDay = (t) => dayIndex2(t - DAY_START_MINUTE);
  function sendDeath(state3, events) {
    if (!state3.dead || !events || state3.deathSent) return;
    state3.deathSent = true;
    events.emit("player.died", { cause: state3.dead.cause, days: state3.dead.days, time: state3.time });
  }
  function createClock({ systems, events = null, stepMinutes = STEP_MINUTES } = {}) {
    if (!systems) throw new Error("The clock needs a systems list");
    let running = false;
    function advance(state3, minutes, mode = "rest") {
      if (!(minutes >= 0)) throw new Error(`Bad number of minutes: ${minutes}`);
      if (running) throw new Error("Time was moved inside a clock step (time charged twice)");
      running = true;
      try {
        return run2(state3, minutes, mode);
      } finally {
        running = false;
      }
    }
    function run2(state3, minutes, mode) {
      let left = minutes;
      const ctx = { mode, events, clock: api };
      api.lastStopped = false;
      while (left > 1e-4 && !state3.dead) {
        const step = Math.min(stepMinutes, left);
        const before = state3.time;
        state3.time += step;
        left -= step;
        const dBefore = gameDay(before);
        const dAfter = gameDay(state3.time);
        for (let d2 = dBefore + 1; d2 <= dAfter; d2++) {
          systems.daily(state3, d2, ctx);
          events?.emit("day.start", { day: d2, time: state3.time });
        }
        systems.step(state3, step / 60, ctx);
        if (state3._stop) {
          delete state3._stop;
          api.lastStopped = true;
          break;
        }
      }
      sendDeath(state3, events);
      return state3;
    }
    const api = { advance, stepMinutes, lastStopped: false };
    return api;
  }

  // src/core/save.js
  function migrate(state3, { version, gameMigrations = {}, systems = null } = {}) {
    let s = structuredCloneSafe(state3);
    if (s.version == null) s.version = 1;
    s.version = Number(s.version);
    if (!Number.isInteger(s.version) || s.version < 1) throw new Error(`Bad save version: ${state3.version}`);
    if (version != null) {
      if (s.version > version) throw new Error(`This save is from a newer game (v${s.version}). Update the game first.`);
      while (s.version < version) {
        const to = s.version + 1;
        const fn = gameMigrations[to];
        if (typeof fn !== "function") throw new Error(`No upgrade from save v${s.version} to v${to}`);
        s = fn(s) || s;
        s.version = to;
      }
    }
    if (systems) {
      if (!s.systemVersions) {
        s.systemVersions = Object.fromEntries(systems.list().filter((sys) => sys.legacy).map((sys) => [sys.id, 1]));
      }
      for (const sys of systems.list()) {
        let v2 = s.systemVersions[sys.id];
        if (v2 == null) {
          if (sys.init) sys.init(s, {});
          s.systemVersions[sys.id] = sys.version;
          continue;
        }
        if (v2 > sys.version) throw new Error(`Save has ${sys.id} v${v2}, game has v${sys.version}`);
        while (v2 < sys.version) {
          v2 += 1;
          s = sys.migrations[v2](s) || s;
        }
        s.systemVersions[sys.id] = v2;
      }
    }
    return s;
  }
  function structuredCloneSafe(o) {
    return typeof structuredClone === "function" ? structuredClone(o) : JSON.parse(JSON.stringify(o));
  }

  // src/core/profiler.js
  var FRAME_BUDGET_MS = 1e3 / 30;

  // src/core/cells.js
  var M_PER_DEG_LAT = 111320;
  var DEFAULT_CELL_METERS = 256;
  function createGrid({ origin, cellMeters = DEFAULT_CELL_METERS, radiusMiles = 15 } = {}) {
    if (!origin || !Number.isFinite(origin.lat) || !Number.isFinite(origin.lon)) throw new Error("The grid needs an origin { lat, lon }");
    if (!(cellMeters > 0)) throw new Error("cellMeters must be above 0");
    const mPerDegLon = M_PER_DEG_LAT * Math.cos(origin.lat * Math.PI / 180);
    const radiusM = radiusMiles * 1609.344;
    const maxCell = Math.ceil(radiusM / cellMeters);
    const toMeters = ({ lat, lon }) => ({ x: (lon - origin.lon) * mPerDegLon, z: (origin.lat - lat) * M_PER_DEG_LAT });
    const toLatLon = ({ x: x2, z: z2 }) => ({ lat: origin.lat - z2 / M_PER_DEG_LAT, lon: origin.lon + x2 / mPerDegLon });
    const keyOf = (cx, cz) => `${cx},${cz}`;
    const parse = (key) => {
      const [cx, cz] = key.split(",").map(Number);
      return { cx, cz };
    };
    function cellAt(pos) {
      const m = toMeters(pos);
      const cx = Math.floor(m.x / cellMeters);
      const cz = Math.floor(m.z / cellMeters);
      return { cx, cz, key: keyOf(cx, cz) };
    }
    function center(key) {
      const { cx, cz } = parse(key);
      return toLatLon({ x: (cx + 0.5) * cellMeters, z: (cz + 0.5) * cellMeters });
    }
    function inArea(key) {
      const { cx, cz } = parse(key);
      const x2 = (cx + 0.5) * cellMeters;
      const z2 = (cz + 0.5) * cellMeters;
      return Math.hypot(x2, z2) <= radiusM + cellMeters;
    }
    function bucket(list) {
      const out = /* @__PURE__ */ new Map();
      for (const it of list) {
        const k = cellAt(it).key;
        if (!out.has(k)) out.set(k, []);
        out.get(k).push(it);
      }
      return out;
    }
    return { origin, cellMeters, radiusM, maxCell, toMeters, toLatLon, keyOf, parse, cellAt, center, inArea, bucket };
  }

  // src/core/changes.js
  var CHANGE_KINDS = ["taken", "opened", "closed", "emptied", "moved", "damaged", "discovered", "set"];
  function log2(state3) {
    state3.world = state3.world || {};
    state3.world.changes = state3.world.changes || {};
    return state3.world.changes;
  }
  function recordChange(state3, locKey, change) {
    if (!locKey) throw new Error("A change needs a location key");
    if (!change || !change.o) throw new Error("A change needs an object id (o)");
    if (!CHANGE_KINDS.includes(change.k)) throw new Error(`Unknown change kind "${change.k}"`);
    const list = log2(state3)[locKey] = log2(state3)[locKey] || [];
    const rec = { o: String(change.o), k: change.k };
    if (change.v !== void 0) rec.v = change.v;
    if (state3.time != null) rec.t = Math.round(state3.time);
    const same = (r) => r.o === rec.o && (r.k === rec.k || ["opened", "closed"].includes(r.k) && ["opened", "closed"].includes(rec.k));
    const i = list.findIndex(same);
    if (i >= 0) {
      const old = list.splice(i, 1)[0];
      if (rec.k === "set" && old.v && typeof old.v === "object" && rec.v && typeof rec.v === "object") rec.v = { ...old.v, ...rec.v };
    }
    list.push(rec);
    return rec;
  }
  var changesFor = (state3, locKey) => state3.world?.changes?.[locKey] || [];
  var hasChange = (state3, locKey, o, k) => changesFor(state3, locKey).some((r) => r.o === String(o) && r.k === k);

  // src/data/events.js
  var raining = (s) => ["rain", "heavy_rain", "windstorm", "ice_storm"].includes(s.weather?.type);
  var dogWithYou = (s) => s.dog?.stage === "joined";
  var inHouse = (s) => s.location?.kind === "house";
  var calMonth = (s) => new Date(Date.UTC(2026, 10, 24) + Math.floor(s.time / 1440) * 864e5).getUTCMonth();
  var isWinter = (s) => [11, 0, 1].includes(calMonth(s));
  var isColdSeason = (s) => [10, 11, 0, 1, 2].includes(calMonth(s));
  var isRainySeason = (s) => [9, 10, 11, 0, 1, 2, 3].includes(calMonth(s));
  var EVENTS = [
    { id: "geese", size: "small", where: "outside", months: [3, 99], text: "A long line of geese flies over, very low and loud. Then it is quiet again." },
    { id: "frost_windows", size: "small", where: "home", months: [3, 99], when: isColdSeason, text: "Frost makes ferns on the inside of the windows." },
    { id: "car_alarm_dies", size: "small", where: "any", months: [3, 5], text: "Far away, a car alarm that has cried for days goes weak, then stops." },
    { id: "shelf_falls", size: "small", where: "inside", months: [3, 99], text: "Somewhere in the building, a shelf gives way with a crash. You hold still until the dust settles." },
    { id: "wind_chimes", size: "small", where: "home", months: [3, 99], text: "A neighbor\u2019s wind chimes ring in the wind. For a moment it sounds like a normal street." },
    { id: "crows", size: "small", where: "outside", months: [3, 99], text: "A crowd of crows lifts off a yard as you pass, shouting at you." },
    { id: "distant_smoke", size: "medium", where: "any", months: [3, 99], text: "A column of smoke rises far to the east. Something is burning, and nobody will put it out." },
    { id: "dogs_howl", size: "medium", where: "any", months: [3, 99], text: "A pack of dogs howls not far away. They sound hungry." },
    { id: "night_crash", size: "small", where: "asleep", months: [3, 99], text: "A crash in the night wakes you. A gutter, or a tree limb. You listen for a long time, then sleep again." },
    { id: "night_owls", size: "small", where: "asleep", months: [3, 99], text: "Owls call to each other outside. You wake, and lie listening until they stop." },
    { id: "night_dogs", size: "medium", where: "asleep", months: [3, 99], text: "Dogs fight somewhere in the street. The noise wakes you, and your heart pounds for a while." },
    { id: "ice_trees_down", size: "medium", where: "any", months: [3, 99], when: (s) => s.weather?.type === "ice_storm", apply: (s) => startHazard(s, "road_blocked", 72), text: "All night and day, branches heavy with ice crack and fall. A big tree comes down across a road near you, and takes the power lines with it." },
    { id: "power_line_down", size: "big", where: "any", months: [3, 99], apply: (s) => startHazard(s, "road_blocked", 48), text: "A loud crack and a crash: a power pole goes down somewhere close. Walking anywhere takes longer for two days." },
    // ---- small ----
    { id: "dog_bone", size: "small", where: "home", months: [3, 99], when: dogWithYou, apply: (s) => {
      s.dog.bond = Math.min(100, s.dog.bond + 3);
    }, text: "The dog comes in proud, with an old bone from a yard. It lies at your feet to chew it. (Bond +3)" },
    { id: "pipe_burst", size: "small", where: "inside", months: [3, 99], when: isColdSeason, text: "A pipe has burst somewhere above. Water runs down a wall and across the floor. You step around it." },
    { id: "crows_porch", size: "small", where: "outside", months: [3, 99], text: "Crows gather on a porch down the street. You know what they found there, and you do not look." },
    { id: "cat_watches", size: "small", where: "outside", months: [3, 99], text: "A thin cat watches you from under a car. When you stop, it is gone." },
    { id: "rain_gutter", size: "small", where: "home", months: [3, 99], when: raining, text: "Rain pours over a blocked gutter in a sheet. It is loud, and somehow it helps." },
    { id: "radio_static", size: "small", where: "home", months: [3, 99], text: "You try the old radio again. Only static on every band. You turn it off." },
    { id: "deer_street", size: "small", where: "outside", months: [4, 99], text: "Two deer stand in the middle of the road, eating the grass in the cracks. They look at you, then walk away slowly." },
    // ---- medium ----
    { id: "feral_dogs", size: "medium", where: "outside", months: [3, 99], apply: (s) => startHazard(s, "feral_dogs", 24), text: "A pack of loose dogs blocks the street ahead, heads low. You back away and go around. For a day you keep to the side streets (walking is slower)." },
    { id: "roof_leak", size: "medium", where: "home", months: [3, 99], when: raining, apply: (s) => {
      s.home.rawGal = (s.home.rawGal || 0) + 2;
      s.home.indoorTemp -= 3;
    }, text: "Water drips through the ceiling in the hall. You put a pot under it: 2 gal of rain water to filter, but the house is colder." },
    { id: "gas_smell", size: "medium", where: "inside", months: [3, 14], when: inHouse, text: "A strong smell of gas in this house. You open a window, and you do not light anything in here." },
    { id: "black_ice", size: "medium", where: "outside", months: [3, 99], when: (s) => isColdSeason(s) && (s.weather?.low ?? 40) < 33, apply: (s) => startHazard(s, "black_ice", 18), text: "Your boot slides on clear ice. Black ice on every road this morning. You walk slowly until it melts." },
    { id: "house_fire_far", size: "medium", where: "any", months: [3, 99], when: (s) => !raining(s), text: "To the south, the sky glows orange under a column of smoke. A house burns there, and the next one catches. The smell reaches you an hour later." },
    // ---- big ----
    { id: "cold_snap", size: "big", where: "any", months: [3, 99], when: isWinter, apply: (s) => startHazard(s, "cold_snap", 72), text: "The air turns hard and dry. A cold snap from the north: the next three days are about 12 \xB0F colder. Keep the fire going." },
    { id: "flood_low_streets", size: "big", where: "any", months: [3, 99], when: (s) => isRainySeason(s) && s.weather?.type === "heavy_rain", apply: (s) => startHazard(s, "flood", 24), text: "The creeks are over their banks. Low streets are under brown water, and you must go around them for a day." },
    { id: "bridge_debris", size: "big", where: "outside", months: [4, 99], apply: (s) => startHazard(s, "road_blocked", 48), text: "A pile-up of cars and a fallen sign block an overpass. You must find other ways for a while." }
  ];

  // src/engine/status.js
  var STAGES = {
    food: [
      [50, "", ""],
      [25, "Hungry", "Below 25: wounds heal at half speed and health stops refilling."],
      [0.01, "Very hungry", "Wounds heal at half speed. Health does not refill. Sleep rests you less."],
      [0, "Starving", "You lose health every hour."]
    ],
    water: [
      [50, "", ""],
      [25, "Thirsty", "Below 25: \u22122 on d20 rolls and health stops refilling."],
      [0.01, "Very thirsty", "\u22122 on d20 rolls. Wounds heal at half speed. Health does not refill."],
      [0, "Dehydrated", "You lose 2 health every hour."]
    ],
    warmth: [
      [50, "", ""],
      [25, "Cold", "You get hungry and tired faster."],
      [0.01, "Hypothermia", "\u22123 on d20 rolls. Health does not refill."],
      [0, "Freezing", "You lose 5 health every hour."]
    ],
    energy: [
      [50, "", ""],
      [25, "Tired", "\u22122 on d20 rolls."],
      [0.01, "Exhausted", "\u22122 on d20 rolls. Sleep soon."],
      [0, "Asleep", "You fall asleep where you are."]
    ],
    health: [
      [50, "", ""],
      [25, "Hurt", "Sleep rests you less."],
      [0.01, "Badly hurt", "\u22123 on d20 rolls. Sleep rests you less."],
      [0, "Dead", ""]
    ],
    morale: [
      [50, "", ""],
      [25, "Low", "Sleep rests you less."],
      [0.01, "Despair", "\u22122 on d20 rolls. Sleep rests you less."],
      [0, "Despair", "\u22122 on d20 rolls. Sleep rests you less."]
    ]
  };
  function statStage(key, v2) {
    const rows = STAGES[key];
    for (let i = 0; i < rows.length; i++) if (v2 >= rows[i][0]) return { stage: i, word: rows[i][1], effect: rows[i][2] };
    const last = rows.length - 1;
    return { stage: last, word: rows[last][1], effect: rows[last][2] };
  }
  function needWarnings(state3) {
    const p = state3.player;
    return Object.keys(STAGES).map((key) => ({ key, ...statStage(key, p[key]) })).filter((s) => s.stage > 0 && s.word).sort((a, b2) => b2.stage - a.stage);
  }
  function risks(state3) {
    const p = state3.player;
    const out = [];
    if (!p.illness.infection) {
      const open = p.injuries.filter((i) => !i.bandaged && i.infectRisk);
      if (open.length) {
        const pct = Math.round((1 - open.reduce((q2, i) => q2 * (1 - i.infectRisk), 1)) * 100);
        out.push({ id: "infection", text: `Infection risk ${pct}% a day: bandage the open wound${open.length > 1 ? "s" : ""}` });
      }
    }
    const rate = warmthRate(feltTemp(state3, "rest"));
    if (p.warmth >= 25 && p.warmth < 60 && rate < 0) {
      const h3 = (p.warmth - 25) / -rate;
      out.push({ id: "hypothermia", text: `Hypothermia in about ${h3 < 1 ? `${Math.max(5, Math.round(h3 * 60 / 5) * 5)} min` : `${Math.round(h3)} h`} here: get warm` });
    }
    if (p.wetness >= 50 && feltTemp(state3, "rest") < 60) out.push({ id: "wet", text: `Wet clothes (${Math.round(p.wetness)}%): you lose heat fast. Dry them inside, best by a fire` });
    if (p.water >= 25 && p.water < 40) out.push({ id: "dehydration", text: "Water is low: drink soon" });
    if (p.food >= 25 && p.food < 35) out.push({ id: "hunger", text: "Food is low: eat soon" });
    return out;
  }
  var RAW_WATER_SICK = 0.3;

  // src/engine/pacer.js
  var START_MONTH = 3;
  var RISE_PER_HOUR = 0.3;
  var RISE_OUTSIDE = 0.3;
  var THRESHOLD = 20;
  var SLOPE = 200;
  var WEIGHT = { small: 25, medium: 50, big: 100 };
  var QUIET_LIMIT_HOURS = 96;
  var BIG_GAP_DAYS = 3;
  var REPEAT_GAP_DAYS = 2;
  var MAX_SMALL_CHANCE = 0.12;
  var monthOf = (t) => START_MONTH + Math.floor(Math.max(0, gameDay(t)) / 30);
  function initPacer(state3) {
    state3.pacer = { tension: 0, hourAcc: 0, quietHours: 0, lastEventDay: null, lastBigDay: null, recent: [], count: 0 };
  }
  function whereNow(state3, mode) {
    if (mode === "sleep") return "asleep";
    const k = state3.location?.kind;
    if (mode === "walk" || k === "wild" || k === "street") return "outside";
    if (k === "home") return "home";
    return "inside";
  }
  function eventChance(tension) {
    return Math.max(0, Math.min(MAX_SMALL_CHANCE, (tension - THRESHOLD) / SLOPE));
  }
  function inTrouble(state3) {
    const fresh = (state3.player.injuries || []).some((i) => (i.ageH ?? 99) < 24);
    return fresh || needWarnings(state3).length >= 2;
  }
  function candidates(state3, mode, events = EVENTS) {
    const p = state3.pacer;
    const day = gameDay(state3.time);
    const month = monthOf(state3.time);
    const where = whereNow(state3, mode);
    return events.filter((e) => {
      if (e.where !== where && !(e.where === "any" && where !== "asleep")) return false;
      if (e.months && (month < e.months[0] || month > e.months[1])) return false;
      if (p.recent.some((r) => r.id === e.id && day - r.day < REPEAT_GAP_DAYS)) return false;
      if (e.size === "big" && p.lastBigDay != null && day - p.lastBigDay < BIG_GAP_DAYS) return false;
      if (e.when && !e.when(state3, { mode })) return false;
      return true;
    });
  }
  function pick(state3, list, rng) {
    const mercy = inTrouble(state3);
    const w2 = (e) => (e.size === "big" ? mercy ? 0.5 : 1 : e.size === "medium" ? 3 : 8) * (e.w ?? 1);
    const total = list.reduce((a, e) => a + w2(e), 0);
    let r = rng() * total;
    for (const e of list) {
      r -= w2(e);
      if (r < 0) return e;
    }
    return list[list.length - 1];
  }
  function fire(state3, e, rng, mode) {
    const p = state3.pacer;
    const day = gameDay(state3.time);
    if (e.apply) e.apply(state3, { rng, mode });
    log(state3, e.text, e.kind || (e.size === "big" ? "warn" : "story"));
    p.tension = Math.max(0, p.tension - WEIGHT[e.size]);
    p.lastEventDay = day;
    if (e.size === "big") p.lastBigDay = day;
    p.recent.push({ id: e.id, day });
    if (p.recent.length > 10) p.recent.shift();
    p.count += 1;
    p.quietHours = 0;
  }
  var ASLEEP_RATE = 0.4;
  function pacerHour(state3, mode, events = EVENTS) {
    const p = state3.pacer;
    p.tension = Math.min(100, p.tension + RISE_PER_HOUR + (mode === "walk" ? RISE_OUTSIDE : 0));
    p.quietHours = (p.quietHours || 0) + 1;
    const rng = stream(state3, "pacer");
    const overdue = p.quietHours >= QUIET_LIMIT_HOURS;
    const rate = mode === "sleep" ? ASLEEP_RATE : 1;
    if (rng() >= eventChance(p.tension) * rate && !overdue) return null;
    let list = candidates(state3, mode, events);
    if (overdue) list = list.filter((e2) => e2.size === "small");
    if (!list.length) return null;
    const e = pick(state3, list, rng);
    fire(state3, e, rng, mode);
    return e;
  }
  function pacerInfo(state3) {
    const p = state3.pacer || {};
    return {
      tension: Math.round(p.tension || 0),
      chancePerHour: eventChance(p.tension || 0),
      lastEventDay: p.lastEventDay ?? null,
      lastBigDay: p.lastBigDay ?? null,
      events: p.count || 0,
      month: monthOf(state3.time)
    };
  }
  var pacerSystem = {
    id: "pacer",
    label: "Event pacer",
    order: 1100,
    // after the rules: the mercy rule reads this step's vitals
    version: 1,
    owns: ["pacer"],
    // Event effects (src/data/events.js apply) may change these on purpose:
    // a roof leak (home), the dog finds a bone (dog).
    effects: ["home", "dog"],
    // Hour by hour with thresholds: time must be played, not skipped.
    catchUp: "event",
    init: (state3) => initPacer(state3),
    step: (state3, dtHours, ctx) => {
      if (!state3.pacer) initPacer(state3);
      const p = state3.pacer;
      p.hourAcc += dtHours;
      while (p.hourAcc >= 1 - 1e-9 && !state3.dead) {
        p.hourAcc -= 1;
        pacerHour(state3, ctx.mode);
      }
    }
  };

  // src/data/decay.js
  var DECAY = [
    { id: "water_pressure", month: 3, chanceByDay: 0.08, text: "Taps on the hills are dry now. Low streets still trickle, for a while." },
    { id: "cell_towers", month: 4, chanceByDay: 0.15, text: "The last cell towers on backup power have gone dark. Phones are only lights and cameras now." },
    { id: "store_fridges", month: 4, chanceByDay: 0.05, text: "Store fridges are past saving. Nothing fresh is left in them, only the smell." },
    { id: "stale_gas", month: 6, chanceByDay: 0.04, text: "Old gasoline is going bad. A can from a car may not start an engine now." },
    { id: "roof_leaks", month: 6, chanceByDay: 0.01, text: "Clogged gutters and leaking roofs: more buildings are open to the rain each month." },
    { id: "battery_drain", month: 12, chanceByDay: 0.02, text: "Batteries you find now are often half empty." },
    { id: "trees_on_roads", month: 12, chanceByDay: 5e-3, text: "Storms have put trees across some roads. Nobody clears them." },
    { id: "old_medicine", month: 24, chanceByDay: 0.01, text: "Most medicine is past its date now. It still works, but less." }
  ];

  // src/engine/decay.js
  var byId = new Map(DECAY.map((r) => [r.id, r]));
  var monthStartDay = (m) => (m - START_MONTH) * 30;
  function failDay(state3, row, area) {
    const u = ((hashString(`${state3.seed}:decay:${row.id}:${area}`) >>> 0) + 0.5) / 4294967296;
    const wait = row.chanceByDay >= 1 ? 0 : Math.floor(Math.log(u) / Math.log(1 - row.chanceByDay));
    return Math.max(0, monthStartDay(row.month)) + wait;
  }
  function decayActive(state3, id, area, t = state3.time) {
    const row = byId.get(id);
    if (!row) throw new Error(`Unknown decay row "${id}"`);
    return gameDay(t) >= failDay(state3, row, area);
  }
  function decayShare(state3, id, t = state3.time) {
    const row = byId.get(id);
    if (!row) throw new Error(`Unknown decay row "${id}"`);
    const days = gameDay(t) - monthStartDay(row.month) + 1;
    return days <= 0 ? 0 : 1 - (1 - row.chanceByDay) ** days;
  }
  function initDecay(state3) {
    state3.decay = { started: {} };
  }
  function decayDaily(state3, day, rows = DECAY) {
    if (!state3.decay) initDecay(state3);
    const st = state3.decay.started;
    for (const row of rows) {
      if (st[row.id] != null) continue;
      const days = day - monthStartDay(row.month) + 1;
      if (days <= 0) continue;
      if (1 - (1 - row.chanceByDay) ** days < 0.02) continue;
      st[row.id] = day;
      log(state3, row.text, row.kind || "story");
    }
  }
  function decayInfo(state3, t = state3.time) {
    const day = gameDay(t);
    const started = state3.decay?.started || {};
    const next2 = DECAY.filter((r) => started[r.id] == null).map((r) => {
      const k = r.chanceByDay >= 0.02 ? 1 : Math.ceil(Math.log(0.98) / Math.log(1 - r.chanceByDay));
      return { id: r.id, day: Math.max(day, monthStartDay(r.month) + k - 1) };
    }).sort((a, b2) => a.day - b2.day)[0] || null;
    return {
      shown: Object.keys(started),
      next: next2,
      shares: Object.fromEntries(DECAY.map((r) => [r.id, Math.round(decayShare(state3, r.id, t) * 100) / 100]))
    };
  }
  var decaySystem = {
    id: "decay",
    label: "Slow breakdown",
    order: 20,
    // after the weather, before the old daily rules
    version: 1,
    owns: ["decay"],
    catchUp: "exact",
    // fail days come from a hash: skipping days changes nothing
    init: (state3) => initDecay(state3),
    daily: (state3, day) => decayDaily(state3, day)
  };

  // src/engine/dog.js
  var clamp = (v2, lo, hi) => Math.max(lo, Math.min(hi, v2));
  function dogStep(state3, dt, sleeping) {
    const d2 = state3.dog;
    if (d2.stage !== "joined") return;
    d2.food = clamp(d2.food - 4 * dt, 0, 100);
    d2.water = 80;
    if (d2.food <= 0) d2.health -= 1 * dt;
    else if (sleeping && !d2.sick) d2.health = Math.min(100, d2.health + 1 * dt);
    if (d2.sick) d2.health -= SICK_PER_HOUR * dt;
    if (!sleeping && d2.health > 0) {
      feralWarning(state3, d2);
      sniff(state3, d2, dt);
    }
    if (d2.health <= 50 && d2.warned < 1) {
      d2.warned = 1;
      log(state3, `${d2.name} is weak. Feed ${d2.name} and let ${d2.name} rest.`, "warn");
    }
    if (d2.health <= 25 && d2.warned < 2) {
      d2.warned = 2;
      log(state3, `${d2.name} is very sick. ${d2.name} needs food or medicine now.`, "danger");
    }
    if (d2.health > 60) d2.warned = 0;
    if (d2.health <= 0) {
      d2.health = 0;
      d2.stage = "dead";
      log(state3, `${d2.name} lies down and does not get up again. ${d2.name} is gone.`, "danger");
      state3.player.morale = Math.max(0, state3.player.morale - 25);
    }
  }
  var SICK_PER_HOUR = 0.25;
  var FIND_BOND = 40;
  var FINDS = [
    ["canned_food", 3],
    ["jerky", 2],
    ["snacks", 2],
    ["dog_food", 1],
    ["rope", 1],
    ["gloves", 1],
    ["wool_socks", 1],
    ["batteries", 1],
    ["raw_meat", 1]
  ];
  var able = (d2) => d2.stage === "joined" && !d2.sick && d2.health > 50;
  function dogWarns(state3) {
    const d2 = state3.dog;
    return !!d2 && d2.stage === "joined" && d2.bond >= 30 && d2.health > 25;
  }
  function feralWarning(state3, d2) {
    if (!dogWarns(state3) || !hazardOn(state3, "feral_dogs")) return;
    const end = state3.flags.hazards.feral_dogs;
    if (d2.feralWarned === end) return;
    d2.feralWarned = end;
    log(state3, `${d2.name} stops and growls low at the street ahead. Loose dogs. You turn early and keep to the side streets.`, "warn");
  }
  function sniff(state3, d2, dt) {
    const loc = state3.location;
    if (!able(d2) || d2.bond < FIND_BOND || !loc || loc.kind !== "place" && loc.kind !== "house") return;
    const key = `${loc.kind}:${loc.id}:${Math.floor(state3.time / 1440)}`;
    if (d2.foundAt === key) return;
    const r = stream(state3, "dog");
    if (r() >= 0.12 * (d2.bond / 100) * dt) return;
    d2.foundAt = key;
    const total = FINDS.reduce((a, [, w2]) => a + w2, 0);
    let x2 = r() * total;
    const [id] = FINDS.find(([, w2]) => (x2 -= w2) < 0) || FINDS[0];
    addItem(state3.carried, id, 1);
    d2.finds = (d2.finds || 0) + 1;
    log(state3, `${d2.name} digs under a shelf and comes back with something: ${id.replace(/_/g, " ")}. Good dog.`, "good");
  }
  function dogSickDaily(state3, day) {
    const d2 = state3.dog;
    if (d2.stage !== "joined") return;
    const r = stream(state3, "dog");
    if (d2.sick) {
      if (day - d2.sick.since >= 4 && d2.food >= 25 && r() < 0.4) {
        d2.sick = null;
        log(state3, `${d2.name} eats with interest again. The sickness is over.`, "good");
      }
      return;
    }
    const w2 = state3.weather || {};
    let p = 0.012;
    if (d2.food < 25) p += 0.03;
    if (w2.low <= 35 && ["rain", "heavy_rain", "snow", "ice_storm"].includes(w2.type)) p += 0.015;
    if (r() < p) {
      d2.sick = { since: day };
      log(state3, `${d2.name} will not eat this morning and lies by the door, shaking. ${d2.name} is sick.`, "warn");
    }
  }
  function canTreatDog(state3) {
    const d2 = state3.dog;
    if (!d2 || d2.stage !== "joined") return "No dog";
    if (!d2.sick) return `${d2.name} is not sick`;
    if (!has(state3, "antibiotics")) return "You need antibiotics";
    return null;
  }
  function treatDog(state3) {
    const why = canTreatDog(state3);
    if (why) {
      log(state3, why + ".");
      return false;
    }
    const d2 = state3.dog;
    const bag = (state3.carried.antibiotics || 0) > 0 ? state3.carried : state3.home.storage;
    addItem(bag, "antibiotics", -1);
    d2.sick = null;
    d2.health = Math.min(100, d2.health + 10);
    log(state3, `You push the pills into a bit of food. ${d2.name} swallows them. By evening ${d2.name} looks better.`, "good");
    return true;
  }
  function dogBondDaily(state3) {
    const d2 = state3.dog;
    if (d2.stage !== "joined") return;
    if (d2.food >= 25) d2.bond += 3;
    else d2.bond -= 10;
    d2.bond = clamp(d2.bond, 0, 100);
  }
  function dogDaily(state3, day) {
    const d2 = state3.dog;
    const lastFed = d2.feedDays.length ? d2.feedDays[d2.feedDays.length - 1] : null;
    if (d2.stage === "none" && day >= d2.arriveDay) {
      d2.stage = "visiting";
      d2.visitStart = day;
      log(state3, "A thin dog watches the house from the street. It does not come near.", "story");
    } else if (d2.stage === "visiting") {
      const since = lastFed == null ? day - d2.visitStart : day - lastFed;
      if (since > 3) {
        if (!d2.revisitUsed) {
          d2.stage = "away";
          d2.revisitUsed = true;
          d2.revisitDay = day + randInt(state3, 5, 8);
          log(state3, "The dog is not in the street today.");
        } else {
          d2.stage = "gone";
          log(state3, "The dog does not come back.");
        }
      }
    } else if (d2.stage === "away" && day >= d2.revisitDay) {
      d2.stage = "visiting";
      d2.visitStart = day;
      d2.feedDays = [];
      log(state3, "The thin dog is back in the street. It looks at your door.", "story");
    }
  }
  var dogSystem = {
    id: "dog",
    label: "Dog",
    order: 1010,
    // right after the legacy rules: the same order as before
    version: 1,
    legacy: true,
    // state.dog was in saves before the engine; newGame() makes it
    owns: ["dog"],
    // Thresholds (weak, sick, death) happen inside a day; the stray's visits are days.
    catchUp: "event",
    step: (state3, dtHours, ctx) => dogStep(state3, dtHours, ctx.mode === "sleep"),
    daily: (state3, day) => {
      dogBondDaily(state3);
      dogDaily(state3, day);
      dogSickDaily(state3, day);
    }
  };

  // src/data/crops.js
  var CROPS = {
    // Kale overwinters in Portland: sown Feb-Apr or Jul-Oct; after a harvest the plant
    // grows new leaves (regrow: growth it keeps; up to `cuts` harvests).
    kale: { name: "Kale", plant: [1, 2, 3, 6, 7, 8, 9], days: 55, frostF: null, minF: 40, yield: ["kale", 8], regrow: 0.5, cuts: 4 },
    potatoes: { name: "Potatoes", plant: [2, 3, 4, 5], days: 100, frostF: 26, minF: 40, yield: ["potatoes", 15] },
    beans: { name: "Green beans", plant: [4, 5, 6], days: 60, frostF: 32, minF: 55, yield: ["green_beans", 6] },
    squash: { name: "Winter squash", plant: [4, 5], days: 80, frostF: 32, minF: 50, yield: ["squash", 4] },
    // Winter greens (lettuce, mache, arugula): hardy to about 20°F, slow but steady in a
    // Portland winter; cut-and-come-again. Small calories, but fresh food in the dark months.
    greens: { name: "Winter greens", plant: [0, 1, 9, 10, 11], days: 45, frostF: 20, minF: 32, yield: ["salad_greens", 5], regrow: 0.55, cuts: 3 },
    // Fava beans: sow Oct-Nov (ready about May) or Feb-Mar (ready in about 100 days).
    fava: { name: "Fava beans", plant: [1, 2, 9, 10], days: 90, frostF: 15, minF: 36, yield: ["fava_beans", 8] },
    garlic: { name: "Garlic", plant: [8, 9, 10, 11], days: 220, frostF: null, minF: 35, yield: ["garlic", 20] }
  };

  // src/engine/food.js
  var STALE_AT = 0.5;
  var RISK = { fresh: 0, stale: 0.1, spoiled: 0.5 };
  var WARM_FED_HOURS = 6;
  function isPerishable(id) {
    return !!(ITEMS[id] && ITEMS[id].perish);
  }
  function spoilRate(tempF) {
    if (tempF <= 34) return 0.14;
    if (tempF >= 75) return 1.5;
    if (tempF >= 65) return 1 + (tempF - 65) * 0.05;
    return 0.14 + (tempF - 34) / (65 - 34) * 0.86;
  }
  function freshOf(state3) {
    if (!state3.fresh || typeof state3.fresh !== "object") state3.fresh = {};
    return state3.fresh;
  }
  function stageOf(state3, id) {
    if (!isPerishable(id)) return "keeps";
    const s = freshOf(state3)[id] || 0;
    return s >= 1 ? "spoiled" : s >= STALE_AT ? "stale" : "fresh";
  }
  function addFresh(state3, bags2, id, qty, spoil = 0) {
    if (!isPerishable(id)) return;
    const f = freshOf(state3);
    const have = bags2.reduce((n, b2) => n + (b2[id] || 0), 0);
    f[id] = have + qty > 0 ? ((f[id] || 0) * have + spoil * qty) / (have + qty) : spoil;
  }
  function ageFood(state3, dt, tempAt) {
    const f = freshOf(state3);
    for (const id of Object.keys(ITEMS)) {
      if (!isPerishable(id)) continue;
      const c = state3.carried[id] || 0;
      const st = state3.home && state3.home.storage[id] || 0;
      if (c + st <= 0) {
        delete f[id];
        continue;
      }
      const temp = st > c ? tempAt("storage") : tempAt("carried");
      f[id] = (f[id] || 0) + dt / 24 / ITEMS[id].perish * spoilRate(temp);
    }
  }
  function eatRisk(state3, id, cooked = false) {
    const r = RISK[stageOf(state3, id)] || 0;
    return cooked ? r / 2 : r;
  }
  function stageLabel(state3, id) {
    const st = stageOf(state3, id);
    return st === "keeps" ? "" : st === "fresh" ? "Fresh" : st === "stale" ? "Stale" : "Spoiled";
  }

  // src/engine/garden.js
  var BEDS = 4;
  var ROT_DAYS = 30;
  var WATER_GAL = 2;
  var DRY_PER_DAY = 0.35;
  var RAIN = /* @__PURE__ */ new Set(["rain", "heavy_rain", "windstorm", "snow", "ice_storm"]);
  var monthOfDay3 = (day) => new Date(Date.UTC(2026, 10, 24) + day * 864e5).getUTCMonth();
  function initGarden(state3) {
    state3.garden = { beds: [] };
  }
  function garden(state3) {
    if (!state3.garden) initGarden(state3);
    return state3.garden;
  }
  function bedCount(state3) {
    return built(state3, "garden_beds") ? BEDS : 0;
  }
  function dayGrowth(crop, meanF, water) {
    const c = CROPS[crop];
    let warm = 0;
    if (meanF >= c.minF + 15) warm = meanF > 92 ? 0.5 : 1;
    else if (meanF >= c.minF + 7) warm = 0.7;
    else if (meanF >= c.minF) warm = 0.3;
    const wet = water > 0.2 ? 1 : 0.2;
    return warm * wet / c.days;
  }
  function gardenDaily(state3, day) {
    const g = garden(state3);
    if (!g.beds.length) return;
    const w2 = state3.weather;
    const mean = (w2.high + w2.low) / 2;
    const rained = RAIN.has(w2.type);
    for (const b2 of g.beds) {
      if (!b2.crop || b2.dead) continue;
      const c = CROPS[b2.crop];
      if (c.frostF != null && w2.low <= c.frostF) {
        b2.dead = true;
        log(state3, `Frost in the night. The ${c.name.toLowerCase()} in the garden is dead.`, "warn");
        continue;
      }
      b2.water = rained ? 1 : Math.max(0, b2.water - DRY_PER_DAY * (w2.type === "heat_wave" ? 1.7 : 1));
      if (b2.growth < 1) {
        b2.growth = Math.min(1, b2.growth + dayGrowth(b2.crop, mean, b2.water));
        if (b2.growth >= 1 - 1e-9) {
          b2.growth = 1;
          b2.ripeDay = day;
          log(state3, `The ${c.name.toLowerCase()} in the garden is ready to harvest.`, "good");
        }
      } else if (b2.ripeDay != null && day - b2.ripeDay >= ROT_DAYS) {
        b2.dead = true;
        log(state3, `The ${c.name.toLowerCase()} was left too long and has gone bad.`, "warn");
      }
    }
  }
  function canPlant(state3, cropId) {
    const c = CROPS[cropId];
    if (!c) return "No such crop";
    if (!bedCount(state3)) return "Build the garden beds first";
    if (!has(state3, "seeds")) return "You need a seed packet";
    const g = garden(state3);
    const free = g.beds.filter((b2) => b2.crop && !b2.dead).length < bedCount(state3);
    if (!free) return "All beds are in use";
    if (!c.plant.includes(monthOfDay3(dayIndex(state3.time)))) return `Not the season to sow ${c.name.toLowerCase()}`;
    return null;
  }
  function plant(state3, cropId) {
    const why = canPlant(state3, cropId);
    if (why) {
      log(state3, why + ".");
      return false;
    }
    const g = garden(state3);
    g.beds = g.beds.filter((b2) => b2.crop && !b2.dead);
    g.beds.push({ crop: cropId, day: dayIndex(state3.time), growth: 0, water: 0.6, ripeDay: null, dead: false });
    const bag = (state3.carried.seeds || 0) > 0 ? state3.carried : state3.home.storage;
    addItem(bag, "seeds", -1);
    log(state3, `You sow ${CROPS[cropId].name.toLowerCase()} in a garden bed.`, "good");
    return true;
  }
  function waterGarden(state3) {
    const g = garden(state3);
    const beds = g.beds.filter((b2) => b2.crop && !b2.dead && b2.growth < 1 && b2.water < 1);
    if (!beds.length) {
      log(state3, "The beds do not need water.");
      return 0;
    }
    const h3 = state3.home;
    let n = 0;
    for (const b2 of beds) {
      if (h3.rawGal >= WATER_GAL) h3.rawGal -= WATER_GAL;
      else if (h3.tankGal >= WATER_GAL) h3.tankGal -= WATER_GAL;
      else break;
      b2.water = 1;
      n++;
    }
    log(state3, n ? `You water ${n} garden bed${n > 1 ? "s" : ""} (${n * WATER_GAL} gal).` : "You have no water to spare for the garden.");
    return n;
  }
  function harvest(state3) {
    const g = garden(state3);
    const ripe = g.beds.filter((b2) => b2.crop && !b2.dead && b2.growth >= 1);
    if (!ripe.length) {
      log(state3, "Nothing in the garden is ready.");
      return {};
    }
    const got = {};
    for (const b2 of ripe) {
      const [id, qty] = CROPS[b2.crop].yield;
      addFresh(state3, [state3.home.storage, state3.carried], id, qty, 0);
      addItem(state3.home.storage, id, qty);
      got[id] = (got[id] || 0) + qty;
      const c = CROPS[b2.crop];
      b2.cuts = (b2.cuts || 0) + 1;
      if (c.regrow && b2.cuts < (c.cuts || 1)) {
        b2.growth = c.regrow;
        b2.ripeDay = null;
      } else b2.dead = true;
    }
    g.beds = g.beds.filter((b2) => !b2.dead);
    log(state3, `You harvest the garden: ${Object.entries(got).map(([id, q2]) => `${q2} ${id.replace("_", " ")}`).join(", ")}. It goes into storage.`, "good");
    return got;
  }
  function stageOf2(b2) {
    if (b2.dead) return "dead";
    if (b2.growth >= 1) return "ready";
    if (b2.growth >= 0.6) return "nearly";
    if (b2.growth >= 0.2) return "growing";
    return "seedling";
  }
  function gardenInfo(state3) {
    const g = garden(state3);
    const month = monthOfDay3(dayIndex(state3.time));
    return {
      beds: bedCount(state3),
      planted: g.beds.map((b2) => ({
        crop: b2.crop,
        name: CROPS[b2.crop]?.name,
        growth: Math.round(b2.growth * 100),
        water: Math.round(b2.water * 100),
        ready: b2.growth >= 1 && !b2.dead,
        dead: b2.dead,
        stage: stageOf2(b2)
      })),
      canSow: Object.entries(CROPS).filter(([, c]) => c.plant.includes(month)).map(([id]) => id)
    };
  }
  var gardenSystem = {
    id: "garden",
    label: "Garden",
    order: 1008,
    // after the home, before the dog
    version: 1,
    owns: ["garden"],
    // One step per day, in order: skipping days must run each day (exact).
    catchUp: "exact",
    init: (state3) => initGarden(state3),
    daily: (state3, day) => gardenDaily(state3, day)
  };

  // src/data/animals.js
  var ATTACK = { firstDays: 2, restHours: [18, 48], rerollHours: 12 };

  // src/engine/checks.js
  function standardMods(state3, { outside = false } = {}) {
    const p = state3.player;
    const mods = [];
    if (p.energy < 50 && p.energy >= 25) mods.push(["tired", -2]);
    if (p.water < 25) mods.push(["very thirsty", -2]);
    if (p.warmth < 25) mods.push(["hypothermia", -3]);
    if (p.health < 25) mods.push(["badly hurt", -3]);
    if (p.morale < 25) mods.push(["despair", -2]);
    return mods;
  }
  var RAIN2 = ["rain", "heavy_rain", "windstorm", "ice_storm"];
  function edges(state3, opts = {}) {
    const p = state3.player;
    const adv = [...opts.adv || []];
    const dis = [...opts.dis || []];
    if (opts.outside && !isNight(state3.time)) adv.push("daylight");
    const d2 = state3.dog;
    if (opts.outside && d2 && d2.stage === "joined" && d2.withPlayer && d2.bond >= 50) adv.push(`${d2.name || "dog"} helps`);
    const limb = p.injuries.some((i) => i.type === "sprain" || i.type === "deep_cut");
    if (limb && p.painH <= 0) dis.push("injured");
    if (opts.outside && state3.weather && RAIN2.includes(state3.weather.type)) dis.push("rain");
    if (opts.outside && isNight(state3.time)) dis.push("night");
    if (p.energy < 25) dis.push("very tired");
    const mode = adv.length && !dis.length ? "adv" : dis.length && !adv.length ? "dis" : "normal";
    return { mode, adv, dis };
  }
  function check(state3, label, dc, extraMods = [], opts = {}) {
    const mods = [...standardMods(state3, opts), ...extraMods];
    const e = edges(state3, opts);
    const a = randInt(state3, 1, 20);
    const b2 = e.mode === "normal" ? a : randInt(state3, 1, 20);
    const roll = e.mode === "adv" ? Math.max(a, b2) : e.mode === "dis" ? Math.min(a, b2) : a;
    const total = roll + mods.reduce((s, m) => s + m[1], 0);
    const success = roll === 20 ? true : roll === 1 ? false : total >= dc;
    const modText = mods.map(([n, v2]) => ` ${v2 >= 0 ? "+" : "\u2212"} ${Math.abs(v2)} (${n})`).join("");
    const edgeText = e.mode === "adv" ? ` [adv.: ${e.adv.join(", ")}; ${a} and ${b2}]` : e.mode === "dis" ? ` [disadv.: ${e.dis.join(", ")}; ${a} and ${b2}]` : "";
    const note = roll === 20 ? " natural 20!" : roll === 1 ? " natural 1!" : "";
    log(state3, `\u{1F3B2} ${label}: d20 ${roll}${edgeText}${modText} = ${total} vs DC ${dc} \u2192 ${success ? "SUCCESS" : "FAIL"}${note}`, success ? "roll-ok" : "roll-fail");
    return { roll, total, dc, success, mode: e.mode };
  }
  function odds(state3, dc, extraMods = [], opts = {}) {
    const mods = [...standardMods(state3, opts), ...extraMods];
    const e = edges(state3, opts);
    const sum = mods.reduce((s, m) => s + m[1], 0);
    let ok = 0;
    for (let roll = 1; roll <= 20; roll++) if (roll === 20 || roll !== 1 && roll + sum >= dc) ok += 1;
    const p1 = ok / 20;
    const p = e.mode === "adv" ? 1 - (1 - p1) ** 2 : e.mode === "dis" ? p1 * p1 : p1;
    return { dc, mods, sum, pct: Math.round(p * 100), mode: e.mode, adv: e.adv, dis: e.dis };
  }
  function oddsText(o) {
    const top = [...o.mods].sort((a, b2) => Math.abs(b2[1]) - Math.abs(a[1]));
    const shown = top.slice(0, 3).map(([n, v2]) => ` ${v2 >= 0 ? "+" : "\u2212"}${Math.abs(v2)} ${n}`).join("");
    const more = top.length > 3 ? ` (+${top.length - 3} more)` : "";
    const edge = o.mode === "adv" ? ` adv. (${o.adv.join(", ")})` : o.mode === "dis" ? ` disadv. (${o.dis.join(", ")})` : "";
    return `d20${edge}${shown}${more} vs DC ${o.dc} \xB7 ${o.pct}%`;
  }

  // src/data/wild.js
  var SPOTS = {
    tualatin_rood: { name: "Tualatin River at Rood Bridge Park", lat: 45.4905, lon: -122.9505, kind: "fish", fish: ["largemouth bass", "catfish", "cutthroat trout"], quality: 1 },
    tualatin_cook: { name: "Tualatin River at Cook Park", lat: 45.3975, lon: -122.77, kind: "fish", fish: ["largemouth bass", "crappie", "catfish"], quality: 1 },
    fanno_creek: { name: "Fanno Creek", lat: 45.43, lon: -122.774, kind: "fish", fish: ["cutthroat trout"], quality: 0.6 },
    commonwealth_lake: { name: "Commonwealth Lake", lat: 45.5076, lon: -122.799, kind: "fish", fish: ["rainbow trout", "bluegill", "largemouth bass"], quality: 0.8 },
    willamette_park: { name: "Willamette River at Willamette Park", lat: 45.477, lon: -122.67, kind: "fish", fish: ["smallmouth bass", "walleye"], runs: [{ months: [2, 3, 4, 8, 9], fish: "salmon", n: 4 }, { months: [11, 0, 1, 2], fish: "winter steelhead", n: 3 }], quality: 1.1 },
    nature_park: { name: "Tualatin Hills Nature Park", lat: 45.502, lon: -122.837, kind: "hunt", game: ["rabbit", "deer", "duck"] },
    cooper_mountain: { name: "Cooper Mountain Nature Park", lat: 45.451, lon: -122.874, kind: "hunt", game: ["rabbit", "deer"] },
    jackson_bottom: { name: "Jackson Bottom Wetlands", lat: 45.501, lon: -122.989, kind: "hunt", game: ["duck", "goose", "deer", "rabbit"] },
    fernhill: { name: "Fernhill Wetlands", lat: 45.5075, lon: -123.09, kind: "hunt", game: ["duck", "goose"] },
    tualatin_refuge: { name: "Tualatin River Wildlife Refuge", lat: 45.388, lon: -122.829, kind: "hunt", game: ["duck", "goose", "deer", "rabbit"] },
    forest_park: { name: "Forest Park", lat: 45.56, lon: -122.76, kind: "hunt", game: ["deer", "rabbit"] }
  };
  var GAME = {
    rabbit: { name: "rabbit", dc: 13, meat: 2, clean: 20, w: 4, snare: true },
    duck: { name: "duck", dc: 14, meat: 1.5, clean: 20, w: 3, months: [9, 10, 11, 0, 1, 2] },
    goose: { name: "Canada goose", dc: 14, meat: 4, clean: 30, w: 2, months: [9, 10, 11, 0, 1, 2] },
    deer: { name: "black-tailed deer", dc: 16, meat: 40, clean: 120, w: 1.5, dawnDusk: true }
  };
  var GEAR = {
    fish: [["fishing_rod"], ["fishing_line"]],
    bow: ["bow", "arrows"],
    rifle: ["rifle", "rifle_rounds"],
    snare: ["snare_wire"],
    clean: ["knife", "multitool"]
  };

  // src/data/gridsize.js
  var SIZE = {
    // small, stack many
    energy_bar: [1, 1, 6],
    jerky: [1, 1, 5],
    instant_noodles: [1, 1, 4],
    garlic: [1, 1, 6],
    ors: [1, 1, 6],
    antibiotics: [1, 1, 3],
    pain_pills: [1, 1, 2],
    ibuprofen: [1, 1, 2],
    batteries: [1, 1, 4],
    n95: [1, 1, 10],
    seeds: [1, 1, 10],
    lighter: [1, 1, 4],
    matches: [1, 1, 4],
    water_tablets: [1, 1, 10],
    hand_warmers: [1, 1, 6],
    wool_socks: [1, 1, 3],
    soap: [1, 1, 3],
    toothpaste: [1, 1, 2],
    vitamins: [1, 1, 2],
    rifle_rounds: [1, 1, 3],
    snare_wire: [1, 1, 3],
    fishing_line: [1, 1, 3],
    salad_greens: [1, 1, 2],
    // small, one or two per tile
    canned_food: [1, 1, 2],
    canned_fruit: [1, 1, 2],
    peanut_butter: [1, 1, 1],
    snacks: [1, 1, 3],
    toilet_paper: [1, 1, 1],
    bandages: [1, 1, 2],
    flashlight: [1, 1, 1],
    knife: [1, 1, 1],
    multitool: [1, 1, 1],
    can_opener: [1, 1, 1],
    phone: [1, 1, 1],
    water_filter: [1, 1, 1],
    gloves: [1, 1, 1],
    winter_hat: [1, 1, 1],
    paper_map: [1, 1, 2],
    duct_tape: [1, 1, 1],
    hardware_parts: [1, 1, 1],
    kale: [1, 1, 2],
    // tall or long
    soda: [1, 2, 1],
    sports_drink: [1, 2, 1],
    propane_1lb: [1, 2, 1],
    flea_spray: [1, 2, 1],
    chips: [1, 2, 1],
    candles: [1, 2, 1],
    trash_bags: [1, 2, 1],
    toothbrush: [1, 2, 1],
    book_first_aid: [1, 2, 1],
    book_repair: [1, 2, 1],
    book_cooking: [1, 2, 1],
    book_survival: [1, 2, 1],
    pry_bar: [1, 4, 1],
    fishing_rod: [1, 5, 1],
    bow: [1, 5, 1],
    arrows: [1, 4, 1],
    rifle: [1, 5, 1],
    radio: [2, 1, 1],
    thermal_underwear: [2, 1, 1],
    windbreaker: [2, 1, 1],
    fresh_fish: [2, 1, 1],
    raw_meat: [2, 1, 1],
    potatoes: [2, 1, 2],
    green_beans: [2, 1, 2],
    fava_beans: [2, 1, 2],
    saline: [2, 1, 1],
    extension_cord: [2, 1, 1],
    wiring: [2, 1, 1],
    pipe_fittings: [2, 1, 1],
    // medium
    water_bottle: [2, 2, 1],
    first_aid: [2, 2, 1],
    dry_food: [2, 2, 1],
    oatmeal: [1, 2, 1],
    cooking_pot: [2, 2, 1],
    rope: [2, 2, 1],
    boots: [2, 2, 1],
    rain_jacket: [2, 2, 1],
    fleece_jacket: [2, 2, 1],
    wool_sweater: [2, 2, 1],
    cotton_hoodie: [2, 2, 1],
    blanket: [2, 2, 1],
    tarp: [2, 2, 1],
    bleach: [2, 2, 1],
    formula: [2, 2, 1],
    waxed_cheese: [1, 1, 1],
    squash: [2, 2, 1],
    comfort: [2, 2, 1],
    broken_radio: [2, 1, 1],
    desk_lamp: [2, 2, 1],
    plastic_sheet: [2, 2, 1],
    insulation: [2, 2, 1],
    // big
    winter_coat: [2, 3, 1],
    sleeping_bag: [2, 3, 1],
    toolkit: [3, 2, 1],
    backpack: [3, 3, 1],
    gas_can: [3, 3, 1],
    firewood: [3, 2, 1],
    dog_food: [3, 3, 1],
    old_toaster: [2, 2, 1],
    scrap_wood: [1, 4, 1],
    garden_hose: [3, 3, 1],
    metal_bin: [3, 3, 1],
    car_battery: [3, 2, 1],
    wooden_chair: [3, 4, 1],
    rain_barrel: [4, 4, 1],
    generator: [4, 4, 1],
    broken_bike: [5, 4, 1],
    stove_kit: [4, 4, 1],
    battery_module: [4, 3, 1]
  };
  function sizeOf(id) {
    const s = SIZE[id];
    if (s) return { w: s[0], h: s[1], stack: s[2] || 1 };
    const wt = ITEMS[id]?.weight ?? 1;
    if (wt <= 0.35) return { w: 1, h: 1, stack: 3 };
    if (wt <= 1.2) return { w: 1, h: 2, stack: 1 };
    if (wt <= 4) return { w: 2, h: 2, stack: 1 };
    if (wt <= 10) return { w: 2, h: 3, stack: 1 };
    return { w: 3, h: 4, stack: 1 };
  }
  var GRID_COLS = 6;
  function packRows(hasBackpack) {
    return hasBackpack ? 10 : 4;
  }

  // src/engine/packgrid.js
  function tilesFor(bag, order = Object.keys(bag)) {
    const out = [];
    for (const id of order) {
      let q2 = bag[id] || 0;
      if (q2 <= 1e-9) continue;
      const s = sizeOf(id);
      let n = 0;
      while (q2 > 1e-9) {
        const take = Math.min(s.stack, q2);
        out.push({ key: `${id}#${n}`, id, q: Math.round(take * 1e3) / 1e3, w: s.w, h: s.h });
        q2 -= take;
        n++;
        if (n > 60) break;
      }
    }
    return out;
  }
  function layoutGrid(tiles, cols, rows, saved = {}) {
    const occ = [];
    const free = (x2, y2, w2, h3) => {
      if (x2 < 0 || y2 < 0 || x2 + w2 > cols) return false;
      for (let j2 = y2; j2 < y2 + h3; j2++) for (let i = x2; i < x2 + w2; i++) if (occ[j2]?.[i]) return false;
      return true;
    };
    const mark = (x2, y2, w2, h3, key) => {
      for (let j2 = y2; j2 < y2 + h3; j2++) {
        occ[j2] || (occ[j2] = []);
        for (let i = x2; i < x2 + w2; i++) occ[j2][i] = key;
      }
    };
    const placed = [];
    const rest2 = [];
    for (const t of tiles) {
      const s = saved[t.key];
      if (s) {
        const rot = !!s[2];
        const w2 = rot ? t.h : t.w;
        const h3 = rot ? t.w : t.h;
        if (w2 <= cols && s[1] + h3 <= rows && free(s[0], s[1], w2, h3)) {
          mark(s[0], s[1], w2, h3, t.key);
          placed.push({ ...t, x: s[0], y: s[1], w: w2, h: h3, rot });
          continue;
        }
      }
      rest2.push(t);
    }
    const order = rest2.map((t, i) => [t, i]).sort((a, b2) => b2[0].w * b2[0].h - a[0].w * a[0].h || a[1] - b2[1]).map((e) => e[0]);
    for (const t of order) {
      let spot = null;
      for (let y2 = 0; !spot && y2 < rows + 400; y2++) {
        for (let x2 = 0; x2 < cols && !spot; x2++) {
          if (t.w <= cols && free(x2, y2, t.w, t.h) && (y2 + t.h <= rows || y2 >= rows)) spot = { x: x2, y: y2, w: t.w, h: t.h, rot: false };
          else if (t.h <= cols && t.w !== t.h && free(x2, y2, t.h, t.w) && (y2 + t.w <= rows || y2 >= rows)) spot = { x: x2, y: y2, w: t.h, h: t.w, rot: true };
        }
        if (!spot && t.w > cols && t.h > cols && y2 >= rows) spot = { x: 0, y: y2, w: Math.min(cols, t.w), h: t.h, rot: false };
      }
      if (!spot) continue;
      mark(spot.x, spot.y, spot.w, spot.h, t.key);
      placed.push({ ...t, ...spot });
    }
    const used = placed.reduce((m, p) => Math.max(m, p.y + p.h), 0);
    const overflow = placed.filter((p) => p.y + p.h > rows).length;
    return { tiles: placed, cols, rows, height: Math.max(rows, used), overflow };
  }
  function fitsAt(layout, key, x2, y2, w2, h3) {
    if (x2 < 0 || y2 < 0 || x2 + w2 > layout.cols || y2 + h3 > layout.rows) return false;
    return !layout.tiles.some((t) => t.key !== key && x2 < t.x + t.w && t.x < x2 + w2 && y2 < t.y + t.h && t.y < y2 + h3);
  }
  var legacyPack = (state3) => state3.player?.worn?.back === void 0 && (state3.carried.backpack || 0) > 0;
  function wearsPack(state3) {
    return state3.player?.worn?.back === "backpack" || legacyPack(state3);
  }
  function gridBag(state3, bag = state3.carried) {
    if (!legacyPack(state3)) return bag;
    const b2 = { ...bag };
    b2.backpack = (b2.backpack || 0) - 1;
    if (b2.backpack <= 0) delete b2.backpack;
    return b2;
  }
  function packSize(state3, pack = wearsPack(state3)) {
    return { cols: GRID_COLS, rows: packRows(pack) };
  }
  function bagFits(state3, bag, pack) {
    const { cols, rows } = packSize(state3, pack);
    return layoutGrid(tilesFor(gridBag(state3, bag)), cols, rows).overflow === 0;
  }
  function roomFor(state3, id, want) {
    if (!(want > 0)) return 0;
    const bag = { ...state3.carried };
    const test = (n) => {
      bag[id] = (state3.carried[id] || 0) + n;
      return bagFits(state3, bag);
    };
    if (test(want)) return want;
    let lo = 0;
    let hi = Math.floor(want);
    if (hi >= 1 && !test(1)) return 0;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (test(mid)) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }
  function packLayout(state3) {
    const { cols, rows } = packSize(state3);
    return layoutGrid(tilesFor(gridBag(state3)), cols, rows);
  }
  function packUse(state3) {
    const L2 = packLayout(state3);
    const used = L2.tiles.reduce((a, t) => a + t.w * t.h, 0);
    return { used, total: L2.cols * L2.rows, over: L2.overflow > 0 };
  }
  function canTakeOffPack(state3) {
    const bag = { ...gridBag(state3), backpack: (gridBag(state3).backpack || 0) + 1 };
    return layoutGrid(tilesFor(bag), GRID_COLS, packRows(false)).overflow === 0;
  }
  function pocketsFit(state3) {
    return layoutGrid(tilesFor(gridBag(state3)), GRID_COLS, packRows(false)).overflow === 0;
  }

  // src/engine/clothes.js
  var SLOTS = ["base", "mid", "shell", "hat", "gloves", "boots", "socks", "back"];
  var SLOT_NAMES = { base: "Base layer", mid: "Warm layer", shell: "Shell", hat: "Hat", gloves: "Gloves", boots: "Boots", socks: "Socks", back: "Backpack" };
  var NORMAL_CLOTHES = { warmth: 10, wind: 0.1, wetWarm: false };
  var OLD = { coat: ["mid", "winter_coat"], rain: ["shell", "rain_jacket"], hat: ["hat", "winter_hat"], gloves: ["gloves", "gloves"], boots: ["boots", "boots"], socks: ["socks", "wool_socks"] };
  var WET_LIMIT = 50;
  function normalizeWorn(p) {
    const w2 = p.worn || {};
    if (!w2._v) {
      const next2 = { _v: 2 };
      for (const s of SLOTS) next2[s] = false;
      for (const [old, [slot, id]] of Object.entries(OLD)) if (w2[old] === true) next2[slot] = id;
      for (const s of SLOTS) if (typeof w2[s] === "string" && ITEMS[w2[s]]) next2[s] = w2[s];
      p.worn = next2;
    }
    if (typeof p.wetness !== "number") p.wetness = p.wet ? 80 : 0;
    return p.worn;
  }
  function wornItems(p) {
    const w2 = normalizeWorn(p);
    return SLOTS.filter((s) => w2[s]).map((s) => ({ slot: s, id: w2[s], it: ITEMS[w2[s]] }));
  }
  function clothingWarmth(p) {
    const wet = Math.min(1, (p.wetness ?? (p.wet ? 80 : 0)) / 100);
    const part = (warmth, wetWarm) => warmth * (wetWarm ? 1 - 0.15 * wet : 1 - 0.5 * wet);
    let r = part(NORMAL_CLOTHES.warmth, false);
    for (const { it } of wornItems(p)) r += part(it.warmth || 0, !!it.wetWarm);
    return r;
  }
  function windBlock(p) {
    return Math.max(NORMAL_CLOTHES.wind, ...wornItems(p).map(({ it }) => it.wind || 0));
  }
  function wetGainPerHour(p, weatherType, wetAfter) {
    if (!wetAfter) return 0;
    const base2 = WET_LIMIT / wetAfter * 60;
    const shell = wornItems(p).find(({ slot }) => slot === "shell");
    if (shell && shell.it.waterproof) return base2 * (weatherType === "heavy_rain" ? 0.4 : 0.1);
    return base2;
  }
  function dryPerHour(temp, byFire) {
    if (byFire) return 40;
    if (temp >= 55) return 15;
    if (temp >= 40) return 6;
    return 2;
  }
  function putOn(p, id) {
    const it = ITEMS[id];
    if (!it || it.kind !== "wear" || !SLOTS.includes(it.slot)) return null;
    const w2 = normalizeWorn(p);
    const old = w2[it.slot] || null;
    w2[it.slot] = id;
    return old;
  }
  function takeOff(p, slot) {
    const w2 = normalizeWorn(p);
    const old = w2[slot] || null;
    w2[slot] = false;
    return old;
  }
  function wornText(p) {
    const list = wornItems(p).map(({ it }) => it.short || it.name.toLowerCase());
    return list.length ? list.join(", ") : "normal clothes";
  }

  // src/data/roomloot.js
  var ANY_CHANCE = 0.08;
  var ROOM_LOOT = [
    {
      type: "kitchen",
      match: /kitchen|dining|pantry/i,
      items: [
        "canned_food",
        "dry_food",
        "snacks",
        "peanut_butter",
        "water_bottle",
        "canned_fruit",
        "instant_noodles",
        "oatmeal",
        "chips",
        "soda",
        "can_opener",
        "cooking_pot",
        "knife",
        "matches",
        "lighter",
        "candles",
        "book_cooking",
        "old_toaster",
        "dog_food"
      ]
    },
    {
      type: "bathroom",
      match: /bath/i,
      items: ["pain_pills", "first_aid", "antibiotics", "bandages", "ibuprofen", "toilet_paper", "soap", "toothpaste"]
    },
    {
      type: "closet",
      match: /closet/i,
      items: [
        "winter_hat",
        "gloves",
        "rain_jacket",
        "blanket",
        "wool_socks",
        "backpack",
        "fleece_jacket",
        "windbreaker",
        "wool_sweater",
        "toilet_paper"
      ]
    },
    {
      type: "bedroom",
      match: /bedroom/i,
      items: [
        "winter_hat",
        "gloves",
        "wool_socks",
        "blanket",
        "thermal_underwear",
        "wool_sweater",
        "cotton_hoodie",
        "fleece_jacket",
        "windbreaker",
        "rain_jacket",
        "phone",
        "comfort",
        "book_survival",
        "backpack",
        "batteries",
        "pain_pills",
        "snacks"
      ]
    },
    {
      type: "garage",
      match: /garage|utility|storage|laundry|mud|hobby|craft|shed/i,
      items: [
        "toolkit",
        "scrap_wood",
        "hardware_parts",
        "wiring",
        "pipe_fittings",
        "duct_tape",
        "extension_cord",
        "garden_hose",
        "broken_bike",
        "gas_can",
        "generator",
        "battery_module",
        "metal_bin",
        "rain_barrel",
        "firewood",
        "fishing_rod",
        "fishing_line",
        "rifle",
        "rifle_rounds",
        "bow",
        "arrows",
        "batteries",
        "soap",
        "dog_food"
      ]
    },
    {
      type: "office",
      match: /office|study|library/i,
      items: [
        "book_first_aid",
        "book_repair",
        "book_cooking",
        "book_survival",
        "desk_lamp",
        "batteries",
        "phone",
        "radio",
        "broken_radio",
        "extension_cord",
        "comfort"
      ]
    },
    {
      type: "living",
      match: /living|family|den|sitting|bonus|game/i,
      items: [
        "comfort",
        "candles",
        "matches",
        "book_survival",
        "book_repair",
        "radio",
        "broken_radio",
        "desk_lamp",
        "batteries",
        "blanket",
        "phone",
        "wooden_chair",
        "snacks",
        "chips",
        "soda",
        "firewood",
        "lighter"
      ]
    }
  ];
  function roomLootOf(name) {
    if (!name) return null;
    return ROOM_LOOT.find((r) => r.match.test(name)) || null;
  }

  // src/engine/loot.js
  function placeState(state3, place) {
    let ps = state3.places[place.id];
    if (!ps) {
      const r = mulberry32(hashString(`${state3.seed}:${place.id}:init`));
      const cat = CATEGORIES[place.cat];
      const big = BIG_BRANDS.some((b2) => (place.name || "").includes(b2));
      const empty = r() < 0.2;
      ps = state3.places[place.id] = {
        zonesDone: 0,
        zones: cat.zones + (big ? 2 : 0),
        stock: Math.min(0.95, cat.stock * (big ? 1.25 : 1) * (empty ? 0.15 : 1)),
        emptyHint: empty,
        unlocked: !cat.locked,
        counterOpen: !cat.lockedZone,
        leftovers: {},
        visited: false
      };
    }
    return ps;
  }
  var SOAKS = /* @__PURE__ */ new Set(["book_first_aid", "book_repair", "book_cooking", "book_survival", "matches", "toilet_paper", "comfort", "paper_map"]);
  function rollZone(state3, key, catId, stock, zone, extraRolls = 0, room = void 0) {
    const r = mulberry32(hashString(`${state3.seed}:${key}:zone${zone}`));
    const cat = CATEGORIES[catId];
    const n = 2 + Math.floor(r() * 4) + extraRolls;
    const fridgesGone = cat.loot.some((e) => e.fridge) && decayActive(state3, "store_fridges", key);
    const leaking = decayActive(state3, "roof_leaks", key);
    const found = {};
    const type = roomLootOf(room);
    const roomLoot = type ? cat.loot.filter((e) => type.items.includes(e.id)) : null;
    for (let i = 0; i < n; i++) {
      if (r() >= stock) continue;
      const e = weightedPick(r, roomLoot && roomLoot.length && r() >= ANY_CHANCE ? roomLoot : cat.loot);
      if (e.fridge && fridgesGone) continue;
      if (leaking && SOAKS.has(e.id)) continue;
      found[e.id] = (found[e.id] || 0) + 1;
    }
    return found;
  }

  // src/engine/travel.js
  var ROUTE_FACTOR = 1.25;
  function straightMiles(a, b2) {
    const R3 = 3958.8;
    const toR = Math.PI / 180;
    const dLat = (b2.lat - a.lat) * toR;
    const dLon = (b2.lon - a.lon) * toR;
    const h3 = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b2.lat * toR) * Math.sin(dLon / 2) ** 2;
    return 2 * R3 * Math.asin(Math.sqrt(h3));
  }
  var routeMiles = (a, b2) => straightMiles(a, b2) * ROUTE_FACTOR;
  function walkSpeed(state3, t = state3.time) {
    const p = state3.player;
    let mph = 3;
    const why = [];
    const apply = (f, w2) => {
      mph *= f;
      why.push(w2);
    };
    if (p.weak) apply(0.7, "weak");
    if (isNight(t) && !hasLight(state3)) apply(0.6, "dark, no light");
    const wx = WEATHER_TYPES[state3.weather.type];
    if (wx?.speed) apply(wx.speed, wx.label.toLowerCase());
    if (packUse(state3).over) apply(0.7, "pack over full");
    const legF = injuryFactor(state3, "leg");
    if (legF < 1) apply(legF, "sprained ankle");
    if (p.warmth < 25) apply(0.8, "hypothermia");
    if (p.energy < 25) apply(0.7, "exhausted");
    if (p.health < 25) apply(0.7, "badly hurt");
    if (walkSpeedFactor(state3) < 1) apply(walkSpeedFactor(state3), "bad knees");
    const og = overgrowthWalk(t);
    if (og < 0.99) apply(og, "overgrown streets");
    for (const h3 of activeHazards(state3, t)) {
      if (!h3.walk) continue;
      if (h3.id === "feral_dogs" && dogWarns(state3)) apply(0.96, "loose dogs, your dog warns you early");
      else apply(h3.walk, h3.label);
    }
    return { mph, why };
  }
  var TREE_DETOUR = 1.3;
  var TREE_DETOUR_PHONE = 1.1;
  function roadBlocked(state3, dest) {
    return !!(dest && dest.id && decayActive(state3, "trees_on_roads", `road:${dest.id}`));
  }
  function tripMiles(state3, dest) {
    const m = routeMiles(state3.pos, dest);
    return roadBlocked(state3, dest) ? m * (phoneSignal(state3) ? TREE_DETOUR_PHONE : TREE_DETOUR) : m;
  }
  function phoneSignal(state3, pos = state3.pos) {
    if (!has(state3, "phone")) return false;
    const cell = `tower:${Math.round(pos.lat * 20)}:${Math.round(pos.lon * 20)}`;
    return !decayActive(state3, "cell_towers", cell);
  }
  function estimateTrip(state3, dest) {
    const miles = tripMiles(state3, dest);
    const { mph, why } = walkSpeed(state3);
    const minutes = miles / mph * 60;
    const energy = minutes / 60 * 8 * (state3.player.warmth < 50 ? 1.5 : 1) * energyUseFactor(state3, "walk");
    return { miles, minutes, energy, mph, why };
  }
  function lerp(a, b2, f) {
    return { lat: a.lat + (b2.lat - a.lat) * f, lon: a.lon + (b2.lon - a.lon) * f };
  }
  function travel(state3, dest, destLabel) {
    const start2 = { ...state3.pos };
    const total = tripMiles(state3, dest);
    log(state3, `You walk toward ${destLabel} (${total.toFixed(1)} mi).`, "travel");
    if (roadBlocked(state3, dest)) {
      const key = `road:${dest.id}`;
      const seen = hasChange(state3, key, "tree", "set");
      if (!seen) recordChange(state3, key, { o: "tree", k: "set", v: { blocked: true } });
      log(state3, phoneSignal(state3) ? "Your phone map shows the road ahead blocked by a fallen tree. You take the way around." : `${seen ? "The fallen tree still blocks the road." : "A big fallen tree lies across the road, with power lines tangled in it."} You go around by the side streets.`, "travel");
    }
    let done = 0;
    while (done < total - 1e-6 && !state3.dead) {
      const seg = Math.min(1, total - done);
      const { mph } = walkSpeed(state3);
      advanceTime(state3, seg / mph * 60, "walk");
      done += seg;
      state3.stats.miles += seg;
      state3.pos = lerp(start2, dest, done / total);
      if (seg >= 0.5 && !state3.dead) roadEvent(state3);
      if (!state3.dead && state3.player.energy <= 0) {
        log(state3, "You are too tired to walk on. You sit down by a wall and sleep.", "warn");
        advanceTime(state3, 180, "sleep");
      }
    }
    if (state3.dead) return false;
    state3.pos = { ...dest };
    const fromHome = straightMiles(HOME, dest);
    if (fromHome > MAP_RADIUS_MILES) log(state3, "You are past the edge of the known area. There is nothing to search here.", "warn");
    return true;
  }
  function dogWithPlayer(state3) {
    return state3.dog.stage === "joined" && state3.dog.withPlayer;
  }
  function loseRandomItem(state3, filter = () => true) {
    const ids = Object.keys(state3.carried).filter((id2) => id2 !== "backpack" && filter(id2));
    if (!ids.length) return;
    const id = ids[randInt(state3, 0, ids.length - 1)];
    addItem(state3.carried, id, -1);
    log(state3, `You lose: ${itemName(id)}.`, "warn");
  }
  function roadEvent(state3) {
    let roll = randInt(state3, 1, 100);
    if (isNight(state3.time)) roll += 10;
    if (isBadWeather(state3)) roll += 10;
    roll = Math.min(roll, 100);
    if (roll <= 80) return;
    const dog = dogWithPlayer(state3);
    const warn = dog && state3.dog.bond >= 40;
    const animalMods = [];
    if (warn) animalMods.push(["dog warned you", 4]);
    const out = { outside: true };
    if (roll <= 85) {
      log(state3, "Broken glass and debris cover the road.");
      if (!check(state3, "Step past the debris", 8, [], out).success) addInjury(state3, "small_cut");
    } else if (roll <= 88) {
      log(state3, "Water floods the street ahead.");
      const r = check(state3, "Cross the flooded street", 12, [], out);
      if (!r.success) {
        state3.player.wet = true;
        log(state3, "You slip and fall in the cold water. You are wet.", "warn");
        loseRandomItem(state3);
      }
    } else if (roll <= 91) {
      log(state3, "A fallen tree and a downed line block the road.");
      if (!check(state3, "Climb over the tree", 10, [], out).success) addInjury(state3, "sprain", { part: "ankle" });
    } else if (roll <= 95) {
      log(state3, "A pack of loose dogs runs at you, barking.", "danger");
      const mods = [...animalMods];
      if (hasLight(state3) && isNight(state3.time)) mods.push(["light", 3]);
      if (dog) mods.push([`${state3.dog.name} stands with you`, 3]);
      if (!check(state3, "Scare off the dog pack", 13, mods, out).success) {
        addInjury(state3, "bite");
        if (dog) {
          state3.dog.health -= 15;
          log(state3, `${state3.dog.name} fights them off but is bitten (dog Health \u221215).`, "warn");
        }
      } else log(state3, "The pack runs away.");
    } else if (roll <= 99) {
      log(state3, "Coyotes follow you along the road.", "danger");
      if (!check(state3, "Make the coyotes go away", 11, animalMods, out).success) {
        if (chance(state3, 0.5)) addInjury(state3, "bite");
        else {
          log(state3, "A coyote runs off with some of your food.", "warn");
          loseRandomItem(state3, (id) => ["canned_food", "snacks", "peanut_butter", "dry_food", "dog_food"].includes(id));
        }
      } else log(state3, "The coyotes go away.");
    } else {
      const found = rollZone(state3, `road${state3.time}`, "house", 0.9, 0, 1);
      const names = [];
      for (const [id, q2] of Object.entries(found)) {
        addItem(state3.carried, id, q2);
        names.push(`${itemName(id)}${q2 > 1 ? " \xD7" + q2 : ""}`);
      }
      log(state3, `You find an abandoned backpack by the road. Inside: ${names.join(", ") || "nothing useful"}.`, "good");
      if (!wearsPack(state3)) {
        putOn(state3.player, "backpack");
        log(state3, "You put the backpack on. Your pack grid is much bigger now.", "good");
      }
    }
  }
  function describeTrip(state3, est) {
    return `${est.miles.toFixed(1)} mi \xB7 about ${formatDuration(est.minutes)} \xB7 Energy \u2212${Math.round(est.energy)}`;
  }

  // src/engine/wild.js
  var FISH_MINUTES = 120;
  var HUNT_MINUTES = 180;
  var SNARE_SET_MINUTES = 30;
  var SNARE_CHECK_MINUTES = 20;
  var SCARED_HOURS = 24;
  var FISH_DC = 12;
  var PRESSURE_PER_TRIP = 1;
  var PRESSURE_RECOVER_PER_DAY = 0.25;
  var PRESSURE_CATCH = 0.15;
  var WINTER_CATCH = 0.5;
  var FISH_CLEAN = 5;
  function wildOf(state3) {
    if (!state3.wild || typeof state3.wild !== "object") state3.wild = {};
    const w2 = state3.wild;
    w2.scared || (w2.scared = {});
    w2.snares || (w2.snares = {});
    w2.pressure || (w2.pressure = {});
    return w2;
  }
  var bags = (state3) => [state3.carried, state3.home.storage];
  var hasAll = (state3, ids) => ids.every((id) => has(state3, id));
  var hasKnife = (state3) => GEAR.clean.some((id) => has(state3, id));
  function useOne(state3, id) {
    const bag = (state3.carried[id] || 0) > 0 ? state3.carried : state3.home.storage;
    addItem(bag, id, -1);
  }
  function dawnOrDusk(t) {
    const m = (t % 1440 + 1440) % 1440;
    const s = sunFor(t);
    return Math.abs(m - s.rise) <= 90 || Math.abs(m - s.set) <= 90;
  }
  function spotHere(state3) {
    const loc = state3.location;
    return loc && loc.kind === "wild" ? { id: loc.id, ...SPOTS[loc.id] } : null;
  }
  function waterText(state3) {
    const w2 = state3.weather || {};
    const month = new Date(Date.UTC(2026, 10, 24) + Math.floor(state3.time / 1440) * 864e5).getUTCMonth();
    if (w2.type === "rain" || w2.type === "heavy_rain" || w2.type === "windstorm") return "The water is high and brown with rain.";
    if (w2.type === "snow" || w2.low <= 28) return "Thin ice at the edges; the water is slow and dark.";
    if (month >= 6 && month <= 8) return "The water is low and clear. Fish hold in the shade.";
    if (month >= 3 && month <= 5) return "The water runs fast and green with spring melt.";
    return "The water runs cold and grey-green.";
  }
  function goToSpot(state3, id) {
    const s = SPOTS[id];
    if (!s) {
      log(state3, "No such place.");
      return false;
    }
    if (!travel(state3, s, s.name)) return false;
    state3.location = { kind: "wild", id };
    log(state3, `You reach ${s.name}. ${s.kind === "fish" ? waterText(state3) : "Brush, tall grass and the edge of the trees."}`, "travel");
    return true;
  }
  function spotPressure(state3, id, t = state3.time) {
    const e = state3.wild?.pressure?.[id];
    if (!e) return 0;
    return Math.max(0, e.p - (t - e.t) / 1440 * PRESSURE_RECOVER_PER_DAY);
  }
  function catchFactor(state3, id) {
    const month = calendar(state3.time).month;
    const season = [11, 0, 1].includes(month) ? WINTER_CATCH : 1;
    return Math.max(0.2, 1 - PRESSURE_CATCH * spotPressure(state3, id)) * season;
  }
  function canFish(state3) {
    const s = spotHere(state3);
    if (!s || s.kind !== "fish") return "Go to a river, creek or lake first";
    if (!GEAR.fish.some((ids) => hasAll(state3, ids))) return "You need a fishing rod, or line and hooks";
    return null;
  }
  function fishSetup(state3) {
    const s = spotHere(state3) || {};
    const month = calendar(state3.time).month;
    const mods = [];
    const adv = [];
    const dis = [];
    const lvl = skillLevel(state3, "fishing");
    if (lvl) mods.push(["fishing skill", lvl]);
    if (dawnOrDusk(state3.time)) mods.push(["dawn or dusk", 2]);
    const run2 = (s.runs || []).find((x2) => x2.months.includes(month)) || null;
    if (run2) mods.push([`${run2.fish} run`, 3]);
    if ([11, 0, 1].includes(month)) mods.push(["cold water", -2]);
    if ((s.quality ?? 1) < 0.7) mods.push(["small creek", -2]);
    if (!has(state3, "fishing_rod")) mods.push(["hand line", -1]);
    const pr = Math.round(spotPressure(state3, s.id));
    if (pr >= 2) mods.push(["fished out", -Math.min(4, pr - 1)]);
    if ((state3.weather?.low ?? 40) <= 30) mods.push(["frozen ground, no worms", -2]);
    return { mods, adv, dis, run: run2, spot: s };
  }
  function fishOdds(state3) {
    const f = fishSetup(state3);
    return odds(state3, FISH_DC, f.mods, { outside: true, adv: f.adv, dis: f.dis });
  }
  function fish(state3) {
    const why = canFish(state3);
    if (why) {
      log(state3, why + ".");
      return { ok: false, fish: 0 };
    }
    const f = fishSetup(state3);
    log(state3, `You fish from the bank at ${f.spot.name} for two hours.`);
    if (advanceTime(state3, FISH_MINUTES, "rest", { stopAtDanger: true }) || state3.dead) return { ok: false, fish: 0, stopped: !state3.dead };
    const r = check(state3, "Fishing", FISH_DC, f.mods, { outside: true, adv: f.adv, dis: f.dis });
    let n = 0;
    let what = "";
    if (r.success) {
      const k = catchFactor(state3, f.spot.id);
      if (f.run && chance(state3, 0.5)) {
        n = f.run.n;
        what = f.run.fish;
      } else {
        const base2 = Math.min(3, 1 + Math.max(0, Math.floor((r.total - FISH_DC) / 6)));
        n = Math.max(1, Math.floor(base2 * k + randInt(state3, 0, 99) / 100));
        what = f.spot.fish[randInt(state3, 0, f.spot.fish.length - 1)];
      }
      const clean = (hasKnife(state3) ? FISH_CLEAN : 15) * n;
      advanceTime(state3, clean, "rest");
      addFresh(state3, bags(state3), "fresh_fish", n, 0);
      addItem(state3.carried, "fresh_fish", n);
      log(state3, what === f.run?.fish ? `A ${what}! It fights for a long time. You land it and clean it on the bank (${clean} min).` : `You catch ${n} ${what}. You clean ${n > 1 ? "them" : "it"} on the bank (${clean} min${hasKnife(state3) ? "" : ", slow with no knife"}).`, "good");
    } else log(state3, "Nothing bites. You wind in the line.");
    const w2 = wildOf(state3);
    w2.pressure[f.spot.id] = { p: spotPressure(state3, f.spot.id) + PRESSURE_PER_TRIP, t: state3.time };
    practice(state3, "fishing", r.success ? 4 : 2);
    return { ok: r.success, fish: n, what };
  }
  var count = (state3, id) => (state3.carried[id] || 0) + (state3.home.storage[id] || 0);
  function arrowsLeft(state3) {
    return (state3.wild?.arrows || 0) + 6 * count(state3, "arrows");
  }
  function roundsLeft(state3) {
    return (state3.wild?.rounds || 0) + 20 * count(state3, "rifle_rounds");
  }
  var canBow = (state3) => has(state3, "bow") && arrowsLeft(state3) > 0;
  var canRifle = (state3) => has(state3, "rifle") && roundsLeft(state3) > 0;
  function huntMethods(state3) {
    const m = [];
    if (canBow(state3)) m.push("bow");
    if (canRifle(state3)) m.push("rifle");
    return m;
  }
  function canHunt(state3, method) {
    const s = spotHere(state3);
    if (!s || s.kind !== "hunt") return "Go to a park, wetland or the edge of the woods first";
    if (method === "bow" && !canBow(state3)) return "You need a bow and arrows";
    if (method === "rifle" && !canRifle(state3)) return "You need a rifle and rounds";
    if (method !== "bow" && method !== "rifle") return "Hunt with a bow or a rifle";
    return null;
  }
  function gameHere(state3) {
    const s = spotHere(state3);
    if (!s || !s.game) return [];
    const month = calendar(state3.time).month;
    return s.game.filter((id) => !GAME[id].months || GAME[id].months.includes(month)).map((id) => ({ id, ...GAME[id], w: GAME[id].w * (GAME[id].dawnDusk && dawnOrDusk(state3.time) ? 2 : 1) }));
  }
  function isScared(state3, spotId = state3.location?.id) {
    const until = state3.wild?.scared?.[spotId];
    return until != null && state3.time < until;
  }
  function findChance(state3) {
    let p = 0.5 + animalCover(state3.time) * 0.3;
    if (dawnOrDusk(state3.time)) p += 0.15;
    if (isNight(state3.time)) p *= 0.3;
    if (isScared(state3)) p *= 0.4;
    if (!gameHere(state3).length) p = 0;
    return Math.min(0.95, p);
  }
  function shotSetup(state3, method, g) {
    const mods = [];
    const adv = [];
    const dis = [];
    const lvl = skillLevel(state3, "hunting");
    if (lvl) mods.push(["hunting skill", lvl]);
    if (method === "rifle") mods.push(["rifle", 3]);
    if (animalCover(state3.time) > 0.6) mods.push(["thick brush", -1]);
    if (g?.dawnDusk && dawnOrDusk(state3.time)) mods.push(["deer move at dawn", 1]);
    if (isScared(state3)) dis.push("game is wary");
    return { mods, adv, dis };
  }
  function huntOdds(state3, method) {
    const list = gameHere(state3);
    const g = list.length ? list.reduce((a, b2) => b2.w > a.w ? b2 : a) : GAME.rabbit;
    const s = shotSetup(state3, method, g);
    return { find: Math.round(findChance(state3) * 100), animal: g.name, shot: odds(state3, g.dc, s.mods, { outside: true, adv: s.adv, dis: s.dis }) };
  }
  function useRound(state3) {
    const w2 = wildOf(state3);
    if (!(w2.rounds > 0)) {
      useOne(state3, "rifle_rounds");
      w2.rounds = 20;
    }
    w2.rounds--;
  }
  function spendShot(state3, method) {
    if (method !== "rifle") return;
    useRound(state3);
    wildOf(state3).scared[state3.location.id] = state3.time + SCARED_HOURS * 60;
  }
  function useArrow(state3) {
    const w2 = wildOf(state3);
    if (!(w2.arrows > 0)) {
      useOne(state3, "arrows");
      w2.arrows = 6;
    }
    w2.arrows--;
  }
  function takeMeat(state3, g, spoil = 0) {
    const knife = hasKnife(state3);
    const lb = knife ? g.meat : Math.max(1, Math.round(g.meat * 0.4));
    const min = g.clean * (knife ? 1 : 2);
    advanceTime(state3, min, "work");
    addFresh(state3, bags(state3), "raw_meat", lb, spoil);
    addItem(state3.carried, "raw_meat", lb);
    log(state3, `You clean the ${g.name} (${min} min${knife ? "" : ", hard work with no knife"}) and take ${lb} lb of meat.${lb >= 20 ? " It is a heavy load." : ""}`, "good");
    return lb;
  }
  function hunt(state3, method) {
    const why = canHunt(state3, method);
    if (why) {
      log(state3, why + ".");
      return { ok: false };
    }
    const s = spotHere(state3);
    log(state3, `You move slowly through ${s.name} with the ${method}, and wait.`);
    const findP = findChance(state3);
    if (advanceTime(state3, HUNT_MINUTES, "work", { stopAtDanger: true }) || state3.dead) return { ok: false, stopped: !state3.dead };
    const list = gameHere(state3);
    if (!list.length || !chance(state3, findP)) {
      log(state3, isScared(state3) ? "Nothing moves. The game here is still wary after the shot." : "You see tracks and droppings, but no animal comes in range.");
      practice(state3, "hunting", 1);
      return { ok: false, seen: null };
    }
    const total = list.reduce((a, b2) => a + b2.w, 0);
    let x2 = randInt(state3, 0, 999) / 1e3 * total;
    const g = list.find((e) => (x2 -= e.w) < 0) || list[0];
    const sh = shotSetup(state3, method, g);
    spendShot(state3, method);
    const r = check(state3, `Shoot the ${g.name} (${method})`, g.dc, sh.mods, { outside: true, adv: sh.adv, dis: sh.dis });
    if (method === "rifle") log(state3, "The shot cracks across the open ground. Every animal near here will be wary for a day.", "warn");
    practice(state3, "hunting", r.success ? 5 : 3);
    if (!r.success) {
      if (method === "bow" && chance(state3, 0.4)) {
        useArrow(state3);
        log(state3, `You miss. The ${g.name} is gone, and so is the arrow.`);
      } else log(state3, `You miss. The ${g.name} is gone.`);
      return { ok: false, seen: g.id };
    }
    const lb = takeMeat(state3, g);
    return { ok: true, seen: g.id, meat: lb };
  }
  function canSetSnare(state3) {
    const s = spotHere(state3);
    if (!s || s.kind !== "hunt" || !s.game.includes("rabbit")) return "Snares need a place with rabbits";
    if (!has(state3, "snare_wire")) return "You need snare wire";
    if (wildOf(state3).snares[s.id] != null) return "Your snares are already set here";
    return null;
  }
  function setSnare(state3) {
    const why = canSetSnare(state3);
    if (why) {
      log(state3, why + ".");
      return false;
    }
    advanceTime(state3, SNARE_SET_MINUTES, "work");
    wildOf(state3).snares[state3.location.id] = state3.time;
    log(state3, "You set a line of wire snares on the rabbit runs at the edge of the brush. Come back tomorrow.");
    practice(state3, "hunting", 1);
    return true;
  }
  function checkSnare(state3) {
    const s = spotHere(state3);
    const w2 = wildOf(state3);
    const set = s ? w2.snares[s.id] : null;
    if (set == null) {
      log(state3, "You have no snares here.");
      return { ok: false };
    }
    const hours = (state3.time - set) / 60;
    if (hours < 12) {
      log(state3, "Too soon. Give the snares a night.");
      return { ok: false };
    }
    advanceTime(state3, SNARE_CHECK_MINUTES, "work");
    const days = Math.min(3, Math.max(1, Math.floor(hours / 24)));
    const p = Math.min(0.8, 0.3 + 0.08 * skillLevel(state3, "hunting") + animalCover(state3.time) * 0.2);
    let caught = 0;
    for (let i = 0; i < days; i++) if (chance(state3, p)) caught++;
    w2.snares[s.id] = state3.time;
    practice(state3, "hunting", caught ? 3 : 1);
    if (!caught) {
      log(state3, "The snares are empty. One is pulled loose; you set it again.");
      return { ok: false, rabbits: 0 };
    }
    log(state3, `${caught} rabbit${caught > 1 ? "s" : ""} in the snares.`, "good");
    let lb = 0;
    for (let i = 0; i < caught; i++) lb += takeMeat(state3, GAME.rabbit, Math.min(0.6, hours / 24 * 0.15));
    return { ok: true, rabbits: caught, meat: lb };
  }
  function takeUpSnare(state3) {
    const s = spotHere(state3);
    const w2 = wildOf(state3);
    if (!s || w2.snares[s.id] == null) return false;
    delete w2.snares[s.id];
    log(state3, "You take up your snares.");
    return true;
  }

  // src/engine/animals.js
  var CELL = 256;
  var STEP = 32;
  var ROW = CELL / STEP;
  var BODY_DAYS = 3;
  var KEEP_DAYS = 8;
  function initAnimals(state3) {
    state3.animals = { gone: {}, met: {}, bodies: [], pets: {}, free: [], nextAttack: ATTACK.firstDays * 1440 };
  }
  function own(state3) {
    if (!state3.animals) initAnimals(state3);
    return state3.animals;
  }
  function animalsDaily(state3) {
    const a = own(state3);
    const old = (days) => state3.time - days * 1440;
    for (const f of ["gone", "met"]) for (const [id, e] of Object.entries(a[f])) if (e.t < old(KEEP_DAYS)) delete a[f][id];
    a.bodies = a.bodies.filter((b2) => b2.t >= old(BODY_DAYS));
  }
  var animalsSystem = {
    id: "animals",
    label: "Animals",
    order: 1012,
    // after the dog
    version: 1,
    owns: ["animals"],
    catchUp: "exact",
    // only old records go, by their time
    init: (state3) => initAnimals(state3),
    daily: (state3) => animalsDaily(state3)
  };

  // src/engine/systems.js
  var weatherSystem = {
    id: "weather",
    label: "Weather",
    order: 10,
    version: 1,
    legacy: true,
    // state.weather was in saves before the engine
    owns: ["weather"],
    // One roll per game day from the shared game rng; nothing changes inside a day.
    // Then rare weather (ice storm, heat wave, smoke) from its own stream
    // (src/engine/rareweather.js). Skipping days must still roll each day in order,
    // so the result is exact.
    catchUp: "exact",
    init: (state3) => initWeather(state3),
    daily: (state3, day) => {
      const old = state3.weather;
      rollWeather(state3, day);
      rollSpell(state3, day, old);
    }
  };
  var legacySystem = {
    id: "legacy",
    label: "Rules not yet moved into systems",
    order: 1e3,
    version: 1,
    legacy: true,
    // Death checks, wounds and illness thresholds happen inside a day.
    catchUp: "event",
    step: (state3, dtHours, ctx) => tickStep(state3, dtHours, ctx.mode),
    daily: (state3, day) => dailyRollover(state3, day)
  };
  var GAME_SYSTEMS = [weatherSystem, decaySystem, legacySystem, homeSystem, gardenSystem, dogSystem, animalsSystem, pacerSystem];
  var devChecks = false;
  var cached = null;
  function gameSystems() {
    return (cached || (cached = createGameSystems({ dev: devChecks }))).systems;
  }
  function gameClock() {
    return (cached || (cached = createGameSystems({ dev: devChecks }))).clock;
  }
  function createGameSystems({ dev = false, events = null } = {}) {
    const systems = createSystems(GAME_SYSTEMS, { dev });
    const clock = createClock({ systems, events });
    return { systems, clock };
  }
  function systemVersions() {
    return Object.fromEntries(gameSystems().list().map((s) => [s.id, s.version]));
  }
  function initNewSystems(state3) {
    for (const sys of gameSystems().list()) if (!sys.legacy && sys.init) sys.init(state3, {});
  }

  // src/engine/tick.js
  var clamp2 = (v2, lo, hi) => Math.max(lo, Math.min(hi, v2));
  function clothingRating(state3) {
    return clothingWarmth(state3.player);
  }
  function environment(state3, mode, t = state3.time) {
    const air = airTemp(state3, t);
    const night = isNight(t);
    if (mode === "walk" || state3.location.kind === "wild" || state3.location.kind === "street") {
      return { outside: true, temp: air, wind: state3.weather.wind, precip: !!weatherInfo(state3).wetAfter, dark: night, air };
    }
    if (state3.location.kind === "home") {
      return { outside: false, temp: state3.home.indoorTemp, wind: 0, precip: false, dark: night && !built(state3, "led_lights"), air, home: true };
    }
    let dark = night;
    if (state3.location.kind === "place") {
      const p = getPlace(state3.location.id);
      if (p && CATEGORIES[p.cat]?.dark) dark = true;
    }
    const key = state3.location.kind === "place" || state3.location.kind === "house" ? state3.location.id : null;
    const leak = !!(key && weatherInfo(state3).wetAfter && decayActive(state3, "roof_leaks", key, t));
    return { outside: false, temp: air + (leak ? 1 : 5), wind: 0, precip: false, dark, air, leak };
  }
  function feltTemp(state3, mode, env = environment(state3, mode)) {
    const sleepHome = mode === "sleep" && env.home ? sleepTemp(state3) : null;
    let felt = (sleepHome ? sleepHome.temp : env.temp) + CLOTHES_SHARE * clothingRating(state3);
    if (env.outside) felt -= env.wind / 10 * 7 * (1 - windBlock(state3.player));
    if (env.outside && (state3.player.wetness || 0) >= 50) felt -= WET_OUTSIDE;
    felt += ACTIVITY_HEAT[mode] || 0;
    if (mode === "sleep") {
      if (sleepHome) felt += sleepHome.bed;
      felt += Math.max(0, ...Object.keys(ITEMS).filter((id) => ITEMS[id].sleepWarm && has(state3, id)).map((id) => ITEMS[id].sleepWarm));
      const d2 = state3.dog;
      if (d2.stage === "joined" && d2.bond >= 80) felt += 5;
    }
    return felt;
  }
  var CLOTHES_SHARE = 0.8;
  var LEAK_WET = 0.25;
  var WET_OUTSIDE = 8;
  var ACTIVITY_HEAT = { walk: 8, work: 6, heavy: 8 };
  var WARMTH_CURVE = [[5, -28], [15, -22], [28, -12], [40, -6], [50, -2.5], [60, 2], [72, 10]];
  function warmthRate(felt) {
    const c = WARMTH_CURVE;
    if (felt <= c[0][0]) return c[0][1];
    if (felt >= c[c.length - 1][0]) return c[c.length - 1][1];
    for (let i = 1; i < c.length; i++) {
      if (felt <= c[i][0]) {
        const [x0, y0] = c[i - 1];
        const [x1, y1] = c[i];
        return y0 + (felt - x0) / (x1 - x0) * (y1 - y0);
      }
    }
    return 0;
  }
  function damage(state3, amount, cause) {
    if (amount <= 0) return;
    state3.player.health -= amount;
    state3._damage = state3._damage || {};
    state3._damage[cause] = (state3._damage[cause] || 0) + amount;
  }
  function advanceTime(state3, minutes, mode = "rest", opts = {}) {
    if (!(minutes > 0)) return false;
    if (mode === "walk" || mode !== "sleep" && !opts.stopAtDanger) {
      gameClock().advance(state3, minutes, mode);
      return false;
    }
    const p = state3.player;
    state3._sleepFrom = { food: p.food, water: p.water, warmth: p.warmth, health: p.health, energy: p.energy, mode };
    if (opts.restPerHour) state3._restPerHour = opts.restPerHour;
    const t0 = state3.time;
    try {
      gameClock().advance(state3, minutes, mode);
    } finally {
      delete state3._sleepFrom;
      delete state3._restPerHour;
    }
    return !state3.dead && (gameClock().lastStopped || state3.time - t0 < minutes - 0.01);
  }
  var WAKE_AT = { water: 15, food: 10, warmth: 30, health: 30 };
  var STOP_AT = { water: 15, food: 10, warmth: 25, health: 30, energy: 10 };
  var STOP_TEXT = {
    water: "You stop. Your mouth is dry and your head pounds. You need water.",
    food: "You stop, weak with hunger. You need to eat.",
    warmth: "You stop. You are shaking with cold and your hands do not work. Get warm now.",
    health: "You stop. You feel worse; this is not the time to go on.",
    energy: "You stop. You are too tired to go on; you need to rest."
  };
  var WAKE_TEXT = {
    water: "You wake with a dry mouth and a pounding head. You need water now.",
    food: "You wake, weak and shaking with hunger. You need to eat.",
    warmth: "You wake up shivering hard. You are too cold to sleep.",
    health: "You wake in pain. Something is wrong; you feel worse."
  };
  function checkWake(state3) {
    const from = state3._sleepFrom;
    if (!from || state3.dead) return;
    const p = state3.player;
    const asleep = from.mode === "sleep";
    const lines = asleep ? WAKE_AT : STOP_AT;
    for (const k of Object.keys(lines)) {
      if (from[k] >= lines[k] && p[k] < lines[k]) {
        log(state3, (asleep ? WAKE_TEXT : STOP_TEXT)[k], "danger");
        state3._stop = true;
        delete state3._sleepFrom;
        return;
      }
    }
  }
  function tickStep(state3, dt, mode) {
    const p = state3.player;
    const env = environment(state3, mode);
    const sleeping = mode === "sleep";
    const working = mode === "walk" || mode === "work" || mode === "heavy";
    const wx = weatherInfo(state3);
    normalizeWorn(p);
    const wasWet = p.wetness >= WET_LIMIT;
    if ((env.outside || env.leak) && wx.wetAfter) p.wetness = clamp2(p.wetness + wetGainPerHour(p, state3.weather.type, wx.wetAfter) * dt * (env.outside ? 1 : LEAK_WET), 0, 100);
    else if (!env.outside) p.wetness = clamp2(p.wetness - dryPerHour(env.temp, env.home && state3.home.fireHours > 0) * dt, 0, 100);
    p.wet = p.wetness >= WET_LIMIT;
    if (p.wet && !wasWet) log(state3, "Your clothes are wet through. Cotton and down keep little heat when wet; wool and fleece keep most.", "warn");
    if (!p.wet && wasWet) log(state3, "Your clothes are dry again.");
    const felt = feltTemp(state3, mode, env);
    let wr = warmthRate(felt);
    if (p.warmFedH > 0) {
      if (wr < 0) wr *= 0.5;
      p.warmFedH = Math.max(0, p.warmFedH - dt);
    }
    p.warmth = clamp2(p.warmth + wr * dt, 0, 100);
    ageFood(state3, dt, (where) => where === "storage" ? state3.home.indoorTemp : env.temp);
    const cold = p.warmth < 50;
    const pace = working ? WORK_FACTOR : sleeping ? SLEEP_FACTOR : 1;
    let foodLoss = FOOD_LOSS_PER_HOUR * pace * (cold ? 1.3 : 1) * foodLossFactor(state3);
    let waterLoss = WATER_LOSS_PER_HOUR * pace * (p.illness.stomachH > 0 ? 2 : 1);
    if (felt > 90 && working) waterLoss *= 2;
    if (state3.weather.type === "heat_wave" && env.outside && !env.dark) waterLoss *= 1.5;
    p.food = clamp2(p.food - foodLoss * dt, 0, 100);
    p.water = clamp2(p.water - waterLoss * dt, 0, 100);
    if (sleeping) {
      let gain = felt >= 55 ? 10 : 6;
      if (p.morale < 50) gain *= 0.75;
      if (p.health < 50) gain *= 0.75;
      if (p.food < 25) gain *= 0.75;
      gain *= sleepGainFactor(state3);
      p.energy = clamp2(p.energy + gain * dt, 0, p.energyMax);
    } else if (mode === "rest" && state3._restPerHour) {
      p.energy = clamp2(p.energy + state3._restPerHour * p.energyMax * dt, 0, p.energyMax);
    } else {
      let loss = ENERGY_LOSS[mode] || ENERGY_LOSS.rest;
      if (cold) loss *= 1.5;
      loss *= energyUseFactor(state3, mode);
      p.energy = clamp2(p.energy - loss * dt, 0, p.energyMax);
    }
    if (p.food <= 0) damage(state3, STARVING_DAMAGE * dt, "starvation");
    if (p.water <= 0) damage(state3, DEHYDRATED_DAMAGE * dt, "dehydration");
    if (p.warmth <= 0) damage(state3, 5 * dt, "hypothermia");
    if (state3.weather.type === "smoke" && env.outside && !has(state3, "n95")) damage(state3, SMOKE_DAMAGE_PER_HOUR * dt, "smoke");
    for (const inj of p.injuries) {
      if (inj.type === "deep_cut" && !inj.bandaged) damage(state3, Math.min(2 * dt, Math.max(0, p.health - BLEED_FLOOR)), "bleeding");
      inj.ageH += dt;
      let slow = p.food < 25 || p.water < 25 ? 0.5 : 1;
      if (sleeping && state3.location.kind === "home" && built(state3, "sick_room")) slow *= 1.5;
      inj.healH -= dt * slow;
      if (!inj.infectRolled && inj.ageH >= 6 && inj.infectRisk) {
        inj.infectRolled = true;
        const risk = inj.bandaged ? (INJURY_DATA[inj.type]?.bandagedRisk || 0) * infectRiskFactor(state3) : inj.infectRisk;
        if (risk > 0 && chance(state3, risk)) startInfection(state3, inj.type);
      }
    }
    const healed = p.injuries.filter((i) => i.healH <= 0);
    for (const i of healed) log(state3, `Your ${injuryName(i).toLowerCase()} has healed.`, "good");
    p.injuries = p.injuries.filter((i) => i.healH > 0);
    const inf = p.illness.infection;
    if (inf) {
      inf.ageH += dt;
      if (inf.ageH >= 48 && !CUTS.has(inf.from) && inf.abxH == null) damage(state3, 1 * dt, "infection");
      if (inf.abxH != null) {
        inf.abxH += dt;
        if (inf.abxH >= 72) {
          p.illness.infection = null;
          log(state3, "The fever is gone. The antibiotics worked.", "good");
        }
      }
    }
    if (p.illness.stomachH > 0) {
      p.illness.stomachH = Math.max(0, p.illness.stomachH - dt);
      if (p.illness.stomachH === 0) log(state3, "Your stomach is better now.", "good");
    }
    if (p.painH > 0) p.painH = Math.max(0, p.painH - dt);
    const treated = !p.illness.infection || p.illness.infection.abxH != null;
    const ok = p.food >= 25 && p.water >= 25 && p.warmth >= 25 && treated && p.illness.stomachH <= 0;
    const sickRoom = sleeping && state3.location.kind === "home" && built(state3, "sick_room");
    if (ok) p.health += (sleeping ? sickRoom ? 1.5 : 1 : 0.25) * dt;
    p.health = Math.min(100, p.health);
    if (p.weak && p.food > 50 && p.water > 50) p.weakGoodHours += dt;
    if (env.dark && !sleeping && hasLight(state3) && (mode === "walk" || state3.location.kind !== "home")) {
      p.lightHours = Math.max(0, p.lightHours - dt);
      if (p.lightHours === 0) log(state3, "The flashlight goes dark. The batteries are empty.", "warn");
    }
    checkWake(state3);
    if (p.health <= 0) {
      p.health = 0;
      const causes = Object.entries(state3._damage || {}).sort((a, b2) => b2[1] - a[1]);
      die(state3, causes.length ? causes[0][0] : "unknown");
    }
    state3._damage = {};
  }
  function dailyRollover(state3, day) {
    const p = state3.player;
    seasonDaily(state3, day);
    log(state3, `A new day. Weather: ${weatherInfo(state3).label}, high ${Math.round(state3.weather.high)}\xB0F, low ${Math.round(state3.weather.low)}\xB0F.`, "day");
    if (state3.weather.type === "snow") log(state3, `Snow: ${state3.weather.snowInches} inches. Walking is slow today.`, "warn");
    if (state3.weather.type === "windstorm") log(state3, `Windstorm. Wind ${state3.weather.wind} mph. Stay inside if you can.`, "warn");
    const spell = state3.weather.spell;
    if (spell?.first) log(state3, spellStartText(spell.id), "warn");
    else if (spell) log(state3, `${weatherInfo(state3).label} again today.`, "warn");
    p.morale -= 2;
    if (p.food < 50) p.morale -= 5;
    if (state3.location.kind === "home" && state3.home.indoorTemp < 50) p.morale -= 5;
    if (built(state3, "led_lights")) p.morale += 3;
    if (built(state3, "sealed_store") && foodItemsStored(state3) >= 10) p.morale += 2;
    if (state3.dog.stage === "joined") p.morale += 8;
    p.morale = clamp2(p.morale, 0, 100);
    if (p.weak) {
      if (p.weakGoodHours >= 12) {
        const before = p.energyMax;
        p.energyMax = Math.min(100, p.energyMax + 2);
        if (Math.floor(p.energyMax / 10) > Math.floor(before / 10) && p.energyMax < 100) log(state3, `Your body is stronger: you can do more before you tire (${p.energyMax} of 100).`, "good");
      }
      p.weakGoodHours = 0;
      if (p.energyMax >= 100) {
        p.weak = false;
        log(state3, "You are strong again. The weakness from the coma is gone.", "good");
      }
    }
    for (const inj of p.injuries) {
      if (!inj.bandaged && inj.infectRisk && chance(state3, inj.infectRisk)) startInfection(state3, inj.type);
    }
  }
  var INJURY_NAMES = {
    small_cut: "Small cut",
    deep_cut: "Deep cut",
    sprain: "Sprain",
    bite: "Animal bite"
  };
  var INJURY_DATA = {
    small_cut: { hp: 2, healH: 36, infectRisk: 0.2 },
    deep_cut: { hp: 12, healH: 168, infectRisk: 0.2 },
    sprain: { hp: 4, healH: 120, infectRisk: 0 },
    // Research (year sim): bites 25% if left open 6 h, 10% even when bandaged in time.
    bite: { hp: 10, healH: 168, infectRisk: 0.25, bandagedRisk: 0.1 }
  };
  var SEVERITY = [
    { id: "minor", w: 0.6, hp: 0.5, heal: 0.5, slow: 0.9 },
    { id: "moderate", w: 0.3, hp: 1, heal: 1, slow: 0.75 },
    { id: "serious", w: 0.1, hp: 1.8, heal: 1.6, slow: 0.6 }
  ];
  var SPRAIN_PART = { ankle: "Sprained ankle", wrist: "Sprained wrist" };
  function injuryName(inj) {
    const base2 = inj.type === "sprain" ? SPRAIN_PART[inj.part] || "Sprain" : INJURY_NAMES[inj.type] || inj.type;
    return inj.severity && inj.severity !== "moderate" ? `${base2} (${inj.severity})` : base2;
  }
  function injuryFactor(state3, limb) {
    let f = 1;
    for (const i of state3.player.injuries) {
      if (i.type !== "sprain") continue;
      const part = i.part || (limb === "leg" ? "ankle" : "wrist");
      if (limb === "leg" !== (part === "ankle")) continue;
      f = Math.min(f, SEVERITY.find((s) => s.id === i.severity)?.slow ?? 0.7);
    }
    return f;
  }
  function addInjury(state3, type, opts = {}) {
    const d2 = INJURY_DATA[type];
    const r = stream(state3, "injury");
    if (!opts.always && r() >= INJURY_RATE) {
      log(state3, type === "bite" ? "Teeth snap at you, but you pull free unhurt." : "A close call. You are not hurt.");
      return null;
    }
    let sev = opts.severity ? SEVERITY.find((s) => s.id === opts.severity) : null;
    if (!sev) {
      const x2 = r();
      let acc = 0;
      sev = SEVERITY.find((s) => (acc += s.w) > x2) || SEVERITY[0];
    }
    const part = type === "sprain" ? opts.part || (r() < 0.5 ? "ankle" : "wrist") : void 0;
    const inj = { type, severity: sev.id, bandaged: false, ageH: 0, healH: d2.healH * sev.heal, infectRisk: d2.infectRisk * infectRiskFactor(state3), infectRolled: false };
    if (part) inj.part = part;
    state3.player.injuries.push(inj);
    const full = d2.hp * sev.hp;
    const hp = CUTS.has(type) ? Math.min(full, Math.max(0, state3.player.health - 1)) : full;
    damage(state3, hp, type === "bite" ? "an animal attack" : "an injury");
    log(state3, `Injury: ${injuryName(inj)} (Health \u2212${Math.round(hp)}).` + (type === "deep_cut" ? " It bleeds. Bandage it fast." : ""), "danger");
    if (state3.player.health <= 0) die(state3, type === "bite" ? "an animal attack" : "an injury");
    return inj;
  }
  var CUTS = /* @__PURE__ */ new Set(["small_cut", "deep_cut"]);
  var BLEED_FLOOR = 10;
  function startInfection(state3, from = null) {
    if (state3.player.illness.infection) return;
    state3.player.illness.infection = { ageH: 0, abxH: null, from };
    log(state3, "A wound is red, hot and swollen. It is infected. You need antibiotics.", "danger");
  }
  function startStomachBug(state3) {
    if (state3.player.illness.stomachH > 0) return;
    state3.player.illness.stomachH = 48;
    state3.player.energy = Math.max(0, state3.player.energy - 20);
    log(state3, "Stomach cramps. The water was bad. You have a stomach bug.", "danger");
  }
  var SMOKE_DAMAGE_PER_HOUR = 1.5;
  var CAUSE_TEXT = {
    starvation: "starvation",
    dehydration: "dehydration (no water)",
    hypothermia: "the cold",
    bleeding: "blood loss",
    smoke: "wildfire smoke",
    infection: "an infected wound",
    "an injury": "an injury",
    "an animal attack": "an animal attack",
    unknown: "unknown causes"
  };
  function die(state3, cause) {
    if (state3.dead) return;
    const p = state3.player;
    p.health = Math.max(0, p.health);
    if (cause === "an injury" || cause === "an animal attack") {
      if (p.water <= 0) cause = "dehydration";
      else if (p.food <= 0) cause = "starvation";
      else if (p.warmth <= 0) cause = "hypothermia";
    }
    state3.dead = {
      cause: CAUSE_TEXT[cause] || cause,
      time: state3.time,
      days: dayIndex(state3.time) + 1
    };
    log(state3, `You died of ${state3.dead.cause}.`, "danger");
  }

  // src/engine/base.js
  var WORK_BLOCK_H = 2;
  var MIN_WORK_ENERGY = 15;
  function base(state3) {
    const h3 = state3.home;
    if (!h3.projects) h3.projects = {};
    if (!h3.work) h3.work = {};
    return h3;
  }
  function built(state3, id) {
    return !!(state3.home.projects && state3.home.projects[id]);
  }
  function builtCount(state3) {
    return PROJECTS.filter((p) => built(state3, p.id)).length;
  }
  function haveQty(state3, id) {
    return (state3.home.storage[id] || 0) + (state3.carried[id] || 0);
  }
  function projectStatus(state3, proj) {
    const h3 = base(state3);
    const started = h3.work[proj.id] != null;
    const doneH = h3.work[proj.id] || 0;
    const parts = Object.entries(proj.needs).map(([id, need]) => ({ id, need, have: haveQty(state3, id) }));
    const tools = (proj.tools || []).map((id) => ({ id, have: haveQty(state3, id) > 0 }));
    const missingReq = (proj.requires || []).filter((r) => !built(state3, r));
    const partsOk = started || parts.every((x2) => x2.have >= x2.need);
    const toolsOk = tools.every((t) => t.have);
    let blocked = null;
    if (built(state3, proj.id)) blocked = "Built";
    else if (missingReq.length) blocked = `Build first: ${missingReq.map((r) => PROJECT_BY_ID[r].name).join(", ")}`;
    else if (!partsOk) blocked = "Missing parts";
    else if (!toolsOk) blocked = `Needs ${tools.filter((t) => !t.have).map((t) => itemName(t.id).toLowerCase()).join(", ")}`;
    else if (state3.location.kind !== "home") blocked = "Go home to work on it";
    else if (state3.player.energy < MIN_WORK_ENERGY) blocked = `Too tired (Energy ${MIN_WORK_ENERGY}+)`;
    return {
      built: built(state3, proj.id),
      started,
      doneH,
      leftH: Math.max(0, proj.hours - doneH),
      parts,
      tools,
      missingReq,
      blocked,
      canWork: !blocked
    };
  }
  function wingSummary(state3) {
    return Object.entries(WINGS).map(([id, w2]) => {
      const list = PROJECTS.filter((p) => p.wing === id);
      return { id, ...w2, projects: list, built: list.filter((p) => built(state3, p.id)).length };
    });
  }
  function takeParts(state3, needs) {
    for (const [id, need] of Object.entries(needs)) {
      let left = need;
      for (const bag of [state3.home.storage, state3.carried]) {
        const take = Math.min(left, bag[id] || 0);
        if (take > 0) addItem(bag, id, -take);
        left -= take;
      }
    }
  }
  function workOnProject(state3, id) {
    const proj = PROJECT_BY_ID[id];
    if (!proj) return;
    const h3 = base(state3);
    const st = projectStatus(state3, proj);
    if (!st.canWork) {
      log(state3, `You cannot work on "${proj.name}": ${st.blocked}.`, "warn");
      return;
    }
    if (!st.started) {
      takeParts(state3, proj.needs);
      h3.work[id] = 0;
      log(state3, `You start a project: ${proj.name}. You lay out the parts.`);
    }
    let hours = Math.min(WORK_BLOCK_H, st.leftH);
    const t0 = state3.time;
    const stopped = advanceTime(state3, Math.round(hours * 60), "heavy", { stopAtDanger: true });
    if (state3.dead) return;
    if (stopped) hours = Math.max(0, (state3.time - t0) / 60);
    h3.work[id] += hours;
    if (h3.work[id] >= proj.hours - 1e-9) {
      delete h3.work[id];
      h3.projects[id] = true;
      finishProject(state3, proj);
    } else {
      log(state3, `You work on ${proj.name.toLowerCase()} for ${formatDuration(hours * 60)}. ${formatDuration((proj.hours - h3.work[id]) * 60)} of work left.`);
    }
  }
  function finishProject(state3, proj) {
    const h3 = state3.home;
    const p = state3.player;
    if (proj.id === "second_battery") h3.batteryMax = 27;
    let morale = 5;
    if (proj.id === "sealed_store") morale += 5;
    p.morale = Math.min(100, p.morale + morale);
    log(state3, `Project done: ${proj.name}. ${proj.effect}`, "good");
  }
  var fireHoursPerBundle = (state3) => built(state3, "wood_stove") ? 4 : 2;
  var fireHeat = (state3) => built(state3, "wood_stove") ? 30 : 20;
  var heatLossFactor = (state3) => built(state3, "insulate_living") ? 0.5 : 1;
  var painPillHours = (state3) => built(state3, "med_cabinet") ? 9 : 6;
  var AUTO_FILTER_GAL_PER_DAY = 12;
  var SAFE_TANK_GAL = 40;
  function autoFilterToday(state3) {
    const h3 = state3.home;
    if (!built(state3, "rain_barrels") || !built(state3, "filter_station")) return 0;
    return Math.max(0, Math.min(AUTO_FILTER_GAL_PER_DAY, h3.rawGal, SAFE_TANK_GAL - h3.safeGal));
  }
  function runAutoFilter(state3) {
    const g = autoFilterToday(state3);
    if (g <= 0) return 0;
    state3.home.rawGal -= g;
    state3.home.safeGal += g;
    return g;
  }
  function foodItemsStored(state3) {
    return Object.entries(state3.home.storage).filter(([id]) => ITEMS[id] && ITEMS[id].kind === "food").reduce((n, [, q2]) => n + q2, 0);
  }

  // src/engine/legacy.js
  var MAX_SLOTS = 3;
  var LEGACY = {
    long_haul: {
      name: "Long haul",
      deed: "Live 30 days in one run.",
      bonus: "Start with 3 more cans of food.",
      earned: (r) => r.best.days >= 30,
      progress: (r) => `${Math.min(30, r.best.days)} / 30 days`
    },
    road_legs: {
      name: "Road legs",
      deed: "Walk 100 miles over all runs.",
      bonus: "Walking uses 5% less energy.",
      earned: (r) => r.totals.miles >= 100,
      progress: (r) => `${Math.floor(Math.min(100, r.totals.miles))} / 100 mi`
    },
    sharp_eyes: {
      name: "Sharp eyes",
      deed: "Search 50 places over all runs.",
      bonus: "Searching takes 5% less time.",
      earned: (r) => r.totals.places >= 50,
      progress: (r) => `${Math.min(50, r.totals.places)} / 50 places`
    },
    handy: {
      name: "Handy",
      deed: "Build 5 home projects in one run.",
      bonus: "Start with a box of nails and screws and a pipe fittings set.",
      earned: (r) => r.best.built >= 5,
      progress: (r) => `${Math.min(5, r.best.built)} / 5 projects`
    },
    old_friend: {
      name: "Old friend",
      deed: "Have a dog join you.",
      bonus: "The dog trusts you a little sooner (+10 bond).",
      earned: (r) => r.dogJoined,
      progress: (r) => r.dogJoined ? "done" : "not yet"
    }
  };
  function emptyRecord() {
    return { enabled: false, totals: { miles: 0, places: 0 }, best: { days: 0, built: 0 }, dogJoined: false };
  }
  function normalizeRecord(r) {
    const e = emptyRecord();
    if (!r || typeof r !== "object") return e;
    return {
      enabled: !!r.enabled,
      totals: { ...e.totals, ...r.totals || {} },
      best: { ...e.best, ...r.best || {} },
      dogJoined: !!r.dogJoined
    };
  }
  function addRun(record, state3) {
    const r = normalizeRecord(record);
    r.totals.miles += state3.stats.miles || 0;
    r.totals.places += (state3.stats.placesSearched || 0) + (state3.stats.housesSearched || 0);
    const days = state3.dead ? state3.dead.days : 0;
    r.best.days = Math.max(r.best.days, days);
    r.best.built = Math.max(r.best.built, builtCount(state3));
    if (state3.dog && state3.dog.stage === "joined") r.dogJoined = true;
    return r;
  }
  function earnedIds(record) {
    const r = normalizeRecord(record);
    return Object.keys(LEGACY).filter((k) => LEGACY[k].earned(r));
  }
  function validLegacy(ids, record) {
    const ok = earnedIds(record);
    return [...new Set(ids || [])].filter((k) => ok.includes(k)).slice(0, MAX_SLOTS);
  }
  function applyLegacy(state3, ids) {
    state3.player.legacy = Object.keys(LEGACY).filter((k) => (ids || []).includes(k)).slice(0, MAX_SLOTS);
    const st = state3.home.storage;
    const add = (id, n) => {
      st[id] = (st[id] || 0) + n;
    };
    if (hasLegacy(state3, "long_haul")) add("canned_food", 3);
    if (hasLegacy(state3, "handy")) {
      add("hardware_parts", 1);
      add("pipe_fittings", 1);
    }
  }
  function hasLegacy(state3, id) {
    return !!(state3.player && Array.isArray(state3.player.legacy) && state3.player.legacy.includes(id));
  }

  // src/engine/background.js
  var JOBS = {
    nurse: {
      name: "Nurse",
      text: "Twelve years on a hospital ward.",
      skills: { first_aid: 2 },
      item: ["bandages", 2],
      weakness: "Bad back from lifting patients: hard work uses 15% more energy."
    },
    tow_driver: {
      name: "Tow-truck driver",
      text: "You pulled cars out of ditches on Highway 26.",
      skills: { tinkering: 2 },
      item: ["pry_bar", 1],
      weakness: "Years in a truck cab: walking uses 15% more energy."
    },
    fishing_guide: {
      name: "Fishing guide",
      text: "You took clients out on the Willamette and the Sandy.",
      skills: { survival: 2 },
      item: ["water_filter", 1],
      weakness: "Not at home in town: searching takes 10% longer."
    },
    line_cook: {
      name: "Line cook",
      text: "Ten years on the grill in a busy Portland kitchen.",
      skills: { cooking: 2 },
      item: ["knife", 1],
      weakness: "Big appetite: you get hungry 10% faster."
    },
    roofer: {
      name: "Roofer",
      text: "You put roofs on houses all over Washington County.",
      skills: { tinkering: 1, scavenging: 1 },
      item: ["tarp", 1],
      weakness: "Bad knees from ladders: you walk 10% slower."
    }
  };
  var FREE_POINTS = 1;
  var TRAITS = {
    fast_learner: { name: "Fast learner", cost: 2, text: "+30% skill xp.", not: ["slow_learner"] },
    dog_person: { name: "Dog person", cost: 1, text: "A dog finds you on day 2 and trusts you sooner." },
    slow_learner: { name: "Slow learner", cost: -2, text: "\u221230% skill xp.", not: ["fast_learner"] },
    light_sleeper: { name: "Light sleeper", cost: -1, text: "Sleep gives 15% less energy." },
    asthmatic: { name: "Asthmatic", cost: -2, text: "Walking and hard work use 20% more energy." }
  };
  function jobOf(state3) {
    return state3.player && JOBS[state3.player.job] ? state3.player.job : null;
  }
  function hasTrait(state3, id) {
    return !!(state3.player && Array.isArray(state3.player.traits) && state3.player.traits.includes(id));
  }
  function pointsLeft(traits) {
    return FREE_POINTS - traits.reduce((n, t) => n + (TRAITS[t] ? TRAITS[t].cost : 0), 0);
  }
  function validTraits(traits) {
    const out = [];
    for (const t of traits || []) {
      if (!TRAITS[t] || out.includes(t)) continue;
      if ((TRAITS[t].not || []).some((x2) => out.includes(x2))) continue;
      out.push(t);
    }
    return pointsLeft(out) >= 0 ? out : [];
  }
  function applyBackground(state3, job, traits) {
    const p = state3.player;
    p.job = JOBS[job] ? job : null;
    p.traits = validTraits(traits);
    if (p.job) {
      const J2 = JOBS[p.job];
      if (!state3.skills) state3.skills = { xp: {}, books: [] };
      for (const [k, lvl] of Object.entries(J2.skills)) state3.skills.xp[k] = Math.max(state3.skills.xp[k] || 0, LEVEL_XP[lvl]);
      const [id, n] = J2.item;
      state3.home.storage[id] = (state3.home.storage[id] || 0) + n;
    }
    if (p.traits.includes("dog_person")) state3.dog.arriveDay = 1;
  }
  function xpFactor(state3) {
    return hasTrait(state3, "fast_learner") ? 1.3 : hasTrait(state3, "slow_learner") ? 0.7 : 1;
  }
  function walkSpeedFactor(state3) {
    return jobOf(state3) === "roofer" ? 0.9 : 1;
  }
  function searchJobFactor(state3) {
    return (jobOf(state3) === "fishing_guide" ? 1.1 : 1) * (hasLegacy(state3, "sharp_eyes") ? 0.95 : 1);
  }
  function foodLossFactor(state3) {
    return jobOf(state3) === "line_cook" ? 1.1 : 1;
  }
  function sleepGainFactor(state3) {
    return hasTrait(state3, "light_sleeper") ? 0.85 : 1;
  }
  function energyUseFactor(state3, mode) {
    let f = 1;
    if (mode === "walk" && jobOf(state3) === "tow_driver") f *= 1.15;
    if (mode === "heavy" && jobOf(state3) === "nurse") f *= 1.15;
    if (mode === "walk" && hasLegacy(state3, "road_legs")) f *= 0.95;
    if ((mode === "walk" || mode === "work" || mode === "heavy") && hasTrait(state3, "asthmatic")) f *= 1.2;
    return f;
  }
  function dogBondBonus(state3) {
    return (hasTrait(state3, "dog_person") ? 20 : 0) + (hasLegacy(state3, "old_friend") ? 10 : 0);
  }
  function backgroundText(state3) {
    const j2 = jobOf(state3);
    const t = (state3.player.traits || []).filter((x2) => TRAITS[x2]).map((x2) => TRAITS[x2].name);
    if (!j2 && !t.length) return "";
    return [j2 ? JOBS[j2].name : null, t.join(", ") || null].filter(Boolean).join(" \xB7 ");
  }

  // src/engine/activity.js
  var activity = createActivity({ limit: 100 });

  // src/engine/state.js
  var SAVE_VERSION = 2;
  var START_MINUTE = 9 * 60 + 5;
  var HOME = { lat: HOME_LAT, lon: HOME_LON };
  var MAP_RADIUS_MILES = 15;
  var homeOf = (state3) => state3.homePos || HOME;
  function randomStartPoint(rng = Math.random) {
    const r = 12 * Math.sqrt(rng());
    const a = rng() * 2 * Math.PI;
    return {
      lat: HOME.lat + r * Math.sin(a) / 69.09,
      lon: HOME.lon + r * Math.cos(a) / (69.09 * Math.cos(HOME.lat * Math.PI / 180))
    };
  }
  function newGame(seed = Math.floor(Math.random() * 2 ** 31), opts = {}) {
    const homePos = opts.home ? { lat: +opts.home.lat, lon: +opts.home.lon } : { ...HOME };
    const r = mulberry32(hashString("setup" + seed));
    const state3 = {
      version: SAVE_VERSION,
      seed,
      rngState: seed,
      time: START_MINUTE,
      player: {
        food: 40,
        water: 35,
        warmth: 60,
        energy: 40,
        health: 70,
        morale: 40,
        energyMax: 60,
        weak: true,
        weakGoodHours: 0,
        wet: false,
        wetMinutes: 0,
        dryMinutes: 0,
        goals: { picked: [], done: {}, changedDay: null, since: {} },
        // Legacy board (engine/goals.js); since[goalId] = { day, miles, places, houses, books } when chosen
        worn: { _v: 2, base: false, mid: false, shell: false, hat: false, gloves: false, boots: false, socks: false, back: false },
        wetness: 0,
        injuries: [],
        illness: { stomachH: 0, infection: null },
        painH: 0,
        lightHours: 10,
        lastComfortDay: -1,
        bodySeenDay: -1,
        lastDogPlayDay: -1
      },
      homePos,
      homeLabel: opts.homeLabel || null,
      pos: { ...homePos },
      location: { kind: "home" },
      carried: {},
      // no backpack at the start: find one (outdoor stores, abandoned packs by the road)
      home: {
        storage: {
          formula: 4,
          saline: 2,
          first_aid: 1,
          antibiotics: 1,
          pain_pills: 1,
          canned_food: 6,
          snacks: 1,
          dry_food: 1,
          flashlight: 1,
          winter_coat: 1,
          firewood: 3,
          snare_wire: 1
          // a coil in the garage (research: common in a suburban garage)
        },
        indoorTemp: 47,
        fireHours: 0,
        heaterOn: false,
        battery: 5.4,
        batteryMax: 13.5,
        tapWorks: true,
        tapStopDay: 9 + Math.floor(r() * 21),
        // day 10 to 30
        tankGal: 40,
        toiletGal: 3,
        rawGal: 0,
        safeGal: 0,
        furniture: 12,
        fridgeOpened: false,
        projects: {},
        // built home base projects (see data/projects.js)
        work: {}
        // hours of work done on started projects
      },
      places: {},
      houses: {},
      houseAreas: {},
      wild: {},
      // hunting and fishing: scared spots, snares, spot pressure (engine/wild.js)
      cars: {},
      streetWalk: { m: 0, eventMiles: 0 },
      // 3D street walking: distance not yet turned into minutes (engine/streetwalk.js) // abandoned cars: { [id]: { lat, lon, searched, siphoned, battery, wire } } (engine/cars.js)
      dog: {
        stage: "none",
        arriveDay: 1 + Math.floor(r() * 4),
        // day 2 to 5
        revisitUsed: false,
        revisitDay: null,
        feedDays: [],
        name: null,
        food: 60,
        water: 80,
        health: 80,
        bond: 30,
        withPlayer: true,
        warned: 0
      },
      weather: null,
      stats: { miles: 0, placesSearched: 0, zonesSearched: 0, housesSearched: 0 },
      flags: {},
      log: [],
      dead: null,
      pendingPrompt: null
    };
    initWeather(state3);
    initNewSystems(state3);
    state3.systemVersions = systemVersions();
    applyBackground(state3, opts.job, opts.traits);
    applyLegacy(state3, opts.legacy);
    if (opts.homeLabel) log(state3, `This run starts in a different house: ${opts.homeLabel}. It is your home now.`, "story");
    log(state3, "You wake up in a hospital bed in your own living room. The feeding pump beeps. Its bag is empty.", "story");
    log(state3, "The house is cold and silent. Nobody comes when you call out.", "story");
    log(state3, "Hint: drink, eat, and get the house warm before the first night.", "hint");
    return state3;
  }
  var dayIndex = (t) => Math.floor(t / 1440);
  var minuteOfDay2 = (t) => (t % 1440 + 1440) % 1440;
  function formatClock(t) {
    const m = Math.floor(minuteOfDay2(t));
    let h3 = Math.floor(m / 60);
    const mm = String(m % 60).padStart(2, "0");
    const ampm = h3 >= 12 ? "PM" : "AM";
    h3 = h3 % 12 || 12;
    return `${h3}:${mm} ${ampm}`;
  }
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function calendar(t) {
    const d2 = new Date(Date.UTC(2026, 10, 24) + dayIndex(t) * 864e5);
    return { year: d2.getUTCFullYear(), month: d2.getUTCMonth(), date: d2.getUTCDate(), weekday: d2.getUTCDay() };
  }
  function formatDate(t) {
    const c = calendar(t);
    return `${DAYS[c.weekday]} ${c.date} ${MONTHS[c.month]} ${c.year}`;
  }
  function formatDuration(min) {
    min = Math.round(min);
    const h3 = Math.floor(min / 60);
    const m = min % 60;
    if (h3 && m) return `${h3} h ${m} min`;
    if (h3) return `${h3} h`;
    return `${m} min`;
  }
  function addItem(bag, id, qty = 1) {
    bag[id] = Math.round(((bag[id] || 0) + qty) * 1e3) / 1e3;
    if (bag[id] <= 1e-4) delete bag[id];
  }
  function has(state3, id) {
    return (state3.carried[id] || 0) > 0 || state3.location.kind === "home" && (state3.home.storage[id] || 0) > 0;
  }
  function hasLight(state3) {
    return (state3.carried.flashlight || 0) > 0 && state3.player.lightHours > 0 && !state3.player.lightOff;
  }
  function log(state3, text, kind = "info") {
    const entry = { t: state3.time, text, kind };
    state3.log.push(entry);
    activity.line(state3, entry);
    if (state3.log.length > 300) state3.log.splice(0, state3.log.length - 300);
    journalNote(state3, text, kind);
  }
  function journalNote(state3, text, kind) {
    if (!state3.journal) state3.journal = [];
    const day = dayIndex(state3.time);
    let d2 = state3.journal[state3.journal.length - 1];
    if (!d2 || d2.day !== day) {
      d2 = { day, places: [], taken: 0, searched: 0, events: [] };
      state3.journal.push(d2);
    }
    const arrive = /^You arrive at (.+)\.$/.exec(text) || /^You reach ([^.]+)\./.exec(text);
    if (arrive) {
      if (!d2.places.includes(arrive[1])) d2.places.push(arrive[1]);
      return;
    }
    if (/^You walk to a house/.test(text)) {
      if (!d2.places.includes("a house")) d2.places.push("a house");
      return;
    }
    if (/^You take: /.test(text)) {
      d2.taken += 1;
      return;
    }
    if (/^You search the /.test(text)) {
      d2.searched = (d2.searched || 0) + 1;
      return;
    }
    if ((kind === "danger" || kind === "good" || kind === "warn") && d2.events.length < 8 && !d2.events.includes(text)) d2.events.push(text);
  }

  // src/engine/breakdown.js
  function batteryHours(state3) {
    return Math.max(3, Math.round(10 * (1 - 0.7 * decayShare(state3, "battery_drain"))));
  }
  function medicineFactor(state3) {
    return 1 - 0.3 * decayShare(state3, "old_medicine");
  }
  function gasStartChance(state3) {
    return 1 - 0.7 * decayShare(state3, "stale_gas");
  }
  var GEN_KWH_PER_GAL = 3;

  // src/data/salvage.js
  var SALVAGE = {
    broken_radio: { parts: { wiring: 0.25, hardware_parts: 0.25 }, tools: ["multitool", "toolkit", "knife"], min: 15, what: "wire and screws" },
    old_toaster: { parts: { wiring: 0.25, hardware_parts: 0.25 }, tools: ["multitool", "toolkit"], min: 15, what: "wire and screws" },
    desk_lamp: { parts: { wiring: 0.5 }, tools: ["multitool", "toolkit", "knife"], min: 10, what: "wire" },
    extension_cord: { parts: { wiring: 0.5 }, tools: ["multitool", "toolkit", "knife"], min: 10, what: "wire" },
    wooden_chair: { parts: { scrap_wood: 1, hardware_parts: 0.25 }, tools: ["toolkit", "pry_bar"], min: 30, what: "wood and screws" },
    garden_hose: { parts: { pipe_fittings: 0.5 }, tools: ["multitool", "toolkit", "knife"], min: 10, what: "hose and fittings" },
    broken_bike: { parts: { hardware_parts: 0.5, pipe_fittings: 0.25, wiring: 0.25 }, tools: ["toolkit", "multitool"], min: 30, what: "screws, tube and cable" }
  };

  // src/engine/cars-loot.js
  var TABLE = [
    ["paper_map", 6],
    ["first_aid", 4],
    ["rain_jacket", 4],
    ["snacks", 6],
    ["water_bottle", 4],
    ["flashlight", 3],
    ["batteries", 4],
    ["lighter", 3],
    ["blanket", 2],
    ["pain_pills", 3],
    ["multitool", 1],
    ["toolkit", 0.6],
    ["extension_cord", 1],
    ["gloves", 3],
    ["tarp", 1.5]
  ];
  function rollTable(state3) {
    const total = TABLE.reduce((a, [, w2]) => a + w2, 0);
    const n = chance(state3, 0.15) ? 0 : randInt(state3, 1, 3);
    const out = [];
    for (let i = 0; i < n; i++) {
      let x2 = randInt(state3, 0, 9999) / 1e4 * total;
      const hit = TABLE.find(([, w2]) => (x2 -= w2) < 0) || TABLE[0];
      out.push(hit[0]);
    }
    return out;
  }

  // src/engine/cars.js
  var CAR_SEARCH_MIN = 15;
  var SIPHON_MIN = 20;
  var BATTERY_MIN = 25;
  var WIRE_MIN = 20;
  var CAR_BATTERY_KWH = 0.5;
  var MAX_CAR_BATTERIES = 4;
  function carsOf(state3) {
    if (!state3.cars || typeof state3.cars !== "object") state3.cars = {};
    return state3.cars;
  }
  function carHere(state3) {
    const loc = state3.location;
    return loc && loc.kind === "car" ? carsOf(state3)[loc.id] || null : null;
  }
  function goToCar(state3, id, lat, lon) {
    if (!id || !Number.isFinite(lat) || !Number.isFinite(lon)) return false;
    const cars = carsOf(state3);
    if (!cars[id]) cars[id] = { lat, lon };
    if (!travel(state3, { lat, lon }, "the car")) return false;
    state3.location = { kind: "car", id };
    log(state3, "You reach the abandoned car. Leaves and dust cover the glass.", "travel");
    return true;
  }
  var whole = (state3, id) => (state3.carried[id] || 0) >= 1 || state3.location.kind === "home" && (state3.home.storage[id] || 0) >= 1;
  var hasAny = (state3, ids) => ids.find((t) => whole(state3, t)) || null;
  var SIPHON_TOOLS = ["garden_hose", "pipe_fittings"];
  var WRENCH_TOOLS = ["toolkit", "multitool"];
  function searchCar(state3) {
    const c = carHere(state3);
    if (!c || c.searched) return;
    if (advanceTime(state3, CAR_SEARCH_MIN, "work", { stopAtDanger: true }) || state3.dead) return;
    c.searched = true;
    const found = rollTable(state3);
    for (const id of found) addItem(state3.carried, id, 1);
    practice(state3, "scavenging", 1);
    log(state3, found.length ? `You search the glovebox and the trunk (${CAR_SEARCH_MIN} min): ${found.map((id) => ITEMS[id].name.toLowerCase()).join(", ")}.` : `You search the glovebox and the trunk (${CAR_SEARCH_MIN} min). Nothing useful.`, found.length ? "good" : void 0);
  }
  function siphonGas(state3) {
    const c = carHere(state3);
    if (!c || c.siphoned) return;
    if (!hasAny(state3, SIPHON_TOOLS)) {
      log(state3, "You need a hose to siphon gas.");
      return;
    }
    if (advanceTime(state3, SIPHON_MIN, "work", { stopAtDanger: true }) || state3.dead) return;
    c.siphoned = true;
    const gal = chance(state3, 0.35) ? 0 : randInt(state3, 1, 3);
    if (!gal) {
      log(state3, "You feed the hose into the tank. It is dry.");
      return;
    }
    addItem(state3.carried, "gas_can", gal);
    const stale = decayShare(state3, "stale_gas");
    log(state3, `You siphon ${gal} gal of gas into cans (${SIPHON_MIN} min).${stale > 0.3 ? " It smells sour. Old gas: it may not start an engine." : ""}`, "good");
  }
  function takeCarBattery(state3) {
    const c = carHere(state3);
    if (!c || c.battery) return;
    const tool = hasAny(state3, WRENCH_TOOLS);
    if (!tool) {
      log(state3, "You need a wrench (tool kit or multitool) to take the battery out.");
      return;
    }
    if (advanceTime(state3, BATTERY_MIN, "work", { stopAtDanger: true }) || state3.dead) return;
    c.battery = true;
    addItem(state3.carried, "car_battery", 1);
    practice(state3, "tinkering", 2);
    log(state3, `You open the hood and take out the 12 V battery with your ${ITEMS[tool].name.toLowerCase()} (${BATTERY_MIN} min). It is heavy.`, "good");
  }
  function stripCarWire(state3) {
    const c = carHere(state3);
    if (!c || c.wire) return;
    const tool = hasAny(state3, ["toolkit", "multitool", "knife"]);
    if (!tool) {
      log(state3, "You need a knife or a tool to cut the wire.");
      return;
    }
    if (advanceTime(state3, WIRE_MIN, "work", { stopAtDanger: true }) || state3.dead) return;
    c.wire = true;
    addItem(state3.carried, "wiring", 0.5);
    addItem(state3.carried, "hardware_parts", 0.25);
    practice(state3, "tinkering", 2);
    log(state3, `You pull wire from under the dash and take the mirror and its screws (${WIRE_MIN} min).`, "good");
  }
  function addCarBattery(state3, bag) {
    const h3 = state3.home;
    h3.carBatteries = h3.carBatteries || 0;
    if (!((bag.car_battery || 0) >= 1)) return;
    if (h3.carBatteries >= MAX_CAR_BATTERIES) {
      log(state3, "The bank has no room for more car batteries.");
      return;
    }
    addItem(bag, "car_battery", -1);
    h3.carBatteries += 1;
    h3.batteryMax += CAR_BATTERY_KWH;
    advanceTime(state3, 30, "work");
    log(state3, `You wire the car battery into the home battery bank (+${CAR_BATTERY_KWH} kWh of storage, ${h3.carBatteries} of ${MAX_CAR_BATTERIES}).`, "good");
  }

  // src/engine/actions.js
  var tapRuns = (state3) => state3.home.tapWorks && !decayActive(state3, "water_pressure", "home");
  var COOK_ORDER = () => [...Object.keys(ITEMS).filter((id) => isPerishable(id) && ITEMS[id].kind === "food"), "dry_food", "oatmeal", "canned_food"];
  var COOK_NEEDS_WATER = /* @__PURE__ */ new Set(["dry_food", "oatmeal"]);
  var cookWater = (h3, carried = {}) => h3.safeGal >= 0.125 ? "safeGal" : h3.rawGal >= 0.125 ? "rawGal" : h3.tankGal >= 0.125 ? "tankGal" : (h3.storage.water_bottle || 0) >= 0.125 ? "storage" : (carried.water_bottle || 0) >= 0.125 ? "carried" : null;
  function useCookWater(state3) {
    const h3 = state3.home;
    const w2 = cookWater(h3, state3.carried);
    if (w2 === "storage") addItem(h3.storage, "water_bottle", -0.125);
    else if (w2 === "carried") addItem(state3.carried, "water_bottle", -0.125);
    else h3[w2] -= 0.125;
  }
  function cookPick(state3) {
    const h3 = state3.home;
    const water = cookWater(h3, state3.carried);
    return COOK_ORDER().find((f) => ((h3.storage[f] || 0) > 0 || (state3.carried[f] || 0) > 0) && (water || !COOK_NEEDS_WATER.has(f)));
  }
  var clamp3 = (v2, lo, hi) => Math.max(lo, Math.min(hi, v2));
  var SCAV_XP = 0.5;
  function source2(state3, from) {
    return from === "storage" ? state3.home.storage : from === "here" ? hereBag(state3) : state3.carried;
  }
  function hereBag(state3) {
    const loc = state3.location;
    if (loc.kind === "home") return state3.home.storage;
    if (loc.kind === "place") return placeState(state3, getPlace(loc.id)).leftovers;
    if (loc.kind === "house") return state3.houses[loc.id].leftovers;
    return {};
  }
  function locationLabel(state3) {
    const loc = state3.location;
    if (loc.kind === "home") return "Home (Aloha)";
    if (loc.kind === "place") return getPlace(loc.id)?.name || "Unknown place";
    if (loc.kind === "house") return loc.label;
    if (loc.kind === "wild") return spotHere(state3)?.name || "Outside";
    if (loc.kind === "car") return "Abandoned car";
    if (loc.kind === "street") return "On the street";
    return "";
  }
  function canHeat(state3, kwh) {
    return state3.home.fireHours > 0 || built(state3, "rocket_stove") || state3.home.battery >= kwh;
  }
  function useHeat(state3, kwh) {
    if (state3.home.fireHours > 0) return "on the fire";
    if (built(state3, "rocket_stove")) return "on the rocket stove";
    state3.home.battery -= kwh;
    return "on the electric hot plate";
  }
  function seeBody(state3, text) {
    const p = state3.player;
    const day = dayIndex(state3.time);
    log(state3, text, "story");
    if (p.bodySeenDay !== day) {
      p.bodySeenDay = day;
      p.morale = clamp3(p.morale - (day >= 30 ? 1 : 3), 0, 100);
    }
  }
  function addFood(state3, points) {
    const p = state3.player;
    if (p.illness.stomachH > 0) points /= 2;
    p.food = clamp3(p.food + points, 0, 100);
  }
  function addWater(state3, points) {
    state3.player.water = clamp3(state3.player.water + points, 0, 100);
  }
  function itemUses(state3, id) {
    const it = ITEMS[id];
    if (!it) return [];
    const uses = [];
    if (it.kind === "food" && !it.needsCooking) uses.push({ verb: "eat", label: id === "formula" ? "Drink" : "Eat" });
    if (it.kind === "drink") uses.push({ verb: "drink", label: "Drink" });
    if (it.kind === "med") uses.push({ verb: "med", label: "Use" });
    if (it.kind === "wear") uses.push({ verb: "wear", label: "Wear" });
    if (it.kind === "batteries") {
      const noLamp = !has2(state3, "flashlight");
      uses.push({ verb: "batteries", label: "Put in flashlight", disabled: noLamp, note: noLamp ? "Needs a flashlight (you have none)" : void 0 });
    }
    if (it.kind === "comfort") uses.push({ verb: "comfort", label: "Use" });
    if (it.kind === "warm") uses.push({ verb: "warm", label: "Use" });
    if (it.kind === "book") {
      const dark = environment(state3, "work").dark && !hasLight(state3);
      uses.push({
        verb: "read",
        label: hasRead(state3, id) ? "Read again" : "Read",
        disabled: dark,
        note: dark ? "Too dark: needs a light (flashlight with batteries, candle or lamp)" : `${READ_MINUTES / 60} h \xB7 ${SKILLS[it.skill].name}`
      });
    }
    if (it.kind === "food" && state3.dog.stage === "joined") uses.push({ verb: "feeddog", label: "Give to dog" });
    if (it.kind === "dogfood" && state3.dog.stage === "joined") uses.push({ verb: "feeddog", label: "Feed dog" });
    if (id === "car_battery" && state3.location.kind === "home") {
      const n = state3.home.carBatteries || 0;
      uses.push({ verb: "carbattery", label: "Wire into the home battery", note: `+0.5 kWh storage \xB7 ${n}/${MAX_CAR_BATTERIES}`, disabled: n >= MAX_CAR_BATTERIES });
    }
    const sv = SALVAGE[id];
    if (sv) {
      const tool = salvageTool(state3, id);
      uses.push({ verb: "salvage", label: "Take apart", note: tool ? `${salvageMinutes(state3, id)} min \xB7 ${sv.what}` : `needs ${sv.tools.map((t) => itemName(t).toLowerCase()).join(" or ")}`, disabled: !tool });
    }
    return uses;
  }
  function salvageTool(state3, id) {
    const sv = SALVAGE[id];
    if (!sv) return null;
    const order = ["toolkit", ...sv.tools.filter((t) => t !== "toolkit")];
    return order.find((t) => sv.tools.includes(t) && has2(state3, t)) || null;
  }
  function salvageMinutes(state3, id) {
    const sv = SALVAGE[id];
    const tool = salvageTool(state3, id);
    const lvl = skillLevel(state3, "tinkering");
    return Math.round(sv.min * (tool === "toolkit" ? 0.75 : 1) * (1 - 0.06 * lvl));
  }
  function salvage(state3, id, bag) {
    const sv = SALVAGE[id];
    const tool = salvageTool(state3, id);
    if (!tool) {
      log(state3, `You need a ${sv.tools.map((t) => itemName(t).toLowerCase()).join(" or a ")} to take this apart.`);
      return;
    }
    const min = salvageMinutes(state3, id);
    if (advanceTime(state3, min, "work", { stopAtDanger: true }) || state3.dead) return;
    addItem(bag, id, -1);
    for (const [pid, q2] of Object.entries(sv.parts)) addItem(bag, pid, q2);
    practice(state3, "tinkering", 2);
    log(state3, `You take apart the ${ITEMS[id].name.toLowerCase()} with your ${itemName(tool).toLowerCase()} (${min} min): ${Object.entries(sv.parts).map(([pid, q2]) => partText(pid, q2)).join(", ")}.`, "good");
  }
  var endDot = (t) => /[.!?]$/.test(t) ? t : `${t}.`;
  var plainName = (id) => ITEMS[id].name.replace(/\s*\([^)]*\)/g, "");
  var QTY_WORDS = { 0.25: "a quarter", 0.5: "half a", 0.75: "three quarters of a" };
  function partText(pid, q2) {
    const it = ITEMS[pid];
    const w2 = QTY_WORDS[q2];
    return w2 ? `${w2} ${it.unit} of ${it.name.toLowerCase()}` : `${q2} ${it.unit} of ${it.name.toLowerCase()}`;
  }
  var sleepWhere = (state3) => sleepSpot(state3) !== "living" ? "in your bed" : state3.home.fireHours > 0 ? "by the fire" : "on the couch";
  function useItem(state3, id, verb, from = "carried") {
    const bag = source2(state3, from);
    const it = ITEMS[id];
    if (!bag[id] || !it) return;
    const p = state3.player;
    switch (verb) {
      case "eat": {
        if (id === "canned_food" && chance(state3, 0.05)) {
          addItem(bag, id, -1);
          log(state3, "This can is swollen. The food is bad. You throw it away.", "warn");
          advanceTime(state3, 2);
          return;
        }
        const risk = eatRisk(state3, id);
        addItem(bag, id, -it.portion);
        addFood(state3, it.cal * it.portion / CAL_PER_FOOD_POINT);
        if (it.water) addWater(state3, it.water);
        log(state3, `You eat: ${plainName(id)}${it.portion < 1 ? " (one portion)" : ""}.`);
        advanceTime(state3, 15);
        if (risk > 0 && chance(state3, risk)) {
          log(state3, "It tasted off. Your stomach turns.", "warn");
          startStomachBug(state3);
        }
        return;
      }
      case "drink": {
        addItem(bag, id, -it.portion);
        addWater(state3, it.water);
        log(state3, `You drink: ${it.name}${it.portion < 1 ? " (1 quart)" : ""}.`);
        advanceTime(state3, 5);
        return;
      }
      case "med":
        return useMed(state3, id, bag);
      case "salvage":
        return salvage(state3, id, bag);
      case "carbattery":
        if (state3.location.kind !== "home") {
          log(state3, "You can wire the car battery into the bank only at home.");
          return;
        }
        return addCarBattery(state3, bag);
      case "wear": {
        addItem(bag, id, -1);
        const old = putOn(p, id);
        if (old) addItem(bag, old, 1);
        log(state3, old ? `You take off the ${itemName(old).toLowerCase()} and put on the ${it.name.toLowerCase()}.` : `You put on the ${it.name.toLowerCase()}.`);
        advanceTime(state3, 3);
        return;
      }
      case "batteries": {
        if (!has2(state3, "flashlight")) {
          log(state3, "You need a flashlight first.");
          return;
        }
        addItem(bag, id, -1);
        p.lightHours = batteryHours(state3);
        log(state3, p.lightHours >= 10 ? "You put new batteries in the flashlight (10 h of light)." : `You put new batteries in the flashlight. They are old stock and half drained (${p.lightHours} h of light).`);
        advanceTime(state3, 2);
        return;
      }
      case "comfort": {
        const day = dayIndex(state3.time);
        if (p.lastComfortDay === day) {
          log(state3, "You already did that today. It does not help again.");
          return;
        }
        p.lastComfortDay = day;
        p.morale = clamp3(p.morale + 5, 0, 100);
        if (it.portion) addItem(bag, id, -it.portion);
        log(state3, it.comfortText || "You rest your mind for a while.", "good");
        advanceTime(state3, 60);
        return;
      }
      case "warm": {
        addItem(bag, id, -1);
        p.warmth = clamp3(p.warmth + it.warmth, 0, 100);
        log(state3, `You open the ${it.name.toLowerCase()}. Warmth +${it.warmth}.`, "good");
        advanceTime(state3, 1);
        return;
      }
      case "feeddog":
        return feedDog(state3, id, bag);
      case "read":
        return readBook(state3, id);
      default:
    }
  }
  function has2(state3, id) {
    return (state3.carried[id] || 0) > 0 || state3.location.kind === "home" && (state3.home.storage[id] || 0) > 0;
  }
  function readBook(state3, id) {
    const it = ITEMS[id];
    if (!it || it.kind !== "book") return false;
    const env = environment(state3, "work");
    if (env.dark && !hasLight(state3)) {
      log(state3, "It is too dark to read. Use a light.");
      return false;
    }
    const s = skillsOf(state3);
    const first = !s.books.includes(id);
    advanceTime(state3, READ_MINUTES);
    if (state3.dead) return true;
    if (first) {
      s.books.push(id);
      log(state3, `You read the ${it.name.toLowerCase()} and take notes.`, "good");
      practice(state3, it.skill, BOOK_XP, { book: true });
    } else {
      log(state3, `You read the ${it.name.toLowerCase()} again. You know it well now. It passes the time.`);
      state3.player.morale = clamp3(state3.player.morale + 2, 0, 100);
    }
    return true;
  }
  function useMed(state3, id, bag) {
    const p = state3.player;
    const it = ITEMS[id];
    if (it.med === "bandage") {
      const order = ["deep_cut", "bite", "small_cut", "sprain"];
      const open = p.injuries.filter((i) => !i.bandaged).sort((a, b2) => order.indexOf(a.type) - order.indexOf(b2.type));
      if (!open.length) {
        log(state3, "You have no wound that needs a bandage.");
        return;
      }
      const inj = open[0];
      addItem(bag, id, -it.portion);
      inj.bandaged = true;
      inj.healH *= bandageHealFactor(state3);
      practice(state3, "first_aid", 3);
      log(state3, `You clean and bandage the ${injuryName(inj).toLowerCase()}.`, "good");
      advanceTime(state3, 15);
      return;
    }
    if (it.med === "antibiotics") {
      const inf = p.illness.infection;
      if (!inf) {
        log(state3, "You have no infection. Keep the antibiotics for later.");
        return;
      }
      if (inf.abxH != null) {
        log(state3, "You already take a course of antibiotics.");
        return;
      }
      addItem(bag, id, -1);
      inf.abxH = 0;
      practice(state3, "first_aid", 2);
      log(state3, "You start a 3-day course of antibiotics.", "good");
      advanceTime(state3, 2);
      return;
    }
    if (it.med === "pain") {
      addItem(bag, id, -it.portion);
      p.painH = Math.max(1, Math.round(painPillHours(state3) * medicineFactor(state3)));
      log(state3, `You take pain pills. The pain is less for ${p.painH} hours.${medicineFactor(state3) < 0.95 ? " They are past their date and work less well." : ""}`);
      advanceTime(state3, 2);
      return;
    }
    if (it.med === "ors") {
      if (p.illness.stomachH <= 0) {
        log(state3, "You do not need this now.");
        return;
      }
      addItem(bag, id, -1);
      p.illness.stomachH = Math.min(p.illness.stomachH, 24);
      practice(state3, "first_aid", 2);
      addWater(state3, WATER_PER_QUART / 2);
      log(state3, "You drink the rehydration salts. You feel a little better.", "good");
      advanceTime(state3, 5);
    }
  }
  function takeItem(state3, id, qty) {
    const bag = hereBag(state3);
    const have = bag[id] || 0;
    if (!have) return;
    if (wearPackFrom(state3, bag, id)) {
      advanceTime(state3, 2);
      return;
    }
    let want = Math.min(qty ?? have, have);
    if (["part", "tool", "wear"].includes(ITEMS[id].kind)) want = Math.floor(want + 1e-9);
    const n = roomFor(state3, id, want);
    if (n <= 0) {
      log(state3, `No room in your pack for the ${itemName(id).toLowerCase()}.`, "warn");
      return;
    }
    addItem(bag, id, -n);
    addItem(state3.carried, id, n);
    advanceTime(state3, 1);
  }
  function wearPackFrom(state3, bag, id) {
    if (id !== "backpack" || wearsPack(state3) || !(bag[id] >= 1)) return false;
    addItem(bag, id, -1);
    putOn(state3.player, "backpack");
    log(state3, "You put the backpack on. Your pack grid is much bigger now.", "good");
    return true;
  }
  function takeAll(state3) {
    const bag = hereBag(state3);
    wearPackFrom(state3, bag, "backpack");
    const cells = (id) => {
      const z2 = sizeOf(id);
      return z2.w * z2.h / z2.stack;
    };
    const ids = Object.keys(bag).sort((a, b2) => cells(a) - cells(b2) || (a < b2 ? -1 : 1));
    const took = [];
    let left = false;
    for (const id of ids) {
      const before = bag[id];
      const n = roomFor(state3, id, before < 1 ? before : Math.floor(before));
      if (n > 0) {
        addItem(bag, id, -n);
        addItem(state3.carried, id, n);
        took.push(itemName(id).toLowerCase());
      }
      if (bag[id]) left = true;
    }
    if (took.length) log(state3, `You take: ${took.join(", ")}.`);
    if (left) log(state3, "Your pack is full. Some items stay here.", "warn");
    advanceTime(state3, 2);
  }
  function dropItem(state3, id, qty) {
    const have = state3.carried[id] || 0;
    if (!have) return;
    if (id === "backpack" && state3.player.worn?.back !== "backpack" && !pocketsFit(state3)) {
      log(state3, "Your things do not fit in your pockets. Take some out of the backpack first.", "warn");
      return;
    }
    const n = Math.min(qty ?? have, have);
    addItem(state3.carried, id, -n);
    addItem(hereBag(state3), id, n);
    if (state3.location.kind !== "home") log(state3, `You leave the ${itemName(id).toLowerCase()} here.`);
    advanceTime(state3, 1);
  }
  function storeAll(state3) {
    for (const [id, q2] of Object.entries(state3.carried)) {
      if (id === "backpack" || id === "flashlight") continue;
      addItem(state3.carried, id, -q2);
      addItem(state3.home.storage, id, q2);
    }
    log(state3, "You put your supplies away in the house.");
    advanceTime(state3, 5);
  }
  function rest(state3, hours) {
    log(state3, `You rest for ${hours} h.`);
    advanceTime(state3, hours * 60, "rest", { stopAtDanger: true, restPerHour: REST_ENERGY_PER_HOUR });
  }
  function sleep(state3, hours) {
    const k = state3.location.kind;
    const where = k === "home" ? sleepWhere(state3) : k === "wild" ? "on the ground" : k === "car" ? "in the car" : "on the floor";
    log(state3, `You sleep ${where} for ${hours} h.`);
    advanceTime(state3, hours * 60, "sleep");
    if (!state3.dead) log(state3, "You wake up.");
  }
  function homeAction(state3, id) {
    const h3 = state3.home;
    const p = state3.player;
    switch (id) {
      case "drink_tank":
        h3.tankGal = Math.max(0, h3.tankGal - 0.25);
        addWater(state3, WATER_PER_QUART);
        log(state3, "You drain water from the water heater tank and drink a quart. It is clean.");
        advanceTime(state3, 10);
        return;
      case "fill_jug": {
        const fromSafe = h3.safeGal >= 1;
        if (fromSafe) h3.safeGal -= 1;
        else h3.tankGal -= 1;
        addItem(state3.carried, "water_bottle", 1);
        log(state3, `You fill a 1-gallon jug with clean water from the ${fromSafe ? "boiled water pot" : "water heater tank"}.`);
        advanceTime(state3, 10);
        return;
      }
      case "collect_tap":
        if (!tapRuns(state3)) {
          h3.tapWorks = false;
          log(state3, "You open the tap. It coughs air, and then nothing. The water pressure is gone here.", "warn");
          return;
        }
        h3.rawGal += 2;
        log(state3, "The tap gives a weak flow. You fill two jugs (2 gal). This water is not safe to drink before you boil it.");
        advanceTime(state3, 15);
        practice(state3, "survival", 1);
        return;
      case "collect_toilet":
        h3.rawGal += h3.toiletGal;
        log(state3, `You take the water from the toilet tanks (${h3.toiletGal} gal). Boil it before you drink it.`);
        h3.toiletGal = 0;
        advanceTime(state3, 10);
        return;
      case "drink_raw":
        h3.rawGal = Math.max(0, h3.rawGal - 0.25);
        addWater(state3, WATER_PER_QUART);
        log(state3, "You drink a quart of water that you did not boil.", "warn");
        advanceTime(state3, 5);
        if (chance(state3, RAW_WATER_SICK * rawWaterRiskFactor(state3))) startStomachBug(state3);
        return;
      case "boil": {
        const how = useHeat(state3, 0.4);
        const g = Math.min(1, h3.rawGal);
        h3.rawGal -= g;
        h3.safeGal += g;
        log(state3, `You boil ${g} gal of water ${how}. It is safe to drink now.`);
        advanceTime(state3, Math.round(20 * boilTimeFactor(state3)));
        practice(state3, "cooking", 2);
        return;
      }
      case "purify": {
        const bag = (state3.carried.water_tablets || 0) > 0 ? state3.carried : h3.storage;
        const g = Math.min(1, h3.rawGal);
        addItem(bag, "water_tablets", -ITEMS.water_tablets.portion);
        h3.rawGal -= g;
        h3.safeGal += g;
        log(state3, `You drop a tablet in ${g} gal of water and wait. It is safe to drink now.`);
        advanceTime(state3, 30);
        practice(state3, "cooking", 1);
        return;
      }
      case "filter_water": {
        const g = Math.min(2, h3.rawGal);
        h3.rawGal -= g;
        h3.safeGal += g;
        log(state3, `You run ${g.toFixed(1)} gal of water through the filter station. It is safe to drink now.`);
        advanceTime(state3, 10);
        practice(state3, "survival", 1);
        return;
      }
      case "drink_safe":
        h3.safeGal = Math.max(0, h3.safeGal - 0.25);
        addWater(state3, WATER_PER_QUART);
        log(state3, "You drink a quart of boiled water.");
        advanceTime(state3, 5);
        return;
      case "cook": {
        const food = cookPick(state3);
        if (!food) {
          log(state3, "You have nothing you can cook now.");
          return;
        }
        const bag = (h3.storage[food] || 0) > 0 ? h3.storage : state3.carried;
        const it = ITEMS[food];
        if (COOK_NEEDS_WATER.has(food)) useCookWater(state3);
        const how = useHeat(state3, 0.5);
        const risk = eatRisk(state3, food, true);
        const stage = stageLabel(state3, food);
        addItem(bag, food, -it.portion);
        addFood(state3, it.cal * it.portion / CAL_PER_FOOD_POINT);
        p.warmth = clamp3(p.warmth + 10, 0, 100);
        p.morale = clamp3(p.morale + 5 + cookMoraleBonus(state3), 0, 100);
        p.warmFedH = WARM_FED_HOURS;
        practice(state3, "cooking", 3);
        log(state3, `You cook a hot meal (${plainName(food).toLowerCase()}${stage && stage !== "Fresh" ? `, ${stage.toLowerCase()}` : ""}) ${how}. Warm and fed: you lose heat slower for ${WARM_FED_HOURS} h.`, "good");
        advanceTime(state3, 30);
        if (risk > 0 && chance(state3, risk)) {
          log(state3, "The food was bad. Your stomach turns.", "warn");
          startStomachBug(state3);
        }
        return;
      }
      case "add_wood": {
        const bag = (h3.storage.firewood || 0) > 0 ? h3.storage : state3.carried;
        addItem(bag, "firewood", -1);
        const lit = h3.fireHours > 0;
        const per = Math.round(fireHoursPerBundle(state3) * fireBonusFactor(state3) * 10) / 10;
        const where = built(state3, "wood_stove") ? "wood stove" : "fireplace";
        h3.fireHours += per;
        log(state3, lit ? `You put more wood on the fire (+${per} h).` : `You light a fire in the ${where}. One bundle burns for about ${per} hours.`, "good");
        advanceTime(state3, lit ? 5 : 15);
        practice(state3, "survival", lit ? 1 : 2);
        return;
      }
      case "run_generator": {
        const bag = (h3.storage.gas_can || 0) > 0 ? h3.storage : state3.carried;
        if (advanceTime(state3, 120, "work", { stopAtDanger: true }) || state3.dead) return;
        addItem(bag, "gas_can", -1);
        if (!chance(state3, gasStartChance(state3))) {
          log(state3, "You pull the cord again and again. The old gas will not start the engine. That gallon is no good now.", "warn");
          p.morale = clamp3(p.morale - 2, 0, 100);
          return;
        }
        const kwh = Math.min(GEN_KWH_PER_GAL, h3.batteryMax - h3.battery);
        h3.battery += kwh;
        log(state3, `You run the generator outside the back door, away from the windows. The battery gets +${kwh.toFixed(1)} kWh.`, "good");
        practice(state3, "tinkering", 1);
        return;
      }
      case "break_furniture":
        if (advanceTime(state3, 60, "heavy", { stopAtDanger: true }) || state3.dead) return;
        h3.furniture -= 1;
        addItem(h3.storage, "firewood", 1);
        log(state3, "You break up old furniture into firewood (+1 bundle). It is hard work.");
        practice(state3, "tinkering", 2);
        return;
      case "heater":
        h3.heaterOn = !h3.heaterOn;
        log(state3, h3.heaterOn ? "You turn on the electric space heater. It uses the battery fast (1.5 kWh per hour)." : "You turn off the electric heater.");
        advanceTime(state3, 1);
        return;
      case "dry_clothes":
        p.wet = false;
        p.wetness = 0;
        p.wetMinutes = 0;
        p.dryMinutes = 0;
        log(state3, "You change into dry clothes and hang the wet ones up.");
        advanceTime(state3, 10);
        return;
      case "fridge":
        h3.fridgeOpened = true;
        p.morale = clamp3(p.morale - 2, 0, 100);
        log(state3, "You open the fridge. Everything inside is rotten. You close it fast.", "warn");
        advanceTime(state3, 2);
        return;
      case "store_all":
        return storeAll(state3);
      case "feed_stray":
        return feedStray(state3);
      default:
    }
  }
  function anyFood(state3) {
    const all = { ...state3.home.storage };
    for (const [k, v2] of Object.entries(state3.carried)) all[k] = (all[k] || 0) + v2;
    return ["dog_food", "canned_food", "snacks", "peanut_butter", "formula"].find((f) => (all[f] || 0) > 0);
  }
  function feedStray(state3) {
    const d2 = state3.dog;
    const day = dayIndex(state3.time);
    const food = anyFood(state3);
    if (!food) {
      log(state3, "You have no food to give the dog.");
      return;
    }
    const bag = (state3.home.storage[food] || 0) > 0 ? state3.home.storage : state3.carried;
    addItem(bag, food, -ITEMS[food].portion);
    d2.feedDays.push(day);
    advanceTime(state3, 10);
    const days = new Set(d2.feedDays).size;
    if (days >= 3) {
      d2.stage = "joined";
      d2.food = 70;
      d2.bond = 30 + dogBondBonus(state3);
      log(state3, "The dog walks past you, into the house, and lies down near the fireplace. It stays.", "good");
      state3.pendingPrompt = "name_dog";
    } else if (days === 1) {
      log(state3, "You put food on the porch and go back inside. Later, the bowl is empty.", "story");
    } else {
      log(state3, "The dog eats while you watch from the door. It comes a little closer today.", "story");
    }
  }
  function feedDog(state3, id, bag) {
    const d2 = state3.dog;
    const it = ITEMS[id];
    addItem(bag, id, -it.portion);
    const points = it.kind === "dogfood" ? 100 : it.cal * it.portion / 10;
    d2.food = clamp3(d2.food + points, 0, 100);
    d2.bond = clamp3(d2.bond + 1, 0, 100);
    log(state3, `You feed ${d2.name}.`);
    advanceTime(state3, 5);
  }
  function nameDog(state3, name) {
    const clean = String(name || "").replace(/[^\p{L}\p{N} '-]/gu, "").trim().slice(0, 20) || "Dog";
    state3.dog.name = clean;
    state3.pendingPrompt = null;
    log(state3, `You call the dog ${clean}. ${clean} wags once.`, "good");
  }
  function playWithDog(state3) {
    const d2 = state3.dog;
    const p = state3.player;
    const day = dayIndex(state3.time);
    if (p.lastDogPlayDay === day) {
      log(state3, `${d2.name} is resting. You already played today.`);
      return;
    }
    p.lastDogPlayDay = day;
    d2.bond = clamp3(d2.bond + 2, 0, 100);
    p.morale = clamp3(p.morale + 3, 0, 100);
    log(state3, `You play with ${d2.name} for a while. For a moment, things feel normal.`, "good");
    advanceTime(state3, 20);
  }
  function toggleDogFollow(state3) {
    const d2 = state3.dog;
    d2.withPlayer = !d2.withPlayer;
    log(state3, d2.withPlayer ? `${d2.name} will come with you.` : `${d2.name} will stay home and guard the house.`);
  }
  function enterPlace(state3, place) {
    const ps = placeState(state3, place);
    const cat = CATEGORIES[place.cat];
    if (!ps.visited) {
      ps.visited = true;
      state3.stats.placesSearched += 1;
      log(state3, cat.entryText, "story");
      if (ps.emptyHint) log(state3, "Most shelves here are already empty. People took a lot in the first weeks.");
      if (cat.entryMorale) state3.player.morale = clamp3(state3.player.morale + cat.entryMorale, 0, 100);
    }
    if (cat.bodies && chance(state3, 0.5)) seeBody(state3, "There are bodies here, under sheets and in the chairs. You do not look long.");
  }
  function forceOpts(state3) {
    return has2(state3, "toolkit") ? { adv: ["tool kit"] } : {};
  }
  function forceEntry(state3) {
    const place = getPlace(state3.location.id);
    const ps = placeState(state3, place);
    if (has2(state3, "pry_bar")) {
      ps.unlocked = true;
      log(state3, "You open the locked door with the pry bar.");
      advanceTime(state3, 5, "work");
      return;
    }
    state3.player.energy = clamp3(state3.player.energy - 5, 0, 100);
    advanceTime(state3, 5, "heavy");
    if (check(state3, "Kick open the locked door", 12, forceBonus(state3), forceOpts(state3)).success) {
      ps.unlocked = true;
      log(state3, "The door breaks open.");
      practice(state3, "tinkering", 4);
    } else {
      practice(state3, "tinkering", 2);
      if (chance(state3, 0.3)) addInjury(state3, "sprain", { part: "ankle" });
    }
  }
  function openCounter(state3) {
    const place = getPlace(state3.location.id);
    const ps = placeState(state3, place);
    const lz2 = CATEGORIES[place.cat].lockedZone;
    if (has2(state3, "pry_bar")) {
      ps.counterOpen = true;
      log(state3, `You open the ${lz2.name} gate with the pry bar.`);
      advanceTime(state3, 5, "work");
      return;
    }
    advanceTime(state3, 10, "heavy");
    if (check(state3, `Force the ${lz2.name} gate`, lz2.dc, forceBonus(state3), forceOpts(state3)).success) {
      ps.counterOpen = true;
      log(state3, "The gate bends open.");
      practice(state3, "tinkering", 4);
    } else {
      practice(state3, "tinkering", 2);
      if (chance(state3, 0.25)) addInjury(state3, "small_cut");
    }
  }
  function searchMinutes(state3, base2, dark) {
    const p = state3.player;
    let m = base2 * searchTimeFactor(state3) * searchJobFactor(state3);
    if (dark && !hasLight(state3)) m *= 2;
    if (p.water < 25) m *= 1.25;
    m /= injuryFactor(state3, "hand");
    return m;
  }
  function dogExtra(state3) {
    return state3.dog.stage === "joined" && state3.dog.withPlayer && state3.dog.bond >= 50 ? 1 : 0;
  }
  function zoneInjuryCheck(state3) {
    let p = SEARCH_INJURY_CHANCE;
    if (environment(state3, "work").dark && !hasLight(state3)) p *= 2;
    if (state3.player.energy < 25) p *= 1.5;
    if (chance(state3, p)) {
      log(state3, "You slip on broken glass in the dark corner.", "warn");
      addInjury(state3, chance(state3, 0.8) ? "small_cut" : "sprain");
    }
  }
  function reportFound(state3, found, where) {
    const names = Object.entries(found).map(([id, q2]) => `${itemName(id)}${q2 > 1 ? " \xD7" + q2 : ""}`);
    if (names.length) log(state3, `You search the ${where}. You find: ${names.join(", ")}.`, "good");
    else log(state3, `You search the ${where}. You find nothing useful.`);
  }
  function zonesDoneList(ps, countKey = "zonesDone", listKey = "doneList") {
    if (!Array.isArray(ps[listKey])) ps[listKey] = Array.from({ length: ps[countKey] || 0 }, (_2, i) => i);
    return ps[listKey];
  }
  function nextZone(ps, counterIdx = -1) {
    const done = zonesDoneList(ps);
    for (let i = 0; i < ps.zones; i++) if (i !== counterIdx && !done.includes(i)) return i;
    if (counterIdx >= 0 && !done.includes(counterIdx)) return counterIdx;
    return -1;
  }
  function counterIndex(place, ps) {
    return CATEGORIES[place.cat].lockedZone ? ps.zones - 1 : -1;
  }
  function zoneCtx(state3) {
    const loc = state3.location;
    if (loc.kind === "place") {
      const place = getPlace(loc.id);
      const ps = placeState(state3, place);
      return { holder: ps, key: place.id, catId: place.cat, stock: ps.stock, zones: ps.zones, counterIdx: counterIndex(place, ps), house: false, place };
    }
    if (loc.kind === "house") {
      const hs = state3.houses[loc.id];
      return { holder: hs, key: loc.id, catId: "house", stock: CATEGORIES.house.stock, zones: houseRooms(hs).length, counterIdx: -1, house: true, rooms: houseRooms(hs) };
    }
    return null;
  }
  function doneListOf(ctx) {
    return ctx.house ? zonesDoneList(ctx.holder, "roomsDone", "doneList") : zonesDoneList(ctx.holder);
  }
  function markZoneDone(ctx, zone) {
    const done = doneListOf(ctx);
    if (done.includes(zone)) return;
    done.push(zone);
    if (ctx.house) ctx.holder.roomsDone = done.length;
    else ctx.holder.zonesDone = done.length;
  }
  function zoneItemList(state3, ctx, zone) {
    const h3 = ctx.holder;
    if (!h3.zoneItems) h3.zoneItems = {};
    if (!h3.taken) h3.taken = [];
    if (!h3.zoneItems[zone]) {
      const found = rollZone(state3, ctx.key, ctx.catId, ctx.stock, zone, dogExtra(state3), ctx.house ? ctx.rooms?.[zone] : void 0);
      if (zone === ctx.counterIdx) found.antibiotics = (found.antibiotics || 0) + (ctx.stock > 0.2 ? 1 : 0);
      const list = [];
      for (const [item, q2] of Object.entries(found)) for (let i = 0; i < q2; i++) list.push({ pid: `z${zone}i${list.length}`, item });
      h3.zoneItems[zone] = list;
    }
    return h3.zoneItems[zone];
  }
  function buildingItems(state3) {
    const ctx = zoneCtx(state3);
    if (!ctx) return [];
    const done = doneListOf(ctx);
    const out = [];
    for (let z2 = 0; z2 < ctx.zones; z2++) {
      if (done.includes(z2) && !(ctx.holder.zoneItems && ctx.holder.zoneItems[z2])) continue;
      for (const it of zoneItemList(state3, ctx, z2)) if (!ctx.holder.taken.includes(it.pid)) out.push({ ...it, zone: z2 });
    }
    return out;
  }
  function zoneLeft(ctx, zone) {
    const list = ctx.holder.zoneItems && ctx.holder.zoneItems[zone] || [];
    return list.filter((it) => !ctx.holder.taken.includes(it.pid));
  }
  function touchZone(state3, ctx, zone) {
    const h3 = ctx.holder;
    if (!h3.touched) h3.touched = [];
    if (h3.touched.includes(zone)) return;
    h3.touched.push(zone);
    zoneInjuryCheck(state3);
    if (ctx.catId === "supermarket" && h3.touched.length === 1) {
      state3.player.morale = clamp3(state3.player.morale - 3, 0, 100);
      log(state3, "The fresh food section is black and rotten. Rats run under the shelves.", "warn");
    }
  }
  var PICKUP_MINUTES = 1;
  function pickUp(state3, pid) {
    const ctx = zoneCtx(state3);
    if (!ctx) return false;
    const zone = Number(String(pid).slice(1).split("i")[0]);
    if (ctx.place && !ctx.holder.unlocked) return false;
    if (zone === ctx.counterIdx && !ctx.holder.counterOpen) {
      log(state3, "It is behind the locked counter gate. Open the gate first.", "warn");
      return false;
    }
    const it = zoneItemList(state3, ctx, zone).find((x2) => x2.pid === pid);
    if (!it || ctx.holder.taken.includes(pid)) return false;
    const wearIt = it.item === "backpack" && !wearsPack(state3);
    if (!wearIt && roomFor(state3, it.item, 1) < 1) {
      log(state3, `No room in your pack for the ${itemName(it.item).toLowerCase()}.`, "warn");
      return false;
    }
    const env = environment(state3, "work");
    advanceTime(state3, PICKUP_MINUTES * (env.dark && !hasLight(state3) ? 2 : 1), "work");
    if (state3.dead) return true;
    touchZone(state3, ctx, zone);
    ctx.holder.taken.push(pid);
    if (wearIt) {
      putOn(state3.player, "backpack");
      log(state3, "You put the backpack on. Your pack grid is much bigger now.", "good");
    } else {
      addItem(state3.carried, it.item, 1);
      log(state3, `You take: ${itemName(it.item)}.`);
    }
    practice(state3, "scavenging", SCAV_XP);
    if (!zoneLeft(ctx, zone).length && !doneListOf(ctx).includes(zone)) {
      markZoneDone(ctx, zone);
      state3.stats.zonesSearched += 1;
    }
    return true;
  }
  function seeZone(state3, zone) {
    const ctx = zoneCtx(state3);
    if (!ctx || doneListOf(ctx).includes(zone)) return;
    if (zone === ctx.counterIdx && !ctx.holder.counterOpen) return;
    zoneItemList(state3, ctx, zone);
    if (!zoneLeft(ctx, zone).length) {
      markZoneDone(ctx, zone);
      state3.stats.zonesSearched += 1;
      log(state3, `The ${ctx.house ? ctx.rooms[zone] : `${CATEGORIES[ctx.catId].zoneName} ${zone + 1}`} is empty. Nothing useful is left.`);
    }
  }
  var CONTAINER_MINUTES = 1;
  function openContainer(state3, cid) {
    const ctx = zoneCtx(state3);
    if (!ctx || typeof cid !== "string" || !/^c\d+$/.test(cid)) return false;
    const h3 = ctx.holder;
    h3.opened || (h3.opened = []);
    if (h3.opened.includes(cid)) return false;
    const env = environment(state3, "work");
    advanceTime(state3, CONTAINER_MINUTES * (env.dark && !hasLight(state3) ? 2 : 1), "work");
    if (state3.dead) return true;
    h3.opened.push(cid);
    log(state3, "You open it and look inside.");
    practice(state3, "scavenging", SCAV_XP);
    return true;
  }
  function openedContainers(state3) {
    const ctx = zoneCtx(state3);
    return ctx ? (ctx.holder.opened || []).slice() : [];
  }
  function searchZone(state3, index) {
    const ctx = zoneCtx(state3);
    if (!ctx || ctx.house) return false;
    const { holder: ps, place } = ctx;
    const cat = CATEGORIES[place.cat];
    if (!ps.unlocked) return false;
    const cIdx = ctx.counterIdx;
    const done = zonesDoneList(ps);
    const zone = index == null ? nextZone(ps, cIdx) : Number(index);
    if (!(zone >= 0 && zone < ps.zones) || done.includes(zone)) return false;
    const counterZone = zone === cIdx;
    if (counterZone && !ps.counterOpen) return false;
    const env = environment(state3, "work");
    advanceTime(state3, searchMinutes(state3, cat.zoneMinutes, env.dark), "work");
    if (state3.dead) return true;
    zoneItemList(state3, ctx, zone);
    touchZone(state3, ctx, zone);
    const found = {};
    for (const it of zoneLeft(ctx, zone)) {
      ps.taken.push(it.pid);
      found[it.item] = (found[it.item] || 0) + 1;
    }
    markZoneDone(ctx, zone);
    state3.stats.zonesSearched += 1;
    for (const [id, q2] of Object.entries(found)) addItem(ps.leftovers, id, q2);
    practice(state3, "scavenging", 2 * SCAV_XP);
    reportFound(state3, found, counterZone ? lz(cat) : `${cat.zoneName} ${zone + 1} (${ps.zonesDone} of ${ps.zones} done)`);
    state3.lastFound = found;
    return true;
  }
  var lz = (cat) => cat.lockedZone.name;
  var INSIDE_M_PER_MIN = 60;
  function walkInside(state3, meters) {
    const m = Number(meters);
    if (!(m > 0)) return;
    advanceTime(state3, m / INSIDE_M_PER_MIN, "work");
  }
  function toggleFlashlight(state3) {
    const p = state3.player;
    if (!(state3.carried.flashlight || 0)) {
      log(state3, "You have no flashlight.");
      return;
    }
    p.lightOff = !p.lightOff;
    if (!p.lightOff && p.lightHours <= 0) log(state3, "You switch on the flashlight. Nothing. The batteries are empty.", "warn");
    else log(state3, p.lightOff ? "You switch off the flashlight to save the batteries." : "You switch on the flashlight.");
  }
  function quickChoice(state3, slot) {
    const c = state3.carried;
    const p = state3.player;
    const haveAny = (ids) => ids.find((id) => (c[id] || 0) > 0);
    if (slot === "med") {
      const open = p.injuries.some((i) => !i.bandaged);
      if (open && haveAny(["first_aid"])) return { id: "first_aid", verb: "med" };
      if (p.illness.infection && p.illness.infection.abxH == null && haveAny(["antibiotics"])) return { id: "antibiotics", verb: "med" };
      if (p.illness.stomachH > 0 && haveAny(["ors"])) return { id: "ors", verb: "med" };
      if ((p.injuries.length || p.health < 60) && !(p.painH > 0) && haveAny(["pain_pills"])) return { id: "pain_pills", verb: "med" };
      if (!haveAny(["first_aid", "antibiotics", "ors", "pain_pills"])) return { why: "You carry no medical items." };
      return { why: "You do not need medicine now." };
    }
    if (slot === "food") {
      const drink = haveAny(["water_bottle", "saline"]);
      const food = haveAny(["snacks", "peanut_butter", "canned_food", "formula"]);
      if (!drink && !food) return { why: "You carry no food or water you can use now." };
      const wantDrink = drink && (!food || p.water <= p.food);
      if (wantDrink) return { id: drink, verb: "drink" };
      return { id: food, verb: "eat" };
    }
    if (slot === "utility") {
      if (!(c.flashlight || 0)) return { why: "You have no flashlight." };
      if (!(c.batteries || 0)) return { why: "You carry no batteries." };
      if (p.lightHours > 9) return { why: "The flashlight batteries are still good." };
      return { id: "batteries", verb: "batteries" };
    }
    return { why: "Nothing for this key yet." };
  }
  function areaKey(state3) {
    return state3.location.kind === "place" ? state3.location.id : "home";
  }
  function nearbyHousesLeft(state3) {
    return 12 - (state3.houseAreas[areaKey(state3)] || 0);
  }
  function enterNearbyHouse(state3) {
    const key = areaKey(state3);
    const n = (state3.houseAreas[key] || 0) + 1;
    state3.houseAreas[key] = n;
    const id = `${key}#${n}`;
    const near = key === "home" ? "on your street" : `near ${getPlace(key)?.name || "here"}`;
    const label = `House ${n} ${near}`;
    newHouse(state3, id);
    const from = state3.pos;
    const ang = randInt(state3, 0, 359) * Math.PI / 180;
    const meters = randInt(state3, 80, 250);
    const pos = {
      lat: from.lat + meters * Math.sin(ang) / 111320,
      lon: from.lon + meters * Math.cos(ang) / (111320 * Math.cos(from.lat * Math.PI / 180))
    };
    enterHouse(state3, id, label, pos, { walkText: `You walk to a house ${near}`, newId: id });
  }
  function houseRooms(hs) {
    return hs && Array.isArray(hs.rooms) && hs.rooms.length ? hs.rooms : HOUSE_ROOMS;
  }
  function cleanRooms(rooms) {
    if (!Array.isArray(rooms) || rooms.length < 3 || rooms.length > 12) return null;
    if (!rooms.every((r) => typeof r === "string" && r.trim())) return null;
    return rooms.map((r) => r.trim().slice(0, 30));
  }
  function newHouse(state3, id) {
    const r = randInt(state3, 0, 999) / 1e3;
    state3.houses[id] = { roomsDone: 0, leftovers: {}, body: r < 0.6 };
    return state3.houses[id];
  }
  function enterHouse(state3, id, label, pos, opts = {}) {
    const first = !state3.houses[id] || id === opts.newId;
    const hs = state3.houses[id] || newHouse(state3, id);
    if (first && !hs.rooms) {
      const rooms = cleanRooms(opts.rooms);
      if (rooms) hs.rooms = rooms;
    }
    const parent = { ...state3.location, pos: { ...state3.pos } };
    if (pos) {
      hs.pos = { ...pos };
      state3.pos = { ...pos };
    }
    advanceTime(state3, opts.walkMinutes ?? 5, "walk");
    if (opts.walkText) log(state3, endDot(opts.walkText));
    if (!first) {
      state3.location = { kind: "house", id, label, parent };
      log(state3, "You go back into the house.");
      return;
    }
    if (opts.unlocked) {
    } else if (chance(state3, 0.7)) {
      if (has2(state3, "pry_bar")) {
        log(state3, "The door is locked. You open it with the pry bar.");
        advanceTime(state3, 5, "work");
      } else if (chance(state3, 0.1)) {
        log(state3, "The door is locked, but you find a spare key under a flower pot.");
        advanceTime(state3, 2);
      } else {
        state3.player.energy = clamp3(state3.player.energy - 5, 0, 100);
        if (!check(state3, "Kick open the locked door", 12, forceBonus(state3), forceOpts(state3)).success) {
          log(state3, "The door holds. You break a window and climb in.");
          if (chance(state3, 0.25)) addInjury(state3, "small_cut");
        }
        advanceTime(state3, 5, "heavy");
      }
    } else {
      log(state3, "The door is not locked.");
    }
    state3.stats.housesSearched += 1;
    state3.location = { kind: "house", id, label, parent };
    const hn = state3.stats.housesSearched;
    if (hs.body) seeBody(state3, BODY_LINES[hn % BODY_LINES.length]);
    else log(state3, EMPTY_LINES[hn % EMPTY_LINES.length]);
  }
  var BODY_LINES = [
    "Someone is in the bedroom. You close the door.",
    "Someone lies under a blanket on the couch. You do not look long.",
    "A door upstairs is shut, and the air is bad. You leave it shut."
  ];
  var EMPTY_LINES = [
    "The house is empty and cold. A family lived here.",
    "The house is quiet. Dust covers the table.",
    "Coats still hang by the door. Nobody is here.",
    "The rooms are cold and dark. The clocks have stopped.",
    "Toys lie on the floor. The house is empty."
  ];
  function searchRoom(state3, index) {
    const ctx = zoneCtx(state3);
    if (!ctx || !ctx.house) return false;
    const hs = ctx.holder;
    const done = doneListOf(ctx);
    const rooms = ctx.rooms;
    const room = index == null ? rooms.findIndex((_2, i) => !done.includes(i)) : Number(index);
    if (!(room >= 0 && room < rooms.length) || done.includes(room)) return false;
    const env = environment(state3, "work");
    advanceTime(state3, searchMinutes(state3, CATEGORIES.house.zoneMinutes, env.dark), "work");
    if (state3.dead) return true;
    zoneItemList(state3, ctx, room);
    touchZone(state3, ctx, room);
    const found = {};
    for (const it of zoneLeft(ctx, room)) {
      hs.taken.push(it.pid);
      found[it.item] = (found[it.item] || 0) + 1;
    }
    markZoneDone(ctx, room);
    state3.stats.zonesSearched += 1;
    for (const [id, q2] of Object.entries(found)) addItem(hs.leftovers, id, q2);
    practice(state3, "scavenging", 2 * SCAV_XP);
    reportFound(state3, found, rooms[room]);
    state3.lastFound = found;
    return true;
  }
  function leaveHouse(state3) {
    const parent = state3.location.parent;
    state3.location = { kind: parent.kind, ...parent.id ? { id: parent.id } : {} };
    state3.pos = { ...parent.pos };
    log(state3, "You walk back.");
    advanceTime(state3, 5, "walk");
  }
  function goToPlace(state3, placeId) {
    const place = getPlace(placeId);
    if (!place) return;
    const ok = travel(state3, place, place.name);
    if (!ok) return;
    state3.location = { kind: "place", id: placeId };
    log(state3, endDot(`You arrive at ${place.name}`), "travel");
    enterPlace(state3, place);
  }
  function goHome(state3) {
    const ok = travel(state3, homeOf(state3), "home");
    if (!ok) return;
    state3.location = { kind: "home" };
    log(state3, "You are home. You lock the door behind you.", "travel");
  }
  function listActions(state3) {
    const loc = state3.location;
    const p = state3.player;
    const h3 = state3.home;
    const acts = [];
    const add = (id, label, opts = {}) => acts.push({ id, label, ...opts });
    if (loc.kind === "home") {
      add("drink_tank", "Drink from the water heater tank", { disabled: h3.tankGal < 0.25 && "The tank is empty", note: `${h3.tankGal.toFixed(1)} gal left` });
      if (h3.safeGal >= 0.25) add("drink_safe", "Drink boiled water", { note: `${h3.safeGal.toFixed(1)} gal` });
      add("fill_jug", "Fill a 1 gal jug to carry", { disabled: h3.safeGal < 1 && h3.tankGal < 1 && "No clean water" });
      if (tapRuns(state3)) add("collect_tap", "Collect tap water (2 gal, unsafe)");
      if (h3.toiletGal > 0) add("collect_toilet", "Take water from the toilet tanks");
      if (h3.rawGal > 0) {
        add("boil", "Boil 1 gal of water", { disabled: !canHeat(state3, 0.4) && "Light a fire or charge the battery", note: `${h3.rawGal.toFixed(1)} gal unsafe` });
        if (built(state3, "filter_station")) add("filter_water", "Filter 2 gal of water (no fuel)", { note: "10 min" });
        if (has2(state3, "water_tablets")) add("purify", "Purify 1 gal with a tablet (no fuel)", { note: "30 min" });
        add("drink_raw", "Drink water without boiling", { note: `${Math.round(RAW_WATER_SICK * 100)}% stomach bug`, risk: true });
      }
      const fuel = (h3.storage.firewood || 0) + (state3.carried.firewood || 0);
      add("add_wood", h3.fireHours > 0 ? "Add wood to the fire" : `Light a fire in the ${built(state3, "wood_stove") ? "wood stove" : "fireplace"}`, { disabled: fuel < 1 && "No firewood", note: `${fuel} bundles` });
      if (has2(state3, "generator")) {
        const gas = (h3.storage.gas_can || 0) + (state3.carried.gas_can || 0);
        const startP = gasStartChance(state3);
        add("run_generator", "Run the generator to charge the battery (2 h)", { disabled: gas < 1 && "No gas" || h3.batteryMax - h3.battery < 0.1 && "Battery is full", note: `${gas} gal${startP < 0.99 ? ` \xB7 old gas: ${Math.round(startP * 100)}% it starts` : ""}`, risk: startP < 0.99 });
      }
      add("walk_in", "Walk around your home (first person)", { note: "see what you built" });
      add("walk_out", "Step outside (3D streets)", { note: "walk the real streets near home" });
      if (h3.furniture > 0) add("break_furniture", "Break furniture for firewood (1 h)", { note: `${h3.furniture} left` });
      add("heater", h3.heaterOn ? "Turn off the electric heater" : "Turn on the electric heater", { disabled: !h3.heaterOn && h3.battery < 1 && "Battery too low" });
      const cookId = cookPick(state3);
      const food = !!cookId;
      const onlyDry = !food && COOK_ORDER().some((f) => (h3.storage[f] || 0) > 0 || (state3.carried[f] || 0) > 0);
      const cr = cookId ? eatRisk(state3, cookId, true) : 0;
      add("cook", "Cook a hot meal", { note: cookId ? `${itemName(cookId).toLowerCase()}${cr ? ` \xB7 ${Math.round(cr * 100)}% food poisoning` : ""} \xB7 warm and fed ${WARM_FED_HOURS} h` : void 0, risk: cr > 0, disabled: onlyDry && "Need water to cook" || !food && "No food to cook" || !canHeat(state3, 0.5) && "Light a fire or charge the battery" });
      if (p.wet) add("dry_clothes", "Change into dry clothes");
      if (!h3.fridgeOpened) add("fridge", "Open the fridge");
      if (Object.keys(state3.carried).some((k) => k !== "backpack" && k !== "flashlight")) add("store_all", "Put away everything you carry");
      if (state3.dog.stage === "visiting") {
        const fedToday = state3.dog.feedDays.includes(dayIndex(state3.time));
        const night = isNight(state3.time);
        add("feed_stray", "Leave food outside for the dog", { disabled: fedToday && "You fed it today" || night && "The dog comes only in the day" || !anyFood(state3) && "You have no food to give" });
      }
      add("house", "Search a house on your street", { disabled: nearbyHousesLeft(state3) <= 0 && "No more houses near here" });
    }
    if (loc.kind === "place") {
      const place = getPlace(loc.id);
      const cat = CATEGORIES[place.cat];
      const ps = placeState(state3, place);
      if (!ps.unlocked) add("force", "Force the locked door", { note: has2(state3, "pry_bar") ? "pry bar: sure to work" : `${oddsText(odds(state3, 12, forceBonus(state3), forceOpts(state3)))} \xB7 fail: 30% sprain`, risk: !has2(state3, "pry_bar") });
      else if (ps.zonesDone < ps.zones) {
        if (nextZone(ps, counterIndex(place, ps)) === counterIndex(place, ps) && !ps.counterOpen) {
          add("counter", `Open the ${cat.lockedZone.name}`, { note: has2(state3, "pry_bar") ? "pry bar: sure to work" : `${oddsText(odds(state3, cat.lockedZone.dc, forceBonus(state3), forceOpts(state3)))} \xB7 fail: 25% cut`, risk: !has2(state3, "pry_bar") });
        } else {
          const env = environment(state3, "work");
          const min = searchMinutes(state3, cat.zoneMinutes, env.dark);
          add("search", `Search the next ${cat.zoneName}`, { note: `${ps.zonesDone}/${ps.zones} done \xB7 ${formatDuration(min)}${env.dark && !hasLight(state3) ? " (dark, no light)" : ""}` });
        }
      } else add("search", "Nothing left to search", { disabled: "You searched all of it" });
      if (ps.unlocked) add("walk_in", "Walk inside (first person)", { note: "look for loot yourself" });
      add("house", "Search a house nearby", { disabled: nearbyHousesLeft(state3) <= 0 && "No more houses near here" });
      add("go_home", "Walk home");
    }
    if (loc.kind === "house") {
      const hs = state3.houses[loc.id];
      const rooms = houseRooms(hs);
      const nextRoom = rooms.findIndex((_2, i) => !zonesDoneList(hs, "roomsDone", "doneList").includes(i));
      if (nextRoom >= 0) add("room", `Search the ${rooms[nextRoom]}`, { note: `${hs.roomsDone}/${rooms.length} rooms` });
      else add("room", "All rooms searched", { disabled: "Nothing left" });
      add("walk_in", "Walk inside (first person)", { note: "look for loot yourself" });
      add("leave_house", "Leave the house");
    }
    if (loc.kind === "car") {
      const c = carHere(state3) || {};
      const hasAny2 = (ids) => ids.some((t) => has2(state3, t));
      add("car_search", c.searched ? "Glovebox and trunk: searched" : `Search the glovebox and trunk (${CAR_SEARCH_MIN} min)`, { disabled: c.searched && "Done" });
      add("car_siphon", c.siphoned ? "Gas tank: done" : `Siphon gas (${SIPHON_MIN} min)`, { disabled: c.siphoned && "Done" || !hasAny2(SIPHON_TOOLS) && "You need a garden hose or pipe and fittings", note: c.siphoned ? void 0 : "many tanks are dry" });
      add("car_battery", c.battery ? "Battery: taken" : `Take the 12 V battery (${BATTERY_MIN} min, 35 lb)`, { disabled: c.battery && "Done" || !hasAny2(WRENCH_TOOLS) && "You need a tool kit or multitool", note: c.battery ? void 0 : "adds storage to the home battery" });
      add("car_wire", c.wire ? "Wire and mirror: taken" : `Take wire and the mirror (${WIRE_MIN} min)`, { disabled: c.wire && "Done" || !hasAny2(["toolkit", "multitool", "knife"]) && "You need a knife or a tool" });
      add("walk_out", "Back to the street (3D)", { note: "walk on from the car" });
      add("go_home", "Walk home");
    }
    if (loc.kind === "street") {
      add("walk_out", "Walk the streets (3D)", { note: "time passes as you walk" });
      add("go_home", "Walk home");
    }
    if (loc.kind === "wild") {
      const spot = spotHere(state3);
      if (spot?.kind === "fish") {
        const why = canFish(state3);
        add("fish", `Fish from the bank (${FISH_MINUTES / 60} h)`, { disabled: why, note: why ? void 0 : oddsText(fishOdds(state3)) });
      }
      if (spot?.kind === "hunt") {
        const methods = huntMethods(state3);
        if (!methods.length) add("hunt_bow", `Hunt (${HUNT_MINUTES / 60} h)`, { disabled: "You need a bow and arrows, or a rifle and rounds" });
        for (const m of methods) {
          const o = huntOdds(state3, m);
          const why = canHunt(state3, m);
          add(`hunt_${m}`, `Hunt with the ${m} (${HUNT_MINUTES / 60} h)`, { disabled: why, note: `${o.find}% find game \xB7 ${o.shot.pct}% hit a ${o.animal}${m === "rifle" ? " \xB7 loud" : ""}${isScared(state3) ? " \xB7 game is wary" : ""}`, risk: m === "rifle" });
        }
        const w2 = state3.wild?.snares?.[spot.id];
        if (w2 != null) {
          const hours = (state3.time - w2) / 60;
          add("check_snare", "Check your snares", { disabled: hours < 12 && `Set ${Math.floor(hours)} h ago: wait for 12 h`, note: `set ${Math.floor(hours)} h ago` });
          add("take_snare", "Take up your snares");
        } else if (spot.game?.includes("rabbit")) {
          const why = canSetSnare(state3);
          add("set_snare", "Set snares for rabbits (30 min)", { disabled: why, note: why ? void 0 : "check after a night" });
        }
      }
      add("go_home", "Walk home");
    }
    add("rest", "Rest 1 hour");
    add("sleep", state3.location.kind === "home" ? `Sleep ${sleepWhere(state3)}\u2026` : state3.location.kind === "wild" ? "Sleep here on the ground\u2026" : state3.location.kind === "car" ? "Sleep in the car\u2026" : state3.location.kind === "street" ? "Sleep here by a wall\u2026" : "Sleep here on the floor\u2026");
    if (state3.dog.stage === "joined") {
      add("play_dog", `Play with ${state3.dog.name}`);
      if (state3.dog.sick) {
        const why = canTreatDog(state3);
        add("treat_dog", `Treat ${state3.dog.name} (antibiotics)`, { disabled: why, note: why ? void 0 : "1 course of antibiotics" });
      }
      if (loc.kind === "home") add("dog_follow", state3.dog.withPlayer ? `${state3.dog.name}: stay home` : `${state3.dog.name}: come with me`);
    }
    return acts;
  }
  function takeOffSlot(state3, slot) {
    if (slot === "back" && state3.player.worn?.back && !canTakeOffPack(state3)) {
      log(state3, "Your things will not fit in your pockets. Put some down before you take off the backpack.", "warn");
      return false;
    }
    const old = takeOff(state3.player, slot);
    if (!old) return false;
    addItem(state3.carried, old, 1);
    log(state3, `You take off the ${itemName(old).toLowerCase()}.`);
    advanceTime(state3, 2);
    return true;
  }
  function doAction(state3, id, arg) {
    if (state3.dead) return;
    switch (id) {
      case "rest":
        return rest(state3, 1);
      case "sleep":
        return sleep(state3, Number(arg) || 8);
      case "search":
        return searchZone(state3, arg);
      case "force":
        return forceEntry(state3);
      case "counter":
        return openCounter(state3);
      case "house":
        return enterNearbyHouse(state3);
      case "room":
        return searchRoom(state3, arg);
      case "walk_inside":
        return walkInside(state3, arg);
      // Garden and heat (engine garden.js and home.js rules; the time cost is here).
      case "garden_plant":
        if (state3.location.kind === "home" && plant(state3, String(arg))) advanceTime(state3, 30, "work");
        return;
      case "garden_water":
        if (state3.location.kind === "home" && waterGarden(state3) > 0) advanceTime(state3, 15, "work");
        return;
      case "garden_harvest":
        if (state3.location.kind === "home" && Object.keys(harvest(state3)).length) advanceTime(state3, 30, "work");
        return;
      case "sleep_spot":
        if (setSleepSpot(state3, String(arg))) log(state3, arg === "living" ? "You will sleep by the fire." : "You will sleep in the bedroom.");
        return;
      case "board_window": {
        if (state3.location.kind !== "home") return;
        const bag = (state3.home.storage.scrap_wood || 0) > 0 ? state3.home.storage : (state3.carried.scrap_wood || 0) > 0 ? state3.carried : null;
        if (!bag) {
          log(state3, "You need scrap wood to board up a window.");
          return;
        }
        if (!boardWindow(state3, String(arg))) return;
        addItem(bag, "scrap_wood", -1);
        log(state3, "You nail scrap wood over the broken window. Less cold gets in.", "good");
        advanceTime(state3, 30, "work");
        return;
      }
      case "door": {
        const [room, closed] = String(arg).split(":");
        if (state3.location.kind === "home" && setDoor(state3, room, closed === "1")) {
          log(state3, closed === "1" ? "You close the door." : "You open the door.");
          advanceTime(state3, 1);
        }
        return;
      }
      case "flashlight":
        return toggleFlashlight(state3);
      case "pickup":
        return pickUp(state3, arg);
      case "see_zone":
        return seeZone(state3, Number(arg));
      case "open_container":
        return openContainer(state3, String(arg));
      case "take_off":
        return takeOffSlot(state3, String(arg));
      case "leave_house":
        return leaveHouse(state3);
      case "go_home":
        return goHome(state3);
      case "go_place":
        return goToPlace(state3, arg);
      case "go_spot":
        return goToSpot(state3, arg);
      case "treat_dog": {
        const ok = treatDog(state3);
        if (ok) advanceTime(state3, 10);
        return;
      }
      case "go_car": {
        const [cid, la, lo] = String(arg).split("|");
        return goToCar(state3, cid, Number(la), Number(lo));
      }
      case "car_search":
        return searchCar(state3);
      case "car_siphon":
        return siphonGas(state3);
      case "car_battery":
        return takeCarBattery(state3);
      case "car_wire":
        return stripCarWire(state3);
      case "fish":
        return fish(state3);
      case "hunt_bow":
        return hunt(state3, "bow");
      case "hunt_rifle":
        return hunt(state3, "rifle");
      case "set_snare":
        return setSnare(state3);
      case "check_snare":
        return checkSnare(state3);
      case "take_snare":
        return takeUpSnare(state3);
      case "play_dog":
        return playWithDog(state3);
      case "dog_follow":
        return toggleDogFollow(state3);
      case "build":
        return workOnProject(state3, arg);
      default:
        return homeAction(state3, id);
    }
  }

  // src/engine/interior.js
  var T = 0.2;
  var HALL = {
    supermarket: { len: 18, front: 6, fixture: "shelf" },
    hardware: { len: 18, front: 5, fixture: "rack" },
    pharmacy: { len: 9, front: 5, fixture: "shelf" },
    outdoor: { len: 10, front: 5, fixture: "clothes" },
    convenience: { len: 6, front: 4, fixture: "shelf" },
    gas: { len: 5, front: 4, fixture: "shelf" }
  };
  var HOUSE_FURNITURE = {
    kitchen: ["counter", "fridge", "table"],
    "living room": ["sofa", "table", "cabinet"],
    bedroom: ["bed", "dresser"],
    bathroom: ["tub", "cabinet"],
    "second bedroom": ["bed", "dresser"],
    garage: ["rack", "bench"]
  };
  function buildInterior(cat, key, zones, opts = {}) {
    const r = mulberry32(hashString(`interior:${key}`));
    const plan = HALL[cat] ? hallPlan(cat, zones, r) : roomsPlan(cat, zones, r, opts);
    plan.cat = cat;
    plan.dark = !!CATEGORIES[cat]?.dark;
    addDebris(plan, r);
    plan.exposed = exposure(cat, key, plan);
    return plan;
  }
  var EXPOSED_CHANCE = { house: 0.12, hardware: 0.15, fire: 0.1 };
  function exposure(cat, key, plan) {
    const r = mulberry32(hashString(`exposed:${key}`));
    if (r() >= (EXPOSED_CHANCE[cat] ?? 0.1)) return null;
    const { w: w2, d: d2 } = plan.size;
    if (r() < 0.6) return { kind: "window", x: (r() - 0.5) * w2 * 0.6, z: -0.2 };
    return { kind: "roof", x: (r() - 0.5) * w2 * 0.4, z: -d2 * (0.35 + r() * 0.4), w: 1.6 + r() * 1.4, d: 1.4 + r() * 1.2 };
  }
  function wallBox(x1, z1, x2, z2) {
    return { x: (x1 + x2) / 2, z: (z1 + z2) / 2, w: Math.max(T, Math.abs(x2 - x1)), d: Math.max(T, Math.abs(z2 - z1)) };
  }
  function outerWalls(W, D3) {
    const h3 = W / 2;
    return [
      wallBox(-h3, 0, -1, 0),
      wallBox(1, 0, h3, 0),
      // front, with door gap
      wallBox(-h3, -D3, h3, -D3),
      // back
      wallBox(-h3, 0, -h3, -D3),
      wallBox(h3, 0, h3, -D3)
      // sides
    ];
  }
  function hallPlan(cat, zones, r) {
    const cfg = HALL[cat];
    const counter = !!CATEGORIES[cat].lockedZone;
    const aisles = counter ? zones - 1 : zones;
    const AISLE = 2.4;
    const SHELF = 1;
    const W = Math.max(8, aisles * AISLE + (aisles + 1) * SHELF + 6);
    const back = counter ? 5 : 3;
    const D3 = cfg.front + cfg.len + back;
    const plan = { kind: "hall", size: { w: W, d: D3, h: cat === "convenience" || cat === "gas" ? 3 : 5 }, walls: outerWalls(W, D3), fixtures: [], spots: [], bodies: [], debris: [] };
    const rowZ = -(cfg.front + cfg.len / 2);
    const total = aisles * AISLE + (aisles + 1) * SHELF;
    const mid = Math.floor((aisles - 1) / 2);
    let x2 = -(mid * (SHELF + AISLE) + SHELF + AISLE / 2);
    for (let i = 0; i <= aisles; i++) {
      const cx = x2 + SHELF / 2;
      const tipped = cat !== "gas" && cat !== "convenience" && r() < 0.08;
      plan.fixtures.push({ type: cfg.fixture, x: cx, z: rowZ, w: SHELF, d: cfg.len, h: cfg.fixture === "clothes" ? 1.5 : 2, leftZone: i - 1 >= 0 ? i - 1 : null, rightZone: i < aisles ? i : null, tipped, solid: true });
      if (cfg.fixture === "shelf" && !tipped) plan.fixtures.push({ type: "endcap", x: cx, z: rowZ + cfg.len / 2 + 0.28, w: SHELF, d: 0.55, h: 1.7, solid: true });
      if (i < aisles) {
        const ax = cx + SHELF / 2 + AISLE / 2;
        plan.spots.push({ zone: i, x: ax, z: rowZ, label: `${CATEGORIES[cat].zoneName} ${i + 1}`, area: { x1: ax - AISLE / 2, x2: ax + AISLE / 2, z1: rowZ - cfg.len / 2 - 0.5, z2: rowZ + cfg.len / 2 + 0.5 } });
      }
      x2 += SHELF + AISLE;
    }
    const nReg = Math.max(1, Math.min(4, Math.floor(W / 6)));
    for (let i = 0; i < nReg; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const k = Math.floor(i / 2);
      plan.fixtures.push({ type: "checkout", x: side * (2.6 + k * 2.6), z: -cfg.front / 2, w: 0.9, d: 2.2, h: 1, solid: true });
    }
    if (cat === "supermarket") {
      plan.fixtures.push({ type: "coolers", x: 0, z: -D3 + 0.7, w: W - 2, d: 1, h: 2.1, solid: true });
      for (let i = 0; i < 3; i++) plan.debris.push({ kind: "cart", x: (r() - 0.5) * (W - 3), z: -1.5 - r() * (cfg.front - 2.5), rot: r() * 6.28 });
    }
    if (counter) {
      const lz2 = CATEGORIES[cat].lockedZone;
      const cz = -D3 + 2.2;
      plan.fixtures.push({ type: "rx_counter", x: 0, z: cz, w: W - 4, d: 0.9, h: 1.1, solid: true });
      plan.fixtures.push({ type: "gate", x: 0, z: cz + 0.6, w: W - 4, d: 0.1, h: 2.6, zone: zones - 1, solid: false });
      plan.spots.push({ zone: zones - 1, x: 0, z: cz + 1.4, label: lz2.name, counter: true });
    }
    plan.exit = { x: 0, z: 0.6 };
    plan.start = { x: 0, z: -1.2, yaw: 0 };
    plan.windows = "front";
    return plan;
  }
  function roomsPlan(cat, zones, r, opts) {
    const house = cat === "house";
    const RW = house ? 4.2 : 4.6;
    const RD = house ? 4.2 : 4.6;
    const HALLW = house ? 1.6 : 2.4;
    const rows = Math.ceil(zones / 2);
    const ENTRY = house ? 2.2 : 3.4;
    const W = HALLW + 2 * RW;
    const D3 = ENTRY + rows * RD;
    const plan = { kind: "rooms", size: { w: W, d: D3, h: house ? 2.6 : 3 }, walls: outerWalls(W, D3), fixtures: [], spots: [], bodies: [], debris: [] };
    const hx = HALLW / 2;
    const DOOR = 1.1;
    const names = house ? Array.isArray(opts.rooms) && opts.rooms.length === zones ? opts.rooms : HOUSE_ROOMS : null;
    for (let i = 0; i < zones; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const z1 = -(ENTRY + row * RD);
      const z2 = z1 - RD;
      const zc = (z1 + z2) / 2;
      const xin = side * hx;
      const xout = side * (hx + RW);
      plan.walls.push(wallBox(xin, z1, xin, zc + DOOR / 2), wallBox(xin, zc - DOOR / 2, xin, z2));
      if (row === 0) plan.walls.push(wallBox(xin, z1, xout, z1));
      plan.walls.push(wallBox(xin, z2, xout, z2));
      const rcx = (xin + xout) / 2;
      const name = names ? names[i] : `${CATEGORIES[cat].zoneName} ${i + 1}`;
      plan.spots.push({ zone: i, x: xin + side * 1, z: zc, label: name, area: { x1: Math.min(xin, xout), x2: Math.max(xin, xout), z1: z2, z2: z1 } });
      furnishRoom(plan, cat, name, i, { cx: rcx, cz: zc, side, RW, RD, xout }, r, opts);
    }
    if (zones % 2 === 1) {
      const z1 = -(ENTRY + (rows - 1) * RD);
      plan.walls.push(wallBox(hx, z1, hx, z1 - RD));
      plan.fixtures.push({ type: "cabinet", x: hx + 0.4, z: z1 - RD / 2, w: 0.6, d: 1.2, h: 1.8, solid: true });
    }
    if (cat === "clinic" || cat === "hospital") plan.fixtures.push({ type: "desk", x: -hx - RW + 1.6, z: -ENTRY / 2, w: 2.4, d: 0.8, h: 1.1, solid: true });
    if (cat === "fire") plan.fixtures.push({ type: "bench", x: hx + 1.5, z: -ENTRY / 2, w: 2.4, d: 0.5, h: 0.5, solid: true });
    plan.exit = { x: 0, z: 0.6 };
    plan.start = { x: 0, z: -1, yaw: 0 };
    plan.windows = "rooms";
    return plan;
  }
  var ROOM_WORDS = [
    [/bed/, "bedroom"],
    [/bath|toilet|wash/, "bathroom"],
    [/kitchen/, "kitchen"],
    [/living|family|lounge|den/, "living room"],
    [/garage|shop|utility|laundry|storage/, "garage"]
  ];
  function houseFurniture(name) {
    const n = String(name).toLowerCase();
    const base2 = n.replace(/\s*\d+$/, "");
    const word = ROOM_WORDS.find(([re2]) => re2.test(n));
    return HOUSE_FURNITURE[n] || HOUSE_FURNITURE[base2] || word && HOUSE_FURNITURE[word[1]] || ["cabinet"];
  }
  function furnishRoom(plan, cat, name, zone, room, r, opts) {
    const { cx, cz, side, RW, RD, xout } = room;
    const wallX = xout - side * 0.55;
    const zMin = cz - RD / 2 + 0.15;
    const zMax = cz + RD / 2 - 0.15;
    const hits = (x2, z2, w2, d2) => plan.fixtures.some((f) => f.zone === zone && f.solid && Math.abs(x2 - f.x) < (w2 + f.w) / 2 - 0.02 && Math.abs(z2 - f.z) < (d2 + f.d) / 2 - 0.02);
    const put = (type, x2, z2, w2, d2, h3, extra = {}) => {
      let zz = z2;
      if (hits(x2, zz, w2, d2)) {
        const tries = [];
        for (let k = 1; k <= 12; k++) tries.push(z2 + k * 0.25, z2 - k * 0.25);
        zz = tries.find((t) => t - d2 / 2 >= zMin && t + d2 / 2 <= zMax && !hits(x2, t, w2, d2));
        if (zz == null) return;
      }
      plan.fixtures.push({ type, x: x2, z: zz, w: w2, d: d2, h: h3, zone, solid: true, ...extra });
    };
    let items;
    if (cat === "house") items = houseFurniture(name);
    else if (cat === "hospital") items = ["bed", "bed", "cart"];
    else if (cat === "clinic") items = ["bed", "cabinet"];
    else items = zone === 0 ? ["locker", "locker", "bench"] : ["bed", "locker"];
    let slot = 0;
    for (const it of items) {
      const zz = cz + (slot === 0 ? RD / 4 : slot === 1 ? -RD / 4 : 0);
      slot += 1;
      if (it === "bed") {
        put("bed", cx + side * 0.6, zz, 2, 1, 0.6);
        const bodyHere = cat === "hospital" || cat === "clinic" ? r() < 0.45 : cat === "house" && opts.body && slot === 1 && plan.bodies.length === 0 && /bed/.test(String(name).toLowerCase());
        if (bodyHere) plan.bodies.push({ x: cx + side * 0.6, z: zz, y: 0.6, rot: 0 });
      } else if (it === "fridge") put("fridge", wallX, cz - RD / 3, 0.8, 0.8, 1.8);
      else if (it === "counter") put("counter", wallX, cz + RD / 6, 0.7, RD * 0.6, 0.95);
      else if (it === "sofa") put("sofa", wallX, zz, 0.9, 2, 0.8);
      else if (it === "tub") put("tub", wallX, zz, 0.8, 1.7, 0.6);
      else if (it === "rack") put("rack", wallX, zz, 0.6, 2.2, 1.9);
      else if (it === "locker") put("locker", wallX, zz, 0.5, 1.6, 1.9);
      else if (it === "dresser") put("dresser", wallX, zz, 0.5, 1.2, 1);
      else if (it === "cart") put("cart", cx - side * 0.6, zz, 0.6, 0.9, 1);
      else if (it === "table") put("table", cx, zz, 1.2, 1.2, 0.75);
      else if (it === "bench") put("bench", wallX, zz, 0.6, 2, 0.9);
      else put("cabinet", wallX, zz, 0.6, 1, 1.4);
    }
  }
  function addDebris(plan, r) {
    const { w: w2, d: d2 } = plan.size;
    const n = Math.round(w2 * d2 / (plan.kind === "hall" ? 10 : 7));
    for (let i = 0; i < n; i++) {
      const x2 = (r() - 0.5) * (w2 - 1);
      const z2 = -0.8 - r() * (d2 - 1.6);
      if (Math.abs(x2) < 1.2 && z2 > -2.5) continue;
      const kind = r() < 0.5 ? "box" : r() < 0.6 ? "can" : "paper";
      plan.debris.push({ kind, x: x2, z: z2, s: 0.15 + r() * 0.35, rot: r() * 6.28 });
    }
  }
  var HOME_PROJECT_SLOTS = {
    wood_stove: { room: "living room", slot: "A", w: 0.9, d: 0.9, h: 1 },
    insulate_living: { room: "living room", slot: "W", w: 3, d: 0.12, h: 2.2 },
    led_lights: { room: "living room", slot: "C", w: 1.4, d: 0.3, h: 0.08 },
    filter_station: { room: "kitchen", slot: "A", w: 0.7, d: 0.6, h: 1.5 },
    sealed_store: { room: "kitchen", slot: "B", w: 1, d: 0.6, h: 1 },
    rocket_stove: { room: "garage", slot: "A", w: 0.6, d: 0.6, h: 0.8 },
    rain_barrels: { room: "garage", slot: "B", w: 1.4, d: 0.7, h: 1.1 },
    second_battery: { room: "garage", slot: "W", w: 0.6, d: 0.3, h: 0.8, dx: 0.75 },
    sick_room: { room: "second bedroom", slot: "A", w: 1, d: 0.9, h: 1.9 },
    med_cabinet: { room: "bathroom", slot: "A", w: 0.6, d: 0.3, h: 0.8, y: 1 }
  };
  function buildHome(built2) {
    const r = mulberry32(hashString("interior:home"));
    const plan = roomsPlan("house", HOUSE_ROOMS.length, r, {});
    plan.cat = "house";
    plan.home = true;
    plan.dark = false;
    plan.exposed = null;
    plan.projects = [];
    const roomOf = (name) => plan.spots.find((s) => s.label === name);
    for (const [id, s] of Object.entries(HOME_PROJECT_SLOTS)) {
      const sp = roomOf(s.room);
      if (!sp) continue;
      const a = sp.area;
      const side = sp.x > 0 ? 1 : -1;
      const xin = side > 0 ? a.x1 : a.x2;
      const cx = (a.x1 + a.x2) / 2;
      let x2;
      let z2;
      if (s.slot === "A" || s.slot === "B") {
        x2 = xin + side * (s.w / 2 + 0.15);
        const gap = s.y ? 0.02 : 0.15;
        z2 = s.slot === "A" ? a.z2 - s.d / 2 - gap : a.z1 + s.d / 2 + gap;
      } else if (s.slot === "W") {
        x2 = cx + (s.dx || 0) * side;
        z2 = a.z1 + s.d / 2 + 0.02;
      } else {
        x2 = cx;
        z2 = (a.z1 + a.z2) / 2;
      }
      const isBuilt = !!built2(id);
      const flat = s.slot === "W" || s.slot === "C";
      const f = { type: "proj", proj: id, built: isBuilt, x: x2, z: z2, w: s.w, d: s.d, h: s.h, y: s.slot === "C" ? 2.45 : s.y || 0, zone: sp.zone, solid: isBuilt && !flat && !s.y };
      plan.fixtures.push(f);
      plan.projects.push({ id, x: x2, z: z2, room: s.room, built: isBuilt, y: f.y, h: s.h });
    }
    const g = roomOf("garage");
    if (g) {
      const a = g.area;
      plan.fixtures.push({ type: "proj", proj: "home_battery", built: true, x: (a.x1 + a.x2) / 2 + 0.05 * (g.x > 0 ? 1 : -1), z: a.z1 + 0.1, w: 0.5, d: 0.16, h: 0.7, y: 0, zone: g.zone, solid: true });
    }
    return plan;
  }

  // src/engine/stock.js
  var QUARTS_PER_GAL = 4;
  var HEATER_KW = 1.5;
  function addBag(bag, totals) {
    for (const [id, q2] of Object.entries(bag || {})) {
      const it = ITEMS[id];
      if (!it || q2 <= 0) continue;
      if (it.kind === "food" && it.cal) totals.cal += it.cal * q2;
      if (it.water) totals.water += it.water * (q2 / (it.portion || 1));
    }
  }
  function stockSummary(state3) {
    const t = { cal: 0, water: 0 };
    addBag(state3.carried, t);
    addBag(state3.home.storage, t);
    const h3 = state3.home;
    t.water += (h3.tankGal + h3.safeGal) * QUARTS_PER_GAL * WATER_PER_QUART;
    const foodDayPts = FOOD_LOSS_PER_HOUR * 24;
    const waterDayPts = WATER_LOSS_PER_HOUR * 24;
    return {
      foodDays: t.cal / CAL_PER_FOOD_POINT / foodDayPts,
      waterDays: t.water / waterDayPts,
      rawGal: h3.rawGal
    };
  }
  function stockLine(state3) {
    const s = stockSummary(state3);
    const d2 = (x2) => x2 < 1 ? `${Math.round(x2 * 24)} h` : `${x2 < 10 ? x2.toFixed(1) : Math.round(x2)} days`;
    return `Food: ${d2(s.foodDays)} \xB7 Water: ${d2(s.waterDays)}${s.rawGal >= 0.25 ? ` (+${s.rawGal.toFixed(1)} gal to boil)` : ""}`;
  }
  function powerSummary(state3) {
    const h3 = state3.home;
    const inToday = solarToday(state3);
    const outKw = h3.heaterOn ? HEATER_KW : 0;
    return {
      inToday,
      outKw,
      hoursLeft: outKw > 0 ? h3.battery / outKw : null,
      heaterHoursFull: h3.battery / HEATER_KW
    };
  }

  // src/engine/scene.js
  var TWILIGHT = 40;
  var WEATHER_LOOK = {
    clear: { cloud: 0.05, precip: "none", strength: 0, fog: 0 },
    cloudy: { cloud: 0.7, precip: "none", strength: 0, fog: 0 },
    fog: { cloud: 0.6, precip: "none", strength: 0, fog: 0.8 },
    rain: { cloud: 0.85, precip: "rain", strength: 0.5, fog: 0.15 },
    heavy_rain: { cloud: 0.95, precip: "rain", strength: 1, fog: 0.3 },
    windstorm: { cloud: 0.8, precip: "rain", strength: 0.4, fog: 0 },
    snow: { cloud: 0.9, precip: "snow", strength: 0.6, fog: 0.2 },
    ice_storm: { cloud: 0.95, precip: "rain", strength: 0.6, fog: 0.2, ice: true },
    heat_wave: { cloud: 0, precip: "none", strength: 0, fog: 0.1, haze: "#f3d9a4" },
    smoke: { cloud: 0.4, precip: "none", strength: 0, fog: 0.5, haze: "#d9822b" }
  };
  var clamp01 = (v2) => Math.max(0, Math.min(1, v2));
  function sceneEnv(state3, t = state3.time) {
    const m = (t % 1440 + 1440) % 1440;
    const sun = sunFor(t);
    const rise = sun.rise;
    const set = sun.set;
    let daylight;
    let phase;
    if (m < rise - TWILIGHT || m > set + TWILIGHT) {
      daylight = 0;
      phase = "night";
    } else if (m < rise + TWILIGHT) {
      daylight = clamp01((m - (rise - TWILIGHT)) / (2 * TWILIGHT));
      phase = "dawn";
    } else if (m > set - TWILIGHT) {
      daylight = clamp01((set + TWILIGHT - m) / (2 * TWILIGHT));
      phase = "dusk";
    } else {
      daylight = 1;
      phase = "day";
    }
    const noon = (rise + set) / 2;
    const sunHeight = m <= rise || m >= set ? 0 : clamp01(Math.sin(Math.PI * (m - rise) / (set - rise)));
    const w2 = state3.weather || { type: "clear", wind: 0 };
    const look = WEATHER_LOOK[w2.type] || WEATHER_LOOK.clear;
    return {
      minuteOfDay: m,
      hour: m / 60,
      sunrise: rise,
      sunset: set,
      solarNoon: noon,
      daylight,
      sunHeight,
      phase,
      weather: w2.type,
      cloud: look.cloud,
      precip: look.precip,
      precipStrength: look.strength,
      fog: look.fog,
      haze: look.haze || null,
      // sky tint for smoke or heat (CSS color), or null
      ice: !!look.ice,
      // ice storm: glazed surfaces
      windMph: w2.wind || 0,
      airF: Math.round(airTemp(state3, t)),
      season: seasonOf(t),
      outdoorLight: daylight * (1 - 0.6 * look.cloud)
    };
  }

  // src/ui/quality.js
  var KEY = "lastlight.quality.v1";
  var AUTO_KEY = "lastlight.quality.auto.v1";
  var QUALITY_CHOICES = ["auto", "low", "medium", "high"];
  var QUALITY_LABELS = { auto: "Auto", low: "Low", medium: "Medium", high: "High" };
  function read(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  }
  function write(k, v2) {
    try {
      if (v2 == null) localStorage.removeItem(k);
      else localStorage.setItem(k, v2);
    } catch {
    }
  }
  function getQualityChoice() {
    const v2 = read(KEY);
    return QUALITY_CHOICES.includes(v2) ? v2 : "auto";
  }
  function setQualityChoice(v2) {
    write(KEY, QUALITY_CHOICES.includes(v2) && v2 !== "auto" ? v2 : null);
    write(AUTO_KEY, null);
  }

  // src/data/sounds.js
  var SFX = {
    step: [0.45, 0.3, 80, 0, 0.01, 0.07, 4, 2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0.4, 0.02, 0, 500],
    step_snow: [0.35, 0.3, 120, 0.01, 0.03, 0.08, 4, 1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0.3, 0.02, 0.3, 1400],
    door: [0.5, 0.05, 170, 0.05, 0.28, 0.2, 2, 2, -1, 0, 0, 0, 0, 0.3, 9, 0, 0, 0.6, 0, 0.35, 900],
    kick: [1.1, 0.1, 55, 0, 0.03, 0.32, 4, 1, 0, 0, 0, 0, 0, 2, 0, 0.2, 0, 0.6, 0.05, 0, 0],
    gate: [0.6, 0.1, 300, 0, 0.16, 0.3, 2, 1, 0, 0, 0, 0, 0.03, 1, 0, 0.3, 0, 0.6, 0, 0.4, 2500],
    pickup: [0.4, 0.1, 520, 0, 0.02, 0.08, 1, 1.5, 0, 0, 200, 0.03, 0, 0.2, 0, 0, 0, 0.5, 0, 0, 0],
    takeall: [0.45, 0.2, 200, 0.01, 0.14, 0.15, 4, 1, 0, 0, 0, 0, 0.04, 0.5, 0, 0, 0, 0.4, 0, 0.2, 2e3],
    drop: [0.45, 0.1, 140, 0, 0.02, 0.12, 0, 1, -5, 0, 0, 0, 0, 0.3, 0, 0, 0, 0.5, 0, 0, 0],
    box: [0.5, 0.1, 220, 0, 0.06, 0.12, 4, 1, 0, 0, 0, 0, 0.05, 0.6, 0, 0, 0, 0.5, 0, 0, 1500],
    bark: [0.7, 0.15, 420, 0.01, 0.06, 0.08, 2, 2.5, -15, 0, 0, 0, 0.09, 0.5, 0, 0.1, 0, 0.7, 0.02, 0, 1200],
    whine: [0.35, 0.1, 700, 0.05, 0.3, 0.2, 0, 1, 8, -1, 0, 0, 0, 0, 6, 0, 0, 0.7, 0, 0.3, 0],
    eat: [0.45, 0.3, 300, 0, 0.02, 0.04, 4, 1, 0, 0, 0, 0, 0.06, 1.5, 0, 0, 0, 0.5, 0, 0.5, 0],
    drink: [0.45, 0.1, 180, 0, 0.04, 0.08, 0, 1, 20, 0, 0, 0, 0.12, 0, 0, 0, 0, 0.6, 0, 0, 0],
    generator: [0.7, 0.1, 60, 0.05, 0.6, 0.4, 2, 1, 0, 0, 0, 0, 0.05, 1, 20, 0.2, 0, 0.8, 0, 0.6, 800],
    rain_hit: [0.2, 0.5, 1800, 0, 0, 0.02, 4, 1, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0.3, 0, 0, 3e3],
    click: [0.12, 0, 900, 0, 0, 0.015, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.4, 0, 0, 0],
    switch: [0.2, 0, 1500, 0, 0, 0.02, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.4, 0, 0, 0],
    hammer: [0.7, 0.1, 120, 0, 0.02, 0.15, 4, 1, 0, 0, 0, 0, 0.25, 1, 0, 0, 0, 0.6, 0, 0, 0],
    splash: [0.5, 0.2, 400, 0.01, 0.1, 0.3, 4, 1, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0.5, 0, 0.2, -600],
    shot: [1, 0.05, 70, 0, 0.02, 0.5, 4, 1, -2, 0, 0, 0, 0, 3, 0, 0.3, 0, 0.5, 0.08, 0, 0],
    bow: [0.4, 0.05, 160, 0, 0.03, 0.12, 1, 1, 30, 0, 0, 0, 0, 0.3, 0, 0, 0, 0.6, 0, 0, 0]
  };
  var LOOPS = ["rain", "wind", "fire", "hum", "crows"];
  var ACTION_SFX = {
    force: "kick",
    counter: "gate",
    door: "door",
    pickup: "pickup",
    open_container: "box",
    play_dog: "bark",
    treat_dog: "whine",
    run_generator: "generator",
    build: "hammer",
    board_window: "hammer",
    flashlight: "switch",
    fish: "splash",
    hunt_rifle: "shot",
    hunt_bow: "bow",
    house: "door",
    leave_house: "door",
    take_off: "drop",
    go_home: "steps",
    go_place: "steps",
    go_spot: "steps",
    go_car: "steps",
    search: "box",
    room: "box",
    car_search: "box",
    garden_water: "drink",
    drink_tank: "drink",
    drink_raw: "drink",
    drink_safe: "drink",
    fill_jug: "drink",
    collect_tap: "drink",
    boil: "drink",
    cook: "eat",
    add_wood: "drop",
    heater: "switch",
    break_furniture: "kick",
    store_all: "takeall",
    feed_stray: "whine",
    sleep_spot: "drop"
  };
  var USE_SFX = { eat: "eat", drink: "drink", boil: "drink", wear: "drop" };
  function sfxFor(kind, a, b2) {
    if (kind === "take") return "pickup";
    if (kind === "takeall") return "takeall";
    if (kind === "drop") return "drop";
    if (kind === "use") return USE_SFX[b2] || "click";
    if (kind === "action") return ACTION_SFX[a] || null;
    return null;
  }
  function ambience(scene, where = {}) {
    const s = scene || {};
    const inside = !!where.inside;
    const rainy = s.precip === "rain" ? Math.max(0.25, s.precipStrength ?? 0.5) : 0;
    const wind = Math.min(1, Math.max(0, ((s.windMph || 0) - 4) / 26));
    const day = (s.daylight ?? 1) > 0.25;
    const crows = !inside && day ? 0.5 * (1 - rainy) : 0;
    return {
      rain: rainy * (inside ? 0.35 : 0.8),
      wind: Math.max(0.08, wind) * (inside ? 0.3 : 0.7),
      fire: where.home && where.fire ? 0.55 : 0,
      hum: where.home && where.electric ? 0.18 : 0,
      crows
    };
  }
  function rainHitEvery(scene, inside) {
    if (!inside || scene?.precip !== "rain") return 0;
    return 2.5 - 1.8 * Math.min(1, scene.precipStrength ?? 0.5);
  }
  var SOUND_DEFAULTS = { volume: 0.7, mute: false };
  function cleanSettings(s) {
    const v2 = Number(s?.volume);
    return { volume: Number.isFinite(v2) ? Math.min(1, Math.max(0, v2)) : SOUND_DEFAULTS.volume, mute: !!s?.mute };
  }

  // src/ui/sound.js
  var LS = "lastlight.sound.v1";
  var settings = { ...SOUND_DEFAULTS };
  try {
    settings = cleanSettings(JSON.parse(localStorage.getItem(LS) || "null") || SOUND_DEFAULTS);
  } catch {
  }
  var A = null;
  var loading = null;
  var wanted = null;
  var wantedWhere = {};
  var variants = {};
  function getSoundSettings() {
    return { ...settings };
  }
  function setSoundSettings(part) {
    settings = cleanSettings({ ...settings, ...part });
    try {
      localStorage.setItem(LS, JSON.stringify(settings));
    } catch {
    }
    if (A) A.Howler.volume(settings.mute ? 0 : settings.volume);
  }
  async function load() {
    const [{ ZZFX: ZZFX2 }, howler] = await Promise.all([Promise.resolve().then(() => (init_ZzFX(), ZzFX_exports)), Promise.resolve().then(() => __toESM(require_howler(), 1))]);
    const { Howl: Howl2, Howler: Howler2 } = howler.default || howler;
    Howler2.volume(settings.mute ? 0 : settings.volume);
    const ctx = Howler2.ctx;
    try {
      ZZFX2.audioContext.close();
    } catch {
    }
    ZZFX2.sampleRate = ctx.sampleRate;
    const a = { ctx, Howler: Howler2, Howl: Howl2, ZZFX: ZZFX2, loops: {} };
    for (const name of LOOPS) {
      const url = wavUrl(makeLoop(name, ctx.sampleRate, ZZFX2), ctx.sampleRate);
      a.loops[name] = { howl: new Howl2({ src: [url], format: ["wav"], loop: true, volume: 0 }), level: 0 };
    }
    return a;
  }
  function unlock() {
    if (loading) return loading;
    loading = load().then((a) => {
      A = a;
      if (A.ctx.state === "suspended") A.ctx.resume();
      if (wanted) setAmbience(wanted, wantedWhere);
      return a;
    }).catch((e) => {
      console.warn("Sound is off: the audio did not start.", e);
      loading = null;
    });
    return loading;
  }
  function initSound() {
    if (typeof window === "undefined") return;
    const go = () => {
      unlock();
      window.removeEventListener("pointerdown", go, true);
      window.removeEventListener("keydown", go, true);
    };
    window.addEventListener("pointerdown", go, true);
    window.addEventListener("keydown", go, true);
    document.addEventListener("click", (e) => {
      if (e.target.closest?.("button, .qual, label.toggle")) playSfx("click");
    }, true);
    window.LLSound = { play: playSfx, step: (outside) => playSfx(outside && wanted?.season === "winter" ? "step_snow" : "step") };
  }
  function playSfx(name, gain = 1) {
    if (!A || settings.mute) return;
    if (name === "steps") {
      [0, 0.33, 0.66].forEach((t) => setTimeout(() => playSfx("step", 0.8), t * 1e3));
      return;
    }
    const p = SFX[name];
    if (!p) return;
    let v2 = variants[name];
    if (!v2) v2 = variants[name] = [];
    if (v2.length < 3) {
      const s = A.ZZFX.buildSamples(...p);
      const b2 = A.ctx.createBuffer(1, s.length, A.ctx.sampleRate);
      b2.getChannelData(0).set(s);
      v2.push(b2);
    }
    const src = A.ctx.createBufferSource();
    src.buffer = v2[Math.floor(Math.random() * v2.length)];
    const g = A.ctx.createGain();
    g.gain.value = 0.6 * gain;
    src.connect(g).connect(A.Howler.masterGain);
    src.start();
  }
  function soundForAction(kind, a, b2) {
    const n = sfxFor(kind, a, b2);
    if (n) playSfx(n);
  }
  var hitTimer = null;
  function setAmbience(scene, where = {}) {
    wanted = scene;
    wantedWhere = where;
    if (!A) return;
    const lv = ambience(scene, where);
    for (const name of LOOPS) {
      const L2 = A.loops[name];
      const to = lv[name] || 0;
      if (Math.abs(to - L2.level) < 0.01) continue;
      if (to > 0 && !L2.howl.playing()) L2.howl.play();
      L2.howl.fade(L2.level, to, 1500);
      L2.level = to;
    }
    const every = rainHitEvery(scene, where.inside);
    clearTimeout(hitTimer);
    if (every > 0) {
      const tick = () => {
        playSfx("rain_hit", 0.5 + Math.random() * 0.5);
        hitTimer = setTimeout(tick, every * (0.4 + Math.random() * 1.2) * 1e3);
      };
      hitTimer = setTimeout(tick, every * 1e3);
    }
  }
  function makeLoop(name, rate, ZZFX2) {
    const sec = { rain: 6, wind: 8, fire: 6, hum: 2, crows: 12 }[name];
    const n = Math.round(rate * sec);
    const fade = Math.round(rate * 0.5);
    const x2 = new Float32Array(n + fade);
    let r = 12345 + name.length * 77;
    const rnd = () => {
      r = r * 1103515245 + 12345 & 2147483647;
      return r / 2147483647;
    };
    const L2 = x2.length;
    if (name === "rain") {
      let lp = 0;
      for (let i = 0; i < L2; i++) {
        lp += 0.45 * (rnd() * 2 - 1 - lp);
        x2[i] = lp * 0.45;
      }
      for (let k = 0; k < sec * 40; k++) {
        const at = Math.floor(rnd() * (L2 - 400));
        const amp = 0.1 + rnd() * 0.2;
        for (let j2 = 0; j2 < 300; j2++) x2[at + j2] += (rnd() * 2 - 1) * amp * Math.exp(-j2 / 50);
      }
    } else if (name === "wind") {
      let b2 = 0;
      for (let i = 0; i < L2; i++) {
        b2 = 0.995 * b2 + 0.05 * (rnd() * 2 - 1);
        const t = i / n;
        const gust = 0.45 + 0.3 * Math.sin(2 * Math.PI * t) + 0.2 * Math.sin(2 * Math.PI * 3 * t + 1);
        x2[i] = b2 * gust * 1.6;
      }
    } else if (name === "fire") {
      let b2 = 0;
      for (let i = 0; i < L2; i++) {
        b2 = 0.99 * b2 + 0.03 * (rnd() * 2 - 1);
        x2[i] = b2 * 0.9;
      }
      for (let k = 0; k < sec * 9; k++) {
        const at = Math.floor(rnd() * (L2 - 900));
        const amp = 0.15 + rnd() * 0.35;
        for (let j2 = 0; j2 < 800; j2++) x2[at + j2] += (rnd() * 2 - 1) * amp * Math.exp(-j2 / (40 + rnd() * 80));
      }
    } else if (name === "hum") {
      for (let i = 0; i < L2; i++) {
        const t = i / rate;
        x2[i] = 0.35 * Math.sin(2 * Math.PI * 60 * t) + 0.18 * Math.sin(2 * Math.PI * 120 * t) + 0.06 * Math.sin(2 * Math.PI * 180 * t) + 0.01 * (rnd() * 2 - 1);
      }
    } else if (name === "crows") {
      const caw = [0.5, 0.1, 520, 0.02, 0.12, 0.12, 2, 3, -6, 0, 0, 0, 0, 0.8, 0, 0.15, 0, 0.6, 0.03, 0, 1600];
      for (const at of [0.8, 1.4, 6.5, 7, 7.5]) {
        const s = ZZFX2.buildSamples(...caw);
        const o = Math.floor(at * rate);
        for (let j2 = 0; j2 < s.length && o + j2 < L2; j2++) x2[o + j2] += s[j2] * 0.6;
      }
    }
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      if (i < fade) {
        const t = i / fade;
        out[i] = x2[i] * t + x2[n + i] * (1 - t);
      } else out[i] = x2[i];
    }
    for (let i = 0; i < n; i++) out[i] = Math.max(-1, Math.min(1, out[i]));
    return out;
  }
  function wavUrl(s, rate) {
    const buf = new ArrayBuffer(44 + s.length * 2);
    const d2 = new DataView(buf);
    const str = (o, t) => {
      for (let i = 0; i < t.length; i++) d2.setUint8(o + i, t.charCodeAt(i));
    };
    str(0, "RIFF");
    d2.setUint32(4, 36 + s.length * 2, true);
    str(8, "WAVE");
    str(12, "fmt ");
    d2.setUint32(16, 16, true);
    d2.setUint16(20, 1, true);
    d2.setUint16(22, 1, true);
    d2.setUint32(24, rate, true);
    d2.setUint32(28, rate * 2, true);
    d2.setUint16(32, 2, true);
    d2.setUint16(34, 16, true);
    str(36, "data");
    d2.setUint32(40, s.length * 2, true);
    for (let i = 0; i < s.length; i++) d2.setInt16(44 + i * 2, Math.round(s[i] * 32767), true);
    return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
  }

  // src/engine/preview.js
  var DAY_START = 300;
  function weatherEffects(state3) {
    const w2 = state3.weather;
    const info = weatherInfo(state3);
    const p = state3.player;
    const out = [];
    if (w2.type === "snow") out.push({ id: "slow", text: "Walking is slower (snow).", level: "warn" });
    if (info.wetAfter) {
      const perHour = wetGainPerHour(p, w2.type, info.wetAfter);
      const toWet = perHour > 0 ? Math.max(0, (WET_LIMIT - (p.wetness || 0)) / perHour) * 60 : Infinity;
      if (perHour <= 0) out.push({ id: "wet", text: "You stay dry outside.", level: "ok" });
      else if (toWet === 0) out.push({ id: "wet", text: "You are wet already. Outside you get wetter.", level: "danger" });
      else out.push({ id: "wet", text: `Outside you are wet through after about ${formatDuration(toWet)}.`, level: toWet < 60 ? "warn" : "ok" });
    }
    const env = environment(state3, "walk");
    const chill = Math.round(feltTemp(state3, "walk", { ...env, wind: 0 }) - feltTemp(state3, "walk", env));
    if (chill >= 3) {
      out.push({ id: "wind", text: `Wind ${w2.wind} mph: outside it feels ${chill} \xB0F colder.`, level: w2.wind >= 30 ? "danger" : "warn" });
    }
    for (const h3 of activeHazards(state3)) {
      const left = formatDuration(h3.endsAt - state3.time);
      if (h3.walk) out.push({ id: `hz_${h3.id}`, text: `Walking is slower: ${h3.label} for about another ${left}.`, level: "warn" });
      if (h3.colder) out.push({ id: `hz_${h3.id}`, text: `Cold snap: outside is ${h3.colder} \xB0F colder for about another ${left}.`, level: "danger" });
    }
    return out;
  }
  function nextDayStart(t) {
    return (gameDay(t) + 1) * 1440 + DAY_START;
  }
  function weatherOutlook(state3, t = state3.time) {
    const w2 = state3.weather;
    const next2 = nextDayStart(t);
    return {
      type: w2.type,
      label: WEATHER_TYPES[w2.type].label,
      airF: Math.round(airTemp(state3, t)),
      windMph: w2.wind,
      highF: Math.round(w2.high),
      lowF: Math.round(w2.low),
      night: isNight(t),
      effects: weatherEffects(state3),
      // The next weather change: the weather rolls once a day at 5 AM.
      // Tomorrow's low is known now (it is the end of today's temperature curve).
      // The low shown is the real low of the curve (with a cold snap, if one is on).
      next: { at: next2, atText: formatClock(next2), inMinutes: Math.round(next2 - t), lowF: Math.round(w2.nextLow - hazardColder(state3, next2)) }
    };
  }
  function actionTiming(state3, minutes) {
    const end = state3.time + minutes;
    const next2 = nextDayStart(state3.time);
    const crosses = end >= next2;
    return {
      minutes,
      durationText: formatDuration(minutes),
      end,
      endText: formatClock(end),
      crossesDayStart: crosses,
      dayStartText: crosses ? `The new day starts at ${formatClock(next2)}: the weather can change.` : null
    };
  }
  function tripPreview(state3, dest) {
    const trip = estimateTrip(state3, dest);
    const timing = actionTiming(state3, trip.minutes);
    return {
      miles: trip.miles,
      minutes: trip.minutes,
      energy: trip.energy,
      mph: trip.mph,
      slowBecause: trip.why,
      weather: weatherOutlook(state3),
      darkOnArrival: isNight(timing.end),
      ...timing
    };
  }

  // src/engine/game.js
  function perform(state3, kind, a, b2, c) {
    if (state3.dead) return;
    activity.begin(state3, [kind, a, b2].filter((v2) => v2 != null && typeof v2 !== "object").join(":"));
    try {
      run(state3, kind, a, b2, c);
    } finally {
      activity.end(state3);
    }
  }
  function run(state3, kind, a, b2, c) {
    switch (kind) {
      case "action":
        doAction(state3, a, b2);
        break;
      case "use":
        useItem(state3, a, b2, c);
        break;
      case "take":
        takeItem(state3, a, b2);
        break;
      case "takeall":
        takeAll(state3);
        break;
      case "drop":
        dropItem(state3, a, b2);
        break;
      case "namedog":
        nameDog(state3, a);
        break;
      default:
    }
    afterAction(state3);
  }
  function afterAction(state3) {
    const p = state3.player;
    if (!state3.dead && p.energy <= 0) {
      log(state3, "You are too tired to stay awake. You fall asleep where you are.", "warn");
      advanceTime(state3, 240, "sleep");
    }
  }

  // src/engine/save.js
  var KEY2 = "lastlight.save.v1";
  var RUNS_KEY = "lastlight.runs.v1";
  var LEGACY_KEY = "lastlight.legacy.v1";
  function store() {
    try {
      return globalThis.localStorage || null;
    } catch {
      return null;
    }
  }
  function saveGame(state3) {
    const s = store();
    if (!s) return false;
    try {
      s.setItem(KEY2, JSON.stringify(state3));
      return true;
    } catch {
      return false;
    }
  }
  var UNREADABLE_KEY = "lastlight.save.v1.unreadable";
  var problem = null;
  function loadGame() {
    problem = null;
    const s = store();
    if (!s) return null;
    let raw;
    try {
      raw = s.getItem(KEY2);
    } catch (err2) {
      problem = String(err2);
      return null;
    }
    if (!raw) return null;
    try {
      return parseSave(raw);
    } catch (err2) {
      problem = err2?.message || String(err2);
      try {
        s.setItem(UNREADABLE_KEY, raw);
        s.removeItem(KEY2);
      } catch {
      }
      if (typeof console !== "undefined") console.warn(`Save not loaded (kept as ${UNREADABLE_KEY}): ${problem}`);
      return null;
    }
  }
  var GAME_MIGRATIONS = { 2: (s) => s };
  function parseSave(raw) {
    const st = JSON.parse(raw);
    if (!st || !st.player || !st.home || !Number.isInteger(st.version) || st.version < 1) throw new Error("Not a Last Light save file");
    if (st.version > SAVE_VERSION) throw new Error(`This save is from a newer game (v${st.version}). Update the game first.`);
    for (const k of ["wild", "cars"]) if (!st[k] || typeof st[k] !== "object") st[k] = {};
    if (!st.streetWalk || typeof st.streetWalk !== "object") st.streetWalk = { m: 0, eventMiles: 0 };
    return migrate(st, { version: SAVE_VERSION, gameMigrations: GAME_MIGRATIONS, systems: gameSystems() });
  }
  function clearGame() {
    const s = store();
    if (s) try {
      s.removeItem(KEY2);
    } catch {
    }
  }
  function recordRun(state3) {
    const s = store();
    if (!s || !state3.dead) return [];
    let runs = [];
    try {
      runs = JSON.parse(s.getItem(RUNS_KEY) || "[]");
    } catch {
      runs = [];
    }
    if (!runs.some((r) => r.seed === state3.seed && r.time === state3.dead.time)) {
      runs.push({ seed: state3.seed, time: state3.dead.time, days: state3.dead.days, cause: state3.dead.cause, miles: Math.round(state3.stats.miles * 10) / 10, dog: state3.dog.name });
      runs.sort((a, b2) => b2.days - a.days);
      runs = runs.slice(0, 10);
      saveLegacy(addRun(loadLegacy(), state3));
      try {
        s.setItem(RUNS_KEY, JSON.stringify(runs));
      } catch {
      }
    }
    return runs;
  }
  function bestRuns() {
    const s = store();
    if (!s) return [];
    try {
      return JSON.parse(s.getItem(RUNS_KEY) || "[]");
    } catch {
      return [];
    }
  }
  function loadLegacy() {
    const s = store();
    if (!s) return normalizeRecord(null);
    try {
      return normalizeRecord(JSON.parse(s.getItem(LEGACY_KEY) || "null"));
    } catch {
      return normalizeRecord(null);
    }
  }
  function saveLegacy(record) {
    const s = store();
    if (!s) return false;
    try {
      s.setItem(LEGACY_KEY, JSON.stringify(normalizeRecord(record)));
      return true;
    } catch {
      return false;
    }
  }

  // src/ui/winter-style.js
  var COLOR_RE = /^(#[0-9a-f]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\))$/i;
  function parseColor(str) {
    if (typeof str !== "string") return null;
    const s = str.trim().toLowerCase();
    if (!COLOR_RE.test(s)) return null;
    if (s[0] === "#") {
      let h3 = s.slice(1);
      if (h3.length === 3 || h3.length === 4) h3 = [...h3].map((c) => c + c).join("");
      if (h3.length !== 6 && h3.length !== 8) return null;
      const n = (i) => parseInt(h3.slice(i, i + 2), 16);
      return { r: n(0), g: n(2), b: n(4), a: h3.length === 8 ? n(6) / 255 : 1 };
    }
    const nums = s.slice(s.indexOf("(") + 1, -1).split(/[\s,/]+/).filter(Boolean).map((v2) => parseFloat(v2));
    if (nums.length < 3 || nums.some(Number.isNaN)) return null;
    const a = nums.length > 3 ? nums[3] : 1;
    if (s.startsWith("rgb")) return { r: nums[0], g: nums[1], b: nums[2], a };
    return { ...hslToRgb(nums[0], nums[1] / 100, nums[2] / 100), a };
  }
  function hslToRgb(h3, s, l) {
    h3 = (h3 % 360 + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x2 = c * (1 - Math.abs(h3 / 60 % 2 - 1));
    const m = l - c / 2;
    const [r, g, b2] = h3 < 60 ? [c, x2, 0] : h3 < 120 ? [x2, c, 0] : h3 < 180 ? [0, c, x2] : h3 < 240 ? [0, x2, c] : h3 < 300 ? [x2, 0, c] : [c, 0, x2];
    return { r: (r + m) * 255, g: (g + m) * 255, b: (b2 + m) * 255 };
  }
  function toCss({ r, g, b: b2, a }) {
    const k = (v2) => Math.round(Math.max(0, Math.min(255, v2)));
    return `rgba(${k(r)},${k(g)},${k(b2)},${Math.round(a * 1e3) / 1e3})`;
  }
  var SNOW = { r: 222, g: 231, b: 238 };
  function coolColor(str, { desat = 0.45, toward = 0.15 } = {}) {
    const c = parseColor(str);
    if (!c) return str;
    const gray = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
    const mix2 = (v2, t) => v2 + (t - v2) * toward;
    return toCss({
      r: mix2(c.r + (gray - c.r) * desat, SNOW.r),
      g: mix2(c.g + (gray - c.g) * desat, SNOW.g),
      b: mix2(c.b + (gray - c.b) * desat, SNOW.b) + 4,
      a: c.a
    });
  }
  function coolValue(v2) {
    if (typeof v2 === "string") return coolColor(v2);
    if (Array.isArray(v2)) return v2.map(coolValue);
    if (v2 && typeof v2 === "object" && Array.isArray(v2.stops)) {
      return { ...v2, stops: v2.stops.map(([z2, c]) => [z2, coolValue(c)]) };
    }
    return v2;
  }
  var WINTER = [
    ["background", { "background-color": "#eaeff3" }],
    ["park_outline", { "line-color": "rgba(160,184,170,0.6)" }],
    ["park", { "fill-color": "#d6e2da", "fill-outline-color": "rgba(140,170,150,0.7)" }],
    ["landcover_wood", { "fill-color": "rgba(170,196,180,0.65)" }],
    ["landcover_grass", { "fill-color": "#dbe5de" }],
    ["landcover_ice", { "fill-color": "#f4f8fa" }],
    ["landuse_residential", { "fill-color": "rgba(212,221,229,0.55)" }],
    ["landuse_hospital", { "fill-color": "#ecdde2" }],
    ["landuse_school", { "fill-color": "#e3e6dc" }],
    ["water", { "fill-color": "#86aac4" }],
    ["waterway", { "line-color": "#86aac4" }],
    ["building-3d", { "fill-extrusion-color": "#c9d1d9" }],
    ["building", { "fill-color": "#cdd5dc", "fill-outline-color": "rgba(150,163,176,0.8)" }]
  ];
  function roadPaint(id) {
    if (!/^(road|bridge|tunnel)_/.test(id)) return null;
    if (/rail/.test(id)) return { "line-color": "#8d99a6" };
    if (/casing/.test(id)) return { "line-color": /motorway|trunk|primary|secondary/.test(id) ? "#8796a5" : "#b3bec8" };
    if (/motorway/.test(id)) return { "line-color": "#e9cf96" };
    if (/trunk_primary|secondary_tertiary|_link/.test(id)) return { "line-color": "#fbf6ea" };
    if (/minor|service|street|path/.test(id)) return { "line-color": "#ffffff" };
    return null;
  }
  function winterizeStyle(style) {
    const out = JSON.parse(JSON.stringify(style));
    for (const layer of out.layers || []) {
      const paint = layer.paint || (layer.paint = {});
      for (const key of Object.keys(paint)) {
        if (/color/.test(key)) paint[key] = coolValue(paint[key]);
      }
      const fixed = WINTER.find(([prefix]) => layer.id === prefix || layer.id.startsWith(prefix + "_") || layer.id.startsWith(prefix + "-")) || (layer["source-layer"] === "water" && layer.type === "fill" ? WINTER.find(([p]) => p === "water") : null);
      const road = roadPaint(layer.id);
      for (const [k, v2] of Object.entries({ ...fixed ? fixed[1] : {}, ...road || {} })) {
        if (k.split("-")[0] === layer.type.split("-")[0] || layer.type === "fill-extrusion" && k.startsWith("fill-extrusion")) paint[k] = v2;
      }
      if (layer.type === "raster") {
        paint["raster-saturation"] = -0.6;
        paint["raster-brightness-min"] = 0.25;
      }
      if (layer.type === "symbol") {
        if (paint["text-color"] !== void 0 || layer.layout?.["text-field"]) {
          paint["text-color"] = layer.id.startsWith("label_") ? "#1f2a35" : /water/.test(layer.id) ? "#3d6585" : "#4a5663";
          paint["text-halo-color"] = "rgba(244,247,250,0.9)";
        }
      }
    }
    return out;
  }
  function mix(a, b2, f) {
    const x2 = parseColor(a);
    const y2 = parseColor(b2);
    return toCss({ r: x2.r + (y2.r - x2.r) * f, g: x2.g + (y2.g - x2.g) * f, b: x2.b + (y2.b - x2.b) * f, a: x2.a + (y2.a - x2.a) * f });
  }
  var SEASON_COLORS = {
    winter: ["#eaeff3", "#d6e2da", "#dbe5de", "rgba(170,196,180,0.65)", "rgba(212,221,229,0.55)", "#ffffff"],
    spring: ["#edf0e8", "#c8dfbc", "#d0e4c3", "rgba(132,184,128,0.7)", "rgba(214,226,206,0.55)", "#ffffff"],
    summer: ["#eceee2", "#b2d39c", "#bfdba8", "rgba(104,166,96,0.75)", "rgba(204,222,188,0.6)", "#fdfdf7"],
    fall: ["#efede5", "#d4d6a6", "#dcdcb4", "rgba(196,158,96,0.7)", "rgba(222,220,200,0.55)", "#fffdf6"]
  };
  var WILD = ["#e3ead8", "#9cc884", "#a9d08f", "rgba(84,150,80,0.8)", "rgba(176,206,150,0.65)", "#e6eedb"];
  var WILD_WINTER = ["#e6ece4", "#c3d6c2", "#c9dbc8", "rgba(130,170,140,0.75)", "rgba(196,212,200,0.6)", "#eef2ec"];
  function seasonPaint(season, growth) {
    const base2 = SEASON_COLORS[season] || SEASON_COLORS.winter;
    const wild = season === "winter" ? WILD_WINTER : WILD;
    const g = Math.max(0, Math.min(1, growth)) * (season === "winter" ? 0.6 : 0.85);
    const c = base2.map((col, i) => mix(col, wild[i], g));
    return [
      ["background", "background-color", c[0]],
      ["park", "fill-color", c[1]],
      ["landcover_grass", "fill-color", c[2]],
      ["landuse_pitch", "fill-color", c[2]],
      ["landuse_cemetery", "fill-color", c[2]],
      ["landcover_wood", "fill-color", c[3]],
      ["landuse_residential", "fill-color", c[4]],
      ["road_minor", "line-color", c[5]],
      ["road_service_track", "line-color", c[5]],
      ["road_path_pedestrian", "line-color", c[5]],
      ["tunnel_minor", "line-color", c[5]]
    ];
  }

  // src/ui/details.js
  var DETAIL_INFO = {
    car: { label: "Abandoned car", text: "The doors are shut. Dust and leaves cover the glass. The battery is long dead." },
    debris: { label: "Debris", text: "Broken glass, a fallen sign and bits of a shop front." },
    barricade: { label: "Barricade", text: "Concrete blocks and plastic barriers from the last weeks of the outbreak." },
    trash: { label: "Trash", text: "Black bags piled at the curb. Nobody came to take them away." },
    sign: { label: "Quarantine sign", text: "COUNTY HEALTH ORDER. QUARANTINE AREA. NO ENTRY. The paper is wet and torn." },
    tent: { label: "Medical tent", text: "A white tent with folding cots inside. It sags under the rain." },
    bush: { label: "Overgrowth", text: "Weeds and blackberry vines grow over the curb." },
    tree: { label: "Young tree", text: "A young tree grows out of a crack in the asphalt." }
  };
  var NEAR = {
    hospital: [["barricade", 4], ["sign", 3], ["tent", 3], ["car", 4], ["trash", 2]],
    clinic: [["barricade", 1], ["sign", 2], ["tent", 1], ["car", 2]],
    pharmacy: [["sign", 1], ["car", 2], ["trash", 1], ["debris", 1]],
    supermarket: [["car", 5], ["trash", 2], ["debris", 1], ["barricade", 1]],
    convenience: [["car", 2], ["trash", 1], ["debris", 1]],
    gas: [["car", 3], ["debris", 1]],
    hardware: [["car", 4], ["debris", 1]],
    outdoor: [["car", 2], ["trash", 1]],
    fire: [["barricade", 2], ["sign", 1], ["car", 1]]
  };
  var CAR_STYLES = 4;
  function pointNear(rng, lat, lon, minM, maxM) {
    const a = rng() * Math.PI * 2;
    const d2 = minM + rng() * (maxM - minM);
    return [lon + Math.sin(a) * d2 / (111320 * Math.cos(lat * Math.PI / 180)), lat + Math.cos(a) * d2 / 111320];
  }
  function detailFeatures(places, home) {
    const features = [];
    const add = (type, coord, rng, extra = {}) => features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: coord },
      properties: {
        type,
        icon: type === "car" ? `ll-car-${Math.floor(rng() * CAR_STYLES)}` : `ll-${type}`,
        rot: Math.round(rng() * 360),
        g: 0,
        ...extra
      }
    });
    const spots = [...places, { id: "__home", cat: "home", lat: home.lat, lon: home.lon }];
    for (const p of spots) {
      const rng = mulberry32(hashString(`detail:${p.id}`));
      const list = p.cat === "home" ? [["car", 3], ["trash", 1]] : NEAR[p.cat] || [];
      for (const [type, n] of list) {
        for (let i = 0; i < n; i++) add(type, pointNear(rng, p.lat, p.lon, p.cat === "home" ? 30 : 25, type === "car" ? 110 : 80), rng, type === "car" ? { id: `car:${p.id}:${i}` } : {});
      }
      const greens = p.cat === "home" ? 6 : 5;
      for (let i = 0; i < greens; i++) {
        add(rng() < 0.6 ? "bush" : "tree", pointNear(rng, p.lat, p.lon, 15, 130), rng, { g: 0.05 + i / greens * 0.8 + rng() * 0.1 });
      }
    }
    return { type: "FeatureCollection", features };
  }
  function canvas(size, draw) {
    const px = 2;
    const c = document.createElement("canvas");
    c.width = size * px;
    c.height = size * px;
    const x2 = c.getContext("2d");
    x2.scale(px, px);
    draw(x2, size);
    return { data: x2.getImageData(0, 0, c.width, c.height), pixelRatio: px };
  }
  function rrect(x2, a, b2, w2, h3, r) {
    x2.beginPath();
    x2.moveTo(a + r, b2);
    x2.arcTo(a + w2, b2, a + w2, b2 + h3, r);
    x2.arcTo(a + w2, b2 + h3, a, b2 + h3, r);
    x2.arcTo(a, b2 + h3, a, b2, r);
    x2.arcTo(a, b2, a + w2, b2, r);
    x2.closePath();
  }
  var CAR_COLORS = ["#7d8792", "#5b6b7c", "#8a5a52", "#c9cdd2"];
  function addDetailIcons(map) {
    const icons = {};
    CAR_COLORS.forEach((col, i) => {
      icons[`ll-car-${i}`] = canvas(16, (x2) => {
        x2.fillStyle = "rgba(10,20,30,0.25)";
        rrect(x2, 5, 1.5, 7, 14, 2.2);
        x2.fill();
        x2.fillStyle = col;
        x2.strokeStyle = "#26313c";
        x2.lineWidth = 0.8;
        rrect(x2, 4.5, 1, 7, 14, 2.2);
        x2.fill();
        x2.stroke();
        x2.fillStyle = "#2f3d4a";
        rrect(x2, 5.6, 3.6, 4.8, 2.6, 0.8);
        x2.fill();
        rrect(x2, 5.6, 10.6, 4.8, 2, 0.8);
        x2.fill();
      });
    });
    icons["ll-debris"] = canvas(14, (x2) => {
      x2.fillStyle = "#8b939b";
      x2.strokeStyle = "#4b5560";
      x2.lineWidth = 0.6;
      for (const [a, b2, w2] of [[2, 3, 4], [7, 2, 3], [4, 8, 5], [9, 7, 3]]) {
        x2.beginPath();
        x2.moveTo(a, b2);
        x2.lineTo(a + w2, b2 + 1);
        x2.lineTo(a + w2 - 1, b2 + w2 * 0.7);
        x2.lineTo(a + 0.5, b2 + w2 * 0.6);
        x2.closePath();
        x2.fill();
        x2.stroke();
      }
    });
    icons["ll-barricade"] = canvas(18, (x2) => {
      x2.fillStyle = "#b7bcc1";
      x2.strokeStyle = "#4b5560";
      x2.lineWidth = 0.7;
      rrect(x2, 1, 6, 16, 6, 1);
      x2.fill();
      x2.stroke();
      x2.save();
      x2.beginPath();
      rrect(x2, 1, 6, 16, 6, 1);
      x2.clip();
      x2.fillStyle = "#c23a46";
      for (let i = -6; i < 18; i += 4) {
        x2.beginPath();
        x2.moveTo(i, 12);
        x2.lineTo(i + 2, 12);
        x2.lineTo(i + 8, 6);
        x2.lineTo(i + 6, 6);
        x2.fill();
      }
      x2.restore();
    });
    icons["ll-trash"] = canvas(14, (x2) => {
      x2.strokeStyle = "#0b0f13";
      x2.lineWidth = 0.6;
      for (const [a, b2, r] of [[5, 8, 3.4], [9, 6, 3], [8, 10, 2.8]]) {
        x2.fillStyle = "#1d2329";
        x2.beginPath();
        x2.arc(a, b2, r, 0, Math.PI * 2);
        x2.fill();
        x2.stroke();
      }
    });
    icons["ll-sign"] = canvas(16, (x2) => {
      x2.fillStyle = "#f1d046";
      x2.strokeStyle = "#1a1a1a";
      x2.lineWidth = 1.2;
      rrect(x2, 2, 2, 12, 12, 1);
      x2.fill();
      x2.stroke();
      x2.fillStyle = "#1a1a1a";
      x2.fillRect(7.1, 4.2, 1.8, 5.2);
      x2.fillRect(7.1, 10.4, 1.8, 1.8);
    });
    icons["ll-tent"] = canvas(18, (x2) => {
      x2.fillStyle = "#f4f6f8";
      x2.strokeStyle = "#5a6672";
      x2.lineWidth = 0.8;
      rrect(x2, 2, 3, 14, 12, 1.5);
      x2.fill();
      x2.stroke();
      x2.strokeStyle = "#9aa6b2";
      x2.beginPath();
      x2.moveTo(9, 3);
      x2.lineTo(9, 15);
      x2.stroke();
      x2.fillStyle = "#2f7fb8";
      x2.fillRect(2.5, 8, 13, 2);
    });
    icons["ll-bush"] = canvas(14, (x2) => {
      x2.fillStyle = "rgba(70,120,60,0.85)";
      for (const [a, b2, r] of [[5, 7, 3.5], [8.5, 5.5, 3.2], [9, 9, 3], [5.5, 10, 2.6]]) {
        x2.beginPath();
        x2.arc(a, b2, r, 0, Math.PI * 2);
        x2.fill();
      }
    });
    icons["ll-tree"] = canvas(18, (x2) => {
      x2.fillStyle = "rgba(20,40,20,0.2)";
      x2.beginPath();
      x2.arc(10, 10, 7, 0, Math.PI * 2);
      x2.fill();
      x2.fillStyle = "rgba(58,110,52,0.9)";
      x2.beginPath();
      x2.arc(9, 9, 6.5, 0, Math.PI * 2);
      x2.fill();
      x2.fillStyle = "rgba(96,150,80,0.9)";
      x2.beginPath();
      x2.arc(7.5, 7.5, 3, 0, Math.PI * 2);
      x2.fill();
    });
    for (const [id, img] of Object.entries(icons)) {
      if (!map.hasImage(id)) map.addImage(id, img.data, { pixelRatio: img.pixelRatio });
    }
  }

  // src/data/legacy-goals.js
  var stored = (s, id) => s.home?.storage?.[id] || 0;
  var storedAny = (s, ids) => ids.reduce((a, id) => a + stored(s, id), 0);
  var BOOKS = ["book_first_aid", "book_repair", "book_cooking", "book_survival"];
  var booksAt = (s) => storedAny(s, BOOKS);
  function goalCounters(s) {
    return { miles: s.stats?.miles || 0, places: s.stats?.placesSearched || 0, houses: s.stats?.housesSearched || 0, books: booksAt(s) };
  }
  var GOAL_KINDS = {
    preserve: { label: "Preserve", hint: "Keep something alive or safe for later." },
    repair: { label: "Repair", hint: "Make something work again." },
    document: { label: "Document", hint: "Keep a record of the city as it changes." },
    leave: { label: "Leave behind", hint: "Make something for whoever comes after." }
  };
  var GOALS = [
    {
      id: "seed_bank",
      kind: "preserve",
      title: "Seed bank",
      why: "Seeds stay alive for years if they are dry and cool.",
      steps: [
        { id: "seeds_1", text: "Store a packet of seeds at home", check: (s) => stored(s, "seeds") >= 1 },
        { id: "seeds_5", text: "Store 5 packets of seeds", check: (s) => stored(s, "seeds") >= 5 },
        { id: "dry_store", text: "Build the sealed food store (dry, safe from mice)", check: (s) => built(s, "sealed_store") },
        { id: "seeds_12", text: "Store 12 packets of seeds", check: (s) => stored(s, "seeds") >= 12 },
        { id: "water_for_bed", text: "Have a rain barrel system to water a test bed", check: (s) => built(s, "rain_barrels") },
        { id: "seed_keep", text: "Keep the seeds dry in the sealed store for 30 days after you choose this", check: (s, c) => c.days >= 30 && built(s, "sealed_store") && stored(s, "seeds") >= 5 }
      ],
      epilogue: {
        none: "The seed packets stayed in the stores, and the mice found them.",
        some: "A few jars of seeds sit dry on a shelf in a house in Aloha.",
        all: "A dry store in Aloha holds seeds for a whole garden, labeled and sealed."
      }
    },
    {
      id: "library_shelf",
      kind: "preserve",
      title: "A shelf of books",
      why: "Paper rots in a wet city. A dry shelf keeps what people knew.",
      steps: [
        { id: "books_1", text: "Bring a book home", check: (s) => storedAny(s, BOOKS) >= 1 },
        { id: "books_4", text: "Have 4 books on the shelf at home", check: (s) => storedAny(s, BOOKS) >= 4 },
        { id: "books_kinds", text: "Have one of each kind of book (first aid, repair, cooking, survival)", check: (s) => BOOKS.every((b2) => stored(s, b2) >= 1) },
        { id: "dry_room", text: "Insulate the living room to keep the shelf dry", check: (s) => built(s, "insulate_living") },
        { id: "books_more", text: "Bring home 6 more books after you choose this", check: (s, c) => booksAt(s) - c.since.books >= 6 }
      ],
      epilogue: {
        none: "The libraries stood open to the rain, and the books swelled and fell apart.",
        some: "A short row of books stays dry in one living room.",
        all: "A dry shelf in Aloha keeps how to heal, fix, cook and live, for whoever reads next."
      }
    },
    {
      id: "animal_care",
      kind: "preserve",
      title: "Animal care",
      why: "The animals did not choose this either.",
      steps: [
        { id: "dog_joined", text: "Take in the stray dog", check: (s) => s.dog?.stage === "joined" },
        { id: "dog_food_5", text: "Store 5 bags of dog food at home", check: (s) => stored(s, "dog_food") >= 5 },
        { id: "flea_spray", text: "Keep flea spray at home", check: (s) => stored(s, "flea_spray") >= 1 },
        { id: "bond_80", text: "Earn the dog\u2019s full trust (bond 80)", check: (s) => s.dog?.stage === "joined" && s.dog.bond >= 80 },
        { id: "dog_60_days", text: "Keep the dog fed and with you for 60 days after you choose this", check: (s, c) => s.dog?.stage === "joined" && c.days >= 60 }
      ],
      epilogue: {
        none: "The dogs of the city went wild, and then went quiet.",
        some: "One dog was fed and named, for a while.",
        all: "A dog grew old and safe in a warm house, and never went hungry."
      }
    },
    {
      id: "light_on_hill",
      kind: "repair",
      title: "Light in the window",
      why: "One lit window, every night, in a dark city.",
      steps: [
        { id: "battery_module", text: "Bring home a battery module", check: (s) => stored(s, "battery_module") >= 1 },
        { id: "led", text: "Build LED lights on the battery", check: (s) => built(s, "led_lights") },
        { id: "second_battery", text: "Build a second battery", check: (s) => built(s, "second_battery") },
        { id: "candles_10", text: "Store 10 candles for the nights the battery is empty", check: (s) => stored(s, "candles") >= 10 },
        { id: "lit_30", text: "Keep the window lit for 30 nights after you choose this", check: (s, c) => c.days >= 30 && built(s, "led_lights") }
      ],
      epilogue: {
        none: "At night the whole city was dark, to the last house.",
        some: "For a while, one window in Aloha was lit at night.",
        all: "Every night a window in Aloha lights up on its own, as long as the sun charges the battery."
      }
    },
    {
      id: "water_for_anyone",
      kind: "repair",
      title: "Water for anyone",
      why: "Clean water is the first thing anyone needs.",
      steps: [
        { id: "barrels", text: "Build the rain barrel system", check: (s) => built(s, "rain_barrels") },
        { id: "filter", text: "Build the water filter station", check: (s) => built(s, "filter_station") },
        { id: "safe_20", text: "Have 20 gal of safe water in store", check: (s) => (s.home?.safeGal || 0) >= 20 },
        { id: "tablets", text: "Store 3 packs of water tablets for later", check: (s) => stored(s, "water_tablets") >= 3 },
        { id: "water_30", text: "Keep 20 gal of safe water ready for 30 days after you choose this", check: (s, c) => c.days >= 30 && (s.home?.safeGal || 0) >= 20 }
      ],
      epilogue: {
        none: "The taps went dry, and the rain ran into the drains.",
        some: "A barrel by a house in Aloha still fills with rain.",
        all: "Rain still turns into clean water at a house in Aloha, with nobody to turn a tap."
      }
    },
    {
      id: "radio",
      kind: "repair",
      title: "The radio",
      why: "Nobody answers. You keep the radio working anyway.",
      steps: [
        { id: "radio_home", text: "Bring a radio home", check: (s) => stored(s, "radio") >= 1 },
        { id: "radio_parts", text: "Store wiring and hardware parts for repairs", check: (s) => stored(s, "wiring") >= 1 && stored(s, "hardware_parts") >= 1 },
        { id: "radio_power", text: "Build LED lights on the battery (the radio runs on it too)", check: (s) => built(s, "led_lights") },
        { id: "radio_batteries", text: "Store 4 sets of batteries for the radio", check: (s) => stored(s, "batteries") >= 4 },
        { id: "radio_30", text: "Listen each evening for 30 days after you choose this", check: (s, c) => c.days >= 30 && stored(s, "radio") >= 1 }
      ],
      epilogue: {
        none: "The air was only static, on every band.",
        some: "A radio in Aloha was switched on each evening for a while.",
        all: "A radio in Aloha was kept working to the end, listening to the static."
      }
    },
    {
      id: "city_atlas",
      kind: "document",
      title: "City atlas",
      why: "Walk it and mark it: what is left, and where.",
      steps: [
        { id: "miles_10", text: "Walk 10 miles", check: (s) => (s.stats?.miles || 0) >= 10 },
        { id: "places_10", text: "Search 10 places", check: (s) => (s.stats?.placesSearched || 0) >= 10 },
        { id: "map_carried", text: "Keep a paper map with you to mark", check: (s) => (s.carried?.paper_map || 0) >= 1 || stored(s, "paper_map") >= 1 },
        { id: "miles_50", text: "Walk 50 miles", check: (s) => (s.stats?.miles || 0) >= 50 },
        { id: "places_more", text: "Search 15 more places after you choose this", check: (s, c) => (s.stats?.placesSearched || 0) - c.since.places >= 15 },
        { id: "houses_more", text: "Search 10 more houses after you choose this", check: (s, c) => (s.stats?.housesSearched || 0) - c.since.houses >= 10 }
      ],
      epilogue: {
        none: "Nobody knew any more which stores still had food.",
        some: "A paper map in Aloha has marks on it: searched, empty, water here.",
        all: "A worn paper map in Aloha shows every store, every road, and what was left in each."
      }
    },
    {
      id: "weather_record",
      kind: "document",
      title: "Weather record",
      why: "Write down every day. Someone may need to know the seasons here.",
      steps: [
        { id: "days_14", text: "Keep the record for 14 days", check: (s, c) => c.days >= 14 },
        { id: "days_30", text: "Keep the record for 30 days", check: (s, c) => c.days >= 30 },
        { id: "first_snow", text: "Record a day of snow", check: (s, c) => c.days >= 0 && s.weather?.type === "snow" },
        { id: "days_90", text: "Keep the record for 90 days", check: (s, c) => c.days >= 90 },
        { id: "days_365", text: "Keep the record for a full year", check: (s, c) => c.days >= 365 }
      ],
      epilogue: {
        none: "Nobody wrote down the weather any more.",
        some: "A notebook in Aloha lists the weather, day by day, for a season.",
        all: "A shelf of notebooks in Aloha holds a full year of weather, one line a day."
      }
    },
    {
      id: "time_capsule",
      kind: "leave",
      title: "Time capsule",
      why: "A box of small things that say how people lived.",
      steps: [
        { id: "tc_bin", text: "Bring home a metal bin to seal it in", check: (s) => stored(s, "metal_bin") >= 1 },
        { id: "tc_comfort", text: "Keep a comfort item for it", check: (s) => stored(s, "comfort") >= 1 },
        { id: "tc_book", text: "Keep a book for it", check: (s) => storedAny(s, BOOKS) >= 1 },
        { id: "tc_radio", text: "Keep a radio for it", check: (s) => stored(s, "radio") >= 1 },
        { id: "tc_map", text: "Keep a paper map for it", check: (s) => stored(s, "paper_map") >= 1 },
        { id: "tc_seal", text: "Store plastic sheet and duct tape to seal it", check: (s) => stored(s, "plastic_sheet") >= 1 && stored(s, "duct_tape") >= 1 },
        { id: "tc_bury", text: "Seal and bury it, at least 7 days after you choose this", check: (s, c) => c.days >= 7 && ["metal_bin", "comfort", "radio", "paper_map", "plastic_sheet", "duct_tape"].every((id) => stored(s, id) >= 1) && booksAt(s) >= 1 }
      ],
      epilogue: {
        none: "The small things of daily life were lost with everything else.",
        some: "A metal bin in Aloha holds a few small things from before.",
        all: "A sealed bin in Aloha holds a toy, a map, a book and a radio, for someone to open one day."
      }
    },
    {
      id: "message_wall",
      kind: "leave",
      title: "Signs for later",
      why: "Practical advice, painted large, for anyone who comes later.",
      steps: [
        { id: "mw_tools", text: "Keep a toolkit and scrap wood for sign boards", check: (s) => stored(s, "toolkit") >= 1 && stored(s, "scrap_wood") >= 2 },
        { id: "mw_water", text: "Know where water is: build the filter station", check: (s) => built(s, "filter_station") },
        { id: "mw_places", text: "Search 20 places, so the signs say what is left", check: (s) => (s.stats?.placesSearched || 0) >= 20 },
        { id: "mw_miles", text: "Walk 20 miles after you choose this, putting the signs up", check: (s, c) => (s.stats?.miles || 0) - c.since.miles >= 20 }
      ],
      epilogue: {
        none: "The streets gave no advice to anyone.",
        some: "A few hand-painted signs say where to find water.",
        all: "Painted signs across the west side say where water is, which roads are open and which stores still have food."
      }
    }
  ];

  // src/engine/goals.js
  var MAX_GOALS = 3;
  var BOARD_OPENS_DAY = 7;
  var CHANGE_GAP_DAYS = 30;
  var STEP_MORALE = 3;
  var byId2 = new Map(GOALS.map((g) => [g.id, g]));
  function ensureGoals(state3) {
    var _a2;
    const p = state3.player;
    if (!p.goals) p.goals = { picked: [], done: {}, changedDay: null, since: {} };
    (_a2 = p.goals).since || (_a2.since = {});
    return p.goals;
  }
  var boardOpen = (state3) => gameDay(state3.time) >= BOARD_OPENS_DAY;
  function canChange(state3) {
    const g = ensureGoals(state3);
    return g.changedDay == null || gameDay(state3.time) - g.changedDay >= CHANGE_GAP_DAYS;
  }
  function pickGoal(state3, id) {
    var _a2;
    const g = ensureGoals(state3);
    if (!boardOpen(state3)) return `The board opens on day ${BOARD_OPENS_DAY + 1}. First, stay alive.`;
    if (!byId2.has(id)) return "Unknown goal.";
    if (g.picked.includes(id)) return "You already work on this.";
    if (g.picked.length >= MAX_GOALS) return `You can work on ${MAX_GOALS} goals at a time.`;
    g.picked.push(id);
    (_a2 = g.done)[id] || (_a2[id] = []);
    g.since[id] = { day: gameDay(state3.time), ...goalCounters(state3) };
    log(state3, `You choose a goal: ${byId2.get(id).title}. ${byId2.get(id).why}`, "story");
    checkGoals(state3);
    return null;
  }
  function dropGoal(state3, id) {
    const g = ensureGoals(state3);
    if (!g.picked.includes(id)) return "You do not work on this.";
    if (!canChange(state3)) return `You can change a goal again in ${CHANGE_GAP_DAYS - (gameDay(state3.time) - g.changedDay)} days.`;
    g.picked = g.picked.filter((x2) => x2 !== id);
    g.changedDay = gameDay(state3.time);
    log(state3, `You put the goal aside: ${byId2.get(id).title}.`);
    return null;
  }
  function checkGoals(state3) {
    var _a2;
    const g = state3.player.goals;
    if (!g || !g.picked.length || state3.dead) return [];
    paintSign(state3);
    const now = [];
    for (const id of g.picked) {
      const goal = byId2.get(id);
      if (!goal) continue;
      const done = (_a2 = g.done)[id] || (_a2[id] = []);
      const since = g.since?.[id] || { day: gameDay(state3.time), ...goalCounters(state3) };
      const c = { days: gameDay(state3.time) - since.day, since };
      for (const st of goal.steps) {
        if (done.includes(st.id)) continue;
        let ok = false;
        try {
          ok = !!st.check(state3, c);
        } catch {
          ok = false;
        }
        if (!ok) continue;
        done.push(st.id);
        state3.player.morale = Math.min(100, state3.player.morale + STEP_MORALE);
        const all = done.length === goal.steps.length;
        log(state3, all ? `${goal.title}: done. ${goal.epilogue.all}` : `${goal.title}: ${st.text} (step ${done.length} of ${goal.steps.length}).`, "good");
        now.push({ goal: id, step: st.id });
      }
    }
    return now;
  }
  var MAX_SIGNS = 40;
  function legacyMarks(state3) {
    const g = state3.player.goals;
    const done = (id, step) => !!g?.done?.[id]?.includes(step);
    return {
      litWindow: done("light_on_hill", "led") && isNight(state3.time) && (state3.home?.battery || 0) > 0.2,
      signs: g?.signs || [],
      capsule: done("time_capsule", "tc_bury")
    };
  }
  function paintSign(state3) {
    const g = state3.player.goals;
    if (!g.picked.includes("message_wall") || !g.done.message_wall?.includes("mw_tools")) return;
    const loc = state3.location;
    if (!loc || loc.kind !== "place") return;
    g.signs || (g.signs = []);
    if (g.signs.includes(loc.id) || g.signs.length >= MAX_SIGNS) return;
    g.signs.push(loc.id);
    log(state3, "You paint a sign by the door: where to find water, and what is left here.", "story");
  }
  function goalProgress(state3, id) {
    const goal = byId2.get(id);
    const done = state3.player.goals?.done?.[id] || [];
    return { goal, done: done.length, total: goal.steps.length, steps: goal.steps.map((s) => ({ ...s, done: done.includes(s.id) })) };
  }
  function epilogue(state3) {
    const g = state3.player.goals;
    if (!g) return [];
    const ids = [.../* @__PURE__ */ new Set([...g.picked, ...Object.keys(g.done).filter((k) => g.done[k].length)])];
    return ids.filter((id) => byId2.has(id)).map((id) => {
      const { goal, done, total } = goalProgress(state3, id);
      const line = done === 0 ? goal.epilogue.none : done === total ? goal.epilogue.all : goal.epilogue.some;
      return { id, title: goal.title, kind: GOAL_KINDS[goal.kind].label, done, total, line };
    });
  }

  // node_modules/fflate/esm/browser.js
  var u8 = Uint8Array;
  var u16 = Uint16Array;
  var i32 = Int32Array;
  var fleb = new u8([
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    1,
    2,
    2,
    2,
    2,
    3,
    3,
    3,
    3,
    4,
    4,
    4,
    4,
    5,
    5,
    5,
    5,
    0,
    /* unused */
    0,
    0,
    /* impossible */
    0
  ]);
  var fdeb = new u8([
    0,
    0,
    0,
    0,
    1,
    1,
    2,
    2,
    3,
    3,
    4,
    4,
    5,
    5,
    6,
    6,
    7,
    7,
    8,
    8,
    9,
    9,
    10,
    10,
    11,
    11,
    12,
    12,
    13,
    13,
    /* unused */
    0,
    0
  ]);
  var clim = new u8([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
  var freb = function(eb, start2) {
    var b2 = new u16(31);
    for (var i = 0; i < 31; ++i) {
      b2[i] = start2 += 1 << eb[i - 1];
    }
    var r = new i32(b2[30]);
    for (var i = 1; i < 30; ++i) {
      for (var j2 = b2[i]; j2 < b2[i + 1]; ++j2) {
        r[j2] = j2 - b2[i] << 5 | i;
      }
    }
    return { b: b2, r };
  };
  var _a = freb(fleb, 2);
  var fl = _a.b;
  var revfl = _a.r;
  fl[28] = 258, revfl[258] = 28;
  var _b = freb(fdeb, 0);
  var fd = _b.b;
  var revfd = _b.r;
  var rev = new u16(32768);
  for (i = 0; i < 32768; ++i) {
    x2 = (i & 43690) >> 1 | (i & 21845) << 1;
    x2 = (x2 & 52428) >> 2 | (x2 & 13107) << 2;
    x2 = (x2 & 61680) >> 4 | (x2 & 3855) << 4;
    rev[i] = ((x2 & 65280) >> 8 | (x2 & 255) << 8) >> 1;
  }
  var x2;
  var i;
  var hMap = function(cd, mb, r) {
    var s = cd.length;
    var i = 0;
    var l = new u16(mb);
    for (; i < s; ++i) {
      if (cd[i])
        ++l[cd[i] - 1];
    }
    var le = new u16(mb);
    for (i = 1; i < mb; ++i) {
      le[i] = le[i - 1] + l[i - 1] << 1;
    }
    var co;
    if (r) {
      co = new u16(1 << mb);
      var rvb = 15 - mb;
      for (i = 0; i < s; ++i) {
        if (cd[i]) {
          var sv = i << 4 | cd[i];
          var r_1 = mb - cd[i];
          var v2 = le[cd[i] - 1]++ << r_1;
          for (var m = v2 | (1 << r_1) - 1; v2 <= m; ++v2) {
            co[rev[v2] >> rvb] = sv;
          }
        }
      }
    } else {
      co = new u16(s);
      for (i = 0; i < s; ++i) {
        if (cd[i]) {
          co[i] = rev[le[cd[i] - 1]++] >> 15 - cd[i];
        }
      }
    }
    return co;
  };
  var flt = new u8(288);
  for (i = 0; i < 144; ++i)
    flt[i] = 8;
  var i;
  for (i = 144; i < 256; ++i)
    flt[i] = 9;
  var i;
  for (i = 256; i < 280; ++i)
    flt[i] = 7;
  var i;
  for (i = 280; i < 288; ++i)
    flt[i] = 8;
  var i;
  var fdt = new u8(32);
  for (i = 0; i < 32; ++i)
    fdt[i] = 5;
  var i;
  var flrm = /* @__PURE__ */ hMap(flt, 9, 1);
  var fdrm = /* @__PURE__ */ hMap(fdt, 5, 1);
  var max = function(a) {
    var m = a[0];
    for (var i = 1; i < a.length; ++i) {
      if (a[i] > m)
        m = a[i];
    }
    return m;
  };
  var bits = function(d2, p, m) {
    var o = p / 8 | 0;
    return (d2[o] | d2[o + 1] << 8) >> (p & 7) & m;
  };
  var bits16 = function(d2, p) {
    var o = p / 8 | 0;
    return (d2[o] | d2[o + 1] << 8 | d2[o + 2] << 16) >> (p & 7);
  };
  var shft = function(p) {
    return (p + 7) / 8 | 0;
  };
  var slc = function(v2, s, e) {
    if (s == null || s < 0)
      s = 0;
    if (e == null || e > v2.length)
      e = v2.length;
    return new u8(v2.subarray(s, e));
  };
  var ec = [
    "unexpected EOF",
    "invalid block type",
    "invalid length/literal",
    "invalid distance",
    "stream finished",
    "no stream handler",
    ,
    // determined by compression function
    "no callback",
    "invalid UTF-8 data",
    "extra field too long",
    "date not in range 1980-2099",
    "filename too long",
    "stream finishing",
    "invalid zip data"
    // determined by unknown compression method
  ];
  var err = function(ind, msg, nt) {
    var e = new Error(msg || ec[ind]);
    e.code = ind;
    if (Error.captureStackTrace)
      Error.captureStackTrace(e, err);
    if (!nt)
      throw e;
    return e;
  };
  var inflt = function(dat, st, buf, dict) {
    var sl = dat.length, dl = dict ? dict.length : 0;
    if (!sl || st.f && !st.l)
      return buf || new u8(0);
    var noBuf = !buf;
    var resize = noBuf || st.i != 2;
    var noSt = st.i;
    if (noBuf)
      buf = new u8(sl * 3);
    var cbuf = function(l2) {
      var bl = buf.length;
      if (l2 > bl) {
        var nbuf = new u8(Math.max(bl * 2, l2));
        nbuf.set(buf);
        buf = nbuf;
      }
    };
    var final = st.f || 0, pos = st.p || 0, bt = st.b || 0, lm = st.l, dm = st.d, lbt = st.m, dbt = st.n;
    var tbts = sl * 8;
    do {
      if (!lm) {
        final = bits(dat, pos, 1);
        var type = bits(dat, pos + 1, 3);
        pos += 3;
        if (!type) {
          var s = shft(pos) + 4, l = dat[s - 4] | dat[s - 3] << 8, t = s + l;
          if (t > sl) {
            if (noSt)
              err(0);
            break;
          }
          if (resize)
            cbuf(bt + l);
          buf.set(dat.subarray(s, t), bt);
          st.b = bt += l, st.p = pos = t * 8, st.f = final;
          continue;
        } else if (type == 1)
          lm = flrm, dm = fdrm, lbt = 9, dbt = 5;
        else if (type == 2) {
          var hLit = bits(dat, pos, 31) + 257, hcLen = bits(dat, pos + 10, 15) + 4;
          var tl = hLit + bits(dat, pos + 5, 31) + 1;
          pos += 14;
          var ldt = new u8(tl);
          var clt = new u8(19);
          for (var i = 0; i < hcLen; ++i) {
            clt[clim[i]] = bits(dat, pos + i * 3, 7);
          }
          pos += hcLen * 3;
          var clb = max(clt), clbmsk = (1 << clb) - 1;
          var clm = hMap(clt, clb, 1);
          for (var i = 0; i < tl; ) {
            var r = clm[bits(dat, pos, clbmsk)];
            pos += r & 15;
            var s = r >> 4;
            if (s < 16) {
              ldt[i++] = s;
            } else {
              var c = 0, n = 0;
              if (s == 16)
                n = 3 + bits(dat, pos, 3), pos += 2, c = ldt[i - 1];
              else if (s == 17)
                n = 3 + bits(dat, pos, 7), pos += 3;
              else if (s == 18)
                n = 11 + bits(dat, pos, 127), pos += 7;
              while (n--)
                ldt[i++] = c;
            }
          }
          var lt = ldt.subarray(0, hLit), dt = ldt.subarray(hLit);
          lbt = max(lt);
          dbt = max(dt);
          lm = hMap(lt, lbt, 1);
          dm = hMap(dt, dbt, 1);
        } else
          err(1);
        if (pos > tbts) {
          if (noSt)
            err(0);
          break;
        }
      }
      if (resize)
        cbuf(bt + 131072);
      var lms = (1 << lbt) - 1, dms = (1 << dbt) - 1;
      var lpos = pos;
      for (; ; lpos = pos) {
        var c = lm[bits16(dat, pos) & lms], sym = c >> 4;
        pos += c & 15;
        if (pos > tbts) {
          if (noSt)
            err(0);
          break;
        }
        if (!c)
          err(2);
        if (sym < 256)
          buf[bt++] = sym;
        else if (sym == 256) {
          lpos = pos, lm = null;
          break;
        } else {
          var add = sym - 254;
          if (sym > 264) {
            var i = sym - 257, b2 = fleb[i];
            add = bits(dat, pos, (1 << b2) - 1) + fl[i];
            pos += b2;
          }
          var d2 = dm[bits16(dat, pos) & dms], dsym = d2 >> 4;
          if (!d2)
            err(3);
          pos += d2 & 15;
          var dt = fd[dsym];
          if (dsym > 3) {
            var b2 = fdeb[dsym];
            dt += bits16(dat, pos) & (1 << b2) - 1, pos += b2;
          }
          if (pos > tbts) {
            if (noSt)
              err(0);
            break;
          }
          if (resize)
            cbuf(bt + 131072);
          var end = bt + add;
          if (bt < dt) {
            var shift = dl - dt, dend = Math.min(dt, end);
            if (shift + bt < 0)
              err(3);
            for (; bt < dend; ++bt)
              buf[bt] = dict[shift + bt];
          }
          for (; bt < end; ++bt)
            buf[bt] = buf[bt - dt];
        }
      }
      st.l = lm, st.p = lpos, st.b = bt, st.f = final;
      if (lm)
        final = 1, st.m = lbt, st.d = dm, st.n = dbt;
    } while (!final);
    return bt != buf.length && noBuf ? slc(buf, 0, bt) : buf.subarray(0, bt);
  };
  var et = /* @__PURE__ */ new u8(0);
  var gzs = function(d2) {
    if (d2[0] != 31 || d2[1] != 139 || d2[2] != 8)
      err(6, "invalid gzip data");
    var flg = d2[3];
    var st = 10;
    if (flg & 4)
      st += (d2[10] | d2[11] << 8) + 2;
    for (var zs = (flg >> 3 & 1) + (flg >> 4 & 1); zs > 0; zs -= !d2[st++])
      ;
    return st + (flg & 2);
  };
  var gzl = function(d2) {
    var l = d2.length;
    return (d2[l - 4] | d2[l - 3] << 8 | d2[l - 2] << 16 | d2[l - 1] << 24) >>> 0;
  };
  var zls = function(d2, dict) {
    if ((d2[0] & 15) != 8 || d2[0] >> 4 > 7 || (d2[0] << 8 | d2[1]) % 31)
      err(6, "invalid zlib data");
    if ((d2[1] >> 5 & 1) == +!dict)
      err(6, "invalid zlib data: " + (d2[1] & 32 ? "need" : "unexpected") + " dictionary");
    return (d2[1] >> 3 & 4) + 2;
  };
  function inflateSync(data, opts) {
    return inflt(data, { i: 2 }, opts && opts.out, opts && opts.dictionary);
  }
  function gunzipSync(data, opts) {
    var st = gzs(data);
    if (st + 8 > data.length)
      err(6, "invalid gzip data");
    return inflt(data.subarray(st, -8), { i: 2 }, opts && opts.out || new u8(gzl(data)), opts && opts.dictionary);
  }
  function unzlibSync(data, opts) {
    return inflt(data.subarray(zls(data, opts && opts.dictionary), -4), { i: 2 }, opts && opts.out, opts && opts.dictionary);
  }
  function decompressSync(data, opts) {
    return data[0] == 31 && data[1] == 139 && data[2] == 8 ? gunzipSync(data, opts) : (data[0] & 15) != 8 || data[0] >> 4 > 7 || (data[0] << 8 | data[1]) % 31 ? inflateSync(data, opts) : unzlibSync(data, opts);
  }
  var td = typeof TextDecoder != "undefined" && /* @__PURE__ */ new TextDecoder();
  var tds = 0;
  try {
    td.decode(et, { stream: true });
    tds = 1;
  } catch (e) {
  }

  // node_modules/pmtiles/dist/esm/index.js
  var j = Object.defineProperty;
  var S = Math.pow;
  var d = (o, t) => j(o, "name", { value: t, configurable: true });
  var h2 = (o, t, e) => new Promise((r, n) => {
    var s = (c) => {
      try {
        a(e.next(c));
      } catch (l) {
        n(l);
      }
    }, i = (c) => {
      try {
        a(e.throw(c));
      } catch (l) {
        n(l);
      }
    }, a = (c) => c.done ? r(c.value) : Promise.resolve(c.value).then(s, i);
    a((e = e.apply(o, t)).next());
  });
  var re = d((o, t) => {
    let e = false, r = "", n = L.GridLayer.extend({ createTile: d((s, i) => {
      let a = document.createElement("img"), c = new AbortController(), l = c.signal;
      return a.cancel = () => {
        c.abort();
      }, e || (o.getHeader().then((u) => {
        u.tileType === 1 || u.tileType === 6 ? console.error("Error: archive contains vector tiles, but leafletRasterLayer is for displaying raster tiles. See https://github.com/protomaps/PMTiles/tree/main/js for details.") : u.tileType === 2 ? r = "image/png" : u.tileType === 3 ? r = "image/jpeg" : u.tileType === 4 ? r = "image/webp" : u.tileType === 5 && (r = "image/avif");
      }), e = true), o.getZxy(s.z, s.x, s.y, l).then((u) => {
        if (u) {
          let m = new Blob([u.data], { type: r }), g = window.URL.createObjectURL(m);
          a.src = g;
        } else a.style.display = "none";
        a.cancel = void 0, i(void 0, a);
      }).catch((u) => {
        if (u.name !== "AbortError") throw u;
      }), a;
    }, "createTile"), _removeTile: d(function(s) {
      let i = this._tiles[s];
      i && (i.el.cancel && i.el.cancel(), i.el.src && window.URL.revokeObjectURL(i.el.src), i.el.width = 0, i.el.height = 0, i.el.deleted = true, L.DomUtil.remove(i.el), delete this._tiles[s], this.fire("tileunload", { tile: i.el, coords: this._keyToTileCoords(s) }));
    }, "_removeTile") });
    return new n(t);
  }, "leafletRasterLayer");
  var z = d((o) => (t, e) => {
    if (e instanceof AbortController) return o(t, e);
    let r = new AbortController();
    return o(t, r).then((n) => e(void 0, n.data, n.cacheControl || "", n.expires || ""), (n) => e(n)).catch((n) => e(n)), { cancel: d(() => r.abort(), "cancel") };
  }, "v3compat");
  var A2 = class A3 {
    constructor(t) {
      this.tilev4 = d((t2, e) => h2(this, null, function* () {
        if (t2.type === "json") {
          let g = t2.url.substr(10), p = this.tiles.get(g);
          if (p || (p = new w(g), this.tiles.set(g, p)), this.metadata) {
            let K = yield p.getTileJson(t2.url);
            return e.signal.throwIfAborted(), { data: K };
          }
          let f = yield p.getHeader();
          return e.signal.throwIfAborted(), (f.minLon >= f.maxLon || f.minLat >= f.maxLat) && console.error(`Bounds of PMTiles archive ${f.minLon},${f.minLat},${f.maxLon},${f.maxLat} are not valid.`), { data: { tiles: [`${t2.url}/{z}/{x}/{y}`], minzoom: f.minZoom, maxzoom: f.maxZoom, bounds: [f.minLon, f.minLat, f.maxLon, f.maxLat] } };
        }
        let r = new RegExp(/pmtiles:\/\/(.+)\/(\d+)\/(\d+)\/(\d+)/), n = t2.url.match(r);
        if (!n) throw new Error("Invalid PMTiles protocol URL");
        let s = n[1], i = this.tiles.get(s);
        i || (i = new w(s), this.tiles.set(s, i));
        let a = n[2], c = n[3], l = n[4], u = yield i == null ? void 0 : i.getZxy(+a, +c, +l, e.signal);
        if (e.signal.throwIfAborted(), u) return { data: new Uint8Array(u.data), cacheControl: u.cacheControl, expires: u.expires };
        let m = yield i.getHeader();
        if (m.tileType === 1 || m.tileType === 6) {
          if (this.errorOnMissingTile) throw new Error("Tile not found.");
          return { data: new Uint8Array() };
        }
        return { data: null };
      }), "tilev4");
      this.tile = z(this.tilev4);
      this.tiles = /* @__PURE__ */ new Map(), this.metadata = (t == null ? void 0 : t.metadata) || false, this.errorOnMissingTile = (t == null ? void 0 : t.errorOnMissingTile) || false;
    }
    add(t) {
      this.tiles.set(t.source.getKey(), t);
    }
    get(t) {
      return this.tiles.get(t);
    }
  };
  d(A2, "Protocol");
  var B = A2;
  function b(o, t) {
    return (t >>> 0) * 4294967296 + (o >>> 0);
  }
  d(b, "toNum");
  function N(o, t) {
    let e = t.buf, r = e[t.pos++], n = (r & 112) >> 4;
    if (r < 128 || (r = e[t.pos++], n |= (r & 127) << 3, r < 128) || (r = e[t.pos++], n |= (r & 127) << 10, r < 128) || (r = e[t.pos++], n |= (r & 127) << 17, r < 128) || (r = e[t.pos++], n |= (r & 127) << 24, r < 128) || (r = e[t.pos++], n |= (r & 1) << 31, r < 128)) return b(o, n);
    throw new Error("Expected varint not more than 10 bytes");
  }
  d(N, "readVarintRemainder");
  function x(o) {
    let t = o.buf, e = t[o.pos++], r = e & 127;
    return e < 128 || (e = t[o.pos++], r |= (e & 127) << 7, e < 128) || (e = t[o.pos++], r |= (e & 127) << 14, e < 128) || (e = t[o.pos++], r |= (e & 127) << 21, e < 128) ? r : (e = t[o.pos], r |= (e & 15) << 28, N(r, o));
  }
  d(x, "readVarint");
  function I(o, t, e, r, n) {
    return n === 0 ? r !== 0 ? [o - 1 - e, o - 1 - t] : [e, t] : [t, e];
  }
  d(I, "rotate");
  function q(o, t, e) {
    if (o > 26) throw new Error("Tile zoom level exceeds max safe number limit (26)");
    if (t >= 1 << o || e >= 1 << o) throw new Error("tile x/y outside zoom level bounds");
    let r = ((1 << o) * (1 << o) - 1) / 3, n = o - 1, [s, i] = [t, e];
    for (let a = 1 << n; a > 0; a >>= 1) {
      let c = s & a, l = i & a;
      r += (3 * c ^ l) * (1 << n), [s, i] = I(a, s, i, c, l), n--;
    }
    return r;
  }
  d(q, "zxyToTileId");
  function G(o) {
    let t = 3 * o + 1;
    return t < 4294967296 ? 31 - Math.clz32(t) : 63 - Math.clz32(t / 4294967296);
  }
  d(G, "tileIdToZ");
  function ie(o) {
    let t = G(o) >> 1;
    if (t > 26) throw new Error("Tile zoom level exceeds max safe number limit (26)");
    let e = ((1 << t) * (1 << t) - 1) / 3, r = o - e, n = 0, s = 0, i = 1 << t;
    for (let a = 1; a < i; a <<= 1) {
      let c = a & r / 2, l = a & (r ^ c);
      [n, s] = I(a, n, s, c, l), r = r / 2, n += c, s += l;
    }
    return [t, n, s];
  }
  d(ie, "tileIdToZxy");
  var J = ((s) => (s[s.Unknown = 0] = "Unknown", s[s.None = 1] = "None", s[s.Gzip = 2] = "Gzip", s[s.Brotli = 3] = "Brotli", s[s.Zstd = 4] = "Zstd", s))(J || {});
  function P(o, t) {
    return h2(this, null, function* () {
      if (t === 1 || t === 0) return o;
      if (t === 2) {
        if (typeof globalThis.DecompressionStream == "undefined") return decompressSync(new Uint8Array(o));
        let e = new Response(o).body;
        if (!e) throw new Error("Failed to read response stream");
        let r = e.pipeThrough(new globalThis.DecompressionStream("gzip"));
        return new Response(r).arrayBuffer();
      }
      throw new Error("Compression method not supported");
    });
  }
  d(P, "defaultDecompress");
  var O = ((a) => (a[a.Unknown = 0] = "Unknown", a[a.Mvt = 1] = "Mvt", a[a.Png = 2] = "Png", a[a.Jpeg = 3] = "Jpeg", a[a.Webp = 4] = "Webp", a[a.Avif = 5] = "Avif", a[a.Mlt = 6] = "Mlt", a))(O || {});
  function _(o) {
    return o === 1 ? ".mvt" : o === 2 ? ".png" : o === 3 ? ".jpg" : o === 4 ? ".webp" : o === 5 ? ".avif" : o === 6 ? ".mlt" : "";
  }
  d(_, "tileTypeExt");
  var Y = 127;
  function Q(o, t) {
    let e = 0, r = o.length - 1;
    for (; e <= r; ) {
      let n = r + e >> 1, s = t - o[n].tileId;
      if (s > 0) e = n + 1;
      else if (s < 0) r = n - 1;
      else return o[n];
    }
    return r >= 0 && (o[r].runLength === 0 || t - o[r].tileId < o[r].runLength) ? o[r] : null;
  }
  d(Q, "findTile");
  var T2 = class T3 {
    constructor(t) {
      this.file = t;
    }
    getKey() {
      return this.file.name;
    }
    getBytes(t, e) {
      return h2(this, null, function* () {
        return { data: yield this.file.slice(t, t + e).arrayBuffer() };
      });
    }
  };
  d(T2, "FileSource");
  var D = class D2 {
    constructor(t, e = new Headers(), r = void 0) {
      var a, c;
      this.url = t, this.customHeaders = e, this.credentials = r, this.mustReload = false;
      let n = "";
      "navigator" in globalThis && (n = (c = (a = globalThis.navigator) == null ? void 0 : a.userAgent) != null ? c : "");
      let s = n.indexOf("Windows") > -1, i = /Chrome|Chromium|Edg|OPR|Brave/.test(n);
      this.chromeWindowsNoCache = false, s && i && (this.chromeWindowsNoCache = true);
    }
    getKey() {
      return this.url;
    }
    setHeaders(t) {
      this.customHeaders = t;
    }
    getBytes(t, e, r, n) {
      return h2(this, null, function* () {
        let s, i;
        r ? i = r : (s = new AbortController(), i = s.signal);
        let a = new Headers(this.customHeaders);
        a.set("range", `bytes=${t}-${t + e - 1}`);
        let c;
        this.mustReload ? c = "reload" : this.chromeWindowsNoCache && (c = "no-store");
        let l = yield fetch(this.url, { signal: i, cache: c, headers: a, credentials: this.credentials });
        if (t === 0 && l.status === 416) {
          let p = l.headers.get("Content-Range");
          if (!p || !p.startsWith("bytes */")) throw new Error("Missing content-length on 416 response");
          let f = +p.substr(8);
          a.set("range", `bytes=0-${f - 1}`), l = yield fetch(this.url, { signal: i, cache: "reload", headers: a, credentials: this.credentials });
        }
        let u = l.headers.get("Etag");
        if (u != null && u.startsWith("W/") && (u = null), l.status === 416 || n && u && u !== n) throw this.mustReload = true, new v(`Server returned non-matching ETag ${n} after one retry. Check browser extensions and servers for issues that may affect correct ETag headers.`);
        if (l.status >= 300) throw new Error(`Bad response code: ${l.status}`);
        let m = l.headers.get("Content-Length");
        if (l.status === 200 && (!m || +m > e)) throw s && s.abort(), new Error("Server returned no content-length header or content-length exceeding request. Check that your storage backend supports HTTP Byte Serving.");
        return { data: yield l.arrayBuffer(), etag: u || void 0, cacheControl: l.headers.get("Cache-Control") || void 0, expires: l.headers.get("Expires") || void 0 };
      });
    }
  };
  d(D, "FetchSource");
  var E = D;
  function y(o, t) {
    let e = o.getUint32(t + 4, true), r = o.getUint32(t + 0, true);
    return e * S(2, 32) + r;
  }
  d(y, "getUint64");
  function X(o, t) {
    let e = new DataView(o), r = e.getUint8(7);
    if (r > 3) throw new Error(`Archive is spec version ${r} but this library supports up to spec version 3`);
    return { specVersion: r, rootDirectoryOffset: y(e, 8), rootDirectoryLength: y(e, 16), jsonMetadataOffset: y(e, 24), jsonMetadataLength: y(e, 32), leafDirectoryOffset: y(e, 40), leafDirectoryLength: y(e, 48), tileDataOffset: y(e, 56), tileDataLength: y(e, 64), numAddressedTiles: y(e, 72), numTileEntries: y(e, 80), numTileContents: y(e, 88), clustered: e.getUint8(96) === 1, internalCompression: e.getUint8(97), tileCompression: e.getUint8(98), tileType: e.getUint8(99), minZoom: e.getUint8(100), maxZoom: e.getUint8(101), minLon: e.getInt32(102, true) / 1e7, minLat: e.getInt32(106, true) / 1e7, maxLon: e.getInt32(110, true) / 1e7, maxLat: e.getInt32(114, true) / 1e7, centerZoom: e.getUint8(118), centerLon: e.getInt32(119, true) / 1e7, centerLat: e.getInt32(123, true) / 1e7, etag: t };
  }
  d(X, "bytesToHeader");
  function Z(o) {
    let t = { buf: new Uint8Array(o), pos: 0 }, e = x(t), r = [], n = 0;
    for (let s = 0; s < e; s++) {
      let i = x(t);
      r.push({ tileId: n + i, offset: 0, length: 0, runLength: 1 }), n += i;
    }
    for (let s = 0; s < e; s++) r[s].runLength = x(t);
    for (let s = 0; s < e; s++) r[s].length = x(t);
    for (let s = 0; s < e; s++) {
      let i = x(t);
      i === 0 && s > 0 ? r[s].offset = r[s - 1].offset + r[s - 1].length : r[s].offset = i - 1;
    }
    return r;
  }
  d(Z, "deserializeIndex");
  var R = class R2 extends Error {
  };
  d(R, "EtagMismatch");
  var v = R;
  function V(o, t) {
    return h2(this, null, function* () {
      let e = yield o.getBytes(0, 16384);
      if (new DataView(e.data).getUint16(0, true) !== 19792) throw new Error("Wrong magic number for PMTiles archive");
      let n = e.data.slice(0, Y), s = X(n, e.etag), i = e.data.slice(s.rootDirectoryOffset, s.rootDirectoryOffset + s.rootDirectoryLength), a = `${o.getKey()}|${s.etag || ""}|${s.rootDirectoryOffset}|${s.rootDirectoryLength}`, c = Z(yield t(i, s.internalCompression));
      return [s, [a, c.length, c]];
    });
  }
  d(V, "getHeaderAndRoot");
  function F(o, t, e, r, n, s) {
    return h2(this, null, function* () {
      let i = yield o.getBytes(e, r, s, n.etag), a = yield t(i.data, n.internalCompression), c = Z(a);
      if (c.length === 0) throw new Error("Empty directory is invalid");
      return c;
    });
  }
  d(F, "getDirectory");
  var U = class U2 {
    constructor(t = 100, e = true, r = P) {
      this.cache = /* @__PURE__ */ new Map(), this.maxCacheEntries = t, this.counter = 1, this.decompress = r;
    }
    getHeader(t) {
      return h2(this, null, function* () {
        let e = t.getKey(), r = this.cache.get(e);
        if (r) return r.lastUsed = this.counter++, r.data;
        let n = yield V(t, this.decompress);
        return n[1] && this.cache.set(n[1][0], { lastUsed: this.counter++, data: n[1][2] }), this.cache.set(e, { lastUsed: this.counter++, data: n[0] }), this.prune(), n[0];
      });
    }
    getDirectory(t, e, r, n, s) {
      return h2(this, null, function* () {
        let i = `${t.getKey()}|${n.etag || ""}|${e}|${r}`, a = this.cache.get(i);
        if (a) return a.lastUsed = this.counter++, a.data;
        let c = yield F(t, this.decompress, e, r, n, s);
        return this.cache.set(i, { lastUsed: this.counter++, data: c }), this.prune(), c;
      });
    }
    prune() {
      if (this.cache.size > this.maxCacheEntries) {
        let t = 1 / 0, e;
        this.cache.forEach((r, n) => {
          r.lastUsed < t && (t = r.lastUsed, e = n);
        }), e && this.cache.delete(e);
      }
    }
    invalidate(t) {
      return h2(this, null, function* () {
        this.cache.delete(t.getKey());
      });
    }
  };
  d(U, "ResolvedValueCache");
  var M = class M2 {
    constructor(t = 100, e = true, r = P) {
      this.cache = /* @__PURE__ */ new Map(), this.invalidations = /* @__PURE__ */ new Map(), this.pendingFetches = /* @__PURE__ */ new Map(), this.maxCacheEntries = t, this.counter = 1, this.decompress = r;
    }
    getHeader(t) {
      return h2(this, null, function* () {
        let e = t.getKey(), r = this.cache.get(e);
        if (r) return r.lastUsed = this.counter++, yield r.data;
        let n = new Promise((s, i) => {
          V(t, this.decompress).then((a) => {
            a[1] && this.cache.set(a[1][0], { lastUsed: this.counter++, data: Promise.resolve(a[1][2]) }), s(a[0]), this.prune();
          }).catch((a) => {
            i(a);
          });
        });
        return this.cache.set(e, { lastUsed: this.counter++, data: n }), n;
      });
    }
    trackSignal(t, e, r) {
      e.refs++, r.addEventListener("abort", () => {
        --e.refs <= 0 && this.pendingFetches.get(t) === e && (e.controller.abort(), this.cache.delete(t), this.pendingFetches.delete(t));
      }, { once: true });
    }
    getDirectory(t, e, r, n, s) {
      return h2(this, null, function* () {
        let i = `${t.getKey()}|${n.etag || ""}|${e}|${r}`, a = this.cache.get(i);
        if (a) {
          a.lastUsed = this.counter++;
          let m = this.pendingFetches.get(i);
          return m && this.trackSignal(i, m, s != null ? s : new AbortController().signal), yield a.data;
        }
        let c = new AbortController(), l = { controller: c, refs: 0 };
        this.trackSignal(i, l, s != null ? s : new AbortController().signal), this.pendingFetches.set(i, l);
        let u = new Promise((m, g) => {
          F(t, this.decompress, e, r, n, c.signal).then((p) => {
            this.pendingFetches.delete(i), m(p), this.prune();
          }).catch((p) => {
            g(p);
          });
        });
        return this.cache.set(i, { lastUsed: this.counter++, data: u }), u;
      });
    }
    prune() {
      if (this.cache.size >= this.maxCacheEntries) {
        let t = 1 / 0, e;
        this.cache.forEach((r, n) => {
          r.lastUsed < t && (t = r.lastUsed, e = n);
        }), e && this.cache.delete(e);
      }
    }
    invalidate(t) {
      return h2(this, null, function* () {
        let e = t.getKey();
        if (this.invalidations.get(e)) return yield this.invalidations.get(e);
        this.cache.delete(t.getKey());
        let r = new Promise((n, s) => {
          this.getHeader(t).then((i) => {
            n(), this.invalidations.delete(e);
          }).catch((i) => {
            s(i);
          });
        });
        this.invalidations.set(e, r);
      });
    }
  };
  d(M, "SharedPromiseCache");
  var C = M;
  var H = class H2 {
    constructor(t, e, r) {
      typeof t == "string" ? this.source = new E(t) : this.source = t, r ? this.decompress = r : this.decompress = P, e ? this.cache = e : this.cache = new C();
    }
    getHeader() {
      return h2(this, null, function* () {
        return yield this.cache.getHeader(this.source);
      });
    }
    getZxyAttempt(t, e, r, n) {
      return h2(this, null, function* () {
        let s = q(t, e, r), i = yield this.cache.getHeader(this.source);
        if (n == null || n.throwIfAborted(), t < i.minZoom || t > i.maxZoom) return;
        let a = i.rootDirectoryOffset, c = i.rootDirectoryLength;
        for (let l = 0; l <= 3; l++) {
          let u = yield this.cache.getDirectory(this.source, a, c, i, n);
          n == null || n.throwIfAborted();
          let m = Q(u, s);
          if (m) {
            if (m.runLength > 0) {
              let g = yield this.source.getBytes(i.tileDataOffset + m.offset, m.length, n, i.etag);
              return { data: yield this.decompress(g.data, i.tileCompression), cacheControl: g.cacheControl, expires: g.expires };
            }
            a = i.leafDirectoryOffset + m.offset, c = m.length;
          } else return;
        }
        throw new Error("Maximum directory depth exceeded");
      });
    }
    getZxy(t, e, r, n) {
      return h2(this, null, function* () {
        try {
          return yield this.getZxyAttempt(t, e, r, n);
        } catch (s) {
          if (s instanceof v) return this.cache.invalidate(this.source), yield this.getZxyAttempt(t, e, r, n);
          throw s;
        }
      });
    }
    getMetadataAttempt() {
      return h2(this, null, function* () {
        let t = yield this.cache.getHeader(this.source), e = yield this.source.getBytes(t.jsonMetadataOffset, t.jsonMetadataLength, void 0, t.etag), r = yield this.decompress(e.data, t.internalCompression), n = new TextDecoder("utf-8");
        return JSON.parse(n.decode(r));
      });
    }
    getMetadata() {
      return h2(this, null, function* () {
        try {
          return yield this.getMetadataAttempt();
        } catch (t) {
          if (t instanceof v) return this.cache.invalidate(this.source), yield this.getMetadataAttempt();
          throw t;
        }
      });
    }
    getTileJson(t) {
      return h2(this, null, function* () {
        let e = yield this.getHeader(), r = yield this.getMetadata(), n = _(e.tileType);
        return { tilejson: "3.0.0", scheme: "xyz", tiles: [`${t}/{z}/{x}/{y}${n}`], vector_layers: r.vector_layers, attribution: r.attribution, description: r.description, name: r.name, version: r.version, bounds: [e.minLon, e.minLat, e.maxLon, e.maxLat], center: [e.centerLon, e.centerLat, e.centerZoom], minzoom: e.minZoom, maxzoom: e.maxZoom };
      });
    }
  };
  d(H, "PMTiles");
  var w = H;

  // src/map/local-map.js
  var DIR = "map/";
  var protocol = null;
  function absolutize(style, baseHref) {
    const base2 = new URL(DIR, baseHref).href;
    const abs = (u) => u.startsWith("./") ? base2 + u.slice(2) : u;
    const s = JSON.parse(JSON.stringify(style));
    if (s.sprite) s.sprite = abs(s.sprite);
    if (s.glyphs) s.glyphs = abs(s.glyphs);
    for (const src of Object.values(s.sources || {})) {
      if (src.url && src.url.startsWith("pmtiles://./")) src.url = "pmtiles://" + base2 + src.url.slice("pmtiles://./".length);
    }
    return s;
  }
  async function localStyle(maplibregl, { timeoutMs = 5e3, baseHref = location.href } = {}) {
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), timeoutMs);
      const res = await fetch(new URL(DIR + "style.json", baseHref), { signal: ctl.signal });
      clearTimeout(timer);
      if (!res.ok) return null;
      const style = absolutize(await res.json(), baseHref);
      const url = style.sources.openmaptiles.url.slice("pmtiles://".length);
      const file = new w(url);
      await Promise.race([file.getHeader(), new Promise((_2, rej) => setTimeout(() => rej(new Error("timeout")), timeoutMs))]);
      if (!protocol) {
        protocol = new B();
        maplibregl.addProtocol("pmtiles", protocol.tile);
      }
      protocol.add(file);
      return style;
    } catch {
      return null;
    }
  }

  // src/ui/map.js
  var STYLE_URLS = [
    "https://tiles.openfreemap.org/styles/liberty",
    "https://tiles.openfreemap.org/styles/bright",
    "https://tiles.openfreemap.org/styles/positron"
  ];
  var OFFLINE_STYLE = {
    version: 8,
    sources: {},
    layers: [{ id: "bg", type: "background", paint: { "background-color": "#dfe6ec" } }]
  };
  async function pickStyle() {
    const local = await localStyle(window.maplibregl);
    if (local) return { style: winterizeStyle(local), online: true, local: true };
    for (const url of STYLE_URLS) {
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 5e3);
        const res = await fetch(url, { signal: ctl.signal });
        clearTimeout(timer);
        if (res.ok) return { style: winterizeStyle(await res.json()), online: true };
      } catch {
      }
    }
    return { style: OFFLINE_STYLE, online: false };
  }
  function circlePolygon(center, miles, n = 128) {
    const coords = [];
    const latR = miles / 69;
    const lonR = miles / (69 * Math.cos(center.lat * Math.PI / 180));
    for (let i = 0; i <= n; i++) {
      const a = i / n * 2 * Math.PI;
      coords.push([center.lon + lonR * Math.cos(a), center.lat + latR * Math.sin(a)]);
    }
    return { type: "Feature", geometry: { type: "LineString", coordinates: coords }, properties: {} };
  }
  async function createMap(container, { places, onPlaceClick, onCarClick, center }) {
    const maplibregl = window.maplibregl;
    const { style, online } = await pickStyle();
    const map = new maplibregl.Map({
      container,
      style,
      // Open over the player (a saved game), else over home.
      center: center && Number.isFinite(center.lat) ? [center.lon, center.lat] : [HOME.lon, HOME.lat],
      zoom: center ? 15 : 12.5,
      minZoom: 9,
      maxZoom: 18,
      maxBounds: [[HOME.lon - 0.75, HOME.lat - 0.5], [HOME.lon + 0.75, HOME.lat + 0.5]],
      attributionControl: false
    });
    map.addControl(new maplibregl.AttributionControl({
      compact: false,
      customAttribution: online ? '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> \xA9 <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>' : 'Places \xA9 <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> (map tiles offline)'
    }));
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    const colorExpr = ["match", ["get", "cat"]];
    for (const [id, c] of Object.entries(CATEGORIES)) if (id !== "house") colorExpr.push(id, c.color);
    colorExpr.push("#999");
    const ready = new Promise((resolve) => map.on("load", resolve));
    await ready;
    addDetailIcons(map);
    map.addSource("details", { type: "geojson", data: detailFeatures(places, HOME) });
    map.addLayer({
      id: "details",
      type: "symbol",
      source: "details",
      minzoom: 14,
      filter: ["<=", ["get", "g"], 0.08],
      layout: {
        "icon-image": ["get", "icon"],
        "icon-size": ["interpolate", ["linear"], ["zoom"], 14, 0.75, 16, 1.1, 18, 1.8],
        "icon-rotate": ["match", ["get", "type"], ["car", "debris", "trash", "barricade", "bush"], ["get", "rot"], 0],
        "icon-rotation-alignment": "map",
        "icon-allow-overlap": true,
        "icon-ignore-placement": true
      }
    });
    let detailPopup = null;
    map.on("click", "details", (e) => {
      const f = e.features && e.features[0];
      if (!f || map.queryRenderedFeatures(e.point, { layers: ["places"] }).length) return;
      const info = DETAIL_INFO[f.properties.type];
      if (detailPopup) detailPopup.remove();
      if (f.properties.type === "car" && f.properties.id && onCarClick) {
        const [lon, lat] = f.geometry.coordinates;
        onCarClick(f.properties.id, lat, lon, e.lngLat);
        return;
      }
      detailPopup = new maplibregl.Popup({ closeButton: true, maxWidth: "240px" }).setLngLat(e.lngLat).setHTML(`<h4>${info.label}</h4><p>${info.text}</p>`).addTo(map);
    });
    map.on("mouseenter", "details", () => {
      map.getCanvas().style.cursor = "help";
    });
    map.on("mouseleave", "details", () => {
      map.getCanvas().style.cursor = "";
    });
    map.addSource("edge", { type: "geojson", data: circlePolygon(HOME, MAP_RADIUS_MILES) });
    map.addLayer({
      id: "edge-glow",
      type: "line",
      source: "edge",
      paint: { "line-color": "#a3263b", "line-width": 8, "line-blur": 6, "line-opacity": 0.18 }
    });
    map.addLayer({
      id: "edge",
      type: "line",
      source: "edge",
      paint: { "line-color": "#a3263b", "line-width": 2, "line-dasharray": [4, 3], "line-opacity": 0.8 }
    });
    map.addSource("places", { type: "geojson", data: placesGeo(places, {}) });
    map.addLayer({
      id: "places-ring",
      type: "circle",
      source: "places",
      filter: ["==", ["get", "status"], 0],
      paint: {
        "circle-color": "rgba(0,0,0,0)",
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 4, 13, 9, 16, 15],
        "circle-stroke-color": colorExpr,
        "circle-stroke-width": 1.2,
        "circle-stroke-opacity": ["interpolate", ["linear"], ["zoom"], 11, 0, 12.5, 0.55]
      }
    });
    map.addLayer({
      id: "places",
      type: "circle",
      source: "places",
      paint: {
        "circle-color": ["case", ["==", ["get", "status"], 2], "#9aa5b1", colorExpr],
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 2.5, 13, 5, 16, 9],
        // Your marks: amber ring = partly searched, grey = searched.
        "circle-stroke-color": ["match", ["get", "status"], 2, "#6b7682", 1, "#e3b04b", "#16202a"],
        "circle-stroke-width": [
          "interpolate",
          ["linear"],
          ["zoom"],
          9,
          ["case", ["==", ["get", "status"], 1], 1.6, 0.8],
          14,
          ["case", ["==", ["get", "status"], 1], 3, 1.6]
        ],
        "circle-opacity": ["case", ["==", ["get", "status"], 2], 0.55, 1]
      }
    });
    map.on("click", "places", (e) => {
      const f = e.features && e.features[0];
      if (f) onPlaceClick(f.properties.id, e.lngLat);
    });
    map.on("mouseenter", "places", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "places", () => {
      map.getCanvas().style.cursor = "";
    });
    const homeEl = document.createElement("div");
    homeEl.className = "marker-home";
    homeEl.title = "Home";
    homeEl.innerHTML = "<span>\u2302</span>";
    homeEl.addEventListener("click", (ev) => {
      ev.stopPropagation();
      onPlaceClick("__home", null);
    });
    const homeMarker = new maplibregl.Marker({ element: homeEl }).setLngLat([HOME.lon, HOME.lat]).addTo(map);
    const youEl = document.createElement("div");
    youEl.className = "marker-you";
    youEl.title = "You";
    youEl.innerHTML = "<i></i>";
    const you = new maplibregl.Marker({ element: youEl }).setLngLat([HOME.lon, HOME.lat]).addTo(map);
    for (const [id, sp] of Object.entries(SPOTS)) {
      const el = document.createElement("div");
      el.className = `marker-wild ${sp.kind}`;
      el.title = `${sp.name} (${sp.kind === "fish" ? "fishing" : "hunting"})`;
      el.innerHTML = `<span>${sp.kind === "fish" ? "\u2248" : "\u22C0"}</span>`;
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onPlaceClick(`wild:${id}`, null);
      });
      new maplibregl.Marker({ element: el }).setLngLat([sp.lon, sp.lat]).addTo(map);
    }
    const signMarkers = /* @__PURE__ */ new Map();
    function applyMarks(state3, list) {
      const m = legacyMarks(state3);
      homeEl.classList.toggle("lit", m.litWindow);
      homeEl.classList.toggle("capsule", m.capsule);
      homeEl.title = ["Home", m.litWindow && "the window is lit", m.capsule && "a time capsule is buried here"].filter(Boolean).join(" \xB7 ");
      if (signMarkers.size === m.signs.length) return;
      const byId3 = new Map(list.map((p) => [p.id, p]));
      for (const id of m.signs) {
        if (signMarkers.has(id)) continue;
        const p = byId3.get(id);
        if (!p) continue;
        const el = document.createElement("div");
        el.className = "marker-sign";
        el.title = "Your painted sign";
        signMarkers.set(id, new maplibregl.Marker({ element: el, offset: [12, -12] }).setLngLat([p.lon, p.lat]).addTo(map));
      }
    }
    let seasonKey = "";
    function applySeason(t) {
      const season = seasonOf(t);
      const growth = Math.round(overgrowth(t) * 20) / 20;
      const key = `${season}:${growth}`;
      if (key === seasonKey) return;
      seasonKey = key;
      for (const [id, prop, color] of seasonPaint(season, growth)) {
        if (map.getLayer(id)) map.setPaintProperty(id, prop, color);
      }
      map.setFilter("details", ["<=", ["get", "g"], growth]);
    }
    return {
      map,
      online,
      update(state3, list) {
        applySeason(state3.time);
        map.getSource("places").setData(placesGeo(list, state3.places));
        you.setLngLat([state3.pos.lon, state3.pos.lat]);
        const h3 = state3.homePos || HOME;
        homeMarker.setLngLat([h3.lon, h3.lat]);
        youEl.classList.toggle("at-home", state3.location.kind === "home");
        homeEl.classList.toggle("here", state3.location.kind === "home");
        applyMarks(state3, list);
      },
      flyTo(pos) {
        map.easeTo({ center: [pos.lon, pos.lat], duration: 800 });
      }
    };
  }
  function placesGeo(list, placeStates) {
    return {
      type: "FeatureCollection",
      features: list.map((p) => {
        const ps = placeStates[p.id];
        const left = ps && ps.leftovers && Object.values(ps.leftovers).some((q2) => q2 > 0);
        const status = !ps || !ps.visited ? 0 : ps.zonesDone >= ps.zones && !left ? 2 : 1;
        return {
          type: "Feature",
          geometry: { type: "Point", coordinates: [p.lon, p.lat] },
          properties: { id: p.id, cat: p.cat, status }
        };
      })
    };
  }

  // src/ui/grid.js
  var LS2 = "lastlight.grid.v1";
  var memo = null;
  function savedPos(which) {
    if (!memo) {
      memo = {};
      try {
        memo = JSON.parse(localStorage.getItem(LS2) || "{}") || {};
      } catch {
        memo = {};
      }
    }
    return memo[which] || (memo[which] = {});
  }
  function setPos(which, key, x2, y2, rot) {
    savedPos(which)[key] = [x2, y2, rot ? 1 : 0];
    try {
      localStorage.setItem(LS2, JSON.stringify(memo));
    } catch {
    }
  }
  var esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  var KIND_ICON = { food: "\u{1F96B}", dogfood: "\u{1F9B4}", drink: "\u{1F4A7}", med: "\u271A", tool: "\u{1F527}", batteries: "\u{1F50B}", wear: "\u{1F9E5}", fuel: "\u26FD", part: "\u2699", junk: "\u2699", book: "\u{1F4D5}", misc: "\u25C6", comfort: "\u2665", warm: "\u2668" };
  function gridHtml(which, opts) {
    const L2 = opts.layout;
    const tiles = L2.tiles.map((t) => {
      const url = opts.icon?.(t.id);
      const img = url ? `<img src="${url}" alt="" draggable="false"${t.h >= t.w * 3 ? ' class="tall"' : t.w >= t.h * 3 ? ' class="wide"' : ""}>` : `<span class="ig">${KIND_ICON[opts.kind(t.id)] || "\u25C6"}</span>`;
      const over = t.y + t.h > L2.rows ? " over" : "";
      const sel = opts.selected === `${which}:${t.key}` ? " sel" : "";
      const qty = opts.qtyText(t.q, t.id);
      return `<div class="itile k-${esc(opts.kind(t.id))}${over}${sel}" data-gw="${which}" data-gk="${esc(t.key)}" data-gid="${esc(t.id)}" data-gq="${t.q}"
      style="--x:${t.x};--y:${t.y};--w:${t.w};--h:${t.h}" title="${esc(opts.name(t.id))} \xB7 ${esc(qty)}">${img}
      <span class="in">${esc(opts.name(t.id))}</span>${qty ? `<b class="iq">${esc(qty)}</b>` : ""}</div>`;
    }).join("");
    return `<div class="igrid igrid-${which}" data-grid="${which}" style="--cols:${L2.cols};--rows:${L2.height};--real:${L2.rows}">
    ${L2.height > L2.rows ? `<div class="ig-over" style="--top:${L2.rows}"><span>Over the edge: no room</span></div>` : ""}${tiles}</div>`;
  }
  var H3 = null;
  var bound = false;
  function setGridHandlers(h3) {
    H3 = h3;
    if (bound || typeof document === "undefined") return;
    bound = true;
    let drag = null;
    document.addEventListener("pointerdown", (e) => {
      const t = e.target.closest?.(".itile");
      if (!t || e.button > 0) return;
      const r = t.getBoundingClientRect();
      drag = { el: t, which: t.dataset.gw, key: t.dataset.gk, id: t.dataset.gid, q: Number(t.dataset.gq), sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, ghost: null, rot: false, w: Number(t.style.getPropertyValue("--w")), h: Number(t.style.getPropertyValue("--h")) };
      e.preventDefault();
    });
    document.addEventListener("pointermove", (e) => {
      if (!drag) return;
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
        drag.ghost = drag.el.cloneNode(true);
        drag.ghost.classList.add("ghost");
        const r = drag.el.getBoundingClientRect();
        drag.ghost.style.width = `${r.width}px`;
        drag.ghost.style.height = `${r.height}px`;
        document.body.appendChild(drag.ghost);
        drag.el.classList.add("lifted");
      }
      drag.ghost.style.left = `${e.clientX - drag.ox}px`;
      drag.ghost.style.top = `${e.clientY - drag.oy}px`;
      showDrop(e);
    });
    const end = (e) => {
      if (!drag) return;
      const d2 = drag;
      drag = null;
      clearDrop();
      if (!d2.ghost) return;
      justDragged = performance.now();
      d2.ghost.remove();
      d2.el.classList.remove("lifted");
      const hit = dropTarget(e, d2);
      if (!hit) return;
      if (hit.which === d2.which) H3?.move(d2.which, d2.key, hit.x, hit.y, hit.rot);
      else H3?.transfer(d2.which, hit.which, d2.id, d2.q, hit);
    };
    document.addEventListener("pointerup", end);
    let justDragged = 0;
    document.addEventListener("click", (e) => {
      const t = e.target.closest?.(".itile");
      if (!t || performance.now() - justDragged < 300) return;
      e.stopPropagation();
      setTimeout(() => H3?.select(t.dataset.gw, t.dataset.gk), 0);
    }, true);
    document.addEventListener("pointercancel", () => {
      if (drag?.ghost) drag.ghost.remove();
      drag?.el.classList.remove("lifted");
      drag = null;
      clearDrop();
    });
    document.addEventListener("keydown", (e) => {
      if (!drag?.ghost || e.key !== "r" && e.key !== "R") return;
      drag.rot = !drag.rot;
      [drag.w, drag.h] = [drag.h, drag.w];
      const gw = drag.ghost.offsetWidth;
      const gh = drag.ghost.offsetHeight;
      drag.ghost.style.width = `${gh}px`;
      drag.ghost.style.height = `${gw}px`;
      e.preventDefault();
      e.stopPropagation();
    }, true);
    function dropTarget(e, d2) {
      const g = d2.ghost;
      g.style.display = "none";
      const under = document.elementFromPoint(e.clientX, e.clientY);
      g.style.display = "";
      const grid = under?.closest?.(".igrid");
      if (!grid) return null;
      const which = grid.dataset.grid;
      const r = grid.getBoundingClientRect();
      const cols = Number(grid.style.getPropertyValue("--cols"));
      const cell = r.width / cols;
      const x2 = Math.round((e.clientX - d2.ox - r.left) / cell);
      const y2 = Math.round((e.clientY - d2.oy - r.top) / cell);
      const L2 = H3?.layout?.(which);
      const ok = L2 ? fitsAt(L2, which === d2.which ? d2.key : null, x2, y2, d2.w, d2.h) : true;
      return { which, x: x2, y: y2, rot: d2.rot !== !!L2?.tiles.find((t) => t.key === d2.key)?.rot, ok, grid, cell };
    }
    let mark = null;
    function showDrop(e) {
      const hit = dropTarget(e, drag);
      clearDrop();
      if (!hit) return;
      mark = document.createElement("div");
      mark.className = `idrop${hit.ok || hit.which !== drag.which ? "" : " bad"}`;
      if (hit.which === drag.which) mark.style.cssText = `--x:${hit.x};--y:${hit.y};--w:${drag.w};--h:${drag.h}`;
      else mark.classList.add("all");
      hit.grid.appendChild(mark);
    }
    function clearDrop() {
      mark?.remove();
      mark = null;
    }
  }

  // src/ui/fx.js
  var FX_KEY = "lastlight.fx";
  function fxEnabled() {
    try {
      const v2 = localStorage.getItem(FX_KEY);
      if (v2 !== null) return v2 === "1";
    } catch {
    }
    return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  }
  function setFxEnabled(on) {
    try {
      localStorage.setItem(FX_KEY, on ? "1" : "0");
    } catch {
    }
  }
  function createFx(wrap) {
    const layer = document.createElement("div");
    layer.className = "fx";
    layer.innerHTML = '<div class="fx-season"></div><div class="fx-night"></div><div class="fx-fog"></div><div class="fx-haze"></div><canvas class="fx-fall"></canvas><div class="fx-grid"></div><div class="fx-vignette"></div>';
    wrap.appendChild(layer);
    const canvas2 = layer.querySelector("canvas");
    const ctx = canvas2.getContext("2d");
    let kind = "none";
    let strength = 0;
    let wind = 0;
    let parts = [];
    let raf = 0;
    let enabled = fxEnabled();
    function resize() {
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas2.width = Math.max(1, r.width * dpr);
      canvas2.height = Math.max(1, r.height * dpr);
      canvas2.style.width = `${r.width}px`;
      canvas2.style.height = `${r.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function spawn(w2, h3, anywhere) {
      const snow = kind === "snow" || kind === "leaves";
      return {
        x: Math.random() * (w2 + 200) - 100,
        y: anywhere ? Math.random() * h3 : -10,
        r: kind === "leaves" ? 2.5 + Math.random() * 2.5 : snow ? 1.1 + Math.random() * 2.4 : 0.6 + Math.random() * 0.6,
        c: ["#b5652b", "#c9952f", "#8f4a2a", "#a8892f"][Math.floor(Math.random() * 4)],
        v: snow ? 0.4 + Math.random() * 0.9 : 7 + Math.random() * 5,
        p: Math.random() * Math.PI * 2
      };
    }
    function frame() {
      raf = 0;
      const w2 = canvas2.clientWidth;
      const h3 = canvas2.clientHeight;
      ctx.clearRect(0, 0, w2, h3);
      if (!enabled || kind === "none" || document.hidden) return;
      const want = Math.round((kind === "snow" ? 160 : kind === "leaves" ? 40 : 220) * strength * Math.min(1, w2 * h3 / 6e5 + 0.3));
      while (parts.length < want) parts.push(spawn(w2, h3, true));
      if (parts.length > want) parts.length = want;
      const drift = wind / 12;
      if (kind === "snow") {
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.shadowColor = "rgba(80,110,140,0.55)";
        ctx.shadowBlur = 2;
        for (const s of parts) {
          s.p += 0.02;
          s.y += s.v;
          s.x += Math.sin(s.p) * 0.4 + drift;
          if (s.y > h3 + 5 || s.x < -110 || s.x > w2 + 110) Object.assign(s, spawn(w2, h3, false));
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.shadowBlur = 0;
      } else if (kind === "leaves") {
        for (const s of parts) {
          s.p += 0.05;
          s.y += s.v * 0.9;
          s.x += Math.sin(s.p) * 0.8 + drift * 1.5;
          if (s.y > h3 + 5 || s.x < -110 || s.x > w2 + 110) Object.assign(s, spawn(w2, h3, false));
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.p);
          ctx.fillStyle = s.c;
          ctx.beginPath();
          ctx.ellipse(0, 0, s.r, s.r * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else {
        ctx.strokeStyle = "rgba(60,90,120,0.38)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const s of parts) {
          s.y += s.v;
          s.x += drift * 3;
          if (s.y > h3 + 5 || s.x < -110 || s.x > w2 + 110) Object.assign(s, spawn(w2, h3, false));
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x + drift * 3, s.y + s.v * 1.6);
        }
        ctx.stroke();
      }
      raf = requestAnimationFrame(frame);
    }
    function run2() {
      if (!raf) raf = requestAnimationFrame(frame);
    }
    new ResizeObserver(resize).observe(wrap);
    resize();
    document.addEventListener("visibilitychange", run2);
    return {
      // weather: a weather type id from data/climate.js; night: true or false; windMph: number.
      update({ weather, night, windMph, season }) {
        const windy = weather === "windstorm" || (windMph || 0) >= 12;
        const nextKind = weather === "snow" ? "snow" : weather === "rain" || weather === "heavy_rain" || weather === "ice_storm" ? "rain" : season === "fall" && windy ? "leaves" : "none";
        if (nextKind !== kind) parts = [];
        kind = nextKind;
        strength = weather === "heavy_rain" ? 1 : weather === "rain" ? 0.5 : weather === "ice_storm" ? 0.6 : weather === "snow" ? 0.8 : nextKind === "leaves" ? 1 : 0;
        for (const s of ["winter", "spring", "summer", "fall"]) layer.classList.toggle(`is-${s}`, season === s);
        wind = (windMph || 0) * (weather === "windstorm" ? 1.5 : 1);
        layer.classList.toggle("is-night", !!night);
        layer.classList.toggle("is-fog", weather === "fog");
        layer.classList.toggle("is-smoke", weather === "smoke");
        layer.classList.toggle("is-heat", weather === "heat_wave");
        layer.classList.toggle("is-ice", weather === "ice_storm");
        layer.classList.toggle("is-storm", weather === "windstorm" || weather === "heavy_rain");
        layer.classList.toggle("off", !enabled);
        run2();
      },
      setEnabled(on) {
        enabled = on;
        setFxEnabled(on);
        layer.classList.toggle("off", !on);
        if (!on) ctx.clearRect(0, 0, canvas2.width, canvas2.height);
        run2();
      },
      get enabled() {
        return enabled;
      }
    };
  }

  // src/engine/diagnostics.js
  function diagnostics(state3, { records = 20 } = {}) {
    const w2 = state3.weather || {};
    let saveBytes = null;
    try {
      saveBytes = JSON.stringify(state3).length;
    } catch {
    }
    return {
      day: dayIndex(state3.time) + 1,
      time: state3.time,
      weather: {
        type: w2.type,
        label: weatherInfo(state3)?.label || w2.type,
        high: Math.round(w2.high),
        low: Math.round(w2.low),
        wind: w2.wind,
        spell: w2.spell ? { id: w2.spell.id, daysLeft: w2.spell.daysLeft } : null,
        baseType: w2.baseType || w2.type
      },
      pacer: pacerInfo(state3),
      decay: decayInfo(state3),
      systems: gameSystems().list().map((s) => ({ id: s.id, order: s.order, version: s.version, saved: state3.systemVersions?.[s.id] ?? null, catchUp: s.catchUp || null })),
      rng: { shared: state3.rngState, streams: { ...state3.rngStreams || {} } },
      saveBytes,
      deep: activity.isDeep(),
      activity: activity.records(records)
    };
  }
  function setDeepActivity(on) {
    activity.setDeep(on);
  }
  function activityText(r) {
    const head = `#${r.n} ${r.action} (${r.minutes} min)`;
    const rng = r.rng ? [r.rng.shared ? "game rng" : null, ...r.rng.streams].filter(Boolean).join(", ") : "";
    const out = [head];
    for (const l of r.lines) out.push(`  [${l.sys ? `${l.sys}.${l.hook}` : "action"}] ${l.text}`);
    if (rng) out.push(`  rng: ${rng}`);
    if (r.changed) out.push(`  changed: ${r.changed.join(", ") || "(none)"}`);
    return out.join("\n");
  }

  // src/engine/worldgrid.js
  var WORLD_CELL_METERS = DEFAULT_CELL_METERS;
  var WORLD_GRID = createGrid({ origin: HOME, cellMeters: WORLD_CELL_METERS, radiusMiles: MAP_RADIUS_MILES });
  var cellKeyAt = (pos) => WORLD_GRID.cellAt(pos).key;

  // src/engine/streetwalk.js
  var M_PER_MILE = 1609.344;
  var MAX_STEP_M = 250;
  var EVENT_EVERY_MILES = 0.5;
  var M_PER_DEG_LAT2 = 111320;
  function metersBetween(a, b2) {
    const dz = (a.lat - b2.lat) * M_PER_DEG_LAT2;
    const dx = (a.lon - b2.lon) * M_PER_DEG_LAT2 * Math.cos((a.lat + b2.lat) / 2 * Math.PI / 180);
    return Math.hypot(dx, dz);
  }
  function walkState(state3) {
    if (!state3.streetWalk || typeof state3.streetWalk !== "object") state3.streetWalk = { m: 0, eventMiles: 0 };
    return state3.streetWalk;
  }
  function enterStreet(state3) {
    if (state3.dead) return null;
    const cell = cellKeyAt(state3.pos);
    state3.location = { kind: "street", cell };
    walkState(state3);
    return cell;
  }
  function streetMove(state3, pos) {
    if (state3.dead) return { ok: false, why: "dead" };
    if (!pos || !Number.isFinite(pos.lat) || !Number.isFinite(pos.lon)) return { ok: false, why: "bad position" };
    const d2 = metersBetween(state3.pos, pos);
    if (d2 > MAX_STEP_M) return { ok: false, why: "too far in one step" };
    const w2 = walkState(state3);
    if (state3.location?.kind !== "street") enterStreet(state3);
    state3.pos = { lat: pos.lat, lon: pos.lon };
    state3.location.cell = cellKeyAt(state3.pos);
    state3.stats.miles += d2 / M_PER_MILE;
    w2.m += d2;
    w2.eventMiles += d2 / M_PER_MILE;
    const mPerMin = walkSpeed(state3).mph * M_PER_MILE / 60;
    const minutes = Math.floor(w2.m / mPerMin);
    if (minutes > 0) {
      w2.m -= minutes * mPerMin;
      advanceTime(state3, minutes, "walk");
    }
    if (!state3.dead && w2.eventMiles >= EVENT_EVERY_MILES) {
      w2.eventMiles -= EVENT_EVERY_MILES;
      roadEvent(state3);
    }
    if (!state3.dead && state3.player.energy <= 0) {
      log(state3, "You are too tired to walk on. You sit down by a wall and sleep.", "warn");
      advanceTime(state3, 180, "sleep");
    }
    return { ok: !state3.dead, minutes, cell: state3.location.cell };
  }
  var DOOR_RANGE_M = 80;
  function enterPlaceFromStreet(state3, placeId) {
    const place = getPlace(placeId);
    if (!place) return { ok: false, why: "no such place" };
    if (metersBetween(state3.pos, place) > DOOR_RANGE_M) return { ok: false, why: "not at the door" };
    state3.location = { kind: "place", id: placeId };
    log(state3, `You arrive at ${place.name}.`.replace("..", "."), "travel");
    enterPlace(state3, place);
    return { ok: true };
  }

  // src/render/streets/snow.js
  function snowFromScene(sc) {
    if (!sc) return 0;
    const k = Math.max(0, Math.min(1, Number(sc.precipStrength ?? 0.6) || 0));
    if (sc.precip === "snow") return 0.45 + 0.55 * k;
    if (sc.ice) return 0.25;
    if (Number.isFinite(sc.airF) && sc.airF <= 28) return 0.12;
    return 0;
  }

  // src/ui/app.js
  var state = null;
  var mapApi = null;
  var popup = null;
  var fx = null;
  var openWings = /* @__PURE__ */ new Set();
  var $ = (sel) => document.querySelector(sel);
  var esc2 = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var STAT_INFO = {
    food: { label: "Food" },
    water: { label: "Water" },
    warmth: { label: "Warmth" },
    energy: { label: "Energy" },
    health: { label: "Health" },
    morale: { label: "Morale" }
  };
  function statRow(k, p, withEffect) {
    const v2 = Math.round(p[k]);
    const max2 = k === "energy" ? p.energyMax : 100;
    const st = statStage(k, p[k]);
    const cls = ["ok", "warn", "bad", "bad"][st.stage];
    return `<div class="stat ${cls}"><span class="sl">${STAT_INFO[k].label}</span>
      <span class="bar"><i style="width:${v2}%"></i>${max2 < 100 ? `<s style="left:${max2}%"></s>` : ""}</span>
      <span class="sv">${v2}</span><span class="sw">${st.word}</span>${withEffect && st.effect ? `<span class="se">${esc2(st.effect)}</span>` : ""}</div>`;
  }
  function riskChips() {
    return risks(state).map((r) => ["risk", r.text]);
  }
  async function start() {
    setPlaces(window.LL_PLACES || []);
    state = loadGame();
    bindEvents();
    initGridHandlers();
    initSound();
    fx = createFx($("#mapwrap"));
    $("#legend").innerHTML = Object.entries(CATEGORIES).filter(([k]) => k !== "house").map(([, c]) => `<span><i style="background:${c.color}"></i>${c.label}</span>`).join("") + '<span><i class="part"></i>Visited: more to search or items left</span><span><i class="done"></i>All searched</span><span><i style="background:#4aa3d8"></i>Fishing spot</span><span><i style="background:#7fae5a"></i>Hunting spot</span><span><i class="edge"></i>15-mile edge</span>';
    try {
      mapApi = await createMap($("#map"), { places: allPlaces(), onPlaceClick: showPlacePopup, onCarClick: showCarPopup, center: state?.pos });
      window.__llMap = mapApi.map;
      const showCoords = () => {
        const c = mapApi.map.getCenter();
        $("#coords").textContent = `${Math.abs(c.lat).toFixed(4)}\xB0${c.lat >= 0 ? "N" : "S"}  ${Math.abs(c.lng).toFixed(4)}\xB0${c.lng >= 0 ? "E" : "W"}  \xB7  Z${mapApi.map.getZoom().toFixed(1)}`;
      };
      mapApi.map.on("move", showCoords);
      showCoords();
    } catch (e) {
      console.error(e);
      $("#map").innerHTML = '<div class="map-error">The map could not load. You can still play from the panel.</div>';
    }
    if (!state) showIntro();
    else render();
  }
  function commit(focus) {
    saveGame(state);
    render();
    if (focus && mapApi) mapApi.flyTo(state.pos);
    if (state.dead) showDeath();
    else if (state.pendingPrompt === "name_dog") showNameDog();
  }
  function act(kind, a, b2, c) {
    const wasDead = !!state.dead;
    perform(state, kind, a, b2, c);
    soundForAction(kind, a, b2);
    afterAction2();
    if (!wasDead && state.dead) recordRun(state);
    commit();
  }
  function render() {
    if (!state) return;
    renderHeader();
    renderStats();
    renderLocation();
    renderItems();
    renderHome();
    renderDog();
    renderLog();
    renderHud();
    updateSound();
    if (mapApi) mapApi.update(state, allPlaces());
  }
  function updateSound() {
    const loc = state.location || {};
    const home = loc.kind === "home";
    const h3 = state.home || {};
    const scene = sceneEnv(state);
    setAmbience(scene, {
      inside: home || document.body.classList.contains("inside-open"),
      home,
      fire: (h3.fireHours || 0) > 0,
      electric: !!h3.heaterOn || built(state, "led_lights") && scene.daylight < 0.3 && (h3.battery || 0) > 0.2
    });
  }
  function renderHud() {
    const t = state.time;
    const night = isNight(t);
    const w2 = state.weather;
    const p = state.player;
    const low = needWarnings(state).map((n) => n.word);
    const rk = risks(state).length;
    $("#hud").innerHTML = `
    <span class="h-day">DAY ${dayIndex(t) + 1}</span>
    <span class="h-time">${formatClock(t)}</span>
    <span class="h-season">${SEASONS[seasonOf(t)].label}</span>
    <span class="h-wx">${night ? "\u263E" : "\u2600"} ${esc2(weatherInfo(state).label)}</span>
    <span class="h-temp">${Math.round(airTemp(state, t))}\xB0F</span>
    ${low.length ? `<span class="h-alert">\u26A0 ${esc2(low.join(" \xB7 "))}</span>` : ""}${rk ? `<span class="h-risk">${rk} risk${rk > 1 ? "s" : ""}</span>` : ""}`;
    $("#hud").hidden = false;
    if (fx) fx.update({ weather: w2.type, night, windMph: w2.wind, season: seasonOf(t) });
  }
  function renderHeader() {
    const t = state.time;
    const sun = sunFor(t);
    const night = isNight(t);
    const air = Math.round(airTemp(state, t));
    const w2 = state.weather;
    const sunText = night ? `Sunrise ${formatClock(dayIndex(t) * 1440 + sun.rise)}` : `Sunset ${formatClock(dayIndex(t) * 1440 + sun.set)}`;
    $("#clock").innerHTML = `
    <div class="eyebrow">Status</div>
    <div class="day">Day ${dayIndex(t) + 1}</div>
    <div class="when">${formatDate(t)} \xB7 <b>${formatClock(t)}</b> ${night ? '<span class="badge night">Night</span>' : '<span class="badge day">Day</span>'}</div>
    <div class="wx">${SEASONS[seasonOf(t)].label} \xB7 ${esc2(weatherInfo(state).label)} \xB7 ${air}\xB0F outside \xB7 wind ${w2.wind} mph \xB7 ${sunText}</div>
    ${outlookHtml()}`;
  }
  function outlookHtml() {
    const o = weatherOutlook(state);
    const fx2 = o.effects.map((e) => `<li class="wx-${e.level}">${esc2(e.text)}</li>`).join("");
    return `<div class="wx-next">Weather changes at ${o.next.atText} (in ${formatDuration(o.next.inMinutes)}). Low tonight ${o.next.lowF}\xB0F.</div>${fx2 ? `<ul class="wx-fx">${fx2}</ul>` : ""}`;
  }
  function tripRisks(t) {
    const p = state.player;
    if (!(t.miles > 2 || t.darkOnArrival)) return [];
    const water = state.carried.water_bottle || 0;
    return [
      p.health < 50 && "your health is low",
      p.injuries.some((i) => !i.bandaged) && "a wound is not bandaged",
      p.illness?.infection && "an infection is not treated",
      water < 0.5 && "you carry less than 2 qt of water",
      t.darkOnArrival && !((state.carried.flashlight || 0) > 0 && p.lightHours > 0) && "it will be dark and you have no light",
      p.energy < 30 && "you are very tired",
      p.warmth < 40 && "you are cold"
    ].filter(Boolean);
  }
  function tripHtml(dest) {
    const t = tripPreview(state, dest);
    const risks2 = tripRisks(t);
    const fx2 = t.weather.effects.filter((e) => e.level !== "ok").map((e) => esc2(e.text)).join("<br>");
    return `${risks2.length ? `<p class="warn-line">\u26A0 Think first: ${esc2(risks2.join("; "))}.</p>` : ""}<p>${describeTrip(state, t)}<br>You arrive at ${t.endText}${t.darkOnArrival ? " (dark)" : ""}.${t.dayStartText ? `<br><small>${esc2(t.dayStartText)}</small>` : ""}</p>${t.slowBecause.length ? `<p><small>Slow: ${t.slowBecause.join(", ")}</small></p>` : ""}${fx2 ? `<p class="wx-trip"><small>${fx2}</small></p>` : ""}`;
  }
  function freshTag(id) {
    const l = stageLabel(state, id);
    return l ? ` <small class="fresh-${l.toLowerCase()}">${l}</small>` : "";
  }
  function clothesHtml() {
    const p = state.player;
    normalizeWorn(p);
    const rows = SLOTS.map((sl) => {
      const id = p.worn[sl];
      const it = id && ITEMS[id];
      const tags = it ? [`+${it.warmth || 0}\xB0F`, it.wind ? `wind ${Math.round(it.wind * 100)}%` : "", it.waterproof ? "waterproof" : "", it.wetWarm ? "warm when wet" : "cold when wet"].filter(Boolean).join(" \xB7 ") : "";
      return `<li><span>${esc2(SLOT_NAMES[sl])}</span><span class="q">${it ? esc2(it.name) : "\u2014"}</span><span class="b">${it ? `<small>${esc2(tags)}</small> <button class="small" data-use="${sl}" data-verb="take_off">Take off</button>` : ""}</span></li>`;
    }).join("");
    const out = environment(state, "walk");
    const feltOut = Math.round(feltTemp(state, "walk", out));
    return `<h5>Clothes</h5><ul class="inv wear">${rows}</ul>
    <p class="hint">Feels like ${Math.round(feltTemp(state, "rest"))}\xB0F here \xB7 ${feltOut}\xB0F outside now \xB7 Wet ${Math.round(p.wetness || 0)}%${p.wet ? " (wet through: cotton and down lose heat)" : ""}</p>`;
  }
  var skillsOpen = false;
  var clothesOpen = false;
  var goalsOpen = false;
  function afterAction2() {
    if (!state || state.dead) return;
    if (boardOpen(state) && !state.player.goals?.announced) {
      ensureGoals(state).announced = true;
      log(state, "A week alive. You start to think about more than the next meal: what could you keep, fix or leave behind? (Legacy, under your skills.)", "hint");
    }
    checkGoals(state);
  }
  function goalsHtml() {
    if (!boardOpen(state)) return "";
    const g = ensureGoals(state);
    const rows = g.picked.map((id) => {
      const pr = goalProgress(state, id);
      const steps = pr.steps.map((st) => `<li class="${st.done ? "done" : ""}">${st.done ? "\u2713" : "\u25CB"} ${esc2(st.text)}</li>`).join("");
      return `<div class="goal"><div class="goal-h"><b>${esc2(pr.goal.title)}</b><span class="goal-k">${esc2(GOAL_KINDS[pr.goal.kind].label)}</span><span class="goal-n">${pr.done} / ${pr.total}</span>
      <button class="link goal-drop" data-goaldrop="${id}" ${canChange(state) ? "" : "disabled"} title="${canChange(state) ? "Put this goal aside (steps done are kept)" : `You can change a goal once per ${CHANGE_GAP_DAYS} days`}">Put aside</button></div><ul class="goal-steps">${steps}</ul></div>`;
    }).join("");
    const free = MAX_GOALS - g.picked.length;
    const choose = free > 0 ? `<button data-goalboard="1">Choose a goal (${free} free)</button>` : "";
    const empty = g.picked.length ? "" : '<p class="hint">Choose what the last person keeps, fixes, records or leaves behind. Each step done lifts your morale a little.</p>';
    const fresh = !g.picked.length;
    return `<details class="goals"${goalsOpen || fresh ? " open" : ""}><summary>Legacy${fresh ? ' <span class="badge-new">New</span>' : ""}</summary>${empty}${rows}${choose}</details>`;
  }
  function showGoalBoard() {
    const g = ensureGoals(state);
    const groups = Object.entries(GOAL_KINDS).map(([kind, k]) => {
      const items = GOALS.filter((x2) => x2.kind === kind).map((x2) => {
        const on = g.picked.includes(x2.id);
        const pr = goalProgress(state, x2.id);
        return `<div class="gb-goal"><div><b>${esc2(x2.title)}</b> <span class="hint">${pr.total} steps${pr.done ? `, ${pr.done} done` : ""}</span><p class="hint">${esc2(x2.why)}</p></div>
        <button data-goalpick="${x2.id}" ${on || g.picked.length >= MAX_GOALS ? "disabled" : ""}>${on ? "Chosen" : "Choose"}</button></div>`;
      }).join("");
      return `<h4>${esc2(k.label)} <span class="hint">${esc2(k.hint)}</span></h4>${items}`;
    }).join("");
    modal(`<h3>Legacy</h3><p class="hint">Work on up to ${MAX_GOALS} goals. They give morale, not power. You can put a goal aside once per ${CHANGE_GAP_DAYS} days; steps done are kept.</p>
    <div class="gb">${groups}</div><div class="col"><button class="link" id="cancel">Close</button></div>`, (m) => {
      m.querySelector("#cancel").addEventListener("click", closeModal);
      m.querySelectorAll("[data-goalpick]").forEach((b2) => b2.addEventListener("click", () => {
        const why = pickGoal(state, b2.dataset.goalpick);
        if (why) {
          alert(why);
          return;
        }
        goalsOpen = true;
        closeModal();
        commit();
      }));
    });
  }
  document.addEventListener("toggle", (e) => {
    if (!e.target.classList) return;
    if (e.target.classList.contains("skills")) skillsOpen = e.target.open;
    if (e.target.classList.contains("clothes")) clothesOpen = e.target.open;
    if (e.target.classList.contains("goals")) goalsOpen = e.target.open;
  }, true);
  function skillsHtml(open) {
    const rows = allSkills(state).map((k) => {
      const sk = SKILLS[k.key];
      const next2 = k.next == null ? "max level" : `${k.next} xp to level ${k.level + 1}`;
      return `<div class="skill" title="${esc2(`${sk.how} ${sk.perLevel}`)}"><span class="sl">${esc2(k.name)}</span><span class="lv">${k.level}</span><span class="bar"><i style="width:${Math.round(k.frac * 100)}%"></i></span><span class="sn">${esc2(next2)}</span><span class="sh">${esc2(sk.perLevel)}</span></div>`;
    }).join("");
    const read2 = (state.skills && state.skills.books || []).length;
    const bg = backgroundText(state);
    return `<details class="skills"${open || skillsOpen ? " open" : ""}><summary>Skills</summary>${bg ? `<p class="hint bg-line">Before: ${esc2(bg)}</p>` : ""}${rows}<p class="hint">You learn by doing. A book teaches a skill once${read2 ? ` (${read2} read)` : ""}.</p></details>`;
  }
  function renderStats() {
    const p = state.player;
    const rows = Object.keys(STAT_INFO).map((k) => statRow(k, p, true)).join("");
    const chips = riskChips();
    if (p.weak) chips.push(["warn", `Weak (Energy max ${p.energyMax})`]);
    if (p.wet) chips.push(["bad", "Wet"]);
    for (const i of p.injuries) chips.push(["bad", `${injuryName(i)}${i.bandaged ? " (bandaged)" : ""}`]);
    if (p.illness.infection) chips.push(["bad", `Infection${p.illness.infection.abxH != null ? " (on antibiotics)" : ""}`]);
    if (p.illness.stomachH > 0) chips.push(["bad", "Stomach bug"]);
    if (p.painH > 0) chips.push(["ok", "Pain pills"]);
    if (p.warmFedH > 0) chips.push(["ok", `Warm and fed (${Math.ceil(p.warmFedH)} h)`]);
    const felt = Math.round(feltTemp(state, "rest"));
    chips.push(["", `Feels like ${felt}\xB0F`]);
    if ((state.carried.flashlight || 0) > 0) chips.push([p.lightHours > 0 ? "" : "warn", `Flashlight ${p.lightHours.toFixed(1)} h`]);
    if (p.wetness >= 10) chips.push([p.wetness >= 50 ? "bad" : "warn", `Wet ${Math.round(p.wetness)}%`]);
    chips.push(["", `Wearing: ${wornText(p)}`]);
    $("#stats").innerHTML = '<div class="eyebrow">Vitals</div>' + rows + `<div class="chips">${chips.map(([c, t]) => `<span class="chip ${c}">${esc2(t)}</span>`).join("")}</div><details class="clothes"${clothesOpen ? " open" : ""}><summary>Clothes</summary>${clothesHtml()}</details>` + skillsHtml(false) + goalsHtml();
  }
  function renderLocation() {
    const loc = state.location;
    let sub = "";
    if (loc.kind === "place") {
      const p = getPlace(loc.id);
      sub = CATEGORIES[p.cat].label;
    } else if (loc.kind === "home") sub = "Your house. One story, a fireplace, solar panels and a home battery.";
    else if (loc.kind === "wild") sub = wildSub(SPOTS[loc.id]);
    else if (loc.kind === "car") sub = "An abandoned car at the curb. Zoom in on the map to find more.";
    else if (loc.kind === "street") sub = "Out on the street. Walk on in 3D, or tap a place on the map.";
    else sub = "A house. Search it room by room.";
    if (!streetCells) loadStreetIndex().then(() => {
      if (state) renderLocation();
    });
    const acts = listActions(state).map((a) => {
      if (a.id === "walk_out" && !a.disabled && !streetsHere()) a = { ...a, disabled: "No 3D streets here yet (about 6 km around your home)" };
      const dis = a.disabled ? "disabled" : "";
      const note = a.disabled ? a.disabled : a.note || "";
      return `<button class="act${a.risk && !a.disabled ? " risky" : ""}" data-act="${a.id}" ${dis}><span>${esc2(a.label)}</span>${note ? `<small>${esc2(note)}</small>` : ""}</button>`;
    }).join("");
    const hint = loc.kind !== "house" ? '<p class="hint">Tap a dot on the map to walk to a real place.</p>' : "";
    $("#location").innerHTML = `<div class="eyebrow">Location</div><h2>${esc2(locationLabel(state))}</h2><p class="sub">${esc2(sub)}</p><div class="acts">${acts}</div>${hint}`;
  }
  function qtyText(q2) {
    return Number.isInteger(q2) ? String(q2) : q2.toFixed(2).replace(/0$/, "");
  }
  function useButtons(id, from) {
    return itemUses(state, id).map((u) => `<button data-use="${id}" data-verb="${u.verb}" data-from="${from}"${u.disabled ? " disabled" : ""}${u.note ? ` title="${esc2(u.note)}"` : ""}>${esc2(u.label)}${u.verb === "salvage" && u.note ? ` <small>${esc2(u.note)}</small>` : ""}</button>${u.disabled && u.note && u.verb !== "salvage" ? `<small class="need">${esc2(u.note)}</small>` : ""}`).join("");
  }
  var KIND_GROUPS = [
    ["Food", ["food", "dogfood"]],
    ["Water", ["drink"]],
    ["Medicine", ["med"]],
    ["Light and tools", ["tool", "batteries"]],
    ["Clothes", ["wear"]],
    ["Fuel and parts", ["fuel", "part", "junk"]],
    ["Books", ["book"]],
    ["Other", ["misc", "comfort", "warm"]]
  ];
  function groupOf(id) {
    const k = ITEMS[id] ? ITEMS[id].kind : "misc";
    const i = KIND_GROUPS.findIndex(([, kinds]) => kinds.includes(k));
    return i < 0 ? KIND_GROUPS.length - 1 : i;
  }
  function sortedIds(bag) {
    return Object.keys(bag).sort((a, b2) => groupOf(a) - groupOf(b2) || itemName(a).localeCompare(itemName(b2)));
  }
  var gridSel = null;
  var gridLayouts = {};
  function hereGridCols() {
    return GRID_COLS + 2;
  }
  function buildGrid(which) {
    const bag = which === "pack" ? state.carried : hereBag(state);
    const gb = which === "pack" ? gridBag(state) : bag;
    const tiles = tilesFor(gb, sortedIds(gb));
    const cols = which === "pack" ? GRID_COLS : hereGridCols();
    const rows = which === "pack" ? packSize(state).rows : Math.max(4, Math.ceil(tiles.reduce((a, t) => a + t.w * t.h, 0) / cols));
    let L2 = layoutGrid(tiles, cols, rows, savedPos(which === "pack" ? "pack" : `here:${state.location.kind}:${state.location.id || ""}`));
    if (L2.overflow) {
      const auto = layoutGrid(tiles, cols, rows);
      if (auto.overflow < L2.overflow) L2 = auto;
    }
    gridLayouts[which] = L2;
    return L2;
  }
  function packText() {
    const u = packUse(state);
    return `Pack ${u.used} / ${u.total} cells${u.over ? " (over full)" : ""}`;
  }
  function iconUrl(id) {
    return window.LLInside3D?.iconCache?.get(id) || null;
  }
  var iconTimer = 0;
  function wantIcons(ids) {
    const miss = ids.filter((id) => !window.LLInside3D?.iconCache?.has(id));
    if (!miss.length) return;
    loadInside3d().then((api) => api.itemIcons?.(miss, () => {
      clearTimeout(iconTimer);
      iconTimer = setTimeout(refreshGrids, 120);
    })).catch(() => {
    });
  }
  function refreshGrids() {
    if (!state) return;
    if ($("#items")) renderItems();
    insideRefresh?.();
  }
  function gridOpts(which) {
    return {
      layout: buildGrid(which),
      name: itemName,
      kind: (id) => ITEMS[id]?.kind || "misc",
      qtyText: (q2, id) => q2 === 1 && sizeOf(id).stack === 1 ? "" : qtyText(q2),
      icon: iconUrl,
      selected: gridSel
    };
  }
  function selectedHtml(compact) {
    if (!gridSel) return "";
    const [which, key] = gridSel.split(/:(.*)/s);
    const id = key.split("#")[0];
    const bag = which === "pack" ? state.carried : hereBag(state);
    if (!bag[id]) {
      gridSel = null;
      return "";
    }
    const it = ITEMS[id];
    const home = state.location.kind === "home";
    const from = which === "pack" ? "carried" : "storage";
    const uses = which === "pack" || home ? useButtons(id, from) : "";
    const move = which === "pack" ? `<button data-drop="${id}">${home ? "Store" : "Drop"}</button>` : `<button class="primary" data-take="${id}">Take</button>`;
    const w2 = Math.round(it.weight * bag[id] * 10) / 10;
    return `<div class="isel${compact ? " compact" : ""}"><img class="isel-img" src="${iconUrl(id) || ""}" alt=""${iconUrl(id) ? "" : " hidden"}>
    <div><b>${esc2(it.name)}${freshTag(id)}</b><small>${qtyText(bag[id])} ${esc2(it.unit)} \xB7 ${sizeOf(id).w}\xD7${sizeOf(id).h} cells${which === "pack" ? "" : " \xB7 not yours yet"}</small></div>
    <div class="isel-b">${uses}${move}</div></div>`;
  }
  function initGridHandlers() {
    setGridHandlers({
      layout: (which) => gridLayouts[which],
      select: (which, key) => {
        const k = `${which}:${key}`;
        gridSel = gridSel === k ? null : k;
        refreshGrids();
      },
      move: (which, key, x2, y2, rot) => {
        const L2 = gridLayouts[which];
        const t = L2?.tiles.find((v2) => v2.key === key);
        if (!t) return;
        const w2 = rot !== t.rot ? t.h : t.w;
        const h3 = rot !== t.rot ? t.w : t.h;
        if (!fitsAt(L2, key, x2, y2, w2, h3)) return;
        setPos(which === "pack" ? "pack" : `here:${state.location.kind}:${state.location.id || ""}`, key, x2, y2, rot);
        refreshGrids();
      },
      transfer: (from, to, id, qty, hit) => {
        const n0 = state.log.length;
        if (from === "here" && to === "pack") act("take", id, qty);
        else if (from === "pack" && to === "here") act("drop", id, qty);
        else return;
        const L2 = buildGrid(to);
        const t = L2.tiles.find((v2) => v2.id === id && v2.key.endsWith("#0"));
        if (t && hit && fitsAt(L2, t.key, hit.x, hit.y, t.w, t.h)) setPos(to === "pack" ? "pack" : `here:${state.location.kind}:${state.location.id || ""}`, t.key, hit.x, hit.y, t.rot);
        gridSel = null;
        const said = state.log.slice(n0).map((e) => e.text).join(" ");
        insideToast?.(said);
        refreshGrids();
      }
    });
  }
  function renderItems() {
    const loc = state.location;
    const home = loc.kind === "home";
    const hereTitle = home ? "House storage" : "Items you found here";
    const hereTag = home ? "stored" : "not yours yet";
    const here = hereBag(state);
    const takeAll2 = Object.keys(here).length && !home ? '<button class="small" data-takeall="1">Take all that fits</button>' : "";
    const hereO = gridOpts("here");
    const packO = gridOpts("pack");
    const use = packUse(state);
    const over = use.over;
    const fill = Math.min(100, Math.round(use.used / Math.max(1, use.total) * 100));
    wantIcons([...Object.keys(here), ...Object.keys(state.carried)]);
    const hereBody = Object.keys(here).length ? gridHtml("here", hereO) : `<p class="empty">${home ? "Nothing stored." : "Nothing here yet. Search to find items."}</p>`;
    $("#items").innerHTML = `
    <p class="stock">${esc2(stockLine(state))} <small>at rest, carried + stored at home</small></p>
    ${selectedHtml(false)}
    <div class="grids">
    <section class="bag bag-pack">
      <h3><span class="bag-ico" aria-hidden="true">\u25A3</span>In your pack <span class="bag-tag">yours</span>
        <span class="${over ? "bad" : ""}">${use.used} / ${use.total} cells${over ? " (over full: slow)" : ""}</span></h3>
      <div class="bag-load${over ? " over" : ""}"><i style="width:${fill}%"></i></div>
      ${gridHtml("pack", packO)}
      <p class="hint">${wearsPack(state) ? `Backpack on (worn, like clothes): big grid.${state.player.worn?.back ? ' <button class="small" data-use="back" data-verb="take_off">Take it off</button>' : ""}` : "No backpack: pockets and hands only. Find a backpack for a bigger grid."} Drag to move \xB7 R turns a tile while you drag \xB7 tap for buttons.</p>
    </section>
    <section class="bag bag-here${home ? " bag-home" : ""}">
      <h3><span class="bag-ico" aria-hidden="true">${home ? "\u2302" : "\u2315"}</span>${hereTitle} <span class="bag-tag">${hereTag}</span> ${takeAll2}</h3>
      ${hereBody}
      <p class="hint">Drag a tile into your pack to take it${home ? "" : ", or drag from your pack to here to drop it"}.</p>
    </section>
    </div>`;
  }
  function renderHome() {
    const h3 = state.home;
    const atHome = state.location.kind === "home";
    const pct = Math.round(h3.battery / h3.batteryMax * 100);
    const pw = powerSummary(state);
    const hrs = (x2) => x2 >= 10 ? `${Math.round(x2)} h` : `${x2.toFixed(1)} h`;
    $("#home").innerHTML = `
    <div class="eyebrow">Home base</div>
    <h3>House status ${atHome ? "" : "<small>(you are away)</small>"}</h3>
    <div class="grid">
      <span>Inside temp</span><b>${Math.round(h3.indoorTemp)}\xB0F</b>
      <span>Fire</span><b>${h3.fireHours > 0 ? `burning (${formatDuration(h3.fireHours * 60)})` : "out"}</b>
      <span>Battery</span><b>${pct}% (${h3.battery.toFixed(1)} of ${h3.batteryMax} kWh)</b>
      <span>Power in</span><b>Solar today ${pw.inToday.toFixed(1)} kWh (in daylight)</b>
      <span>Power out</span><b>${pw.outKw ? `Heater ${pw.outKw} kW \xB7 battery lasts ${hrs(pw.hoursLeft)}` : `Nothing on \xB7 heater would run ${hrs(pw.heaterHoursFull)}`}</b>
      <span>Water heater tank</span><b>${h3.tankGal.toFixed(1)} gal (clean)</b>
      <span>${built(state, "filter_station") ? "Clean water tank" : "Boiled water"}</span><b>${h3.safeGal.toFixed(1)} gal${built(state, "filter_station") ? ` of ${SAFE_TANK_GAL}` : ""}</b>
      <span>${built(state, "rain_barrels") ? "Rain barrels (unsafe)" : "Unsafe water"}</span><b>${h3.rawGal.toFixed(1)} gal</b>
      ${built(state, "filter_station") ? `<span>Water chain</span><b>Runs by itself: tonight it filters ${autoFilterToday(state).toFixed(1)} gal (up to ${AUTO_FILTER_GAL_PER_DAY} a night)</b>` : ""}
      <span>Kitchen tap</span><b>${h3.tapWorks ? "weak flow" : "stopped"}</b>
    </div>
    ${renderHeat(atHome)}
    ${renderGarden(atHome)}
    ${renderBase()}`;
  }
  function renderBase() {
    const done = builtCount(state);
    const wings = wingSummary(state).map((w2) => {
      const pips = w2.projects.map((p) => `<i class="${projectStatus(state, p).built ? "on" : ""}"></i>`).join("");
      const cards = w2.projects.map(projectCard).join("");
      return `<details class="wing" data-wing="${w2.id}" ${openWings.has(w2.id) ? "open" : ""}>
      <summary><span class="wi">${w2.icon}</span><span class="wn">${esc2(w2.label)}</span><span class="pips">${pips}</span></summary>
      <p class="hint">${esc2(w2.blurb)}</p>${cards}</details>`;
    }).join("");
    const need = {};
    for (const p of PROJECTS) {
      const st = projectStatus(state, p);
      if (st.built || st.started || st.missingReq.length) continue;
      for (const x2 of st.parts) if (x2.have < x2.need) need[x2.id] = Math.max(need[x2.id] || 0, x2.need - x2.have);
      for (const t of st.tools) if (!t.have) need[t.id] = 1;
    }
    const leftAt = (id) => {
      const at = [];
      for (const [pid, ps] of Object.entries(state.places || {})) if ((ps.leftovers?.[id] || 0) > 0) at.push(getPlace(pid)?.name || "a store");
      for (const hs of Object.values(state.houses || {})) if ((hs.leftovers?.[id] || 0) > 0) at.push(hs.label || "a house");
      return at.length ? ` \xB7 left at ${at.slice(0, 2).join(", ")}${at.length > 2 ? ` +${at.length - 2}` : ""}` : "";
    };
    const list = Object.entries(need).map(([id, q2]) => `<span class="chip">${esc2(itemName(id))} \xD7${q2}${esc2(leftAt(id))}</span>`).join("");
    return `<div class="base">
    <h3>Base projects <small>${done} / ${PROJECTS.length} built</small></h3>
    <div class="basebar"><i style="width:${done / PROJECTS.length * 100}%"></i></div>
    ${wings}
    ${list ? `<p class="sub">Look for these parts (hardware stores, houses, gas stations):</p><div class="chips">${list}</div>` : ""}
  </div>`;
  }
  function projectCard(p) {
    const st = projectStatus(state, p);
    const parts = st.parts.map((x2) => `<span class="chip ${st.started || x2.have >= x2.need ? "ok" : "bad"}">${esc2(itemName(x2.id))} ${st.started ? "\u2713" : `${qtyText(Math.min(x2.have, x2.need))}/${x2.need}`}</span>`).join("");
    const tools = st.tools.map((t) => `<span class="chip ${t.have ? "ok" : "bad"}">\u{1F527} ${esc2(itemName(t.id))}</span>`).join("");
    let foot;
    if (st.built) foot = '<span class="built">\u2713 Built</span>';
    else {
      const block = Math.min(WORK_BLOCK_H, st.leftH);
      const label = st.started ? `Work ${block} h (${st.leftH} h left)` : `Start project (${p.hours} h total)`;
      foot = `${st.started ? `<div class="basebar small"><i style="width:${st.doneH / p.hours * 100}%"></i></div>` : ""}
      <button class="small" data-build="${p.id}" ${st.canWork ? "" : "disabled"}>${label}</button>
      ${st.blocked ? `<small class="why">${esc2(st.blocked)}</small>` : ""}`;
    }
    return `<div class="proj ${st.built ? "is-built" : ""}">
    <div class="pn">${esc2(p.name)}</div>
    <div class="pe">${esc2(p.effect)}</div>
    ${st.built ? "" : `<div class="chips">${parts}${tools}</div>`}
    <div class="pf">${foot}</div>
  </div>`;
  }
  function renderDog() {
    const d2 = state.dog;
    let html = "";
    if (d2.stage === "joined") {
      const bar = (label, v2) => `<div class="stat ${v2 < 25 ? "bad" : v2 < 50 ? "warn" : "ok"}"><span class="sl">${label}</span><span class="bar"><i style="width:${Math.round(v2)}%"></i></span><span class="sv">${Math.round(v2)}</span><span class="sw"></span></div>`;
      html = `<h3>${esc2(d2.name)} <small>${d2.withPlayer ? "with you" : "at home"}</small></h3>${bar("Food", d2.food)}${bar("Health", d2.health)}${bar("Bond", d2.bond)}
      ${d2.sick ? `<p class="warn-line">\u26A0 ${esc2(d2.name)} is sick: loses health each hour. Antibiotics cure it now (button under Location), or rest and food over about 4 days.</p>` : ""}
      <p class="hint">Bond 40+: warns of animals. 50+: finds extra items. 80+: sleeps next to you (warmer).</p>`;
    } else if (d2.stage === "visiting") {
      html = '<h3>Stray dog</h3><p class="hint">A thin dog comes near the house in the day. Leave food outside on three different days.</p>';
    } else if (d2.stage === "dead") {
      html = `<h3>${esc2(d2.name || "The dog")}</h3><p class="hint">Gone.</p>`;
    }
    $("#dog").innerHTML = html;
    $("#dog").hidden = !html;
  }
  function renderLog() {
    const items = state.log.slice(-60).reverse().map((e) => `<li class="${e.kind}"><time>D${dayIndex(e.t) + 1} ${formatClock(e.t)}</time> ${esc2(e.text)}</li>`).join("");
    $("#log").innerHTML = `<h3>Journal</h3><div class="journal">${journalHtml(3)}</div><h3>Log</h3><ul>${items}</ul>`;
  }
  function showPlacePopup(id, lngLat) {
    if (!state || !mapApi || picking) return;
    const maplibregl = window.maplibregl;
    if (popup) popup.remove();
    let html;
    let pos;
    if (id === "__home") {
      pos = homeOf(state);
      const atHome = state.location.kind === "home";
      html = `<h4>Home</h4><p>Your house ${esc2(state.homeLabel || "in Aloha")}.</p>${atHome ? "<p><i>You are here.</i></p>" : `${tripHtml(pos)}<button class="go" data-gohome="1">Walk home</button>`}`;
    } else if (id.startsWith("wild:")) {
      const sid = id.slice(5);
      const sp = SPOTS[sid];
      pos = sp;
      const here = state.location.kind === "wild" && state.location.id === sid;
      const fromHome = straightMiles(homeOf(state), sp).toFixed(1);
      html = `<h4>${esc2(sp.name)}</h4><p>${sp.kind === "fish" ? "Fishing" : "Hunting"} \xB7 ${fromHome} mi from home</p><p><i>${esc2(wildSub(sp))}</i></p>
      ${here ? "<p><i>You are here.</i></p>" : `${tripHtml(sp)}<button class="go" data-gowild="${sid}">Walk here</button>`}`;
    } else {
      const p = getPlace(id);
      pos = p;
      const cat = CATEGORIES[p.cat];
      const ps = state.places[p.id];
      const left = ps && ps.leftovers ? Math.round(Object.values(ps.leftovers).reduce((a, q2) => a + (q2 > 0 ? q2 : 0), 0)) : 0;
      const status = (!ps || !ps.visited ? "Not searched" : ps.zonesDone >= ps.zones ? "Searched all of it" : `Searched ${ps.zonesDone} of ${ps.zones} ${cat.zoneName}s`) + (left > 0 ? ` \xB7 items left here: ${left}` : ps && ps.visited && ps.zonesDone >= ps.zones ? ": nothing left" : "");
      const here = state.location.kind === "place" && state.location.id === id;
      const fromHome = straightMiles(homeOf(state), p).toFixed(1);
      html = `<h4>${esc2(p.name)}</h4><p>${cat.label} \xB7 ${fromHome} mi from home</p><p><i>${status}</i></p>
      ${here ? "<p><i>You are here.</i></p>" : `${tripHtml(p)}
      <button class="go" data-goplace="${p.id}">Walk here</button>`}`;
    }
    popup = new maplibregl.Popup({ closeButton: true, maxWidth: "260px" }).setLngLat(lngLat || [pos.lon, pos.lat]).setHTML(html).addTo(mapApi.map);
    const el = popup.getElement();
    el.querySelector("[data-goplace]")?.addEventListener("click", (e) => {
      popup.remove();
      travelTo(e.currentTarget.dataset.goplace);
    });
    el.querySelector("[data-gowild]")?.addEventListener("click", (e) => {
      popup.remove();
      travelTo(`wild:${e.currentTarget.dataset.gowild}`);
    });
    el.querySelector("[data-gohome]")?.addEventListener("click", () => {
      popup.remove();
      travelTo("__home");
    });
  }
  function wildSub(sp) {
    if (!sp) return "";
    if (sp.kind === "fish") return `Fish here: ${sp.fish.join(", ")}.${sp.run ? ` A ${sp.run.fish} run comes in some months.` : ""}`;
    const here = state.location.kind === "wild" && SPOTS[state.location.id] === sp;
    const now = here ? gameHere(state).map((g) => g.name) : sp.game.map((g) => GAME[g].name);
    return `Game here${here ? " now" : ""}: ${now.length ? now.join(", ") : "none this time of year"}.`;
  }
  function showCarPopup(id, lat, lon, lngLat) {
    if (!state || !mapApi || picking) return;
    if (popup) popup.remove();
    const c = state.cars?.[id] || {};
    const here = state.location.kind === "car" && state.location.id === id;
    const left = [!c.searched && "glovebox and trunk", !c.siphoned && "gas tank", !c.battery && "battery", !c.wire && "wire"].filter(Boolean);
    const html = `<h4>Abandoned car</h4><p>Dust and leaves cover the glass.</p><p><i>${left.length ? `Not done: ${left.join(", ")}` : "Nothing left to take"}</i></p>
    ${here ? "<p><i>You are here.</i></p>" : `${tripHtml({ lat, lon })}<button class="go" data-gocar="1">Walk here</button>`}`;
    popup = new window.maplibregl.Popup({ closeButton: true, maxWidth: "260px" }).setLngLat(lngLat || [lon, lat]).setHTML(html).addTo(mapApi.map);
    popup.getElement().querySelector("[data-gocar]")?.addEventListener("click", () => {
      popup.remove();
      travelTo(`car:${id}|${lat}|${lon}`);
    });
  }
  if (typeof window !== "undefined") window.__llShowCar = (id, lat, lon) => showCarPopup(id, lat, lon, null);
  function travelTo(id) {
    if (state.dead) return;
    if (state.location.kind === "house") perform(state, "action", "leave_house");
    if (id === "__home") perform(state, "action", "go_home");
    else if (id.startsWith("wild:")) perform(state, "action", "go_spot", id.slice(5));
    else if (id.startsWith("car:")) perform(state, "action", "go_car", id.slice(4));
    else perform(state, "action", "go_place", id);
    if (state.dead) recordRun(state);
    commit(true);
  }
  function modal(html, onBind) {
    const m = $("#modal");
    m.innerHTML = `<div class="box">${html}</div>`;
    m.hidden = false;
    onBind && onBind(m);
  }
  function closeModal() {
    $("#modal").hidden = true;
    $("#modal").innerHTML = "";
  }
  function showIntro() {
    modal(`<h2>Last Light: Portland</h2>
    <p>Late November 2026. Three months ago, a plague went through the world. Everyone died.</p>
    <p>You were in a coma in your own home in Aloha, Oregon. A machine fed you. Now its bags are empty, and you wake up.</p>
    <p>You are the last person alive. There is nobody to save and nobody to find. You must stay alive as long as you can.</p>
    <h3>How to play</h3>
    <ul>
      <li>Each action costs game time. Time stops when you read or look at the map.</li>
      <li>Watch Food, Water, Warmth, Energy, Health and Morale. If Health gets to 0, you die.</li>
      <li>Tap a dot on the map to walk to a real store, pharmacy, clinic or other place. Search it, take what you can carry, and walk home.</li>
      <li>Keep the house warm with the fireplace. Boil water before you drink it.</li>
      <li>The game saves after each action. You have one life.</li>
    </ul>
    <button class="primary" id="startBtn">Wake up</button>`, (m) => {
      m.querySelector("#startBtn").addEventListener("click", () => {
        showBackground({});
      });
    });
  }
  function sleepPreview(h3) {
    try {
      const copy = structuredClone(state);
      copy.log = [];
      perform(copy, "action", "sleep", h3);
      const p = copy.player;
      return { food: p.food, water: p.water, warmth: p.warmth, dead: !!copy.dead };
    } catch {
      return null;
    }
  }
  function showSleep() {
    const p = state.player;
    const prev = {};
    const opts = [1, 2, 4, 6, 8, 10].map((h3) => {
      const a = actionTiming(state, h3 * 60);
      const f = prev[h3] = sleepPreview(h3);
      const low = f && (f.dead || f.water < 15 || f.food < 15 || f.warmth < 15);
      const warn = !f ? "" : f.dead ? " \xB7 you may not wake" : low ? ` \xB7 wake ${[f.water < 15 && "very thirsty", f.food < 15 && "starving", f.warmth < 15 && "freezing"].filter(Boolean).join(", ")}` : "";
      return `<button data-hours="${h3}" class="${low ? "risky" : ""}" title="${esc2(a.dayStartText || "")}">${h3} h<small>until ${a.endText}${a.crossesDayStart ? " \u2600" : ""}${esc2(warn)}</small></button>`;
    }).join("");
    const need = [p.water < 40 && "Drink first: you are thirsty.", p.food < 40 && "Eat first: you are hungry.", p.warmth < 40 && "Get warm first: you are cold."].filter(Boolean);
    const now = `<p class="hint">Now: Food ${Math.round(p.food)} \xB7 Water ${Math.round(p.water)} \xB7 Warmth ${Math.round(p.warmth)} \xB7 Energy ${Math.round(p.energy)}</p>${need.length ? `<p class="warn-line">\u26A0 ${esc2(need.join(" "))}</p>` : ""}`;
    modal(`<h3>How long do you want to sleep?</h3>${now}<p class="hint">Sleep gives Energy. The fire does not burn while you sleep unless you add wood first. \u2600 = you wake after 5 AM, when the weather changes.</p><div class="row">${opts}</div><button class="link" id="cancel">Cancel</button>`, (m) => {
      m.querySelectorAll("[data-hours]").forEach((b2) => b2.addEventListener("click", () => {
        closeModal();
        act("action", "sleep", Number(b2.dataset.hours));
      }));
      m.querySelector("#cancel").addEventListener("click", closeModal);
    });
  }
  function showNameDog() {
    modal(`<h3>The dog stays with you</h3><p>What do you call the dog?</p><input id="dogName" maxlength="20" placeholder="Name" autocomplete="off"><button class="primary" id="okName">OK</button>`, (m) => {
      const input = m.querySelector("#dogName");
      input.focus();
      const ok = () => {
        closeModal();
        act("namedog", input.value);
      };
      m.querySelector("#okName").addEventListener("click", ok);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") ok();
      });
    });
  }
  function legacyEpilogueHtml() {
    const ep = epilogue(state);
    if (!ep.length) return "";
    return `<h3>What you leave behind</h3><ul class="epilogue">${ep.map((e) => `<li><b>${esc2(e.title)}</b> <span class="hint">${esc2(e.kind)} \xB7 ${e.done} of ${e.total} steps</span><br>${esc2(e.line)}</li>`).join("")}</ul>`;
  }
  function showDeath() {
    const d2 = state.dead;
    const runs = bestRuns().map((r) => `<li>${r.days} days \xB7 ${esc2(r.cause)}${r.dog ? ` \xB7 with ${esc2(r.dog)}` : ""}</li>`).join("");
    modal(`<h2>You died</h2>
    <p>You lived ${d2.days} day${d2.days === 1 ? "" : "s"} after you woke up. You died on ${formatDate(d2.time)} at ${formatClock(d2.time)}, of ${esc2(d2.cause)}.</p>
    <div class="grid"><span>Miles walked</span><b>${state.stats.miles.toFixed(1)}</b><span>Places searched</span><b>${state.stats.placesSearched}</b>
    <span>Houses searched</span><b>${state.stats.housesSearched}</b><span>Dog</span><b>${state.dog.name ? esc2(state.dog.name) : "none"}</b></div>
    ${legacyEpilogueHtml()}
    <h3>Best runs</h3><ol>${runs}</ol>
    ${startChoicesHtml()}`, bindStartChoices);
  }
  function startChoicesHtml() {
    return `<h3>Start a new run</h3>
    <div class="col">
      <button class="primary" data-start="home">Wake up at home in Aloha</button>
      <button data-start="random">Start at a random place</button>
      <button data-start="pick">Choose a place on the map</button>
    </div>`;
  }
  function bindStartChoices(m) {
    m.querySelectorAll("[data-start]").forEach((b2) => b2.addEventListener("click", () => {
      const how = b2.dataset.start;
      if (how === "home") return beginRun({});
      if (how === "random") {
        const home = randomStartPoint();
        return beginRun({ home, homeLabel: nearLabel(home) });
      }
      pickStart();
    }));
  }
  function nearLabel(pos) {
    let best = null;
    let bestD = Infinity;
    for (const p of allPlaces()) {
      const d2 = straightMiles(pos, p);
      if (d2 < bestD) {
        bestD = d2;
        best = p;
      }
    }
    if (!best) return "in a quiet street";
    return bestD < 0.3 ? `near ${best.name}` : `${bestD.toFixed(1)} mi from ${best.name}`;
  }
  function beginRun(opts) {
    showBackground(opts);
  }
  function showBackground(opts) {
    let job = "nurse";
    let traits = [];
    const rec = loadLegacy();
    let legacy = earnedIds(rec).slice(0, MAX_SLOTS);
    const render2 = (m) => {
      const left = pointsLeft(traits);
      const jobs = Object.entries(JOBS).map(([id, J2]) => {
        const sk = Object.entries(J2.skills).map(([k, l]) => `${SKILLS[k].name} ${l}`).join(", ");
        return `<button class="bg-job${id === job ? " on" : ""}" data-job="${id}"><b>${esc2(J2.name)}</b><small>${esc2(J2.text)}</small>
        <small class="good">${esc2(sk)} \xB7 starts with ${esc2(itemName(J2.item[0]).toLowerCase())}${J2.item[1] > 1 ? ` \xD7${J2.item[1]}` : ""}</small><small class="bad">${esc2(J2.weakness)}</small></button>`;
      }).join("");
      const tr = Object.entries(TRAITS).map(([id, T4]) => {
        const on = traits.includes(id);
        const blocked = !on && ((T4.not || []).some((x2) => traits.includes(x2)) || pointsLeft([...traits, id]) < 0);
        return `<button class="bg-trait${on ? " on" : ""}" data-trait="${id}" ${blocked ? "disabled" : ""}><b>${esc2(T4.name)}</b> <span class="${T4.cost > 0 ? "bad" : "good"}">${T4.cost > 0 ? `costs ${T4.cost}` : `gives ${-T4.cost}`}</span><small>${esc2(T4.text)}</small></button>`;
      }).join("");
      m.querySelector(".box").innerHTML = `<h2>Who were you?</h2>
      <p class="hint">Your past job gives you some skill, one item at home and one weakness. No job is better than the others.</p>
      <div class="bg-jobs">${jobs}</div>
      <h3>Traits <small>(${left} point${left === 1 ? "" : "s"} left; you start with ${FREE_POINTS})</small></h3>
      <p class="hint">Good traits cost points. Bad traits give points.</p>
      <div class="bg-traits">${tr}</div>
      ${legacyHtml()}
      <div class="row"><button class="primary" id="bgGo">Wake up</button></div>`;
      m.querySelectorAll("[data-job]").forEach((b2) => b2.addEventListener("click", () => {
        job = b2.dataset.job;
        render2(m);
      }));
      m.querySelectorAll("[data-trait]").forEach((b2) => b2.addEventListener("click", () => {
        const id = b2.dataset.trait;
        traits = traits.includes(id) ? traits.filter((x2) => x2 !== id) : [...traits, id];
        while (pointsLeft(traits) < 0) {
          const good = traits.filter((x2) => TRAITS[x2].cost > 0);
          if (!good.length) break;
          traits = traits.filter((x2) => x2 !== good[good.length - 1]);
        }
        render2(m);
      }));
      const opt = m.querySelector("#legacyOn");
      if (opt) opt.addEventListener("change", () => {
        rec.enabled = opt.checked;
        saveLegacy(rec);
        render2(m);
      });
      m.querySelectorAll("[data-legacy]").forEach((b2) => b2.addEventListener("click", () => {
        const id = b2.dataset.legacy;
        legacy = legacy.includes(id) ? legacy.filter((x2) => x2 !== id) : [...legacy, id].slice(0, MAX_SLOTS);
        render2(m);
      }));
      m.querySelector("#bgGo").addEventListener("click", () => {
        clearGame();
        state = newGame(void 0, { ...opts, job, traits: validTraits(traits), legacy: rec.enabled ? validLegacy(legacy, rec) : [] });
        closeModal();
        commit(true);
      });
    };
    const legacyHtml = () => {
      const earned = earnedIds(rec);
      const list = rec.enabled ? `<p class="hint">Deeds over all your runs earn small bonuses. Turn on up to ${MAX_SLOTS}.</p><div class="bg-traits">${Object.entries(LEGACY).map(([id, L2]) => {
        const has3 = earned.includes(id);
        const on = has3 && legacy.includes(id);
        const full = !on && legacy.filter((x2) => earned.includes(x2)).length >= MAX_SLOTS;
        return `<button class="bg-trait${on ? " on" : ""}" data-legacy="${id}" ${!has3 || full ? "disabled" : ""}><b>${esc2(L2.name)}</b> <span class="${has3 ? "good" : ""}">${has3 ? "earned" : esc2(L2.progress(rec))}</span><small>${esc2(L2.deed)}</small><small class="good">${esc2(L2.bonus)}</small></button>`;
      }).join("")}</div>` : "";
      return `<h3>Carry-over bonuses <small>(game option)</small></h3>
      <label class="bg-opt"><input type="checkbox" id="legacyOn" ${rec.enabled ? "checked" : ""}> Use small bonuses earned in earlier runs</label>${list}`;
    };
    modal("", render2);
  }
  var picking = false;
  function pickStart() {
    closeModal();
    if (!mapApi) return beginRun({ home: randomStartPoint(), homeLabel: "in a quiet street" });
    picking = true;
    if (popup) popup.remove();
    const banner = document.createElement("div");
    banner.className = "pick-banner";
    banner.innerHTML = '<b>Choose your new home.</b> Click a spot on the map inside the dashed 15-mile line. <button id="pickCancel">Cancel</button>';
    $("#mapwrap").appendChild(banner);
    mapApi.map.getCanvas().style.cursor = "crosshair";
    mapApi.map.easeTo({ center: [HOME.lon, HOME.lat], zoom: 9.6, duration: 600 });
    const finish = () => {
      picking = false;
      banner.remove();
      mapApi.map.getCanvas().style.cursor = "";
      mapApi.map.off("click", onClick);
    };
    const onClick = (e) => {
      const pos = { lat: e.lngLat.lat, lon: e.lngLat.lng };
      if (straightMiles(HOME, pos) > MAP_RADIUS_MILES) {
        banner.querySelector("b").textContent = "That spot is outside the play area. Click inside the dashed line.";
        return;
      }
      finish();
      const label = nearLabel(pos);
      modal(`<h3>Start here?</h3><p>Your new home is a house ${esc2(label)}.</p>
      <div class="col"><button class="primary" id="pickYes">Wake up here</button><button id="pickAgain">Choose again</button></div>`, (m) => {
        m.querySelector("#pickYes").addEventListener("click", () => beginRun({ home: pos, homeLabel: label }));
        m.querySelector("#pickAgain").addEventListener("click", pickStart);
      });
    };
    mapApi.map.on("click", onClick);
    banner.querySelector("#pickCancel").addEventListener("click", () => {
      finish();
      if (state && state.dead) showDeath();
      else showStartChoices();
    });
  }
  function showStartChoices() {
    modal(startChoicesHtml(), bindStartChoices);
  }
  function qualityHint(q2) {
    return {
      auto: "Auto: set from your device, and lowered if the 3D view runs slow.",
      low: "Low: fastest. No shadows of the room, no light patches. For phones and old laptops.",
      medium: "Medium: reflections and light patches, simple shadows.",
      high: "High: soft shadows and all light effects. Needs a good graphics card."
    }[q2] + " It is used the next time you go inside.";
  }
  function showMenu() {
    modal(`<h3>Game</h3>
    <p class="hint">The game saves in this browser after each action.</p>
    <div class="col">
      <label class="toggle"><input type="checkbox" id="fxToggle" ${fx && fx.enabled ? "checked" : ""}> Weather effects on the map (snow, rain, fog, night)</label>
      <div class="qual-row" role="radiogroup" aria-label="3D quality">
        <span class="qual-label">3D quality</span>
        ${QUALITY_CHOICES.map((q2) => `<button type="button" class="qual${getQualityChoice() === q2 ? " on" : ""}" data-q="${q2}" role="radio" aria-checked="${getQualityChoice() === q2}">${QUALITY_LABELS[q2]}</button>`).join("")}
      </div>
      <p class="hint" id="qualHint">${qualityHint(getQualityChoice())}</p>
      <div class="snd-row">
        <label class="toggle"><input type="checkbox" id="sndMute" ${getSoundSettings().mute ? "checked" : ""}> Mute sound</label>
        <label class="snd-vol">Volume <input type="range" id="sndVol" min="0" max="100" step="5" value="${Math.round(getSoundSettings().volume * 100)}"></label>
      </div>
      <button id="exp">Export a backup file</button>
      <label class="filebtn">Import a backup file<input type="file" id="imp" accept=".json,application/json" hidden></label>
      <button id="newrun" class="danger">Give up and start a new run</button>
      <button class="link" id="cancel">Close</button>
    </div>
    <p class="hint">Map data \xA9 OpenStreetMap contributors (ODbL). Map tiles: OpenFreeMap. Sound made in code with ZzFX (MIT, Frank Force) and howler.js (MIT, GoldFire Studios).</p>`, (m) => {
      m.querySelector("#cancel").addEventListener("click", closeModal);
      m.querySelector("#fxToggle").addEventListener("change", (e) => {
        if (fx) fx.setEnabled(e.target.checked);
      });
      m.querySelector("#sndMute").addEventListener("change", (e) => setSoundSettings({ mute: e.target.checked }));
      m.querySelector("#sndVol").addEventListener("input", (e) => setSoundSettings({ volume: Number(e.target.value) / 100 }));
      m.querySelector("#sndVol").addEventListener("change", () => playSfx("pickup"));
      m.querySelectorAll("[data-q]").forEach((b2) => b2.addEventListener("click", () => {
        setQualityChoice(b2.dataset.q);
        m.querySelectorAll("[data-q]").forEach((x2) => {
          const on = x2 === b2;
          x2.classList.toggle("on", on);
          x2.setAttribute("aria-checked", on);
        });
        m.querySelector("#qualHint").textContent = qualityHint(b2.dataset.q);
      }));
      m.querySelector("#exp").addEventListener("click", () => {
        const blob = new Blob([JSON.stringify(state)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `last-light-day${dayIndex(state.time) + 1}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1e3);
      });
      m.querySelector("#imp").addEventListener("change", async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          state = parseSave(await f.text());
          closeModal();
          commit(true);
        } catch (err2) {
          alert("This file is not a Last Light save.");
        }
      });
      m.querySelector("#newrun").addEventListener("click", () => {
        if (!confirm("Start a new run? This run ends now.")) return;
        clearGame();
        closeModal();
        state = null;
        showStartChoices();
      });
    });
  }
  var insideLoading = null;
  function loadInside3d() {
    if (window.LLInside3D) return Promise.resolve(window.LLInside3D);
    if (!insideLoading) {
      insideLoading = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "inside3d.js";
        s.onload = () => resolve(window.LLInside3D);
        s.onerror = () => {
          insideLoading = null;
          reject(new Error("3D view did not load"));
        };
        document.head.appendChild(s);
      });
    }
    return insideLoading;
  }
  function webglOk() {
    try {
      const c = document.createElement("canvas");
      return !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch (e) {
      return false;
    }
  }
  async function walkInside2() {
    if (!state || state.dead || document.getElementById("inside")) return;
    if (!webglOk()) {
      alert("This browser cannot show 3D. Use the search buttons in the panel.");
      return;
    }
    let api;
    try {
      api = await loadInside3d();
    } catch (e) {
      alert("The 3D view did not load. Check the connection and try again.");
      return;
    }
    const loc = state.location;
    let plan;
    let cat;
    let bag;
    let zoneList;
    let stock;
    let counterIdx = -1;
    let title;
    let zoneName;
    if (loc.kind === "place") {
      const place = getPlace(loc.id);
      const ps = placeState(state, place);
      cat = CATEGORIES[place.cat];
      plan = buildInterior(place.cat, place.id, ps.zones);
      zoneList = () => zonesDoneList(ps);
      stock = ps.stock;
      counterIdx = cat.lockedZone ? ps.zones - 1 : -1;
      title = place.name;
      zoneName = cat.zoneName;
    } else if (loc.kind === "house") {
      const hs = state.houses[loc.id];
      cat = CATEGORIES.house;
      const rooms = houseRooms(hs);
      plan = buildInterior("house", loc.id, rooms.length, { body: hs.body, rooms });
      zoneList = () => zonesDoneList(hs, "roomsDone", "doneList");
      stock = cat.stock;
      title = loc.label;
      zoneName = "room";
    } else if (loc.kind === "home") {
      cat = { label: "Home base" };
      plan = buildHome((id) => built(state, id));
      zoneList = () => [];
      stock = 1;
      title = "Home (Aloha)";
      zoneName = "room";
    } else return;
    const env = environment(state, "work");
    const night = isNight(state.time);
    document.body.classList.add("inside-open");
    playSfx("door");
    updateSound();
    const lastLines = (n0) => state.log.slice(n0).filter((e) => e.kind === "warn" || e.kind === "bad" || e.kind === "story").map((e) => e.text);
    const insideH = api.openInside({
      plan,
      title,
      subtitle: `${cat.label} \xB7 inside`,
      dark: env.dark,
      night,
      // Game time and weather for the light, sky and sound (src/engine/scene.js).
      // scene: at the time you go in; getScene(): now (time passes while inside).
      scene: sceneEnv(state),
      getScene: () => sceneEnv(state),
      stock,
      hasFlashlight: () => (state.carried.flashlight || 0) > 0,
      isLightOn: () => hasLight(state),
      lightHours: () => state.player.lightHours,
      toggleLight: () => {
        const n0 = state.log.length;
        act("action", "flashlight");
        return state.log.slice(n0).map((e) => e.text).join(" ");
      },
      hasLoot: () => Object.keys(hereBag(state)).length > 0,
      panel: (name) => insidePanel(name),
      useItem: (id, verb) => {
        const n0 = state.log.length;
        if (verb === "take_off") act("action", "take_off", id);
        else act("use", id, verb, "carried");
        return state.log.slice(n0).map((e) => e.text).join(" ");
      },
      quickUse: (action) => {
        const slot = { quick_med: "med", quick_food: "food", quick_utility: "utility" }[action];
        const c = quickChoice(state, slot);
        if (c.why) return c.why;
        const n0 = state.log.length;
        act("use", c.id, c.verb, "carried");
        return state.log.slice(n0).map((e) => e.text).join(" ");
      },
      quickSave: () => {
        const ok = saveGame(state);
        return ok ? `Game saved (Day ${dayIndex(state.time) + 1}, ${formatClock(state.time)}).` : "The game could not save in this browser.";
      },
      canQuickLoad: () => !!loadGame(),
      isDone: (z2) => zoneList().includes(z2),
      isCounterOpen: () => loc.kind === "place" ? placeState(state, getPlace(loc.id)).counterOpen : true,
      isDead: () => !!state.dead,
      // F3: engine diagnostics (systems, random streams, last actions with changed paths).
      onDebug: (on) => setDeepActivity(on),
      gameDiag: () => diagText(state),
      getStatus: () => {
        const p = state.player;
        const low = needWarnings(state).map((n) => n.word);
        const light = (state.carried.flashlight || 0) > 0 ? `Flashlight ${p.lightHours.toFixed(1)} h${p.lightOff ? " (off)" : ""}` : "No flashlight";
        return `<b>Day ${dayIndex(state.time) + 1} \xB7 ${formatClock(state.time)}</b> \xB7 ${packText()} \xB7 ${light}` + (low.length ? ` \xB7 <span class="bad">\u26A0 ${esc2(low.join(", "))}</span>` : "");
      },
      projectInfo: (id) => homeProjectText(state, id, true),
      // Lamps at home: LED lights need the project built and charge in the battery.
      homeLamps: loc.kind === "home" ? { led: built(state, "led_lights") && state.home.battery > 0.2, candles: state.home.storage.candles || 0 } : null,
      describe: (n) => {
        if (n.type === "exit") return loc.kind === "home" ? "<kbd>E</kbd> Back to the home panel" : "<kbd>E</kbd> Leave the building <small>back to the map</small>";
        if (n.type === "project") return homeProjectText(state, n.id, false);
        if (zoneList().includes(n.zone)) return `<span class="done">${esc2(n.label)}: searched</span>${Object.keys(hereBag(state)).length ? " <kbd>F</kbd> Take all" : ""}`;
        if (n.zone === counterIdx && !placeState(state, getPlace(loc.id)).counterOpen) {
          return `<kbd>E</kbd> Open the ${esc2(cat.lockedZone.name)} gate <small>${has(state, "pry_bar") ? "pry bar: sure to work" : esc2(oddsText(odds(state, cat.lockedZone.dc, forceBonus(state), forceOpts(state))))}</small>`;
        }
        const e = environment(state, "work");
        return `${esc2(n.label)} <small>Look at an item and press <kbd>E</kbd> to take it${e.dark && !hasLight(state) ? " \xB7 dark, no light: 2 min an item" : ""}</small>`;
      },
      onWalk: (m) => {
        perform(state, "action", "walk_inside", m);
        if (state.dead) recordRun(state);
        saveGame(state);
      },
      onCounter: () => {
        const n0 = state.log.length;
        act("action", "counter");
        return state.log.slice(n0).map((e) => e.text).join(" ") || "The gate does not move.";
      },
      items: () => buildingItems(state).map((it) => ({ ...it, name: itemName(it.item) })),
      onPickUp: (pid) => {
        const n0 = state.log.length;
        const it = buildingItems(state).find((x2) => x2.pid === pid);
        const wasDead = !!state.dead;
        perform(state, "action", "pickup", pid);
        if (!wasDead && state.dead) recordRun(state);
        const ok = !buildingItems(state).some((x2) => x2.pid === pid);
        if (ok) playSfx("pickup");
        saveGame(state);
        render();
        const msgs = state.log.slice(n0).filter((e) => e.kind !== "info" || !ok).map((e) => e.text).join(" ");
        return { ok, name: it ? itemName(it.item) : "", msg: msgs };
      },
      onSeeZone: (zone) => {
        if (loc.kind === "home") return;
        perform(state, "action", "see_zone", zone);
        saveGame(state);
      },
      isOpened: (cid) => openedContainers(state).includes(cid),
      notice: () => noticeOf(state),
      onOpenContainer: (cid) => {
        perform(state, "action", "open_container", cid);
        playSfx("box");
        if (state.dead) recordRun(state);
        saveGame(state);
        render();
        return !state.dead && openedContainers(state).includes(cid);
      },
      describeItem: (it, near, touch) => {
        const def = ITEMS[it.item];
        const need = projectNeeds()[it.item];
        const bagFull = roomFor(state, it.item, 1) < 1;
        const z2 = sizeOf(it.item);
        return `<kbd>E</kbd> Take ${esc2(def.name)} <small>${z2.w}\xD7${z2.h}${bagFull ? ' \xB7 <span class="bad">pack too full</span>' : ""}</small>` + (need ? `<span class="need">Needed: ${esc2(need)}</span>` : "") + (SALVAGE[it.item] ? `<small class="more">Can be taken apart: ${esc2(SALVAGE[it.item].what)}</small>` : "") + (near > 1 ? `<small class="more">Hold ${touch ? "USE" : "E"}: take all ${near} in reach</small>` : "");
      },
      onSearch: (zone) => {
        const n0 = state.log.length;
        const t0 = state.time;
        delete state.lastFound;
        const wasDead = !!state.dead;
        perform(state, "action", loc.kind === "place" ? "search" : "room", zone);
        playSfx("box");
        if (!wasDead && state.dead) recordRun(state);
        const found = state.lastFound || {};
        delete state.lastFound;
        commit();
        const items = Object.entries(found).map(([id, q2]) => `${itemName(id)}${q2 > 1 ? ` \xD7${q2}` : ""}`);
        const label = plan.spots.find((s) => s.zone === zone)?.label || zoneName;
        const extra = lastLines(n0).join(" ");
        return {
          title: `${label} \xB7 ${formatDuration(state.time - t0)}`,
          items,
          canTake: Object.keys(hereBag(state)).length > 0,
          note: extra
        };
      },
      onTakeAll: () => {
        const n0 = state.log.length;
        act("takeall");
        return state.log.slice(n0).map((e) => e.text).join(" ") || `You put it in your pack. ${packText()}.`;
      },
      onLeave: (died, why) => {
        document.body.classList.remove("inside-open");
        insideRefresh = null;
        insideToast = null;
        if (why === "quickload") {
          const saved = loadGame();
          if (saved) state = saved;
          commit(true);
          return;
        }
        if (state.player.lightOff) state.player.lightOff = false;
        commit();
      }
    });
    insideRefresh = () => insideH?.refresh?.();
    insideToast = (t) => insideH?.toast?.(t);
  }
  var insideRefresh = null;
  var insideToast = null;
  var streetIndex = null;
  function loadStreetIndex() {
    if (!streetIndex) {
      streetIndex = fetch("data/streets/index.json").then((r) => r.ok ? r.json() : null).catch(() => null).then((ix) => {
        streetCells = new Set(ix?.cells || []);
        streetCredit = ix?.credit || "";
        return ix;
      });
    }
    return streetIndex;
  }
  var streetCells = null;
  var streetCredit = "";
  function streetsHere(st = state) {
    return !!(streetCells && st && streetCells.has(cellKeyAt(st.pos)));
  }
  async function walkOutside() {
    if (!state || state.dead || document.getElementById("inside")) return;
    if (!webglOk()) {
      alert("This browser cannot show 3D.");
      return;
    }
    const ix = await loadStreetIndex();
    if (!ix || !streetsHere()) {
      alert("There are no 3D streets here yet. They cover about 6 km around your home.");
      return;
    }
    let api;
    try {
      api = await loadInside3d();
    } catch (e) {
      alert("The 3D view did not load. Check the connection and try again.");
      return;
    }
    const fromBuilding = state.location.kind !== "street";
    enterStreet(state);
    saveGame(state);
    const start2 = WORLD_GRID.toMeters(state.pos);
    const sc = sceneEnv(state);
    const lastLines = (n0) => state.log.slice(n0).filter((e) => e.kind === "warn" || e.kind === "bad" || e.kind === "story" || e.kind === "event").map((e) => e.text);
    const atHomeDoor = (ll) => metersBetween(ll, homeOf(state)) < 30;
    document.body.classList.add("inside-open");
    api.openStreets({
      title: "Outside",
      start: { x: start2.x, z: start2.z },
      snapToDoor: fromBuilding,
      cells: ix.cells,
      credit: `Map data ${streetCredit}`,
      scene: sc,
      getScene: () => sceneEnv(state),
      // season, overgrowth and snow cover (the view keeps this look while it is open)
      look: { season: sc.season, growth: overgrowth(state.time), snow: snowFromScene(sc) },
      isLightOn: () => hasLight(state) && isNight(state.time),
      toggleLight: () => {
        const n0 = state.log.length;
        act("action", "flashlight");
        return state.log.slice(n0).map((e) => e.text).join(" ");
      },
      getStatus: () => {
        const low = needWarnings(state).map((n) => n.word);
        return `<b>Day ${dayIndex(state.time) + 1} \xB7 ${formatClock(state.time)}</b> \xB7 ${esc2(weatherInfo(state).label || "")} \xB7 ${packText()}` + (low.length ? ` \xB7 <span class="bad">\u26A0 ${esc2(low.join(", "))}</span>` : "");
      },
      isDead: () => !!state.dead,
      onMove: (ll) => {
        const n0 = state.log.length;
        const wasDead = !!state.dead;
        const r = streetMove(state, ll);
        afterAction2();
        if (!wasDead && state.dead) recordRun(state);
        if (r.minutes > 0 || state.log.length > n0) saveGame(state);
        return lastLines(n0).map(esc2).join(" ");
      },
      describeDoor: (door, ll) => {
        if (door.kind === "car") {
          const c = state.cars && state.cars[door.id];
          return c && c.searched ? "<kbd>E</kbd> Abandoned car <small>searched</small>" : "<kbd>E</kbd> Search the abandoned car";
        }
        if (door.placeId && getPlace(door.placeId)) return `<kbd>E</kbd> Go in: ${esc2(getPlace(door.placeId).name)}`;
        if (door.kind === 0 && atHomeDoor(ll)) return "<kbd>E</kbd> Go inside your home";
        if (door.name) return `${esc2(door.name)} <small>closed. Nothing to find here</small>`;
        if (door.kind === 0 || door.kind === 3) {
          const hs = state.houses[`b:${door.id}`];
          if (!hs) return "<kbd>E</kbd> Go into the house <small>most doors are locked</small>";
          const done = (hs.doneList || []).length >= 6;
          return `<kbd>E</kbd> Go back into the house <small>${done ? "searched" : "you were here"}</small>`;
        }
        return "The door is locked <small>nothing to find here</small>";
      },
      onDoor: (door, ll) => {
        if (door.kind === "car") {
          state.pos = { lat: ll.lat, lon: ll.lon };
          perform(state, "action", "go_car", `${door.id}|${ll.lat}|${ll.lon}`);
          afterAction2();
          return state.location.kind === "car" ? { close: true } : { text: "You cannot reach the car." };
        }
        if (door.placeId && getPlace(door.placeId)) {
          state.pos = { lat: ll.lat, lon: ll.lon };
          const r = enterPlaceFromStreet(state, door.placeId);
          if (!r.ok) return { text: "You cannot go in here." };
          afterAction2();
          return { close: true };
        }
        if (door.kind === 0 && atHomeDoor(ll)) {
          perform(state, "action", "go_home");
          afterAction2();
          return { close: true };
        }
        if (door.kind === 0 || door.kind === 3) {
          const n0 = state.log.length;
          const wasDead = !!state.dead;
          const street = streetLabel(door);
          enterHouse(state, `b:${door.id}`, street ? `House on ${street}` : "House", { lat: ll.lat, lon: ll.lon }, { walkMinutes: 1 });
          afterAction2();
          if (!wasDead && state.dead) recordRun(state);
          openAfterStreets = state.location.kind === "house" && !state.dead;
          if (!openAfterStreets) return { text: lastLines(n0).map(esc2).join(" ") };
          return { close: true };
        }
        return null;
      },
      onClose: () => {
        document.body.classList.remove("inside-open");
        if (state.player.lightOff) state.player.lightOff = false;
        commit(true);
        if (openAfterStreets) {
          openAfterStreets = false;
          walkInside2();
        }
      }
    });
  }
  var openAfterStreets = false;
  function streetLabel(door) {
    return door.street || null;
  }
  function projectNeeds() {
    const out = {};
    for (const p of PROJECTS) {
      const st = projectStatus(state, p);
      if (st.built || st.started || st.missingReq.length) continue;
      for (const x2 of st.parts) if (x2.have < x2.need && !out[x2.id]) out[x2.id] = `${p.name} ${qtyText(Math.min(x2.have, x2.need))}/${x2.need}`;
      for (const t of st.tools) if (!t.have && !out[t.id]) out[t.id] = `${p.name} (tool)`;
    }
    return out;
  }
  function journalHtml(maxDays) {
    const days = (state.journal || []).slice(-maxDays).reverse();
    if (!days.length) return '<p class="hint">Nothing yet.</p>';
    return days.map((d2) => {
      const parts = [];
      if (d2.places.length) parts.push(`You went to ${d2.places.join(", ")}.`);
      if (d2.taken) parts.push(`You picked up ${d2.taken} item${d2.taken > 1 ? "s" : ""}.`);
      if (d2.searched) parts.push(`You searched ${d2.searched} area${d2.searched > 1 ? "s" : ""}.`);
      if (!parts.length && !d2.events.length) parts.push("You stayed close to home.");
      const ev = d2.events.map((t) => `<li>${esc2(t)}</li>`).join("");
      return `<div class="jday"><b>Day ${d2.day + 1} \xB7 ${esc2(formatDate(d2.day * 1440))}</b><p>${esc2(parts.join(" "))}</p>${ev ? `<ul>${ev}</ul>` : ""}</div>`;
    }).join("");
  }
  function insidePanel(name) {
    const p = state.player;
    if (name === "inventory") {
      const here = hereBag(state);
      wantIcons([...Object.keys(here), ...Object.keys(state.carried)]);
      const use = packUse(state);
      const fill = Math.min(100, Math.round(use.used / Math.max(1, use.total) * 100));
      const hereList = Object.keys(here).length ? `<section class="bag bag-here"><h5><span class="bag-ico" aria-hidden="true">\u2315</span>Found here <span class="bag-tag">not yours yet</span>
      <button class="primary small" data-in="take">Take all that fits (F)</button></h5>${gridHtml("here", gridOpts("here"))}</section>` : "";
      return `<h4>Inventory</h4><p class="stock">${esc2(stockLine(state))}</p>${selectedHtml(true)}
      <div class="grids"><section class="bag bag-pack"><h5><span class="bag-ico" aria-hidden="true">\u25A3</span>In your pack <span class="bag-tag">yours</span> <span class="${use.over ? "bad" : ""}">${use.used} / ${use.total} cells</span></h5>
      <div class="bag-load${use.over ? " over" : ""}"><i style="width:${fill}%"></i></div>${gridHtml("pack", gridOpts("pack"))}</section>${hereList}</div>
      <p class="hint">Drag to move or to take \xB7 R turns a tile \xB7 tap a tile for its buttons.</p>`;
    }
    if (name === "character") {
      const rows = Object.keys(STAT_INFO).map((k) => statRow(k, p, true)).join("") + risks(state).map((r) => `<div class="risk-line">\u26A0 ${esc2(r.text)}</div>`).join("");
      const notes = [];
      for (const i of p.injuries) notes.push(`${injuryName(i)}${i.bandaged ? " (bandaged)" : ""}`);
      if (p.illness.infection) notes.push("Infection");
      if (p.illness.stomachH > 0) notes.push("Stomach bug");
      if (p.wet) notes.push("Wet");
      return `<h4>Character</h4>${rows}
      <p class="hint">${notes.length ? esc2(notes.join(" \xB7 ")) : "No injuries or illness."}</p>
      ${clothesHtml()}
      ${skillsHtml(true)}`;
    }
    if (name === "journal") {
      const items = state.log.slice(-10).reverse().map((e) => `<li class="${e.kind}"><time>D${dayIndex(e.t) + 1} ${formatClock(e.t)}</time> ${esc2(e.text)}</li>`).join("");
      return `<h4>Journal</h4>${journalHtml(6)}<h5>Last events</h5><ul class="jr">${items}</ul>`;
    }
    if (name === "objectives") {
      return "<h4>Objectives</h4><p>There is nobody to save and nothing to find. Stay alive: eat, drink, keep warm, and get home before night.</p>";
    }
    return null;
  }
  function bindEvents() {
    document.body.addEventListener("click", (e) => {
      const b2 = e.target.closest("button");
      if (!b2 || b2.disabled || !state || b2.closest("#modal") || b2.closest(".maplibregl-popup")) return;
      if (!b2.isConnected) return;
      if (b2.closest("#inside")) {
        if (b2.dataset.take) act("take", b2.dataset.take);
        else if (b2.dataset.drop) act("drop", b2.dataset.drop);
        else return;
        gridSel = null;
        insideRefresh?.();
        return;
      }
      if (b2.dataset.act) {
        if (b2.dataset.act === "sleep") return showSleep();
        if (b2.dataset.act === "walk_in") return walkInside2();
        if (b2.dataset.act === "walk_out") return walkOutside();
        act("action", b2.dataset.act);
      } else if (b2.dataset.use && b2.dataset.verb === "take_off") act("action", "take_off", b2.dataset.use);
      else if (b2.dataset.use) act("use", b2.dataset.use, b2.dataset.verb, b2.dataset.from);
      else if (b2.dataset.take) act("take", b2.dataset.take);
      else if (b2.dataset.takeall) act("takeall");
      else if (b2.dataset.drop) act("drop", b2.dataset.drop);
      else if (b2.dataset.build) act("action", "build", b2.dataset.build);
      else if (b2.dataset.goalboard) showGoalBoard();
      else if (b2.dataset.garden) {
        const [what, crop] = b2.dataset.garden.split(":");
        act("action", `garden_${what}`, crop);
      } else if (b2.dataset.sleepspot) act("action", "sleep_spot", b2.dataset.sleepspot);
      else if (b2.dataset.board) act("action", "board_window", b2.dataset.board);
      else if (b2.dataset.door) act("action", "door", b2.dataset.door);
      else if (b2.dataset.goaldrop) {
        const why = dropGoal(state, b2.dataset.goaldrop);
        if (why) alert(why);
        else commit();
      } else if (b2.id === "menuBtn") showMenu();
      else if (b2.id === "centerBtn" && mapApi) mapApi.flyTo(state.pos);
    });
    document.body.addEventListener("toggle", (e) => {
      const w2 = e.target.dataset && e.target.dataset.wing;
      if (!w2) return;
      if (e.target.open) openWings.add(w2);
      else openWings.delete(w2);
    }, true);
    window.addEventListener("beforeunload", () => {
      if (state) saveGame(state);
    });
  }
  function diagText(state3) {
    const d2 = diagnostics(state3, { records: 3 });
    const w2 = d2.weather;
    const shares = Object.entries(d2.decay.shares).filter(([, v2]) => v2 > 0).map(([k, v2]) => `${k} ${Math.round(v2 * 100)}%`).join("  ");
    const streams = Object.entries(d2.rng.streams).map(([k, v2]) => `${k}:${(v2 >>> 0).toString(36)}`).join(" ");
    return [
      `day ${d2.day}  ${w2.label} ${w2.low}-${w2.high}\xB0F${w2.spell ? `  spell ${w2.spell.id} (${w2.spell.daysLeft} d)` : ""}`,
      `pacer: month ${d2.pacer.month}  tension ${d2.pacer.tension}  ${(d2.pacer.chancePerHour * 100).toFixed(1)}%/h  events ${d2.pacer.events}`,
      `breakdown: ${shares || "none yet"}${d2.decay.next ? `  next ${d2.decay.next.id} ~day ${d2.decay.next.day + 1}` : ""}`,
      `systems: ${d2.systems.map((x2) => x2.id).join(" ")}`,
      `rng ${(d2.rng.shared >>> 0).toString(36)}  ${streams}  save ${d2.saveBytes == null ? "?" : `${(d2.saveBytes / 1024).toFixed(0)} KB`}${d2.deep ? "  deep log on" : ""}`,
      ...d2.activity.slice(-3).flatMap((r) => activityText(r).split("\n").slice(0, 6))
    ];
  }
  function homeProjectText(state3, id, long) {
    if (id === "home_battery") {
      const h3 = state3.home;
      const txt = `${h3.battery.toFixed(1)} / ${h3.batteryMax} kWh \xB7 charged by the solar panels`;
      return long ? `Home battery: ${txt}.` : `Home battery <small>${txt}</small>`;
    }
    const proj = PROJECTS.find((p) => p.id === id);
    if (!proj) return "";
    const st = projectStatus(state3, proj);
    if (st.built) return long ? `${proj.name}: built. ${proj.effect || ""}` : `${esc2(proj.name)} <small>built \xB7 ${esc2(proj.effect || "")}</small>`;
    const parts = st.parts.map((x2) => `${itemName(x2.id).toLowerCase()} ${Math.min(x2.have, x2.need)}/${x2.need}`).join(", ");
    const tools = st.tools.length ? ` \xB7 tools: ${st.tools.map((t) => itemName(t.id).toLowerCase() + (t.have ? "" : " (missing)")).join(", ")}` : "";
    const req = st.missingReq.length ? ` \xB7 build first: ${st.missingReq.map((r) => PROJECTS.find((p) => p.id === r)?.name || r).join(", ")}` : "";
    if (long) return `${proj.name}: not built. Needs ${parts}${tools}${req}. ${proj.hours} h of work. Build it from the home panel.`;
    return `<span class="done">${esc2(proj.name)}: not built</span> <small>needs ${esc2(parts)}${esc2(tools)}${esc2(req)} \xB7 <kbd>E</kbd> details</small>`;
  }
  function renderHeat(atHome) {
    const hh = homeHeat(state);
    const src = [];
    if (hh.sources.fireHours > 0) src.push(`${hh.sources.stove ? "Wood stove" : "Fireplace"} (${formatDuration(hh.sources.fireHours * 60)} left)`);
    if (hh.sources.heater) src.push("Electric heater");
    const tcls = (t) => t < 40 ? "bad" : t < 55 ? "warn" : "ok";
    const rows = hh.rooms.map((r) => {
      const leaks = [];
      if (r.brokenWindows > 0) leaks.push(`${r.brokenWindows} broken window${r.brokenWindows > 1 ? "s" : ""}`);
      if (r.boardedWindows > 0) leaks.push(`${r.boardedWindows} boarded`);
      if (r.id === "living" && hh.insulated) leaks.push("insulated");
      const board = r.brokenWindows > 0 ? `<button class="small" data-board="${r.id}" ${atHome ? "" : "disabled"} title="1 scrap wood, 30 min">Board up a window</button>` : "";
      const door = r.doorClosed == null ? "" : `<button class="small" data-door="${r.id}:${r.doorClosed ? 0 : 1}" ${atHome ? "" : "disabled"}>${r.doorClosed ? "Open door" : "Close door"}</button>`;
      const bed = r.id === "bedroom" || r.id === "living" ? hh.sleepSpot === r.id ? '<span class="chip ok">You sleep here</span>' : `<button class="small" data-sleepspot="${r.id}" ${atHome ? "" : "disabled"}>Sleep here</button>` : "";
      const w2 = Math.max(4, Math.min(100, (r.temp - 20) / 50 * 100));
      return `<div class="heat-row">
      <span class="hn">${esc2(r.label)}</span>
      <span class="hbar"><i class="${tcls(r.temp)}" style="width:${w2}%"></i></span>
      <b class="${tcls(r.temp)}">${Math.round(r.temp)}\xB0F</b>
      <small>${esc2(leaks.join(" \xB7 ") || "closed up")}${r.loss > 1.05 ? ` \xB7 draft \xD7${r.loss.toFixed(1)}` : ""}</small>
      <span class="hb">${board}${door}${bed}</span>
    </div>`;
    }).join("");
    return `<div class="heat">
    <h3>Heat <small>outside ${hh.outside}\xB0F</small></h3>
    <p class="sub">Heat from: ${src.length ? esc2(src.join(", ")) : "nothing now (light a fire or turn on the heater)"} \u2192 living room \u2192 rooms with open doors. Closed doors keep a room's heat in or out.</p>
    ${rows}
  </div>`;
  }
  var MONTHS2 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function monthsText(list) {
    const m = [...list].sort((a, b2) => a - b2);
    const runs = [];
    for (const x2 of m) {
      const r = runs[runs.length - 1];
      if (r && x2 === r[1] + 1) r[1] = x2;
      else runs.push([x2, x2]);
    }
    return runs.map(([a, b2]) => a === b2 ? MONTHS2[a] : `${MONTHS2[a]}\u2013${MONTHS2[b2]}`).join(", ");
  }
  function renderGarden(atHome) {
    const g = gardenInfo(state);
    if (!g.beds) return "";
    const beds = [];
    for (let i = 0; i < g.beds; i++) {
      const b2 = g.planted[i];
      if (!b2) {
        beds.push('<div class="bed empty"><span>Empty bed</span></div>');
        continue;
      }
      const stage = { seedling: "seedlings", growing: "growing", nearly: "nearly ready", ready: "ready to harvest", dead: "dead" }[b2.stage] || b2.stage;
      beds.push(`<div class="bed ${b2.dead ? "dead" : b2.ready ? "ready" : ""}"><b>${esc2(b2.name)}</b> <span>${stage}</span>
      <span class="hbar"><i class="ok" style="width:${b2.growth}%"></i></span><small>${b2.dead || b2.ready ? "" : `${b2.growth}% grown \xB7 about ${Math.max(1, Math.round(CROPS[b2.crop].days * (100 - b2.growth) / 100))} days left if warm \xB7 `}water ${b2.water}%</small></div>`);
    }
    const sow = g.canSow.map((id) => {
      const why = canPlant(state, id);
      return `<button class="small" data-garden="plant:${id}" ${atHome && !why ? "" : "disabled"} title="${esc2(why || "")}">Sow ${esc2(CROPS[id].name.toLowerCase())}</button>`;
    }).join("");
    const any = g.planted.some((b2) => !b2.dead && !b2.ready);
    const ripe = g.planted.some((b2) => b2.ready);
    return `<div class="garden">
    <h3>Garden <small>${g.planted.filter((b2) => !b2.dead).length} / ${g.beds} beds in use</small></h3>
    <div class="beds">${beds.join("")}</div>
    <div class="row">
      ${any ? `<button class="small" data-garden="water" ${atHome ? "" : "disabled"}>Water the beds (15 min)</button>` : ""}
      ${ripe ? `<button class="small primary" data-garden="harvest" ${atHome ? "" : "disabled"}>Harvest (30 min)</button>` : ""}
    </div>
    <p class="sub">${sow ? `Sow now (30 min, 1 seed packet):` : "Nothing to sow this month."}</p>
    <div class="row">${sow}</div>
    <p class="hint">When to sow: ${Object.values(CROPS).map((c) => `${esc2(c.name.toLowerCase())} ${monthsText(c.plant)}`).join(" \xB7 ")}. In winter the soil is too cold: crops grow slowly or not at all, and frost kills tender ones.</p>
  </div>`;
  }

  // src/dev/loader.js
  var state2 = "off";
  function load2() {
    if (state2 !== "off") return;
    state2 = "loading";
    const s = document.createElement("script");
    s.src = "devtools.js";
    s.onload = () => {
      state2 = "on";
    };
    s.onerror = () => {
      state2 = "off";
      console.warn("dev tools: devtools.js did not load");
    };
    document.head.appendChild(s);
  }
  function initDevLoader() {
    if (typeof window === "undefined") return;
    if (new URLSearchParams(location.search).get("dev") === "1") load2();
    window.addEventListener("keydown", (e) => {
      if (e.code !== "F3" && e.code !== "Backquote") return;
      if (state2 === "off") load2();
      else if (state2 === "on" && window.LLDev) window.LLDev.toggle();
    }, true);
  }

  // src/main.js
  initDevLoader();
  start();
})();
/*! Bundled license information:

howler/dist/howler.js:
  (*!
   *  howler.js v2.2.4
   *  howlerjs.com
   *
   *  (c) 2013-2020, James Simpson of GoldFire Studios
   *  goldfirestudios.com
   *
   *  MIT License
   *)
  (*!
   *  Spatial Plugin - Adds support for stereo and 3D audio where Web Audio is supported.
   *  
   *  howler.js v2.2.4
   *  howlerjs.com
   *
   *  (c) 2013-2020, James Simpson of GoldFire Studios
   *  goldfirestudios.com
   *
   *  MIT License
   *)
*/
