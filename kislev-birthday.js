/* Annual 21 Kislev greetings — ES5-compatible; both modern and old LG boards.
   Shows countdown exactly 10 seconds before 15:55 / 16:14, and celebration
   for 5 minutes each. An optional licensed audio URL can be set below.
   No copyrighted recording is bundled with this project. */
(function(w,d){
 'use strict';
 if(w.RouachKislevCelebration)return;
 var AUDIO_URL='/assets/%E2%99%AB%20Happy%20Birthday%20-%20%D7%99%D7%95%D7%9D%20%D7%94%D7%95%D7%9C%D7%93%D7%AA%20-%20-%20%D7%9C%D7%94%D7%A7%D7%AA%20%D7%A2%D7%93%D7%9F%20%E2%99%AB.mp3'; /* Uploaded birthday recording, original filename. */
 var tracks=[
  {hour:15,minute:55,name:'אליה משה',message:'מזל טוב לאליה משה!'},
  {hour:16,minute:14,name:'שילה אברהם',message:'מזל טוב לשילה אברהם!'}
 ];
 var dateSeen='',validDate=false,root=null,countText=null,nameText=null,subText=null,activePhase='',played={};
 var audio=null,lastPaint='',soundButton=null,audioStatus='';
 function pad(n){return n<10?'0'+n:String(n);}
 function todayKey(now){return now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate());}
 function isKislev(m){return m===9||m==='9'||m==='Kislev'||m==='כסלו';}
 function fromHebcal(data,date){
  if(!data||!isKislev(data.hm)||Number(data.hd)!==21)return false;
  return true;
 }
 function setHebrewDate(data,date){
  var now=new Date(),today=todayKey(now);
  /* No accidental activation by yesterday's cache or a QA simulated day. */
  if(date!==today)return;
  dateSeen=date;
  validDate=fromHebcal(data,date);
  update();
 }
 function create(){
  if(root)return;
  if(!d.body)return;
  var style=d.createElement('style');
  style.type='text/css';
  style.appendChild(d.createTextNode(
   '#rouach-birthday-overlay{position:fixed!important;top:0!important;left:0!important;width:100%!important;height:100%!important;z-index:2147483000!important;display:none;overflow:hidden;text-align:center;direction:rtl;color:#fff;background:radial-gradient(ellipse at 50% 25%,#303b88 0%,#19164d 45%,#100b28 100%);font-family:Arial,sans-serif;-webkit-box-sizing:border-box;box-sizing:border-box;}'+
   '#rouach-birthday-overlay *{-webkit-box-sizing:border-box;box-sizing:border-box;}'+
   '#rouach-birthday-overlay .rb-center{position:absolute;left:4%;width:92%;top:50%;-webkit-transform:translateY(-50%);transform:translateY(-50%);z-index:2;}'+
   '#rouach-birthday-overlay .rb-kicker{font-size:40px;font-size:clamp(24px,3vw,50px);font-weight:bold;color:#ffe4a2;text-shadow:0 2px 8px #000;}'+
   '#rouach-birthday-overlay .rb-message{font-weight:bold;font-size:100px;font-size:clamp(48px,7.2vw,140px);line-height:1.16;margin:22px 0;color:#fff6dd;text-shadow:0 4px 0 #8d4b9e,0 8px 25px #000;}'+
   '#rouach-birthday-overlay .rb-count{font-weight:bold;font-size:250px;font-size:clamp(135px,20vw,330px);line-height:1.1;color:#fff2aa;text-shadow:0 8px 32px #000;}'+
   '#rouach-birthday-overlay .rb-sub{font-size:38px;font-size:clamp(21px,2.8vw,48px);color:#ffe5bd;font-weight:bold;margin-top:18px;}'+
   '#rouach-birthday-overlay .rb-piece{position:absolute;top:-12%;height:23px;width:12px;border-radius:3px;opacity:.9;-webkit-animation:rb-fall 5s linear infinite;animation:rb-fall 5s linear infinite;}'+
   '#rouach-birthday-overlay .rb-sound{display:none;margin:16px auto 0;padding:12px 22px;font:bold 25px Arial,sans-serif;color:#19164d;background:#ffe7a1;border:3px solid #fff1c6;border-radius:9px;cursor:pointer;}' +
   '#rouach-birthday-overlay .rb-spark{position:absolute;width:10px;height:10px;border-radius:50%;box-shadow:0 0 20px #ffdf85;background:#ffefb1;-webkit-animation:rb-pulse 1.9s ease-in-out infinite;animation:rb-pulse 1.9s ease-in-out infinite;}'+
   '@-webkit-keyframes rb-fall{0%{-webkit-transform:translateY(-5vh) rotate(0deg)}100%{-webkit-transform:translateY(120vh) rotate(720deg)}}'+
   '@keyframes rb-fall{0%{transform:translateY(-5vh) rotate(0deg)}100%{transform:translateY(120vh) rotate(720deg)}}'+
   '@-webkit-keyframes rb-pulse{0%,100%{opacity:.3;-webkit-transform:scale(.6)}50%{opacity:1;-webkit-transform:scale(1.5)}}'+
   '@keyframes rb-pulse{0%,100%{opacity:.3;transform:scale(.6)}50%{opacity:1;transform:scale(1.5)}}'+
   '@media(max-width:700px){#rouach-birthday-overlay .rb-message{font-size:11vw;}#rouach-birthday-overlay .rb-count{font-size:32vw;}}'
  ));
  (d.head||d.getElementsByTagName('head')[0]).appendChild(style);
  root=d.createElement('div');root.id='rouach-birthday-overlay';root.setAttribute('dir','rtl');
  root.setAttribute('aria-live','polite');
  var center=d.createElement('div');center.className='rb-center';
  var kicker=d.createElement('div');kicker.className='rb-kicker';kicker.textContent='כ״א בכסלו · יום הולדת שמח!';
  nameText=d.createElement('div');nameText.className='rb-message';
  countText=d.createElement('div');countText.className='rb-count';
  subText=d.createElement('div');subText.className='rb-sub';
  center.appendChild(kicker);center.appendChild(nameText);center.appendChild(countText);center.appendChild(subText);
  soundButton=d.createElement('button');soundButton.className='rb-sound';soundButton.type='button';
  soundButton.textContent='נגן את שיר יום ההולדת';
  soundButton.onclick=function(){
   /* A real click is required by some LG browsers, even if autoplay was tried. */
   if(!audio)makeAudio();
   try{
    if(audio && audio.ended)audio.currentTime=0;
    var p=audio.play();
    if(p&&p['catch'])p['catch'](function(){soundButton.textContent='לא ניתן לנגן — בדוק את הקובץ או הדפדפן';});
   }catch(e){soundButton.textContent='לא ניתן לנגן — בדוק את הקובץ או הדפדפן';}
  };
  center.appendChild(soundButton);
  root.appendChild(center);
  var colors=['#ffd76d','#8ce7ff','#f78dbb','#a6ffcc','#d4b5ff','#fff'];
  for(var i=0;i<28;i++){
   var bit=d.createElement('span');bit.className='rb-piece';
   bit.style.left=((i*37+13)%100)+'%';bit.style.backgroundColor=colors[i%colors.length];
   bit.style.webkitAnimationDelay=bit.style.animationDelay=(-(i%14)*.37)+'s';
   bit.style.webkitAnimationDuration=bit.style.animationDuration=(3.7+(i%7)*.31)+'s';
   root.appendChild(bit);
  }
  for(var j=0;j<16;j++){
   var star=d.createElement('span');star.className='rb-spark';
   star.style.left=((j*43+11)%99)+'%';star.style.top=((j*29+7)%92)+'%';
   star.style.webkitAnimationDelay=star.style.animationDelay=(-(j%8)*.28)+'s';
   root.appendChild(star);
  }
  d.body.appendChild(root);
 }
 function showSoundButton(label){
  if(!soundButton)return;
  soundButton.textContent=label||'נגן את שיר יום ההולדת';
  if(activePhase.indexOf(':celebrate')>=0)soundButton.style.display='inline-block';
 }
 function makeAudio(){
  if(audio||!AUDIO_URL)return;
  audio=d.createElement('audio');
  audio.preload='auto';
  audio.src=AUDIO_URL;
  audio.loop=false; /* Exactly one play, not a loop. */
  audio.style.display='none';
  audio.onplaying=function(){
   audioStatus='playing';
   if(soundButton)soundButton.style.display='none';
  };
  audio.onerror=function(){
   audioStatus='error';
   showSoundButton('השיר לא נטען — בדוק את קובץ השמע');
  };
  audio.onended=function(){
   audioStatus='ended';
   if(soundButton)soundButton.style.display='none';
  };
  /* Connected media elements work more reliably on old TV browsers. */
  if(d.body)d.body.appendChild(audio);
  try{if(audio.load)audio.load();}catch(e){}
 }
 function playStartSound(){
  if(!AUDIO_URL)return;
  makeAudio();
  if(!audio)return;
  try{
   audio.currentTime=0;
   audioStatus='attempted';
   /* Always provide manual fallback; playing event hides it when sound starts. */
   showSoundButton('אם אין מוזיקה — לחץ לניגון');
   var p=audio.play();
   if(p&&p['catch'])p['catch'](function(){
    audioStatus='blocked';
    showSoundButton('לחץ כאן להפעלת המוזיקה');
   });
  }catch(e){
   audioStatus='blocked';
   showSoundButton('לחץ כאן להפעלת המוזיקה');
  }
 }
 function stopAudio(){
  if(soundButton)soundButton.style.display='none';
  audioStatus='';
  if(audio){try{audio.pause();audio.currentTime=0;}catch(e){}}
 }
 function display(phase,track,seconds){
  create();
  if(!root)return;
  root.style.display='block';
  if(phase==='count'){
   nameText.textContent='עוד רגע חוגגים ל'+track.name+'!';
   countText.style.display='block';countText.textContent=String(seconds);
   subText.textContent='הספירה לאחור החלה';
  }else{
   nameText.textContent=track.message;
   countText.style.display='none';countText.textContent='';
   subText.textContent='מזל טוב! שמחה, בריאות ואושר!';
   if(soundButton&&audioStatus!=='playing'&&audioStatus!=='ended')soundButton.style.display='inline-block';
  }
 }
 function update(){
  var now=new Date(),key=todayKey(now);
  if(dateSeen!==key)validDate=false;
  if(!validDate){hide();return;}
  var ms=(now.getHours()*3600+now.getMinutes()*60+now.getSeconds())*1000+now.getMilliseconds();
  var found=null,phase='',remaining=0,target=0;
  for(var i=0;i<tracks.length;i++){
   var t=tracks[i];target=(t.hour*3600+t.minute*60)*1000;
   if(ms>=target-10000&&ms<target){found=t;phase='count';remaining=Math.ceil((target-ms)/1000);break;}
   if(ms>=target&&ms<target+300000){found=t;phase='celebrate';break;}
  }
  if(!found){hide();return;}
  var phaseId=key+':'+found.hour+':'+found.minute+':'+phase;
  activePhase=phaseId;
  if(phase==='celebrate'&&!played[phaseId]){played[phaseId]=true;playStartSound();}
  var paint=phaseId+':'+remaining;
  if(lastPaint!==paint){lastPaint=paint;display(phase,found,remaining);}
 }
 function hide(){
  if(activePhase){activePhase='';lastPaint='';stopAudio();}
  if(root)root.style.display='none';
 }
 function init(){create();update();w.setInterval(update,200);}
 w.RouachKislevCelebration={setHebrewDate:setHebrewDate,check:update};
 if(d.readyState==='loading'){
  if(d.addEventListener)d.addEventListener('DOMContentLoaded',init,false);
  else if(w.attachEvent)w.attachEvent('onload',init);
 }else init();
})(window,document);
