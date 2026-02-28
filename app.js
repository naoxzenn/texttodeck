// ===========================
//  CONSTANTS
// ===========================
const STOPWORDS = new Set([
  "dan","yang","di","ke","dari","adalah","itu","ini","untuk","pada",
  "dengan","dalam","atau","juga","sudah","akan","ada","tidak","oleh",
  "karena","saat","bisa","lebih","agar","namun","tetapi","sehingga",
  "seperti","jika","sebuah","setiap","secara","antara","bahwa","dapat",
  "telah","bila","suatu","hal","mereka","kita","kamu","saya","ia","dia"
]);

// ===========================
//  STATE
// ===========================
let currentSlides = [];

// ===========================
//  UTILITIES
// ===========================

/**
 * Hitung frekuensi kata (hashmap), abaikan stopwords & kata pendek
 * @param {string} text
 * @returns {Array} top N kata [ [word, count], ... ]
 */
function getTopKeywords(text, topN = 6) {
  const freq = {};
  text.toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .forEach(w => {
      if (w.length >= 3 && !STOPWORDS.has(w)) {
        freq[w] = (freq[w] || 0) + 1;
      }
    });
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN);
}

/**
 * Hitung jumlah kata dalam teks
 */
function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Bersihkan leading bullet dari string
 */
function stripBullet(line) {
  return line.replace(/^[\-•*\d+\.]+\s*/, "").trim();
}

/**
 * Tambahkan animasi delay ke card agar muncul bertahap
 */
function applyStaggerDelay(el, index) {
  el.style.animationDelay = `${index * 60}ms`;
}

// ===========================
//  PARSING LOGIC
// ===========================

/**
 * Parse teks menjadi array slide objects
 * Tipe: flashcard | list | text
 */
function parseTextToSlides(text) {
  const slides = [];
  const paragraphs = text.split(/\n\s*\n+/);

  paragraphs.forEach(para => {
    para = para.trim();
    if (!para) return;

    // ATURAN 1: "X adalah Y" → Flashcard
    const defMatch = para.match(/^(.+?)\s+adalah\s+(.+)/i);
    if (defMatch) {
      slides.push({
        type: "flashcard",
        front: defMatch[1].trim(),
        back: defMatch[2].trim()
      });
      return;
    }

    // ATURAN 2: Bullet list (minimal 2 item) → Slide List
    const lines = para.split("\n").map(l => l.trim()).filter(Boolean);
    const bullets = lines.filter(l => /^[\-•*]\s+/.test(l) || /^\d+\.\s+/.test(l));
    if (bullets.length >= 2) {
      slides.push({
        type: "list",
        content: bullets.map(stripBullet)
      });
      return;
    }

    // ATURAN 3: Teks biasa → Slide Text
    slides.push({
      type: "text",
      content: para
    });
  });

  return slides;
}

// ===========================
//  RENDER FUNCTIONS
// ===========================

function renderFlashcard(slide, index) {
  const card = document.createElement("div");
  card.className = "flashcard";
  applyStaggerDelay(card, index);

  card.onclick = () => card.classList.toggle("flipped");

  card.innerHTML = `
    <div class="flash-inner">
      <div class="flash-face flash-front">
        <span class="card-type-badge">Flashcard</span>
        <div class="flash-front-label">Istilah</div>
        <div class="flash-front-term">${escapeHtml(slide.front)}</div>
      </div>
      <div class="flash-face flash-back">
        <div class="flash-back-label">Definisi</div>
        <div class="flash-back-def">${escapeHtml(slide.back)}</div>
      </div>
    </div>
  `;
  return card;
}

function renderListCard(slide, index) {
  const card = document.createElement("div");
  card.className = "slide-card";
  applyStaggerDelay(card, index);

  const items = slide.content
    .map(item => `<li>${escapeHtml(item)}</li>`)
    .join("");

  card.innerHTML = `
    <div class="slide-header">
      <div class="slide-type-icon icon-list">▤</div>
      <span class="slide-type-label">Slide Poin</span>
    </div>
    <ul class="slide-list">${items}</ul>
  `;
  return card;
}

function renderTextCard(slide, index) {
  const card = document.createElement("div");
  card.className = "slide-card";
  applyStaggerDelay(card, index);

  card.innerHTML = `
    <div class="slide-header">
      <div class="slide-type-icon icon-text">¶</div>
      <span class="slide-type-label">Slide Teks</span>
    </div>
    <p class="slide-text-content">${escapeHtml(slide.content)}</p>
  `;
  return card;
}

function renderKeywords(keywords) {
  const div = document.getElementById("keywords");
  if (!keywords.length) { div.innerHTML = ""; return; }

  const tags = keywords
    .map(([word, count]) =>
      `<span class="kw-tag">${escapeHtml(word)}<span class="kw-num">${count}</span></span>`
    )
    .join("");

  div.innerHTML = `
    <div class="keywords-box">
      <span class="kw-label">Kata Kunci</span>
      ${tags}
    </div>
  `;
}

function updateStats(slides, wordCount) {
  const bar = document.getElementById("statsBar");
  const flashCount = slides.filter(s => s.type === "flashcard").length;
  const slideCount = slides.filter(s => s.type !== "flashcard").length;

  document.getElementById("statFlash").textContent = flashCount;
  document.getElementById("statSlide").textContent = slideCount;
  document.getElementById("statWords").textContent = wordCount;
  bar.classList.remove("hidden");
}

// ===========================
//  ESCAPE HTML (XSS SAFETY)
// ===========================
function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ===========================
//  MAIN ACTIONS
// ===========================

function generateDeck() {
  const text = document.getElementById("inputText").value.trim();
  const container = document.getElementById("deckContainer");
  const emptyState = document.getElementById("emptyState");

  // Reset
  container.innerHTML = "";
  currentSlides = [];

  if (!text) {
    alert("Tempel teks catatan kamu terlebih dahulu!");
    return;
  }

  // Keywords
  const keywords = getTopKeywords(text);
  renderKeywords(keywords);

  // Parse
  currentSlides = parseTextToSlides(text);

  if (!currentSlides.length) {
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");

  // Render cards
  currentSlides.forEach((slide, i) => {
    let el;
    if (slide.type === "flashcard") el = renderFlashcard(slide, i);
    else if (slide.type === "list")  el = renderListCard(slide, i);
    else                             el = renderTextCard(slide, i);
    container.appendChild(el);
  });

  // Stats
  updateStats(currentSlides, countWords(text));

  // Scroll ke hasil
  container.scrollIntoView({ behavior: "smooth", block: "start" });
}

function clearAll() {
  document.getElementById("inputText").value = "";
  document.getElementById("deckContainer").innerHTML = "";
  document.getElementById("keywords").innerHTML = "";
  document.getElementById("statsBar").classList.add("hidden");
  document.getElementById("emptyState").classList.remove("hidden");
  currentSlides = [];
}

// ===========================
//  ENTER SHORTCUT (Ctrl+Enter)
// ===========================
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("inputText").addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      generateDeck();
    }
  });
});
