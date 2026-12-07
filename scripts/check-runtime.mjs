import fs from "node:fs";
const declared = fs.readFileSync(".node-version", "utf8").trim();
const manager = JSON.parse(fs.readFileSync("package.json", "utf8")).packageManager;
const actualNpm = process.env.npm_config_user_agent?.split(" ")[0];
if (process.versions.node !== declared || actualNpm !== manager.replace("@", "/")) {
  console.error("Use the reviewed local Node " + declared + " and " + manager + " via npm run check:runtime.");
  process.exitCode = 1;
} else console.log("Reviewed local Node/npm versions verified.");
