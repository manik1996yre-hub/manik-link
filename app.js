const $ = id => document.getElementById(id);

let peer = null;
let localStream = null;
let activeCall = null;
let incomingCall = null;

function showStatus(message) {
  $("status").textContent = message;
}

function makeID() {
  let id = localStorage.getItem("manik_link_id");

  if (!id) {
    id = String(Math.floor(10000000 + Math.random() * 90000000));
    localStorage.setItem("manik_link_id", id);
  }

  return id;
}

const myID = makeID();
$("myid").textContent = myID;

function startPeer() {
  if (!window.Peer) {
    showStatus("PeerJS লোড হয়নি। ইন্টারনেট পরীক্ষা করো।");
    return;
  }

  peer = new Peer("ml-" + myID, {
    debug: 1,
    config: {
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" }
      ]
    }
  });

  peer.on("open", () => {
    showStatus("অনলাইন! তোমার Device ID প্রস্তুত।");
  });

  peer.on("error", error => {
    showStatus("সংযোগের সমস্যা: " + error.type);
  });

  peer.on("disconnected", () => {
    showStatus("সার্ভার থেকে সংযোগ বিচ্ছিন্ন হয়েছে।");
  });

  peer.on("call", call => {
    incomingCall = call;
    $("incoming").style.display = "block";
    $("callerInfo").textContent =
      "তোমাকে একটি কল দিচ্ছে: " +
      call.peer.replace("ml-", "");
  });
}

async function getMedia(mode) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("ক্যামেরা/মাইক্রোফোন চালু করা যাচ্ছে না।");
  }

  if (!localStream) {
    localStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: mode === "video"
    });
  }

  $("localVideo").srcObject = localStream;
  return localStream;
}

function finishCall() {
  if (activeCall) {
    activeCall.close();
    activeCall = null;
  }

  if (incomingCall) {
    incomingCall.close();
    incomingCall = null;
  }

  if (localStream) {
    localStream.getTracks().forEach(track => track.stop());
    localStream = null;
  }

  $("localVideo").srcObject = null;
  $("remoteVideo").srcObject = null;
  $("incoming").style.display = "none";
  $("hangup").disabled = true;

  showStatus("কল শেষ হয়েছে।");
}

function setupCall(call) {
  activeCall = call;

  call.on("stream", stream => {
    $("remoteVideo").srcObject = stream;
    showStatus("কল সংযুক্ত হয়েছে!");
  });

  call.on("close", () => {
    activeCall = null;
    $("remoteVideo").srcObject = null;
    showStatus("অপর পক্ষ কল শেষ করেছে।");
  });

  call.on("error", error => {
    showStatus("কলের সমস্যা: " + error.message);
  });

  $("hangup").disabled = false;
}

async function makeCall(mode) {
  try {
    if (!peer || !peer.open) {
      throw new Error("সার্ভারের সঙ্গে সংযোগ হয়নি।");
    }

    const friendID = $("dial").value.trim();

    if (!/^\d{8}$/.test(friendID)) {
      throw new Error("বন্ধুর ৮ সংখ্যার ID লিখো।");
    }

    if (friendID === myID) {
      throw new Error("নিজের ID-তে কল করা যাবে না।");
    }

    const stream = await getMedia(mode);

    const call = peer.call(
      "ml-" + friendID,
      stream,
      { metadata: { mode: mode } }
    );

    if (!call) {
      throw new Error("কল শুরু করা যায়নি।");
    }

    setupCall(call);
    showStatus("কল করা হচ্ছে...");
  } catch (error) {
    showStatus("সমস্যা: " + error.message);
  }
}

$("audioCall").onclick = () => makeCall("audio");
$("videoCall").onclick = () => makeCall("video");

$("accept").onclick = async () => {
  try {
    if (!incomingCall) return;

    const mode = incomingCall.metadata?.mode || "video";
    const stream = await getMedia(mode);

    incomingCall.answer(stream);
    setupCall(incomingCall);

    $("incoming").style.display = "none";
    showStatus("কল গ্রহণ করা হয়েছে।");
  } catch (error) {
    showStatus("সমস্যা: " + error.message);
  }
};

$("reject").onclick = () => {
  if (incomingCall) {
    incomingCall.close();
    incomingCall = null;
  }

  $("incoming").style.display = "none";
  showStatus("কল প্রত্যাখ্যান করা হয়েছে।");
};

$("hangup").onclick = finishCall;

startPeer();
