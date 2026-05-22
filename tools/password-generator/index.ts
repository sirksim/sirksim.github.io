import { words } from "./eff.js";

type GeneratorMode = "password" | "passphrase";
type PassphraseType = "diceware" | "readable" | "sequencer";

type CharacterClass = {
  id: string;
  start: number;
  end: number;
};

type ReadablePassphraseConstructor = {
  new (template?: string, mutator?: string): { toString(): string };
  randomness(multiplier?: number): number;
};

const characterClasses: CharacterClass[] = [
  { id: "uppercase", start: 65, end: 90 },
  { id: "lowercase", start: 97, end: 122 },
  { id: "numbers", start: 48, end: 57 },
  { id: "symbols", start: 33, end: 47 },
];

function getElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element: #${id}`);
  return element as T;
}

const generatedPassword = getElement<HTMLInputElement>("generated-password");
const copyBtn = getElement<HTMLButtonElement>("copyBtn");
const copyTooltip = getElement<HTMLSpanElement>("copyTooltip");
const generateBtn = getElement<HTMLButtonElement>("generateBtn");
const resetBtn = getElement<HTMLButtonElement>("resetBtn");
const passwordLength = getElement<HTMLInputElement>("password-length");
const passwordLengthOutput = getElement<HTMLOutputElement>(
  "password-length-output",
);
const passphraseWordCount = getElement<HTMLInputElement>("word-count");
const wordCountOutput = getElement<HTMLOutputElement>("word-count-output");
const modeTabs = document.querySelectorAll<HTMLButtonElement>(".mode-tab");
const passwordOptions = getElement<HTMLFieldSetElement>("password-options");
const passphraseOptions = getElement<HTMLFieldSetElement>("passphrase-options");
const checkboxes = document.querySelectorAll<HTMLInputElement>(
  "input[type='checkbox']",
);
const passphraseTypes = document.querySelectorAll<HTMLInputElement>(
  "input[name='passphrase-type']",
);
const ReadablePassphrase = (
  globalThis as typeof globalThis & {
    ReadablePassphrase: ReadablePassphraseConstructor;
  }
).ReadablePassphrase;

const saved = localStorage.getItem("password-generator-mode");
let activeMode = isGeneratorMode(saved) ? saved : "passphrase";

configureReadablePassphraseRandomness();
initialize();

function initialize(): void {
  restoreControls();

  updateModeTabs();

  updateRangeOutput(passwordLength, passwordLengthOutput);
  updateRangeOutput(passphraseWordCount, wordCountOutput);
  generateForActiveMode();

  copyBtn.addEventListener("click", copyGeneratedValue);
  generateBtn.addEventListener("click", generateForActiveMode);
  resetBtn.addEventListener("click", resetOptions);

  modeTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const mode = tab.dataset["mode"];
      if (!isGeneratorMode(mode)) return;

      activeMode = mode;
      localStorage.setItem("password-generator-mode", activeMode);
      updateModeTabs();
      generateForActiveMode();
    });
  });

  passwordLength.addEventListener("input", () => {
    updateRangeOutput(passwordLength, passwordLengthOutput);
    localStorage.setItem("password-length", passwordLength.value);
    if (activeMode === "password") generatePassword();
  });

  passphraseWordCount.addEventListener("input", () => {
    updateRangeOutput(passphraseWordCount, wordCountOutput);
    localStorage.setItem("word-count", passphraseWordCount.value);
    if (activeMode === "passphrase") generatePassphrase();
  });

  checkboxes.forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      localStorage.setItem(checkbox.id, String(checkbox.checked));
      if (activeMode === "password") generatePassword();
    });
  });

  passphraseTypes.forEach((radio) => {
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      localStorage.setItem("passphrase-type", radio.value);
      if (activeMode === "passphrase") generatePassphrase();
    });
  });
}

function restoreControls(): void {
  let item = localStorage.getItem(passwordLength.id);
  if (item !== null) passwordLength.value = item;

  item = localStorage.getItem(passphraseWordCount.id);
  if (item !== null) passphraseWordCount.value = item;

  checkboxes.forEach((checkbox) => {
    const saved = localStorage.getItem(checkbox.id);
    if (saved !== null) checkbox.checked = saved === "true";
  });

  const savedPassphraseType = localStorage.getItem("passphrase-type");
  passphraseTypes.forEach((radio) => {
    if (radio.value === savedPassphraseType) radio.checked = true;
  });
}

function resetOptions(): void {
  activeMode = "passphrase";
  passwordLength.value = "24";
  passphraseWordCount.value = "4";

  checkboxes.forEach((checkbox) => {
    checkbox.checked = checkbox.id !== "symbols";
    localStorage.removeItem(checkbox.id);
  });

  passphraseTypes.forEach((radio) => {
    radio.checked = radio.value === "diceware";
  });

  localStorage.removeItem("password-generator-mode");
  localStorage.removeItem("password-length");
  localStorage.removeItem("word-count");
  localStorage.removeItem("passphrase-type");

  updateModeTabs();
  updateRangeOutput(passwordLength, passwordLengthOutput);
  updateRangeOutput(passphraseWordCount, wordCountOutput);
  generateForActiveMode();
}

function generateForActiveMode(): void {
  if (activeMode === "password") {
    generatePassword();
    return;
  }
  generatePassphrase();
}

function generatePassword(): void {
  const selectedClasses = characterClasses.filter((charClass) => {
    const checkbox = document.getElementById(charClass.id) as HTMLInputElement;
    return checkbox.checked;
  });

  if (selectedClasses.length === 0) {
    generatedPassword.value = "Select at least one character type";
    return;
  }

  const randomValues = new Uint8Array(Number(passwordLength.value));
  crypto.getRandomValues(randomValues);

  generatedPassword.value = Array.from(randomValues, (value) => {
    const charClass = selectedClasses[value % selectedClasses.length];
    if (!charClass) return "";
    return String.fromCharCode(wrap(value, charClass.start, charClass.end));
  }).join("");
}

function generatePassphrase(): void {
  const type = getPassphraseType();

  if (type === "readable") {
    generatedPassword.value = new ReadablePassphrase("randomLong").toString();
    return;
  }

  const count = Number(passphraseWordCount.value);
  const randomValues = new Uint32Array(count);
  crypto.getRandomValues(randomValues);

  const selectedWords = Array.from(
    randomValues,
    (value) => words[value % words.length] ?? "word",
  );

  if (type === "sequencer") {
    generatedPassword.value = selectedWords
      .map((word, index) => `${index + 1}-${word}`)
      .join("-");
    return;
  }

  generatedPassword.value = selectedWords.join("-");
}

async function copyGeneratedValue(): Promise<void> {
  const value = generatedPassword.value.trim();
  if (value.length === 0) return;

  await navigator.clipboard.writeText(value);
  copyTooltip.classList.add("show");

  window.setTimeout(() => {
    copyTooltip.classList.remove("show");
  }, 1200);
}

function updateModeTabs(): void {
  modeTabs.forEach((tab) => {
    const isActive = tab.dataset["mode"] === activeMode;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });

  passwordOptions.hidden = activeMode !== "password";
  passphraseOptions.hidden = activeMode !== "passphrase";
}

function updateRangeOutput(
  input: HTMLInputElement,
  output: HTMLOutputElement,
): void {
  output.value = input.value;
  output.textContent = input.value.padStart(2, "0");
}

function getPassphraseType(): PassphraseType {
  const checked = document.querySelector<HTMLInputElement>(
    "input[name='passphrase-type']:checked",
  )!;

  const value = checked.value;
  if (value === "diceware" || value === "readable" || value === "sequencer") {
    return value;
  }
  return "diceware";
}

function isGeneratorMode(
  value: string | undefined | null,
): value is GeneratorMode {
  return value === "password" || value === "passphrase";
}

function configureReadablePassphraseRandomness(): void {
  ReadablePassphrase.randomness = (multiplier = 1) => {
    const randomValue = new Uint32Array(1);
    crypto.getRandomValues(randomValue);
    return (randomValue[0]! / 2 ** 32) * multiplier;
  };
}

function wrap(value: number, min: number, max: number): number {
  const range = max - min + 1;
  return min + (value % range);
}
