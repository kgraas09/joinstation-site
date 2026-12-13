import { COLORS, HEAT, liveCrowd } from "./crowd.js";
import { hasLink, isContact } from "./links.js";
import { makePicture } from "./picture.js";
import { typeFor } from "./types.js";

// The Google Apps Script address that saves answers to the Sheet. Blank means preview: nothing is sent.
const ENDPOINT = "https://script.google.com/macros/s/AKfycbxyyYju9RwHESVTEHHoi0LjTKeZHn6cKybLI_9aDMnnk0cbNqXcBqF8O1MobOcB3H9s/exec";

const QUESTIONS = [
  { id: "interest", ask: "On a scale of 1 to 10, how much does live music interest you?", scale: ["Not much", "I live for it"], two: true, answers: HEAT.map((_, i) => [String(i + 1), String(i + 1)]) },
  { id: "city", ask: "Where do you see most of your shows?", answers: [["denver", "Denver"], ["kc", "Kansas City"], ["other", "Somewhere else"]], typed: { when: "other", label: "Which city?", max: 60 } },
  { id: "shows", ask: "How many music events have you been to in the last 12 months?", two: true, answers: [["0", "None"], ["1-3", "1 to 3"], ["4-10", "4 to 10"], ["11+", "11 or more"]] },
  { id: "with", ask: "Who's usually with you?", two: true, answers: [["crew", "Same crew"], ["varies", "It depends on who's playing"], ["partner", "My partner"], ["solo", "Just me"]] },
  { id: "heard", ask: "How'd you hear about the last one?", two: true, tall: true, answers: [["friend", "A friend"], ["instagram", "Instagram"], ["streaming", "Spotify or Apple Music"], ["venue", "The venue"], ["email", "An email"], ["app", "A concert or ticket app"], ["other", "Some other way"]] },
  { id: "missed", ask: "Ever find out about a show after it happened? Who was it?", marquee: true, tall: true },
  { id: "music", ask: "What platform do you listen to music on?", two: true, answers: [["spotify", "Spotify"], ["apple", "Apple Music"], ["soundcloud", "SoundCloud"], ["other", "Something else"]] },
  { id: "stats", ask: "How often do you check your listening stats, like Spotify Wrapped?", tall: true, answers: [["always", "If I could, I'd check all the time"], ["wrapped", "When Wrapped comes out"], ["rarely", "I hardly even think about it"], ["never", "I truly do not care about listening stats"]] },
  { id: "pain", ask: "What's the worst part of getting to a show?", most: 2, alone: "none", tall: true, answers: [["late", "Finding out too late"], ["price", "What tickets cost"], ["company", "Getting people to commit"], ["scattered", "Checking ten different places for information"], ["none", "Nothing, I love it all"]] },
];

// What the Sheet gets when there's no artist to name. Neither one goes on the sign or the picture.
const NO_NAME = { forgot: "(yes, can't remember)", no: "(not that I know of)" };
const missedArtist = () => (Object.values(NO_NAME).includes(answers.missed) ? "" : answers.missed || "");

const screen = document.getElementById("screen");
const crowd = liveCrowd(document.getElementById("crowd"));
const answers = {};
const id = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
const started = Date.now();
let step = 0; // 0 is the opening, then the questions, then the result
let busy = 0;
let sent = null;

document.getElementById("preview").hidden = Boolean(ENDPOINT);

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

function show(...nodes) {
  screen.classList.remove("in");
  screen.replaceChildren(...nodes);
  void screen.offsetWidth;
  screen.classList.add("in");
}

function go(to, { push = true } = {}) {
  clearTimeout(busy);
  busy = 0;
  step = to;
  if (push) history.pushState({ step }, "");
  document.body.className = step === 0 ? "opening" : step <= QUESTIONS.length && QUESTIONS[step - 1].tall ? "tall" : "";
  crowd.finish(step > QUESTIONS.length);
  if (step === 0) opening();
  else if (step <= QUESTIONS.length) question(QUESTIONS[step - 1], step - 1);
  else result();
  scrollTo(0, 0);
  // Screen readers hear the new question, and Tab starts from it.
  if (push || step) screen.querySelector("h1").focus({ preventScroll: true });
}

// Each question starts at a different color, so nobody ends up with a one-color room.
const colorOf = (index, i) => QUESTIONS[index].scale ? HEAT[i] : COLORS[(i + index) % COLORS.length];

function heading(text) {
  return el("h1", { textContent: text, tabIndex: -1, className: text.length > 45 ? "long" : "" });
}

function opening() {
  const start = el("button", { type: "button", className: "main", textContent: "Let's begin" });
  start.onclick = () => go(1);
  show(
    heading("Help me fill in the crowd"),
    el("p", { className: "lede", textContent: "Hi, I'm Kyle. I'm building a music experience platform. A few questions could really help me point this thing in the right direction." }),
    el("p", { className: "lede", textContent: "Please only fill this out if you enjoy music and going to concerts." }),
    start,
    el("p", { className: "small", textContent: "I promise this won't take too much time!" }),
    el("p", { className: "small", textContent: "This survey is anonymous unless you tell me who you are at the end. This will only be used to plan my work." })
  );
}

function answer(q, index, value, color) {
  answers[q.id] = value;
  crowd.light(index, color);
  screen.classList.add("lit");
  clearTimeout(busy);
  busy = setTimeout(() => {
    screen.classList.remove("lit");
    go(index + 2);
  }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 250 : 950);
}

function question(q, index) {
  screen.classList.remove("lit");
  const back = el("button", { type: "button", className: "text", textContent: "Back" });
  back.onclick = () => history.back();
  const bar = el("div", { className: "bar" }, back, el("span", { textContent: `${index + 1} of ${QUESTIONS.length}` }));
  if (q.marquee) return show(bar, heading(q.ask), marquee(q, index));
  if (q.most) return show(bar, heading(q.ask), ...several(q, index));

  const list = el("div", { className: `answers${q.scale ? " scale" : q.two ? " two" : ""}`, role: "group", ariaLabel: q.ask });
  q.answers.forEach(([value, label], i) => {
    const color = colorOf(index, i);
    const button = el("button", { type: "button", className: "answer" }, el("i"), el("span", { textContent: label }));
    button.style.setProperty("--c", color);
    const picked = q.typed && value === q.typed.when ? answers[q.id]?.startsWith("other") : answers[q.id] === value;
    button.ariaPressed = String(Boolean(picked));
    button.classList.toggle("on", Boolean(picked));
    button.onclick = () => {
      if (screen.classList.contains("lit")) return;
      for (const b of list.children) { b.classList.toggle("on", b === button); b.ariaPressed = String(b === button); }
      if (q.typed && value === q.typed.when) return typed(q, index, color, list);
      answer(q, index, value, color);
    };
    list.append(button);
  });
  show(bar, heading(q.ask), list, ...(q.scale ? [el("div", { className: "ends" }, ...q.scale.map((t) => el("span", { textContent: t })))] : []));
}

/** Pick up to `most` answers, then Next. The `alone` answer can't go with another one. */
function several(q, index) {
  const picked = new Set(answers[q.id]?.split(", "));
  const next = el("button", { type: "button", className: "main", textContent: "Next", style: "margin-top:18px" });
  const list = el("div", { className: "answers", role: "group", ariaLabel: `${q.ask} Pick up to ${q.most}.` });
  const buttons = q.answers.map(([value, label], i) => {
    const button = el("button", { type: "button", className: "answer" }, el("i"), el("span", { textContent: label }));
    button.style.setProperty("--c", colorOf(index, i));
    button.onclick = () => {
      if (screen.classList.contains("lit")) return;
      if (!picked.delete(value)) {
        if (value === q.alone) picked.clear();
        else picked.delete(q.alone);
        picked.add(value);
      }
      draw();
    };
    return button;
  });
  const draw = () => {
    q.answers.forEach(([value], i) => {
      const on = picked.has(value);
      buttons[i].classList.toggle("on", on);
      buttons[i].ariaPressed = String(on);
      buttons[i].disabled = !on && value !== q.alone && picked.size >= q.most;
    });
    next.disabled = !picked.size;
  };
  next.onclick = () => {
    if (screen.classList.contains("lit")) return;
    const chosen = q.answers.map(([value]) => value).filter((value) => picked.has(value));
    answer(q, index, chosen.join(", "), colorOf(index, q.answers.findIndex(([value]) => value === chosen[0])));
  };
  list.append(...buttons);
  draw();
  return [el("p", { className: "hint", textContent: `Pick up to ${q.most}` }), list, next];
}

/** Shows a problem under a text box and puts the cursor back in it. */
function complain(form, input, text) {
  form.querySelector(".error")?.remove();
  form.append(el("p", { className: "error", role: "alert", textContent: text }));
  input.focus();
}

function typed(q, index, color, list) {
  if (screen.querySelector("form")) return screen.querySelector("input").focus();
  const input = el("input", { type: "text", id: "typed", maxLength: q.typed.max, autocomplete: "off", value: (answers[q.id] || "").replace(/^other:? ?/, "") });
  const next = el("button", { type: "submit", className: "main", textContent: "Next", style: "margin-top:12px" });
  const form = el("form", {}, el("label", { className: "field", htmlFor: "typed", textContent: q.typed.label }), input, next);
  form.onsubmit = (e) => {
    e.preventDefault();
    const city = input.value.trim();
    if (hasLink(city)) return complain(form, input, "No links, please. Just the city.");
    if (!screen.classList.contains("lit")) answer(q, index, city ? `other: ${city}` : "other", color);
  };
  list.after(form);
  input.focus();
}

function marquee(q, index) {
  const input = el("textarea", { rows: 1, maxLength: 60, placeholder: "Artist", ariaLabel: "Artist you missed", autocomplete: "off", spellcheck: false, enterKeyHint: "done", value: missedArtist() });
  const next = el("button", { type: "submit", className: "main", textContent: "Next" });
  const without = [["Yes, but I can't remember who", NO_NAME.forgot], ["Not that I know of", NO_NAME.no]].map(([label, value]) => {
    const button = el("button", { type: "button", className: "text", textContent: label });
    button.onclick = () => { if (!screen.classList.contains("lit")) answer(q, index, value, COLORS[1]); };
    return button;
  });
  const big = matchMedia("(min-width: 720px)").matches ? 38 : 30;
  // Letters shrink until the name fits the board in three lines, with no word cut in two.
  const fit = () => {
    const pen = document.createElement("canvas").getContext("2d");
    const words = (input.value || "Artist").toUpperCase().split(/\s+/);
    let size = big;
    for (; size > 15; size--) {
      pen.font = `800 ${size}px Unbounded`;
      if (Math.max(...words.map((w) => pen.measureText(w).width)) > input.clientWidth - 4) continue;
      input.style.fontSize = `${size}px`;
      input.style.height = "0";
      if (input.scrollHeight <= 110) break;
    }
    input.style.fontSize = `${size}px`;
    input.style.height = "0";
    input.style.height = `${input.scrollHeight}px`;
    next.disabled = !input.value.trim();
  };
  const form = el("form", {}, el("div", { className: "marquee" }, el("div", { className: "board" }, input)), el("div", { className: "row" }, next, ...without));
  input.oninput = () => { input.value = input.value.replace(/\n/g, ""); fit(); };
  input.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); form.requestSubmit(next.disabled ? undefined : next); } };
  input.onfocus = () => { if (matchMedia("(pointer: coarse)").matches) document.body.classList.add("typing"); };
  input.onblur = () => setTimeout(() => document.body.classList.remove("typing"), 150);
  form.onsubmit = (e) => {
    e.preventDefault();
    const name = input.value.trim().replace(/\s+/g, " ");
    if (!name || screen.classList.contains("lit")) return;
    if (hasLink(name)) return complain(form, input, "No links, please. Just the artist's name.");
    input.blur();
    answer(q, index, name, COLORS[2]);
  };
  document.fonts.load("800 30px Unbounded").then(fit);
  requestAnimationFrame(fit);
  return form;
}

async function post(extra) {
  if (!ENDPOINT) return console.info("Preview, not sent:", { id, ...answers, ...extra });
  // text/plain keeps this a simple request, which Apps Script can answer.
  const reply = await fetch(ENDPOINT, { method: "POST", keepalive: true, body: JSON.stringify({ id, seconds: Math.round((Date.now() - started) / 1000), ...answers, ...extra }) });
  if (!reply.ok || !(await reply.json()).ok) throw new Error("not saved");
}

function result() {
  const type = typeFor(answers);
  // Sent once per set of answers, so going back and changing one sends it again under the same id.
  const set = JSON.stringify(answers);
  if (sent !== set) {
    sent = set;
    post({ type: type.name }).catch(() => { if (sent === set) sent = null; });
  }
  const save = el("button", { type: "button", className: "quiet", textContent: touch() ? "Share my type" : "Save my type" });
  // Drawn ahead, because a phone only opens its share menu right after a tap.
  const picture = makePicture(type, missedArtist(), crowd.lit);
  picture.catch(() => {});
  save.onclick = () => savePicture(type, save, picture);
  show(
    heading(type.name),
    el("p", { className: "lede", textContent: type.line }),
    save,
    contact(type)
  );
}

function contact(type) {
  const how = el("input", { type: "text", id: "contact", maxLength: 120, autocomplete: "email", autocapitalize: "none", spellcheck: false, placeholder: "you@email.com or @you" });
  const chat = el("input", { type: "checkbox" });
  const trap = el("input", { type: "text", tabIndex: -1, autocomplete: "off" });
  const trapBox = el("div", { className: "trap" }, trap);
  trapBox.setAttribute("aria-hidden", "true");
  const send = el("button", { type: "submit", className: "main", textContent: "Send" });
  const error = el("p", { className: "error", role: "alert", hidden: true });
  const form = el("form", { className: "contact", noValidate: true },
    el("h2", { textContent: "Interested in the early beta?" }),
    el("p", { textContent: "I'll reach out when we're ready to launch. You'll be the first through the door." }),
    el("label", { className: "field", htmlFor: "contact", textContent: "Email or Instagram" }), how,
    el("label", { className: "check" }, chat, "I'd love to chat about your idea"), trapBox, send, error);
  const fail = (text) => { error.textContent = text; error.hidden = false; };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const value = how.value.trim();
    error.hidden = true;
    if (!isContact(value)) {
      how.focus();
      return fail("Enter an email or an Instagram name.");
    }
    send.disabled = true;
    send.textContent = "Sending";
    try {
      await post({ type: type.name, contact: value, chat: chat.checked, website: trap.value });
      const thanks = el("h2", { textContent: ENDPOINT ? "Got it. Talk soon!!" : "That would have sent. (Preview)", tabIndex: -1 });
      form.replaceChildren(thanks);
      thanks.focus();
    } catch {
      send.disabled = false;
      send.textContent = "Send";
      fail("That didn't send. Try again.");
    }
  };
  return form;
}

const touch = () => matchMedia("(pointer: coarse)").matches;

async function savePicture(type, button, picture) {
  button.disabled = true;
  try {
    const blob = await picture;
    const file = new File([blob], "my-crowd.png", { type: "image/png" });
    // The picture alone: adding text or a link makes some apps drop out of the menu.
    if (touch() && navigator.canShare?.({ files: [file] })) {
      try { return await navigator.share({ files: [file] }); }
      catch (e) { if (e.name === "AbortError") return; }
    }
    const url = URL.createObjectURL(blob);
    if (!touch()) {
      el("a", { href: url, download: "my-crowd.png" }).click();
      return setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
    // Instagram's own browser can't share or download, but press and hold works on a picture
    // with a data address.
    const reader = new FileReader();
    reader.onload = () => {
      const img = document.getElementById("picture-img");
      img.src = reader.result;
      img.alt = `${type.name}. ${type.line}`;
      document.getElementById("picture").showModal();
    };
    reader.readAsDataURL(blob);
    URL.revokeObjectURL(url);
  } finally {
    button.disabled = false;
  }
}
const copy = document.getElementById("picture-link");
copy.hidden = !navigator.clipboard;
copy.onclick = async () => {
  try { await navigator.clipboard.writeText("https://joinstation.app/survey"); copy.textContent = "Copied"; }
  catch { copy.textContent = "Couldn't copy"; }
  setTimeout(() => { copy.textContent = "Copy link"; }, 2000);
};
document.getElementById("picture-close").onclick = () => document.getElementById("picture").close();

addEventListener("popstate", (e) => go(e.state?.step ?? 0, { push: false }));
history.replaceState({ step: 0 }, "");
go(0, { push: false });
