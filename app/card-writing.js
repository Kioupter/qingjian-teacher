/* WRITE-01 · 对照作文原页，由教师标注位置、起草、确认及打印。 */
function createCardWriting(tools){
'use strict';
const {btn,change,redraw,student,people,options,empty,source,original,fail,notice,active}=tools;
const C=CardSheets,E=esc;
const names=['任务要点','典型句','润色'],fields=['task','sentence','revision','polish'];
const coords=p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=0&&v<=1);
function pins(note){
 return names.map((name,i)=>{
  const point=note.pins?.[i];
  if(!coords(point))return '';
  return `<span class="ca-pin" title="${name}" style="left:${100*point[0]}%;top:${100*point[1]}%">${i+1}</span>`;
 }).join('');
}
function scoreText(row,index,q){
 if(!row?.rv||!Number.isFinite(row.g[index]))return '暂无已核对分数';
 const score='校方得分 '+row.g[index]+' / '+q.score,parts=row.p?.[index];
 if(!parts||parts.length!==2||!parts.every(Number.isFinite))return score+'　·　分项待核对';
 const cap=q.parts?.length===2?q.parts:[5,20];
 return score+'　·　写字 '+parts[0]+' / '+cap[0]+'　·　内容 '+parts[1]+' / '+cap[1];
}
function current(s){
 const w=s.essay,list=studentsOf(s.cid),records=people(s);
 const i=s.p.items.findIndex((v,i)=>v.type==='write'&&Number(v.enNo||i+1)===85);
 const index=i>=0?i:s.p.items.findIndex(v=>v.type==='write');
 if(index<0||!list.length)return null;
 const st=list.find(v=>v.id===w.sid)||list[0],sid=w.sid=st.id,record=records[sid];
 const q=s.p.items[index],row=Assessment.marked(s.p,s.cid)[sid];
 const saved=record?.writing||{},unsaved=w.edits.get(sid),zone=record&&C.region(record.layout,'essay');
 const ref=zone&&record.refs[zone.page-1];
 const note=unsaved||saved.draft||saved.confirmed||{task:'',sentence:'',revision:'',polish:'',pins:{}};
 const origin=note.origin||(ref&&{ref,box:zone.box,page:zone.page,turn:record.layout.turn});
 const loaded=!!origin&&s.books.has(origin.ref.hash);
 return {list,records,st,sid,q,index,record,saved,note,origin,loaded,unsaved,score:scoreText(row,index,q)};
}
function input(k,label,placeholder,note){
 return `<label class="en-field"><b>${label}</b><textarea class="ta" data-inp="caComment" data-k="${k}" rows="2" maxlength="600" placeholder="${placeholder}">${E(note[k]||'')}</textarea></label>`;
}
function view(s){
 const w=s.essay??={edits:new Map(),pin:1,sid:''};
 w.image='';w.ctx=current(s);
 if(!w.ctx)return empty('尚无作文题或学生名单','请先核对试卷中的写作题和本班名单。',btn('step','返回页级核对','light','review'));
 const x=w.ctx,{list,records,sid,st,q,index,record,saved,note,origin,loaded}=x;
 const done=list.filter(v=>records[v.id]?.writing?.confirmed).length;
 const label=id=>w.edits.has(id)?'未保存':!records[id]?'待关联':records[id].writing?.draft?'草稿':records[id].writing?.confirmed?'已确认':'待旁批';
 const no=q.enNo||index+1;
 return `<div class="en-row ca-tools"><h2>作文原卷旁批</h2>
  <select class="sel" data-chg="caWriter" aria-label="作文学生">${options(list.map(v=>[v.id,student(v)+' · '+label(v.id)]),sid)}</select>
  ${btn('prev-writer','上一人')+btn('next-writer','下一人')}<span class="en-grow"></span>
  <span class="en-small">全班 ${list.length} 人 · 已确认 ${done} 份</span></div>
  <div class="ca-split ca-writing">
  <section class="en-card"><div class="en-row"><h2>${E(student(st))} · 第 ${E(no)} 题</h2>
  ${loaded?btn('essay-source','查看原页','link'):''}</div>
  <p id="caWritingScore">${E(x.score)}</p>
  <details><summary>查看题干和写作要求</summary><div class="en-stem">${E(Assessment.question(q)||'请对照原卷核实')}</div>${q.ana?'<p>'+E(q.ana)+'</p>':''}</details>
  ${loaded?`<div class="en-row ca-pin-tools"><span class="en-small">点原文定位</span>
   ${names.map((v,i)=>btn('pin',i+1+' '+v,w.pin===i?'picked':'',i)).join('')}${btn('unpin','移除位置','link')}</div>`:''}
  <div id="caWritingPage">${loaded?'正在读取作文区域…':!record?'这名学生还未关联答题卡。':!origin?'作文所在页缺失，请重新校正分区。':'原件只在本次窗口中使用，重选同一文件即可继续查看。'}</div>
  <p class="en-small">${loaded?E(source(s,origin.ref))+' · 点选标注后在原文上放置编号。':btn('step','去页级核对','light','review')}</p>
  </section>
  <section class="en-card ca-controls"><div class="en-row"><h2>教师旁批</h2><span id="caNoteState" class="en-chip">${label(sid)}</span></div>
  <fieldset id="caNotes" disabled>
  ${input('task','① 任务要点','对照题干，说明哪些要点写全了，哪些仍需补充',note)}
  ${Number(no)===85&&s.p.items.length===85?'<small>若为观鸟邀请题，请核对时间、季节及理由、地点和邀请。以原卷要求为准。</small>':''}
  ${input('sentence','② 摘录一句原文','照录一句有代表性的原句，保留原拼写',note)}
  ${input('revision','修改与理由','指出具体问题并给出改法。无需修改时写明理由',note)}
  ${input('polish','③ 润色建议（选填）','需要时补充一个表达建议',note)}
  <div class="en-row">${btn('draft','存草稿')+btn('confirm','确认旁批','primary')}</div>
  </fieldset>
  <p class="en-small">旁批保留原卷分数，打印使用最近确认的版本。</p>
  <div class="en-row">${saved.confirmed?btn('print','打印确认版','light','',loaded?'':'disabled'):''}
  ${saved.draft||x.unsaved?btn('discard','放弃草稿','link'):''}</div></section></div>`;
}
function remember(s){
 const w=s.essay,x=w.ctx;
 if(!x||!w.image)return;
 const note={origin:deepClone(x.origin),pins:deepClone(x.note.pins||{})};
 for(const k of fields)note[k]=$('[data-inp=caComment][data-k='+k+']').value;
 w.edits.set(x.sid,note);x.note=note;
 $('#caNoteState').textContent='未保存';
}
UI.inp.caComment=()=>remember(tools.state());
change('caWriter',(s,el)=>{s.essay.sid=el.value;redraw()});
function drawPins(w){
 $('#caNotePins').innerHTML=pins(w.ctx.note);
}
async function mount(s,live){
 const w=s.essay,x=w.ctx;
 if(!x?.loaded)return;
 const o=x.origin,c=await C.canvas(s.books,o.ref,o.turn);
 if(!live())return;
 const image=new Image();image.alt='第 '+(x.q.enNo||x.index+1)+' 题作文原文';image.src=C.crop(c,o.box,2000);
 await image.decode();if(!live())return;
 const holder=$('#caWritingPage');
 holder.replaceChildren(image);
 holder.insertAdjacentHTML('beforeend','<div id="caNotePins"></div>');
 w.image=image.src;drawPins(w);$('#caNotes').disabled=false;
 image.onclick=e=>{
  if(!live())return;
  const b=image.getBoundingClientRect();
  remember(s);
  x.note.pins[w.pin]=[(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height];
  drawPins(w);
 };
}
function check(s,x){
 C.current(s);
 if(people(s)[x.sid]!==x.record||!x.record||!studentsOf(s.cid).some(st=>st.id===x.sid))
  fail('答题卡归属已改变，请重新核对。');
}
function store(s,confirming){
 const w=s.essay,x=w.ctx;
 check(s,x);
 if(!w.image)fail('请对照原页后再保存。');
 remember(s);
 const note=deepClone(x.note);
 for(const k of fields)note[k]=note[k].trim();
 if(confirming&&(!note.task||!note.sentence||!note.revision))fail('请先核对任务要点、摘录原句，并填写修改与理由。');
 if(!fields.some(k=>note[k]))fail('请先填写旁批。');
 if(!note.polish)delete note.pins[2];
 note.at=Date.now();
 if(confirming&&!confirm('确认 '+student(x.st)+' 的旁批并生成打印版？校方分数保持不变。'))return;
 Assessment.commit(()=>{
  const state=x.record.writing??={};
  if(confirming){state.confirmed=note;delete state.draft}else state.draft=note;
  x.record.at=note.at;
 });
 w.edits.delete(x.sid);notice(confirming?'已确认旁批，现可打印。':'草稿已保存。');redraw();
}
async function print(s,x){
 check(s,x);
 const note=x.saved.confirmed;
 if(!note)fail('请先确认旁批。');
 const o=note.origin;
 const page=await C.canvas(s.books,o.ref,o.turn);
 if(!active(s)||s.essay.ctx!==x)return;
 const image=C.crop(page,o.box,2200);
 const title=s.p.title+' · '+student(x.st)+' · 作文旁批';
 printDoc(title,`<style>
 @page{size:A4;margin:14mm}body{font-family:Arial,"Microsoft YaHei",sans-serif;color:#142825}
 .ca-paper{display:grid;grid-template-columns:60% 1fr;gap:6mm;align-items:start;margin-top:6mm}
 .ca-print-page{position:relative;break-inside:avoid}.ca-print-page img{width:100%;display:block}
 .ca-pin{position:absolute;transform:translate(-50%,-50%);border:2px solid #a33;background:white;color:#a33;text-align:center;width:19px;line-height:15px;font-size:12px;border-radius:50%}
 .ca-paper section{break-inside:avoid;overflow-wrap:anywhere;border-top:1px solid #9cb8b0;padding-top:3mm;margin-bottom:6mm}
 .ca-paper b{color:#116252}.ca-paper p{white-space:pre-wrap;margin:2mm 0;font-size:10.5pt}
 </style><h1>${E(title)}</h1><div class="sub">${E(clsById(s.cid).name)} · ${E(x.score)}</div>
 <div class="ca-paper"><div class="ca-print-page"><img src="${image}" alt="作文原卷">${pins(note)}</div>
 <div><section><b>① 任务要点</b><p>${E(note.task)}</p></section>
 <section><b>② 典型句</b><p>${E(note.sentence)}</p><b>修改与理由</b><p>${E(note.revision)}</p></section>
 ${note.polish?`<section><b>③ 润色建议</b><p>${E(note.polish)}</p></section>`:''}</div></div>`);
}
async function action(s,op,id){
 const w=s.essay,x=w.ctx;
 if(op==='prev-writer'||op==='next-writer'){
  const i=x.list.indexOf(x.st),n=x.list.length;
  w.sid=x.list[(i+n+(op==='next-writer'?1:-1))%n].id;
 }else if(op==='pin'){
  w.pin=+id;
  for(const el of $$('[data-do=ca-pin]'))el.classList.toggle('picked',el.dataset.id===id);
  return;
 }else if(op==='unpin'){
  if(!w.image)return;
  remember(s);delete x.note.pins[w.pin];drawPins(w);return;
 }else if(op==='draft'||op==='confirm')return store(s,op==='confirm');
 else if(op==='print')return print(s,x);
 else if(op==='essay-source')return original(s,{refs:[x.origin.ref],layout:{turn:x.origin.turn}},{page:1,box:x.origin.box});
 else if(op==='discard'){
  check(s,x);
  if(!confirm('放弃该生的草稿和未保存修改？已确认版本仍然保留。'))return;
  if(x.saved.draft)Assessment.commit(()=>{delete x.saved.draft;x.record.at=Date.now()});
  w.edits.delete(x.sid);
 }
 redraw();
}
return {view,mount,action};
}
