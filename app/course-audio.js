/* 文件与 object URL 仅在当前班级本次听力视图内有效，持久化只使用内容指纹。 */
function createCourseAudio(host){
'use strict';
const {onChange,onError}=host;
let audio,url,hash='',generation=0,timer,playing=null,loading=false;
function clearSegment(){
 clearTimeout(timer);
 playing=null;
 const hint=$('#crsPlaying');
 if(hint)hint.textContent='';
}
function pause(){
 clearSegment();
 audio?.pause();
}
function release(){
 generation++;
 loading=false;
 pause();
 if(audio){
  audio.onpause=audio.onended=audio.ontimeupdate=audio.onseeked=audio.onratechange=null;
  audio.removeAttribute('src');audio.load();audio.remove();
  URL.revokeObjectURL(url);
 }
 audio=null;url=null;hash='';
}
async function load(file){
 if(!file)return;
 if(!file.size||file.size>128*1024*1024){onError('请选择非空且不超过 128 MB 的音频。');return}
 release();
 const version=generation;
 loading=true;onChange();
 const src=URL.createObjectURL(file),player=new Audio();
 try{
  const meta=new Promise((resolve,reject)=>{
   player.onloadedmetadata=resolve;
   player.onerror=()=>reject(Error('无法读取音频，请改用浏览器支持的 MP3 或 WAV。'));
   player.preload='metadata';player.src=src;
  });
  const [digest]=await Promise.all([file.arrayBuffer().then(bytes=>crypto.subtle.digest('SHA-256',bytes)),meta]);
  if(version!==generation)return;
  if(!(player.duration>0&&Number.isFinite(player.duration)))throw Error('未读到有效时长，请更换音频。');
  player.onloadedmetadata=null;
  player.onerror=()=>{if(audio===player){pause();onError('音频播放失败，请重新选择本地文件。')}};
  player.controls=true;player.setAttribute('aria-label','本地听力原音频');
  player.onended=player.ontimeupdate=player.onseeked=player.onratechange=watch;
  player.onpause=()=>{if(!player.ended&&player.paused)clearSegment()};
  hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  url=src;audio=player;
 }catch(e){
  if(version===generation)onError(e.message||'音频读取失败。');
 }finally{
  if(src!==url)URL.revokeObjectURL(src);
  if(version===generation){loading=false;onChange()}
 }
}
function mount(){
 const box=$('#crsAudio');
 if(box&&audio)box.replaceChildren(audio);
}
function watch(){
 clearTimeout(timer);
 if(!playing||!audio)return;
 const left=playing.to-audio.currentTime;
 if(left<=0.005||audio.ended){
  if(!playing.preview&&$('#crsLoop')?.checked){
   audio.currentTime=playing.from;
   if(audio.paused)start();
   else timer=setTimeout(watch,30);
  }else{
   const end=playing.to;
   pause();audio.currentTime=end;
  }
 }else if(audio.currentTime<playing.from-.01)pause();
 else if(!audio.paused)timer=setTimeout(watch,Math.max(10,left*1000/audio.playbackRate));
}
async function start(){
 const current=playing;
 try{await audio.play();if(current===playing)watch()}
 catch(e){if(current===playing){pause();onError('无法播放，请核对本地文件后重试。')}}
}
function play(clip,preview=false){
 if(!matches(clip))throw Error('请先重选保存此片段时的原音频。');
 pause();
 playing={...clip,preview};
 audio.currentTime=clip.from;
 $('#crsPlaying').textContent='正在复听 · '+clip.title;
 start();
}
const matches=c=>!!audio&&c?.hash===hash&&c.to<=audio.duration;
const info=()=>({loading,hash,duration:audio?.duration,current:audio?.currentTime});
window.addEventListener('pagehide',release);
return {load,mount,info,play,pause,release,matches};
}
