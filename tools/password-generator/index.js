import { words } from "./eff.js";
const characterClasses = [
    { id: "uppercase", start: 65, end: 90 },
    { id: "lowercase", start: 97, end: 122 },
    { id: "numbers", start: 48, end: 57 },
    { id: "symbols", start: 33, end: 47 },
];
function getElement(id) {
    const element = document.getElementById(id);
    if (!element)
        throw new Error(`Missing element: #${id}`);
    return element;
}
const generatedPassword = getElement("generated-password");
const copyBtn = getElement("copyBtn");
const generateBtn = getElement("generateBtn");
const resetBtn = getElement("resetBtn");
const passwordLength = getElement("password-length");
const passwordLengthOutput = getElement("password-length-output");
const passphraseWordCount = getElement("word-count");
const wordCountOutput = getElement("word-count-output");
const modeTabs = document.querySelectorAll(".mode-tab");
const passwordOptions = getElement("password-options");
const passphraseOptions = getElement("passphrase-options");
const checkboxes = document.querySelectorAll("input[type='checkbox']");
const passphraseTypes = document.querySelectorAll("input[name='passphrase-type']");
const saved = localStorage.getItem("password-generator-mode");
let activeMode = isGeneratorMode(saved) ? saved : "passphrase";
initialize();
function initialize() {
    restoreControls();
    updateModeTabs();
    updateRangeOutput(passwordLength, passwordLengthOutput);
    updateRangeOutput(passphraseWordCount, wordCountOutput);
    generateCurrentValue();
    copyBtn.addEventListener("click", copyGeneratedValue);
    generateBtn.addEventListener("click", generateCurrentValue);
    resetBtn.addEventListener("click", resetOptions);
    modeTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
            const mode = tab.dataset["mode"];
            if (!isGeneratorMode(mode))
                return;
            activeMode = mode;
            localStorage.setItem("password-generator-mode", activeMode);
            updateModeTabs();
            generateCurrentValue();
        });
    });
    passwordLength.addEventListener("input", () => {
        updateRangeOutput(passwordLength, passwordLengthOutput);
        localStorage.setItem("password-length", passwordLength.value);
        if (activeMode === "password")
            generatePassword();
    });
    passphraseWordCount.addEventListener("input", () => {
        updateRangeOutput(passphraseWordCount, wordCountOutput);
        localStorage.setItem("word-count", passphraseWordCount.value);
        if (activeMode === "passphrase")
            generatePassphrase();
    });
    checkboxes.forEach((checkbox) => {
        checkbox.addEventListener("change", () => {
            localStorage.setItem(checkbox.id, String(checkbox.checked));
            if (activeMode === "password")
                generatePassword();
        });
    });
    passphraseTypes.forEach((radio) => {
        radio.addEventListener("change", () => {
            if (!radio.checked)
                return;
            localStorage.setItem("passphrase-type", radio.value);
            if (activeMode === "passphrase")
                generatePassphrase();
        });
    });
}
function restoreControls() {
    let item = localStorage.getItem(passwordLength.id);
    if (item !== null)
        passwordLength.value = item;
    item = localStorage.getItem(passphraseWordCount.id);
    if (item !== null)
        passphraseWordCount.value = item;
    checkboxes.forEach((checkbox) => {
        const saved = localStorage.getItem(checkbox.id);
        if (saved !== null)
            checkbox.checked = saved === "true";
    });
    const savedPassphraseType = localStorage.getItem("passphrase-type");
    passphraseTypes.forEach((radio) => {
        if (radio.value === savedPassphraseType)
            radio.checked = true;
    });
}
function resetOptions() {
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
    generateCurrentValue();
}
function generateCurrentValue() {
    if (activeMode === "password") {
        generatePassword();
        return;
    }
    generatePassphrase();
}
function generatePassword() {
    const selectedClasses = characterClasses.filter((charClass) => {
        const checkbox = document.getElementById(charClass.id);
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
        if (!charClass)
            return "";
        return String.fromCharCode(wrap(value, charClass.start, charClass.end));
    }).join("");
}
function generatePassphrase() {
    const count = Number(passphraseWordCount.value);
    const type = getPassphraseType();
    const selectedWords = getRandomWords(count);
    if (type === "readable") {
        generatedPassword.value = selectedWords
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");
        return;
    }
    if (type === "sequencer") {
        generatedPassword.value = selectedWords
            .map((word, index) => `${index + 1}-${word}`)
            .join("-");
        return;
    }
    generatedPassword.value = selectedWords.join("-");
}
function getRandomWords(count) {
    const randomValues = new Uint32Array(count);
    crypto.getRandomValues(randomValues);
    return Array.from(randomValues, (value) => words[value % words.length] ?? "word");
}
async function copyGeneratedValue() {
    const value = generatedPassword.value.trim();
    if (value.length === 0)
        return;
    await navigator.clipboard.writeText(value);
    const originalText = copyBtn.textContent ?? "Copy";
    copyBtn.textContent = "Copied";
    window.setTimeout(() => {
        copyBtn.textContent = originalText;
    }, 1200);
}
function updateModeTabs() {
    modeTabs.forEach((tab) => {
        const isActive = tab.dataset["mode"] === activeMode;
        tab.classList.toggle("active", isActive);
        tab.setAttribute("aria-selected", String(isActive));
    });
    passwordOptions.hidden = activeMode !== "password";
    passphraseOptions.hidden = activeMode !== "passphrase";
}
function updateRangeOutput(input, output) {
    output.value = input.value;
    output.textContent = input.value.padStart(2, "0");
}
function getPassphraseType() {
    const checked = document.querySelector("input[name='passphrase-type']:checked");
    if (checked?.value === "readable" || checked?.value === "sequencer") {
        return checked.value;
    }
    return "diceware";
}
function isGeneratorMode(value) {
    return value === "password" || value === "passphrase";
}
function wrap(value, min, max) {
    const range = max - min + 1;
    return min + (value % range);
}
