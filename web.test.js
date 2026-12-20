import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'});
try {
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(pathToFileURL('dist/Study.html').href);
  const result=await page.evaluate(()=>{
    let questions=0, choices=0;
    const failures=[];
    for(const unit of Object.values(library)) {
      try {
        lesson(unit);
        const tasks=main.querySelectorAll('.task');
        if(tasks.length!==unit.count) throw Error(`found ${tasks.length} tasks`);
        for(const [index,task] of tasks.entries()) {
          const radio=task.querySelector('input');
          if(radio) {
            radio.click();
            choices++;
          } else if(!task.querySelector('textarea')) throw Error('missing input');
          task.querySelector('.primary').click();
          const response=task.querySelector('.solution');
          if(response.hidden || !response.textContent.includes(`Q${String(index+1).padStart(2,'0')}.`)) throw Error(`mismatched solution ${index+1}`);
          questions++;
        }
      } catch(error) { failures.push(`${unit.id}: ${error.message}`); }
    }
    localStorage.clear();
    return {failures,questions,choices};
  });
  assert.deepEqual(result,{failures:[],questions:2174,choices:120});
  await page.reload();
  await page.locator('#search').fill('R01');
  await page.locator('[href="#R01"]').click();
  const first=page.locator('.task').first();
  await first.locator('input').first().check();
  await first.locator('button.primary').click();
  assert.match(await first.innerText(),/Not quite/);
  await first.locator('input').nth(1).check();
  await first.locator('button.primary').click();
  assert.match(await first.innerText(),/Correct!/);
  await page.locator('.task textarea').first().fill('My evidence');
  await page.reload();
  assert.equal(await page.locator('.task textarea').first().inputValue(),'My evidence');
  assert.equal(await page.locator('#status').innerText(),'2 of 12 answered');
  await page.evaluate(()=>location.hash='M19');
  await page.locator('article h1').filter({hasText:'M19'}).waitFor();
  await first.getByText('Sketch on grid').click();
  await first.locator('canvas').click();
  await page.waitForFunction(()=>progress.chapters.M19.draw1);
  await page.reload();
  assert.equal(await first.locator('canvas').count(),1);
  await first.getByText('Undo stroke').click();
  assert.equal(await page.locator('#status').innerText(),'0 of 24 answered');
  await page.evaluate(()=>location.hash='CM01A');
  await page.locator('select').selectOption('15');
  assert.match(await page.locator('#review').innerText(),/Review missed/);
  await page.locator('select').selectOption('16');
  assert.match(await page.locator('#review').innerText(),/Ready to advance/);
  await page.setViewportSize({width:390,height:800});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  assert.deepEqual(errors,[]);
  console.log('All chapters, answers, choice feedback, autosave, drawing, scoring and narrow layout passed.');
} finally {
  await browser.close();
}
