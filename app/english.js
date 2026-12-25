/* 青笺 v2.0 · 共用原知识库。名称作为题目标签，节点 ID 及别名用于归一。 */
var English = (function(){
'use strict';
const seed = {
 '词汇、短语与搭配':{
 '词义与运用':'近义词辨析|一词多义|反义词|易混词辨析|语境选词|单词拼写|词根与词缀',
 '常用短语':'动词短语|介词短语|名词短语|形容词短语|数量短语|时间表达',
 '固定搭配':'动词与介词搭配|形容词与介词搭配|固定句型|习惯用语|交际用语|动宾搭配'},
 '词性与词形变化':{
 '名词与冠词':'可数与不可数名词|名词单复数|名词所有格|不定冠词|定冠词|零冠词',
 '代词与数词':'人称代词|物主代词|反身代词|不定代词|指示代词|疑问代词|基数词与序数词|分数与百分数',
 '形容词与副词':'形容词和副词辨析|形容词比较级|形容词最高级|副词比较级与最高级|同级比较|频度副词|形容词位置',
 '动词与构词法':'系动词|助动词|情态动词|不规则动词|词性转换|动词过去式与过去分词|现在分词拼写',
 '介词与连词':'时间介词|地点与方位介词|方式介词|并列连词|从属连词'},
 '时态与语态':{
 '常用时态':'一般现在时|一般过去时|一般将来时|现在进行时|过去进行时|现在完成时|过去完成时|过去将来时',
 '时态辨析':'时间状语与时态|延续性与非延续性动词|一般过去时与现在完成时|主将从现|时态一致',
 '被动语态':'一般现在时的被动语态|一般过去时的被动语态|一般将来时的被动语态|含情态动词的被动语态|主动与被动转换'},
 '主谓一致':{
 '语法一致':'第三人称单数|主语与be动词|不定代词作主语|动名词作主语|并列主语',
 '意义一致':'集合名词作主语|时间距离与金额作主语|分数与比例作主语',
 '就近与就远':'there be句型|either…or与neither…nor|not only…but also|with等介词短语的干扰'},
 '非谓语动词':{
 '动词不定式':'不定式作宾语|不定式作宾补|不定式表目的|疑问词加不定式|不定式作定语|省略to的不定式',
 '动名词与分词':'动名词作宾语|介词后接动名词|分词作定语|分词作宾补|动名词与不定式辨析|感官动词与使役动词'},
 '从句与句法':{
 '基础句法':'基本句型与句子成分|一般疑问句|特殊疑问句|反意疑问句|感叹句|祈使句|否定句|并列句|倒装句|同义句转换',
 '宾语从句':'宾语从句引导词|宾语从句语序|宾语从句时态',
 '定语从句':'关系代词选择|先行词与关系词|关系词省略',
 '状语从句':'时间状语从句|条件状语从句|原因状语从句|让步状语从句|结果状语从句|目的状语从句|比较状语从句'},
 '完形填空':{
 '语篇线索':'上下文推断|首尾照应|词汇复现|情感态度变化|人物与情节',
 '逻辑与语言':'逻辑关系判断|完形搭配辨析|生活常识推断|语法线索|通读复核'},
 '阅读理解':{
 '信息获取':'细节理解|主旨大意|标题选择|图表与应用文|定位关键词|事实与观点',
 '理解与推断':'推理判断|词义猜测|指代判断|作者意图与态度|段落与篇章结构|长难句分析',
 '任务型阅读':'信息归纳|补全短文|阅读简答|信息匹配|摘要填空'},
 '听力':{
 '听取信息':'听辨数字与时间|听辨地点与人物|听取具体信息|听句选图|听写填空',
 '理解对话与独白':'判断说话人关系|推断场景|理解意图与态度|听力主旨|听力应答|听前预测'},
 '写作':{
 '内容与结构':'审题与要点|人称与时态选择|段落组织|衔接与过渡|观点与论据|开头与结尾',
 '语言表达':'句式多样性|英汉表达差异|拼写与标点|写作语法检查|遣词准确性',
 '常见文体':'书信与邮件|通知与邀请|看图写话|叙事与描写|说明文写作|观点类写作|演讲稿'}
};
const aliases={
 '第三人称单数':['三单','三单形式','动词第三人称单数','第三人称单数形式','动词三单','一般现在时三单'],
 '一般现在时':['一般现在时态','simple present','present simple','一般现在式'],
 '一般过去时':['simple past','past simple','一般过去时态'],'现在完成时':['present perfect'],
 '形容词比较级':['比较级','形容词的比较级'],'名词单复数':['名词复数','可数名词复数'],
 '时间介词':['时间介词辨析','介词in on at'],'动名词作宾语':['动词后接动名词','动词加ing作宾语'],
 '细节理解':['阅读细节题','细节理解题','细节题'],'主旨大意':['主旨题','主旨大意题'],
 '宾语从句语序':['宾语从句的语序','陈述语序'],'不定式表目的':['动词不定式作目的状语'],
 'there be句型':['there be','there be结构'],'词性转换':['词形转换','词类转换']
};
const str=x=>typeof x==='number'||typeof x==='string'?String(x).trim():'';
const key=x=>kbNorm(str(x).normalize('NFKC'));
const list=x=>Array.isArray(x)?x:str(x).split(/[，,、;；|·\n]+/);
function setup(s){
 if(!s.en2||typeof s.en2!=='object'||Array.isArray(s.en2))s.en2={};
 const e=s.en2;
 if(!e.seeded){
  const add=(name,pid,ord)=>{
   let n=s.kb.nodes.find(n=>n.pid===pid&&key(n.name)===key(name)&&(!n.sub||n.sub==='英语'));
   if(!n){n=kbNormNode({id:uid('en'),pid,name,ord,alias:aliases[name]||[],lv:3,sub:pid?'':'英语'});s.kb.nodes.push(n)}
   return n.id;
  };
  e.roots=Object.entries(seed).map(([name,groups],i)=>{
   const root=add(name,'',i);
   Object.entries(groups).forEach(([group,values],j)=>{
    const mid=add(group,root,j);
    values.split('|').forEach((leaf,k)=>add(leaf,mid,k));
   });
   return root;
  });
  e.seeded=true;
 }
 if(!Array.isArray(e.roots))e.roots=[];
 if(!Array.isArray(e.pending))e.pending=[];
 e.pending=e.pending.filter(x=>x&&s.classes.some(c=>c.id===x.cid)&&s.papers.some(p=>p.id===x.pid)&&Array.isArray(x.a)&&Array.isArray(x.g));
 if(!Array.isArray(s.ew))s.ew=[];
 e.schema=2;
 return e;
}
function tree(){
 const I=kbIdx(),roots=kbKids('').filter(n=>S.en2.roots.includes(n.id)||n.sub==='英语');
 const leaves=[],groups=[],lookup=new Map();
 for(const r of roots)for(const m of kbKids(r.id)){
  groups.push(m);
  for(const n of kbKids(m.id))leaves.push(n);
 }
 for(const n of leaves)lookup.set(key(n.name),n);
 for(const n of leaves)for(const a of n.alias)if(!lookup.has(key(a)))lookup.set(key(a),n);
 return {roots,groups,leaves,lookup};
}
function tags(values,strict=false,t=tree()){
 const out=new Set();
 for(let raw of list(values)){
  raw=str(raw);if(!raw)continue;
  const last=raw.split(/>|＞|→|::/).pop().trim();
  const n=t.lookup.get(key(last))||t.leaves.find(n=>n.id===raw);
  if(n)out.add(n.name);
  else if(!strict)out.add(raw);
 }
 return [...out].slice(0,6);
}
function describe(){
 const t=tree();
 return t.roots.map(r=>r.name+' → '+kbKids(r.id).map(m=>m.name+'【'+kbKids(m.id).map(n=>n.name).join('、')+'】').join('；')).join('\n');
}
function rewrite(oldName,name){
 const change=x=>key(x)===key(oldName)?name:x;
 for(const q of S.qb.concat(S.papers.flatMap(p=>p.items)))q.kp=[...new Set(q.kp.map(change))];
 for(const q of S.ew)if(list(q.kp).some(s=>key(s)===key(oldName)))q.kp=list(q.kp).map(change).join('、');
}
function edit(id,pid,name,alias){
 name=str(name).slice(0,80);
 if(!name||(pid&&/[、，,;；|·]/.test(name)))throw Error('名称不能为空或包含分隔符。');
 const old=kbNode(id),parent=kbNode(pid),depth=parent?kbIdx().depth[pid]+1:0;
 let a=[...new Set(list(alias).map(str).filter(Boolean))];
 if(old&&key(old.name)!==key(name))a.unshift(old.name);
 a=a.filter(x=>key(x)!==key(name)).slice(0,12);
 const siblings=depth===2?tree().leaves:kbKids(pid);
 const keys=[name,...a].map(key);
 if(siblings.some(n=>n.id!==id&&kbNames(n).some(x=>keys.includes(key(x)))))throw Error('已有同名知识点或别名，请直接选用。');
 if(old){
  if(depth===2)rewrite(old.name,name);
  old.name=name;old.alias=a;
 }else{
  const n=kbNormNode({id:uid('en'),pid,name,alias:a,ord:kbKids(pid).length,lv:3,sub:pid?'':'英语'});
  S.kb.nodes.push(n);if(!pid)S.en2.roots.push(n.id);
 }
 reindex();
}
function remove(id){
 const n=kbNode(id);if(!n)return;
 if(S.en2.courses?.some(u=>u.topics.includes(id)))throw Error('已有教材单元关联此知识点，请先在教材听背中解除关联。');
 if(kbKids(id).length||S.kb.cards.some(c=>c.nid===id)||S.kb.nodes.some(m=>m.pre.includes(id)))throw Error('请先移走下级节点、卡片或前置关联。');
 const names=new Set(kbNames(n).map(key)),used=a=>list(a).some(s=>names.has(key(s)));
 if(S.qb.concat(S.papers.flatMap(p=>p.items),S.ew).some(q=>used(q.kp)))throw Error('已有题目使用此知识点，请先改标。');
 S.kb.nodes=S.kb.nodes.filter(n=>n.id!==id);S.en2.roots=S.en2.roots.filter(x=>x!==id);reindex();
}
return {setup,tree,tags,edit,remove,rewrite,describe,str,key,list};
})();
