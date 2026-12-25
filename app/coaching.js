/* 青笺 v2.4 · 关注名单随班，面批安排、提纲和记录随班级试卷。 */
var Coaching=(function(){
'use strict';
const A=Assessment,fail=msg=>{throw Error(msg)};
const list=x=>Array.isArray(x)?x:[];
const validTime=n=>[3,4,5].includes(n);
const focus=cid=>(S.en2.coachFocus||[]).filter(v=>v.cid===cid).map(v=>v.sid);
const used=queue=>sum(queue.map(x=>x.min));
const defaults=()=>({criteria:[],minutes:3,spent:0,all:false,only:false,guides:[],logs:[]});

function restore(o,classes){
 if(!o.en2||typeof o.en2!=='object'||Array.isArray(o.en2)){
  for(const m of o.marks||[])delete m.coach;
  return;
 }
 const seen=new Set();
 o.en2.coachFocus=list(o.en2.coachFocus).filter(x=>{
  const id=JSON.stringify([x?.cid,x?.sid]);
  return classes.get(x?.cid)?.has(x.sid)&&!seen.has(id)&&seen.add(id);
 }).map(({cid,sid})=>({cid,sid}));
 for(const m of o.marks||[]){
  const old=m.coach;
  if(!old)continue;
  const p=o.papers.find(x=>x.id===m.pid),members=classes.get(m.cid);
  delete m.coach;
  if(!p||!members)continue;
  const valid=i=>Number.isInteger(i)&&!!p.items[i];
  const person=x=>members.has(x?.sid)&&!!m.rows[x.sid]&&validTime(x.min);
  const c=defaults();
  c.rev=English.str(old.rev).slice(0,64);
  if(validTime(old.minutes))c.minutes=old.minutes;
  c.only=old.only===true;c.all=old.all===true;
  for(const x of list(old.criteria)){
   if(!valid(x?.i)||c.criteria.some(y=>y.i===x.i))continue;
   if(x.score===null||Number.isFinite(x.score)&&x.score>=0&&x.score<p.items[x.i].score)
    c.criteria.push({i:x.i,score:x.score});
  }
  for(const x of list(old.guides)){
   if(valid(x?.i)&&!c.guides.some(y=>y.i===x.i))
    c.guides.push({i:x.i,evidence:English.str(x.evidence).slice(0,1200),ask:English.str(x.ask).slice(0,200)});
  }
  for(const x of list(old.logs)){
   if(!person(x)||!Number.isSafeInteger(x.at)||x.at<=0)continue;
   const indices=[...new Set(list(x.indices).filter(valid))];
   if(indices.length)c.logs.push({sid:x.sid,at:x.at,min:x.min,indices,note:English.str(x.note).slice(0,300)});
  }
  if(c.criteria.length&&Array.isArray(old.queue)){
   if(Number.isInteger(old.spent)&&old.spent>=0&&old.spent<=10)c.spent=old.spent;
   c.queue=[];
   for(const x of old.queue)if(person(x)&&!c.queue.some(y=>y.sid===x.sid)&&c.spent+used(c.queue)+x.min<=10)
    c.queue.push({sid:x.sid,min:x.min});
  }
  m.coach=c;
 }
}
function remove(sid,cid){
 if(S.en2?.coachFocus)S.en2.coachFocus=S.en2.coachFocus.filter(x=>cid?x.cid!==cid:x.sid!==sid);
 if(sid)for(const {coach:c} of S.marks)if(c){
  if(c.queue)c.queue=c.queue.filter(x=>x.sid!==sid);
  c.logs=c.logs.filter(x=>x.sid!==sid);
 }
}
function history(cid){
 return S.marks.filter(m=>m.cid===cid&&m.coach).flatMap(m=>m.coach.logs.map(x=>({...x,p:paperById(m.pid)})))
  .filter(x=>x.p).sort((a,b)=>b.at-a.at);
}
function build(p,cid,selection,override){
 const mark=markOf(p.id,cid),data=Reports.byQuestion(cid,p).filter(x=>x.n>x.full);
 if(!data.length)return null;
 const saved=mark.coach,plan=deepClone(override||saved||defaults()),watch=new Set(focus(cid));
 const questions=new Map(data.map(x=>[x.i,x]));
 if(selection?.length){
  plan.criteria=selection.filter(i=>questions.has(i)).map(i=>({i,score:null}));
  plan.only=plan.all=false;delete plan.queue;
 }
 if(!plan.criteria.length){
  const first=data.find(x=>x.q.type==='read'||/阅读|细节理解/.test(x.q.enType+' '+x.q.kp.join(' ')))||data[0];
  plan.criteria=[{i:first.i,score:null}];delete plan.queue;
 }
 // 按原题序关联。缺分、未核对、未命中档位的学生均不进入该题候选。
 const logs=history(cid),last=new Map(),people=new Map(),probes=new Map();
 for(const record of logs)if(!last.has(record.sid))last.set(record.sid,record);
 for(const q of S.ew)if(q.cid===cid&&q.origin.startsWith(p.id+'#')){
  const i=+q.origin.slice(p.id.length+1);
  for(const r of q.rows)if(r.fix==='pass'&&Corrections.probe(r))probes.set(i+'#'+r.sid,Corrections.probe(r));
 }
 for(const {i,score} of plan.criteria){
  const x=questions.get(i);
  if(!x)continue;
  for(const {s,g,answer} of x.rows){
   if(g>=x.q.score||score!==null&&score!==g)continue;
   if(!people.has(s.id))people.set(s.id,{s,focus:watch.has(s.id),last:last.get(s.id),hits:[]});
   people.get(s.id).hits.push({i,no:x.no,q:x.q,g,answer,probe:probes.get(i+'#'+s.id)});
  }
 }
 const count=plan.criteria.length,today=todayStr();
 const candidates=[...people.values()];
 for(const a of candidates){
  a.all=a.hits.length===count;
  a.retry=a.hits.some(h=>h.probe==='retry');
  a.passed=a.hits.every(h=>h.probe==='pass');
  a.today=!!a.last&&todayStr(new Date(a.last.at))===today;
 }
 // 优先给今天还没谈、仍有未通过题的学生留时间。同档按上次面批时间轮换。
 const ranked=candidates.filter(a=>(!plan.only||a.focus)&&(!plan.all||a.all))
  .sort((a,b)=>a.today-b.today||a.passed-b.passed||b.focus-a.focus||b.all-a.all||
    b.retry-a.retry||b.hits.length-a.hits.length||(a.last?.at||0)-(b.last?.at||0)||byNo(a.s,b.s));
 const eligible=new Map(ranked.map(a=>[a.s.id,a]));
 if(!plan.queue)plan.spent=0;
 plan.queue=plan.queue?plan.queue.filter(x=>eligible.has(x.sid)):
  ranked.slice(0,Math.floor(10/plan.minutes)).map(a=>({sid:a.s.id,min:plan.minutes}));
 return {owner:S,p,cid,mark,saved,plan,watch,logs,data,candidates,ranked,eligible};
}
function save(board,plan,watch){
 const {owner,p,cid,mark,saved}=board;
 if(owner!==S||curCls()?.id!==cid||paperById(p.id)!==p||markOf(p.id,cid)!==mark||mark.coach!==saved)
  fail('班级、试卷或面批记录已变化，请重新进入。');
 const roster=new Set(studentsOf(cid).map(s=>s.id));
 if(watch?.some(sid=>!roster.has(sid)))fail('关注名单已变化，请重新核对。');
 if(plan.queue){
  const current=build(p,cid,null,plan);
  const done=plan.logs.length>board.plan.logs.length?plan.logs[0]:null;
  if(!current||done&&(!current.eligible.has(done.sid)||!done.indices.every(i=>current.eligible.get(done.sid).hits.some(h=>h.i===i)))||
    plan.queue.some(x=>!validTime(x.min)||!current.eligible.has(x.sid))||
    new Set(plan.queue.map(x=>x.sid)).size!==plan.queue.length)fail('候选已变化，请重新排队。');
  if(plan.spent+used(plan.queue)>10)fail('总时长不能超过 10 分钟，请先缩短时长或移出一人。');
 }else plan.spent=0;
 A.commit(()=>{
  if(watch)S.en2.coachFocus=[...(S.en2.coachFocus||[]).filter(x=>x.cid!==cid),...watch.map(sid=>({cid,sid}))];
  mark.coach={...plan,rev:uid('coach')};
 });
}
return {restore,remove,build,save,used};
})();
