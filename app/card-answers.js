/* CARD-02 · 只从已核对答卷计算范围，裁图和未确认文字只留在本次窗口中。 */
function createCardAnswers(tools){
'use strict';
const {btn,change,redraw,people,original,student,options,active,work,fail,notice,empty,source}=tools;
const E=esc,C=CardSheets,A=Assessment;
const labels={later:'待补录',written:'已转录',unclear:'看不清',covered:'遮挡',blank:'空白'};
const code=x=>x.s.id+'#'+x.i;
const cropKey=x=>x.ref&&JSON.stringify([C.key(x.ref),x.zone.box,x.record.layout.turn]);
function questions(s){
 const records=people(s),roster=studentsOf(s.cid),marked=A.marked(s.p,s.cid),list=[];
 s.p.items.forEach((q,i)=>{
  const n=Number(SchoolSheets.question(q.enNo||String(i+1)));
  if(!(n>=53&&n<=81)||['choice','multi','judge'].includes(q.type))return;
  const rows=[];
  for(const st of roster){
   const row=marked[st.id],g=row?.g[i];
   if(!row?.rv||!Number.isFinite(g))continue;
   const record=records[st.id],r=record?.reads?.[i],zone=record&&C.region(record.layout,n);
   const ref=zone&&record.refs[zone.page-1],answer=row.a[i]||'';
   const status=r&&r.answer===answer?r.status:answer?(answer==='未作答'?'blank':'written'):'later';
   rows.push({s:st,i,n,g,q,answer,status,row,record,r,zone,ref,loss:g<q.score});
  }
  if(rows.length)list.push({q,n,i,rows,loss:rows.filter(x=>x.loss).length});
 });
 return list;
}
function view(s){
 const a=s.answers??={mode:'loss',n:0,sid:'',crops:new Map(),drafts:new Map()};
 const all=questions(s);
 if(!all.length)return empty('没有可核对的手写题','先核对第 53–81 题的试卷题号和学校得分，再按题查看原答。',btn('step','返回页级核对','light','review'));
 const losses=all.flatMap(v=>v.rows.filter(x=>x.loss));
 const visible=x=>a.mode==='all'||x.loss&&(a.mode==='loss'||x.status==='later');
 const pick=all.find(x=>x.n===a.n)||[...all].sort((x,y)=>y.loss-x.loss)[0];
 a.n=pick.n;
 const rows=a.rows=pick.rows.filter(visible);
 const x=a.focus=rows.find(x=>x.s.id===a.sid)||rows[0];
 a.sid=x?.s.id||'';
 const pending=losses.filter(x=>x.status==='later');
 const done=rows.filter(x=>a.crops.has(cropKey(x))).length;
 const controls=`<div class="en-row ca-tools">
  <h2>按题核对原答</h2>
  <select class="sel" aria-label="原答范围" data-chg="caRange">${options([['loss','失分优先'],['todo','失分待补'],['all','全部得分']],a.mode)}</select>
  <select class="sel" aria-label="原答题号" data-chg="caQuestion">${options(all.map(v=>[v.n,'第 '+v.n+' 题 · '+v.rows.filter(visible).length+' 人']),a.n)}</select>
  <span class="en-small" id="caAnswerStats">失分 ${losses.length} 空 · 待补 ${pending.length} · 已关联 ${losses.filter(v=>v.record).length}</span></div>`;
 if(!x)return controls+empty('本题没有符合条件的作答','请切换题号或查看全部得分。',btn('next-question','下一题'));
 const d=a.drafts.get(code(x))||{status:x.status,answer:x.status==='written'?x.answer:''};
 const ready=x.ref&&s.books.has(x.ref.hash);
 return controls+`<div class="ca-split">
 <section class="en-card ca-answer"><div class="en-row"><h2>第 ${x.n} 题 · ${E(student(x.s))}</h2>
 <span class="en-chip">校方得分 ${x.g} / ${x.q.score}</span>${ready?btn('source','查看原页','link'):''}</div>
 <p>${E(A.question(x.q))}</p><div class="en-answer">参考答案　${E(A.fullKey(x.q)||'待补充')}</div>
 <div class="ca-cut" id="caCut">${ready?'正在裁切…':!x.record?'该生还没有已确认的答题卡。':!x.ref?'本题没有对应的原页分区，请到模板校正。':'请重新选择该生对应的原文件。'}</div>
 <p class="en-small">${ready?E(source(s,x.ref))+' · 组内第 '+x.zone.page+' 页':btn('step','去页级核对','light','review')}</p>
 <div class="ca-form"><label class="en-field"><b>原答状态</b><select class="sel" data-chg="caStatus" id="caStatus">${options(Object.entries(labels),d.status)}</select></label>
 <label class="en-field"><b>照录原笔迹</b><input class="inp" data-inp="caAnswer" id="caAnswer" value="${E(d.answer)}" maxlength="500" placeholder="保留拼写和大小写"></label></div>
 <p class="en-small">看不清或被遮挡时只记录状态。明确空白才记为未作答。补录不重新判分。</p>
 ${x.r?`<p class="en-small">上次核对 · ${E(labels[x.r.status])} · 原文件第 ${x.r.ref.page} 页
 ${x.r.answer!==x.answer?' · 答卷已另行修改':''}${btn('evidence','查看当时位置','link')}</p>`:''}
 <div class="en-row">${btn('record','确认并继续','primary','','disabled')+btn('skip','下一人')+btn('next-question','下一题','link')}</div></section>
 <section class="en-card ca-controls"><div class="en-row"><h2>本题 ${rows.length} 人</h2>${btn('batch','按页裁切','light')}</div>
 <p class="en-small" id="caCutProgress">已裁切 ${done} / ${rows.length}。每批最多 6 页，可随时停止。点击学生可单独查看。</p>
 <div class="ca-strip">${rows.map(v=>{
  const im=a.crops.get(cropKey(v));
  return btn('person',`<span>${E(student(v.s))}</span><small>${v.record?E(labels[v.status]):'待关联'}</small>${im?`<img alt="第 ${v.n} 题原答" src="${im}">`:''}`,x===v?'picked':'',v.s.id);
 }).join('')}</div>
 </section></div>`;
}
async function cut(s,x){
 const a=s.answers,k=cropKey(x);
 if(a.crops.has(k))return a.crops.get(k);
 const page=await C.canvas(s.books,x.ref,x.record.layout.turn);
 const url=C.crop(page,x.zone.box);
 a.crops.set(k,url);
 return url;
}
async function mount(s,live){
 const a=s.answers,x=a?.focus;
 if(!x)return;
 tools.scrollList('.ca-strip');
 if(!x.ref||!s.books.has(x.ref.hash))return;
 const url=await cut(s,x);
 if(!live())return;
 const im=new Image();im.alt='第 '+x.n+' 题原笔迹';im.src=url;await im.decode();
 if(!live())return;
 $('#caCut').replaceChildren(im);
 $('#caCutProgress').textContent=$('#caCutProgress').textContent.replace(/已裁切 \d+/,'已裁切 '+a.rows.filter(v=>a.crops.has(cropKey(v))).length);
 $('[data-do=ca-record]').disabled=false;
}
change('caRange',(s,el)=>{s.answers.mode=el.value;s.answers.sid='';redraw()});
change('caQuestion',(s,el)=>{s.answers.n=+el.value;s.answers.sid='';redraw()});
function draft(s){
 const a=s.answers;
 a.drafts.set(code(a.focus),{status:$('#caStatus').value,answer:$('#caAnswer').value});
}
change('caStatus',s=>draft(s));
UI.inp.caAnswer=el=>{
 if(el.value.trim())$('#caStatus').value='written';
 const s=tools.state();
 if(s&&active(s))draft(s);
};
function record(s,x){
 if(!x.ref||!s.answers.crops.has(cropKey(x))||!s.books.has(x.ref.hash))fail('请先查看原页并核对个人归属。');
 const status=$('#caStatus').value,value=$('#caAnswer').value.trim();
 if(status==='written'&&!value)fail('请照录原笔迹，或选择实际状态。');
 if(value&&status!=='written')fail('填写了文字，请选已转录或清空后再确认状态。');
 const old=A.marked(s.p,s.cid)[x.s.id];
 if(old!==x.row||old.a[x.i]!==x.answer||!old.rv||old.g[x.i]!==x.g||people(s)[x.s.id]!==x.record)
  fail('成绩或归属已变化，请重新打开本题。');
 if(A.pending(s.p,s.cid).some(d=>d.sid===x.s.id))fail('该生另有待核对答卷，请先处理。');
 const answer=status==='written'?value:status==='blank'?'未作答':'';
 if(x.answer&&!answer)fail('已有原答不能被待补状态覆盖，请到答卷核对中核实。');
 const previous=S.ew.find(q=>q.cid===s.cid&&q.origin===s.p.id+'#'+x.i)?.rows.find(v=>v.sid===x.s.id);
 if(answer&&[x.answer,previous?.wrong].some(v=>v&&v!==answer)&&
  !confirm('新内容与已有原答不一致。替换可能清除该题复查及复测，已核对原件并确认替换？'))return false;
 const saveSource=()=>{
  const at=Date.now();
  x.record.reads[x.i]={at,status,answer,no:x.n,ref:{...x.ref},page:x.zone.page,box:x.zone.box.slice(),turn:x.record.layout.turn};
  x.record.at=at;
 };
 if(answer&&answer!==x.answer){
  const d=A.reopen(s.p,s.cid,x.s.id);
  d.a[x.i]=answer;d.hash='';
  A.confirmRows(s.p,s.cid,[d],{finish:saveSource});
 }else A.commit(saveSource);
 s.answers.drafts.delete(code(x));notice('第 '+x.n+' 题 · '+student(x.s)+' 已记录「'+labels[status]+'」，原分不变。');
 return true;
}
async function action(s,op,id){
 const a=s.answers,x=a.focus;
 if(op==='next-question'){
  const list=questions(s),index=list.findIndex(item=>item.n===a.n);
  const next=[...list.slice(index+1),...list.slice(0,index+1)].find(v=>v.rows.some(row=>a.mode==='all'||row.loss&&(a.mode==='loss'||row.status==='later')));
  if(next){a.n=next.n;a.sid=''}
 }else if(op==='person')a.sid=id;
 else if(op==='source')return original(s,x.record,x.zone);
 else if(op==='evidence')return original(s,{refs:[x.r.ref],layout:{turn:x.r.turn}},{page:1,box:x.r.box});
 else if(op==='batch'){
  const part=a.rows.filter(v=>v.ref&&s.books.has(v.ref.hash)&&!a.crops.has(cropKey(v))).slice(0,6);
  if(!part.length)fail('本题没有需要继续裁切的已加载页面。未关联的请先核对原件。');
  const n=await work(s,'按页裁切第 '+a.n+' 题',part,v=>cut(s,v));
  if(!active(s))return;
  notice((s.abort?'已停止。':'')+'本批已裁切 '+n+' 页，已确认的原答会保留。');
 }else if(op==='record'||op==='skip'){
  if(op==='record'&&!record(s,x))return;
  const i=a.rows.indexOf(x);
  a.sid=a.rows[(i+1)%a.rows.length].s.id;
 }
 redraw();
}
return {view,mount,action};
}
