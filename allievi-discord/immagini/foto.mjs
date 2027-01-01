// Chiamato da genera.py: fotografa i fondi a misura esatta (1 pixel = 1 pixel).
import { createRequire } from "module";
import fs from "fs";
const { chromium } = createRequire("/opt/")("playwright");
const dir = process.argv[2], b = await chromium.launch();
await Promise.all(Object.entries(JSON.parse(fs.readFileSync(`${dir}/s.json`, "utf8"))).map(async ([k, svg]) => {
  const p = await b.newPage({ viewport: { width: 566, height: 350 }, deviceScaleFactor: 1 });
  await p.setContent(`<style>*{margin:0}body{background:transparent}svg{display:block}</style>${svg}`);
  await p.evaluate(() => Promise.all([...document.querySelectorAll("image")].map((i) => i.decode?.())));
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${dir}/${k}.png`, omitBackground: true });
}));
await b.close();
