/* 青笺 v2.5 · 教材只给出可编辑的单元索引。班级间不共享音频和抽查记录。 */
var Course=(function(){
'use strict';
const titles=['Friendship','School life','To be a good learner','Hands-on fun','Wild animals','Seasons','The natural world','Safe and sound'];
const str=English.str,list=x=>Array.isArray(x)?x:[];
const fail=message=>{throw Error(message)};
const unitNo=n=>Number.isInteger(n)&&n>=1&&n<=titles.length;
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(id);
const validDate=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const validTime=(from,to)=>Number.isFinite(from)&&Number.isFinite(to)&&from>=0&&to>from;
const validHash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const states={received:'已收待查',scheduled:'待线下补查',retry:'需再查',pass:'已通过'};
const channels={video:'微信小程序',offline:'线下'};
const accuracy={correct:'准确',errors:'有误'};
const fluency={smooth:'流利',hesitant:'有停顿'};
const last=(task,sid)=>task.records.findLast(r=>r.sid===sid);
function record(v){
 const known=(choices,key)=>typeof key==='string'&&Object.hasOwn(choices,key);
 if(!v||!known(states,v.state)||!known(channels,v.channel)||!Number.isSafeInteger(v.at)||v.at<=0)return null;
 const {sid,channel,state,at}=v;
 if(state==='received'&&channel!=='video'||state==='scheduled'&&channel!=='offline')return null;
 const r={sid,channel,state,at};
 if(state==='pass'||state==='retry'){
  if(!known(accuracy,v.accuracy)||!known(fluency,v.fluency))return null;
  r.accuracy=v.accuracy;r.fluency=v.fluency;
 }
 return r;
}
function paperIn(o,cid,pid){
 const p=o.papers.find(p=>p.id===pid);
 return Tracking.validPaper(p)&&(p.cids.includes(cid)||o.marks.some(m=>m.pid===pid&&m.cid===cid))?p:null;
}
function binding(o,cid,clip){
 const p=paperIn(o,cid,clip.pid),q=p?.items[clip.i];
 if(!q||!Number.isInteger(clip.i)||q.id!==clip.qid||str(q.enNo||clip.i+1)!==clip.no)return null;
 return {pid:p.id,i:clip.i,qid:q.id,no:clip.no};
}
function restore(o,classes){
 const seen=new Set(),ids=new Set(),out=[],nodes=new Set(o.kb.nodes.map(n=>n.id));
 for(const item of list(o.en2.courses)){
  if(!item||!classes.has(item.cid)||!unitNo(item.n))continue;
  const {cid,n}=item,key=JSON.stringify([cid,n]);
  if(seen.has(key))continue;
  seen.add(key);
  const unit={cid,n,title:str(item.title).slice(0,80)||titles[n-1],
   topics:[...new Set(list(item.topics).filter(id=>nodes.has(id)))],clips:[],tasks:[]};
  for(const v of list(item.clips)){
   if(!validId(v?.id)||ids.has(v.id)||!str(v.title)||!validTime(v.from,v.to)||!validHash(v.hash))continue;
   const {id,hash,from,to}=v;
   unit.clips.push({id,hash,from,to,title:str(v.title).slice(0,80),...binding(o,cid,v)});
   ids.add(id);
  }
  for(const t of list(item.tasks)){
   if(!validId(t?.id)||ids.has(t.id)||!str(t.title)||!validDate(t.date))continue;
   const records=list(t.records).filter(r=>classes.get(cid).has(r?.sid)).map(record).filter(Boolean);
   unit.tasks.push({id:t.id,title:str(t.title).slice(0,80),date:t.date,records});
   ids.add(t.id);
  }
  out.push(unit);
 }
 o.en2.courses=out;
}
function remove(sid,cid){
 if(!S.en2?.courses)return;
 if(cid)S.en2.courses=S.en2.courses.filter(u=>u.cid!==cid);
 else for(const u of S.en2.courses)for(const t of u.tasks)t.records=t.records.filter(r=>r.sid!==sid);
}
function unlink(c){
 delete c.pid;delete c.i;delete c.qid;delete c.no;
}
function detach(pid,cid,index){
 for(const u of S.en2?.courses||[])if(!cid||u.cid===cid){
  for(const c of u.clips)if(c.pid===pid&&(index==null||c.i===index))unlink(c);
 }
}
function units(cid){
 return titles.map((title,i)=>S.en2.courses?.find(u=>u.cid===cid&&u.n===i+1)||{cid,n:i+1,title,topics:[],clips:[],tasks:[]});
}
function change(unit,fn){
 if(unit.cid!==curCls()?.id||!unitNo(unit.n))fail('班级或单元已切换，请重新进入。');
 return Assessment.commit(()=>{
  const all=S.en2.courses??=[];
  const current=all.find(u=>u.cid===unit.cid&&u.n===unit.n);
  if(current&&current!==unit)fail('本单元已更新，请重新进入。');
  if(!current)all.push(unit);
  return fn();
 });
}
function edit(unit,title,topics){
 if(!title||title.length>80)fail('请填写不超过 80 字的单元名称。');
 const leaves=new Set(English.tree().leaves.map(n=>n.id));
 if(topics.some(id=>!leaves.has(id)))fail('知识点已变化，请重新选择。');
 change(unit,()=>{unit.title=title;unit.topics=[...new Set(topics)]});
}
function saveClip(unit,clip,duration){
 const {title,from,to,hash}=clip;
 if(!title||title.length>80)fail('请填写不超过 80 字的片段名称。');
 if(!validHash(hash)||!validTime(from,to)||!Number.isFinite(duration)||to>duration)fail('请核对起止时间。结束应晚于开始，并且不能超过音频时长。');
 const link=binding(S,unit.cid,clip);
 if(clip.pid&&!link)fail('请重新选择本班试卷和题目。');
 const index=clip.id?unit.clips.findIndex(c=>c.id===clip.id):-1;
 if(clip.id&&(index<0||unit.clips[index].hash!==hash))fail('请重新选择原音频。');
 if(unit.clips.some(c=>c.id!==clip.id&&c.hash===hash&&c.from===from&&c.to===to&&c.pid===link?.pid&&c.i===link?.i))fail('本单元已有相同片段。');
 const saved={id:clip.id||uid('clip'),title,from,to,hash,...link};
 change(unit,()=>{if(index<0)unit.clips.push(saved);else unit.clips[index]=saved});
 return saved;
}
function createTask(unit,title,date){
 if(!title||title.length>80||!validDate(date))fail('请填写背诵范围和日期，范围不超过 80 字。');
 if(unit.tasks.some(t=>t.title===title&&t.date===date))fail('同一天已登记这项背诵。');
 const task={id:uid('recite'),title,date,records:[]};
 change(unit,()=>unit.tasks.unshift(task));
 return task;
}
function check(unit,task,value){
 const r=record({...value,at:Date.now()});
 if(!r)fail('请核对渠道、抽查结论、正确性和流利度。');
 if(!unit.tasks.includes(task)||!studentsOf(unit.cid).some(s=>s.id===r.sid))fail('学生或任务已变化，请重新查看。');
 change(unit,()=>task.records.push(r));
}
function undo(unit,task,sid){
 const r=last(task,sid);
 if(!unit.tasks.includes(task)||!r)fail('没有可撤销的记录。');
 change(unit,()=>task.records.splice(task.records.indexOf(r),1));
}
function parseTime(value){
 const m=str(value).match(/^(?:(\d+):([0-5]\d(?:\.\d{1,3})?)|(\d+(?:\.\d{1,3})?))$/);
 if(!m)return NaN;
 return m[3]!=null?Number(m[3]):Number(m[1])*60+Number(m[2]);
}
function time(sec){
 const ms=Math.floor(sec*1000+1e-6),tail=String(ms%1000).padStart(3,'0').replace(/0+$/,'');
 return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+(tail?'.'+tail:'');
}
return {states,channels,accuracy,fluency,last,restore,remove,unlink,detach,units,change,edit,saveClip,createTask,check,undo,parseTime,time,binding,paperIn};
})();
