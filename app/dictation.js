/* 青笺 v2.4 · 错写来自已核对的作答。练习单与错题分离，只有登记错词才生成订正任务。 */
var Dictation=(function(){
'use strict';
const A=Assessment,C=Corrections,str=English.str,fail=message=>{throw Error(message)};
const days={mon:'周一 · 旧错与新词',wed:'周三 · 词形变化',fri:'周五 · 重复错误'};
const nextDay=()=>['mon','mon','wed','wed','fri','fri','mon'][new Date().getDay()];
function title(day){
 const date=new Date(),offset=({mon:1,wed:3,fri:5}[day]-date.getDay()+7)%7;
 date.setDate(date.getDate()+offset);
 return todayStr(date)+' '+days[day].slice(0,2)+'默写';
}
const list=x=>Array.isArray(x)?x:[];
const plans=cid=>list(S.en2.dictations).filter(x=>x.cid===cid);
const idOk=x=>typeof x==='string'&&/^[\w-]{1,100}$/.test(x);
const validWord=x=>!!x&&x.length<=120&&/[a-z]/i.test(x)&&!/[?？\r\n]|待补|待核|未选|未作答|空白|看不清|遮挡|模糊/.test(x);
function restore(o,classes){
 if(!Array.isArray(o.en2?.dictations)){
  if(o.en2&&typeof o.en2==='object')delete o.en2.dictations;
  return;
 }
 const kept=[],seen=new Set();
 for(const x of o.en2.dictations){
  const members=classes.get(x?.cid);
  if(!members||!idOk(x.id)||seen.has(x.id)||!Object.hasOwn(days,x.day)||!str(x.title)||
    !Number.isSafeInteger(x.at)||x.at<=0)continue;
  const items=[],nos=new Set();
  for(const t of list(x.items)){
   if(!Number.isSafeInteger(t?.no)||t.no<=0||nos.has(t.no)||!validWord(str(t.key)))continue;
   const sids=[...new Set(list(t.sids).filter(sid=>members.has(sid)))];
   if(!sids.length)continue;
   nos.add(t.no);
   items.push({no:t.no,stem:str(t.stem).slice(0,500),key:str(t.key),sids});
  }
  if(!items.length)continue;
  const {cid,id,at,day}=x;
  const plan={cid,id,at,day,title:str(x.title).slice(0,80),items};
  if(x.closed===true){
   plan.closed=true;
   if(idOk(x.taskId))plan.taskId=x.taskId;
  }
  kept.push(plan);seen.add(id);
 }
 o.en2.dictations=kept;
}
function remove(sid,cid){
 if(!S.en2?.dictations)return;
 S.en2.dictations=S.en2.dictations.filter(plan=>{
  if(cid)return plan.cid!==cid;
  for(const item of plan.items)item.sids=item.sids.filter(id=>id!==sid);
  plan.items=plan.items.filter(t=>t.sids.length);
  return plan.items.length;
 });
}
// 只用可见的词尾和教师标签提示可能的词形问题，不自动给出变形答案或断定错因。
function form(key,wrong,kp){
 if(/变形|词形|时态|单复数|比较级|最高级|非谓语|第三人称|分词|动名词/.test(kp))return true;
 const root=s=>s.toLowerCase().replace(/(?:ied|ies|ier|iest)$/,'y').replace(/(?:ing|ed|est|er|ly|es|s)$/,'').replace(/(.)\1$/,'$1').replace(/e$/,'');
 return root(key).length>=2&&root(key)===root(wrong)&&key.toLowerCase()!==wrong.toLowerCase();
}
function bank(cid,now=Date.now()){
 const people=new Map(studentsOf(cid).map(s=>[s.id,s])),pairs=new Map(),groups=new Map();
 let missing=0;
 for(const q of S.ew){
  if(q.cid!==cid)continue;
  const [pid,index]=q.origin.split('#'),p=pid?paperById(pid):null,raw=p?.items[index],m=p&&markOf(pid,cid);
  if(pid?raw?.type!=='blank'||!(p.enOrder||/英语|english/i.test(p.sub)):!q.taskId)continue;
  const key=str(raw?.ans||q.key),target=validWord(key)?key:'';
  const at=pid?Date.parse(p.date+'T00:00:00'):q.taskAt||Date.parse(q.date+'T00:00:00');
  for(const r of q.rows){
   const s=people.get(r.sid),row=m?.rows[r.sid];
   if(!s||pid&&(!row?.rv||!Number.isFinite(row.g[index])||!qWrong(raw,row.g[index])))continue;
   const first=str(pid?row.a[index]:r.wrong),retry=r.fix==='retry'&&r.correction?.state==='retry'?str(r.correction.answer):'';
   const token=target||'#'+q.id,pairId=JSON.stringify([token,s.id]);
   if(!pairs.has(pairId))pairs.set(pairId,{s,count:0,last:0,probe:'',probeAt:0});
   const pair=pairs.get(pairId),probe=r.fix==='pass'&&C.probe(r);
   if(probe&&r.probe.at>=pair.probeAt){pair.probe=probe;pair.probeAt=r.probe.at}
   if(!validWord(first)&&!validWord(retry))missing++;
   for(const [wrong,stamp,source] of [[first,at,'原答'],[retry,r.correction?.at,'订正仍错']]){
    if(!validWord(wrong))continue;
    const id=JSON.stringify([token,wrong]);
    if(!groups.has(id))groups.set(id,{id,token,key:target,wrong,forms:false,sources:new Set(),people:new Set()});
    const group=groups.get(id);
    group.forms||=form(target,wrong,q.kp);
    group.sources.add((q.label||q.taskTitle||'默写')+' · '+source);
    group.people.add(pair);pair.count++;pair.last=Math.max(pair.last,stamp||0);
   }
  }
 }
 for(const pair of pairs.values()){
  const passed=pair.probe==='pass'&&pair.probeAt>=pair.last;
  pair.slow=passed&&now<pair.probeAt+7*86400000;
  pair.passed=passed;
 }
 return {missing,groups:[...groups.values()].map(x=>({...x,sources:[...x.sources],people:[...x.people].sort((a,b)=>byNo(a.s,b.s))}))
  .sort((a,b)=>b.people.length-a.people.length||a.key.localeCompare(b.key)||a.wrong.localeCompare(b.wrong))};
}
function suggested(day,group,person){
 if(person.slow||person.passed&&day!=='mon')return false;
 return day==='mon'||day==='wed'&&group.forms||day==='fri'&&person.count>=2;
}
// 本轮同一目标词合并各写法涉及的学生。教师可在预览中核对提示和答案。
function draft(cid,groups,picked,extra){
 const byKey=new Map(),roster=studentsOf(cid).map(s=>s.id);
 if(!roster.length)fail('请先添加本班学生。');
 function add(token,key,stem,sids,group){
  if(!byKey.has(token))byKey.set(token,{key,stem,sids:new Set(),wrongs:[],source:''});
  const t=byKey.get(token);
  if(stem&&t.stem&&stem!==t.stem)fail('同一个词有不同提示，请先核实 '+key+'。');
  if(stem)t.stem=stem;
  if(group){t.wrongs.push(group.wrong);if(!key)t.source=group.sources[0]}
  for(const sid of sids)t.sids.add(sid);
 }
 for(const g of groups){
  const sids=g.people.map(a=>a.s.id).filter(id=>picked.get(g.id)?.has(id));
  if(sids.length)add(g.token,g.key,'',sids,g);
 }
 for(const line of extra.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)){
  const parts=line.split(/\s*(?:=>|→)\s*/),key=parts.pop().trim();
  if(!validWord(key)||parts.length>1||(parts[0]||'').length>500)fail('请逐行填写英文单词或「提示 → 答案」，每个答案不超过 120 字。');
  add(key,key,parts[0]||'',roster);
 }
 if(!byKey.size)fail('请勾选实际错写或填写要加入的词。');
 return [...byKey.values()].map((t,i)=>({...t,no:i+1,sids:[...t.sids]}));
}
function confirmPlan(cid,day,title,items){
 if(cid!==curCls()?.id||!Object.hasOwn(days,day))fail('班级或练习类型已变化，请重新预览。');
 if(!title||title.length>80||!items.length)fail('请填写本次默写名称并选择练习。');
 const roster=new Set(studentsOf(cid).map(s=>s.id)),seen=new Set();
 for(const t of items){
  if(!validWord(t.key)||t.stem.length>500||seen.has(t.key))fail('第 '+t.no+' 题答案缺失、重复或格式不正确，请核对目标词。');
  if(!t.sids.length||t.sids.some(id=>!roster.has(id)))fail('名单已变化，请重新预览。');
  seen.add(t.key);
 }
 const plan={id:uid('round'),cid,title,day,at:Date.now(),items:items.map(({no,key,stem,sids})=>({no,key,stem,sids}))};
 A.commit(()=>{(S.en2.dictations??=[]).unshift(plan)});
 return plan;
}
function register(plan,answers){
 if(!plans(curCls()?.id).includes(plan)||plan.closed)fail('练习单已登记或班级发生变化，请重新查看。');
 const items=plan.items.map(t=>({no:t.no,key:t.key,kp:plan.day==='wed'?'词形变化':'单词拼写',
  stem:t.stem||'请默写第 '+t.no+' 个单词或短语。',rows:[]}));
 for(const {no,sid,wrong} of answers){
  const item=items.find(x=>x.no===no);
  if(!item||!plan.items.find(t=>t.no===no).sids.includes(sid)||!validWord(wrong))
   fail('请对照练习单核实题号、学生和实际英文写法。');
  if(item.key.split(/[或/|]/).some(key=>A.text(key)===A.text(wrong)))
   fail('第 '+no+' 题的写法与参考答案相同，请先核实。');
  item.rows.push({sid,wrong});
 }
 if(!answers.length)fail('请先填写学生实际写错的单词。');
 return C.saveTask(plan.cid,plan.title,items,id=>{plan.closed=true;plan.taskId=id});
}
return {days,nextDay,title,plans,restore,remove,bank,suggested,draft,confirmPlan,register};
})();
