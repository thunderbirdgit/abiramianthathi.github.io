// Tamil Grapheme Segmentation & Line/Word Synchronization Helper
const VocalSync = (() => {
  const segmenter = typeof Intl !== "undefined" && Intl.Segmenter
    ? new Intl.Segmenter("ta", { granularity: "word" })
    : null;

  function renderInteractiveVerse(container, stanza, showChain, onLineClick) {
    container.innerHTML = "";
    container.classList.toggle("chain-highlight", showChain);

    let globalWordIndex = 0;

    stanza.lines.forEach((lineText, lineIdx) => {
      const lineDiv = document.createElement("div");
      lineDiv.className = "verse-line";
      lineDiv.dataset.lineIndex = String(lineIdx);
      lineDiv.title = "Click to jump to this line";

      lineDiv.addEventListener("click", () => {
        if (typeof onLineClick === "function") {
          onLineClick(lineIdx);
        }
      });

      const tokens = tokenizeLine(lineText);
      tokens.forEach((tok) => {
        if (tok.isWord) {
          const span = document.createElement("span");
          span.className = "word-token";
          span.dataset.wordIndex = String(globalWordIndex++);
          span.textContent = tok.text;

          if (lineIdx === 0 && tok.text.includes(stanza.chainStart)) {
            span.classList.add("chain-start");
          }
          if (lineIdx === stanza.lines.length - 1 && tok.text.includes(stanza.chainEnd)) {
            span.classList.add("chain-end");
          }
          lineDiv.appendChild(span);
        } else {
          lineDiv.appendChild(document.createTextNode(tok.text));
        }
      });

      container.appendChild(lineDiv);
    });

    return globalWordIndex;
  }

  function tokenizeLine(line) {
    if (segmenter) {
      const result = [];
      for (const seg of segmenter.segment(line)) {
        result.push({ text: seg.segment, isWord: seg.isWordLike });
      }
      return result;
    }
    return line.split(/(\s+)/).map((part) => ({
      text: part,
      isWord: part.trim().length > 0
    }));
  }

  function highlightLineAt(container, lineIdx, lineCount) {
    const lines = container.querySelectorAll(".verse-line");
    lines.forEach((el) => el.classList.remove("active-line"));
    const safeIdx = Math.max(0, Math.min(lineCount - 1, lineIdx));
    if (lines[safeIdx]) {
      lines[safeIdx].classList.add("active-line");
    }
  }

  function highlightProgress(container, progressRatio, lineCount, options = {}) {
    const { preserveLineWhenPaused = false, pausedLineIdx = 0 } = options;
    const lines = container.querySelectorAll(".verse-line");
    const words = container.querySelectorAll(".word-token");

    lines.forEach((el) => el.classList.remove("active-line"));
    words.forEach((el) => el.classList.remove("active-word"));

    if (preserveLineWhenPaused) {
      highlightLineAt(container, pausedLineIdx, lineCount);
      return;
    }

    if (progressRatio <= 0 || progressRatio >= 1) return;

    const activeLineIdx = Math.min(lineCount - 1, Math.floor(progressRatio * lineCount));
    if (lines[activeLineIdx]) {
      lines[activeLineIdx].classList.add("active-line");
    }

    if (words.length > 0) {
      const activeWordIdx = Math.min(words.length - 1, Math.floor(progressRatio * words.length));
      words[activeWordIdx].classList.add("active-word");
    }
  }

  return { renderInteractiveVerse, highlightLineAt, highlightProgress };
})();
