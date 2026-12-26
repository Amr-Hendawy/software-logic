(() => {
  "use strict";

  const STORAGE_KEYS = {
    palette: "nova-calculator-palette",
    history: "nova-calculator-history",
  };
  const MAX_HISTORY_ITEMS = 12;
  const VALID_PALETTES = [
    "midnight",
    "ocean",
    "violet",
    "sunset",
    "rose",
    "light",
  ];

  const elements = {
    expression: document.getElementById("expression"),
    result: document.getElementById("result"),
    status: document.getElementById("statusText"),
    memoryStatus: document.getElementById("memoryStatus"),
    historyList: document.getElementById("historyList"),
    toast: document.getElementById("toast"),
    paletteToggle: document.getElementById("paletteToggle"),
    palettePopover: document.getElementById("palettePopover"),
    paletteList: document.getElementById("paletteList"),
    degreeButton: document.getElementById("degreeButton"),
    radianButton: document.getElementById("radianButton"),
  };

  const state = {
    expression: "",
    answer: 0,
    memory: 0,
    angleMode: "DEG",
    history: [],
    justCalculated: false,
    toastTimer: null,
  };

  const paletteNames = {
    midnight: "Midnight Mint",
    ocean: "Ocean Blue",
    violet: "Cosmic Violet",
    sunset: "Solar Ember",
    rose: "Rose Quartz",
    light: "Cloud Light",
  };

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("visible");
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => {
      elements.toast.classList.remove("visible");
    }, 1800);
  }

  function formatNumber(value) {
    if (!Number.isFinite(value)) {
      throw new Error("The result is outside the supported number range.");
    }

    const normalizedValue = Object.is(value, -0) ? 0 : value;
    const absoluteValue = Math.abs(normalizedValue);

    if (absoluteValue >= 1e12 || (absoluteValue > 0 && absoluteValue < 1e-8)) {
      return normalizedValue.toExponential(8);
    }

    return Number(normalizedValue.toPrecision(12)).toLocaleString("en-US", {
      maximumFractionDigits: 10,
    });
  }

  function tokenize(input) {
    const tokens = [];
    let index = 0;

    while (index < input.length) {
      const character = input[index];

      if (character === " " || character === "\\t" || character === "\\n") {
        index += 1;
        continue;
      }

      if (isDigit(character) || character === ".") {
        const numberToken = readNumber(input, index);
        tokens.push({ type: "number", value: numberToken.value });
        index = numberToken.nextIndex;
        continue;
      }

      if (isLetter(character)) {
        const identifierToken = readIdentifier(input, index);
        tokens.push({
          type: "identifier",
          value: identifierToken.value.toLowerCase(),
        });
        index = identifierToken.nextIndex;
        continue;
      }

      if (character === "π") {
        tokens.push({ type: "number", value: Math.PI });
        index += 1;
        continue;
      }

      if (character === "×" || character === "*") {
        tokens.push({ type: "operator", value: "*" });
        index += 1;
        continue;
      }

      if (character === "÷" || character === "/") {
        tokens.push({ type: "operator", value: "/" });
        index += 1;
        continue;
      }

      if (character === "−") {
        tokens.push({ type: "operator", value: "-" });
        index += 1;
        continue;
      }

      if (
        character === "+" ||
        character === "-" ||
        character === "^" ||
        character === "%" ||
        character === "!" ||
        character === "(" ||
        character === ")"
      ) {
        tokens.push({
          type: character === "(" || character === ")" ? character : "operator",
          value: character,
        });
        index += 1;
        continue;
      }

      throw new Error("Unsupported character: " + character);
    }

    return tokens;
  }

  function isDigit(character) {
    return character >= "0" && character <= "9";
  }

  function isLetter(character) {
    return (
      (character >= "a" && character <= "z") ||
      (character >= "A" && character <= "Z")
    );
  }

  function readNumber(input, startIndex) {
    let index = startIndex;
    let decimalPointFound = false;
    let digitFound = false;

    while (index < input.length) {
      const character = input[index];

      if (isDigit(character)) {
        digitFound = true;
        index += 1;
        continue;
      }

      if (character === "." && !decimalPointFound) {
        decimalPointFound = true;
        index += 1;
        continue;
      }

      break;
    }

    if (!digitFound) {
      throw new Error("A decimal point must be next to a number.");
    }

    const value = Number(input.slice(startIndex, index));
    if (!Number.isFinite(value)) {
      throw new Error("Invalid number.");
    }

    return { value, nextIndex: index };
  }

  function readIdentifier(input, startIndex) {
    let index = startIndex;

    while (index < input.length && isLetter(input[index])) {
      index += 1;
    }

    return {
      value: input.slice(startIndex, index),
      nextIndex: index,
    };
  }

  function evaluateExpression(input) {
    const tokens = tokenize(input);
    let position = 0;

    function peek() {
      return tokens[position];
    }

    function consume() {
      const token = tokens[position];
      position += 1;
      return token;
    }

    function matchOperator(operator) {
      if (peek() && peek().type === "operator" && peek().value === operator) {
        consume();
        return true;
      }
      return false;
    }

    function parseExpression() {
      let value = parseTerm();

      while (
        peek() &&
        peek().type === "operator" &&
        (peek().value === "+" || peek().value === "-")
      ) {
        const operator = consume().value;
        const right = parseTerm();
        value = operator === "+" ? value + right : value - right;
      }

      return value;
    }

    function parseTerm() {
      let value = parseUnary();

      while (
        peek() &&
        peek().type === "operator" &&
        (peek().value === "*" || peek().value === "/" || peek().value === "%")
      ) {
        const operator = consume().value;
        const right = parseUnary();

        if ((operator === "/" || operator === "%") && right === 0) {
          throw new Error("Cannot divide by zero.");
        }

        if (operator === "*") value *= right;
        if (operator === "/") value /= right;
        if (operator === "%") value %= right;
      }

      return value;
    }

    function parseUnary() {
      if (matchOperator("+")) return parseUnary();
      if (matchOperator("-")) return -parseUnary();
      return parsePower();
    }

    function parsePower() {
      const base = parsePostfix();

      if (matchOperator("^")) {
        return Math.pow(base, parseUnary());
      }

      return base;
    }

    function parsePostfix() {
      let value = parsePrimary();

      while (
        peek() &&
        peek().type === "operator" &&
        (peek().value === "!" || peek().value === "%")
      ) {
        const operator = consume().value;

        if (operator === "%") {
          value /= 100;
        } else {
          value = calculateFactorial(value);
        }
      }

      return value;
    }

    function parsePrimary() {
      const token = consume();

      if (!token) {
        throw new Error("Expression is incomplete.");
      }

      if (token.type === "number") {
        return token.value;
      }

      if (token.type === "(") {
        const value = parseExpression();

        if (!peek() || peek().type !== ")") {
          throw new Error("Missing closing parenthesis.");
        }

        consume();
        return value;
      }

      if (token.type === "identifier") {
        return resolveIdentifier(token.value);
      }

      throw new Error("Unexpected token.");
    }

    function resolveIdentifier(name) {
      if (name === "pi") return Math.PI;
      if (name === "e") return Math.E;
      if (name === "ans") return state.answer;

      if (!peek() || peek().type !== "(") {
        throw new Error("Unknown constant or function: " + name);
      }

      consume();
      const argument = parseExpression();

      if (!peek() || peek().type !== ")") {
        throw new Error("Missing closing parenthesis after " + name + ".");
      }

      consume();
      return calculateFunction(name, argument);
    }

    const result = parseExpression();

    if (position !== tokens.length) {
      throw new Error("Please check the expression.");
    }

    if (!Number.isFinite(result)) {
      throw new Error("This expression does not have a real finite result.");
    }

    return result;
  }

  function calculateFactorial(value) {
    if (!Number.isInteger(value) || value < 0 || value > 170) {
      throw new Error("Factorial accepts integers from 0 to 170.");
    }

    let result = 1;
    for (let number = 2; number <= value; number += 1) {
      result *= number;
    }

    return result;
  }

  function calculateFunction(name, argument) {
    const angle =
      state.angleMode === "DEG" ? (argument * Math.PI) / 180 : argument;

    const functions = {
      sin: () => Math.sin(angle),
      cos: () => Math.cos(angle),
      tan: () => Math.tan(angle),
      sqrt: () => {
        if (argument < 0)
          throw new Error("Square root needs a non-negative number.");
        return Math.sqrt(argument);
      },
      log: () => {
        if (argument <= 0)
          throw new Error("Logarithm needs a positive number.");
        return Math.log10(argument);
      },
      ln: () => {
        if (argument <= 0)
          throw new Error("Natural logarithm needs a positive number.");
        return Math.log(argument);
      },
      abs: () => Math.abs(argument),
      asin: () => convertInverseAngle(Math.asin(argument)),
      acos: () => convertInverseAngle(Math.acos(argument)),
      atan: () => convertInverseAngle(Math.atan(argument)),
    };

    if (!Object.prototype.hasOwnProperty.call(functions, name)) {
      throw new Error("Unknown function: " + name);
    }

    return functions[name]();
  }

  function convertInverseAngle(value) {
    return state.angleMode === "DEG" ? (value * 180) / Math.PI : value;
  }

  function renderDisplay(options = {}) {
    const showExpression =
      options.expression !== undefined ? options.expression : state.expression;

    elements.expression.textContent = showExpression || "0";
    elements.memoryStatus.textContent =
      state.memory === 0
        ? "MEMORY EMPTY"
        : "MEMORY " + formatNumber(state.memory);

    if (!state.expression) {
      elements.result.textContent = "0";
      elements.status.textContent = "Enter an expression";
      return;
    }

    try {
      elements.result.textContent = formatNumber(
        evaluateExpression(state.expression),
      );
      elements.status.textContent = "Live preview";
    } catch (error) {
      elements.result.textContent = "—";
      elements.status.textContent = error.message;
    }
  }

  function insert(value) {
    const startsNewExpression = isValueStart(value);

    if (state.justCalculated && startsNewExpression) {
      state.expression = "";
    }

    state.justCalculated = false;
    state.expression += value;
    renderDisplay();
  }

  function isValueStart(value) {
    return (
      isDigit(value[0]) ||
      value[0] === "." ||
      value[0] === "(" ||
      value[0] === "π" ||
      value === "Ans" ||
      value === "e" ||
      value.endsWith("(")
    );
  }

  function clearExpression() {
    state.expression = "";
    state.justCalculated = false;
    renderDisplay();
  }

  function removeLastCharacter() {
    state.expression = state.expression.slice(0, -1);
    state.justCalculated = false;
    renderDisplay();
  }

  function calculate() {
    if (!state.expression) return;

    try {
      const originalExpression = state.expression;
      const value = evaluateExpression(originalExpression);

      state.answer = value;
      state.history.unshift({
        expression: originalExpression,
        result: value,
      });
      state.history = state.history.slice(0, MAX_HISTORY_ITEMS);
      saveHistory();

      elements.result.textContent = formatNumber(value);
      elements.status.textContent = "Calculation complete";
      state.expression = String(Number(value.toPrecision(12)));
      elements.expression.textContent = originalExpression;
      state.justCalculated = true;
      renderHistory();
    } catch (error) {
      elements.result.textContent = "Error";
      elements.status.textContent = error.message;
      showToast(error.message);
    }
  }

  function getCurrentValue() {
    if (!state.expression) return 0;
    return evaluateExpression(state.expression);
  }

  function handleAction(action) {
    if (action === "clear") {
      clearExpression();
      return;
    }

    if (action === "backspace") {
      removeLastCharacter();
      return;
    }

    if (action === "calculate") {
      calculate();
      return;
    }

    if (action === "toggle-sign") {
      state.expression = state.expression ? "-(" + state.expression + ")" : "-";
      state.justCalculated = false;
      renderDisplay();
      return;
    }

    if (action === "memory-clear") {
      state.memory = 0;
      renderDisplay();
      showToast("Memory cleared");
      return;
    }

    if (action === "memory-recall") {
      insert(String(state.memory));
      return;
    }

    try {
      const currentValue = getCurrentValue();

      if (action === "memory-add") {
        state.memory += currentValue;
        showToast("Added to memory");
      }

      if (action === "memory-subtract") {
        state.memory -= currentValue;
        showToast("Subtracted from memory");
      }

      renderDisplay();
    } catch (error) {
      showToast(error.message);
    }
  }

  function renderHistory() {
    elements.historyList.replaceChildren();

    if (state.history.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-history";

      const icon = document.createElement("span");
      icon.textContent = "◷";

      const content = document.createElement("div");
      const title = document.createElement("b");
      title.textContent = "No calculations yet";
      const description = document.createElement("small");
      description.textContent = "Your recent results will appear here.";

      content.append(title, description);
      empty.append(icon, content);
      elements.historyList.append(empty);
      return;
    }

    state.history.forEach((item) => {
      const button = document.createElement("button");
      button.className = "history-item";
      button.type = "button";
      button.setAttribute(
        "aria-label",
        "Load result " + formatNumber(item.result),
      );

      const expression = document.createElement("span");
      expression.className = "history-expression";
      expression.textContent = item.expression;

      const result = document.createElement("span");
      result.className = "history-result";
      result.textContent = "= " + formatNumber(item.result);

      button.append(expression, result);
      button.addEventListener("click", () => loadHistoryItem(item));
      elements.historyList.append(button);
    });
  }

  function loadHistoryItem(item) {
    state.expression = String(Number(item.result.toPrecision(12)));
    state.answer = item.result;
    state.justCalculated = true;
    elements.expression.textContent = item.expression;
    elements.result.textContent = formatNumber(item.result);
    elements.status.textContent = "Loaded from history";
  }

  function clearHistory() {
    state.history = [];
    saveHistory();
    renderHistory();
    showToast("History cleared");
  }

  function setAngleMode(mode) {
    state.angleMode = mode;
    elements.degreeButton.classList.toggle("active", mode === "DEG");
    elements.radianButton.classList.toggle("active", mode === "RAD");
    elements.degreeButton.setAttribute("aria-pressed", String(mode === "DEG"));
    elements.radianButton.setAttribute("aria-pressed", String(mode === "RAD"));
    renderDisplay();
    showToast("Angle mode: " + mode);
  }

  function applyPalette(name, shouldNotify = true) {
    const palette = VALID_PALETTES.includes(name) ? name : "midnight";
    document.body.dataset.palette = palette;

    elements.paletteList
      .querySelectorAll("[data-palette]")
      .forEach((button) => {
        const selected = button.dataset.palette === palette;
        button.setAttribute("aria-pressed", String(selected));
      });

    try {
      localStorage.setItem(STORAGE_KEYS.palette, palette);
    } catch {
      // The theme still works for this session when storage is unavailable.
    }

    if (shouldNotify) showToast(paletteNames[palette] + " palette applied");
  }

  function setPaletteMenu(isOpen) {
    elements.palettePopover.hidden = !isOpen;
    elements.paletteToggle.setAttribute("aria-expanded", String(isOpen));
  }

  async function copyResult() {
    const value = elements.result.textContent;

    if (value === "—" || value === "Error") {
      showToast("There is no valid result to copy.");
      return;
    }

    try {
      await navigator.clipboard.writeText(value);
      showToast("Result copied");
    } catch {
      showToast("Clipboard permission is unavailable.");
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(state.history));
    } catch {
      showToast("Could not save calculation history.");
    }
  }

  function loadHistory() {
    try {
      const savedHistory = localStorage.getItem(STORAGE_KEYS.history);
      if (!savedHistory) return;

      const parsedHistory = JSON.parse(savedHistory);
      if (!Array.isArray(parsedHistory)) return;

      state.history = parsedHistory
        .filter(
          (item) =>
            item &&
            typeof item.expression === "string" &&
            typeof item.result === "number" &&
            Number.isFinite(item.result),
        )
        .slice(0, MAX_HISTORY_ITEMS);
    } catch {
      state.history = [];
    }
  }

  function loadPalette() {
    try {
      const savedPalette = localStorage.getItem(STORAGE_KEYS.palette);
      applyPalette(savedPalette || "midnight", false);
    } catch {
      applyPalette("midnight", false);
    }
  }

  function handleKeyboard(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const key = event.key;

    if (isDigit(key) || key === ".") {
      insert(key);
      return;
    }

    if (
      key === "+" ||
      key === "-" ||
      key === "^" ||
      key === "%" ||
      key === "!" ||
      key === "(" ||
      key === ")"
    ) {
      insert(key);
      return;
    }

    if (key === "*") {
      insert("×");
      return;
    }

    if (key === "/") {
      event.preventDefault();
      insert("÷");
      return;
    }

    if (key === "Enter" || key === "=") {
      event.preventDefault();
      calculate();
      return;
    }

    if (key === "Backspace") {
      removeLastCharacter();
      return;
    }

    if (key === "Escape") {
      clearExpression();
      setPaletteMenu(false);
    }
  }

  function bindEvents() {
    document.querySelectorAll("[data-insert]").forEach((button) => {
      button.addEventListener("click", () => insert(button.dataset.insert));
    });

    document.querySelectorAll("[data-action]").forEach((button) => {
      button.addEventListener("click", () =>
        handleAction(button.dataset.action),
      );
    });

    elements.degreeButton.addEventListener("click", () => setAngleMode("DEG"));
    elements.radianButton.addEventListener("click", () => setAngleMode("RAD"));
    document
      .getElementById("clearHistory")
      .addEventListener("click", clearHistory);
    document.getElementById("copyResult").addEventListener("click", copyResult);

    elements.paletteToggle.addEventListener("click", () => {
      setPaletteMenu(elements.palettePopover.hidden);
    });

    document.getElementById("closePalette").addEventListener("click", () => {
      setPaletteMenu(false);
    });

    elements.paletteList.addEventListener("click", (event) => {
      const button = event.target.closest("[data-palette]");
      if (!button) return;
      applyPalette(button.dataset.palette);
    });

    document.addEventListener("click", (event) => {
      if (!event.target.closest(".palette-menu")) {
        setPaletteMenu(false);
      }
    });

    document.addEventListener("keydown", handleKeyboard);
  }

  function initialize() {
    loadPalette();
    loadHistory();
    renderHistory();
    renderDisplay();
    bindEvents();
  }

  initialize();
})();
