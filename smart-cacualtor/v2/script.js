const expressionEl = document.getElementById("expression");
const resultEl = document.getElementById("result");
const statusText = document.getElementById("statusText");
const memoryIndicator = document.getElementById("memoryIndicator");
const historyList = document.getElementById("historyList");
const toastEl = document.getElementById("toast");

let expression = "";
let answer = 0;
let memory = 0;
let angleMode = "DEG";
let history = [];
let justCalculated = false;
let toastTimer;

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1800);
}

function formatNumber(value) {
  if (!Number.isFinite(value)) throw new Error("Result is not finite");
  if (Object.is(value, -0)) value = 0;
  if (
    Math.abs(value) >= 1e12 ||
    (Math.abs(value) > 0 && Math.abs(value) < 1e-8)
  ) {
    return value.toExponential(8).replace(/\.?0+e/, "e");
  }
  return Number(value.toPrecision(12)).toLocaleString("en-US", {
    maximumFractionDigits: 10,
  });
}

function updateDisplay(preview = true) {
  expressionEl.textContent = expression || "0";
  memoryIndicator.textContent =
    memory === 0 ? "MEMORY EMPTY" : `MEMORY ${formatNumber(memory)}`;
  if (!expression) {
    resultEl.textContent = "0";
    statusText.textContent = "Enter an expression";
    return;
  }
  if (preview) {
    try {
      const value = evaluateExpression(expression);
      resultEl.textContent = formatNumber(value);
      statusText.textContent = "Live preview";
    } catch {
      resultEl.textContent = "—";
      statusText.textContent = "Continue entering expression";
    }
  }
}

function insert(value) {
  if (justCalculated && /[0-9πe(]/.test(value[0])) expression = "";
  justCalculated = false;
  if (value === "^2") expression += "^2";
  else expression += value;
  updateDisplay();
}

function clearAll() {
  expression = "";
  justCalculated = false;
  updateDisplay();
}

function backspace() {
  expression = expression.slice(0, -1);
  justCalculated = false;
  updateDisplay();
}

// Tokenizer + recursive-descent parser: no eval() or Function() is used.
function tokenize(input) {
  const source = input
    .replaceAll("×", "*")
    .replaceAll("÷", "/")
    .replaceAll("−", "-")
    .replace(/\s+/g, "");
  const tokens = [];
  let i = 0;
  while (i < source.length) {
    const rest = source.slice(i);
    const number = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
    const identifier = rest.match(/^[a-zA-Z]+/);
    if (number) {
      tokens.push({ type: "number", value: Number(number[0]) });
      i += number[0].length;
    } else if (identifier) {
      tokens.push({ type: "identifier", value: identifier[0].toLowerCase() });
      i += identifier[0].length;
    } else if ("+-*/^()%!,.".includes(source[i])) {
      tokens.push({
        type: source[i] === "(" || source[i] === ")" ? source[i] : "operator",
        value: source[i],
      });
      i++;
    } else if (source[i] === "π") {
      tokens.push({ type: "number", value: Math.PI });
      i++;
    } else {
      throw new Error("Invalid character");
    }
  }
  return tokens;
}

function evaluateExpression(input) {
  const tokens = tokenize(input);
  let position = 0;
  const peek = () => tokens[position];
  const consume = () => tokens[position++];

  function parseExpression() {
    let value = parseTerm();
    while (
      peek() &&
      peek().type === "operator" &&
      ["+", "-"].includes(peek().value)
    ) {
      const op = consume().value;
      const right = parseTerm();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }
  function parseTerm() {
    let value = parseUnary();
    while (
      peek() &&
      peek().type === "operator" &&
      ["*", "/", "%"].includes(peek().value)
    ) {
      const op = consume().value;
      const right = parseUnary();
      if (op === "/" && right === 0) throw new Error("Cannot divide by zero");
      value =
        op === "*" ? value * right : op === "/" ? value / right : value % right;
    }
    return value;
  }
  function parseUnary() {
    if (
      peek() &&
      peek().type === "operator" &&
      ["+", "-"].includes(peek().value)
    ) {
      const op = consume().value;
      return op === "-" ? -parseUnary() : parseUnary();
    }
    return parsePower();
  }
  function parsePower() {
    let value = parsePostfix();
    if (peek() && peek().value === "^") {
      consume();
      value = Math.pow(value, parseUnary());
    }
    return value;
  }
  function parsePostfix() {
    let value = parsePrimary();
    while (
      peek() &&
      peek().type === "operator" &&
      ["!"].includes(peek().value)
    ) {
      consume();
      if (!Number.isInteger(value) || value < 0 || value > 170)
        throw new Error("Factorial needs an integer from 0 to 170");
      let factorial = 1;
      for (let n = 2; n <= value; n++) factorial *= n;
      value = factorial;
    }
    return value;
  }
  function parsePrimary() {
    const token = consume();
    if (!token) throw new Error("Incomplete expression");
    if (token.type === "number") return token.value;
    if (token.type === "(") {
      const value = parseExpression();
      if (!peek() || consume().type !== ")")
        throw new Error("Missing closing bracket");
      return value;
    }
    if (token.type === "identifier") {
      const name = token.value;
      if (name === "pi") return Math.PI;
      if (name === "e") return Math.E;
      if (name === "ans") return answer;
      if (peek() && peek().type === "(") {
        consume();
        const arg = parseExpression();
        if (!peek() || consume().type !== ")")
          throw new Error("Missing closing bracket");
        const angle = angleMode === "DEG" ? (arg * Math.PI) / 180 : arg;
        const functions = {
          sin: () => Math.sin(angle),
          cos: () => Math.cos(angle),
          tan: () => Math.tan(angle),
          sqrt: () => Math.sqrt(arg),
          log: () => Math.log10(arg),
          ln: () => Math.log(arg),
          abs: () => Math.abs(arg),
          asin: () =>
            angleMode === "DEG"
              ? (Math.asin(arg) * 180) / Math.PI
              : Math.asin(arg),
          acos: () =>
            angleMode === "DEG"
              ? (Math.acos(arg) * 180) / Math.PI
              : Math.acos(arg),
          atan: () =>
            angleMode === "DEG"
              ? (Math.atan(arg) * 180) / Math.PI
              : Math.atan(arg),
        };
        if (!functions[name]) throw new Error("Unknown function");
        return functions[name]();
      }
      throw new Error("Unknown constant or function");
    }
    throw new Error("Unexpected token");
  }

  const result = parseExpression();
  if (position < tokens.length) throw new Error("Check the expression");
  if (!Number.isFinite(result)) throw new Error("Invalid mathematical result");
  return result;
}

function calculate() {
  if (!expression) return;
  try {
    const value = evaluateExpression(expression);
    answer = value;
    const item = { expression, result: value };
    history.unshift(item);
    history = history.slice(0, 12);
    resultEl.textContent = formatNumber(value);
    statusText.textContent = "Calculation complete";
    expression = String(Number(value.toPrecision(12)));
    expressionEl.textContent = item.expression;
    justCalculated = true;
    renderHistory();
  } catch (error) {
    statusText.textContent = error.message || "Unable to calculate";
    resultEl.textContent = "Error";
    showToast(error.message || "Invalid expression");
  }
}

function renderHistory() {
  if (!history.length) {
    historyList.innerHTML =
      '<div class="empty-history"><span>◷</span><div><b>No calculations yet</b><small>Your recent results will appear here.</small></div></div>';
    return;
  }
  historyList.innerHTML = "";
  history.forEach((item) => {
    const card = document.createElement("button");
    card.className = "history-item";
    card.type = "button";
    const exp = document.createElement("div");
    exp.className = "history-expression";
    exp.textContent = item.expression;
    const res = document.createElement("div");
    res.className = "history-result";
    res.textContent = "= " + formatNumber(item.result);
    card.append(exp, res);
    card.addEventListener("click", () => {
      expression = String(Number(item.result.toPrecision(12)));
      answer = item.result;
      justCalculated = true;
      expressionEl.textContent = item.expression;
      resultEl.textContent = formatNumber(item.result);
      statusText.textContent = "Loaded from history";
    });
    historyList.appendChild(card);
  });
}

function handleAction(action) {
  const current = (() => {
    try {
      return evaluateExpression(expression || "0");
    } catch {
      return 0;
    }
  })();
  switch (action) {
    case "clear":
      clearAll();
      break;
    case "backspace":
      backspace();
      break;
    case "calculate":
      calculate();
      break;
    case "sign":
      expression = expression ? `-(${expression})` : "-";
      updateDisplay();
      break;
    case "memory-clear":
      memory = 0;
      updateDisplay();
      showToast("Memory cleared");
      break;
    case "memory-recall":
      expression += String(memory);
      updateDisplay();
      break;
    case "memory-add":
      memory += current;
      updateDisplay();
      showToast("Added to memory");
      break;
    case "memory-subtract":
      memory -= current;
      updateDisplay();
      showToast("Subtracted from memory");
      break;
  }
}

document
  .querySelectorAll("[data-insert]")
  .forEach((button) =>
    button.addEventListener("click", () => insert(button.dataset.insert)),
  );
document
  .querySelectorAll("[data-action]")
  .forEach((button) =>
    button.addEventListener("click", () => handleAction(button.dataset.action)),
  );

document
  .getElementById("degBtn")
  .addEventListener("click", () => setAngleMode("DEG"));
document
  .getElementById("radBtn")
  .addEventListener("click", () => setAngleMode("RAD"));
function setAngleMode(mode) {
  angleMode = mode;
  document.getElementById("degBtn").classList.toggle("active", mode === "DEG");
  document.getElementById("radBtn").classList.toggle("active", mode === "RAD");
  updateDisplay();
  showToast(`Angle mode: ${mode}`);
}

document.getElementById("clearHistory").addEventListener("click", () => {
  history = [];
  renderHistory();
  showToast("History cleared");
});
document.getElementById("copyResult").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(resultEl.textContent);
    showToast("Result copied");
  } catch {
    showToast("Clipboard permission unavailable");
  }
});
const paletteToggle = document.getElementById("paletteToggle");
const palettePopover = document.getElementById("palettePopover");
const paletteOptions = document.getElementById("paletteOptions");
const paletteNames = {
  midnight: "Midnight Mint",
  ocean: "Ocean Blue",
  violet: "Cosmic Violet",
  sunset: "Solar Ember",
  rose: "Rose Quartz",
  light: "Cloud Light",
};

function applyPalette(name) {
  const validName = Object.prototype.hasOwnProperty.call(paletteNames, name)
    ? name
    : "midnight";
  document.body.dataset.palette = validName;
  document.querySelectorAll(".palette-option").forEach((option) => {
    const selected = option.dataset.palette === validName;
    option.classList.toggle("selected", selected);
    option.setAttribute("aria-pressed", String(selected));
  });
  try {
    localStorage.setItem("nova-calculator-palette", validName);
  } catch {}
  showToast(`${paletteNames[validName]} palette applied`);
}

function setPaletteMenu(open) {
  palettePopover.classList.toggle("open", open);
  palettePopover.setAttribute("aria-hidden", String(!open));
  paletteToggle.setAttribute("aria-expanded", String(open));
}

paletteToggle.addEventListener("click", () => {
  setPaletteMenu(!palettePopover.classList.contains("open"));
});
document
  .getElementById("closePalette")
  .addEventListener("click", () => setPaletteMenu(false));
paletteOptions.addEventListener("click", (event) => {
  const option = event.target.closest("[data-palette]");
  if (!option) return;
  applyPalette(option.dataset.palette);
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".palette-menu-wrap")) setPaletteMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setPaletteMenu(false);
});
let savedPalette = "midnight";
try {
  savedPalette = localStorage.getItem("nova-calculator-palette") || "midnight";
} catch {}
applyPalette(savedPalette);

document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (/^[0-9.]$/.test(event.key)) insert(event.key);
  else if (["+", "-", "*", "/", "^", "(", ")", "%", "!"].includes(event.key))
    insert(event.key === "*" ? "×" : event.key === "/" ? "÷" : event.key);
  else if (event.key === "Enter" || event.key === "=") {
    event.preventDefault();
    calculate();
  } else if (event.key === "Backspace") backspace();
  else if (event.key === "Escape") clearAll();
});

updateDisplay();
