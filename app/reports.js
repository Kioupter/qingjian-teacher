/* 青笺 v2.0 · 直接从核对结果计算，避免存下多份统计快照。 */
var Reports=(function(){
'use strict';
const E=esc,A=Assessment,rate=(n,d)=>d?Math.round(100*n/d)+'%':'—';
// 整班讲评包含满分答卷。未转录和明确未选是两种不同的原答状态。
function byQuestion(cid,p){
 const marked=A.marked(p,cid),students=A.verified(p,cid);
 return p.items.map((q,i)=>{
  const rows=[],answers=new Map(),choice=['choice','multi'].includes(q.type);
  let got=0,zero=0,full=0,wrong=0,missing=0;
  for(const s of students){
   const r=marked[s.id],g=r.g[i];
   if(!Number.isFinite(g))continue;
   const answer=English.str(r.a[i]).trim(),mistake=qWrong(q,g);
   got+=g;zero+=+(g===0);full+=+(g===q.score);wrong+=+mistake;
   if(!answer)missing++;
   else if(choice)answers.set(answer,(answers.get(answer)||0)+1);
   rows.push({s,g,answer,mistake,parts:r.p?.[i]});
  }
  const n=rows.length;
  return {q,i,no:q.enNo||String(i+1),n,rows,answers,choice,zero,full,partial:n-zero-full,
   missing,wrong,rate:n&&q.score?100*got/(q.score*n):null};
 });
}
function aggregate(cid,pid=''){
 const t=English.tree(),roster=studentsOf(cid);
 const people=new Map(roster.map(s=>[s.id,new Map()])),topics=new Map(),hot=[];
 const totals={n:0,wrong:0,pass:0,retry:0};
 const fixes=new Map();
 for(const q of S.ew)if(q.cid===cid&&q.origin)for(const r of q.rows)fixes.set(q.origin+':'+r.sid,r.fix);
 function add(m,k,q,g,w){
  if(!m.has(k))m.set(k,{k,got:0,max:0,n:0,wrong:0});
  const x=m.get(k);x.got+=g;x.max+=q.score;x.n++;x.wrong+=+w;
 }
 for(const p of S.papers.filter(p=>!p.sub||/英语|english/i.test(p.sub)||p.enOrder||p.id===pid).sort((a,b)=>a.date.localeCompare(b.date)||a.ct-b.ct)){
  if(pid&&p.id!==pid)continue;
  const rows=A.marked(p,cid);
  p.items.forEach((q,i)=>{
   const keys=English.tags(q.kp,false,t), item={p,q,i,n:0,wrong:0,answers:new Map()};
   for(const [sid,r] of Object.entries(rows)){
    if(!r.rv||!people.has(sid)||!Number.isFinite(r.g[i]))continue;
    const g=r.g[i],w=qWrong(q,g);
    for(const k of keys){add(people.get(sid),k,q,g,w);add(topics,k,q,g,w)}
    totals.n++;item.n++;
    if(w){
     totals.wrong++;item.wrong++;
     const ans=r.a[i]||'未记录';item.answers.set(ans,(item.answers.get(ans)||0)+1);
     const fix=fixes.get(p.id+'#'+i+':'+sid);if(fix==='pass'||fix==='retry')totals[fix]++;
    }
   }
   if(item.wrong)hot.push(item);
  });
 }
 const weak=rows=>[...rows.values()].sort((x,y)=>x.got/x.max-y.got/y.max||y.n-x.n);
 return {people,topics:weak(topics),totals,hot:hot.sort((a,b)=>b.wrong-a.wrong||b.wrong/b.n-a.wrong/a.n),weak,roster};
}
function heat(x){
 if(!x)return '<td class="na">—</td>';
 const r=x.got/x.max;
 return `<td class="h${r>=.9?4:r>=.75?3:r>=.6?2:r>=.4?1:0}" title="${fmtNum(x.got)} / ${fmtNum(x.max)} 分 · ${x.n} 次">${rate(x.got,x.max)}</td>`;
}
const bar=(label,num,cap,c='')=>`<div class="en-bar"><span>${E(label)}</span><div><i class="${c}" style="width:${100*num/(cap||1)}%"></i></div><b>${rate(num,cap)}</b></div>`;
function trend(data){
 if(!data.length)return '<p>该考点暂无记录。</p>';
 const w=Math.max(390,data.length*102),x=i=>data.length===1?w/2:54+i*(w-104)/(data.length-1),y=r=>136-r*103;
 const pts=data.map(({p,got,max},i)=>{const r=got/max;return {p,r,x:x(i),y:y(r)}});
 return `<div class="en-over"><svg viewBox="0 0 ${w} 177" style="min-width:${w}px;width:100%;max-height:235px" role="img" aria-label="按试卷日期排列的掌握趋势">
 ${[0,.5,1].map(r=>`<path d="M24 ${y(r)}H${w-20}" stroke="var(--line)" stroke-dasharray="4 4"/>`).join('')}
 <polyline points="${pts.map(t=>t.x+','+t.y).join(' ')}" fill="none" stroke="var(--brand)" stroke-width="2.8" stroke-linejoin="round"/>
 ${pts.map(({p,r,x,y})=>`<g fill="var(--ink2)" text-anchor="middle" font-size="12"><title>${E(p.title+' · '+p.date)}</title><circle cx="${x}" cy="${y}" r="5.5" fill="var(--brand)" stroke="white" stroke-width="2"/><text x="${x}" y="${y-12}" font-weight="700">${Math.round(r*1000)/10}%</text><text x="${x}" y="155">${E(p.date.slice(5))}</text><text x="${x}" y="172">${E(p.title.slice(0,8))}</text></g>`).join('')}</svg></div>`;
}
function analytics(ctx){
 const {cid,pid,sid,k,select,button}=ctx;
 const {people,topics,totals:t,hot,weak,roster}=aggregate(cid,pid);
 if(!t.n)return `<div class="en-card en-empty"><h2>还没有核对过的答卷</h2><p>核对后自动计算掌握率。未批改和缺考的同学不会按零分计入。</p>${button('toReview','去核对答卷','primary')}</div>`;
 const me=people.has(sid)?sid:roster.find(s=>people.get(s.id).size)?.id||roster[0].id;
 const mine=weak(people.get(me)),repeat=mine.filter(v=>v.wrong>=2).sort((a,b)=>b.wrong-a.wrong);
 const before=t.n-t.wrong;
 return `<div class="en-grid">
 <section class="en-card en-span">
 <div class="en-row"><h2>班级掌握率热力图</h2><span class="en-small">每个知识点的实得分 ÷ 满分</span><div class="en-grow"></div><div class="en-scale">低 <i></i><i></i><i></i><i></i><i></i> 高</div></div>
 ${topics.length?`<div class="en-over en-heat"><table><thead><tr><th>知识点</th><th>班级</th>${roster.map(s=>`<th title="${E(s.no)}">${E(s.name)}</th>`).join('')}</tr></thead><tbody>${topics.map(x=>`<tr><th>${E(x.k)}</th>${heat(x)}${roster.map(s=>heat(people.get(s.id).get(x.k))).join('')}</tr>`).join('')}</tbody></table></div>`:'请先为题目标注知识点。'}
 <p class="en-small">横向滚动查看全班。悬停看分数与次数，横线表示没有记录。多考点题分别计入各考点。</p></section>
 <section class="en-card"><div class="en-row"><h2>个人薄弱知识点</h2>${select('sid',roster.map(s=>[s.id,(s.no||'')+' '+s.name]),me,'选择学生')}</div>
 <div class="en-ranks">${mine.map(x=>bar(x.k+' · '+x.n+'次',x.got,x.max,x.got/x.max<.6?'warn':'')).join('')||'该生暂无考点记录'}</div>
 <h3>重复犯错</h3>${repeat.map(x=>`<span class="en-chip warm">${E(x.k)}　${x.wrong} 次</span>`).join('')||'<p class="en-small">当前范围内没有同一考点错两次以上的记录。</p>'}
 <div class="en-row">${button('notebook','查看个人错题本 →','link',me)}</div></section>
 ${Tracking.summary(cid,button,select,k)}
 <section class="en-card"><h2>高频错题</h2><div class="en-ranks">${hot.map(({p,q,i,n,wrong,answers})=>`<button class="en-hot" data-act="en" data-do="locate" data-id="${E(p.id)}" data-index="${i}"><span><b>${E(p.title)} · ${E(q.enNo||i+1)}</b>　${E(q.stem.slice(0,46))}<small>常见作答　${E([...answers].sort((a,b)=>b[1]-a[1])[0][0].slice(0,48))}</small></span><strong>${wrong} / ${n} 人</strong></button>`).join('')||'暂无错题'}</div></section>
 <section class="en-card"><h2>订正前后正确率</h2>${bar('原始作答',before,t.n,'muted')}${bar('订正后',before+t.pass,t.n)}
 <div class="en-row"><span class="en-chip">复查通过 ${t.pass}</span><span class="en-chip warm">仍错 ${t.retry}</span><span class="en-chip pale">未核实 ${t.wrong-t.pass-t.retry}</span></div>
 <p class="en-small">共 ${t.n} 次已判分作答。客观题须满分，主观题按原规则得分达 60% 算对。仅复查通过才增加正确数，未复查保留原判。原始掌握率不改写。</p></section>
 </div>`;
}
function records(cid,pid,sid=''){
 const rows=[];
 for(const q of S.ew){
  if(q.cid!==cid||(pid&&!q.origin.startsWith(pid+'#')))continue;
  for(const r of q.rows)if(!sid||sid===r.sid){
   if(q.linked&&!markOf(q.origin.split('#')[0],cid)?.rows[r.sid]?.rv)continue;
   rows.push({q,r,pair:QJ.getSet(r)});
  }
 }
 return rows;
}
function generationPlan(records){
 const groups=new Map(),blocked=[];
 for(const {q,r,pair} of records){
  if(pair)continue;
  if(!q.kp||!q.key||!q.stem||/待补充|待核对/.test(q.stem+q.key+q.kp)){blocked.push(q);continue}
  const k=QJ.pairKey(q,r);
  if(!groups.has(k))groups.set(k,{q,r,cache:QJ.cached(q,r),targets:[]});
  groups.get(k).targets.push([q.id,r.sid]);
 }
 return {groups:[...groups.values()],blocked};
}
async function generate(groups,signal,tick){
 let count=0;
 for(const {q,r,cache,targets} of groups){
  if(signal.aborted)throw Error('已停止。已完成的练习保留在错题本。');
  tick('正在配题　'+(++count)+' / '+groups.length+(cache?' · 复用已有练习':''));
  const template=QJ.template(q,r);
  const result=cache||await A.ask(template[0].content+'\n'+template[1].content,{},[],x=>QJ.validatePair(x,q.stem),signal,5200);
  QJ.protect(result,q,r);
  const next=deepClone(S.ew),ref=uid('ewset');
  for(const [qid,sid] of targets){
   const row=next.find(o=>o.id===qid)?.rows.find(o=>o.sid===sid);
   if(!row)throw Error('错题记录已改变。');
   row.ref=ref;row.review=false;
  }
  await QJ.persist(next,{[ref]:JSON.stringify(result)});
 }
}
function documents(cid,pid,sid,teacher){
 const c=clsById(cid),all=records(cid,pid),p=paperById(pid);
 const practice=studentsOf(cid).filter(s=>!sid||s.id===sid).map(s=>{
  const rows=all.filter(x=>x.r.sid===s.id);
  const work=rows.map(({q,r,pair})=>({kp:q.kp,label:q.label,cause:r.cause,review:r.review,pair}));
  if(work.some(v=>!v.pair))throw Error('还有错题未配齐练习，请先补充题干、答案和考点或手动配题。');
  if(!work.length){
   // 无错题时用同班公共练习，剥离原学生的诊断与作答。
   const pool=all.filter(x=>x.pair?.en2&&!x.pair.manual).sort((a,b)=>b.q.rows.length-a.q.rows.length);
   if(pool.length){
    const x=pool[0];work.push({kp:x.q.kp,label:'班级共练',review:x.r.review,pair:{items:x.pair.items,why:'当前范围无个人错题，选取班级高频考点共练。'}});
   }else{
    const qs=(p?p.items:S.papers.filter(z=>z.cids.includes(cid)&&z.sub==='英语').flatMap(z=>z.items)).filter(q=>q.stem&&q.ans&&q.ana&&!q.img).slice(0,2);
    if(!qs.length)throw Error('部分学生没有错题，且本卷缺少解析。请先给共练题补充答案和解析，或指定学生导出。');
    work.push({kp:'回顾练习',label:'原卷复习',review:true,pair:{why:'暂无个人错题，复习本班试题。',items:qs.map(q=>({text:A.question(q),answer:A.fullKey(q),explain:q.ana}))}});
   }
  }
  return {cls:c.name,student:((s.no||'')+' '+s.name).trim(),work,kind:'practice',teacher,day:todayStr()};
 });
 if(!practice.length)throw Error('请先导入学生名单。');
 return practice;
}
function output(docs,kind,individual=false){
 const clean=s=>s.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,90);
 const suffix=docs[0].teacher?'教师答案解析':'学生无答案';
 if(kind==='print'){
  const body=docs.map(doc=>`<article><small>青笺　/　ENGLISH　/　${doc.day}</small><h1>英语 · 举一反三</h1><h3>${E(doc.cls)}　${E(doc.student)}　·　${suffix}</h3>
  ${doc.work.map((q,i)=>`<h4>${i+1}　${E(q.kp)}　${E(q.label)}</h4>${q.pair.items.map((v,j)=>`<div class="pr"><b>${j?'情境迁移':'基础巩固'}</b>　${E(v.text)}<p>答题　_____________________________________________________</p></div>`).join('')}`).join('')}
  ${doc.teacher?`<div class="key"><h2>${E(doc.student)}　·　参考答案与解析</h2>${doc.work.map((q,i)=>`<h4>${i+1}　${E(q.kp)} ${q.review?'':'· 待核对'}</h4>${E(q.pair.why)}${q.pair.items.map((v,j)=>`<p>${i+1}.${j+1}　<b>${E(v.answer)}</b>　${E(v.explain)}</p>`).join('')}`).join('')}</div>`:''}</article>`).join('');
  printDoc('青笺 · '+suffix,'<style>@page{size:A4;margin:17mm}body{font:12pt/1.7 Arial,"Microsoft YaHei";color:#142825}article+article,.key{break-before:page}h4{break-after:avoid}h3{border-bottom:1px solid}h4,small{color:#14695b}.pr{white-space:pre-wrap;break-inside:avoid}p{overflow-wrap:anywhere}</style>'+body);return;
 }
 const files=docs.map((v,i)=>({name:String(i+1).padStart(2,'0')+'-'+clean(v.student)+'-'+suffix+'.docx',data:QJWord.doc(v)}));
 if(individual)downloadFile(files[0].name,files[0].data,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
 else downloadFile(clean(docs[0].cls)+'-'+suffix+'-'+todayStr()+'.zip',QJWord.zip(files),'application/zip');
}
return {byQuestion,aggregate,analytics,trend,records,documents,output,generationPlan,generate};
})();
