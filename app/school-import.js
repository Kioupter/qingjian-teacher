/* 青笺 v2.2 · 从临时预览到原子归档。仅保留当前班级本卷最近一次有效导入的撤销信息。 */
var SchoolImport=(function(){
'use strict';
const A=Assessment,fail=s=>{throw Error(s)};
const no=(q,i)=>q.enNo||String(i+1);
function differences(p,old,d){
 const lines=[];
 if(!old)return lines;
 p.items.forEach((q,i)=>{
  const changes=[],fmt=v=>v==null||v===''?'待补':String(v);
  if(old.g[i]!==d.g[i])changes.push('得分 '+fmt(old.g[i])+' → '+fmt(d.g[i]));
  if(old.a[i]!==d.a[i])changes.push('原答 '+fmt(old.a[i])+' → '+fmt(d.a[i]));
  const a=old.p?.[i]?.join('+'),b=d.p?.[i]?.join('+');
  if(a!==b)changes.push('分项 '+fmt(a)+' → '+fmt(b));
  if(changes.length)lines.push('第 '+no(q,i)+' 题 '+changes.join('，'));
 });
 return lines;
}
function preview(score,pick,cid,p,layout){
 const mapping=SchoolScores.mapPaper(p,layout);
 const rows=SchoolPeople.join(score,pick,cid,p);
 for(const r of rows)SchoolScores.check(r,score,pick,layout,mapping,p);
 return {score,pick,cid,p,rows,mapping,owner:S,create:!S.papers.includes(p)};
}
function resolve(batch){
 const {cid,p,rows,score,pick}=batch,marked=A.marked(p,cid);
 const selected=new Set(),repeated=new Set();
 for(const r of rows)if(r.sid&&!r.errors.length){
  if(selected.has(r.sid))repeated.add(r.sid);
  selected.add(r.sid);
 }
 const pending=A.pending(p,cid);
 for(const r of rows){
  r.block=r.errors.join('；');r.d=null;r.diff=[];r.same=false;
  if(r.block||!r.sid)continue;
  if(repeated.has(r.sid)){r.block='本班同一学生被重复选择';continue}
  if(pending.some(d=>d.sid===r.sid)){r.block='此人有待核对答卷，请先处理';continue}
  if(Object.entries(marked).some(([id,x])=>id!==r.sid&&x.school?.exam===r.exam)){
   r.block='准考证号已绑定另一学生';continue;
  }
  const old=marked[r.sid],a=r.aValues.map((v,i)=>v||old?.a[i]||'');
  const d={cid,pid:p.id,sid:r.sid,id:uid('school'),a,g:r.g.slice(),src:'school',note:old?.note||'',
   school:{exam:r.exam,card:r.card,scoreRow:r.a.line,pickRow:r.b.line,scoreTab:score.name,pickTab:pick.name}};
  const parts={...r.parts};
  for(const [i,list] of Object.entries(old?.p||{}))if(!parts[i]&&old.g[i]===d.g[i])parts[i]=list;
  if(Object.keys(parts).length)d.p=parts;
  r.diff=differences(p,old,d);
  if(old&&old.school?.exam!==r.exam)r.diff.push('绑定本场准考证号 '+r.exam);
  if(old?.school&&old.school.card!==r.card)r.diff.push('更新卡面考号');
  if(old&&!old.rv)r.diff.push('重新核对归档');
  if(old?.rv&&!r.diff.length&&A.sameResult(old,d))r.same=true;
  else r.d=d;
 }
 return rows.filter(r=>r.d&&!r.skip);
}
function snapshot(p,cid,ids){
 const m=markOf(p.id,cid),take=sid=>ids.includes(sid);
 const mistakes=S.ew.filter(q=>q.cid===cid&&q.origin.startsWith(p.id+'#'))
  .map(q=>({...q,rows:q.rows.filter(r=>take(r.sid))})).filter(q=>q.rows.length);
 const receipts=(S.en2.receipts||[]).filter(v=>v.cid===cid&&take(v.sid)&&(
  v.kind==='paper'&&v.scope===p.id||v.kind==='group'&&m?.school?.groups.some(g=>g.id===v.scope)));
 const cardUpdates=ids.map(id=>m?.cards?.people[id]?.at||0);
 return deepClone({marks:ids.map(id=>m?.rows[id]||null),mistakes,receipts,
  ...(m?.coach?.rev?{coachRevision:m.coach.rev}:{}),
  ...(cardUpdates.some(Boolean)?{cardUpdates}:{})});
}
// 启动时 normMark、QJ.normalize 会补齐空字段，比较时忽略这些等价默认值。
function canonical(v){
 if(Array.isArray(v))return v.map(canonical);
 if(!v||typeof v!=='object')return v;
 return Object.fromEntries(Object.keys(v).sort().filter(k=>v[k]!==''&&v[k]!==false&&v[k]!=null)
  .map(k=>[k,canonical(v[k])]));
}
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function commit(batch){
 const {cid,p,create}=batch;
 if(batch.owner!==S||cid!==curCls()?.id||(!create&&paperById(p.id)!==p))fail('班级或试卷已更换，请重新预览。');
 const updates=resolve(batch);
 if(!updates.length)fail('没有可归档的新记录。');
 const ids=updates.map(r=>r.sid),oldMark=markOf(p.id,cid);
 const undo={ids,at:Date.now(),create,linked:p.cids.includes(cid),existed:!!oldMark,
  hadSchool:!!oldMark?.school,before:snapshot(p,cid,ids)};
 const previous=oldMark&&!oldMark.school?Corrections.roster(cid,p):[];
 const legacyRows=Object.fromEntries(previous.map(x=>[x.s.id,x.items.map(t=>t.i)]));
 A.confirmRows(p,cid,updates.map(r=>r.d),{create,finish(m){
  if(!m.school)m.school={legacy:!!previous.length,legacyRows,groups:[]};
  undo.after=snapshot(p,cid,ids);
  undo.groupIds=m.school.groups.map(g=>g.id);
  undo.paperAt=p.ut;
  m.school.undo=undo;
  S.en2.pid=p.id;S.en2.fixTask='';
 }});
 return ids.length;
}
function undo(p,cid){
 const m=markOf(p.id,cid),last=m?.school?.undo;
 if(!last)fail('这份试卷没有可撤销的批次。');
 if(m.coach?.rev!==last.after.coachRevision)fail('本批之后已有面批安排或记录，无法自动撤销，请逐人核对。');
 const {ids,before,after}=last;
 if(last.create&&S.en2.courses?.some(u=>u.clips.some(c=>c.pid===p.id)))fail('本卷已关联听力片段，请先到教材听背解除关联。');
 if(S.en2.track?.some(v=>v.cid===cid&&v.pid===p.id&&(!last.existed||v.at>=last.at)))
  fail('本卷已有后续考点核对记录，请先到跨卷跟踪撤回核对或逐人核实。');
 if(!same(snapshot(p,cid,ids),after)||m.school.groups.some(g=>!last.groupIds.includes(g.id)&&ids.some(id=>g.rows[id]))||
   A.pending(p,cid).some(d=>ids.includes(d.sid)))fail('本批之后已有改判、复核、布置或收件变更。为保留后续记录，无法自动撤销，请逐人核对。');
 if(last.create&&(Object.keys(m.cards?.people||{}).length||p.ut!==last.paperAt||p.cids.some(c=>c!==cid)||Object.keys(m.rows).some(id=>!ids.includes(id))||
  S.en2.pending.some(d=>d.pid===p.id)||S.marks.some(v=>v.pid===p.id&&v!==m)||p.pub.exam||Object.keys(p.pub.hw).length))
  fail('新建试卷已有后续使用记录，请逐人核对。');
 A.commit(()=>{
  ids.forEach((sid,i)=>{if(before.marks[i])m.rows[sid]=before.marks[i];else delete m.rows[sid]});
  for(const q of after.mistakes){
   const entry=S.ew.find(e=>e.id===q.id);
   entry.rows=entry.rows.filter(r=>!ids.includes(r.sid));
   if(!entry.rows.length)S.ew.splice(S.ew.indexOf(entry),1);
  }
  for(const q of before.mistakes){
   const entry=S.ew.find(e=>e.cid===cid&&e.origin===q.origin);
   if(entry)entry.rows.push(...q.rows);else S.ew.push(q);
  }
  Corrections.removeReceipts(v=>v.cid===cid&&ids.includes(v.sid)&&(
   v.kind==='paper'&&v.scope===p.id||v.kind==='group'&&m.school.groups.some(g=>g.id===v.scope)));
  if(before.receipts.length)(S.en2.receipts??=[]).push(...before.receipts);
  delete m.school.undo;
  if(!last.hadSchool)delete m.school;
  if(!last.existed&&!Object.keys(m.rows).length&&!m.cards)S.marks.splice(S.marks.indexOf(m),1);
  if(!last.linked&&!Object.keys(m.rows).length)p.cids=p.cids.filter(c=>c!==cid);
  if(last.create){S.papers.splice(S.papers.indexOf(p),1);S.en2.pid=''}
  else p.ut=m.ut=Date.now();
 });
 return ids.length;
}
return {preview,resolve,commit,undo,differences};
})();
