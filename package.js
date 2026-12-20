import { cpSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import electron from 'electron';

if (process.platform !== 'win32' || process.arch !== 'x64') {
  throw Error('Build the Windows package using Windows and x64 Node.js.');
}
const runtime = dirname(electron);
const stage = mkdtempSync(join(tmpdir(), 'field-notes-build-'));
const books = ['Mathematics','Reading','Math-checks','Reading-checks','Projects'];
const instructions = `Extract the entire ZIP before opening the workbook.
No installation, account, internet connection or administrator access is needed.

Start with the math and reading entry checks (CM00 and CR00).
The Print folder contains the adult guide, printable workbooks and solutions.
Use the numbered buttons to revisit questions. Green means answered, not graded.
Choose Check answer for multiple choice or Compare with solution for written work.

Progress stays in the current local profile, not in the ZIP. Use Save a copy
to make a private backup. Use Restore to bring it to another computer or version.
Restore replaces the current answers. Share the original ZIP, not your backup.
`;
function pack(name, launch) {
  writeFileSync(join(stage,'START HERE.txt'), `${launch}\n\n${instructions}`);
  const archive = resolve('dist',`Field-Notes-${name}.zip`);
  execFileSync('tar.exe',['-a','-cf',archive,'-C',stage,...readdirSync(stage)]);
  console.log(archive);
}
try {
  const print = join(stage,'Print');
  mkdirSync(print);
  for(const title of ['Adult-guide',...books,...books.map(name=>`${name}-solutions`)]) {
    copyFileSync(join('dist',`${title}.pdf`), join(print,`${title}.pdf`));
  }
  copyFileSync('dist/Study.html',join(stage,'Study.html'));
  pack('Browser','Open Study.html in a modern web browser such as Chrome or Edge.');

  cpSync(runtime,stage,{recursive:true,filter:source=>source!==join(runtime,'resources','default_app.asar')});
  renameSync(join(stage,'electron.exe'),join(stage,'Field Notes.exe'));
  const app = join(stage,'resources','app');
  mkdirSync(app);
  for(const file of ['main.cjs','package.json']) copyFileSync(join('desktop',file),join(app,file));
  renameSync(join(stage,'Study.html'),join(app,'Study.html'));
  pack('Windows-x64','Windows 10/11 (64-bit): open Field Notes.exe. Keep all extracted files together.');
} finally {
  rmSync(stage,{recursive:true});
}
