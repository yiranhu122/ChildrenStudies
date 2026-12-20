import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, _electron as electron } from 'playwright-core';

const temp = mkdtempSync(join(tmpdir(),'Field Notes test '));
function extract(name, ...workbook) {
  const folder = join(temp,name);
  mkdirSync(folder);
  execFileSync('tar.exe',['-xf',resolve('dist',`Field-Notes-${name}.zip`),'-C',folder]);
  assert.deepEqual(readFileSync(join(folder,...workbook)),readFileSync('dist/Study.html'));
  const print = join(folder,'Print');
  assert.equal(readdirSync(print).length,11);
  for(const file of readdirSync(print)) {
    assert.deepEqual(readFileSync(join(print,file)),readFileSync(join('dist',file)));
  }
  return folder;
}

async function exercise(page, existing=false) {
  await page.locator('[href="#M01"]').first().click();
  const answer = page.locator('.task textarea').first();
  assert.equal(await answer.inputValue(),existing?'80000':'');
  if(!existing) await answer.fill('80000');
  await page.locator('.task .primary').first().click();
  assert.match(await page.locator('.solution').first().innerText(),/80,000/);
}

try {
  const web = extract('Browser','Study.html');
  const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'});
  try {
    const page = await browser.newPage({offline:true});
    await page.goto(pathToFileURL(join(web,'Study.html')).href);
    await exercise(page);
  } finally {
    await browser.close();
  }
  const desktop = extract('Windows-x64','resources','app','Study.html');
  for(const existing of [false,true]) {
    const app = await electron.launch({
      executablePath:join(desktop,'Field Notes.exe'),
      cwd:desktop,
      args:[`--user-data-dir=${join(temp,'test-profile')}`],
      timeout:20000
    });
    try {
      const page = await app.firstWindow({timeout:15000});
      await page.context().setOffline(true);
      await exercise(page,existing);
    } finally {
      await app.close();
    }
  }
  console.log('Both extracted workbooks work offline. All PDFs match. Desktop answers survive restart.');
} finally {
  rmSync(temp,{recursive:true,maxRetries:5,retryDelay:300});
}
