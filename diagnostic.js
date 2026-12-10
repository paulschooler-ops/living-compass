// Compass Check Diagnostic.
// The 25 approved questions and the short interest survey live at the top of this file.
// The page itself is index.html. The save function is netlify/functions/diagnostic.mjs.
const sections = [
  { name: "Mindset", questions: [
    { prompt: "When something in your life isn't working, what do you usually do?", options: ["Stick with it. Change feels risky.", "Think about changing, but wait a long time.", "Change it and adjust as I go."] },
    { prompt: "A new way of doing your work shows up. How do you feel?", options: ["Wary. I'll wait and see.", "Curious. I'll give it a try.", "Excited. I want to be first."] },
    { prompt: "If you tried something new and it didn't work the first time, what would you do?", options: ["Stop. That was my sign.", "Feel bad and maybe try again later.", "Figure out what went wrong and try again."] },
    { prompt: "When you see a problem, what do you tend to think?", options: ["\"Someone should fix that.\"", "\"I could probably fix that.\"", "\"There's a business in fixing that.\""] },
    { prompt: "What's one belief about yourself that has held you back?", options: ["\"I'm too old or too late for this.\"", "\"I'm not a tech person.\"", "\"I never finish what I start.\""] },
  ] },
  { name: "AI and tech comfort", questions: [
    { prompt: "When you hear \"AI,\" what's your first feeling?", options: ["Worried or unsure.", "Interested. I see some uses.", "Excited. I think it changes everything."] },
    { prompt: "How often do you use AI tools like ChatGPT or Grok?", options: ["Never, or once or twice.", "A few times a week.", "Every day."] },
    { prompt: "How comfortable are you with computers and phones?", options: ["I can do email and simple things.", "I'm comfortable and learn new apps fine.", "I'm the one people call for help."] },
    { prompt: "When a new app or website confuses you, what do you do?", options: ["Ask someone to show me or do it for me.", "Click around until I figure it out.", "Look it up, watch a video, and get it done."] },
    { prompt: "If AI could take one repeatable task off your plate, what would it be?", options: ["Email, messages, and follow-up.", "Scheduling, paperwork, and admin.", "Marketing and content."] },
  ] },
  { name: "Capacity", questions: [
    { prompt: "How many hours a week could you really give to building something new?", options: ["Less than 3.", "3 to 10.", "More than 10."] },
    { prompt: "How steady is that time?", options: ["It changes all the time.", "Some weeks yes, some weeks no.", "I can block it out and protect it."] },
    { prompt: "Of the last few things you started, how many did you finish?", options: ["Hardly any.", "Some.", "Most or nearly all."] },
    { prompt: "When the excitement wears off and it gets hard, what do you do?", options: ["I usually drift away.", "I slow down a lot.", "I keep going. That's where it counts."] },
    { prompt: "What would you have to stop or say no to in order to make room for this?", options: ["Screen time or TV.", "Some work or side commitments.", "Nothing. I already have the room."] },
  ] },
  { name: "Support", questions: [
    { prompt: "How do the people closest to you feel about you trying something new?", options: ["They'd push back.", "They'd worry but go along.", "They'd cheer me on and help."] },
    { prompt: "Who do you have to turn to when you get stuck?", options: ["No one, really.", "One or two people, sometimes.", "A strong circle or community."] },
    { prompt: "How do you feel about being guided step by step?", options: ["I'd rather figure it out alone.", "Okay, if I can skip the parts I don't like.", "Glad to, if the guide knows the way."] },
    { prompt: "Someone you trust gives you honest feedback you don't like. What do you do?", options: ["Get defensive.", "Feel hurt but think about it later.", "Listen and act on what's useful."] },
    { prompt: "What do you need from a coach to keep going when it gets hard?", options: ["Clear steps so I know what's next.", "Someone to check in and hold me accountable.", "Encouragement and belief in me."] },
  ] },
  { name: "Direction", questions: [
    { prompt: "What's pushing you to make a change right now?", options: ["Just curious.", "I'm unhappy with how things are.", "Something has to change, and it's now."] },
    { prompt: "What matters most to you about making this change?", options: ["More money.", "More freedom and time.", "A life and work that's truly mine."] },
    { prompt: "How clear are you on who you are and what you're good at?", options: ["Not clear yet.", "Somewhat clear.", "Very clear."] },
    { prompt: "If things went really well over the next year, what would your life look like?", options: ["I honestly don't know yet.", "I have a fuzzy picture.", "I can see it clearly."] },
    { prompt: "What would you do with more freedom in your time and work?", options: ["Spend more time with family and the people I love.", "Build something of my own.", "Give back, serve, or help others."] },
  ] },
];

const LETTERS = ["A", "B", "C"];
const OTHER_LABEL = "Other: tell me in your own words.";

const startingPrompt = "Where are you starting from?";
const startingOptions = [
  "I have a business I want to use this for",
  "I'm starting fresh and figuring out who I am and what I want",
  "Somewhere in between",
];
const interestPrompt = "How interested are you in each of these?";
const interestItems = [
  "Living Compass coaching",
  "Done With You setup for my business",
  "A scholarship for personal coaching clients",
  "Change management consulting for my company",
];
const interestScale = ["Not interested", "Curious", "Very interested"];

const root = document.getElementById("diagnostic");
if (root) {
  // Flat list of the 25 questions, in the approved order.
  const questions = [];
  sections.forEach((section) => section.questions.forEach((q) => questions.push({ ...q, section: section.name })));
  const QN = questions.length; // 25
  const STEP_START = QN; // survey 1
  const STEP_INTEREST = QN + 1; // survey 2
  const STEP_CONTACT = QN + 2; // contact
  const total = QN + 3;

  // answers[i] = { letter: "A" | "B" | "C" | "D", other: "text when D" }
  const answers = questions.map(() => ({ letter: "", other: "" }));
  let starting = -1; // index into startingOptions
  const interest = interestItems.map(() => ""); // one of interestScale per item
  const contact = { first: "", last: "", email: "", phone: "", consent: false };
  let step = 0;
  let doneFirst = "";

  const pill = "min-h-12 rounded-2xl border px-4 text-left text-base ";
  const pillOn = "border-sun bg-sun text-pine";
  const pillOff = "border-line bg-paper text-ink";

  const button = (label, className, onClick, disabled) => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = className;
    el.textContent = label;
    el.disabled = !!disabled;
    el.addEventListener("click", onClick);
    return el;
  };

  const structured = () => ({
    firstName: contact.first.trim(),
    lastName: contact.last.trim(),
    email: contact.email.trim(),
    phone: contact.phone.trim(),
    consent: contact.consent === true,
    answers: questions.map((q, i) => {
      const a = answers[i];
      const isOther = a.letter === "D";
      return {
        number: i + 1,
        section: q.section,
        prompt: q.prompt,
        letter: a.letter,
        answer: isOther ? a.other.trim() : q.options[LETTERS.indexOf(a.letter)],
        other: isOther,
      };
    }),
    survey: {
      startingPoint: { prompt: startingPrompt, answer: starting >= 0 ? startingOptions[starting] : "" },
      interest: interestItems.map((item, i) => ({ prompt: interestPrompt, item, answer: interest[i] })),
    },
  });

  const questionReady = (i) => {
    const a = answers[i];
    if (!a.letter) return false;
    if (a.letter === "D") return a.other.trim().length > 0;
    return true;
  };

  // Phone is required: same rule the save function uses (at least 7 digits).
  const phoneReady = () => contact.phone.replace(/\D/g, "").length >= 7;

  const contactReady = () =>
    contact.first.trim() && contact.last.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim()) && phoneReady() && contact.consent;

  const canContinue = () => {
    if (step < QN) return questionReady(step);
    if (step === STEP_START) return starting >= 0;
    if (step === STEP_INTEREST) return interest.every(Boolean);
    return !!contactReady();
  };

  const render = () => {
    root.innerHTML = "";
    const card = document.createElement("div");
    card.className = "rounded-3xl border border-line bg-cream p-6 shadow-lift sm:p-8";

    if (step >= total) {
      const first = doneFirst || "there";
      const heading = document.createElement("p");
      heading.className = "font-display text-2xl leading-snug text-ink";
      heading.textContent = "Thank you, " + first + ". Your answers are in.";
      const body = document.createElement("p");
      body.className = "mt-4 text-lg text-muted";
      body.textContent = "You'll get an email with your summary and your own brain, built from your answers.";
      const confirmNote = document.createElement("p");
      confirmNote.className = "mt-4 text-lg font-medium text-ink";
      confirmNote.textContent = "Check your inbox and confirm your email address so we can send you your brain.";
      card.append(heading, body, confirmNote);
      root.append(card);
      return;
    }

    const head = document.createElement("div");
    head.className = "flex items-center justify-between gap-4 text-sm text-muted";
    const title = document.createElement("span");
    title.textContent = "Compass Check Diagnostic";
    const count = document.createElement("span");
    count.textContent = step + 1 + " / " + total;
    head.append(title, count);
    const bar = document.createElement("div");
    bar.className = "mt-3 h-1 overflow-hidden rounded-full bg-line";
    const fill = document.createElement("div");
    fill.className = "h-full bg-sun";
    fill.style.width = ((step + 1) / total) * 100 + "%";
    bar.append(fill);
    card.append(head, bar);

    const body = document.createElement("div");
    body.className = "mt-6";

    const label = (text) => {
      const p = document.createElement("p");
      p.className = "text-sm font-medium tracking-wide text-sun-deep uppercase";
      p.textContent = text;
      return p;
    };
    const heading = (text) => {
      const h = document.createElement("h3");
      h.className = "mt-2 text-3xl leading-tight";
      h.textContent = text;
      return h;
    };
    const hint = (text) => {
      const p = document.createElement("p");
      p.className = "mt-2 text-muted";
      p.textContent = text;
      return p;
    };

    if (step < QN) {
      const q = questions[step];
      const a = answers[step];
      const list = document.createElement("div");
      list.className = "mt-5 grid gap-2";
      q.options.forEach((option, k) => {
        list.append(
          button(LETTERS[k] + ") " + option, pill + (a.letter === LETTERS[k] ? pillOn : pillOff), () => {
            a.letter = LETTERS[k];
            render();
          }),
        );
      });
      list.append(
        button("D) " + OTHER_LABEL, pill + (a.letter === "D" ? pillOn : pillOff), () => {
          a.letter = "D";
          render();
        }),
      );
      body.append(label(q.section + " · Question " + (step + 1) + " of " + QN), heading(q.prompt), hint("Pick one."), list);
      if (a.letter === "D") {
        const area = document.createElement("textarea");
        area.className = "mt-4 w-full resize-y rounded-2xl border border-line bg-paper px-4 py-3 text-base text-ink";
        area.rows = 3;
        area.required = true;
        area.setAttribute("aria-label", "Your own words (required)");
        area.placeholder = "In your own words (required)";
        area.value = a.other;
        area.addEventListener("input", () => {
          a.other = area.value;
          const next = root.querySelector("[data-next]");
          if (next) next.disabled = !canContinue();
        });
        body.append(area);
      }
    } else if (step === STEP_START) {
      const list = document.createElement("div");
      list.className = "mt-5 grid gap-2";
      startingOptions.forEach((option, k) => {
        list.append(
          button(option, pill + (starting === k ? pillOn : pillOff), () => {
            starting = k;
            render();
          }),
        );
      });
      body.append(label("A short survey · 1 of 2"), heading(startingPrompt), hint("Pick one."), list);
    } else if (step === STEP_INTEREST) {
      body.append(label("A short survey · 2 of 2"), heading(interestPrompt), hint("Choose one for each."));
      interestItems.forEach((item, i) => {
        const row = document.createElement("div");
        row.className = "mt-5";
        const name = document.createElement("p");
        name.className = "font-medium";
        name.textContent = item;
        const opts = document.createElement("div");
        opts.className = "mt-2";
        opts.style.display = "flex";
        opts.style.flexWrap = "wrap";
        opts.style.gap = "0.5rem";
        interestScale.forEach((choice) => {
          opts.append(
            button(choice, "min-h-12 rounded-2xl border px-4 text-base " + (interest[i] === choice ? pillOn : pillOff), () => {
              interest[i] = choice;
              render();
            }),
          );
        });
        row.append(name, opts);
        body.append(row);
      });
    } else {
      body.append(label("Last step"), heading("Where should your summary go?"), hint("Your first name, last name, email, and phone are needed."));
      const fields = [
        ["First name", "text", "first", "given-name", true],
        ["Last name", "text", "last", "family-name", true],
        ["Email", "email", "email", "email", true],
        ["Phone", "tel", "phone", "tel", true],
      ];
      fields.forEach(([text, type, key, auto, required]) => {
        const wrap = document.createElement("label");
        wrap.className = "mt-5 block";
        const span = document.createElement("span");
        span.className = "text-sm font-medium";
        span.textContent = text;
        const input = document.createElement("input");
        input.className = "mt-2 w-full min-h-12 rounded-2xl border border-line bg-paper px-4 text-base";
        input.type = type;
        input.name = key;
        input.autocomplete = auto;
        input.required = required;
        input.value = contact[key];
        input.addEventListener("input", () => {
          contact[key] = input.value;
          const next = root.querySelector("[data-next]");
          if (next) next.disabled = !canContinue();
        });
        wrap.append(span, input);
        body.append(wrap);
      });
      const consentWrap = document.createElement("label");
      consentWrap.className = "mt-6 flex items-start gap-3";
      const box = document.createElement("input");
      box.type = "checkbox";
      box.name = "consent";
      box.required = true;
      box.checked = contact.consent;
      box.style.width = "1.5rem";
      box.style.height = "1.5rem";
      box.style.flexShrink = "0";
      box.style.marginTop = "0.15rem";
      box.addEventListener("change", () => {
        contact.consent = box.checked;
        const next = root.querySelector("[data-next]");
        if (next) next.disabled = !canContinue();
      });
      const consentText = document.createElement("span");
      consentText.className = "text-base";
      consentText.textContent = "I agree that my answers can be used to build my own brain, and that you can email me my summary and next steps.";
      consentWrap.append(box, consentText);
      body.append(consentWrap);
      const emailNote = document.createElement("p");
      emailNote.className = "mt-6 text-base text-muted";
      emailNote.textContent = "After you submit, we'll email you to confirm your address. Please confirm it so we can send you your brain.";
      body.append(emailNote);
    }
    card.append(body);

    const error = document.createElement("p");
    error.className = "mt-4 hidden text-base";
    error.style.color = "#b3261e";
    error.setAttribute("role", "alert");
    card.append(error);

    const row = document.createElement("div");
    row.className = "mt-6 flex items-center justify-between gap-3";
    row.append(
      button("Back", "inline-flex min-h-12 items-center rounded-full px-3 text-ink", () => {
        step = Math.max(0, step - 1);
        render();
      }, step === 0),
    );
    const last = step === total - 1;
    const next = button(
      last ? "Submit my Compass Check Diagnostic" : "Continue",
      "inline-flex min-h-12 items-center rounded-full bg-sun px-5 font-medium text-pine disabled:opacity-40",
      async (event) => {
        if (!last) {
          step += 1;
          render();
          window.scrollTo({ top: root.getBoundingClientRect().top + window.scrollY - 16 });
          return;
        }
        if (!contactReady()) {
          error.textContent = "Please add your first name, last name, a real email, a phone number, and tick the box to agree.";
          error.classList.remove("hidden");
          return;
        }
        const submitButton = event.currentTarget;
        submitButton.disabled = true;
        submitButton.textContent = "Sending…";
        error.classList.add("hidden");
        try {
          const response = await fetch("/.netlify/functions/diagnostic", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(structured()),
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok || !result.ok) throw new Error(result.error || "send failed");
        } catch {
          submitButton.disabled = false;
          submitButton.textContent = "Submit my Compass Check Diagnostic";
          error.textContent = "I couldn't save that just now — check your connection and try again. Your answers are still here.";
          error.classList.remove("hidden");
          return;
        }
        doneFirst = contact.first.trim();
        step += 1;
        render();
      },
      !canContinue(),
    );
    next.setAttribute("data-next", "1");
    row.append(next);
    card.append(row);
    root.append(card);
  };

  render();
}
