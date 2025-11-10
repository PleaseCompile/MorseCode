const MORSE_ENTRIES = [
  ["A", ".-"],
  ["B", "-..."],
  ["C", "-.-."],
  ["D", "-.."],
  ["E", "."],
  ["F", "..-."],
  ["G", "--."],
  ["H", "...."],
  ["I", ".."],
  ["J", ".---"],
  ["K", "-.-"],
  ["L", ".-.."],
  ["M", "--"],
  ["N", "-."],
  ["O", "---"],
  ["P", ".--."],
  ["Q", "--.-"],
  ["R", ".-."],
  ["S", "..."],
  ["T", "-"],
  ["U", "..-"],
  ["V", "...-"],
  ["W", ".--"],
  ["X", "-..-"],
  ["Y", "-.--"],
  ["Z", "--.."],
  ["0", "-----"],
  ["1", ".----"],
  ["2", "..---"],
  ["3", "...--"],
  ["4", "....-"],
  ["5", "....."],
  ["6", "-...."],
  ["7", "--..."],
  ["8", "---.."],
  ["9", "----."],
  [".", ".-.-.-"],
  [",", "--..--"],
  ["?", "..--.."],
  ["!", "-.-.--"],
  [":", "---..."],
  [";", "-.-.-."],
  ["'", ".----."],
  ["\"", ".-..-."],
  ["/", "-..-."],
  ["-", "-....-"],
  ["_", "..--.-"],
  ["(", "-.--."],
  [")", "-.--.-"],
  ["&", ".-..."],
  ["@", ".--.-."],
  ["=", "-...-"],
  ["+", ".-.-."],
];

const TEXT_TO_MORSE = Object.fromEntries(MORSE_ENTRIES);
const MORSE_TO_TEXT = MORSE_ENTRIES.reduce((acc, [letter, morse]) => {
  acc[morse] = letter;
  return acc;
}, {});

const textInput = document.getElementById("text-input");
const morseOutput = document.getElementById("morse-output");
const feedbackMessage = document.getElementById("feedback-message");

const toMorseButton = document.getElementById("to-morse");
const toTextButton = document.getElementById("to-text");
const clearTextButton = document.getElementById("clear-text");
const copyMorseButton = document.getElementById("copy-morse");
const playMorseButton = document.getElementById("play-morse");

let audioContext;

function setFeedback(message, isError = false) {
  feedbackMessage.textContent = message;
  feedbackMessage.classList.toggle("feedback--error", isError);
}

function textToMorse(text) {
  const lines = text.toUpperCase().split(/\r?\n/);
  const errors = new Set();

  const morseLines = lines.map((line) => {
    const chars = Array.from(line);
    const buffer = [];
    let previousWasSpace = false;

    chars.forEach((char) => {
      if (char === " ") {
        if (!previousWasSpace && buffer.length) {
          buffer.push("/");
        }
        previousWasSpace = true;
        return;
      }

      previousWasSpace = false;
      const morse = TEXT_TO_MORSE[char];
      if (!morse) {
        if (char.trim()) {
          errors.add(char);
          buffer.push("?");
        }
        return;
      }

      buffer.push(morse);
    });

    return buffer.join(" ");
  });

  return { result: morseLines.join("\n"), errors: Array.from(errors) };
}

function morseToText(morse) {
  const lines = morse.split(/\r?\n/);
  const errors = new Set();

  const textLines = lines.map((line) => {
    const normalized = line.replace(/\//g, " / ");
    const tokens = normalized.trim().split(/\s+/).filter(Boolean);
    const characters = tokens.map((token) => {
      if (token === "/") {
        return " ";
      }

      const letter = MORSE_TO_TEXT[token];
      if (!letter) {
        errors.add(token);
        return "?";
      }

      return letter;
    });

    return characters.join("");
  });

  return { result: textLines.join("\n"), errors: Array.from(errors) };
}

function handleTextToMorse() {
  const text = textInput.value;
  if (!text.trim()) {
    setFeedback("กรุณากรอกข้อความก่อน", true);
    return;
  }

  const { result, errors } = textToMorse(text);
  morseOutput.value = result;

  if (errors.length) {
    setFeedback(`ตัวอักษรบางตัวไม่รองรับ: ${errors.join(", ")}`, true);
    return;
  }

  setFeedback("แปลงข้อความเป็นมอร์สเรียบร้อยแล้ว");
}

function handleMorseToText() {
  const morse = morseOutput.value;
  if (!morse.trim()) {
    setFeedback("กรุณากรอกรหัสมอร์สก่อน", true);
    return;
  }

  const { result, errors } = morseToText(morse);
  textInput.value = result;

  if (errors.length) {
    setFeedback(`รหัสมอร์สบางส่วนไม่ถูกต้อง: ${errors.join(", ")}`, true);
    return;
  }

  setFeedback("แปลงรหัสมอร์สเป็นข้อความเรียบร้อยแล้ว");
}

async function handleCopyMorse() {
  const morse = morseOutput.value;
  if (!morse.trim()) {
    setFeedback("ไม่มีรหัสให้คัดลอก", true);
    return;
  }

  try {
    await navigator.clipboard.writeText(morse);
    setFeedback("คัดลอกรหัสมอร์สแล้ว");
  } catch (error) {
    setFeedback("ไม่สามารถคัดลอกได้ กรุณาคัดลอกเอง", true);
  }
}

function getOrCreateAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioContext;
}

function playTone(symbol, gainNode, startTime, dotDuration) {
  const duration = symbol === "." ? dotDuration : dotDuration * 3;
  const attack = 0.01;
  const release = 0.03;

  gainNode.gain.setValueAtTime(0, startTime);
  gainNode.gain.linearRampToValueAtTime(0.7, startTime + attack);
  gainNode.gain.setValueAtTime(0.7, startTime + duration - release);
  gainNode.gain.linearRampToValueAtTime(0, startTime + duration);

  return startTime + duration + dotDuration;
}

function handlePlayMorse() {
  const morse = morseOutput.value.trim();
  if (!morse) {
    setFeedback("ไม่มีรหัสสำหรับเล่นเสียง", true);
    return;
  }

  const ctx = getOrCreateAudioContext();
  if (ctx.state === "suspended") {
    ctx.resume();
  }
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.type = "sine";
  oscillator.frequency.value = 600;
  gainNode.gain.value = 0;

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  const dot = 0.12;
  const letterGap = dot * 3;
  const wordGap = dot * 7;

  let currentTime = ctx.currentTime + 0.1;

  const lines = morse.split(/\r?\n/);
  lines.forEach((line, lineIndex) => {
    if (!line.trim()) {
      currentTime += wordGap;
      return;
    }

    const words = line.split(/\s*\/\s*/);
    words.forEach((word, wordIndex) => {
      const letters = word.trim().split(/\s+/).filter(Boolean);

      letters.forEach((letter, letterIndex) => {
        for (const symbol of letter) {
          currentTime = playTone(symbol, gainNode, currentTime, dot);
        }
        currentTime -= dot;
        if (letterIndex !== letters.length - 1) {
          currentTime += letterGap;
        }
      });

      if (wordIndex !== words.length - 1) {
        currentTime += wordGap;
      }
    });

    if (lineIndex !== lines.length - 1) {
      currentTime += wordGap;
    }
  });

  oscillator.start();
  oscillator.stop(currentTime + 0.5);
  setFeedback("กำลังเล่นเสียงรหัสมอร์ส");
}

function handleClearText() {
  textInput.value = "";
  setFeedback("ล้างข้อความแล้ว");
}

toMorseButton.addEventListener("click", handleTextToMorse);
toTextButton.addEventListener("click", handleMorseToText);
clearTextButton.addEventListener("click", handleClearText);
copyMorseButton.addEventListener("click", handleCopyMorse);
playMorseButton.addEventListener("click", handlePlayMorse);

textInput.addEventListener("input", () => {
  if (!textInput.value.trim()) {
    feedbackMessage.textContent = "";
    feedbackMessage.classList.remove("feedback--error");
  }
});

morseOutput.addEventListener("input", () => {
  if (!morseOutput.value.trim()) {
    feedbackMessage.textContent = "";
    feedbackMessage.classList.remove("feedback--error");
  }
});
