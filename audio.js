(function (global) {
  "use strict";

  var audioCtx = null;
  var ringInterval = null;
  var speechUnlocked = false;

  function ensureAudioContext() {
    if (!audioCtx) {
      var Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function unlockAudioAndSpeech() {
    var ctx = ensureAudioContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    // Play a tiny silent buffer to unlock iOS/Android Web Audio output
    if (ctx) {
      try {
        var buf = ctx.createBuffer(1, 1, 22050);
        var src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch (_e) {}
    }
    // Unlock SpeechSynthesis on Android Chrome during user gesture
    if (!speechUnlocked && global.speechSynthesis && typeof global.SpeechSynthesisUtterance !== "undefined") {
      try {
        var warm = new global.SpeechSynthesisUtterance("");
        warm.volume = 0;
        global.speechSynthesis.speak(warm);
        speechUnlocked = true;
      } catch (_e) {}
    }
  }

  function playChimeNote(ctx, freq, startTime, duration, gainPeak) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(gainPeak, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  function playRingBurst() {
    var ctx = ensureAudioContext();
    if (!ctx) return;
    var now = ctx.currentTime;
    var notes = [
      { f: 659.25, t: 0.0, d: 0.22 },
      { f: 783.99, t: 0.14, d: 0.22 },
      { f: 987.77, t: 0.28, d: 0.26 },
      { f: 1174.66, t: 0.44, d: 0.35 },
      { f: 987.77, t: 0.68, d: 0.25 },
      { f: 783.99, t: 0.88, d: 0.34 }
    ];
    notes.forEach(function (n) {
      playChimeNote(ctx, n.f, now + n.t, n.d, 0.09);
    });
  }

  function startRingtone() {
    stopRingtone();
    playRingBurst();
    ringInterval = global.setInterval(playRingBurst, 1900);
  }

  function stopRingtone() {
    if (ringInterval !== null) {
      global.clearInterval(ringInterval);
      ringInterval = null;
    }
  }

  var DTMF_FREQS = {
    "1": [697, 1209],
    "2": [697, 1336],
    "3": [697, 1477],
    "4": [770, 1209],
    "5": [770, 1336],
    "6": [770, 1477],
    "7": [852, 1209],
    "8": [852, 1336],
    "9": [852, 1477],
    "*": [941, 1209],
    "0": [941, 1336],
    "#": [941, 1477]
  };

  function playDtmfTone(digit) {
    var pair = DTMF_FREQS[String(digit)] || [697, 1209];
    var ctx = ensureAudioContext();
    if (!ctx) return;
    var now = ctx.currentTime;
    pair.forEach(function (freq) {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.012);
      gain.gain.setValueAtTime(0.11, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    });
  }

  function playBeepTone() {
    return new Promise(function (resolve) {
      var ctx = ensureAudioContext();
      if (!ctx) {
        global.setTimeout(resolve, 420);
        return;
      }
      var now = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(920, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
      gain.gain.setValueAtTime(0.18, now + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
      // Wait slightly past end of beep so beep never leaks into mic recording
      global.setTimeout(resolve, 480);
    });
  }

  function playPromptAttentionCue() {
    var ctx = ensureAudioContext();
    if (!ctx) return;
    var now = ctx.currentTime;
    playChimeNote(ctx, 587.33, now, 0.14, 0.07);
    playChimeNote(ctx, 880, now + 0.13, 0.18, 0.07);
  }

  function stopSpeech() {
    if (global.speechSynthesis && typeof global.speechSynthesis.cancel === "function") {
      try {
        global.speechSynthesis.cancel();
      } catch (_e) {}
    }
  }

  function speakText(text, enabled) {
    return new Promise(function (resolve) {
      if (!enabled) {
        global.setTimeout(resolve, 350);
        return;
      }

      if (!global.speechSynthesis || typeof global.SpeechSynthesisUtterance === "undefined") {
        playPromptAttentionCue();
        global.setTimeout(resolve, 1400);
        return;
      }

      var settled = false;
      function done() {
        if (settled) return;
        settled = true;
        resolve();
      }

      try {
        stopSpeech();
        var utter = new global.SpeechSynthesisUtterance(text);
        utter.rate = 0.98;
        utter.pitch = 1.0;
        utter.volume = 1.0;
        utter.lang = "en-US";

        // Prefer clear English voice if already loaded
        var voices = global.speechSynthesis.getVoices ? global.speechSynthesis.getVoices() : [];
        if (voices && voices.length) {
          var enVoice = voices.find(function (v) {
            return v.lang && v.lang.toLowerCase().indexOf("en") === 0;
          });
          if (enVoice) utter.voice = enVoice;
        }

        utter.onend = done;
        utter.onerror = done;
        global.speechSynthesis.speak(utter);

        // Safety timeout so silent/headless browsers never stall
        var fallbackMs = Math.min(8000, Math.max(2600, text.length * 65));
        global.setTimeout(done, fallbackMs);
      } catch (_e) {
        playPromptAttentionCue();
        global.setTimeout(done, 1400);
      }
    });
  }

  function pickSupportedMimeType() {
    if (typeof global.MediaRecorder === "undefined" || !global.MediaRecorder.isTypeSupported) {
      return "";
    }
    var candidates = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4;codecs=mp4a.40.2",
      "audio/mp4",
      "audio/ogg;codecs=opus"
    ];
    for (var i = 0; i < candidates.length; i++) {
      try {
        if (global.MediaRecorder.isTypeSupported(candidates[i])) {
          return candidates[i];
        }
      } catch (_e) {}
    }
    return "";
  }

  function createSimulatedVoiceStream(ctx) {
    var dest = ctx.createMediaStreamDestination();
    var carrier = ctx.createOscillator();
    var harmonic = ctx.createOscillator();
    var lfo = ctx.createOscillator();
    var lfoGain = ctx.createGain();
    var masterGain = ctx.createGain();

    carrier.type = "triangle";
    carrier.frequency.value = 190;
    harmonic.type = "sine";
    harmonic.frequency.value = 380;

    lfo.type = "sine";
    lfo.frequency.value = 3.8;
    lfoGain.gain.value = 36;

    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);

    // Clear, audible level on mobile and desktop speakers
    masterGain.gain.value = 0.28;
    carrier.connect(masterGain);
    harmonic.connect(masterGain);
    masterGain.connect(dest);

    carrier.start();
    harmonic.start();
    lfo.start();

    var timer = global.setInterval(function () {
      var t = ctx.currentTime;
      var active = Math.random() > 0.2;
      var pitch = 160 + Math.random() * 105;
      carrier.frequency.setTargetAtTime(pitch, t, 0.07);
      harmonic.frequency.setTargetAtTime(pitch * 2, t, 0.07);
      masterGain.gain.setTargetAtTime(active ? 0.22 + Math.random() * 0.16 : 0.02, t, 0.05);
    }, 200);

    return {
      stream: dest.stream,
      cleanup: function () {
        global.clearInterval(timer);
        try {
          carrier.stop();
          harmonic.stop();
          lfo.stop();
        } catch (_e) {}
      }
    };
  }

  async function acquireRecordingStream(audioSourceMode) {
    var ctx = ensureAudioContext();
    var mode = audioSourceMode || "auto";

    if (
      mode !== "simulated" &&
      global.navigator &&
      global.navigator.mediaDevices &&
      global.navigator.mediaDevices.getUserMedia
    ) {
      try {
        var micStream = await global.navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });
        return {
          stream: micStream,
          sourceType: "microphone",
          cleanup: function () {
            micStream.getTracks().forEach(function (track) {
              track.stop();
            });
          }
        };
      } catch (err) {
        if (mode === "mic") {
          throw err;
        }
      }
    }

    if (!ctx) {
      throw new Error("Web Audio API is not supported in this browser.");
    }
    var sim = createSimulatedVoiceStream(ctx);
    return {
      stream: sim.stream,
      sourceType: "simulated",
      cleanup: sim.cleanup
    };
  }

  function encodeWavFromPeaks(durationSec) {
    var sampleRate = 16000;
    var numSamples = Math.max(sampleRate, Math.round(durationSec * sampleRate));
    var buffer = new ArrayBuffer(44 + numSamples * 2);
    var view = new DataView(buffer);

    function writeStr(offset, str) {
      for (var i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    }

    writeStr(0, "RIFF");
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, numSamples * 2, true);

    for (var i = 0; i < numSamples; i++) {
      var t = i / sampleRate;
      var env = Math.sin(t * 5) > -0.3 ? 0.42 : 0.04;
      var sample = Math.sin(2 * Math.PI * (215 + 35 * Math.sin(t * 4)) * t) * env;
      view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true);
    }

    return new Blob([buffer], { type: "audio/wav" });
  }

  function compressPeaks(rawSamples, targetBars) {
    var count = targetBars || 32;
    if (!rawSamples || rawSamples.length === 0) {
      var fallback = [];
      for (var k = 0; k < count; k++) {
        fallback.push(0.25 + ((k * 17) % 55) / 100);
      }
      return fallback;
    }
    var peaks = [];
    var step = rawSamples.length / count;
    for (var i = 0; i < count; i++) {
      var start = Math.floor(i * step);
      var end = Math.min(rawSamples.length, Math.max(start + 1, Math.floor((i + 1) * step)));
      var maxVal = 0;
      for (var j = start; j < end; j++) {
        if (rawSamples[j] > maxVal) maxVal = rawSamples[j];
      }
      peaks.push(Math.max(0.14, Math.min(1, maxVal)));
    }
    return peaks;
  }

  async function startVoiceRecording(options) {
    var opts = options || {};
    var acquired = await acquireRecordingStream(opts.audioSource);
    var ctx = ensureAudioContext();
    var analyser = null;
    var sourceNode = null;
    var rafId = null;
    var rawAmplitudeSamples = [];
    var startedAt = Date.now();
    var stopped = false;

    if (ctx) {
      try {
        sourceNode = ctx.createMediaStreamSource(acquired.stream);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        sourceNode.connect(analyser);
      } catch (_e) {
        analyser = null;
      }
    }

    var recognition = null;
    var liveTranscript = "";
    var SpeechRec = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (acquired.sourceType === "microphone" && SpeechRec) {
      try {
        recognition = new SpeechRec();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = "en-US";
        recognition.onresult = function (event) {
          var combined = "";
          for (var i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript + " ";
          }
          liveTranscript = combined.trim();
          if (opts.onTranscript) opts.onTranscript(liveTranscript);
        };
        recognition.onerror = function () {};
        recognition.start();
      } catch (_e) {
        recognition = null;
      }
    }

    var chunks = [];
    var recorder = null;
    var mimeType = pickSupportedMimeType();

    if (typeof global.MediaRecorder !== "undefined") {
      try {
        recorder = mimeType
          ? new global.MediaRecorder(acquired.stream, { mimeType: mimeType, audioBitsPerSecond: 64000 })
          : new global.MediaRecorder(acquired.stream);
        recorder.ondataavailable = function (event) {
          if (event.data && event.data.size > 0) {
            chunks.push(event.data);
          }
        };
        recorder.start(200);
      } catch (_e) {
        // Fallback without audioBitsPerSecond if Android browser rejects custom bitrate
        try {
          recorder = mimeType
            ? new global.MediaRecorder(acquired.stream, { mimeType: mimeType })
            : new global.MediaRecorder(acquired.stream);
          recorder.ondataavailable = function (event) {
            if (event.data && event.data.size > 0) {
              chunks.push(event.data);
            }
          };
          recorder.start(200);
        } catch (_e2) {
          recorder = null;
        }
      }
    }

    var canvas = opts.canvas;
    var canvasCtx = canvas ? canvas.getContext("2d") : null;
    var freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

    function drawFrame() {
      if (stopped) return;
      var amp = 0.25;
      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        var sum = 0;
        for (var i = 0; i < freqData.length; i++) {
          sum += freqData[i];
        }
        amp = Math.min(1, sum / (freqData.length * 140));
      } else {
        amp = 0.2 + Math.abs(Math.sin(Date.now() / 180)) * 0.5;
      }
      rawAmplitudeSamples.push(amp);

      if (canvasCtx && canvas) {
        var w = canvas.width;
        var h = canvas.height;
        canvasCtx.clearRect(0, 0, w, h);
        var barCount = 34;
        var barW = (w - (barCount - 1) * 3) / barCount;
        for (var b = 0; b < barCount; b++) {
          var v = freqData
            ? freqData[(b * 2) % freqData.length] / 255
            : 0.2 + Math.abs(Math.sin(Date.now() / 160 + b * 0.45)) * 0.65;
          var barH = Math.max(6, v * (h - 10));
          var x = b * (barW + 3);
          var y = (h - barH) / 2;
          canvasCtx.fillStyle = v > 0.45 ? "#ff453a" : "#ff8a80";
          canvasCtx.beginPath();
          if (canvasCtx.roundRect) {
            canvasCtx.roundRect(x, y, barW, barH, 3);
          } else {
            canvasCtx.rect(x, y, barW, barH);
          }
          canvasCtx.fill();
        }
      }

      rafId = global.requestAnimationFrame(drawFrame);
    }

    rafId = global.requestAnimationFrame(drawFrame);

    function stop() {
      return new Promise(function (resolve) {
        if (stopped) {
          resolve(null);
          return;
        }
        stopped = true;
        if (rafId !== null) {
          global.cancelAnimationFrame(rafId);
        }
        if (recognition) {
          try {
            recognition.stop();
          } catch (_e) {}
        }

        var durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        var peaks = compressPeaks(rawAmplitudeSamples, 32);

        function finalize(blob) {
          if (sourceNode) {
            try {
              sourceNode.disconnect();
            } catch (_e) {}
          }
          acquired.cleanup();
          resolve({
            blob: blob,
            durationSec: durationSec,
            peaks: peaks,
            sourceType: acquired.sourceType,
            transcript: liveTranscript
          });
        }

        if (recorder && recorder.state !== "inactive") {
          recorder.onstop = function () {
            var type = recorder.mimeType || mimeType || "audio/webm";
            var totalBytes = chunks.reduce(function (acc, c) {
              return acc + (c ? c.size : 0);
            }, 0);
            var blob = totalBytes > 0 ? new Blob(chunks, { type: type }) : encodeWavFromPeaks(durationSec);
            finalize(blob);
          };
          try {
            if (recorder.requestData) recorder.requestData();
          } catch (_e) {}
          try {
            recorder.stop();
          } catch (_e) {
            finalize(encodeWavFromPeaks(durationSec));
          }
        } else {
          finalize(encodeWavFromPeaks(durationSec));
        }
      });
    }

    return {
      sourceType: acquired.sourceType,
      stop: stop
    };
  }

  global.VoicemailAudio = {
    ensureAudioContext: ensureAudioContext,
    unlockAudioAndSpeech: unlockAudioAndSpeech,
    startRingtone: startRingtone,
    stopRingtone: stopRingtone,
    playDtmfTone: playDtmfTone,
    playBeepTone: playBeepTone,
    speakText: speakText,
    stopSpeech: stopSpeech,
    startVoiceRecording: startVoiceRecording
  };
})(window);
