const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const origin='https://beaumontintelligence.com';
const read=path=>fs.readFileSync(path,'utf8');
function backControl(path, referrer='', historyLength=4) {
  const window={};window.self=window;window.top=window;
  let added, backCalls=0, prevented=false;
  const createElement=()=>({children:[],events:{},append(child){this.children.push(child)},setAttribute(key,value){this[key]=value},addEventListener(key,handler){this.events[key]=handler}});
  const main={before(bar){added=bar}};
  const document={currentScript:{src:origin+'/site-back.js'},referrer,querySelector(selector){return selector==='.site-back'?null:main},createElement};
  vm.runInNewContext(read('docs/site-back.js'),{window,document,URL,location:{href:origin+path},history:{length:historyLength,back(){backCalls++}}});
  const link=added.children[0];
  link.events.click?.({button:0,preventDefault(){prevented=true}});
  return {href:String(link.href),label:link['aria-label'],backCalls,prevented};
}
test('briefing return from a staff report goes to the exact meeting card, not the viewer',()=>{
  const control=backControl('/briefings/2026-12-15.html#j-1',origin+'/documents/viewer.html?url=packet');
  assert.equal(control.href,origin+'/council-intelligence.html#meeting-2026-12-15');
  assert.equal(control.label,'Back to meeting card');
  assert.equal(control.backCalls,0);
});
test('interactive agenda return from viewer and direct entry use the same meeting card',()=>{
  for(const referrer of ['',origin+'/documents/viewer.html?url=packet',origin+'/council-intelligence.html']){
    const control=backControl('/briefings/2026-12-15-sources.html',referrer);
    assert.equal(control.href,origin+'/council-intelligence.html#meeting-2026-12-15');
    assert.equal(control.backCalls,0);
  }
});
test('ordinary navigation from a research page retains history behavior',()=>{
  const control=backControl('/briefings/2026-12-15.html',origin+'/documents/index.html');
  assert.equal(control.href,origin+'/documents/index.html');
  assert.equal(control.backCalls,1);
  assert.equal(control.prevented,true);
});
test('document viewer keeps its ordinary return behavior',()=>{
  const control=backControl('/documents/viewer.html?url=packet',origin+'/briefings/2026-12-15.html');
  assert.equal(control.href,origin+'/briefings/2026-12-15.html');
  assert.equal(control.backCalls,1);
});
test('December 15 briefing source links return to their own item',()=>{
  const page=read('docs/briefings/2026-12-15.html');
  const items=[...page.matchAll(/<(article class="card briefing-item"|div class="consent-item") id="([igj]-\d+)">([\s\S]*?)<\/(?:article|div)>/g)];
  assert.equal(items.length,22);
  for(const [,kind,id,body] of items){
    const source=body.match(/<p class="briefing-source"><a href="([^"]+)"/);
    if(id==='g-1'){
      assert.equal(source,null,'meeting minutes links belong in the Council Minutes archive');
      continue;
    }
    assert.ok(source,`${id} is missing its source link`);
    const href=source[1];
    const viewer=new URL(href.replaceAll('&amp;','&'),origin+'/briefings/2026-12-15.html');
    const back=new URL(viewer.searchParams.get('returnUrl'),viewer);
    assert.equal(back.href,origin+'/briefings/2026-12-15.html#'+id);
  }
  assert.match(page,/id="consent-calendar">/);
  assert.match(page,/target\.closest\('\.consent-card'\)/);
});

test('separate workshop pages return to the workshop card',()=>{
  for(const path of ['/briefings/2023-05-16-workshop.html','/briefings/2023-05-16-workshop-sources.html']){
    const control=backControl(path,origin+'/council-intelligence.html');
    assert.equal(control.href,origin+'/council-intelligence.html#meeting-2023-05-16-workshop');
    assert.equal(control.label,'Back to meeting card');
  }
});
