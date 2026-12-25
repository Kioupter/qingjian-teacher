/* 青笺 v2.5 · 按本班教师核对的题序和知识库节点取交集，统计均从现有记录读取。 */
var Tracking=(function(){
'use strict';
const A=Assessment,E=esc,minimum=3;
const list=a=>Array.isArray(a)?a:[];
const validPaper=p=>p&&(/英语|english/i.test(p.sub)||(!p.sub&&p.enOrder));
const no=(q,i)=>q.enNo||String(i+1);
const links=(q,t)=>English.tags(q.kp,true,t).map(k=>t.lookup.get(English.key(k))).filter(Boolean);

function restore(o){
 const seen=new Set(),nodes=new Set(o.kb.nodes.map(n=>n.id)),out=[];
 for(const entry of list(o.en2.track)){
  if(!entry||!Number.isSafeInteger(entry.at)||entry.at<=0)continue;
  const {cid,pid,at}=entry,p=o.papers.find(p=>p.id===pid),key=JSON.stringify([cid,pid]);
  if(!validPaper(p)||seen.has(key)||!o.classes.some(c=>c.id===cid)||!o.marks.some(m=>m.pid===pid&&m.cid===cid))continue;
  const items=[],used=new Set();
  for(const item of list(entry.items)){
   const i=item?.i,q=p.items[i];
   if(!Number.isInteger(i)||used.has(i)||!q||q.id!==item.qid||no(q,i)!==item.no)continue;
   const ids=[...new Set(list(item.ids).filter(id=>nodes.has(id)))].slice(0,6);
   if(ids.length){items.push({i,qid:q.id,no:no(q,i),ids});used.add(i)}
  }
  if(items.length){out.push({cid,pid,at,items});seen.add(key)}
 }
 o.en2.track=out;
}
function detach(pid,cid,index){
 const matches=v=>(!pid||v.pid===pid)&&(!cid||v.cid===cid);
 for(const v of S.en2?.track||[])if(matches(v))v.items=v.items.filter(x=>index!=null&&x.i!==index);
 if(S.en2?.track)S.en2.track=S.en2.track.filter(v=>v.items.length);
}
function candidates(cid,p,t){
 const record=S.en2.track?.find(v=>v.pid===p.id&&v.cid===cid);
 const reviewed=new Map(record?.items.map(x=>[x.i,x]));
 return p.items.map((q,i)=>{
  const saved=reviewed.get(i),nodes=links(q,t);
  const ids=saved?.qid===q.id&&saved.no===no(q,i)?nodes.filter(n=>saved.ids.includes(n.id)).map(n=>n.id):[];
  return {q,i,no:no(q,i),nodes,ids};
 });
}
function confirmTopics(cid,p,selected){
 if(!validPaper(p)||p!==paperById(p.id)||!A.verified(p,cid).length)throw Error('本卷已发生变化，请先核对答卷。');
 const items=[];
 for(const {i,q,no,nodes} of candidates(cid,p,English.tree())){
  const ids=nodes.filter(n=>selected.get(i)?.has(n.id)).map(n=>n.id);
  if(ids.length)items.push({i,qid:q.id,no,ids});
 }
 A.commit(()=>{
  detach(p.id,cid);
  if(items.length)(S.en2.track??=[]).push({cid,pid:p.id,at:Date.now(),items});
 });
}
// 一张卷一名学生的一道原题只取一次。订正草稿、旧 done 和失效的配题引用都不是结论。
function collect(cid,sid='',detail=true){
 const t=English.tree(),roster=studentsOf(cid),errors=new Map(),papers=[],topics=new Map();
 for(const q of S.ew)if(q.cid===cid&&q.origin&&q.linked)errors.set(q.origin,new Map(q.rows.map(r=>[r.sid,r])));
 const sorted=S.papers.filter(validPaper).sort((a,b)=>a.date.localeCompare(b.date)||a.ct-b.ct);
 for(const p of sorted){
  const marks=A.marked(p,cid),students=roster.filter(s=>marks[s.id]?.rv>0);
  if(!students.length)continue;
  const items=candidates(cid,p,t),verified=items.filter(x=>x.ids.length);
  papers.push({p,items,verified:verified.length,available:items.filter(x=>x.nodes.length).length});
  const people=sid?students.filter(s=>s.id===sid):students;
  for(const {q,i,no,ids} of verified){
   const rows=errors.get(p.id+'#'+i);
   for(const s of people){
    const g=marks[s.id].g[i];
    if(!Number.isFinite(g)||g<0||g>q.score||!(q.score>0))continue;
    const wrong=qWrong(q,g),r=wrong&&rows?.get(s.id);
    const fix=r?.fix==='pass'||r?.fix==='retry'?r.fix:'';
    const probe=fix==='pass'?Corrections.probe(r):'';
    const answer=detail?{s,no,g,max:q.score,wrong,fix,probe}:null;
    for(const id of ids){
     if(!topics.has(id))topics.set(id,{id,name:kbNode(id).name,byPaper:new Map()});
     const map=topics.get(id).byPaper;
     if(!map.has(p.id))map.set(p.id,{p,n:0,got:0,max:0,wrong:0,pass:0,retry:0,testPass:0,testRetry:0,rows:[]});
     const v=map.get(p.id);
     v.got+=g;v.max+=q.score;v.n++;v.wrong+=+wrong;
     v.pass+=+(fix==='pass');v.retry+=+(fix==='retry');
     v.testPass+=+(probe==='pass');v.testRetry+=+(probe==='retry');
     if(answer)v.rows.push(answer);
    }
   }
  }
 }
 const common=[...topics.values()].filter(x=>x.byPaper.size>=2);
 common.sort((a,b)=>b.byPaper.size-a.byPaper.size||a.name.localeCompare(b.name,'zh'));
 return {papers,common,roster};
}
const percent=(n,d,count)=>count>=minimum?'<b>'+Math.round(n/d*1000)/10+'%</b>':'';
function score(v){
 return percent(v.got,v.max,v.n)+'<span>'+fmtNum(v.got)+' / '+fmtNum(v.max)+' 分</span><small>'+v.n+' 次作答</small>';
}
function results(pass,retry,open,blank){
 const n=pass+retry;
 return percent(pass,n,n)+'<span>'+(n?'<em>'+pass+' 次通过</em> <em>'+retry+' 次仍错</em>':'暂无结论')+'</span>'+
  (open?'<small>'+open+' 次'+blank+'</small>':'');
}
function trend(topic){
 const data=[...topic.byPaper.values()];
 if(data.some(v=>v.n<minimum))return '';
 return Reports.trend(data);
}
function summary(cid,button,select,k){
 const {common}=collect(cid,'',false),topic=common.find(x=>x.id===k)||common[0];
 return `<section class="en-card"><div class="en-row"><h2>共同考点趋势</h2>${button('tab','跨卷跟踪 →','link','track')}</div>
 ${topic?select('focus',common.map(x=>[x.id,x.name]),topic.id,'选择趋势考点')+(trend(topic)||'<p>部分试卷不足 '+minimum+' 次作答，请在跨卷跟踪中查看分数和次数。</p>'):'<p>先到「跨卷跟踪」核对至少两份试卷的共同考点。</p>'}
 <p class="en-small">按本班考试日期排列，仅读取各卷已核实的同一考点。</p></section>`;
}
return {restore,detach,collect,confirmTopics,summary,score,results,trend,minimum,validPaper,links};
})();

function createTrackingPanel(host){
'use strict';
const {button,student,options,modal,notice,render,empty}=host,T=Tracking,E=esc;
const btn=(op,label,kind='light',id='')=>button('tr-'+op,label,kind,id);
let state;
function view(cid){
 if(state?.owner!==S||state.cid!==cid)state={owner:S,cid,sid:'',topic:''};
 if(!studentsOf(cid).some(s=>s.id===state.sid))state.sid='';
 const {papers,common,roster}=state.data=T.collect(cid,state.sid);
 if(!papers.length)return empty('还没有核对过的英语答卷','先归档本班答卷，再核实每份试卷的考点。',button('tab','去答卷核对','primary','sheets'));
 const topic=state.active=common.find(x=>x.id===state.topic)||common[0];
 const chart=topic&&T.trend(topic);
 const body=topic?`<div class="en-row"><h2>共同考点</h2><select data-chg="trTopic" class="sel" aria-label="共同考点">${options(common.map(k=>[k.id,k.name+' · '+k.byPaper.size+' 卷']),topic.id)}</select></div>
 <div class="tr-table"><div class="tr-row tr-head"><span>考试日期 / 试卷</span><span>原考得分</span><span>订正通过</span><span>独立复测</span></div>
 ${[...topic.byPaper.values()].map(v=>`<div class="tr-row" data-track-paper="${E(v.p.id)}">
 <div><small>${E(v.p.date)}</small><strong>${E(v.p.title)}</strong>${btn('detail','逐题明细','link',v.p.id)}</div>
 <div data-for="原考得分">${T.score(v)}</div>
 <div data-for="订正通过">${T.results(v.pass,v.retry,v.wrong-v.pass-v.retry,'未核实')}</div>
 <div data-for="独立复测">${T.results(v.testPass,v.testRetry,v.pass-v.testPass-v.testRetry,'待复测')}</div></div>`).join('')}</div>
 <p class="en-small">原考按实得分和满分计算。订正与复测各按通过和仍错的次数计算，待核实和未复测不作失败。每项不足 ${T.minimum} 次时只列分数或次数。</p>
 ${chart?'<h3>原考得分率</h3>'+chart:''}`:`<h2>还没有可比较的共同考点</h2><p>${state.sid?'这名学生在同一考点上还没有两份可比较的答卷。可切回全班，或补充核对。':papers.length<2?'本班仅有一份已核对的英语试卷，可先核实这份卷子的考点。':'在下方至少选两份试卷，核实题干与知识点的对应关系。只有勾选并保存的共同考点才参与比较。'}</p>`;
 return `<section id="trRoot"><div class="en-row en-toolbar"><h2>跨卷跟踪</h2><span class="en-small">${papers.length} 份试卷 · ${common.length} 个共同考点</span><div class="en-grow"></div>
 <select class="sel" data-chg="trStudent" aria-label="跟踪学生">${options([['','全班'],...roster.map(s=>[s.id,student(s)])],state.sid)}</select></div>
 <div class="en-card">${body}</div>
 <div class="en-card"><div class="en-row"><h2>核对每卷考点</h2><span class="en-small">按本班已归档答卷列出，考点以知识点树为准</span></div>
 ${papers.slice().reverse().map(({p,verified,available})=>`<div class="en-row tr-paper"><div class="en-grow"><b>${E(p.title)}</b><small>${E(p.date)} · ${p.items.length} 题</small></div>
 <span class="en-small">已核对 ${verified} / ${available} 道有标注的题</span>
 ${button('locate','查看标注','link',p.id,'data-index="0"')}${btn('review','核对考点',verified?'light':'primary',p.id)}</div>`).join('')}</div></section>`;
}
function detail(id){
 const v=state.active.byPaper.get(id);
 modal('逐题明细 · '+E(state.active.name),`<p>${E(v.p.title)}　${E(v.p.date)}</p>
 <div class="sc-scroll"><table class="sc-table tr-detail"><thead><tr><th>学生</th><th>题号</th><th>原考</th><th>订正</th><th>复测</th></tr></thead><tbody>
 ${v.rows.map(({s,no,g,max,wrong,fix,probe})=>`<tr><td>${E(student(s))}</td><td>${E(no)}</td><td>${g} / ${max}</td><td>${!wrong?'—':fix==='pass'?'通过':fix==='retry'?'仍错':'未核实'}</td><td>${probe==='pass'?'通过':probe==='retry'?'仍错':fix==='pass'?'未复测':'—'}</td></tr>`).join('')}</tbody></table></div>
 <p class="en-small">未判错的原题无需订正。只列出教师确认的结论和当前配题的独立复测。</p>`,'');
}
function review(id){
 const {p,items}=state.data.papers.find(x=>x.p.id===id);
 modal('核对考点 · '+E(p.title),`<p>对照原题勾选本班可用于跨卷比较的考点。取消勾选并保存即可撤回。缺少考点请先到「试卷标注」补充。</p>
 <div class="en-row">${btn('all','全选已标注考点','link')}${btn('none','清空选择','link')}</div>
 <div id="trReview">${items.map(({q,i,no,nodes,ids})=>`<div class="en-rev"><b>第 ${E(no)} 题</b>　${E(q.stem||'请对照原卷')}
 <div>${nodes.map(n=>`<label class="en-pick"><input type="checkbox" data-i="${i}" value="${E(n.id)}" ${ids.includes(n.id)?'checked':''}>${E(n.name)}</label>`).join('')||'<small>暂无可用标注</small>'}</div></div>`).join('')}</div>`,btn('save','确认保存','primary',id));
}
function action(op,id,cid){
 if(state?.owner!==S||state.cid!==cid)throw Error('班级已变化，请重新核对。');
 if(op==='review')review(id);
 if(op==='detail')detail(id);
 if(op==='all'||op==='none')$$('#trReview input').forEach(el=>el.checked=op==='all');
 if(op==='save'){
  const selected=new Map();
  for(const el of $$('#trReview input:checked')){
   const i=+el.dataset.i;
   if(!selected.has(i))selected.set(i,new Set());
   selected.get(i).add(el.value);
  }
  T.confirmTopics(cid,state.data.papers.find(x=>x.p.id===id)?.p,selected);
  UI.closeModal();notice('已保存本卷 '+selected.size+' 道题的考点核对结果。');render();
 }
}
UI.chg.trStudent=el=>{state.sid=el.value;notice('');render()};
UI.chg.trTopic=el=>{state.topic=el.value;notice('');render()};
return {view,action};
}
