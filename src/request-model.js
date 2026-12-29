import { books, bookIds } from './books.js?v=notebook28';
import { createBook, GROUPS } from './model.js?v=notebook28';

export const REQUEST_TYPES = Object.freeze(['book-title','spread-title','target-name','target-add','target-remove','target-count','spread-add','spread-remove','edition-add']);
export const REGIONS = Object.freeze(['FR','GB','US','other']);
export const CATEGORIES = Object.freeze(['character','object']);
export const catalog = Object.fromEntries(bookIds.map(id => [id, createBook(id)]));
const keys = {
  'book-title':['book','name'],
  'spread-title':['book','spread','name'],
  'target-name':['book','spread','target','name'],
  'target-add':['book','spread','category','name','quantity'],
  'target-remove':['book','spread','target'],
  'target-count':['book','spread','target','quantity'],
  'spread-add':['book','position','name'],
  'spread-remove':['book','spread'],
  'edition-add':['isbn','name','region','year'],
};
const invalid = () => { throw new Error('invalid-request'); };
const norm = value => String(value).normalize('NFC').trim().replace(/ +/g,' ');
const compare = value => norm(value).toLocaleLowerCase('en');
export function cleanName(value) {
  if (typeof value !== 'string' || /[\p{Cc}\p{Cf}]/u.test(value)) invalid();
  const normalized = norm(value);
  // A short book/target name is the only free input. No URL, mention,
  // markup, newline, control character, emoji or arbitrary description.
  if (!/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .,'’!?()\-:–]{0,79}$/u.test(normalized) ||
      /https?:|www\.|\b[a-z0-9-]+\.(?:com|net|org|fr|io|co|uk)\b/i.test(normalized)) invalid();
  return normalized;
}
const integer = (value,min,max) => {
  if (!Number.isInteger(value) || value<min || value>max) invalid();
  return value;
};
export function normalizeISBN(value) {
  if (typeof value !== 'string') invalid();
  let isbn=value.replace(/[ -]/g,'').toUpperCase();
  if (/^\d{9}[\dX]$/.test(isbn)) {
    const sum=[...isbn].reduce((n,c,i)=>n+(c==='X'?10:Number(c))*(10-i),0);
    if(sum%11) invalid();
    isbn='978'+isbn.slice(0,9);
    isbn+=String((10-[...isbn].reduce((n,c,i)=>n+Number(c)*(i%2?3:1),0)%10)%10);
  }
  if (!/^97[89]\d{10}$/.test(isbn) || [...isbn].reduce((n,c,i)=>n+Number(c)*(i%2?3:1),0)%10) invalid();
  return isbn;
}
export function normalizeRequest(raw) {
  if (!raw || typeof raw!=='object' || Array.isArray(raw) || !REQUEST_TYPES.includes(raw.type)) invalid();
  const type=raw.type, allowed=['type',...keys[type]];
  if(Object.keys(raw).length!==allowed.length || allowed.some(key=>!Object.hasOwn(raw,key))) invalid();
  const result={type};
  if(type==='edition-add') {
    result.isbn=normalizeISBN(raw.isbn);
    if(bookIds.some(id=>books[id].isbn===result.isbn)) throw new Error('existing-isbn');
    result.name=cleanName(raw.name);
    if(!REGIONS.includes(raw.region)) invalid();
    result.region=raw.region;
    result.year=raw.year===0?0:integer(raw.year,1900,2100);
    return result;
  }
  if(!bookIds.includes(raw.book)) invalid();
  result.book=raw.book;
  const pages=catalog[raw.book].pages;
  let page,target;
  if(allowed.includes('spread')) {
    page=pages.find(p=>p.id===raw.spread);
    if(!page) invalid();
    result.spread=page.id;
  }
  if(allowed.includes('target')) {
    target=page.items.find(i=>i.id===raw.target);
    if(!target) invalid();
    result.target=target.id;
  }
  if(allowed.includes('category')) {
    if(!CATEGORIES.includes(raw.category)) invalid();
    result.category=raw.category;
  }
  if(allowed.includes('position')) result.position=integer(raw.position,1,pages.length+1);
  if(allowed.includes('quantity')) {
    result.quantity=integer(raw.quantity,1,100);
    if(type==='target-count' && result.quantity===target.goal) invalid();
  }
  if(allowed.includes('name')) {
    result.name=cleanName(raw.name);
    if(type==='book-title' && compare(result.name)===compare(books[raw.book].album) ||
       type==='spread-title' && compare(result.name)===compare(page.title) ||
       type==='target-name' && compare(result.name)===compare(target.name) ||
       type==='target-add' && page.items.some(i=>compare(i.name)===compare(result.name) && i.group===GROUPS[raw.category==='character'?'characters':'objects'])) invalid();
  }
  return result;
}
// Normalize semantic duplicates even if readers use different case/whitespace.
// A new edition is identified by its ISBN, not the suggested title spelling.
export function fingerprintInput(raw) {
  const request=normalizeRequest(raw);
  if(request.type==='edition-add') return JSON.stringify({type:request.type,isbn:request.isbn});
  if(request.name) request.name=compare(request.name);
  return JSON.stringify(request);
}
export function requestDetails(raw) {
  const r=normalizeRequest(raw);
  if(r.type==='edition-add') return [['Request','New edition'],['ISBN',r.isbn],['Title',r.name],['Region',r.region],['Year',r.year||'Unknown']];
  const book=books[r.book], page=catalog[r.book].pages.find(p=>p.id===r.spread);
  const target=page?.items.find(i=>i.id===r.target);
  const rows=[['Request',r.type],['Edition',book.album+' ('+book.year+')'],['ISBN',book.isbn],['Edition ID',r.book]];
  if(page) rows.push(['Spread',page.title],['Spread ID',page.id]);
  if(target) rows.push(['Existing target',target.name],['Target ID',target.id],['Existing quantity',target.goal]);
  if(r.type==='book-title') rows.push(['Current title',book.album]);
  if(r.name) rows.push(['Proposed name/title',r.name]);
  if(r.category) rows.push(['Category',r.category]);
  if(r.quantity) rows.push(['Proposed quantity',r.quantity]);
  if(r.position) rows.push(['Proposed position',r.position]);
  return rows;
}
