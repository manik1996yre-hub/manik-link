const $=id=>document.getElementById(id);
let pc=null, localStream=null;
const config={iceServers:[]};
function status(t){$("status").textContent=t}
async function media(){
 if(!window.isSecureContext && location.hostname!=="localhost"){throw Error("ক্যামেরা ব্যবহারের জন্য HTTPS ওয়েব ঠিকানা প্রয়োজন।")}
 if(!navigator.mediaDevices?.getUserMedia) throw Error("এই ব্রাউজারে ক্যামেরা/মাইক্রোফোন অনুমতি পাওয়া যাচ্ছে না।");
 if(!localStream) localStream=await navigator.mediaDevices.getUserMedia({audio:true,video:{facingMode:"user"}});
 $("localVideo").srcObject=localStream; return localStream;
}
function makePC(){
 if(pc) pc.close();
 pc=new RTCPeerConnection(config);
 pc.ontrack=e=>{if(e.streams[0]) $("remoteVideo").srcObject=e.streams[0]};
 pc.onconnectionstatechange=()=>status("সংযোগের অবস্থা: "+pc.connectionState);
 pc.oniceconnectionstatechange=()=>status("নেটওয়ার্ক অবস্থা: "+pc.iceConnectionState);
 if(localStream) localStream.getTracks().forEach(t=>pc.addTrack(t,localStream));
 return pc;
}
function waitIce(p){
 return new Promise(resolve=>{
  if(p.iceGatheringState==="complete") return resolve();
  const timer=setTimeout(resolve,12000);
  p.addEventListener("icegatheringstatechange",()=>{if(p.iceGatheringState==="complete"){clearTimeout(timer);resolve()}});
 });
}
$("mediaBtn").onclick=async()=>{try{await media();status("ক্যামেরা ও মাইক্রোফোন চালু হয়েছে।")}catch(e){status(e.message)}};
$("stopBtn").onclick=()=>{if(localStream){localStream.getTracks().forEach(t=>t.stop());localStream=null;$("localVideo").srcObject=null}status("ক্যামেরা/মাইক বন্ধ।")};
$("offerBtn").onclick=async()=>{try{
 await media();let p=makePC();let offer=await p.createOffer();await p.setLocalDescription(offer);status("কলের কোড প্রস্তুত হচ্ছে…");await waitIce(p);
 $("localCode").value=JSON.stringify(p.localDescription);status("কলের কোড তৈরি হয়েছে। অন্য ফোনে পাঠান।");
}catch(e){status("সমস্যা: "+e.message)}};
$("answerBtn").onclick=async()=>{try{
 await media();let remote=JSON.parse($("remoteCode").value.trim());let p=makePC();
 await p.setRemoteDescription(remote);let ans=await p.createAnswer();await p.setLocalDescription(ans);status("উত্তরের কোড তৈরি হচ্ছে…");await waitIce(p);
 $("answerCode").value=JSON.stringify(p.localDescription);status("উত্তরের কোড তৈরি হয়েছে। প্রথম ফোনে পাঠান।");
}catch(e){status("কোড/সংযোগে সমস্যা: "+e.message)}};
$("acceptBtn").onclick=async()=>{try{if(!pc)throw Error("আগে এই ফোন থেকে কলের কোড তৈরি করতে হবে।");let remote=JSON.parse($("remoteCode").value.trim());await pc.setRemoteDescription(remote);status("উত্তরের কোড গ্রহণ করা হয়েছে। সংযোগের অপেক্ষা করুন…")}catch(e){status("সমস্যা: "+e.message)}};
$("copyLocal").onclick=()=>navigator.clipboard?.writeText($("localCode").value).then(()=>status("কোড কপি হয়েছে।")).catch(()=>status("কোডটি চেপে ধরে কপি করুন।"));
$("copyAnswer").onclick=()=>navigator.clipboard?.writeText($("answerCode").value).then(()=>status("উত্তরের কোড কপি হয়েছে।")).catch(()=>status("কোডটি চেপে ধরে কপি করুন।"));
$("hangupBtn").onclick=()=>{if(pc){pc.close();pc=null}$("remoteVideo").srcObject=null;status("কল শেষ হয়েছে।")};
if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
