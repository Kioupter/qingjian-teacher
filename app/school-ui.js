/* 青笺 v2.2 · 英语批改台内的三步学校考试导入。 */
function createSchoolImport(host){
'use strict';
const {button,options,modal,notice,render,go,choose,student}=host;
const E=esc,B=SchoolImport,T=SchoolSheets,F=SchoolScores;
const btn=(op,t,kind='light')=>button('sc-'+op,t,kind);
const fail=s=>{throw Error(s)};
let session;
function show(state,step,body,foot){
 const steps=['选择明细表','核对题目','确认成绩'];
 modal('导入学校考试',`<div class="sc-steps">${steps.map((s,i)=>`<span class="${i===step?'current':''}">${i+1}　${s}</span>`).join('')}</div>`+body,foot);
 session=state;
 $('.en-dialog').classList.add('sc-dialog');
 UI.modalCtx.onClose=()=>{session=null};
}
function start(p,cid){
 if(!studentsOf(cid).length)fail('请先在学生名单导入本班学生。');
 const list=S.papers.filter(t=>t.items.length&&(t.enOrder||t.sub==='英语'));
 const state={owner:S,cid,books:[null,null],paper:list.includes(p)?p.id:'new',list};
 files(state);
}
function files(s){
 const list=s.list.map(p=>[p.id,p.title+' · '+p.items.length+' 题 · '+p.date]);
 show(s,0,`<p>导入到 <b>${E(clsById(s.cid).name)}</b>。两份 XLSX 只在本机读取，确认前不会改动成绩。</p>
 <label class="en-field"><b>对应试卷</b><select id="scPaper" class="sel">${options([...list,['new','新建 85 题计分表 · 130 分']],s.paper)}</select></label>
 <div class="sc-files">${['得分明细','学生答题明细'].map((t,i)=>`<section>
 <label class="en-field"><b>${t} · XLSX</b><input type="file" accept=".xlsx" class="en-file" data-chg="scFile" id="scFile${i}" data-i="${i}"></label>
 <div id="scSlot${i}"></div></section>`).join('')}</div>
 <p class="en-small">按准考证号关联，表格行序可以不同。新建计分表仅适用于前 52 题为选择题的本次 85 题结构。其他试卷请先在「试卷标注」核对题号与分值。</p>`,btn('map','核对题目 →','primary'));
 s.books.forEach((b,i)=>{if(b)slot(s,i)});
}
function slot(s,i){
 const book=s.books[i],t=book.tables[book.index];
 $('#scSlot'+i).innerHTML=`<label class="en-field"><span class="en-small">${E(book.file)}</span>
 <select data-chg="scSheet" class="sel" data-i="${i}" aria-label="${i?'填涂工作表':'得分工作表'}">
 ${options([['-1','请选择工作表'],...book.tables.map((v,n)=>[n,v.name+(v.role?' · '+v.questions.size+' 列题分或选项':v.rows.length?' · 未识别':' · 空表')])],book.index)}</select></label>
 ${t?.role?`<span class="en-chip">${t.role==='score'?'得分':'填涂'} · ${t.data.length} 行 · 表头第 ${t.header} 行</span>`:'<span class="en-small">需含准考证号、姓名、客观分和逐题列。</span>'}`;
}
UI.chg.scFile=async el=>{
 const s=session,i=+el.dataset.i,file=el.files[0];
 if(!file)return;
 const slotEl=$('#scSlot'+i);
 s.books[i]=null;slotEl.textContent='正在本机读取…';$('.en-error').textContent='';
 try{
  const tables=await T.read(file);
  if(session!==s||!el.isConnected||el.files[0]!==file)return;
  let index=T.select(tables,i?'pick':'score');
  if(index<0&&!tables.some(t=>t.role===(i?'pick':'score')))index=T.select(tables,i?'score':'pick');
  s.books[i]={tables,index,file:file.name};slot(s,i);
 }catch(e){if(el.isConnected&&el.files[0]===file)slotEl.textContent=e.message}
};
UI.chg.scSheet=el=>{
 const i=+el.dataset.i;session.books[i].index=+el.value;slot(session,i);
};
function map(s){
 if($('#scPaper'))s.paper=$('#scPaper').value;
 const tables=s.books.map(b=>b?.tables[b.index]);
 if(!tables.every(Boolean))fail('请先选择两份明细并核对工作表。');
 const score=tables.find(t=>t.role==='score'),pick=tables.find(t=>t.role==='pick');
 const layout=F.layout(score,pick),create=s.paper==='new';
 if(!s.title)s.title='英语单元练习';
 const p=create?F.template(layout,s.cid,s.title):paperById(s.paper);
 const mapping=F.mapPaper(p,layout);
 Object.assign(s,{layout,score,pick,p});
 const examples=mapping.filter(m=>['55','56','57','58','59','82','83','84','85'].includes(m.no));
 const lines=mapping.map(({q,no,col,pick:pc,parts,key})=>`<tr>
 <td>${E(no)}</td><td>${E(q.stem||'原题待补')}</td><td>${T.column(col)}${parts.length?'（分项 '+parts.map(T.column).join('、')+'）':''}</td>
 <td>${pc==null?'—':T.column(pc)}</td><td>${q.score}</td><td>${E(q.ans||key||'待补')}</td></tr>`).join('');
 const extra=layout.sample?`<div class="sc-guide">
 <b>阅读表达 82–84</b>　按原卷对应 2、2、3 分，合计列只核验。答案若写成 55–57，请按题意核对，保留原词汇题。
 <br><b>词汇 58、59</b>　同一空可用「/」列出可接受答案。<b>作文 85</b>　写字 5 分、内容 20 分。范文写“下个月”而原卷写“明年”时，以原卷为准。
 ${!create?`<details><summary>查看这些题的原文与答案</summary>${examples.map(({q,no})=>`<p>${no} · ${E(q.stem)}　${E(q.ans||'待补')}</p>`).join('')}</details>`:''}</div>`:'';
 show(s,1,`<div class="sc-facts"><strong>${score.questions.size} 列 → ${mapping.length} 题</strong><span>满分 ${paperTotal(p)}</span><span>填涂 ${pick.questions.size} 题</span></div>
 ${create?`<label class="en-field"><b>新试卷名称</b><input class="inp" id="scTitle" maxlength="96" value="${E(s.title)}"></label>
 <details><summary>补充手写题参考答案（可选）</summary><p>每行填写题号和答案，例如 58. color/colour。请先核对阅读题号。留空时仍保留学校得分。</p>
 <textarea class="ta" id="scKeys" rows="3" placeholder="58. color/colour">${E(s.keys||'')}</textarea></details>`:`<p>与《${E(p.title)}》的原题顺序关联，未转录的手写答案留作待补。要改原卷，请取消后到「试卷标注」编辑。</p>`}
 ${extra}<div class="sc-scroll sc-map"><table class="sc-table"><thead><tr><th>题号</th><th>原题</th><th>得分列</th><th>填涂列</th><th>满分</th><th>参考答案</th></tr></thead><tbody>${lines}</tbody></table></div>
 <label class="chk sc-check"><input id="scVerified" type="checkbox">已核对题号、分值和答案对应关系，确认以校方得分为准</label>`,btn('back','上一步')+btn('preview','预览成绩 →','primary'));
}
function preview(s){
 if(!$('#scVerified').checked)fail('请核对题号、分值和答案对应关系后再继续。');
 if(s.paper==='new'){
  s.title=$('#scTitle').value.trim();s.keys=$('#scKeys').value;
  const keys={};
  for(const line of s.keys.split(/\r?\n/).filter(x=>x.trim())){
   const m=line.trim().match(/^(\d+)[.．、:\s：]+\s*(.+)$/);
   if(!m||+m[1]<53||+m[1]>85||keys[+m[1]])fail('手写题答案请按 53–85 题逐行填写，不能重复。');
   keys[+m[1]]=m[2].trim();
  }
  s.p=F.template(s.layout,s.cid,s.title,keys);
 }
 s.batch=B.preview(s.score,s.pick,s.cid,s.p,s.layout);
 s.filter='all';
 show(s,2,`<p><strong>${E(clsById(s.cid).name)} · ${E(s.p.title)}</strong>　得分表「${E(s.score.name)}」与填涂表「${E(s.pick.name)}」</p>
 <div id="scStats"></div><div class="en-row sc-toolbar"><select class="sel" aria-label="预览筛选" data-chg="scFilter">${options([['all','全部学生'],['issues','待核对与异常'],['changed','有变化'],['ready','可导入']],'all')}</select>
 <span class="en-small">行号按得分表 / 填涂表显示。缺行、缺分、分数不符的记录不写入。</span></div>
 <div class="sc-scroll" id="scRows"></div><p class="en-small" id="scMissing"></p>`,
 btn('map','上一步')+btn('save','确认导入','primary'));
 draw(s);
}
function draw(s){
 const list=studentsOf(s.cid),rows=s.batch.rows,updates=B.resolve(s.batch);
 const issues=rows.filter(r=>r.block||!r.sid),same=rows.filter(r=>r.same);
 const chosen=new Set(rows.map(r=>r.sid));
 const missing=list.filter(st=>!chosen.has(st.id));
 $('#scStats').innerHTML=`<div class="sc-facts"><strong>可导入 ${updates.length} 人</strong><span>待核对 ${issues.length}</span><span>已相同 ${same.length}</span><span>更新 ${updates.filter(r=>r.diff.length).length}</span></div>`;
 const scroll=$('#scRows'),top=scroll.scrollTop;
 const display=rows.map((r,i)=>{
  if(s.filter==='issues'&&!issues.includes(r)||s.filter==='changed'&&!r.diff.length||s.filter==='ready'&&!r.d)return '';
  const attrs=`data-i="${i}"`,msg=r.block||r.warnings.join('、')||(!r.sid?'待认领':'');
  const picker=r.errors.length?'—':`<select class="sel" aria-label="第 ${i+1} 行学生归属" data-chg="scStudent" ${attrs}>
   ${options([['','暂不导入'],...list.map(t=>[t.id,student(t)])],r.sid)}</select>`;
  return `<tr><td>${r.d?`<input type="checkbox" data-chg="scPick" ${attrs} aria-label="导入第 ${i+1} 行" ${r.skip?'':'checked'}>`:''}</td>
   <td><b>${E(r.name||'姓名缺失')}</b> ${E(r.a?.cls||r.b?.cls||'')}<small>准考证 ${E(r.exam||'—')}${r.card?' · 卡面 '+E(r.card):''}</small></td>
   <td>${r.a?.line||'—'} / ${r.b?.line||'—'}</td><td>${picker}</td>
   <td>${r.total??'—'}<small>${r.obj??'—'} + ${r.sub??'—'}</small></td>
   <td>${msg?`<div class="sc-warn">${E(msg)}</div>`:''}
   ${r.diff.map(t=>`<div class="sc-warn">${E(t)}</div>`).join('')}
   ${r.same?'原样跳过':r.d?(r.skip?'跳过':r.diff.length?'核对后更新':'新增'):''}</td></tr>`;
 }).join('');
 scroll.innerHTML=display?`<table class="sc-table"><thead><tr><th>选</th><th>校方学生</th><th>原表行</th><th>本班归属</th><th>总分 / 客+主</th><th>核对结果</th></tr></thead><tbody>${display}</tbody></table>`:'<p>没有符合筛选条件的记录。</p>';
 scroll.scrollTop=top;
 $('#scMissing').textContent=missing.length?'未关联本班学生 '+missing.length+' 人 · '+missing.map(x=>student(x)).join('、'):'已关联本班全部学生。未勾选的记录不更新。';
 const save=$('[data-do="sc-save"]');save.disabled=!updates.length;
 save.textContent='确认导入 '+updates.length+' 人';
}
UI.chg.scFilter=el=>{session.filter=el.value;draw(session)};
UI.chg.scPick=el=>{session.batch.rows[+el.dataset.i].skip=!el.checked;draw(session)};
UI.chg.scStudent=el=>{
 const r=session.batch.rows[+el.dataset.i];
 if(el.value&&el.value!==r.sid&&!confirm('确认已核对准考证号、班级及姓名，将此行关联到 '+el.selectedOptions[0].text+'？')){
  el.value=r.sid;return;
 }
 r.sid=el.value;r.skip=false;draw(session);
};
function action(op,p,cid){
 if(op==='open')return start(p,cid);
 if(op==='undo'){
  const undo=markOf(p.id,cid)?.school?.undo;
  if(undo&&confirm('撤销《'+p.title+'》最近一次导入的 '+undo.ids.length+' 人？仅恢复本批成绩及关联错题。'+(undo.create?'本批新建的计分表也会移除。':''))){
   const n=B.undo(p,cid);notice('已撤销本批 '+n+' 人。');go('sheets');
  }
  return;
 }
 const s=session;
 if(!s||s.owner!==S||s.cid!==cid)fail('班级或工作区已变更，请重新选择文件。');
 if(op==='back')return files(s);
 if(op==='map')return map(s);
 if(op==='preview')return preview(s);
 if(op==='save'){
  const rows=B.resolve(s.batch);
  if(!rows.length)return;
  const changed=rows.filter(r=>r.diff.length).length;
  if(!confirm('确认归档 '+rows.length+' 人，跳过 '+(s.batch.rows.length-rows.length)+' 行？'+
    (changed?'将更新 '+changed+' 份已有记录。改判或更正已有原答可能移除相关错题及复查，空缺原答会保留。':'')+'导入不会自动布置订正。'))return;
  const n=B.commit(s.batch);
  UI.closeModal();choose(s.p);notice('已核对并导入 '+n+' 人。可按题讲评，勾选后再布置订正。');go('lesson');
 }
}
return {action};
}
