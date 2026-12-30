/**
 * Second Ear - UI & Voice Logic (site.js)
 * Safe DOM updates only (textContent, never innerHTML).
 */
(function () {
  const actions = window.SiteActions;
  const signs = window.SECOND_EAR_DATA.signs;

  let currentQuestion = 0;
  let answers = {};
  let lastResultText = "";

  // Helper: show one screen at a time
  function showScreen(id) {
    ["screen-home", "screen-check", "screen-result", "screen-practice", "screen-family", "screen-money"]
      .forEach((s) => document.getElementById(s).classList.add("hidden"));
    document.getElementById(id).classList.remove("hidden");
    actions.state.screen = id.replace("screen-", "");
  }

  // Helper: speak text ONLY if a voice for the chosen language exists
  function speak(text) {
    if (!("speechSynthesis" in window)) return;
    const lang = actions.state.language || "en";
    const voices = window.speechSynthesis.getVoices();
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(lang));
    if (!match && lang !== "en") {
      const status = document.getElementById("voice-status");
      if (status) {
        status.textContent = "No voice for this language on this device. Please read the large text on screen.";
        status.classList.remove("hidden");
      }
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (match) u.voice = match;
    u.lang = match ? match.lang : "en-US";
    window.speechSynthesis.speak(u);
  }

  // Language & RTL support
  document.getElementById("lang-select").addEventListener("change", (e) => {
    const lang = e.target.value;
    actions.set_language(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = (lang === "ur" || lang === "ar") ? "rtl" : "ltr";
  });

  // Bigger text toggle
  document.getElementById("text-size-btn").addEventListener("click", () => {
    document.body.classList.toggle("large-text");
  });

  // Urgent red button
  document.getElementById("btn-on-phone").addEventListener("click", () => {
    document.getElementById("urgent-banner").classList.remove("hidden");
    speak("Hang up. You can call back on a number you already know. Do not pay or share a code.");
  });
  document.getElementById("btn-close-urgent").addEventListener("click", () => {
    document.getElementById("urgent-banner").classList.add("hidden");
  });

  // Back to home buttons
  document.querySelectorAll(".btn-back-home").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.speechSynthesis?.cancel();
      showScreen("screen-home");
    });
  });

  // Clear everything button
  document.getElementById("btn-clear-all").addEventListener("click", () => {
    answers = {};
    currentQuestion = 0;
    lastResultText = "";
    actions.state.lastResult = null;
    document.getElementById("family-note-input").value = "";
    document.getElementById("family-preview-wrap").classList.add("hidden");
    showScreen("screen-home");
  });

  // --- CHECK FLOW (8 Questions) ---
  function renderQuestion() {
    const q = signs[currentQuestion];
    document.getElementById("check-progress").textContent = `Question ${currentQuestion + 1} of ${signs.length}`;
    document.getElementById("check-question").textContent = q.label;
    document.getElementById("voice-status").classList.add("hidden");
    speak(q.label);
  }

  function recordAnswer(value) {
    const q = signs[currentQuestion];
    answers[q.id] = value;

    // If a strong sign is "yes", show result right away
    if (value === "yes" && q.strong) {
      showResult(actions.check_signs(answers));
      return;
    }

    currentQuestion++;
    if (currentQuestion >= signs.length) {
      showResult(actions.check_signs(answers));
    } else {
      renderQuestion();
    }
  }

  function showResult(res) {
    const box = document.getElementById("result-box");
    box.className = `result-box result-${res.level}`;
    document.getElementById("result-title").textContent = res.title;

    const reasonsList = document.getElementById("result-reasons");
    reasonsList.textContent = "";
    const wrap = document.getElementById("result-reasons-wrap");
    if (res.reasons.length === 0) {
      wrap.classList.add("hidden");
    } else {
      wrap.classList.remove("hidden");
      res.reasons.forEach((r) => {
        const li = document.createElement("li");
        li.textContent = r;
        reasonsList.appendChild(li);
      });
    }

    const stepsList = document.getElementById("result-steps");
    stepsList.textContent = "";
    res.steps.forEach((s) => {
      const li = document.createElement("li");
      li.textContent = s;
      stepsList.appendChild(li);
    });

    lastResultText = `${res.title}. ${res.steps.join(" ")}`;
    showScreen("screen-result");
    speak(lastResultText);
  }

  document.getElementById("btn-talk").addEventListener("click", () => {
    currentQuestion = 0;
    answers = {};
    showScreen("screen-check");
    renderQuestion();
  });

  document.getElementById("ans-yes").addEventListener("click", () => recordAnswer("yes"));
  document.getElementById("ans-no").addEventListener("click", () => recordAnswer("no"));
  document.getElementById("ans-unsure").addEventListener("click", () => recordAnswer("unsure"));
  document.getElementById("btn-read-q").addEventListener("click", () => speak(signs[currentQuestion].label));
  document.getElementById("btn-read-result").addEventListener("click", () => speak(lastResultText));
  document.getElementById("btn-tell-from-result").addEventListener("click", () => showScreen("screen-family"));

  // Voice answer (Yes / No / Not sure)
  document.getElementById("btn-voice-ans").addEventListener("click", () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const status = document.getElementById("voice-status");
    if (!SpeechRec) {
      status.textContent = "Voice input is not supported in this browser. Please tap Yes, No, or Not sure.";
      status.classList.remove("hidden");
      return;
    }
    const rec = new SpeechRec();
    rec.lang = actions.state.language === "en" ? "en-US" : actions.state.language;
    status.textContent = "Listening... say Yes, No, or Not sure.";
    status.classList.remove("hidden");
    rec.onresult = (e) => {
      const word = (e.results[0][0].transcript || "").toLowerCase();
      if (word.includes("yes") || word.includes("yeah") || word.includes("sí") || word.includes("si")) {
        recordAnswer("yes");
      } else if (word.includes("no")) {
        recordAnswer("no");
      } else {
        recordAnswer("unsure");
      }
    };
    rec.onerror = () => {
      status.textContent = "Could not hear clearly. Please tap Yes, No, or Not sure.";
    };
    rec.start();
  });

  // --- PRACTICE FLOW ---
  document.getElementById("btn-practice").addEventListener("click", () => {
    document.getElementById("drill-list").classList.remove("hidden");
    document.getElementById("drill-active").classList.add("hidden");
    const container = document.getElementById("drill-buttons");
    container.textContent = "";
    actions.list_drills().drills.forEach((d) => {
      const b = document.createElement("button");
      b.className = "btn-secondary";
      b.style.marginBottom = "0.75rem";
      b.textContent = d.title;
      b.addEventListener("click", () => openDrill(d.id));
      container.appendChild(b);
    });
    showScreen("screen-practice");
  });

  function openDrill(id) {
    const res = actions.start_drill(id);
    if (!res.ok) return;
    const drill = res.drill;
    document.getElementById("drill-list").classList.add("hidden");
    document.getElementById("drill-active").classList.remove("hidden");
    document.getElementById("drill-title").textContent = drill.title;
    document.getElementById("drill-script").textContent = drill.script;
    document.getElementById("drill-prompt").textContent = drill.steps[0].prompt;
    const feedback = document.getElementById("drill-feedback");
    feedback.classList.add("hidden");

    const choicesBox = document.getElementById("drill-choices");
    choicesBox.textContent = "";
    drill.steps[0].choices.forEach((c) => {
      const btn = document.createElement("button");
      btn.className = "btn-secondary";
      btn.style.marginBottom = "0.75rem";
      btn.textContent = c.text;
      btn.addEventListener("click", () => {
        feedback.textContent = c.feedback;
        feedback.classList.remove("hidden");
        speak(c.feedback);
      });
      choicesBox.appendChild(btn);
    });
    speak(drill.script);
  }

  // --- TELL FAMILY FLOW ---
  document.getElementById("btn-family").addEventListener("click", () => showScreen("screen-family"));
  document.getElementById("btn-build-note").addEventListener("click", () => {
    const raw = document.getElementById("family-note-input").value;
    const res = actions.prepare_family_note(raw);
    document.getElementById("family-preview-text").textContent = res.message;
    document.getElementById("family-sms-link").href = `sms:?&body=${encodeURIComponent(res.message)}`;
    document.getElementById("family-preview-wrap").classList.remove("hidden");
  });

  // --- MONEY SENT FLOW ---
  function renderMoneySteps(type) {
    const res = actions.get_first_steps(type);
    const list = document.getElementById("money-steps");
    list.textContent = "";
    res.steps.forEach((s) => {
      const li = document.createElement("li");
      li.textContent = s;
      list.appendChild(li);
    });
  }
  document.getElementById("btn-money-sent").addEventListener("click", () => {
    renderMoneySteps(document.getElementById("payment-type").value);
    showScreen("screen-money");
  });
  document.getElementById("payment-type").addEventListener("change", (e) => renderMoneySteps(e.target.value));
})();