import readline from "readline";
import { execute } from "../index.js";

const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY);
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: "uca> "
});

if (interactive) {
  console.log("UCA CLI ready. Type a command in natural language.");
  rl.prompt();
}

for await (const input of rl) {
  const result = await execute(input);
  console.log(JSON.stringify(result));

  if (interactive) {
    rl.prompt();
  }
}
