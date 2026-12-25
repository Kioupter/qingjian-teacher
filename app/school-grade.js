/* 年级表只做临时对照。XLS 只读 BIFF8 的单元格值和公式缓存，忽略图表、格式和宏。 */
var SchoolGrade=(function(){
'use strict';
const {compact,question}=SchoolSheets;
function xls(bytes){
 const fail=()=>{throw Error('不支持此 XLS，请另存为 XLSX。')};
 if(bytes.length<512||![9,12].includes(bytes[30])||bytes[31]||bytes[32]!==6||bytes[33])fail();
 const u=cfbStream(bytes,'Workbook');
 if(!u)fail();
 const v=new DataView(u.buffer,u.byteOffset,u.byteLength);
 const short=i=>v.getUint16(i,true),long=i=>v.getUint32(i,true);
 function record(pos){
  const start=pos+4,end=start+short(pos+2);
  if(end>u.length)fail();
  return {id:short(pos),start,end};
 }
 function stringAt(i,length,wide){
  if(i+length*(wide?2:1)>u.length)fail();
  let text='';
  for(let k=0;k<length;k++)text+=String.fromCharCode(wide?short(i+k*2):u[i+k]);
  return text;
 }
 // 共享字符串可以跨 CONTINUE 记录。只有字符内容跨记录才有新的编码标志。
 function strings(rec){
  const result=[],count=long(rec.start+4);
  if(count>250000)fail();
  let i=rec.start+8;
  function next(){
   rec=record(rec.end);
   if(rec.id!==0x3c)fail();
   i=rec.start;
  }
  function byte(){if(i===rec.end)next();if(i>=rec.end)fail();return u[i++]}
  function word(){return byte()+256*byte()}
  for(let k=0;k<count;k++){
   const n=word(),flags=byte(),rich=flags&8?word():0,ext=flags&4?word()+65536*word():0;
   let wide=flags&1,text='';
   for(let j=0;j<n;j++){
    if(i===rec.end){next();wide=byte()&1}
    text+=String.fromCharCode(wide?word():byte());
   }
   result.push(text);
   let skip=rich*4+ext;
   while(skip){if(i===rec.end)next();const take=Math.min(skip,rec.end-i);i+=take;skip-=take}
  }
  return result;
 }
 const tmp=new DataView(new ArrayBuffer(8));
 function rk(i){
  const r=long(i);
  tmp.setUint32(4,r&~3,true);
  return (r&2?r>>2:tmp.getFloat64(0,true))/(r&1?100:1);
 }
 let shared=[];
 const sheets=[];
 for(let pos=0;pos+4<=u.length;){
  const rec=record(pos),{id,start:i,end}=rec;pos=end;
  if(id===0xa)break;
  if(id===0x2f)fail();
  if(id===0xfc)shared=strings(rec);
  if(id===0x85&&u[i+5]===0)sheets.push({name:stringAt(i+8,u[i+6],u[i+7]&1),pos:long(i)});
 }
 return sheets.map(({name,pos})=>{
  const rows=[];
  while(pos+4<=u.length){
   const {id,start:i,end}=record(pos);pos=end;
   if(id===0xa)break;
   if(![0xfd,0x203,0x27e,0xbd,0x204,6].includes(id))continue;
   const row=rows[short(i)]??=[],col=short(i+2);
   if(id===0xfd)row[col]=shared[long(i+6)]||'';
   if(id===0x204)row[col]=stringAt(i+9,short(i+6),u[i+8]&1);
   if(id===0x203||id===6&&short(i+12)!==65535)row[col]=v.getFloat64(i+6,true);
   if(id===0x27e)row[col]=rk(i+6);
   if(id===0xbd)for(let j=i+4,c=col;j+6<=end-2;j+=6,c++)row[c]=rk(j+2);
  }
  return {name,read:()=>rows.filter(Boolean)};
 });
}
function rate(v){
 const s=compact(v);
 if(!/^\d+(\.\d+)?%?$/.test(s))return null;
 const n=parseFloat(s);
 return n>100?null:n<=1&&!s.endsWith('%')?n*100:n;
}
function parse(sheet,items,result,conflicts){
 const rows=sheet.read(),grade=/年级|全校/.test(sheet.name)&&!/班级/.test(sheet.name);
 for(const [i,row] of rows.slice(0,20).entries()){
  const h=row.map(compact);
  const col=rx=>h.findIndex(x=>x&&rx.test(x));
  const noCol=col(/^(?:题号|小题号|小题|试题号|题目编号|试题编号|题目)$/);
  if(noCol<0)continue;
  const cap=col(/^(?:满分|分值|题分|小题满分)$/);
  let ratio=col(/(?:年级|全校).*得分率/);
  if(ratio<0&&grade)ratio=col(/^得分率/);
  if(ratio<0&&rows[i+1]){
   const j=col(/^(?:全)?年级$/);
   if(j>=0)for(let k=j;k<rows[i+1].length&&(k===j||!h[k]);k++)
    if(/^得分率/.test(compact(rows[i+1][k])))ratio=k;
  }
  const option=col(/^(?:选项|学生答案|作答|作答内容|得分区间|得分档|答案)$/);
  const amount=col(/^(?:年级|全校).*(?:人数|占比|比例)/);
  const count=amount>=0?amount:grade?col(/^(?:选择人数|作答人数|人数|占比|比例)/):-1;
  if(ratio<0&&(count<0||option<0))continue;
  let no='';
  for(const cells of rows.slice(i+1)){
   if(compact(cells[noCol])){
    no=question(cells[noCol]);
    const sub=no.match(/^82-84\(([123])\)$/);
    if(sub)no=String(81+Number(sub[1]));
   }
   if(!no||!items.has(no)||conflicts.has(no))continue;
   const max=compact(cells[cap]);
   if(max&&Number(max)!==items.get(no).q.score){conflicts.add(no);delete result[no];continue}
   const r=rate(cells[ratio]),opt=compact(cells[option]),value=compact(cells[count]);
   const detail=option>=0&&count>=0&&opt&&value&&/^\d+(\.\d+)?%?$/.test(value);
   if(!detail&&r==null)continue;
   const entry=result[no]??={details:[]};
   if(r!=null){
    if(entry.rate!=null&&Math.abs(r-entry.rate)>0.011){conflicts.add(no);delete result[no];continue}
    entry.rate=r;
   }
   if(detail){
    const t=opt+' '+(/人数/.test(h[count])?value+' 人':rate(value)==null?value:fmtNum(rate(value))+'%');
    if(!entry.details.includes(t))entry.details.push(t);
   }
  }
  break;
 }
}
async function read(files,data){
 const compare={},items=new Map(data.map(x=>[x.no,x])),conflicts=new Set();
 let failed=0;
 for(const file of files){
  try{
   const bytes=await readU8(file);
   const sheets=bytes[0]===80?xlsxSheets(bytes):xls(bytes);
   for(const sheet of sheets)parse(sheet,items,compare,conflicts);
  }catch(e){failed++}
 }
 const n=Object.keys(compare).length;
 const hint=(n?'年级对照已匹配 '+n+' 题，点击题号查看详情。':'未匹配年级数据，请核对题号和年级得分率列。')+
  (conflicts.size?'满分或得分率冲突，已跳过 '+[...conflicts].join('、')+' 题。':'')+
  (failed?'有 '+failed+' 份文件无法读取，请另存为 XLSX 后重试。':'');
 return {compare,hint};
}
return {read};
})();
