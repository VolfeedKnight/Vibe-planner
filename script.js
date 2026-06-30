const $ = (selector) => document.querySelector(selector);

const storage = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch (error) {
      return fallback;
    }
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
};

const state = {
  basic: {
    totalSeconds: 25 * 60,
    remainingSeconds: 25 * 60,
    intervalId: null,
    running: false
  },
  pomodoro: {
    mode: "focus",
    remainingSeconds: 25 * 60,
    intervalId: null,
    running: false,
    completedFocus: storage.get("pomodoroCompletedFocus", 0)
  },
  notes: storage.get("studyNotes", []),
  codeNotes: storage.get("codeNotes", []),
  markdownNotes: storage.get("markdownNotes", []),
  galleryImages: storage.get("galleryImages", [])
};

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const seconds = Math.floor(totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.remove("hidden");
  setTimeout(() => toast.classList.add("hidden"), 1800);
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function todayText() {
  const formatter = new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long"
  });
  $("#todayText").textContent = formatter.format(new Date());
}

function updateBasicDisplay() {
  $("#basicTimerDisplay").textContent = formatTime(state.basic.remainingSeconds);
}

function setBasicFromInput() {
  const minutes = Math.max(1, Number($("#basicMinutes").value || 25));
  state.basic.totalSeconds = minutes * 60;
  state.basic.remainingSeconds = state.basic.totalSeconds;
  updateBasicDisplay();
}

function startBasicTimer() {
  if (state.basic.running) return;
  state.basic.running = true;
  state.basic.intervalId = setInterval(() => {
    state.basic.remainingSeconds -= 1;
    updateBasicDisplay();

    if (state.basic.remainingSeconds <= 0) {
      clearInterval(state.basic.intervalId);
      state.basic.running = false;
      state.basic.remainingSeconds = 0;
      updateBasicDisplay();
      showToast("☀️ 집중 타이머가 끝났습니다!");
      alert("집중 타이머가 끝났습니다!");
    }
  }, 1000);
}

function pauseBasicTimer() {
  clearInterval(state.basic.intervalId);
  state.basic.running = false;
}

function resetBasicTimer() {
  pauseBasicTimer();
  setBasicFromInput();
}

function getPomodoroMinutes(mode = state.pomodoro.mode) {
  if (mode === "focus") return Math.max(1, Number($("#focusMinutes").value || 25));
  if (mode === "shortBreak") return Math.max(1, Number($("#shortBreakMinutes").value || 5));
  return Math.max(1, Number($("#longBreakMinutes").value || 15));
}

function pomodoroModeLabel() {
  if (state.pomodoro.mode === "focus") return "집중 중";
  if (state.pomodoro.mode === "shortBreak") return "짧은 휴식";
  return "긴 휴식";
}

function updatePomodoroDisplay() {
  $("#pomodoroDisplay").textContent = formatTime(state.pomodoro.remainingSeconds);
  $("#pomodoroModeText").textContent = pomodoroModeLabel();
  $("#pomodoroCount").textContent = state.pomodoro.completedFocus;
}

function setPomodoroMode(mode) {
  state.pomodoro.mode = mode;
  state.pomodoro.remainingSeconds = getPomodoroMinutes(mode) * 60;
  updatePomodoroDisplay();
}

function nextPomodoroMode() {
  pausePomodoro();

  if (state.pomodoro.mode === "focus") {
    state.pomodoro.completedFocus += 1;
    storage.set("pomodoroCompletedFocus", state.pomodoro.completedFocus);
    const nextMode = state.pomodoro.completedFocus % 4 === 0 ? "longBreak" : "shortBreak";
    setPomodoroMode(nextMode);
  } else {
    setPomodoroMode("focus");
  }
}

function startPomodoro() {
  if (state.pomodoro.running) return;
  state.pomodoro.running = true;
  state.pomodoro.intervalId = setInterval(() => {
    state.pomodoro.remainingSeconds -= 1;
    updatePomodoroDisplay();

    if (state.pomodoro.remainingSeconds <= 0) {
      showToast(`🍍 ${pomodoroModeLabel()} 완료! 다음 단계로 이동합니다.`);
      nextPomodoroMode();
      startPomodoro();
    }
  }, 1000);
}

function pausePomodoro() {
  clearInterval(state.pomodoro.intervalId);
  state.pomodoro.running = false;
}

function resetPomodoro() {
  pausePomodoro();
  state.pomodoro.completedFocus = 0;
  storage.set("pomodoroCompletedFocus", 0);
  setPomodoroMode("focus");
}

function saveStudyNote() {
  const title = $("#noteTitle").value.trim();
  const content = $("#noteContent").value.trim();
  if (!title || !content) {
    showToast("제목과 내용을 모두 입력하세요.");
    return;
  }

  state.notes.unshift({
    id: crypto.randomUUID(),
    title,
    content,
    createdAt: new Date().toLocaleString("ko-KR")
  });
  storage.set("studyNotes", state.notes);
  $("#noteTitle").value = "";
  $("#noteContent").value = "";
  renderNotes();
  showToast("🌺 학습 노트가 저장되었습니다.");
}

function deleteStudyNote(id) {
  state.notes = state.notes.filter((note) => note.id !== id);
  storage.set("studyNotes", state.notes);
  renderNotes();
}

function renderNotes() {
  const list = $("#notesList");
  if (!state.notes.length) {
    list.innerHTML = `<div class="item-card">아직 저장된 학습 노트가 없습니다.</div>`;
    return;
  }

  list.innerHTML = state.notes.map((note) => `
    <article class="item-card">
      <h3>${escapeHtml(note.title)}</h3>
      <p class="item-meta">${escapeHtml(note.createdAt)}</p>
      <div class="item-content">${escapeHtml(note.content)}</div>
      <div class="item-actions">
        <button class="ghost" onclick="deleteStudyNote('${note.id}')">삭제</button>
      </div>
    </article>
  `).join("");
}

function saveCodeNote() {
  const title = $("#codeTitle").value.trim();
  const language = $("#codeLanguage").value;
  const content = $("#codeContent").value.trim();
  if (!title || !content) {
    showToast("코드 제목과 내용을 모두 입력하세요.");
    return;
  }

  state.codeNotes.unshift({
    id: crypto.randomUUID(),
    title,
    language,
    content,
    createdAt: new Date().toLocaleString("ko-KR")
  });
  storage.set("codeNotes", state.codeNotes);
  $("#codeTitle").value = "";
  $("#codeContent").value = "";
  renderCodeNotes();
  showToast("💻 코드 노트가 저장되었습니다.");
}

function deleteCodeNote(id) {
  state.codeNotes = state.codeNotes.filter((note) => note.id !== id);
  storage.set("codeNotes", state.codeNotes);
  renderCodeNotes();
}

async function copyCodeNote(id) {
  const note = state.codeNotes.find((item) => item.id === id);
  if (!note) return;
  await navigator.clipboard.writeText(note.content);
  showToast("코드가 복사되었습니다.");
}

function renderCodeNotes() {
  const list = $("#codeList");
  if (!state.codeNotes.length) {
    list.innerHTML = `<div class="item-card">아직 저장된 코드 노트가 없습니다.</div>`;
    return;
  }

  list.innerHTML = state.codeNotes.map((note) => `
    <article class="item-card">
      <h3>${escapeHtml(note.title)}</h3>
      <p class="item-meta">${escapeHtml(note.language)} · ${escapeHtml(note.createdAt)}</p>
      <pre class="code-block"><code>${escapeHtml(note.content)}</code></pre>
      <div class="item-actions">
        <button class="secondary" onclick="copyCodeNote('${note.id}')">복사</button>
        <button class="ghost" onclick="deleteCodeNote('${note.id}')">삭제</button>
      </div>
    </article>
  `).join("");
}

function markdownToHtml(markdown) {
  let html = escapeHtml(markdown);

  html = html
    .replace(/^### (.*$)/gim, "<h3>$1</h3>")
    .replace(/^## (.*$)/gim, "<h2>$1</h2>")
    .replace(/^# (.*$)/gim, "<h1>$1</h1>")
    .replace(/\*\*(.*?)\*\*/gim, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/gim, "<em>$1</em>")
    .replace(/`(.*?)`/gim, "<code>$1</code>")
    .replace(/^- (.*$)/gim, "<li>$1</li>")
    .replace(/\n/g, "<br>");

  html = html.replace(/(<li>.*?<\/li>)/gims, "<ul>$1</ul>");
  return html || "<p>마크다운 미리보기가 여기에 표시됩니다.</p>";
}

function updateMarkdownPreview() {
  $("#markdownPreview").innerHTML = markdownToHtml($("#markdownInput").value);
}

function saveMarkdownNote() {
  const title = $("#markdownTitle").value.trim();
  const content = $("#markdownInput").value.trim();
  if (!title || !content) {
    showToast("마크다운 제목과 내용을 모두 입력하세요.");
    return;
  }

  state.markdownNotes.unshift({
    id: crypto.randomUUID(),
    title,
    content,
    createdAt: new Date().toLocaleString("ko-KR")
  });
  storage.set("markdownNotes", state.markdownNotes);
  $("#markdownTitle").value = "";
  $("#markdownInput").value = "";
  updateMarkdownPreview();
  renderMarkdownNotes();
  showToast("📝 마크다운 메모가 저장되었습니다.");
}

function deleteMarkdownNote(id) {
  state.markdownNotes = state.markdownNotes.filter((note) => note.id !== id);
  storage.set("markdownNotes", state.markdownNotes);
  renderMarkdownNotes();
}

function renderMarkdownNotes() {
  const list = $("#markdownList");
  if (!state.markdownNotes.length) {
    list.innerHTML = `<div class="item-card">아직 저장된 마크다운 메모가 없습니다.</div>`;
    return;
  }

  list.innerHTML = state.markdownNotes.map((note) => `
    <article class="item-card">
      <h3>${escapeHtml(note.title)}</h3>
      <p class="item-meta">${escapeHtml(note.createdAt)}</p>
      <div class="markdown-preview">${markdownToHtml(note.content)}</div>
      <div class="item-actions">
        <button class="ghost" onclick="deleteMarkdownNote('${note.id}')">삭제</button>
      </div>
    </article>
  `).join("");
}

function handleImageUpload(event) {
  const files = Array.from(event.target.files || []);
  const titleInput = $("#imageTitle");
  const baseTitle = titleInput.value.trim() || "이미지 자료";

  files.forEach((file, index) => {
    if (!file.type.startsWith("image/")) return;

    const reader = new FileReader();
    reader.onload = () => {
      state.galleryImages.unshift({
        id: crypto.randomUUID(),
        title: files.length > 1 ? `${baseTitle} ${index + 1}` : baseTitle,
        src: reader.result,
        createdAt: new Date().toLocaleString("ko-KR")
      });
      storage.set("galleryImages", state.galleryImages);
      renderGallery();
      showToast("🐚 이미지가 갤러리에 추가되었습니다.");
    };
    reader.readAsDataURL(file);
  });

  event.target.value = "";
  titleInput.value = "";
}

function deleteImage(id) {
  state.galleryImages = state.galleryImages.filter((image) => image.id !== id);
  storage.set("galleryImages", state.galleryImages);
  renderGallery();
}

function openImageModal(id) {
  const image = state.galleryImages.find((item) => item.id === id);
  if (!image) return;
  $("#modalImage").src = image.src;
  $("#modalTitle").textContent = image.title;
  $("#imageModal").classList.remove("hidden");
}

function closeImageModal() {
  $("#imageModal").classList.add("hidden");
  $("#modalImage").src = "";
}

function renderGallery() {
  const grid = $("#galleryGrid");
  if (!state.galleryImages.length) {
    grid.innerHTML = `<div class="item-card">아직 등록된 이미지가 없습니다.</div>`;
    return;
  }

  grid.innerHTML = state.galleryImages.map((image) => `
    <article class="gallery-card">
      <img src="${image.src}" alt="${escapeHtml(image.title)}" onclick="openImageModal('${image.id}')" />
      <div>
        <h3>${escapeHtml(image.title)}</h3>
        <p class="item-meta">${escapeHtml(image.createdAt)}</p>
        <button class="ghost" onclick="deleteImage('${image.id}')">삭제</button>
      </div>
    </article>
  `).join("");
}

function bindEvents() {
  $("#basicStartBtn").addEventListener("click", startBasicTimer);
  $("#basicPauseBtn").addEventListener("click", pauseBasicTimer);
  $("#basicResetBtn").addEventListener("click", resetBasicTimer);
  $("#basicMinutes").addEventListener("change", resetBasicTimer);

  $("#pomodoroStartBtn").addEventListener("click", startPomodoro);
  $("#pomodoroPauseBtn").addEventListener("click", pausePomodoro);
  $("#pomodoroNextBtn").addEventListener("click", nextPomodoroMode);
  $("#pomodoroResetBtn").addEventListener("click", resetPomodoro);
  $("#focusMinutes").addEventListener("change", () => {
    if (state.pomodoro.mode === "focus" && !state.pomodoro.running) setPomodoroMode("focus");
  });
  $("#shortBreakMinutes").addEventListener("change", () => {
    if (state.pomodoro.mode === "shortBreak" && !state.pomodoro.running) setPomodoroMode("shortBreak");
  });
  $("#longBreakMinutes").addEventListener("change", () => {
    if (state.pomodoro.mode === "longBreak" && !state.pomodoro.running) setPomodoroMode("longBreak");
  });

  $("#saveNoteBtn").addEventListener("click", saveStudyNote);
  $("#saveCodeBtn").addEventListener("click", saveCodeNote);
  $("#saveMarkdownBtn").addEventListener("click", saveMarkdownNote);
  $("#markdownInput").addEventListener("input", updateMarkdownPreview);
  $("#imageUpload").addEventListener("change", handleImageUpload);
  $("#closeModalBtn").addEventListener("click", closeImageModal);
  $("#imageModal").addEventListener("click", (event) => {
    if (event.target.id === "imageModal") closeImageModal();
  });
}

function init() {
  todayText();
  setBasicFromInput();
  setPomodoroMode("focus");
  updatePomodoroDisplay();
  updateMarkdownPreview();
  renderNotes();
  renderCodeNotes();
  renderMarkdownNotes();
  renderGallery();
  bindEvents();
}

init();
