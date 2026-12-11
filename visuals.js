// Clean Local Multi-Format Deity Image Renderer (image-0 .. image-10)
const VisualRenderer = (() => {
  const SUPPORTED_EXTENSIONS = [
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".gif",
    ".JPG",
    ".JPEG",
    ".PNG",
    ".WEBP",
    ".GIF"
  ];

  function buildCandidates(stanza) {
    const base = stanza.templeImageBase || "images/image-0";
    return SUPPORTED_EXTENSIONS.map((ext) => `${base}${ext}`);
  }

  function render(container, stanza) {
    if (!container || !stanza) return;

    const altLabel = stanza.templeName || "Deity Image";
    const candidates = buildCandidates(stanza);
    const firstSrc = candidates[0];
    const encodedCandidates = encodeURIComponent(JSON.stringify(candidates));

    container.innerHTML = `
      <figure class="deity-figure" style="margin: 0; width: 100%; display: flex; flex-direction: column; align-items: center;">
        <div class="deity-frame" style="width: 100%; max-width: 680px; border-radius: 14px; overflow: hidden; border: 2px solid rgba(212, 160, 56, 0.55); box-shadow: 0 10px 26px rgba(0, 0, 0, 0.22); background: #1e0e07;">
          <img
            src="${firstSrc}"
            data-candidates="${encodedCandidates}"
            data-cand-index="0"
            alt="${altLabel}"
            decoding="async"
            onerror="
              try {
                const list = JSON.parse(decodeURIComponent(this.dataset.candidates || '[]'));
                const nextIdx = (Number(this.dataset.candIndex || 0) + 1);
                if (nextIdx < list.length) {
                  this.dataset.candIndex = String(nextIdx);
                  this.src = list[nextIdx];
                }
              } catch (_) {}
            "
            style="display: block; width: 100%; max-height: 430px; object-fit: contain; margin: 0 auto;"
          />
        </div>
      </figure>
    `;
  }

  return { render };
})();
