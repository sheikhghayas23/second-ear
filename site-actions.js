/**
 * Second Ear - Shared Site Actions (site-actions.js)
 * Used by BOTH the page buttons and the agent network.
 */

window.SECOND_EAR_DATA = {
  signs: [
    { id: "urgency", strong: true, label: "Did they say you must act right now, or bad things will happen?" },
    { id: "payment", strong: true, label: "Did they ask for gift cards, crypto, a wire transfer, or cash?" },
    { id: "secret", strong: true, label: "Did they tell you to keep the call a secret or not tell family?" },
    { id: "code", strong: true, label: "Did they ask for a PIN, password, Social Security number, or one-time code?" },
    { id: "threat", strong: false, label: "Did they threaten arrest, a lawsuit, a fine, or shutting off a service?" },
    { id: "impersonation", strong: false, label: "Did they claim to be your bank, the government, police, or a relative in trouble?" },
    { id: "remote", strong: false, label: "Did they ask you to install an app or let them control your phone/computer?" },
    { id: "link", strong: false, label: "Did they ask you to click a link or call a new phone number right away?" }
  ],
  drills: [
    {
      id: "drill_giftcard",
      title: "Pretend Call: Gift Card Demand",
      script: "This is practice. Pretend caller: 'Hello, this is the Billing Office. Your account will be closed in 10 minutes unless you buy two $200 gift cards and read the numbers to me.'",
      steps: [
        {
          prompt: "What do you do first?",
          choices: [
            { text: "Pause, hang up, and check with family or the real number.", good: true, feedback: "Great job! Hanging up breaks the hurry." },
            { text: "Stay on the line and ask them for more details.", good: false, feedback: "Scammers try to keep you talking and worried. Next time, hang up right away." }
          ]
        }
      ]
    },
    {
      id: "drill_code",
      title: "Pretend Call: One-Time Code",
      script: "This is practice. Pretend caller: 'Hi, this is your bank fraud desk. We just texted you a 6-digit code. Read it back so we can stop a charge.'",
      steps: [
        {
          prompt: "What do you do?",
          choices: [
            { text: "Do not share the code. Hang up and call the number on the back of your card.", good: true, feedback: "Well done! Real banks never ask you to read back a one-time code." },
            { text: "Read the code so they can stop the charge.", good: false, feedback: "Never share a one-time code. Scammers use it to log into your account." }
          ]
        }
      ]
    }
  ],
  firstSteps: {
    gift_card: [
      "Keep the gift card and the receipt.",
      "Call the company on the back of the card right away and report it as a scam.",
      "Tell a trusted family member. This happens to many people."
    ],
    bank: [
      "Call your bank using the number on the back of your card right now.",
      "Ask them to stop the payment and freeze or replace the card.",
      "Write down the time, amount, and who you spoke with."
    ],
    other: [
      "Stop sending any more money or information.",
      "Change any passwords or PINs you shared.",
      "Call a trusted family member, and report the scam at ReportFraud.ftc.gov."
    ]
  }
};

// Hide card numbers, SSNs, or 4-9 digit codes before displaying/using
function redactSensitive(text) {
  if (!text) return "";
  return String(text)
    .replace(/\b(?:\d[ -]*?){13,16}\b/g, "[NUMBER HIDDEN]")
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, "[SSN HIDDEN]")
    .replace(/\b\d{4,8}\b/g, "[CODE HIDDEN]");
}

window.SiteActions = {
  state: {
    language: "en",
    screen: "home",
    lastResult: null
  },

  get_page_state() {
    return {
      ok: true,
      language: this.state.language,
      screen: this.state.screen,
      lastResult: this.state.lastResult
    };
  },

  check_signs(answers) {
    if (!answers || typeof answers !== "object") {
      return { ok: false, reason: "Answers must be an object." };
    }
    const signs = window.SECOND_EAR_DATA.signs;
    const matched = [];
    let strongCount = 0;
    let weakCount = 0;

    for (const sign of signs) {
      if (answers[sign.id] === "yes") {
        matched.push(sign.label);
        if (sign.strong) strongCount++;
        else weakCount++;
      }
    }

    let level = "none_found";
    let title = "I found none of the signs I check for. That does not mean it is safe.";
    let steps = [
      "If it still feels strange, pause and hang up.",
      "Check with a family member or someone you trust.",
      "Caller ID can be faked, so call back only on a number you already know."
    ];

    if (strongCount >= 1) {
      level = "stop";
      title = "STOP — Strong Scam Signs Found";
      steps = [
        "Hang up now. Do not pay or share any codes.",
        "Do not call back using a number the caller gave you.",
        "Call a trusted family member right away."
      ];
    } else if (weakCount >= 1) {
      level = "careful";
      title = "BE CAREFUL — Some Warning Signs Found";
      steps = [
        "Do not click links or send money yet.",
        "Call back on an official number you already know.",
        "Talk it over with someone you trust first."
      ];
    }

    const result = {
      ok: true,
      level,
      title,
      reasons: matched,
      steps,
      sources: [
        { label: "FTC: Scammers Can Fake Caller ID", url: "https://consumer.ftc.gov/consumer-alerts/2016/05/scammers-can-fake-caller-id-info" },
        { label: "ReportFraud.ftc.gov", url: "https://reportfraud.ftc.gov/" }
      ]
    };
    this.state.lastResult = result;
    return result;
  },

  get_first_steps(paymentType) {
    const map = window.SECOND_EAR_DATA.firstSteps;
    const key = map[paymentType] ? paymentType : "other";
    return { ok: true, paymentType: key, steps: map[key] };
  },

  list_drills() {
    return {
      ok: true,
      drills: window.SECOND_EAR_DATA.drills.map((d) => ({ id: d.id, title: d.title }))
    };
  },

  start_drill(id) {
    const drill = window.SECOND_EAR_DATA.drills.find((d) => d.id === id);
    if (!drill) return { ok: false, reason: "Drill not found." };
    this.state.screen = "practice";
    return { ok: true, drill };
  },

  set_language(langCode) {
    const allowed = ["en", "es", "zh", "tl", "vi", "ur", "ar", "hi"];
    if (!allowed.includes(langCode)) {
      return { ok: false, reason: "Unsupported language." };
    }
    this.state.language = langCode;
    return { ok: true, language: langCode };
  },

  prepare_family_note(summary) {
    const clean = redactSensitive(summary || "I got a suspicious call or message and want to check with you first.");
    const message = `Hi, I am using Second Ear to check a call or message. ${clean} Can we talk when you have a minute?`;
    return { ok: true, message };
  }
};