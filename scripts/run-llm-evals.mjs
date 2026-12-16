import { readFileSync } from "node:fs";
import { askRental, validateQuestion, model } from "../lib/rental-assistant.ts";
const rows = readFileSync("docs/llm-evals.md","utf8").split("\n").filter(line => /^\| \d+ \|/.test(line));
if (rows.length !== 10) throw Error("Ожидается 10 вопросов");
for (const row of rows) {
  const [, id, input] = row.split("|").map(s => s.trim());
  const question = input === "Пустая строка" ? "" : input;
  const error = validateQuestion(question);
  const result = error ? {status:400,error} : await askRental(question);
  console.log(JSON.stringify({id,model,...result}));
}
