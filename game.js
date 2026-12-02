(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const panel = $("panel");
  const content = $("panel-content");
  const buttons = [...document.querySelectorAll("[data-stop]")];
  const alphabet = {
    wave: {name:"浪", glyph:"≈"},
    star: {name:"星", glyph:"✦"},
    moon: {name:"月", glyph:"☾"}
  };
  const stops = {
    buoy: {
      name:"外海浮标", signal:"wave", next:"boat", nextName:"去旧渡船",
      description:"浮标晃得厉害。你翻过生锈的铭牌，背面有一行被盐渍盖住的字。",
      note:"潮头进港，浪号先响。"
    },
    boat: {
      name:"旧渡船", signal:"star", next:"tower", nextName:"去灯塔",
      description:"驾驶舱里，船长把返航规矩写在一只搪瓷杯底。",
      note:"浪声过后，船铃只为星号响一次。"
    },
    tower: {
      name:"岛尖灯塔", signal:"moon", next:"post", nextName:"回邮局",
      description:"灯室旁挂着熄灯前要检查的清单，最后一条被人用铅笔圈了起来。",
      note:"等船铃停了，再送出月号。"
    }
  };
  const solution = ["wave","star","moon"];
  const storageKey = "midnight-tide-post:v1";
  const save = restore();
  const found = new Set(save.found);
  let delivered = save.delivered;
  let finishedTimer = 0;
  let selection = [];
  let scene;
  let lastTrigger;

  function restore() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey));
      const found = Array.isArray(data?.found) ? data.found.filter(id => Object.hasOwn(stops,id)) : [];
      return {found, delivered:data?.delivered === true && new Set(found).size === 3};
    } catch {
      return {found:[],delivered:false};
    }
  }

  function store() {
    try { localStorage.setItem(storageKey,JSON.stringify({found:[...found],delivered})); }
    catch {}
  }

  function update() {
    const count = found.size;
    $("progress-count").textContent = count + " / 3";
    [...$("progress-slots").children].forEach((bar,i) => bar.classList.toggle("on",i<count));
    for(const button of buttons) {
      const id = button.dataset.stop;
      const visited = found.has(id);
      button.classList.toggle("found", visited || (id === "post" && delivered));
      button.classList.toggle("ready", id === "post" && count === 3 && !delivered);
      const name = stops[id]?.name || "潮汐邮局";
      button.setAttribute("aria-label",visited ? name+"，已抄录"+alphabet[stops[id].signal].name+"号" : name);
    }
    $("start-label").textContent = delivered ? "拆开回信" : count === 3 ? "回邮局发报" : count ? "继续巡岛" : "开始巡岛";
    if (!delivered) $("premise").innerHTML = "退潮后，一封旧信浮了上来。<br>找齐三处航海信号，<br>让今晚的最后一班船把它送出去。";
    else $("premise").innerHTML = "灯塔重新亮了。<br>最后一班渡船，正驶向对岸。";
  }

  function heading(kicker, title) {
    return '<p class="eyebrow"><span></span>'+kicker+'</p><h2 id="panel-title">'+title+'</h2>';
  }

  function primary(text, action, icon="✧") {
    return '<button type="button" class="primary" data-action="'+action+'"><span aria-hidden="true">'+icon+'</span><span>'+text+'</span></button>';
  }

  function secondary(text, action) {
    return '<button type="button" class="secondary" data-action="'+action+'">'+text+'</button>';
  }

  function show(markup, handler) {
    content.innerHTML = markup;
    content.onclick = event => {
      const button = event.target.closest("[data-action]");
      if (button && !button.disabled) handler(button.dataset.action);
    };
    if (!panel.open) {
      lastTrigger = document.activeElement;
      panel.showModal();
    }
    $("close").focus({preventScroll:true});
  }

  function showStop(id) {
    if(id === "post") return delivered ? showLetter() : showPost();
    const stop = stops[id], signal = alphabet[stop.signal];
    const visited = found.has(id);
    show(heading("巡岛记录",stop.name)+
      '<p class="body-copy">'+stop.description+'</p>'+
      '<div class="signal-card"><span class="glyph" aria-hidden="true">'+signal.glyph+'</span><div><strong>'+signal.name+'号</strong><br>'+stop.note+'</div></div>'+
      '<div class="paper-actions">'+(visited ? primary(stop.nextName,"next") : primary("抄录信号","collect"))+
      (visited ? secondary("返回海图","close") : "")+'</div>', action => {
        if(action === "close") return panel.close();
        if(action === "next") return openStop(stop.next);
        found.add(id);
        store();
        update();
        $("announcement").textContent = "已抄录"+signal.name+"号，找齐 "+found.size+" 处信号";
        play([349,523,698],.12);
        if (found.size === solution.length) {
          show(heading("信号齐备","回邮局发报")+
            '<p class="body-copy">三张记录都抄下来了。按照航海规矩，把三个符号依次敲进电报机。</p>'+
            '<div class="paper-actions">'+primary("回邮局","post")+secondary("返回海图","close")+'</div>',
            action => action === "post" ? openStop("post") : panel.close());
        } else {
          showStop(id);
        }
      });
  }

  function showPost() {
    if (found.size < solution.length) {
      const pending = Object.keys(stops).find(id=>!found.has(id));
      show(heading("邮局电报机","线路待接通")+
        '<p class="body-copy">已收到 '+found.size+' 处信号。找齐三处，电报机才会通电。</p>'+
        '<div class="paper-actions">'+primary("去"+stops[pending].name,"next")+secondary("返回海图","close")+'</div>',
        action=>action==="next"?openStop(pending):panel.close());
      return;
    }
    selection = [];
    const notes = Object.values(stops).map(stop=>"<div>"+alphabet[stop.signal].glyph+" "+stop.note+"</div>").join("");
    show(heading("邮局电报机","敲响返航信号")+
      '<p class="body-copy">按顺序敲下三枚电键。最后一班船正在等这条电报。</p>'+
      '<details><summary>翻看巡岛记录</summary><div class="hint-copy">'+notes+'</div></details>'+
      '<div class="code" id="code" aria-label="已输入的信号"><span>·</span><span>·</span><span>·</span></div>'+
      '<div class="keys">'+["moon","wave","star"].map(id=>'<button type="button" class="secondary" data-action="'+id+'"><span class="key-glyph" aria-hidden="true">'+alphabet[id].glyph+'</span>'+alphabet[id].name+'</button>').join("")+'</div>'+
      '<p id="feedback" aria-live="polite"></p>'+
      '<div class="paper-actions">'+primary("发报","send","✉")+secondary("清除","clear")+'</div>', handleCode);
    updateCode();
  }

  function updateCode() {
    const code = $("code");
    [...code.children].forEach((slot,i) => {
      const value=alphabet[selection[i]];
      slot.textContent = value?.glyph || "·";
      slot.setAttribute("aria-label",value?.name || "空");
    });
    content.querySelector('[data-action="send"]').disabled = selection.length!==solution.length;
    content.querySelector('[data-action="clear"]').disabled = selection.length===0;
    for(const id of Object.keys(alphabet)) content.querySelector('[data-action="'+id+'"]').disabled = selection.length===solution.length;
  }

  function handleCode(action) {
    const feedback = $("feedback");
    feedback.textContent = "";
    if (action === "clear") {
      selection = [];
    } else if (action === "send") {
      if (selection.length !== solution.length) return;
      if (solution.every((signal,i)=>selection[i]===signal)) {
        deliver();
        return;
      }
      selection = [];
      feedback.textContent = "没有回音。再核对一下，谁先响，谁最后？";
      play([196,147],.14);
    } else if (selection.length < solution.length && Object.hasOwn(alphabet,action)) {
      selection.push(action);
      play([{wave:329,star:494,moon:392}[action]],.16);
    }
    updateCode();
    if (selection.length===solution.length) content.querySelector('[data-action="send"]').focus();
    if (action === "clear" || action === "send") content.querySelector('[data-action="moon"]').focus();
  }

  function deliver() {
    delivered = true;
    store();
    update();
    $("start-label").textContent = "渡船已启航";
    $("announcement").textContent = "发报成功。灯塔点亮，渡船已经离港。";
    panel.close();
    scene?.reset();
    scene?.finish();
    play([261.63,329.63,392,523.25,659.25,783.99],.26);
    clearTimeout(finishedTimer);
    finishedTimer = setTimeout(() => {
      if (delivered) $("start-label").textContent = "拆开回信";
    },3800);
  }

  function showLetter() {
    show(heading("送达回执","给守夜人的回信")+
      '<blockquote class="letter">你看到这封信的时候，<br>我们该到对岸了。<br>谢谢你，今晚还亮着灯。</blockquote>'+
      '<p class="body-copy">落款那一栏，只画了一座小小的岛。</p>'+
      '<div class="paper-actions">'+primary("回到海面","close")+secondary("再巡一次","restart")+'</div>',action=>{
        if(action==="restart") {
          clearTimeout(finishedTimer);
          delivered=false;
          found.clear();
          selection=[];
          scene?.restart();
          scene?.reset();
          store();
          update();
        }
        panel.close();
      });
  }

  function openStop(id) {
    showStop(id);
    play([278],.12,.035);
  }

  function showHelp() {
    show(heading("玩法说明","今晚怎么值班")+
      '<p class="body-copy">点场景里的标记，或用底部航海图登上浮标、旧渡船和灯塔。每处都能抄录一个信号。</p>'+
      '<p class="body-copy">找齐后回邮局，按线索里的先后顺序发报。键盘 <kbd>1</kbd> 到 <kbd>4</kbd> 可以直达各处。</p>'+
      '<p class="body-copy">拖动画面旋转视角，用滚轮或双指缩放。</p>'+
      '<div class="paper-actions">'+primary("回到海图","close")+'</div>',()=>panel.close());
  }

  let audio;
  let audioBus;
  let ambience;
  let sound = false;
  function startAudio() {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      audioBus = audio.createGain();
      audioBus.gain.value = 0;
      audioBus.connect(audio.destination);
      const length = audio.sampleRate*4;
      const ocean = audio.createBuffer(1,length,audio.sampleRate);
      const channel = ocean.getChannelData(0);
      let brown = 0;
      for(let i=0;i<length;i++) {
        brown=(brown+(Math.random()*2-1)*.024)/1.024;
        channel[i]=brown*.64;
      }
      const drift = audio.createBufferSource();
      drift.loop = true;
      drift.buffer = ocean;
      const filter = audio.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 730;
      ambience = audio.createGain();
      ambience.gain.value = .32;
      drift.connect(filter).connect(ambience).connect(audioBus);
      drift.start();
      const swell=audio.createOscillator();
      const depth=audio.createGain();
      swell.frequency.value=.15;
      depth.gain.value=.16;
      swell.connect(depth).connect(ambience.gain);
      swell.start();
    }
    return audio.resume();
  }

  function play(notes, interval, volume=.058) {
    if(!sound || !audio || audio.state!=="running") return;
    notes.forEach((note,index)=>{
      const start=audio.currentTime+index*interval;
      const strike=audio.createOscillator();
      const envelope=audio.createGain();
      strike.type="sine";
      strike.frequency.value=note;
      envelope.gain.setValueAtTime(.0001,start);
      envelope.gain.exponentialRampToValueAtTime(volume,start+.035);
      envelope.gain.exponentialRampToValueAtTime(.0001,start+.58);
      strike.connect(envelope).connect(audioBus);
      strike.start(start);
      strike.stop(start+.6);
    });
  }

  $("sound").addEventListener("click",async ()=>{
    sound=!sound;
    try {
      if (sound) await startAudio();
      if (audio) audioBus.gain.setTargetAtTime(sound ? .7 : 0,audio.currentTime,.12);
    } catch {
      sound=false;
      $("announcement").textContent="此浏览器无法播放声音";
    }
    $("sound").setAttribute("aria-pressed",String(sound));
    $("sound").setAttribute("aria-label",sound?"关闭声音":"开启声音");
    $("sound-label").textContent=sound?"关闭声音":"开启声音";
    if(sound) play([329.63,493.88],.1);
  });
  $("sound").setAttribute("aria-label","开启声音");
  $("help").addEventListener("click",showHelp);
  $("close").addEventListener("click",()=>panel.close());
  panel.addEventListener("click",event=>{ if(event.target===panel) panel.close(); });
  panel.addEventListener("close",()=>{ if(lastTrigger?.isConnected) lastTrigger.focus({preventScroll:true}); });
  $("start").addEventListener("click",()=>openStop(Object.keys(stops).find(id=>!found.has(id)) || "post"));
  buttons.forEach(button=>button.addEventListener("click",()=>openStop(button.dataset.stop)));
  $("zoom-in").addEventListener("click",()=>scene?.zoom(1.17));
  $("zoom-out").addEventListener("click",()=>scene?.zoom(1/1.17));
  $("reset-view").addEventListener("click",()=>scene?.reset());
  document.addEventListener("keydown",event=>{
    const stop=["buoy","boat","tower","post"][Number(event.key)-1];
    if(!panel.open && stop && !event.altKey && !event.ctrlKey && !event.metaKey) openStop(stop);
  });

  try {
    scene=window.createTideScene($("world"),$("markers"));
    if(delivered) scene.finish();
  } catch (error) {
    console.error("3D scene:",error);
    $("markers").hidden=true;
    $("render-message").hidden=false;
    document.querySelector(".view-controls").hidden=true;
  }
  update();
})();
