// STAGE 02 — Expression engine
// Previous stage: calculateBasicExpression handled only two operands.
// New part: tokenize() and evaluateExpression() support precedence,
// parentheses, unary operators, powers, factorial, percentage and functions.

(() => {
  "use strict";

  const state = {
    expression: "",
    answer: 0,
    angleMode: "DEG"
  };

  const expressionElement = document.getElementById("expression");
  const resultElement = document.getElementById("result");
  const statusElement = document.getElementById("statusText");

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
        tokens.push({ type: "identifier", value: identifierToken.value.toLowerCase() });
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

      if (character === "+" || character === "-" || character === "^" ||
          character === "%" || character === "!" || character === "(" ||
          character === ")") {
        tokens.push({
          type: character === "(" || character === ")" ? character : "operator",
          value: character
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
    return (character >= "a" && character <= "z") ||
      (character >= "A" && character <= "Z");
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
      nextIndex: index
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

      while (peek() && peek().type === "operator" &&
        (peek().value === "+" || peek().value === "-")) {
        const operator = consume().value;
        const right = parseTerm();
        value = operator === "+" ? value + right : value - right;
      }

      return value;
    }

    function parseTerm() {
      let value = parseUnary();

      while (peek() && peek().type === "operator" &&
        (peek().value === "*" || peek().value === "/" || peek().value === "%")) {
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

      while (peek() && peek().type === "operator" &&
        (peek().value === "!" || peek().value === "%")) {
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
    const angle = state.angleMode === "DEG"
      ? argument * Math.PI / 180
      : argument;

    const functions = {
      sin: () => Math.sin(angle),
      cos: () => Math.cos(angle),
      tan: () => Math.tan(angle),
      sqrt: () => {
        if (argument < 0) throw new Error("Square root needs a non-negative number.");
        return Math.sqrt(argument);
      },
      log: () => {
        if (argument <= 0) throw new Error("Logarithm needs a positive number.");
        return Math.log10(argument);
      },
      ln: () => {
        if (argument <= 0) throw new Error("Natural logarithm needs a positive number.");
        return Math.log(argument);
      },
      abs: () => Math.abs(argument),
      asin: () => convertInverseAngle(Math.asin(argument)),
      acos: () => convertInverseAngle(Math.acos(argument)),
      atan: () => convertInverseAngle(Math.atan(argument))
    };

    if (!Object.prototype.hasOwnProperty.call(functions, name)) {
      throw new Error("Unknown function: " + name);
    }

    return functions[name]();
  }

  function convertInverseAngle(value) {
    return state.angleMode === "DEG" ? value * 180 / Math.PI : value;
  }


  function updateDisplay() {
    expressionElement.textContent = state.expression || "0";

    if (!state.expression) {
      resultElement.textContent = "0";
      statusElement.textContent = "Enter an expression";
      return;
    }

    try {
      resultElement.textContent = String(evaluateExpression(state.expression));
      statusElement.textContent = "Live preview";
    } catch (error) {
      resultElement.textContent = "—";
      statusElement.textContent = error.message;
    }
  }

  function insert(value) {
    state.expression += value;
    updateDisplay();
  }

  function clear() {
    state.expression = "";
    updateDisplay();
  }

  function calculate() {
    try {
      const value = evaluateExpression(state.expression);
      state.answer = value;
      resultElement.textContent = String(value);
      statusElement.textContent = "Calculation complete";
      state.expression = String(value);
      expressionElement.textContent = state.expression;
    } catch (error) {
      statusElement.textContent = error.message;
    }
  }

  document.querySelectorAll("[data-insert]").forEach((button) => {
    button.addEventListener("click", () => insert(button.dataset.insert));
  });

  document.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.action === "clear") clear();
      if (button.dataset.action === "calculate") calculate();
      if (button.dataset.action === "backspace") {
        state.expression = state.expression.slice(0, -1);
        updateDisplay();
      }
    });
  });

  document.getElementById("degreeButton").addEventListener("click", () => {
    state.angleMode = "DEG";
    updateDisplay();
  });

  document.getElementById("radianButton").addEventListener("click", () => {
    state.angleMode = "RAD";
    updateDisplay();
  });

  updateDisplay();
})();
