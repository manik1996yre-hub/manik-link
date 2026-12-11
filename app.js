document.addEventListener("DOMContentLoaded", function () {

  const $ = id => document.getElementById(id);

  let peer = null;
  let localStream = null;
  let activeCall = null;
  let incomingCall = null;

  function showStatus(message) {
    const status = $("status");
    if (status) status.textContent = message;
  }

  try {
    // Device ID তৈরি
    let myID = localStorage.getItem("manik_link_id");

    if (!myID || !/^\d{8}$/.test(myID)) {
      myID = String(
        Math.floor(10000000 + Math.random() * 90000000)
      );
      localStorage.setItem("manik_link_id", myID);
    }

    $("myid").textContent = myID;

    showStatus("Device ID তৈরি হয়েছে। সার্ভারে সংযোগ হচ্ছে...");

    // PeerJS পরীক্ষা
    if (typeof Peer === "undefined") {
      showStatus("PeerJS লোড হয়নি। ইন্টারনেট পরীক্ষা করো।");
      return;
    }

    // সার্ভারে সংযোগ
    peer = new Peer("ml-" + myID, {
      debug: 2,
      config: {
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" }
        ]
      }
    });

    peer.on("open", function () {
      showStatus("অনলাইন! তোমার Device ID প্রস্তুত।");
    });

    peer.on("error", function (error) {
      showStatus("সংযোগ সমস্যা: " + error.type);
    });

    peer.on("disconnected", function () {
      showStatus("সার্ভার থেকে সংযোগ বিচ্ছিন্ন।");
    });

    // Incoming call
    peer.on("call", function (call) {
      incomingCall = call;

      $("incoming").style.display = "block";

      $("callerInfo").textContent =
        "তোমাকে কল দিচ্ছে: " +
        call.peer.replace("ml-", "");
    });

    // Media চালু
    async function getMedia(mode) {
      localStream =
        await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: mode === "video"
        });

      $("localVideo").srcObject = localStream;

      return localStream;
    }

    // কল সংযুক্ত করা
    function setupCall(call) {
      activeCall = call;

      call.on("stream", function (stream) {
        $("remoteVideo").srcObject = stream;
        showStatus("কল সংযুক্ত হয়েছে!");
      });

      call.on("close", function () {
        showStatus("কল শেষ হয়েছে।");
      });

      call.on("error", function (error) {
        showStatus("কলের সমস্যা: " + error.message);
      });

      $("hangup").disabled = false;
    }

    // কল করা
    async function makeCall(mode) {
      try {
        if (!peer || !peer.open) {
          throw new Error("সার্ভারে সংযোগ হয়নি।");
        }

        const friendID = $("dial").value.trim();

        if (!/^\d{8}$/.test(friendID)) {
          throw new Error("৮ সংখ্যার Device ID লিখো।");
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

    // কল গ্রহণ
    $("accept").onclick = async function () {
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

    // কল প্রত্যাখ্যান
    $("reject").onclick = function () {
      if (incomingCall) {
        incomingCall.close();
        incomingCall = null;
      }

      $("incoming").style.display = "none";
      showStatus("কল প্রত্যাখ্যান করা হয়েছে।");
    };

    // কল কাটা
    $("hangup").onclick = function () {
      if (activeCall) activeCall.close();
      if (incomingCall) incomingCall.close();

      if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
      }

      $("localVideo").srcObject = null;
      $("remoteVideo").srcObject = null;

      activeCall = null;
      incomingCall = null;

      $("hangup").disabled = true;
      $("incoming").style.display = "none";

      showStatus("কল শেষ হয়েছে।");
    };

  } catch (error) {
    showStatus("অ্যাপের সমস্যা: " + error.message);
  }

});
