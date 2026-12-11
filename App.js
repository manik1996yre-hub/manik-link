(() => {
  const $ = id => document.getElementById(id);
  const status = s => $('status').textContent = s;

  const randomId = () =>
    String(Math.floor(10000000 + Math.random() * 90000000));

  let numericId = localStorage.getItem('manik_link_id');

  if (!/^\d{8}$/.test(numericId || '')) {
    numericId = randomId();
    localStorage.setItem('manik_link_id', numericId);
  }

  $('myid').textContent = numericId;

  let peer = null;
  let activeCall = null;
  let pendingCall = null;
  let localStream = null;

  const peerName = id => 'ml-' + id;

  function clearMedia() {
    if (activeCall) {
      try {
        activeCall.close();
      } catch (e) {}
    }

    activeCall = null;

    if (localStream) {
      localStream.getTracks().forEach(t => t.stop());
      localStream = null;
    }

    $('localVideo').srcObject = null;
    $('remoteVideo').srcObject = null;
    $('hangup').disabled = true;
  }

  async function getMedia(video) {
    return navigator.mediaDevices.getUserMedia({
      audio: true,
      video: video ? { facingMode: 'user' } : false
    });
  }

  function setupCall(call, stream) {
    activeCall = call;
    $('hangup').disabled = false;
    $('incoming').style.display = 'none';
    $('localVideo').srcObject = stream;

    call.on('stream', remote => {
      $('remoteVideo').srcObject = remote;
    });

    call.on('close', () => {
      status('কল শেষ হয়েছে।');
      clearMedia();
    });

    call.on('error', err => {
      status('কলের সমস্যা: ' + err.message);
      clearMedia();
    });

    status('কল সংযুক্ত হচ্ছে…');
  }

  async function startCall(video) {
    if (!peer || peer.destroyed || !peer.open) {
      status('সার্ভারে এখনো সংযোগ হয়নি। একটু অপেক্ষা করো।');
      return;
    }

    const target = $('dial').value.replace(/\D/g, '');

    if (!/^\d{8}$/.test(target)) {
      status('বন্ধুর ৮ সংখ্যার ID লিখো।');
      return;
    }

    if (target === numericId) {
      status('নিজের ID-তে কল করা যাবে না।');
      return;
    }

    try {
      clearMedia();

      localStream = await getMedia(video);
      $('localVideo').srcObject = localStream;

      const call = peer.call(
        peerName(target),
        localStream,
        {
          metadata: {
            type: video ? 'video' : 'audio'
          }
        }
      );

      if (!call) {
        status('কল শুরু করা যায়নি।');
        return;
      }

      setupCall(call, localStream);
      status('ID ' + target + '-এ কল করা হচ্ছে…');

    } catch (e) {
      status('ক্যামেরা বা মাইক্রোফোন চালু হয়নি: ' + e.message);
      clearMedia();
    }
  }

  peer = new Peer(peerName(numericId), {
    debug: 1,
    config: {
      iceServers: [
        {
          urls: 'stun:stun.l.google.com:19302'
        }
      ]
    }
  });

  peer.on('open', () => {
    status('অনলাইন! তোমার ID: ' + numericId);
  });

  peer.on('call', call => {
    if (activeCall || pendingCall) {
      call.close();
      return;
    }

    pendingCall = call;

    const from = (call.peer || '').replace(/^ml-/, '');

    const type =
      call.metadata && call.metadata.type === 'video'
        ? 'ভিডিও'
        : 'অডিও';

    $('callerInfo').textContent =
      'ID ' + from + ' থেকে ' + type + ' কল আসছে।';

    $('incoming').style.display = 'block';
    status('ইনকামিং কল এসেছে।');
  });

  peer.on('disconnected', () => {
    status('সার্ভার থেকে সংযোগ বিচ্ছিন্ন হয়েছে।');
  });

  peer.on('error', err => {
    let msg = err.message || err.type;

    if (err.type === 'unavailable-id') {
      msg = 'এই ID অন্য ডিভাইসে চালু আছে।';
    }

    status('সংযোগের সমস্যা: ' + msg);
  });

  peer.on('close', () => {
    status('সংযোগ বন্ধ হয়েছে।');
  });

  $('audioCall').addEventListener('click', () => {
    startCall(false);
  });

  $('videoCall').addEventListener('click', () => {
    startCall(true);
  });

  $('hangup').addEventListener('click', () => {
    if (activeCall) {
      activeCall.close();
    }

    clearMedia();
    status('তুমি কল কেটে দিয়েছ।');
  });

  $('accept').addEventListener('click', async () => {
    if (!pendingCall) return;

    try {
      const wantsVideo =
        pendingCall.metadata &&
        pendingCall.metadata.type === 'video';

      localStream = await getMedia(wantsVideo);

      const call = pendingCall;
      pendingCall = null;

      call.answer(localStream);
      setupCall(call, localStream);

      status('কল গ্রহণ করা হয়েছে। সংযোগ হচ্ছে…');

    } catch (e) {
      status('মাইক্রোফোন বা ক্যামেরা Permission সমস্যা: ' + e.message);

      if (pendingCall) {
        pendingCall.close();
      }

      pendingCall = null;
      $('incoming').style.display = 'none';
    }
  });

  $('reject').addEventListener('click', () => {
    if (pendingCall) {
      pendingCall.close();
    }

    pendingCall = null;
    $('incoming').style.display = 'none';

    status('কল রিজেক্ট করা হয়েছে।');
  });

  window.addEventListener('beforeunload', () => {
    if (activeCall) activeCall.close();
    if (peer) peer.destroy();
  });

})();
