// STAGE 01 — Basic calculator interaction
// Previous approach: no calculator state existed.
// New part: keep the typed expression and render it on the display.
// At this stage, calculation supports one operation with two numbers.

(() => {
  "use strict";

  const expressionElement = document.getElementById("expression");
  const resultElement = document.getElementById("result");
  const statusElement = document.getElementById("statusText");

  let expression = "";

  function updateDisplay() {
    expressionElement.textContent = expression || "0";
    statusElement.textContent = "Enter an expression";
  }

  function addToExpression(value) {
    expression += value;
    updateDisplay();
  }

  function clearExpression() {
    expression = "";
    resultElement.textContent = "0";
    updateDisplay();
  }

  function deleteLastCharacter() {
    expression = expression.slice(0, -1);
    updateDisplay();
  }

  function calculateBasicExpression() {
    let operatorIndex = -1;

    for (let index = 1; index < expression.length; index += 1) {
      const character = expression[index];

      if (
        character === "+" ||
        character === "−" ||
        character === "×" ||
        character === "÷"
      ) {
        operatorIndex = index;
        break;
      }
    }

    if (operatorIndex === -1) {
      statusElement.textContent = "Enter two numbers and an operator";
      return;
    }

    const firstNumber = Number(expression.slice(0, operatorIndex));
    const operator = expression[operatorIndex];
    const secondNumber = Number(expression.slice(operatorIndex + 1));

    if (!Number.isFinite(firstNumber) || !Number.isFinite(secondNumber)) {
      statusElement.textContent = "Invalid numbers";
      return;
    }

    let result = 0;

    if (operator === "+") result = firstNumber + secondNumber;
    if (operator === "−") result = firstNumber - secondNumber;
    if (operator === "×") result = firstNumber * secondNumber;

    if (operator === "÷") {
      if (secondNumber === 0) {
        statusElement.textContent = "Cannot divide by zero";
        return;
      }
      result = firstNumber / secondNumber;
    }

    resultElement.textContent = String(result);
    statusElement.textContent = "Calculation complete";
    expression = String(result);
    expressionElement.textContent = expression;
  }

  document.querySelectorAll("[data-insert]").forEach((button) => {
    button.addEventListener("click", () =>
      addToExpression(button.dataset.insert),
    );
  });

  document.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.action;

      if (action === "clear") clearExpression();
      if (action === "backspace") deleteLastCharacter();
      if (action === "calculate") calculateBasicExpression();
    });
  });

  updateDisplay();
})();
