// Main Application Controller for Abirami Anthathi Visual Explorer
(() => {
  let currentIndex = 0;
  const pausedVerses = new Set();

  const stanzaListEl = document.getElementById("stanza-list");
  const stanzaBadgeEl = document.getElementById("stanza-badge");
  const stanzaTitleEl = document.getElementById("stanza-title");
  const visualContainerEl = document.getElementById("visual-container");
  const tamilVerseEl = document.getElementById("tamil-verse");
  const transliterationEl = document.getElementById("transliteration");
  const chainIndicatorEl = document.getElementById("chain-indicator");
  const englishMeaningEl = document.getElementById("english-meaning");
  const glossaryListEl = document.getElementById("glossary-list");
  const esotericPanelEl = document.getElementById("esoteric-panel");
  const esotericTextEl = document.getElementById("esoteric-text");

  const btnPrev = document.getElementById("btn-prev");
  const btnNext = document.getElementById("btn-next");
  const btnThemeToggle = document.getElementById("btn-theme-toggle");
  const toggleChain = document.getElementById("toggle-chain");
  const toggleEsoteric = document.getElementById("toggle-esoteric");

  function applyTheme(theme) {
    const normalized = theme === "dark" ? "dark" : "bright";
    document.documentElement.setAttribute("data-theme", normalized);
    if (btnThemeToggle) {
      btnThemeToggle.textContent = normalized === "bright" ? "🌙 Dark Mode" : "☀️ Bright Mode";
    }
    try {
      localStorage.setItem("abirami-theme", normalized);
    } catch (_) {
      // Ignore storage restrictions
    }
  }

  function initTheme() {
    let saved = "bright";
    try {
      saved = localStorage.getItem("abirami-theme") || "bright";
    } catch (_) {
      saved = "bright";
    }
    applyTheme(saved);
  }

  if (btnThemeToggle) {
    btnThemeToggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "bright";
      applyTheme(current === "bright" ? "dark" : "bright");
    });
  }

  function refreshSidebarBadges() {
    document.querySelectorAll(".stanza-item").forEach((el, idx) => {
      const stanza = ABIRAMI_DATA[idx];
      el.classList.toggle("active", idx === currentIndex);
      el.classList.toggle("paused-verse", pausedVerses.has(stanza.id));
    });
  }

  function buildSidebar() {
    stanzaListEl.innerHTML = "";
    ABIRAMI_DATA.forEach((stanza, idx) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.className = "stanza-item";
      btn.dataset.index = String(idx);
      btn.innerHTML = `
        <div class="stanza-item-top">
          <span>${stanza.number}</span>
        </div>
        <div class="stanza-item-preview">${stanza.shortTitle}</div>
      `;
      btn.addEventListener("click", () => selectStanza(idx));
      li.appendChild(btn);
      stanzaListEl.appendChild(li);
    });
  }

  function selectStanza(index) {
    currentIndex = Math.max(0, Math.min(ABIRAMI_DATA.length - 1, index));
    const stanza = ABIRAMI_DATA[currentIndex];

    refreshSidebarBadges();

    // Update Header & Nav Buttons
    stanzaBadgeEl.textContent = stanza.number;
    stanzaTitleEl.textContent = stanza.shortTitle;
    btnPrev.disabled = currentIndex === 0;
    btnNext.disabled = currentIndex === ABIRAMI_DATA.length - 1;

    // Render Visual Iconography
    VisualRenderer.render(visualContainerEl, stanza);

    // Render Tamil Verse with Line Click Sync & Transliteration
    VocalSync.renderInteractiveVerse(
      tamilVerseEl,
      stanza,
      toggleChain.checked,
      (lineIdx) => AudioController.seekToLine(lineIdx)
    );
    transliterationEl.textContent = stanza.transliteration;
    chainIndicatorEl.textContent = stanza.chainNote;
    chainIndicatorEl.classList.toggle("hidden", !toggleChain.checked);

    // Render Meaning, Glossary & Symbolic Insights
    englishMeaningEl.textContent = stanza.meaning;
    glossaryListEl.innerHTML = stanza.glossary
      .map(
        (item) => `
        <div class="glossary-item">
          <dt>${item.term}</dt>
          <dd>${item.def}</dd>
        </div>`
      )
      .join("");

    esotericTextEl.textContent = stanza.esoteric;
    esotericPanelEl.classList.toggle("hidden", !toggleEsoteric.checked);

    // Load Audio with Per-Verse Pause & Auto-Navigation
    AudioController.loadStanza(
      stanza,
      (ratio, syncMeta) => {
        VocalSync.highlightProgress(tamilVerseEl, ratio, stanza.lines.length, syncMeta);
      },
      () => {
        if (currentIndex < ABIRAMI_DATA.length - 1 && !pausedVerses.has(stanza.id)) {
          selectStanza(currentIndex + 1);
        }
      },
      {
        index: currentIndex,
        isVersePaused: pausedVerses.has(stanza.id),
        onPauseChange: (stanzaId, isPaused) => {
          if (isPaused) pausedVerses.add(stanzaId);
          else pausedVerses.delete(stanzaId);
          refreshSidebarBadges();
        }
      }
    );
  }

  btnPrev.addEventListener("click", () => selectStanza(currentIndex - 1));
  btnNext.addEventListener("click", () => selectStanza(currentIndex + 1));

  toggleChain.addEventListener("change", () => {
    const stanza = ABIRAMI_DATA[currentIndex];
    VocalSync.renderInteractiveVerse(
      tamilVerseEl,
      stanza,
      toggleChain.checked,
      (lineIdx) => AudioController.seekToLine(lineIdx)
    );
    chainIndicatorEl.classList.toggle("hidden", !toggleChain.checked);
  });

  toggleEsoteric.addEventListener("change", () => {
    esotericPanelEl.classList.toggle("hidden", !toggleEsoteric.checked);
  });

  // Keyboard Navigation
  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") selectStanza(currentIndex - 1);
    if (e.key === "ArrowRight") selectStanza(currentIndex + 1);
  });

  initTheme();
  buildSidebar();
  selectStanza(0);
})();
