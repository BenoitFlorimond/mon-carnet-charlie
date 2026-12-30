import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { objectIconIndex } from '../src/object-icons.js?v=notebook11';
import { books, bookIds } from '../src/books.js?v=notebook28';
import { createBook, GROUPS } from '../src/model.js?v=notebook28';

test('object icons match French and English target names, not characters or ambiguous items', () => {
  for (const [fr,en,index] of [
    ['Clé de Charlie',"Waldo's key",0], ['Appareil photo de Félicie',"Wenda's camera",1],
    ['Jumelles de Pouah',"Odlaw’s binoculars",2], ['Parchemin de Blanchebarbe',"Wizard Whitebeard's scroll",3],
    ['Os de Ouaf',"Woof's bone",4], ['Feuille du carnet secret','Lost piece of paper',9],
  ]) {
    assert.equal(objectIconIndex(fr), index);
    assert.equal(objectIconIndex(en), index);
  }
  for (const name of ['Charlie','Waldo','Woof','Équipement perdu de Charlie (à préciser)',"Wally's lost travel item",'My custom target']) {
    assert.equal(objectIconIndex(name), null);
  }
  for (const id of bookIds) {
    const items = createBook(id).pages.flatMap(page => page.items);
    for (const item of items.filter(item => item.group === GROUPS.characters)) assert.equal(objectIconIndex(item.name),null);
  }
  assert.ok(books.magic);
});
test('new sprite and its display module are available offline; responsive controls are unique', () => {
  const read = path => readFileSync(new URL('../'+path,import.meta.url));
  assert.ok(read('assets/object-illustrations.webp').length < 150000);
  const sw = read('sw.js').toString();
  for (const asset of ['./assets/object-illustrations.webp','./src/object-icons.js?v=notebook11']) assert.ok(sw.includes(asset),asset);
  const html = read('index.html').toString();
  for (const asset of ['./src/styles.css?v=notebook32','./src/app.js?v=notebook32','./src/view.js?v=notebook28','./src/rewards.js?v=notebook28','./src/celebration-view.js?v=notebook25','./src/reward-art.js?v=notebook16']) assert.ok(sw.includes(asset),asset);
  assert.ok(!html.includes('mobileBookSelect'));
  for (const id of ['bookList','mobileBookPicker','libraryDrawer','drawerBookList','drawerManageLibrary','closeLibraryDrawer','collapseLibrary','settings','settingsLabel','reportCatalog','reportCatalogLabel','accountButton','export','import','reset','mobilePrev','mobileNext','addPage','mobileAddPage','rewardShelf','editBookMode','editModeBar','editModeDone','pageEditActions','celebration','celebrationAnnouncement','trophyCelebration','finaleContinue','fireworks']) {
    assert.equal(html.split('id="'+id+'"').length,2,id);
  }
});

test('catalog improvement action is visible in the header, separate from settings, and bilingual', () => {
  const html = readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const app = readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
  const css = readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');
  const header = html.match(/<header>[\s\S]*?<\/header>/)[0];
  const settings = header.match(/<details class="settings"[\s\S]*?<\/details>/)[0];
  assert.ok(header.includes('id="reportCatalog"'));
  assert.ok(!settings.includes('id="reportCatalog"'));
  assert.match(header,/id="reportCatalogLabel">Une idée \?/);
  assert.match(app,/phrase\('Une idée \?', 'Any ideas\?'\)/);
  assert.match(header,/aria-label="Une idée \? Proposer une amélioration"/);
  assert.match(app,/phrase\('Proposer une amélioration', 'Suggest an improvement'\)/);
  assert.match(css,/\.report-catalog \{ grid-column:1; grid-row:2; width:44px; height:44px;/);
  assert.match(css,/\.report-catalog #reportCatalogLabel \{ display:none; \}/);
  assert.match(css,/\.account-header \.settings \{ grid-column:2; grid-row:2; \}/);
  assert.match(header,/aria-controls="requestDialog"/);
});

test('settings use a compact named icon on mobile and a transparent desktop action', () => {
  const html = readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const css = readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');
  const app = readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
  assert.match(html,/<summary aria-label="Paramètres" data-i18n-aria="Paramètres" title="Paramètres">/);
  assert.match(html,/id="settingsLabel" data-i18n="Paramètres"/);
  assert.match(css,/\.settings summary \{[^}]*background:transparent/);
  assert.match(css,/\.settings summary \{ width:44px; height:44px; padding:0; min-height:44px; \}/);
  assert.match(css,/\.settings summary #settingsLabel \{ display:none; \}/);
  assert.match(css,/grid-template-columns:44px 44px/);
  assert.match(app,/querySelector\('summary'\).title = t\('Paramètres'\)/);
});
