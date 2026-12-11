import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const draftUrl = 'https://www.w3.org/International/clreq/gap-analysis/';
const publishedUrl = 'https://www.w3.org/TR/clreq-gap/';
const languages = ['SChinese', 'TChinese'];
const matrixPath = new URL('../language-matrix-data/language-matrix-data.js', import.meta.url);
const rowPattern = /^(\{lang: *"([^"]+)", *url: *"([^"]+)", *tentative: *(?:true|false))((?:, *[a-z_]+:"[0-3-]?")+)(\},)$/;
const scorePattern = /(, *([a-z_]+):")([0-3-]?)"/g;

async function readSummary() {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    await page.goto(draftUrl, { waitUntil: 'domcontentloaded' });
    // The draft populates these scores after its GitHub requests succeed.
    await page.waitForFunction(() => window.totals > 0 && document.querySelector('.issueScore'));
    await page.getByText('Show summary', { exact: true }).click();
    return (await page.locator('#summaryPlaceholder').textContent()).trimEnd();
  } finally {
    await browser.close();
  }
}

function readScores(fields, language) {
  const entries = [...fields.matchAll(scorePattern)].map(([, , name, score]) => [name, score]);
  const scores = new Map(entries);
  if (entries.length !== 27 || scores.size !== entries.length) {
    throw new Error(`Expected 27 distinct scores for ${language}`);
  }
  return scores;
}

function updateMatrix(matrix, summary) {
  const summaries = new Map();
  for (const line of summary.split('\n')) {
    const [, , language, url, fields] = line.match(rowPattern) ?? [];
    if (url !== publishedUrl || !languages.includes(language) || summaries.has(language)) {
      throw new Error(`Unexpected clreq summary row: ${line}`);
    }
    summaries.set(language, readScores(fields, language));
  }
  if (summaries.size !== languages.length) throw new Error('Incomplete clreq summary');

  const updatedLanguages = new Set();
  const updated = matrix.replace(/^[^\r\n]+/gm, line => {
    const [, prefix, language, url, fields, suffix] = line.match(rowPattern) ?? [];
    if (url !== publishedUrl || !summaries.has(language)) return line;
    if (updatedLanguages.has(language)) throw new Error(`Duplicate matrix row for ${language}`);
    updatedLanguages.add(language);

    const scores = summaries.get(language);
    for (const name of readScores(fields, language).keys()) {
      if (!scores.has(name)) throw new Error(`Missing summary score for ${language}: ${name}`);
    }
    return prefix + fields.replace(scorePattern, (_, field, name) => field + scores.get(name) + '"') + suffix;
  });
  if (updatedLanguages.size !== languages.length) throw new Error('Could not match both clreq matrix rows');
  return updated;
}

const args = process.argv.slice(2);
if (args.length && (args.length !== 1 || args[0] !== '--summary')) {
  throw new Error('Usage: node update-clreq.mjs [--summary]');
}
const summary = await readSummary();
const matrix = await readFile(matrixPath, 'utf8');
const updated = updateMatrix(matrix, summary);
if (args[0] === '--summary') {
  console.log(summary);
} else if (updated !== matrix) {
  await writeFile(matrixPath, updated);
  console.log('Updated the clreq matrix scores.');
} else {
  console.log('The clreq matrix scores are up to date.');
}
