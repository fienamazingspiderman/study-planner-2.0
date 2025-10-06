// --- Data & State ---
const DEFAULT_SUBJECTS = [
  { name: "Math", dailyGoal: 60 },
  { name: "Physics", dailyGoal: 60 },
  { name: "Chemistry", dailyGoal: 60 }
];

const QUOTES = [
  "It isn't normal to know what we want… ~ Abraham Maslow",
  "If a window of opportunity appears, don't pull down the shade. ~ Tom Peters",
  "Sometimes, magic is just someone spending more time on something than anyone else might reasonably expect. ~ Teller",
  "Success is the sum of small efforts, repeated day in and day out. ~ Robert Collier",
  "The secret of getting ahead is getting started. ~ Mark Twain",
  "Consistency is what transforms average into excellence.",
  "Small disciplines repeated with consistency lead to great achievements.",
  "Don't let yesterday take up too much of today."
];

let settings = { questionTimer: 120, errorAnalysisTimer: 240, sound: true };

let state = {
  subjects: [],
  activeSubject: null,
  timer: 120,
  isPaused: false,
  timerStage: "question",
  extraTime: 0,
  notes: {},
  streak: 0,
  dailyGoalAlert: "",
  currentQuestion: 1,
  markedQuestions: [],
  summaryMode: false,
  reviewMode: false,
  reviewIndex: 0
};

// --- Storage ---
function saveState() { localStorage.setItem("study-timer-state", JSON.stringify(state)); }
function loadState() {
  const s = localStorage.getItem("study-timer-state");
  const subs = localStorage.getItem("study-timer-subjects");
  if (s) state = { ...state, ...JSON.parse(s) };
  if (!state.subjects.length && subs) state.subjects = JSON.parse(subs);
  if (!state.subjects.length) {
    state.subjects = DEFAULT_SUBJECTS.map(s => ({
      ...s, timeSpent: 0, status: "Not Started", questionCount: 0
    }));
  }
}
function saveSubjects() { localStorage.setItem("study-timer-subjects", JSON.stringify(state.subjects)); }
function saveSettings() { localStorage.setItem("study-timer-settings", JSON.stringify(settings)); }
function loadSettings() {
  const s = localStorage.getItem("study-timer-settings");
  if (s) settings = { ...settings, ...JSON.parse(s) };
}

loadSettings(); loadState();

// --- Utilities ---
function pickQuote() { return QUOTES[Math.floor(Math.random() * QUOTES.length)]; }
function timerClass(t) { if (t > 60) return "timer-green"; if (t > 30) return "timer-yellow"; return "timer-red"; }
function pad(n) { return n < 10 ? "0" + n : n; }
function qSel(id) { return document.getElementById(id); }
function showPopup(msg) { const el = qSel("popup"), txt = qSel("popup-text"); if (el && txt) { txt.innerText = msg; el.classList.remove("hidden"); } }
function hidePopup() { const el = qSel("popup"); el && el.classList.add("hidden"); }
function playSound(id) { if (!settings.sound) return; const el = qSel(id); if (!el) return; el.currentTime = 0; el.play().catch(()=>{}); }
function formatTime(s) { if (!isFinite(s)) return "0:00"; const m = Math.floor(s/60); const ss = Math.floor(s%60).toString().padStart(2,"0"); return `${m}:${ss}`; }

// --- Live Clock ---
function updateClock() {
  const el = qSel("live-clock");
  if (!el) return;
  const now = new Date();
  el.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}
setInterval(updateClock, 1000); updateClock();

// --- Theme ---
const themeBtn = qSel("theme-toggle");
themeBtn && (themeBtn.onclick = () => {
  document.body.classList.toggle("light");
  localStorage.setItem("study-timer-theme", document.body.classList.contains("light") ? "light" : "dark");
});
if (localStorage.getItem("study-timer-theme") === "light") document.body.classList.add("light");

// --- Rendering ---
function renderApp() {
  saveState();
  renderStats();
  animateQuote();
  const app = qSel("app");
  if (!app) return;
  app.innerHTML = "";

  if (state.reviewMode) { app.appendChild(renderReviewMode()); return; }
  if (state.summaryMode) { app.appendChild(renderSummary()); return; }

  app.appendChild(renderSubjectTable());
  if (state.activeSubject) app.appendChild(renderTimerSection());
}

function renderStats() {
  const totalTime = state.subjects.reduce((t,s)=>s.timeSpent+t,0);
  const streak = state.streak;
  const totalQ = state.subjects.reduce((q,s)=>s.questionCount+q,0);
  let statsBar = document.querySelector(".stats-bar");
  if (!statsBar) {
    const div = document.createElement("div");
    div.className = "stats-bar";
    div.innerHTML = `
      <div class="stat-item"><span class="stat-label">Today's Focus</span><span class="stat-value" id="total-time">${totalTime} min</span></div>
      <div class="stat-item"><span class="stat-label">Current Streak</span><span class="stat-value" id="current-streak">${streak} 🔥</span></div>
      <div class="stat-item"><span class="stat-label">Questions Solved</span><span class="stat-value" id="total-questions">${totalQ}</span></div>
    `;
    const container = document.querySelector(".container");
    const mot = qSel("motivation");
    container && container.insertBefore(div, mot || container.firstChild);
  } else {
    const t = qSel("total-time");
    const s = qSel("current-streak");
    const q = qSel("total-questions");
    t && (t.innerText = `${totalTime} min`);
    s && (s.innerText = `${streak} 🔥`);
    q && (q.innerText = `${totalQ}`);
  }
}

function renderSubjectTable() {
  const div = document.createElement("div");
  div.innerHTML = `
    <h2>Subjects & Daily Goals</h2>
    <table class="subject-table">
      <thead>
        <tr>
          <th>Subject</th>
          <th>Daily Goal (min)</th>
          <th>Time Spent</th>
          <th>Questions</th>
          <th>Status</th>
          <th>Progress</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        ${state.subjects.map((s, i) => `
          <tr>
            <td>${s.name}</td>
            <td>${s.dailyGoal}</td>
            <td>${s.timeSpent}</td>
            <td>${s.questionCount}</td>
            <td class="${s.status === "In Progress" ? "status-in" : s.status === "Completed" ? "status-done" : "status-not"}">${s.status}</td>
            <td>
              <div class="progress-bar">
                <div class="progress-fill" style="width:${Math.min(100, (s.timeSpent/s.dailyGoal)*100)}%"></div>
              </div>
            </td>
            <td>
              <button class="btn btn-primary btn-start" ${s.status === "In Progress" ? "disabled" : ""} data-index="${i}">Start</button>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
    <button class="btn btn-secondary" id="show-summary">Show Summary</button>
    <button class="btn btn-primary" id="show-review" ${state.markedQuestions.length === 0 ? "disabled" : ""}>Review Marked (${state.markedQuestions.length})</button>
  `;

  div.querySelectorAll(".btn-start").forEach(btn => {
    btn.onclick = () => {
      const idx = +btn.dataset.index;
      state.activeSubject = state.subjects[idx].name;
      state.timer = settings.questionTimer;
      state.isPaused = false;
      state.currentQuestion = 1;
      state.timerStage = "question";
      state.extraTime = 0;
      state.subjects = state.subjects.map((s, i) => i === idx ? { ...s, status: "In Progress" } : s);
      renderApp();
    };
  });
  const sum = div.querySelector("#show-summary");
  sum && (sum.onclick = () => { state.summaryMode = true; renderApp(); });
  const rev = div.querySelector("#show-review");
  rev && (rev.onclick = () => { state.reviewMode = true; state.reviewIndex = 0; renderApp(); });

  return div;
}

function renderTimerSection() {
  const div = document.createElement("div");
  div.className = "timer-section";
  const timerLabel = state.timerStage === "question" ? "Question Timer" :
    state.timerStage === "error" ? "Error Analysis" : "Max Time Reached";
  const timerColor = timerClass(state.timer);
  div.innerHTML = `
    <div class="timer-title">${timerLabel} | ${state.activeSubject ?? ""} - Q${state.currentQuestion}</div>
    <div class="timer-value ${timerColor}">${pad(Math.floor(state.timer/60))}:${pad(state.timer%60)}</div>
    <div>
      <button class="btn btn-primary" id="correct">Answered Correctly</button>
      <button class="btn btn-secondary" id="extra">+30 sec</button>
      <button class="btn btn-primary" id="mark">Mark for Review</button>
      <button class="btn btn-secondary" id="pause">${state.isPaused ? "Resume" : "Pause"}</button>
    </div>
    ${state.timerStage === "error" ? `
      <div style="margin-top:14px;">
        <label for="reflection">Reflection notes:</label><br>
        <textarea id="reflection">${state.notes[`${state.activeSubject}-Q${state.currentQuestion}`] || ""}</textarea>
      </div>
    ` : ""}
    <div style="margin-top:12px;">
      <span>Streak: ${state.streak > 0 ? `<span class="streak-fire">&#128293;</span>` : ""} ${state.streak}</span>
    </div>
    ${state.dailyGoalAlert ? `<div class="timer-title" style="color:#22d3ee;">${state.dailyGoalAlert}</div>` : ""}
  `;

  const btnCorrect = div.querySelector("#correct");
  btnCorrect && (btnCorrect.onclick = () => { nextQuestion(true); playSound("timer-sound"); renderApp(); });

  const btnExtra = div.querySelector("#extra");
  btnExtra && (btnExtra.onclick = () => {
    if (state.timerStage === "question" || (state.timerStage === "error" && state.extraTime < 120)) {
      state.timer += 30;
      if (state.timerStage === "error") state.extraTime += 30;
      renderApp();
    }
  });

  const btnMark = div.querySelector("#mark");
  btnMark && (btnMark.onclick = () => { markCurrentQuestion(); renderApp(); });

  const btnPause = div.querySelector("#pause");
  btnPause && (btnPause.onclick = () => { state.isPaused = !state.isPaused; renderApp(); });

  if (state.timerStage === "error") {
    const ta = div.querySelector("#reflection");
    ta && (ta.oninput = (e) => {
      state.notes[`${state.activeSubject}-Q${state.currentQuestion}`] = e.target.value;
      saveState();
    });
  }

  return div;
}

function renderSummary() {
  const div = document.createElement("div");
  div.innerHTML = `
    <h2>Daily Summary</h2>
    <table class="subject-table">
      <thead>
        <tr>
          <th>Subject</th>
          <th>Time Spent</th>
          <th>Questions Done</th>
          <th>Marked</th>
          <th>Progress</th>
        </tr>
      </thead>
      <tbody>
        ${state.subjects.map(s => `
          <tr>
            <td>${s.name}</td>
            <td>${s.timeSpent} min</td>
            <td>${s.questionCount}</td>
            <td>${state.markedQuestions.filter(mq => mq.startsWith(s.name)).length}</td>
            <td>
              <div class="progress-bar">
                <div class="progress-fill" style="width:${Math.min(100, (s.timeSpent/s.dailyGoal)*100)}%"></div>
              </div>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
    <div style="margin:20px 0 10px 0; color:#22d3ee;">
      Total Streak: ${state.streak > 0 ? `<span class="streak-fire">&#128293;</span>` : ""} ${state.streak}
    </div>
    <button class="btn btn-primary" id="back-timer">Back to Timer</button>
  `;
  const back = div.querySelector("#back-timer");
  back && (back.onclick = () => { state.summaryMode = false; renderApp(); });
  return div;
}

function renderReviewMode() {
  const div = document.createElement("div");
  const mq = state.markedQuestions[state.reviewIndex];
  div.innerHTML = `
    <h2>Review Marked Questions</h2>
    <div style="margin:14px 0;">
      <b>${mq || ""}</b><br>
      <span style="color:#fbbf24;">Reflection Note:</span>
      <div style="background:#20232c;padding:9px 7px;border-radius:7px;margin-top:7px;">
        ${mq ? (state.notes[mq] || "<span style='color:#888;'>No notes saved</span>") : ""}
      </div>
    </div>
    <div>
      <button class="btn btn-secondary" id="prev" ${state.reviewIndex === 0 ? "disabled" : ""}>Prev</button>
      <button class="btn btn-secondary" id="next" ${state.reviewIndex === state.markedQuestions.length-1 ? "disabled" : ""}>Next</button>
      <button class="btn btn-primary" id="exit">Exit Review</button>
    </div>
  `;
  const prev = div.querySelector("#prev");
  const next = div.querySelector("#next");
  const exit = div.querySelector("#exit");
  prev && (prev.onclick = () => { state.reviewIndex = Math.max(0, state.reviewIndex - 1); renderApp(); });
  next && (next.onclick = () => { state.reviewIndex = Math.min(state.markedQuestions.length-1, state.reviewIndex + 1); renderApp(); });
  exit && (exit.onclick = () => { state.reviewMode = false; renderApp(); });
  return div;
}

function animateQuote() {
  const mot = qSel('motivation');
  if (!mot) return;
  mot.classList.add('fade');
  setTimeout(() => {
    mot.textContent = pickQuote();
    mot.classList.remove('fade');
  }, 500);
}

let timerInterval = null;
function startTimerLoop() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (!state.activeSubject || state.isPaused || state.summaryMode || state.reviewMode) return;
    if (state.timer > 0) {
      state.timer--;
      renderApp();
    } else {
      if (state.timerStage === "question") {
        state.timerStage = "error";
        state.timer = settings.errorAnalysisTimer;
        state.extraTime = 0;
        showPopup("Time's up! Enter error analysis.");
        playSound("timer-sound");
      } else if (state.timerStage === "error" && state.extraTime >= 120) {
        state.timerStage = "max";
        showPopup("Max error analysis time reached. Mark this question and review it later.");
        markCurrentQuestion();
        setTimeout(() => nextQuestion(false), 1000);
        playSound("timer-sound");
      }
      renderApp();
    }
  }, 1000);
}

function nextQuestion(answeredCorrect) {
  state.streak = answeredCorrect ? state.streak + 1 : 0;

  const idx = state.subjects.findIndex(s => s.name === state.activeSubject);
  if (idx !== -1) {
    state.subjects[idx].timeSpent += Math.round(settings.questionTimer / 60);
    state.subjects[idx].questionCount++;
    if (state.subjects[idx].timeSpent >= state.subjects[idx].dailyGoal && state.subjects[idx].status !== "Completed") {
      state.subjects[idx].status = "Completed";
      state.dailyGoalAlert = `🎉 Congratulations! You've reached your daily goal for ${state.subjects[idx].name}!`;
      playSound("goal-sound");
      setTimeout(() => { state.dailyGoalAlert = ""; renderApp(); }, 3500);
    }
  }

  state.currentQuestion++;
  state.timer = settings.questionTimer;
  state.timerStage = "question";
  state.extraTime = 0;
  saveState();
}

function markCurrentQuestion() {
  const qkey = `${state.activeSubject}-Q${state.currentQuestion}`;
  if (!state.markedQuestions.includes(qkey)) state.markedQuestions.push(qkey);
  if (!(qkey in state.notes)) state.notes[qkey] = "";
  saveState();
}

const popupClose = qSel("popup-close");
popupClose && (popupClose.onclick = () => { hidePopup(); renderApp(); });

const settingsBtn = qSel("settings-btn");
const settingsModal = qSel("settings-modal");
const saveSettingsBtn = qSel("save-settings");
const closeSettingsBtn = qSel("close-settings");
settingsBtn && (settingsBtn.onclick = () => {
  if (!settingsModal) return;
  settingsModal.classList.remove("hidden");
  const qt = qSel("question-timer-set");
  const et = qSel("error-timer-set");
  const st = qSel("sound-toggle");
  if (qt) qt.value = settings.questionTimer;
  if (et) et.value = settings.errorAnalysisTimer;
  if (st) st.checked = !!settings.sound;
});
saveSettingsBtn && (saveSettingsBtn.onclick = () => {
  const qt = qSel("question-timer-set");
  const et = qSel("error-timer-set");
  const st = qSel("sound-toggle");
  if (qt) settings.questionTimer = parseInt(qt.value) || 120;
  if (et) settings.errorAnalysisTimer = parseInt(et.value) || 240;
  if (st) settings.sound = st.checked;
  saveSettings();
  settingsModal && settingsModal.classList.add("hidden");
  renderApp();
});
closeSettingsBtn && (closeSettingsBtn.onclick = () => { settingsModal && settingsModal.classList.add("hidden"); });

const subjectsBtn = qSel("subjects-btn");
const subjectsModal = qSel("subjects-modal");
const addSubjectBtn = qSel("add-subject-btn");
const closeSubjectsBtn = qSel("close-subjects");

subjectsBtn && (subjectsBtn.onclick = () => { subjectsModal && subjectsModal.classList.remove("hidden"); renderSubjectList(); });
addSubjectBtn && (addSubjectBtn.onclick = () => {
  const nameEl = qSel("new-subject-name");
  const goalEl = qSel("new-subject-goal");
  const name = nameEl ? nameEl.value.trim() : "";
  const goal = goalEl ? parseInt(goalEl.value) : 60;
  if (name && goal > 0) {
    state.subjects.push({ name, dailyGoal: goal, timeSpent: 0, status: "Not Started", questionCount: 0 });
    saveSubjects(); renderSubjectList(); renderApp();
    if (nameEl) nameEl.value = "";
    if (goalEl) goalEl.value = 60;
  }
});
closeSubjectsBtn && (closeSubjectsBtn.onclick = () => { subjectsModal && subjectsModal.classList.add("hidden"); });

function renderSubjectList() {
  const list = qSel("subject-list");
  if (!list) return;
  list.innerHTML = state.subjects.map((s, i) =>
    `<div>
      <span>${s.name} (${s.dailyGoal} min)</span>
      <button style="color:#f87171;background:none;border:none;cursor:pointer" data-i="${i}" title="Remove">✖️</button>
    </div>`
  ).join("");
  list.querySelectorAll("button").forEach(btn => {
    btn.onclick = () => {
      state.subjects.splice(+btn.dataset.i, 1);
      saveSubjects(); renderSubjectList(); renderApp();
    };
  });
}

renderApp();
startTimerLoop();
