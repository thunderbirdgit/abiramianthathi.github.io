// MP3-First Site Audio Controller (Real <audio> Playback + 2s Inter-Verse Pause, System Voice Off)
const AudioController = (() => {
  const SYSTEM_VOICE_ENABLED = false;
  const INTER_VERSE_PAUSE_MS = 2000;

  const audioEl = document.getElementById("verse-audio");
  const playBtn = document.getElementById("btn-play-pause");
  const stepBtn = document.getElementById("btn-phrase-step");
  const pauseVerseCb = document.getElementById("toggle-pause-verse");
  const autoReciteCb = document.getElementById("toggle-auto-recite");
  const autoPauseCb = document.getElementById("toggle-auto-pause");
  const autoAdvanceCb = document.getElementById("toggle-auto-advance");
  const rateSelect = document.getElementById("playback-rate");
  const scrubber = document.getElementById("audio-scrubber");
  const timeCurrent = document.getElementById("time-current");
  const timeTotal = document.getElementById("time-total");
  const statusHint = document.getElementById("audio-status");

  let currentStanza = null;
  let stanzaToken = 0;
  let isPlaying = false;
  let usingFallbackTone = false;
  let activeLineIdx = 0;
  let lastLineIdx = -1;
  let stepTargetEndRatio = null;
  let onProgressCallback = null;
  let onCompleteCallback = null;
  let onPauseStateChange = null;

  let advanceTimer = null;
  let fallbackTimer = null;
  let fallbackElapsed = 0;
  const FALLBACK_DURATION_SEC = 10.0;

  function cancelSystemVoiceIfAny() {
    if (!SYSTEM_VOICE_ENABLED && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const s = Math.floor(sec % 60);
    const m = Math.floor(sec / 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  }

  function isCurrentVersePaused() {
    return Boolean(pauseVerseCb && pauseVerseCb.checked);
  }

  function setVersePaused(paused, { notify = true } = {}) {
    if (pauseVerseCb) {
      pauseVerseCb.checked = Boolean(paused);
    }
    if (notify && typeof onPauseStateChange === "function" && currentStanza) {
      onPauseStateChange(currentStanza.id, Boolean(paused));
    }
  }

  function syncPausedLineHighlight() {
    if (!currentStanza || !onProgressCallback) return;
    const lineCount = currentStanza.lines.length;
    const ratio = (activeLineIdx + 0.05) / lineCount;
    onProgressCallback(ratio, {
      preserveLineWhenPaused: true,
      pausedLineIdx: activeLineIdx
    });
  }

  function updateButtonLabel() {
    if (isPlaying) {
      playBtn.textContent = "⏸ Pause Recitation";
    } else if (isCurrentVersePaused()) {
      playBtn.textContent = "▶ Resume Verse";
    } else {
      playBtn.textContent = "▶ Play Recitation";
    }
  }

  function clearTimers() {
    if (advanceTimer !== null) {
      clearTimeout(advanceTimer);
      advanceTimer = null;
    }
    if (fallbackTimer !== null) {
      clearInterval(fallbackTimer);
      fallbackTimer = null;
    }
  }

  function scheduleNextVerseAfterTwoSeconds(token) {
    if (advanceTimer !== null) {
      clearTimeout(advanceTimer);
      advanceTimer = null;
    }
    if (token !== stanzaToken || !currentStanza) return;
    if (isCurrentVersePaused() || !autoAdvanceCb.checked || typeof onCompleteCallback !== "function") {
      return;
    }

    statusHint.innerHTML = `Finished <strong>${currentStanza.number}</strong> — waiting 2 seconds before moving to next verse...`;
    advanceTimer = setTimeout(() => {
      advanceTimer = null;
      if (token !== stanzaToken || !currentStanza || isCurrentVersePaused() || !autoAdvanceCb.checked) {
        return;
      }
      onCompleteCallback();
    }, INTER_VERSE_PAUSE_MS);
  }

  function handleVerseCompleted(token) {
    if (token !== stanzaToken || !currentStanza) return;
    clearTimers();
    isPlaying = false;
    updateButtonLabel();
    if (onProgressCallback) onProgressCallback(0);

    if (isCurrentVersePaused()) {
      activeLineIdx = currentStanza.lines.length - 1;
      syncPausedLineHighlight();
      statusHint.innerHTML = `Finished verse while paused — auto-navigation to next verse is held.`;
      return;
    }

    if (autoAdvanceCb.checked && onCompleteCallback) {
      scheduleNextVerseAfterTwoSeconds(token);
    } else {
      statusHint.innerHTML = `Finished <strong>${currentStanza.number}</strong> (Auto-navigate off).`;
    }
  }

  function startFallbackProgress(token) {
    if (token !== stanzaToken || !currentStanza || isCurrentVersePaused()) return;
    usingFallbackTone = true;
    isPlaying = true;
    updateButtonLabel();
    timeTotal.textContent = formatTime(FALLBACK_DURATION_SEC);

    if (fallbackTimer !== null) {
      clearInterval(fallbackTimer);
      fallbackTimer = null;
    }

    const lineCount = currentStanza.lines.length;
    fallbackTimer = setInterval(() => {
      if (token !== stanzaToken || !currentStanza || !isPlaying || isCurrentVersePaused()) {
        clearTimers();
        return;
      }
      const rate = parseFloat(rateSelect.value) || 1.0;
      fallbackElapsed = Math.min(FALLBACK_DURATION_SEC, fallbackElapsed + 0.15 * rate);
      const ratio = fallbackElapsed / FALLBACK_DURATION_SEC;
      scrubber.value = (ratio * 100).toFixed(1);
      timeCurrent.textContent = formatTime(fallbackElapsed);

      const currentLine = Math.min(lineCount - 1, Math.floor(ratio * lineCount));
      activeLineIdx = currentLine;

      if (stepTargetEndRatio !== null && ratio >= stepTargetEndRatio) {
        stepTargetEndRatio = null;
        pause({ byUser: true, keepVersePaused: false });
        return;
      }

      if (autoPauseCb.checked && lastLineIdx !== -1 && currentLine > lastLineIdx) {
        lastLineIdx = currentLine;
        activeLineIdx = currentLine;
        pause({ byUser: false, keepVersePaused: false });
        return;
      }
      lastLineIdx = currentLine;

      if (onProgressCallback) {
        onProgressCallback(ratio, {
          preserveLineWhenPaused: false,
          pausedLineIdx: activeLineIdx
        });
      }

      statusHint.innerHTML = `MP3 not found at <code>${currentStanza.audioFile}</code> — running verse timer (Line ${activeLineIdx + 1}/${lineCount}) · System voice off`;

      if (fallbackElapsed >= FALLBACK_DURATION_SEC) {
        handleVerseCompleted(token);
      }
    }, 150);
  }

  function loadStanza(stanza, progressCb, completeCb, options = {}) {
    const { isVersePaused = false, onPauseChange = null } = options;
    stanzaToken += 1;
    const token = stanzaToken;

    stopPlayback();
    cancelSystemVoiceIfAny();

    currentStanza = stanza;
    onProgressCallback = progressCb;
    onCompleteCallback = completeCb;
    onPauseStateChange = onPauseChange;
    usingFallbackTone = false;
    fallbackElapsed = 0;
    activeLineIdx = 0;
    lastLineIdx = 0;
    stepTargetEndRatio = null;

    scrubber.value = 0;
    timeCurrent.textContent = "0:00";
    timeTotal.textContent = "0:00";

    setVersePaused(isVersePaused, { notify: false });
    updateButtonLabel();

    if (isCurrentVersePaused()) {
      statusHint.innerHTML = `Verse paused (Line 1/${stanza.lines.length}). Auto-advance is held for this verse.`;
      syncPausedLineHighlight();
      return;
    }

    statusHint.innerHTML = `Loading MP3 <code>${stanza.audioFile}</code> for <strong>${stanza.number}</strong>...`;
    audioEl.playbackRate = parseFloat(rateSelect.value) || 1.0;
    audioEl.dataset.token = String(token);
    audioEl.src = stanza.audioFile;
    audioEl.load();
  }

  audioEl.addEventListener("loadedmetadata", () => {
    const token = Number(audioEl.dataset.token || 0);
    if (token !== stanzaToken || !currentStanza) return;
    usingFallbackTone = false;
    timeTotal.textContent = formatTime(audioEl.duration);

    if (!isCurrentVersePaused() && autoReciteCb.checked && !isPlaying) {
      play({ fromUserAction: false });
    }
  });

  audioEl.addEventListener("error", () => {
    const token = Number(audioEl.dataset.token || 0);
    if (token !== stanzaToken || !currentStanza) return;
    if (!isCurrentVersePaused() && autoReciteCb.checked && !isPlaying) {
      startFallbackProgress(token);
    } else {
      statusHint.innerHTML = `Missing MP3: <code>${currentStanza.audioFile}</code> (place your MP3 file at this path).`;
      updateButtonLabel();
    }
  });

  audioEl.addEventListener("timeupdate", () => {
    const token = Number(audioEl.dataset.token || 0);
    if (token !== stanzaToken || !currentStanza || usingFallbackTone) return;
    if (!audioEl.duration || !Number.isFinite(audioEl.duration)) return;

    const ratio = Math.min(1, audioEl.currentTime / audioEl.duration);
    scrubber.value = (ratio * 100).toFixed(1);
    timeCurrent.textContent = formatTime(audioEl.currentTime);
    timeTotal.textContent = formatTime(audioEl.duration);

    const lineCount = currentStanza.lines.length;
    const currentLine = Math.min(lineCount - 1, Math.floor(ratio * lineCount));
    activeLineIdx = currentLine;

    if (stepTargetEndRatio !== null && ratio >= stepTargetEndRatio) {
      stepTargetEndRatio = null;
      pause({ byUser: true, keepVersePaused: false });
      return;
    }

    if (autoPauseCb.checked && lastLineIdx !== -1 && currentLine > lastLineIdx) {
      lastLineIdx = currentLine;
      activeLineIdx = currentLine;
      pause({ byUser: false, keepVersePaused: false });
      return;
    }
    lastLineIdx = currentLine;

    if (onProgressCallback) {
      onProgressCallback(ratio, {
        preserveLineWhenPaused: false,
        pausedLineIdx: activeLineIdx
      });
    }
  });

  audioEl.addEventListener("ended", () => {
    const token = Number(audioEl.dataset.token || 0);
    if (token !== stanzaToken || !currentStanza) return;
    handleVerseCompleted(token);
  });

  function seekToLine(lineIdx) {
    if (!currentStanza) return;
    const lineCount = currentStanza.lines.length;
    activeLineIdx = Math.max(0, Math.min(lineCount - 1, lineIdx));
    lastLineIdx = activeLineIdx;
    const ratio = activeLineIdx / lineCount;

    if (!usingFallbackTone && audioEl.duration && Number.isFinite(audioEl.duration)) {
      audioEl.currentTime = ratio * audioEl.duration;
      scrubber.value = (ratio * 100).toFixed(1);
      timeCurrent.textContent = formatTime(audioEl.currentTime);
    } else {
      fallbackElapsed = ratio * FALLBACK_DURATION_SEC;
      scrubber.value = (ratio * 100).toFixed(1);
      timeCurrent.textContent = formatTime(fallbackElapsed);
    }

    if (!isPlaying) {
      syncPausedLineHighlight();
      statusHint.innerHTML = `Synced to Line ${activeLineIdx + 1}/${lineCount} (Paused).`;
    } else if (onProgressCallback) {
      onProgressCallback(ratio + 0.02, {
        preserveLineWhenPaused: false,
        pausedLineIdx: activeLineIdx
      });
    }
  }

  function play({ fromUserAction = false } = {}) {
    if (!currentStanza) return;
    const token = stanzaToken;
    cancelSystemVoiceIfAny();
    if (advanceTimer !== null) {
      clearTimeout(advanceTimer);
      advanceTimer = null;
    }

    if (fromUserAction && isCurrentVersePaused()) {
      setVersePaused(false, { notify: true });
    }
    if (isCurrentVersePaused()) {
      updateButtonLabel();
      return;
    }

    audioEl.playbackRate = parseFloat(rateSelect.value) || 1.0;
    isPlaying = true;
    updateButtonLabel();
    statusHint.innerHTML = `Playing MP3: <code>${currentStanza.audioFile}</code> (<strong>${currentStanza.number}</strong>) · System voice off`;

    const promise = audioEl.play();
    if (promise && typeof promise.catch === "function") {
      promise.catch((err) => {
        if (token !== stanzaToken || !currentStanza || isCurrentVersePaused()) return;
        // If src points to a missing/unreadable MP3, fall back to verse timer so sequence still runs
        if (audioEl.error || audioEl.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
          startFallbackProgress(token);
        } else {
          isPlaying = false;
          updateButtonLabel();
          statusHint.innerHTML = `Click <strong>Play Recitation</strong> to start <code>${currentStanza.audioFile}</code> (${err && err.message ? err.message : "autoplay blocked"}).`;
        }
      });
    }
  }

  function pause({ byUser = true, keepVersePaused = true } = {}) {
    if (byUser && keepVersePaused) {
      setVersePaused(true, { notify: true });
    }
    clearTimers();
    cancelSystemVoiceIfAny();
    try {
      audioEl.pause();
    } catch (_) {}
    isPlaying = false;
    updateButtonLabel();
    syncPausedLineHighlight();

    const lineNum = currentStanza ? activeLineIdx + 1 : 1;
    const totalLines = currentStanza ? currentStanza.lines.length : 4;
    statusHint.innerHTML = isCurrentVersePaused()
      ? `Paused on <strong>Line ${lineNum}/${totalLines}</strong> — verse &amp; MP3 paused; auto-navigation held for this verse.`
      : `Paused on <strong>Line ${lineNum}/${totalLines}</strong>.`;
  }

  function stopPlayback() {
    clearTimers();
    cancelSystemVoiceIfAny();
    try {
      audioEl.pause();
      audioEl.currentTime = 0;
    } catch (_) {}
    isPlaying = false;
    updateButtonLabel();
    if (onProgressCallback) onProgressCallback(0);
  }

  playBtn.addEventListener("click", () => {
    if (isPlaying) {
      pause({ byUser: true, keepVersePaused: true });
    } else {
      setVersePaused(false, { notify: true });
      play({ fromUserAction: true });
    }
  });

  pauseVerseCb.addEventListener("change", () => {
    if (pauseVerseCb.checked) {
      pause({ byUser: true, keepVersePaused: true });
    } else {
      setVersePaused(false, { notify: true });
      play({ fromUserAction: true });
    }
  });

  stepBtn.addEventListener("click", () => {
    if (!currentStanza) return;
    setVersePaused(false, { notify: true });
    const lineCount = currentStanza.lines.length;
    if (!usingFallbackTone && audioEl.duration && Number.isFinite(audioEl.duration)) {
      const ratio = audioEl.currentTime / audioEl.duration;
      const lineIdx = Math.min(lineCount - 1, Math.floor(ratio * lineCount));
      activeLineIdx = lineIdx;
      stepTargetEndRatio = Math.min(1, (lineIdx + 1) / lineCount);
    } else {
      const lineIdx = activeLineIdx;
      stepTargetEndRatio = Math.min(1, (lineIdx + 1) / lineCount);
    }
    play({ fromUserAction: true });
  });

  autoReciteCb.addEventListener("change", () => {
    if (autoReciteCb.checked && !isCurrentVersePaused()) {
      if (!isPlaying && currentStanza) {
        play({ fromUserAction: false });
      }
    } else if (!autoReciteCb.checked) {
      pause({ byUser: false, keepVersePaused: false });
    }
  });

  rateSelect.addEventListener("change", () => {
    audioEl.playbackRate = parseFloat(rateSelect.value) || 1.0;
  });

  scrubber.addEventListener("input", () => {
    if (!currentStanza) return;
    const ratio = parseFloat(scrubber.value) / 100;
    const lineCount = currentStanza.lines.length;
    activeLineIdx = Math.min(lineCount - 1, Math.floor(ratio * lineCount));
    lastLineIdx = activeLineIdx;

    if (!usingFallbackTone && audioEl.duration && Number.isFinite(audioEl.duration)) {
      audioEl.currentTime = ratio * audioEl.duration;
      timeCurrent.textContent = formatTime(audioEl.currentTime);
    } else {
      fallbackElapsed = ratio * FALLBACK_DURATION_SEC;
      timeCurrent.textContent = formatTime(fallbackElapsed);
    }

    if (!isPlaying) {
      syncPausedLineHighlight();
      statusHint.innerHTML = `Paused on <strong>Line ${activeLineIdx + 1}/${lineCount}</strong>.`;
    } else if (onProgressCallback) {
      onProgressCallback(ratio, {
        preserveLineWhenPaused: false,
        pausedLineIdx: activeLineIdx
      });
    }
  });

  return { loadStanza, stopPlayback, pause, play, seekToLine };
})();
