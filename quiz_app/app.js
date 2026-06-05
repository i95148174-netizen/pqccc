(function () {
  const STORAGE_KEY = "bigdata-final-quiz-state-v1";
  const questions = window.QUIZ_DATA;

  const els = {
    answeredCount: document.getElementById("answeredCount"),
    accuracy: document.getElementById("accuracy"),
    wrongCount: document.getElementById("wrongCount"),
    progressBar: document.getElementById("progressBar"),
    questionList: document.getElementById("questionList"),
    questionMeta: document.getElementById("questionMeta"),
    questionTitle: document.getElementById("questionTitle"),
    typePill: document.getElementById("typePill"),
    questionImage: document.getElementById("questionImage"),
    choiceHint: document.getElementById("choiceHint"),
    choices: document.getElementById("choices"),
    submitBtn: document.getElementById("submitBtn"),
    retryBtn: document.getElementById("retryBtn"),
    prevBtn: document.getElementById("prevBtn"),
    nextBtn: document.getElementById("nextBtn"),
    resultBox: document.getElementById("resultBox"),
    submitAnsweredBtn: document.getElementById("submitAnsweredBtn"),
    batchMessage: document.getElementById("batchMessage"),
    shuffleBtn: document.getElementById("shuffleBtn"),
    resetBtn: document.getElementById("resetBtn")
  };

  let state = loadState();
  let filter = "all";
  let order = questions.map((q) => q.id);
  let currentIndex = 0;
  let draft = {};

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && saved.answers && saved.results) return saved;
    } catch (error) {
      console.warn("Failed to load quiz state", error);
    }
    return { answers: {}, results: {} };
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function setBatchMessage(text) {
    els.batchMessage.textContent = text;
    els.batchMessage.classList.toggle("visible", Boolean(text));
  }

  function filteredQuestions() {
    const ordered = order.map((id) => questions.find((q) => q.id === id));
    return ordered.filter((q) => {
      if (filter === "wrong") return state.results[q.id] === false;
      if (filter === "unanswered") return state.results[q.id] === undefined;
      if (filter === "multiple") return q.type === "multiple";
      if (filter === "judge") return q.type === "judge";
      return true;
    });
  }

  function getCurrentQuestion() {
    const list = filteredQuestions();
    if (currentIndex >= list.length) currentIndex = Math.max(0, list.length - 1);
    return list[currentIndex];
  }

  function typeText(type) {
    if (type === "multiple") return "多选题";
    if (type === "judge") return "判断题";
    return "单选题";
  }

  function choicesFor(q) {
    if (q.type === "judge") return ["对", "错"];
    return ["A", "B", "C", "D"];
  }

  function answerKey(values) {
    return [...values].sort().join("");
  }

  function shuffled(values) {
    const next = [...values];
    for (let i = next.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    return next;
  }

  function isCorrect(q, values) {
    return answerKey(values) === answerKey(q.correct);
  }

  function commitAnswer(q, values) {
    state.answers[q.id] = [...values];
    state.results[q.id] = isCorrect(q, values);
    delete draft[q.id];
    return state.results[q.id];
  }

  function currentAnswer(q) {
    if (draft[q.id]) return draft[q.id];
    if (state.answers[q.id]) return state.answers[q.id];
    return [];
  }

  function setDraft(q, value) {
    const selected = currentAnswer(q);
    if (q.type === "multiple") {
      draft[q.id] = selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value];
    } else {
      draft[q.id] = [value];
    }
    renderQuestion();
  }

  function renderStats() {
    const answered = Object.keys(state.results).length;
    const correct = Object.values(state.results).filter(Boolean).length;
    const wrong = Object.values(state.results).filter((result) => result === false).length;
    const accuracy = answered ? Math.round((correct / answered) * 100) : 0;

    els.answeredCount.textContent = answered;
    els.accuracy.textContent = `${accuracy}%`;
    els.wrongCount.textContent = wrong;
    els.progressBar.style.width = `${Math.round((answered / questions.length) * 100)}%`;
  }

  function renderQuestionList() {
    const current = getCurrentQuestion();
    els.questionList.innerHTML = "";
    questions.forEach((q) => {
      const btn = document.createElement("button");
      btn.className = "question-number";
      btn.type = "button";
      btn.textContent = String(q.id).padStart(2, "0");
      btn.title = `第 ${q.id} 题 · ${typeText(q.type)}`;
      if (q.type === "multiple") btn.classList.add("multiple");
      if (state.results[q.id] === true) btn.classList.add("done");
      if (state.results[q.id] === false) btn.classList.add("wrong");
      if (current && current.id === q.id) btn.classList.add("current");
      btn.addEventListener("click", () => {
        order = questions.map((item) => item.id);
        filter = "all";
        updateFilterButtons();
        currentIndex = filteredQuestions().findIndex((item) => item.id === q.id);
        render();
      });
      els.questionList.appendChild(btn);
    });
  }

  function renderChoices(q) {
    const selected = currentAnswer(q);
    const submitted = state.results[q.id] !== undefined;
    els.choices.innerHTML = "";

    choicesFor(q).forEach((value) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice";
      btn.textContent = value;
      btn.setAttribute("aria-pressed", selected.includes(value) ? "true" : "false");
      if (selected.includes(value)) btn.classList.add("selected");

      if (submitted) {
        if (q.correct.includes(value)) btn.classList.add("correct-choice");
        if (selected.includes(value) && !q.correct.includes(value)) btn.classList.add("wrong-choice");
        btn.disabled = true;
      }

      btn.addEventListener("click", () => setDraft(q, value));
      els.choices.appendChild(btn);
    });
  }

  function renderResult(q) {
    const submitted = state.results[q.id] !== undefined;
    if (!submitted) {
      els.resultBox.className = "result-box";
      els.resultBox.innerHTML = "";
      return;
    }

    const selected = state.answers[q.id] || [];
    const correct = state.results[q.id] === true;
    els.resultBox.className = `result-box visible ${correct ? "correct" : "wrong"}`;
    els.resultBox.innerHTML = `
      <div class="result-title">${correct ? "回答正确" : "回答错误"}</div>
      <div class="result-meta">你的答案：${answerKey(selected) || "未选择"}　正确答案：${answerKey(q.correct)}</div>
      <div class="ai-analysis"><strong>AI解析：</strong>${q.explanation}</div>
    `;
  }

  function renderQuestion() {
    const list = filteredQuestions();
    const q = getCurrentQuestion();

    if (!q) {
      els.questionMeta.textContent = "当前筛选没有题目";
      els.questionTitle.textContent = "换一个筛选条件继续练习";
      els.typePill.textContent = "";
      els.questionImage.removeAttribute("src");
      els.choices.innerHTML = "";
      els.resultBox.className = "result-box";
      els.submitBtn.disabled = true;
      els.retryBtn.disabled = true;
      els.prevBtn.disabled = true;
      els.nextBtn.disabled = true;
      return;
    }

    const position = list.findIndex((item) => item.id === q.id) + 1;
    const selected = currentAnswer(q);
    const submitted = state.results[q.id] !== undefined;

    els.questionMeta.textContent = `当前筛选：${filterLabel(filter)} · ${position} / ${list.length}`;
    els.questionTitle.textContent = `第 ${q.id} 题`;
    els.typePill.textContent = typeText(q.type);
    els.typePill.className = `type-pill ${q.type}`;
    els.questionImage.src = q.image;
    els.choiceHint.textContent =
      q.type === "multiple" ? "多选题需选全正确选项，少选或多选都会判错。" : "选择后点击提交，系统会立即给出结果和解析。";

    renderChoices(q);
    renderResult(q);

    els.submitBtn.disabled = submitted || selected.length === 0;
    els.retryBtn.disabled = !submitted && selected.length === 0;
    els.prevBtn.disabled = currentIndex <= 0;
    els.nextBtn.disabled = currentIndex >= list.length - 1;
  }

  function filterLabel(value) {
    return {
      all: "全部",
      unanswered: "未答",
      wrong: "错题",
      multiple: "多选",
      judge: "判断"
    }[value];
  }

  function render() {
    renderStats();
    renderQuestionList();
    renderQuestion();
  }

  function updateFilterButtons() {
    document.querySelectorAll(".filter").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filter === filter);
    });
  }

  document.querySelectorAll(".filter").forEach((btn) => {
    btn.addEventListener("click", () => {
      filter = btn.dataset.filter;
      currentIndex = 0;
      updateFilterButtons();
      render();
    });
  });

  els.submitBtn.addEventListener("click", () => {
    const q = getCurrentQuestion();
    if (!q) return;
    const selected = currentAnswer(q);
    if (!selected.length) return;
    commitAnswer(q, selected);
    setBatchMessage("");
    saveState();
    render();
  });

  els.retryBtn.addEventListener("click", () => {
    const q = getCurrentQuestion();
    if (!q) return;
    delete state.answers[q.id];
    delete state.results[q.id];
    delete draft[q.id];
    setBatchMessage("");
    saveState();
    render();
  });

  els.prevBtn.addEventListener("click", () => {
    currentIndex = Math.max(0, currentIndex - 1);
    render();
  });

  els.nextBtn.addEventListener("click", () => {
    const max = filteredQuestions().length - 1;
    currentIndex = Math.min(max, currentIndex + 1);
    render();
  });

  els.shuffleBtn.addEventListener("click", () => {
    order = shuffled(questions.map((q) => q.id));
    filter = "all";
    currentIndex = 0;
    updateFilterButtons();
    setBatchMessage("");
    render();
  });

  els.submitAnsweredBtn.addEventListener("click", () => {
    const activeQuestionId = getCurrentQuestion()?.id;
    let submitted = 0;
    let correct = 0;

    questions.forEach((q) => {
      const selected = currentAnswer(q);
      if (!selected.length) return;
      submitted += 1;
      if (commitAnswer(q, selected)) correct += 1;
    });

    if (!submitted) {
      setBatchMessage("还没有选择任何答案，先做几题再提交。");
      return;
    }

    order = questions.map((q) => q.id);
    filter = "all";
    updateFilterButtons();
    currentIndex = filteredQuestions().findIndex((q) => q.id === activeQuestionId);
    if (currentIndex < 0) currentIndex = 0;
    saveState();
    render();
    setBatchMessage(`已提交 ${submitted} 题，本次正确 ${correct} 题，正确率 ${Math.round((correct / submitted) * 100)}%。`);
  });

  els.resetBtn.addEventListener("click", () => {
    const confirmed = window.confirm("确定清空所有作答记录吗？");
    if (!confirmed) return;
    state = { answers: {}, results: {} };
    draft = {};
    order = questions.map((q) => q.id);
    filter = "all";
    currentIndex = 0;
    updateFilterButtons();
    setBatchMessage("");
    saveState();
    render();
  });

  window.addEventListener("keydown", (event) => {
    const q = getCurrentQuestion();
    if (!q) return;
    const key = event.key.toUpperCase();
    if (choicesFor(q).includes(key)) setDraft(q, key);
    if (event.key === "ArrowLeft") els.prevBtn.click();
    if (event.key === "ArrowRight") els.nextBtn.click();
    if (event.key === "Enter" && !els.submitBtn.disabled) els.submitBtn.click();
  });

  render();
})();
