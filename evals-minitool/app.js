/* --- 顶部避让（官方 §3.11 getWindowInfo）：胶囊/按钮矩形 + 安全区 --- */
  (function(){
    'use strict';
    var STYLE_ID = 'xhs-window-avoid-style';
    var CSS = '#topbar{top:var(--xhs-top,0px)!important}'
            + '.appbar{top:calc(var(--xhs-top,0px) + 4px)!important}'
            + '.sidebar{padding-top:var(--xhs-top,0px)!important}'
            + '.main{padding-top:calc(70px + var(--xhs-top,0px))!important}';
    function ensureStyle(){
      if(document.getElementById(STYLE_ID)) return;
      var st = document.createElement('style');
      st.id = STYLE_ID;
      st.appendChild(document.createTextNode(CSS));
      (document.head || document.documentElement).appendChild(st);
    }
    function visibleRect(r){ return r && Number(r.width) > 0 && Number(r.height) > 0 }
    function computeTop(info){
      if(!info) return null;
      var mb = info.menuButtons || {};
      var rects = visibleRect(mb.capsule) ? [mb.capsule]
                : [mb.back, mb.me, mb.share].filter(visibleRect);
      var top = Math.max(0, Number((info.safeArea || {}).top) || 0);
      for(var i = 0; i < rects.length; i++) top = Math.max(top, Number(rects[i].bottom) || 0);
      return top > 0 ? top + 8 : 0;
    }
    function apply(info){
      var top = computeTop(info);
      if(top !== null) document.documentElement.style.setProperty('--xhs-top', Math.round(top) + 'px');
    }
    function start(){
      ensureStyle();
      var xhs = window.xhs || {}, mini = xhs.miniTool;
      var env = (xhs.launchOptions || {}).miniToolEnv || {};
      if(env.windowInfo) apply(env.windowInfo);   /* 启动快照：先保首帧 */
      if(!mini || typeof mini.getWindowInfo !== 'function') return;  /* 非容器/低版本安全降级 */
      function onRes(res){ apply(res) }
      function call(){
        try{
          /* 官方 §3.1：传 success/fail 回调时用 options 对象；同时兜底 Promise 形态 */
          var ret = mini.getWindowInfo({ success: onRes, fail: function(){} });
          if(ret && typeof ret.then === 'function') ret.then(onRes).catch(function(){});
        }catch(e){}
      }
      call();
      window.addEventListener('resize', call);
      window.addEventListener('orientationchange', call);
      document.addEventListener('visibilitychange', function(){ if(!document.hidden) call() });
      if(document.readyState === 'complete') setTimeout(call, 200);
      else window.addEventListener('load', function(){ setTimeout(call, 200) });
    }
    /* 顶部避让必须最先执行：不依赖 DOMContentLoaded，也不依赖后续任何脚本。 */
    start();
  })();
;
/* ===== 无障碍树 & 读屏支持 =====
   - window.__a11ySay(msg)：向 aria-live 区播报，读屏用户可听到；AI 代理也可读取该节点取最新状态
   - 动态状态全部同步 aria 属性：目录开关 aria-expanded、收藏 aria-pressed、自测选项 aria-pressed、
     字号/主题 aria-pressed、抽屉 focus 圈闭（Tab 不跑出目录）、测试题 fieldset 化语义 */
(function(){
  'use strict';
  function $(s,r){return (r||document).querySelector(s)}
  function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}

  /* --- live 播报器 --- */
  var live=$('#a11yLive');
  function say(msg){
    if(!live)return;
    live.textContent='';
    setTimeout(function(){live.textContent=msg},30);
  }
  window.__a11ySay=say;

  /* --- 目录抽屉：aria-expanded + focus 圈闭 + Esc 关闭 --- */
  var sidebar=$('.sidebar'),scrim=$('#scrim');
  var menuBtns=$$('[data-act="menu"]');
  function drawerOpen(){return !!(sidebar&&sidebar.classList&&sidebar.classList.contains('open'))}
  function syncMenuState(){
    menuBtns.forEach(function(b){
      b.setAttribute('aria-expanded',drawerOpen()?'true':'false');
      b.setAttribute('aria-controls','sidebarNav');
    });
    if(sidebar)sidebar.setAttribute('aria-hidden',drawerOpen()?'false':'true');
  }
  if(sidebar&&!sidebar.id){sidebar.id='sidebarNav'}
  var _origOpen=window.openDrawer,_origClose=window.closeDrawer;
  document.addEventListener('click',function(){
    /* classList 变化由原逻辑驱动，这里在下一帧同步 aria 状态 */
    setTimeout(syncMenuState,0);
  },true);
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&drawerOpen()){
      var c=$('.drawer-close',sidebar);if(c)c.click();
      var m=$('[data-act="menu"]');if(m)m.focus();
    }
    if(e.key==='Tab'&&drawerOpen()&&sidebar){
      /* focus trap：Tab 循环留在抽屉内 */
      var focusables=$$('button, a[href], [tabindex]:not([tabindex="-1"])',sidebar)
        .filter(function(el){return el.offsetParent!==null});
      if(!focusables.length)return;
      var first=focusables[0],last=focusables[focusables.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    }
  });
  setTimeout(syncMenuState,0);

  /* --- 收藏按钮：aria-pressed 同步 --- */
  var _origRenderBtns=null;
  function syncFavPressed(){
    $$('.fav-btn').forEach(function(b){
      b.setAttribute('aria-pressed',b.classList.contains('on')?'true':'false');
      if(!b.getAttribute('aria-label'))b.setAttribute('aria-label','收藏本课');
    });
  }
  var _mo=new MutationObserver(function(){syncFavPressed()});
  function watchFavs(){
    $$('.lesson-head .fav-btn').forEach(function(b){
      if(!b || !b.dataset || !b.classList) return;if(b.dataset.a11yWatch)return;b.dataset.a11yWatch='1';_mo.observe(b,{attributes:true,attributeFilter:['class']});
    });
    syncFavPressed();
  }
  setInterval(watchFavs,3000);setTimeout(watchFavs,800);

  /* --- 自测选项：为读屏补题面语境（aria-label=题干+选项） --- */
  function labelQuiz(){
    $$('.quiz').forEach(function(q){
      var qn=$('.quiz-n',q),qtxt=qn?qn.nextSibling:null;
      var stem=qtxt&&qtxt.textContent?qtxt.textContent.trim():'';
      if(!stem){var qEl=$('.quiz-q',q);stem=qEl&&qEl.textContent?qEl.textContent.replace(/^自测\s*\d+\s*/,'').trim():''}
      $$('.q-opt',q).forEach(function(o){
        o.setAttribute('aria-label',stem.slice(0,60)+'。选项 '+o.textContent.trim());
      });
    });
  }
  setTimeout(labelQuiz,800);

  /* --- 考试区：题目切换播报 --- */
  var examQ=$('#examQ');
  if(examQ){
    var _lastQ='';
    var _examObs=new MutationObserver(function(){
      var t=$('.eq-q',examQ);
      if(t&&t.textContent!==_lastQ){
        _lastQ=t.textContent;
        say(t.textContent.replace(/\s+/g,' ').slice(0,80));
      }
    });
    if(typeof examQ.observe==='function' && examQ.nodeType===1){_examObs.observe(examQ,{childList:true,subtree:true})}
  }

  /* --- 成绩/结课/金卡：出现即播报 --- */
  ['scorecard','egg','goldCard','certActions'].forEach(function(id){
    var el=document.getElementById(id);
    if(!el)return;
    var _scoreObs=new MutationObserver(function(){
      if(id==='scorecard'&&el.classList.contains('show')){
        say('成绩已出：'+($('#scoreNum')?$('#scoreNum').textContent:'')+'，'+($('.cert-beat',el)?$('.cert-beat',el).textContent:''));
      }else if(id!=='scorecard'&&!el.hidden){
        say(id==='egg'?'恭喜，结课认证已达成':id==='goldCard'?'满分金卡已达成':'证书操作按钮已出现');
      }
    });
    if(el && el.nodeType===1){_scoreObs.observe(el,{attributes:true,attributeFilter:['hidden','class']})}
  });

  /* --- 术语气泡：弹出时播报解释 --- */
  document.addEventListener('click',function(e){
    var t=e.target.closest?e.target.closest('.term-link'):null;
    if(!t)return;
    var sec=t.closest('section.lesson');
    if(!sec||!/^c\d+$/.test(sec.id||''))return;
    if(t.closest('.quiz'))return;
    setTimeout(function(){
      var pop=$('#termPop');
      if(pop&&pop.classList.contains('show'))say(pop.textContent.replace(/\s+/g,' ').slice(0,120));
    },50);
  });

  /* --- toast 同步播报 --- */
  var _toastEl=null,_lastToast='';
  setInterval(function(){
    if(!_toastEl)_toastEl=$('#toast');
    if(_toastEl&&_toastEl.textContent&&_toastEl.textContent!==_lastToast&&_toastEl.style.opacity!=='0'){
      _lastToast=_toastEl.textContent;say(_lastToast);
    }
  },600);
})();
;
(function(){
  'use strict';
  var html=document.documentElement;
  function $(s,r){return (r||document).querySelector(s)}
  function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
  var sidebar=$('.sidebar'),scrim=$('#scrim');

  function closeDrawer(){if(sidebar)sidebar.classList.remove('open');if(scrim)scrim.classList.remove('show')}
  function openDrawer(){if(sidebar)sidebar.classList.add('open');if(scrim)scrim.classList.add('show')}

  var _tick=false;
  var _lp=null;
  function lessonPos(){
    if(_lp)return _lp;
    _lp=$$('.lesson[id]').map(function(s){return {id:s.id,top:s.offsetTop}});
    _lp.sort(function(a,b){return a.top-b.top});
    return _lp;
  }
  window.addEventListener('resize',function(){_lp=null},{passive:true});
  function onScroll(){
    if(_tick)return;_tick=true;
    requestAnimationFrame(function(){_tick=false;onScrollNow()});
  }
  function onScrollNow(){
    var h=html.scrollHeight-window.innerHeight;
    var p=h>0?Math.max(0,Math.min(100,window.scrollY/h*100)):0;
    var bar=$('#progress');if(bar)bar.style.width=p+'%';
    var pct=$('#pct');if(pct)pct.textContent=Math.round(p)+'%';
    var y=window.scrollY+150,cur='hero';
    var arr=lessonPos();
    for(var i=0;i<arr.length;i++){if(arr[i].top<=y)cur=arr[i].id;else break}
    $$('.sidebar a').forEach(function(a){a.classList.toggle('active',a.getAttribute('href')==='#'+cur)});
    var title=$('#appbarTitle');
    if(title){var lb=$('.sidebar a.active .lbl');title.textContent=lb?lb.textContent:'硅谷大牛教你做 AI Evals'}
    var top=$('#toTop');if(top)top.classList.toggle('show',window.scrollY>600);
    var fab=$('#noteFab');if(fab)fab.classList.toggle('show',window.scrollY>600);
  }
  window.addEventListener('scroll',onScroll,{passive:true});

  function lessonIds(){return $$('.sidebar a[href^="#c"]').map(function(a){return a.getAttribute('href').slice(1)})}
  function currentIndex(){
    var ids=lessonIds(),act=$('.sidebar a.active');
    var id=act?act.getAttribute('href').slice(1):'hero';
    return ids.indexOf(id);
  }
  function goLesson(delta){
    var ids=lessonIds();if(!ids.length)return;
    var i=currentIndex();
    var n=i<0?(delta>0?0:ids.length-1):Math.max(0,Math.min(ids.length-1,i+delta));
    location.hash='#'+ids[n];closeDrawer();
  }

  var fsSteps=[1,1.12,1.24],fsIdx=0;
  function cycleFont(){
    fsIdx=(fsIdx+1)%fsSteps.length;
    html.style.fontSize=(16*fsSteps[fsIdx])+'px';
    var b=$('[data-act="font"]');if(b)b.textContent=fsIdx===2?'A-':'A+';
  }
  function toggleTheme(){
    var d=html.getAttribute('data-theme')==='dark'?'light':'dark';
    html.setAttribute('data-theme',d);
  }

  document.addEventListener('click',function(e){
    var t=e.target;
    while(t&&t!==document&&!t.getAttribute){t=t.parentNode}
    if(!t||t===document)return;
    var act=t.getAttribute('data-act');
    if(!act){
      var a=t.closest?t.closest('a[href^="#"]'):null;
      if(a){closeDrawer()}
      return;
    }
    if(act==='menu'){openDrawer();return}
    if(act==='favs'){openDrawer();var fl=$('#favList');if(fl)setTimeout(function(){if(fl.scrollIntoView)fl.scrollIntoView({block:'start'})},80);return}
    if(act==='close'){closeDrawer();return}
    if(act==='prev'){goLesson(-1);return}
    if(act==='next'){goLesson(1);return}
    if(act==='top'){window.scrollTo(0,0);closeDrawer();return}
    if(act==='h1fun'){
      var h1=$('#heroH1');if(!h1)return;
      var orig=h1.getAttribute('data-origin');
      if(!orig){orig=h1.textContent.trim();h1.setAttribute('data-origin',orig)}
      var near='你离 Evals 内行更近了';
      var on=h1.getAttribute('data-mode')==='1';
      if(on){h1.setAttribute('data-mode','0');h1.classList.remove('mode-near');h1.textContent=orig;}
      else{h1.setAttribute('data-mode','1');h1.classList.add('mode-near');h1.textContent=near;}
      return;
    }
    if(act==='font'){cycleFont();return}
    if(act==='theme'){toggleTheme();return}
  });
  onScroll();
}());



/* ===== 断点续读 + 自测（追加到 app.js / 内联脚本末尾） ===== */
/* 全站统一课程名解析器：任何 section id → 面向用户的课名（与目录完全一致） */
window.__lessonName=function(id){
  var a=document.querySelector('.sidebar a[href="#'+id+'"] .lbl');
  if(a)return a.textContent.trim();
  /* 兜底（理论上到不了）：直接读课头 */
  var sec=document.getElementById(id);
  if(sec){
    var num=sec.querySelector('.lesson-num'),h=sec.querySelector('h2');
    if(sec.id==='examroom'){
      /* 答题界面：跟随当前考试名 */
      var et=document.getElementById('examTitle');
      if(et)return et.textContent.trim();
    }
    if(num&&h)return num.textContent.trim()+' '+h.childNodes[0].textContent.trim();
    if(h)return h.textContent.trim();
  }
  return null;
};
(function(){
  'use strict';
  var KEY='aiagent_tutorial_progress_v1';
  function $(s,r){return (r||document).querySelector(s)}
  function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
  /* 容器 Storage 适配：等待远端时也保留本地新写入，ready 后统一合并重放。 */
  var QUIZ_TOTAL=$$('.quiz').length;
  var LAST_Q=$$('.quiz').reduce(function(m,b){return Math.max(m,Number(b.getAttribute('data-quiz'))||0)},0);
  var LEGACY_CORRECT=[1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,1];
  var _mem={},storageReady=false,localDirty=false,pendingAnswers={},pendingReset=false;
  function normalize(o){
    var out={answers:{},pos:0,lesson:'c0',ts:0};
    if(!o||typeof o!=='object'||Array.isArray(o))return out;
    if(o.answers&&typeof o.answers==='object'&&!Array.isArray(o.answers)){
      Object.keys(o.answers).forEach(function(q){
        if(!/^(0|[1-9]\d*)$/.test(q))return;
        var v=o.answers[q],box=$('.quiz[data-quiz="'+q+'"]');
        if(box&&(v===true||v===false||v===1||v===0))out.answers[q]=(v===true||v===1);
      })
    }
    var pos=Number(o.pos),ts=Number(o.ts);
    if(isFinite(pos)&&pos>=0&&pos<=10000000)out.pos=pos;
    if(isFinite(ts)&&ts>=0&&ts<=9999999999999)out.ts=ts;
    if(typeof o.lesson==='string'&&$$('.lesson[id]').some(function(s){return s.id===o.lesson}))out.lesson=o.lesson;
    return out;
  }
  function correctFor(box,q){
    var raw=box.getAttribute('data-correct');
    var n=raw===null?LEGACY_CORRECT[q]:Number(raw);
    return Number.isInteger(n)&&n>=0&&n<$$('.q-opt',box).length?n:-1;
  }
  function read(){
    try{var r=localStorage.getItem(KEY);if(r)return normalize(JSON.parse(r))}catch(e){}
    return normalize(_mem[KEY]||{});
  }
  function replayAnswers(d){
    answers={};
    $$('.quiz').forEach(function(box){
      box.removeAttribute('data-done');
      $$('.q-opt',box).forEach(function(o){o.disabled=false;o.classList.remove('right','wrong')});
      var x=$('[data-exp]',box);if(x)x.hidden=true;
    });
    Object.keys(d.answers).forEach(function(q){
      var qn=Number(q),box=$('.quiz[data-quiz="'+q+'"]');
      if(!box)return;
      var correct=correctFor(box,qn),opts=$$('.q-opt',box);
      opts.forEach(function(o,idx){if(idx===correct)o.classList.add('right');o.disabled=true});
      box.setAttribute('data-done',d.answers[q]?'1':'0');
      var exp=$('[data-exp="'+qn+'"]',box);if(exp)exp.hidden=false;
      answers[qn]=d.answers[q];
    });
    updateScore();
    var egg=$('#egg');if(egg)egg.hidden=!d.answers[LAST_Q];
  }
  function mergeProgress(remote,local){
    var hasRemote=!!(remote&&typeof remote==='object'&&!Array.isArray(remote)&&remote.answers&&typeof remote.answers==='object'&&!Array.isArray(remote.answers));
    var r=normalize(remote),l=normalize(local),out=normalize(hasRemote?r:l);
    if(hasRemote){
      if(pendingReset)out.answers={};
      Object.keys(pendingAnswers).forEach(function(q){out.answers[q]=pendingAnswers[q]});
      if(localDirty){out.pos=l.pos;out.lesson=l.lesson;out.ts=l.ts}
    }
    return out;
  }
  function write(o,hydrating){
    state=normalize(o);_mem[KEY]=state;
    if(!storageReady&&!hydrating)localDirty=true;
    if(window.__cstore){window.__cstore.set(KEY,state)}
    else{try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}}
  }
  function hydrateProgress(){
    if(!window.__cstore)return;
    window.__cstore.get(KEY,function(remote){
      var merged=mergeProgress(remote,state);
      replayAnswers(merged);write(merged,true);
      pendingAnswers={};pendingReset=false;localDirty=false;storageReady=true;
      showResume();
    })
  }
  var state=read(),timer=null,answers={};
  document.addEventListener('cstore-ready',hydrateProgress);
  if(window.__cstore)hydrateProgress();

  function lessonNow(){
    var y=window.scrollY+150,cur='c0';
    $$('.lesson[id]').forEach(function(s){if(s.offsetTop<=y)cur=s.id});
    return cur;
  }
  function save(){
    state.pos=window.scrollY; state.lesson=lessonNow(); state.ts=Date.now();
    write(state);
  }
  window.addEventListener('scroll',function(){
    if(timer)clearTimeout(timer);
    timer=setTimeout(save,400);
  },{passive:true});

  var bar=$('#resumeBar');
  function showResume(){
    if(!bar||!state.pos||state.pos<300)return;
    var t=$('#resumeText');
    if(t){
      var name=window.__lessonName(state.lesson||'c0');
      var time=state.ts?new Date(state.ts).toLocaleDateString('zh-CN'):'';
      t.textContent=name?('上次读到「'+name+'」 · '+time+'，要接着看吗？')
                        :('上次读到 '+time+'，要接着看吗？');
    }
    bar.classList.add('show');
  }
  setTimeout(showResume,600);

  /* 自测：答案和完成阈值均来自实际 DOM，避免不同课程共用固定题数。 */
  $$('.q-opt').forEach(function(b){
    b.addEventListener('click',function(){
      var q=Number(b.getAttribute('data-q')),i=Number(b.getAttribute('data-i'));
      var box=b.closest('.quiz');if(!box||box.getAttribute('data-done'))return;
      var correct=correctFor(box,q);if(correct<0)return;
      var opts=$$('.q-opt',box);
      opts.forEach(function(o,idx){
        if(idx===correct)o.classList.add('right');
        else if(idx===i)o.classList.add('wrong');
        o.disabled=true;
      });
      box.setAttribute('data-done',i===correct?'1':'0');
      var exp=$('[data-exp="'+q+'"]',box);if(exp)exp.hidden=false;
      answers[q]=i===correct;
      if(q===LAST_Q&&i===correct){var egg=$('#egg');if(egg)egg.hidden=false}
      if(window.__buzz)window.__buzz(i===correct?'light':'medium');
      state.answers[q]=i===correct;
      if(!storageReady)pendingAnswers[q]=i===correct;
      write(state);updateScore(true);
    });
  });
  function updateScore(live){
    var card=$('#scorecard');if(!card||!QUIZ_TOTAL)return;
    var done=Object.keys(answers).length,right=0;
    for(var k in answers){if(answers[k])right++}
    if(done<QUIZ_TOTAL){
      card.classList.remove('show');
      var ca0=$('#certActions');if(ca0)ca0.hidden=true;
      var gold0=$('#goldCard');if(gold0)gold0.hidden=true;
      return;
    }
    var firstShow=!card.classList.contains('show');
    card.classList.add('show');
    if(window.__showCertActions)window.__showCertActions(right,QUIZ_TOTAL);
    if(live&&firstShow&&right<QUIZ_TOTAL&&window.__buzz)window.__buzz('medium');
    var num=$('#scoreNum'),msg=$('#scoreMsg');
    if(num)num.textContent=right+'/'+QUIZ_TOTAL;
    if(msg){
      if(right>=Math.ceil(QUIZ_TOTAL*.9))msg.textContent='🏆 优秀！你已经掌握了可靠智能体的核心框架。';
      else if(right>=Math.ceil(QUIZ_TOTAL*.7))msg.textContent='👍 不错！主要概念都通了，个别点可以回看对应课程。';
      else if(right>=Math.ceil(QUIZ_TOTAL*.4))msg.textContent='📚 入门了！建议把错题对应的课程再读一遍。';
      else msg.textContent='🌱 别急，先通读一遍再来测，进步会很快。';
    }
  }
  /* 恢复已答题状态；延后一次让证书和金卡包装器完成安装。 */
  replayAnswers(state);
  setTimeout(function(){updateScore()},0);

  document.addEventListener('click',function(e){
    var t=e.target;if(!t||!t.getAttribute)return;
    var a=t.getAttribute('data-act');
    if(a==='resume-go'){
      window.scrollTo(0,state.pos||0);bar.classList.remove('show');
    }else if(a==='resume-close'){
      bar.classList.remove('show');state.pos=0;write(state);
    }else if(a==='retest'){
      $$('.quiz').forEach(function(b){b.removeAttribute('data-done');$$('.q-opt',b).forEach(function(o){o.disabled=false;o.classList.remove('right','wrong')});var x=$('[data-exp]',b);if(x)x.hidden=true});
      answers={};state.answers={};
      if(!storageReady){pendingReset=true;pendingAnswers={}}
      write(state);updateScore();
      var sc=$('#scorecard');if(sc)sc.classList.remove('show');
      var ca=$('#certActions');if(ca)ca.hidden=true;var egg=$('#egg');if(egg)egg.hidden=true;window.scrollTo(0,0);
    }
  });
}());
var NOTE_COVER_IMG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/* ===== 图解分享 + 证书三出口 + 记笔记（小红书容器 API，浏览器内安全降级）===== */
(function(){
  'use strict';
  function $(s){return document.querySelector(s)}
  function xhs(){return (typeof window!=='undefined'&&window.xhs&&window.xhs.miniTool)?window.xhs.miniTool:null}
  function toast(msg){
    var t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';
      t.style.cssText='position:fixed;left:50%;bottom:calc(120px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:rgba(27,32,56,.92);color:#fff;font-size:.78rem;padding:10px 16px;border-radius:10px;z-index:999;max-width:80vw;text-align:center';
      document.body.appendChild(t)}
    t.textContent=msg;t.style.opacity='1';t.style.display='block';
    clearTimeout(t._tm);t._tm=setTimeout(function(){t.style.opacity='0'},2200)
  }
  /* 场景检测：小红书容器 vs 浏览器（全局唯一判定入口） */
  function inXHS(){return !!(xhs()&&typeof xhs().postNote==='function')}
  /* 用图所在 DOM 截图：优先 html2canvas 思路不可用（无网络），改用 SVG 序列化 */
  function serializeFig(figEl){
    var svg=figEl.querySelector('svg');if(!svg)return null;
    var cap=figEl.parentElement?figEl.parentElement.querySelector('.cap'):null;
    var clone=svg.cloneNode(true);
    var vb=(svg.getAttribute('viewBox')||'0 0 760 420').split(/\s+/).map(Number);
    var W=vb[2]||760,H=vb[3]||420;
    clone.setAttribute('width',W);clone.setAttribute('height',H);
    var bg=getComputedStyle(document.body).getPropertyValue('background-color')||'#f5f6fa';
    var capText=cap?cap.textContent.trim():'硅谷大牛教你做 AI Evals';
    var svgStr=new XMLSerializer().serializeToString(clone);
    var html='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+(H+88)+'">'+
      '<rect width="100%" height="100%" fill="'+(bg.trim()||'#fff')+'"/>'+
      '<foreignObject x="0" y="'+(H+18)+'" width="'+W+'" height="60">'+
      '<div xmlns="http://www.w3.org/1999/xhtml" style="font:700 20px/1.5 -apple-system,system-ui,sans-serif;color:#475467;text-align:center;padding:0 30px">'+capText+'</div>'+
      '</foreignObject><g>'+svgStr.replace(/<svg[^>]*>|<\/svg>/g,'')+'</g></svg>';
    return {svg:html,w:W,h:H+88}
  }
  function figToCanvas(figEl,cb){
    var info=serializeFig(figEl);
    if(!info){cb(null);return}
    var img=new Image();
    var svg64='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(info.svg);
    img.onload=function(){
      var pad=48,capH=110;
      var cv=document.createElement('canvas');
      cv.width=info.w+pad*2;cv.height=info.h+pad*2+capH;
      var ctx=cv.getContext('2d');
      ctx.fillStyle='#ffffff';ctx.fillRect(0,0,cv.width,cv.height);
      var grad=ctx.createLinearGradient(0,0,cv.width,90);
      grad.addColorStop(0,'#155EEF');grad.addColorStop(.5,'#0E7490');grad.addColorStop(1,'#155EEF');
      ctx.fillStyle=grad;ctx.fillRect(0,0,cv.width,6);
      ctx.drawImage(img,pad,pad+20,info.w,info.h);
      ctx.fillStyle='#101828';ctx.font='800 26px -apple-system,system-ui,sans-serif';
      ctx.textAlign='center';
      ctx.fillText('硅谷大牛教你做 AI Evals',cv.width/2,info.h+pad+20+46);
      ctx.fillStyle='#667085';ctx.font='600 20px -apple-system,system-ui,sans-serif';
      ctx.fillText('零基础图解 · 我正在学',cv.width/2,info.h+pad+20+78);
      cb(cv)
    };
    img.onerror=function(){cb(null)};
    img.src=svg64
  }
  function writeTemp(mini,dataUrl,cb){
    if(mini&&typeof mini.writeTempFile==='function'){
      mini.writeTempFile({data:dataUrl},function(r){cb(r&&r.filePath?r.filePath:null)})
    }else cb(null)
  }
  /* 图解分享：小红书容器内 postNote；浏览器兜底=下载 png（含精修白框） */
  function applyFigShareMode(){
    var xs=inXHS();
    document.querySelectorAll('.fig-share').forEach(function(b){
      b.classList.toggle('alt-mode',!xs);
      b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+(xs
        ?'<path d="M12 2C6.48 2 2 6.48 2 12c0 4.1 2.47 7.61 6 9.16-.08-.78-.16-1.97.03-2.82.17-.72 1.1-4.6 1.1-4.6s-.28-.56-.28-1.39c0-1.3.76-2.28 1.7-2.28.8 0 1.19.6 1.19 1.32 0 .8-.51 2.01-.78 3.13-.22.94.47 1.7 1.39 1.7 1.67 0 2.95-1.76 2.95-4.3 0-2.25-1.61-3.82-3.92-3.82-2.67 0-4.23 2-4.23 4.07 0 .8.31 1.67.7 2.14.08.09.09.18.07.27-.07.31-.24.98-.27 1.11-.04.18-.14.22-.33.13-1.25-.58-2.03-2.4-2.03-3.86 0-3.14 2.28-6.03 6.58-6.03 3.45 0 6.14 2.46 6.14 5.76 0 3.43-2.17 6.2-5.17 6.2-1.01 0-1.96-.53-2.29-1.15l-.62 2.37c-.22.87-.83 1.96-1.24 2.62.93.29 1.92.45 2.94.45 5.52 0 10-4.48 10-10S17.52 2 12 2z"/>'
        :'<path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/>')+'</svg>'+(xs?'分享':'存图');
      b.setAttribute('aria-label',xs?'分享这张图解':'下载这张图解');
    })
  }
  applyFigShareMode();
  document.addEventListener('cstore-ready',applyFigShareMode);
  document.addEventListener('click',function(e){
    var b=e.target.closest?e.target.closest('[data-figshare]'):null;
    if(!b)return;
    var n=Number(b.getAttribute('data-figshare'));
    var fig=document.querySelector('.diagram[data-fig="'+n+'"]');
    if(!fig)return;
    var mini=xhs();
    figToCanvas(fig,function(cv){
      if(!cv){toast('这张图暂时无法处理');return}
      var url=cv.toDataURL('image/png');
      if(mini&&typeof mini.postNote==='function'){
        writeTemp(mini,url,function(fp){
          var media=fp?{url:fp}:{url:url};
          mini.postNote({
            title:'硅谷大牛教你做 AI Evals',
            content:'学到这里卡住了？这张图讲明白了「'+(fig.closest('figure').querySelector('.cap')||{textContent:''}).textContent.replace(/^图\s*[\d\-]+\s*/,'').slice(0,60)+'」。零基础图解课，一起学。',
            pageType:'photo_publish',
            mediaInfo:{image_resources:[media]}
          }).then(function(){toast('已为你打开发布页')}).catch(function(){toast('分享未完成，再试试')})
        })
      }else{
        /* 浏览器兜底：下载精修 png */
        var a=document.createElement('a');a.href=url;a.download='ai-agent-diagram-'+n+'.png';a.click();
        toast('已下载图解到本地')
      }
    })
  });
  /* 记笔记 FAB：仅小红书场景露出；浏览器隐藏（无对应能力，也不误导） */
  var fab=$('#noteFab');
  if(fab){
    if(!inXHS()){fab.style.display='none'}
    fab.addEventListener('click',function(){
      var mini=xhs();
      if(mini&&typeof mini.postNote==='function'){
        mini.postNote({
          title:'我的 AI 智能体学习笔记',
          content:'刚学完《硅谷大牛教你做 AI Evals》，记点心得：',
          pageType:'photo_publish',
          mediaInfo:{image_resources:[{url:NOTE_COVER_IMG}]}
        }).then(function(){toast('已为你打开发布页')}).catch(function(){toast('发布未完成，再试试')})
      }
    })
  }
})();


/* ===== 每课分享：小红书容器发笔记卡片（点卡片直达本课）；浏览器复制链接+推荐语 ===== */
(function(){
  'use strict';
  function $s(s){return document.querySelector(s)}
  function mini(){return (window.xhs&&window.xhs.miniTool)?window.xhs.miniTool:null}
  function inXHS(){var m=mini();return !!(m&&typeof m.postNote==='function')}
  function toast(msg){
    var t=$s('#toast');if(!t){t=document.createElement('div');t.id='toast';
      t.style.cssText='position:fixed;left:50%;bottom:calc(120px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:rgba(27,32,56,.92);color:#fff;font-size:.78rem;padding:10px 16px;border-radius:10px;z-index:999;max-width:80vw;text-align:center';
      document.body.appendChild(t)}
    t.textContent=msg;t.style.opacity='1';t.style.display='block';
    clearTimeout(t._tm);t._tm=setTimeout(function(){t.style.opacity='0'},2200)
  }
  function courseName(id){return (window.__lessonName&&window.__lessonName(id))||id}
  function recText(id){
    var name=courseName(id);
    return '我在学《硅谷大牛教你做 AI Evals》，这篇「'+name+'」讲得特别透：图解+白话，零基础也能看懂。推荐你也看看 → '
  }
  var ICON_SHARE='<path d="M12 2C6.48 2 2 6.48 2 12c0 4.1 2.47 7.61 6 9.16-.08-.78-.16-1.97.03-2.82.17-.72 1.1-4.6 1.1-4.6s-.28-.56-.28-1.39c0-1.3.76-2.28 1.7-2.28.8 0 1.19.6 1.19 1.32 0 .8-.51 2.01-.78 3.13-.22.94.47 1.7 1.39 1.7 1.67 0 2.95-1.76 2.95-4.3 0-2.25-1.61-3.82-3.92-3.82-2.67 0-4.23 2-4.23 4.07 0 .8.31 1.67.7 2.14.08.09.09.18.07.27-.07.31-.24.98-.27 1.11-.04.18-.14.22-.33.13-1.25-.58-2.03-2.4-2.03-3.86 0-3.14 2.28-6.03 6.58-6.03 3.45 0 6.14 2.46 6.14 5.76 0 3.43-2.17 6.2-5.17 6.2-1.01 0-1.96-.53-2.29-1.15l-.62 2.37c-.22.87-.83 1.96-1.24 2.62.93.29 1.92.45 2.94.45 5.52 0 10-4.48 10-10S17.52 2 12 2z"/>';
  var ICON_LINK='<path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/>';
  function applyMode(){
    var xs=inXHS();
    document.querySelectorAll('.lsn-share').forEach(function(b){
      b.classList.toggle('xhs-mode',xs);
      b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+(xs?ICON_SHARE:ICON_LINK)+'</svg>'+(xs?'分享':'分享课程');
      b.setAttribute('aria-label',xs?'分享这一课':'复制这一课的链接和推荐语');
    })
  }
  function build(){
    document.querySelectorAll('section.lesson[id]').forEach(function(sec){
      var id=sec.id;
      if(!/^c\d+$/.test(id))return;
      var head=sec.querySelector('.lesson-head');
      if(!head||head.querySelector('.lsn-share'))return;
      /* 分享按钮放进头部操作列，排在收藏按钮下方 */
      var act=head.querySelector('.head-actions');
      if(!act){act=document.createElement('div');act.className='head-actions';head.appendChild(act)}
      var fv=head.querySelector('.fav-btn');
      if(fv)act.appendChild(fv);
      var b=document.createElement('button');
      b.type='button';b.className='lsn-share';b.setAttribute('data-lsn',id);
      act.appendChild(b);
    });
    applyMode();
  }
  /* 复制三层兜底：异步 Clipboard → textarea+execCommand → 弹出手动复制框 */
  function legacyCopy(t){
    var ta=document.createElement('textarea');
    ta.value=t;ta.setAttribute('readonly','');
    ta.style.cssText='position:fixed;top:0;left:0;font-size:16px;opacity:0;pointer-events:none';
    document.body.appendChild(ta);
    var saved=[];
    try{var sel=window.getSelection&&window.getSelection();
      for(var i=0;i<sel.rangeCount;i++)saved.push(sel.getRangeAt(i))}catch(e){}
    ta.focus();ta.select();
    var ok=false;try{ok=document.execCommand('copy')}catch(e){}
    document.body.removeChild(ta);
    try{var sel2=window.getSelection&&window.getSelection();sel2.removeAllRanges();
      saved.forEach(function(r){sel2.addRange(r)})}catch(e){}
    if(!ok)throw new Error('copy failed');
  }
  function copyText(t){
    var p;
    if(navigator.clipboard&&navigator.clipboard.writeText){
      p=navigator.clipboard.writeText(t).catch(function(){legacyCopy(t)})
    }else{
      p=new Promise(function(res,rej){try{legacyCopy(t);res()}catch(e){rej(e)}})
    }
    return p.catch(function(){manualCopy(t)})
  }
  function manualCopy(t){
    /* 终极兜底：弹层展示全文，用户长按/全选手动复制 */
    var old=$('#copyFallback');if(old)old.remove();
    var m=document.createElement('div');m.id='copyFallback';
    m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:1000;display:flex;align-items:center;justify-content:center;padding:24px';
    var box=document.createElement('div');
    box.style.cssText='background:#fff;border-radius:16px;max-width:340px;width:100%;padding:18px;box-shadow:0 12px 40px rgba(0,0,0,.25)';
    box.innerHTML='<p style="margin:0 0 10px;font-weight:800;font-size:.85rem;color:#101828">无法自动复制，请长按全选下面的文字</p>'+
      '<textarea readonly style="width:100%;height:110px;font-size:.8rem;line-height:1.6;padding:10px;border:1px solid #D6E0EE;border-radius:10px;color:#101828"></textarea>'+
      '<button type="button" style="margin-top:12px;width:100%;border:none;background:#0E7490;color:#fff;font-weight:800;font-size:.8rem;padding:10px;border-radius:999px">关闭</button>';
    m.appendChild(box);document.body.appendChild(m);
    var ta2=box.querySelector('textarea');ta2.value=t;
    setTimeout(function(){ta2.focus();ta2.select()},80);
    box.querySelector('button').addEventListener('click',function(){m.remove()});
    m.addEventListener('click',function(e){if(e.target===m)m.remove()});
    throw new Error('manual copy shown');
  }
  document.addEventListener('click',function(e){
    var b=e.target.closest?e.target.closest('[data-lsn]'):null;
    if(!b)return;
    var id=b.getAttribute('data-lsn');
    var m=mini();
    if(inXHS()&&m){
      m.postNote({
        title:'看懂 AI Evals · '+courseName(id),
        content:recText(id),
        pageType:'photo_publish',
        mediaInfo:{image_resources:[{url:NOTE_COVER_IMG}]},
        miniToolSnapshotInfo:JSON.stringify({page:'lesson',lesson:id})
      }).then(function(){toast('已为你打开发布页，读者点卡片直达这一课')}).catch(function(){toast('分享未完成，再试试')})
    }else{
      var link=location.href.split('#')[0]+'#'+id;
      copyText(recText(id)+link)
        .then(function(){toast('课程链接和推荐语已复制，发给朋友即可直达这一课')})
        .catch(function(){/* 已弹出手动复制框，不再重复提示 */})
    }
  });
  /* 分享落地：?lesson=c5 直达对应课程 */
  function deepLink(){
    try{
      var q=new URLSearchParams(location.search);
      var id=q.get('lesson')||q.get('l');
      if(id&&/^c\d+$/.test(id)&&document.getElementById(id)){
        setTimeout(function(){
          var el=document.getElementById(id);
          if(el&&el.scrollIntoView)el.scrollIntoView({block:'start'});
          toast('已直达「'+courseName(id)+'」')
        },400);
      }
    }catch(e){}
  }
  build();
  deepLink();
  document.addEventListener('cstore-ready',applyMode);
})();

/* ===== 段位证书：Canvas 绘制（AI 质量实验室设计语言）+ 三出口 ===== */
(function(){
  'use strict';
  function $(s){return document.querySelector(s)}
  function xhsMini(){return (window.xhs&&window.xhs.miniTool)?window.xhs.miniTool:null}
  function toast(msg){
    var t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';
      t.style.cssText='position:fixed;left:50%;bottom:calc(120px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:rgba(27,32,56,.92);color:#fff;font-size:.78rem;padding:10px 16px;border-radius:10px;z-index:999;max-width:80vw;text-align:center';
      document.body.appendChild(t)}
    t.textContent=msg;clearTimeout(t._tm);t._tm=setTimeout(function(){t.style.opacity='0'},2400)
  }
  var GRADES=[
    {min:0, name:'入门学徒', sub:'Agent Novice'},
    {min:12, name:'架构学徒', sub:'Agent Apprentice'},
    {min:16, name:'可靠智能体工程师', sub:'Reliable Agent Engineer'},
    {min:13, name:'Evals 内行', sub:'Evals Insider'}
  ];
  function gradeOf(right){var g=GRADES[0];for(var i=0;i<GRADES.length;i++){if(right>=GRADES[i].min)g=GRADES[i]}return g}

  function drawCert(right,total,kind){
    var K=kind||'score';
    var W=900,H=1272; /* 3:4 */
    var cv=document.createElement('canvas');cv.width=W;cv.height=H;
    var ctx=cv.getContext('2d');
    /* 背景：纯净白 + 细网格 */
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='rgba(21,94,239,.08)';ctx.lineWidth=1;
    for(var x=60;x<W;x+=60){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}
    for(var y=60;y<H;y+=60){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
    /* 顶部单色细条 */
    ctx.fillStyle='#155EEF';ctx.fillRect(0,0,W,10)
    /* 边框 */
    ctx.strokeStyle='#D6E0EE';ctx.lineWidth=2;ctx.strokeRect(28,28,W-56,H-56);
    /* 认证字样 */
    ctx.textAlign='center';
    ctx.fillStyle='#475467';ctx.font='700 26px -apple-system,system-ui,sans-serif';
    ctx.fillText('C E R T I F I C A T E',W/2,150);
    /* 项目名 */
    ctx.fillStyle='#101828';ctx.font='800 44px -apple-system,system-ui,sans-serif';
    ctx.fillText('AI Evals 图解课',W/2,235);
    var pg=ctx.createLinearGradient(160,0,W-160,0);
    pg.addColorStop(0,'#155EEF');pg.addColorStop(.5,'#155EEF');pg.addColorStop(1,'#155EEF');
    ctx.fillStyle=pg;ctx.font='800 56px -apple-system,system-ui,sans-serif';
    ctx.fillText('大厂落地 AI 智能体',W/2,305);
    /* 装饰分隔线 */
    var lg=ctx.createLinearGradient(140,0,W-140,0);
    lg.addColorStop(0,'rgba(21,94,239,0)');lg.addColorStop(.5,'#155EEF');lg.addColorStop(1,'rgba(21,94,239,0)');
    ctx.fillStyle=lg;ctx.fillRect(140,345,W-280,3);
    /* 主标题 */
    ctx.fillStyle='#101828';ctx.font='800 72px -apple-system,system-ui,sans-serif';
    ctx.fillText('我看懂了',W/2,470);
    ctx.fillStyle='#155EEF';ctx.font='800 88px -apple-system,system-ui,sans-serif';
    ctx.fillText('做 AI Evals',W/2,580);
    /* 分数圆环（结课卡画绿色对勾章） */
    var cx=W/2,cy=790,R=110;
    if(K==='finish'){
      ctx.fillStyle='#039855';ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#fff';ctx.lineWidth=16;ctx.lineCap='round';ctx.lineJoin='round';
      ctx.beginPath();ctx.moveTo(cx-42,cy+8);ctx.lineTo(cx-10,cy+40);ctx.lineTo(cx+46,cy-32);ctx.stroke();
    }else{
      ctx.lineWidth=18;ctx.strokeStyle='#D6E0EE';
      ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.stroke();
      var pct=right/total;
      var ring=ctx.createLinearGradient(cx-R,cy-R,cx+R,cy+R);
      if(K==='gold'){ring.addColorStop(0,'#155EEF');ring.addColorStop(1,'#0E7490')}
      else{ring.addColorStop(0,'#155EEF');ring.addColorStop(1,'#155EEF')}
      ctx.strokeStyle=ring;ctx.lineCap='round';
      ctx.beginPath();ctx.arc(cx,cy,R,-Math.PI/2,-Math.PI/2+Math.PI*2*pct);ctx.stroke();
      ctx.fillStyle='#101828';ctx.font='800 64px -apple-system,system-ui,sans-serif';
      ctx.fillText(right+'/'+total,cx,cy+10);
      ctx.fillStyle='#667085';ctx.font='600 22px -apple-system,system-ui,sans-serif';
      ctx.fillText('全书自测成绩',cx,cy+52);
    }
    /* 段位 */
    var g=K==='finish'?{name:'结课认证',sub:'Course Completed'}:gradeOf(right);
    ctx.fillStyle='#101828';ctx.font='800 46px -apple-system,system-ui,sans-serif';
    ctx.fillText(g.name,W/2,985);
    ctx.fillStyle='#667085';ctx.font='600 24px -apple-system,system-ui,sans-serif';
    ctx.fillText(g.sub,W/2,1024);
    /* 超越感金句 pill */
    var BEAT={finish:'AI 时代，你已超越 98% 的人',score:'AI 时代，你已超越 99% 的人',gold:'AI 时代，你已超越 99.9% 的人'}[K]||'AI 时代，你已超越 99% 的人';
    ctx.font='800 27px -apple-system,system-ui,sans-serif';
    var bw=ctx.measureText(BEAT).width+96;
    var pillFill=K==='gold'?'#fff6dd':(K==='finish'?'#ECFDF3':'#EAF1FF');
    var pillLine=K==='gold'?'#f4c95d':(K==='finish'?'#ceead6':'#BFDBFE');
    var pillText=K==='gold'?'#b8860b':(K==='finish'?'#188038':'#0E7490');
    ctx.fillStyle=pillFill;
    if(ctx.roundRect){ctx.beginPath();ctx.roundRect(W/2-bw/2,1044,bw,58,29);ctx.fill();ctx.strokeStyle=pillLine;ctx.lineWidth=2;ctx.stroke()}
    else{ctx.fillRect(W/2-bw/2,1044,bw,58);ctx.strokeStyle=pillLine;ctx.lineWidth=2;ctx.strokeRect(W/2-bw/2,1044,bw,58)}
    ctx.fillStyle=pillText;ctx.fillText(BEAT,W/2,1082);
    /* 日期 */
    var d=new Date();
    var ds=d.getFullYear()+' 年 '+(d.getMonth()+1)+' 月 '+d.getDate()+' 日';
    ctx.fillStyle='#475467';ctx.font='600 24px -apple-system,system-ui,sans-serif';
    ctx.fillText(ds,W/2,1128);
    /* 底部品牌署名条 */
    ctx.fillStyle='#F7F9FC';
    if(ctx.roundRect){
      ctx.beginPath();ctx.roundRect(70,1150,W-140,70,20);ctx.fill();
      ctx.strokeStyle='#D6E0EE';ctx.lineWidth=2;ctx.stroke()
    }else{
      ctx.fillRect(70,1150,W-140,70);
      ctx.strokeStyle='#D6E0EE';ctx.lineWidth=2;ctx.strokeRect(70,1150,W-140,70)
    }
    ctx.fillStyle='#155EEF';ctx.font='800 20px -apple-system,system-ui,sans-serif';
    ctx.fillStyle='#155EEF';
    ctx.fillStyle='#F79009';
    ctx.fillStyle='#039855';
    ctx.fillStyle='#101828';ctx.font='700 24px -apple-system,system-ui,sans-serif';
    ctx.fillText('小红书 @老王AI瞎bb · GitHub @laowang-ai-xbb',W/2+25,1180);
    ctx.fillStyle='#667085';ctx.font='600 19px -apple-system,system-ui,sans-serif';
    ctx.fillText('AI Evals FAQ 中文图解版 · 已在 GitHub 开源',W/2+25,1208);
    return cv
  }

  var lastCert={right:0,total:document.querySelectorAll('.quiz').length||19};
  function showCertActions(right,total){
    lastCert={right:right,total:total};
    var bar=$('#certActions');if(bar)bar.hidden=false;
    /* 预生成相册 filePath，使写入调用能留在 click 手势回调第一层 */
    try{precacheCertFilePath(drawCert(right,total),xhsMini())}catch(e){}
    /* 场景化：晒成绩单/评论区打卡是小红书专属能力（发笔记/评论），容器内才露出；
       非小红书场景没有"晒"的通道，只保留保存证书，避免两个按钮都只会下载图 */
    var xs=!!(xhsMini()&&typeof xhsMini().postNote==='function');
    var note=$('#caNote'),com=$('#caComment');
    if(note)note.hidden=!xs;
    if(com)com.hidden=!xs;
  }

  /* 小红书安全规范 JS-MEDIA-001：相册写入调用须位于 click/tap 手势回调内。
     下面只做「画布 → filePath」的异步预取与浏览器兜底，不含任何相册写入调用。 */
  var _certFp=null;
  function precacheCertFilePath(cv,mini){
    var url=cv.toDataURL('image/png');
    if(mini&&typeof mini.writeTempFile==='function'){
      mini.writeTempFile({data:url},function(r){_certFp=r&&r.filePath?r.filePath:url})
    }else _certFp=url
  }
  function browserSave(cv){
    var a=document.createElement('a');a.href=cv.toDataURL('image/png');a.download='ai-agent-certificate.png';a.click();
    toast('已保存证书（浏览器演示模式）')
  }
  function postCertNote(cv,mini){
    var url=cv.toDataURL('image/png');
    if(mini&&typeof mini.postNote==='function'){
      var send=function(fp){
        mini.postNote({
          title:'我看懂了 AI Evals',
          content:'在《硅谷大牛教你做 AI Evals》全书自测拿到 '+lastCert.right+'/'+lastCert.total+'，段位：Evals 内行。零基础图解课，你也来试试。',
          pageType:'photo_publish',
          mediaInfo:{image_resources:[{url:fp||url}]}
        }).then(function(){toast('已为你打开发布页')}).catch(function(){toast('发布未完成，再试试')})
      };
      if(typeof mini.writeTempFile==='function'){
        mini.writeTempFile({data:url},function(r){send(r&&r.filePath?r.filePath:null)})
      }else send(null)
    }else{
      var a=document.createElement('a');a.href=cv.toDataURL('image/png');a.download='ai-agent-certificate.png';a.click();
      toast('浏览器演示模式：已下载证书图')
    }
  }
  function commentCert(cv,mini){
    if(!(mini&&typeof mini.interactionOpenApi==='function')){
      if(!inXHS()){toast('评论区打卡在小红书 App 内可用；证书图已为你下载');
        var a=document.createElement('a');a.href=cv.toDataURL('image/png');a.download='ai-agent-certificate.png';a.click();
        return}
      toast('需要小红书 9.49+ 才能评论打卡');return}
    var url=cv.toDataURL('image/png');
    var send=function(fp){
      mini.interactionOpenApi({
        payload:{
          action:'post_comment',
          content:'我用 '+lastCert.right+'/'+lastCert.total+' 学会造 AI 智能体，你也来测测',
          media_bean: fp?[{media_type:'image',cover_image_url:fp}]:undefined,
          miniToolSnapshotInfo: JSON.stringify({page:'scorecard',score:lastCert.right})
        },
        saveToAlbum:false
      }).then(function(r){toast(r&&r.routed?'评论区见！':'未完成打卡')}).catch(function(){toast('打卡未完成，再试试')})
    };
    if(typeof mini.writeTempFile==='function'){
      mini.writeTempFile({data:url},function(r){send(r&&r.filePath?r.filePath:null)})
    }else send(null)
  }

  function bindCert(){
    var note=$('#caNote'),com=$('#caComment'),alb=$('#caAlbum');
    if(!note)return;
    var get=function(){return drawCert(lastCert.right,lastCert.total)};
    note.addEventListener('click',function(){postCertNote(get(),xhsMini())});
    com.addEventListener('click',function(){commentCert(get(),xhsMini())});
    alb.addEventListener('click',function(){
      var mini=xhsMini(),cv=get(),fp;
      if(mini&&typeof mini.saveImageToPhotosAlbum==='function'){
        fp=_certFp||cv.toDataURL('image/png');
        mini.saveImageToPhotosAlbum({filePath:fp}).then(function(){toast('已保存到相册')}).catch(function(){toast('保存失败，请重试')})
      }else browserSave(cv)
    });
  }
  bindCert();

  /* ===== 三卡分享：结课卡/成绩单/满分金卡 ===== */
  var SHARE_COPY={
    finish:{title:'我的结课认证 · AI Evals 图解课',content:'我看完《硅谷大牛教你做 AI Evals》全部课程，拿到结课认证！AI 时代，我已超越 98% 的人。零基础图解课，你也来。'},
    score:{title:'我的成绩单 · AI Evals 图解课',content:'《硅谷大牛教你做 AI Evals》全书自测成绩出炉！AI 时代，我已超越 99% 的人。你也来测测。'},
    gold:{title:'满分金卡 · AI Evals 图解课',content:'满分！《硅谷大牛教你做 AI Evals》金卡到手，AI 时代，我已超越 99.9% 的人'}
  };
  function wt2(m,url,cb){
    if(m&&typeof m.writeTempFile==='function'){m.writeTempFile({data:url},function(r){cb(r&&r.filePath?r.filePath:null)})}
    else cb(null)
  }
  document.addEventListener('click',function(e){
    var b=e.target.closest?e.target.closest('[data-certshare]'):null;
    if(!b)return;
    var kind=b.getAttribute('data-certshare');
    var total=document.querySelectorAll('.quiz').length||lastCert.total;
    var p=kind==='finish'?{r:total,t:total}:{r:lastCert.right,t:lastCert.total};
    var cv=drawCert(p.r,p.t,kind);
    var m=xhsMini();
    var url=cv.toDataURL('image/png');
    if(m&&typeof m.postNote==='function'){
      wt2(m,url,function(fp){
        m.postNote({title:SHARE_COPY[kind].title,content:SHARE_COPY[kind].content,pageType:'photo_publish',
          mediaInfo:{image_resources:[{url:fp||url}]},
          miniToolSnapshotInfo:JSON.stringify({page:'scorecard',kind:kind})
        }).then(function(){toast('已为你打开发布页')}).catch(function(){toast('分享未完成，再试试')})
      })
    }else{
      /* 非小红书场景：引导保存图片；写入调用在本 click 回调第一层 */
      var mini=m;
      if(mini&&typeof mini.saveImageToPhotosAlbum==='function'){
        mini.saveImageToPhotosAlbum({filePath:cv.toDataURL('image/png')}).then(function(){toast('已保存到相册')}).catch(function(){toast('保存失败，请重试')})
      }else browserSave(cv)
      toast('分享图已保存到本地，快去发出去吧')
    }
  });
  window.__showCertActions=showCertActions;
})();


/* ===== 小红书容器适配层：版本/Storage/振动/避让（浏览器安全降级）===== */
(function(){
  'use strict';
  var mini = (window.xhs && window.xhs.miniTool) ? window.xhs.miniTool : null;

  /* --- 版本探测（同步优先，异步回退）--- */
  function readBV(lo){
    var env = lo && lo.miniToolEnv;
    return Number(env && env.buildVersion) || 0;
  }
  function clientVersion(bv){ return Math.floor((Number(bv)||0)/1000) }
  var _ver = clientVersion(readBV(window.xhs && window.xhs.launchOptions));
  function versionReady(){ return _ver > 0 }
  if(!versionReady() && mini && typeof mini.getLaunchOptions==='function'){
    try{
      var p = mini.getLaunchOptions();
      if(p && typeof p.then==='function'){
        p.then(function(lo){ _ver=clientVersion(readBV(lo));upgradeStorage() }).catch(function(){})
      }else if(p && typeof p.then!=='function' && p){
        /* 部分实现走回调风格 */
      }
    }catch(e){}
  }
  function atLeast(v){ return versionReady() ? _ver>=v : false }

  /* --- Storage 适配：9.46+ 容器 Storage；低版本/浏览器 localStorage --- */
  var _mem = {};
  function sSet(k,v){
    try{ localStorage.setItem(k, JSON.stringify(v)) }catch(e){}
  }
  function sGet(k){
    try{ var r = localStorage.getItem(k); return r?JSON.parse(r):null }catch(e){ return null }
  }
  var CONTAINER_STORAGE=false,storageUpgrading=false;
  function upgradeStorage(){
    if(window.__cstore||storageUpgrading||!mini||!atLeast(946)||typeof mini.setStorage!=='function'||typeof mini.getStorage!=='function')return;
    storageUpgrading=true;CONTAINER_STORAGE=true;
    window.__cstore={
      get:function(k,cb){
        try{
          mini.getStorage({key:k},function(r){
            var d=null;
            if(r&&typeof r.data==='string'&&r.data){try{d=JSON.parse(r.data)}catch(e){}}
            else if(r&&r.data&&typeof r.data==='object')d=r.data;
            cb(d)
          })
        }catch(e){cb(null)}
      },
      set:function(k,v,cb){
        try{mini.setStorage({key:k,data:JSON.stringify(v)},cb||function(){})}
        catch(e){if(cb)cb(null)}
      }
    };
    /* 进度与收藏各自读取最新本地状态、合并等待期间的写入并回写，两个 key 都完成迁移。 */
    document.dispatchEvent(new CustomEvent('cstore-ready'))
  }
  upgradeStorage();

  /* --- 振动：9.50+ vibrateShort --- */
  window.__buzz = function(kind){
    if(!mini || typeof mini.vibrateShort!=='function') return;
    if(!atLeast(950)) return;
    try{ mini.vibrateShort({type: kind==='heavy'?'heavy':(kind==='light'?'light':'medium')}) }catch(e){}
  };

})();


/* ===== 高分彩蛋（全部课内自测满分金色卡）===== */
(function(){
  'use strict';
  function $(s){return document.querySelector(s)}
  function $$(s){return Array.prototype.slice.call(document.querySelectorAll(s))}
  var TOTAL=$$('.quiz').length||19;
  function goldCard(){
    var host=$('#goldCard');
    if(host)return host;
    var d=document.createElement('div');
    d.id='goldCard';d.className='cert-card gold';d.hidden=true;
    d.innerHTML='<div class="cert-top" aria-hidden="true"></div><div class="cert-body">'+
      '<div class="cert-star" aria-hidden="true">E</div>'+
      '<div class="cert-kicker">PERFECT SCORE · 满分荣耀</div>'+
      '<h3>满分！你已经摸到 Evals 内行的门了</h3>'+
      '<p class="cert-name">硅谷大牛教你做 AI Evals</p>'+
      '<p>'+TOTAL+' 题全对。这份图解课的所有要点，你已经一个不落地收进了脑子里。</p>'+
      '<div class="cert-beat">🏆 AI 时代，你已超越 99.9% 的人</div><br><button type="button" class="cert-share" data-certshare="gold">📤 分享满分卡</button>'+
      '<div class="cert-seal">满分 · 金卡</div></div>';
    var anchor=$('#certActions');
    if(anchor&&anchor.parentElement){anchor.parentElement.insertBefore(d,anchor.nextSibling)}
    else{document.querySelector('.main').appendChild(d)}
    return d
  }
  window.__showGold=function(right,total){
    if(right>=total){
      var c=goldCard();c.hidden=false;
      if(window.__buzz)window.__buzz('heavy');
    }else{
      var c=$('#goldCard');if(c)c.hidden=true;
    }
  };
  var _orig=window.__showCertActions;
  window.__showCertActions=function(right,total){
    if(_orig)_orig(right,total);
    window.__showGold(right,total)
  };
})();


/* ===== 按课收藏 ===== */
(function(){
  'use strict';
  function $(s){return document.querySelector(s)}
  function $$(s){return Array.prototype.slice.call(document.querySelectorAll(s))}
  var KEY='aiagent_tutorial_favs_v1';
  var _mem={},favStorageReady=false,pendingFavs={};
  function normalizeFavs(o){
    var out={};
    if(!o||typeof o!=='object'||Array.isArray(o))return out;
    Object.keys(o).forEach(function(id){
      var sec=/^c\d+$/.test(id)?document.getElementById(id):null;
      if(sec&&sec.classList.contains('lesson')&&typeof o[id]==='string')out[id]=o[id].slice(0,200);
    });
    return out;
  }
  function read(){
    try{var r=localStorage.getItem(KEY);if(r)return normalizeFavs(JSON.parse(r))}catch(e){}
    return normalizeFavs(_mem[KEY]||{});
  }
  function write(o,hydrating){
    favs=normalizeFavs(o);_mem[KEY]=favs;
    if(window.__cstore){window.__cstore.set(KEY,favs)}
    else{try{localStorage.setItem(KEY,JSON.stringify(favs))}catch(e){}}
  }
  function mergeFavs(remote,local){
    var hasRemote=!!(remote&&typeof remote==='object'&&!Array.isArray(remote));
    var out=normalizeFavs(hasRemote?remote:local);
    Object.keys(pendingFavs).forEach(function(id){
      if(pendingFavs[id]===null)delete out[id];else out[id]=pendingFavs[id];
    });
    return out;
  }
  function hydrateFavs(){
    if(!window.__cstore)return;
    window.__cstore.get(KEY,function(remote){
      var merged=mergeFavs(remote,favs);
      write(merged,true);pendingFavs={};favStorageReady=true;
      renderBtns();renderList();
    })
  }
  var favs=read();
  document.addEventListener('cstore-ready',hydrateFavs);
  if(window.__cstore)hydrateFavs();

  function lessonOf(sec){return sec.closest('.lesson')}
  function labelOf(sec){
    var num=sec.querySelector('.lesson-num');
    var h=sec.querySelector('h2');
    return (num?num.textContent.trim():'')+' '+(h?h.childNodes[0].textContent.trim().slice(0,18):'')
  }
  function renderBtns(){
    $$('.lesson[id]').forEach(function(sec){
      if(!/^c\d+$/.test(sec.id))return;
      var head=sec.querySelector('.lesson-head');
      if(!head)return;
      var id=sec.id;
      var b=head.querySelector('.fav-btn');
      var on=!!favs[id];
      if(!b){
        b=document.createElement('button');
        b.type='button';b.dataset.lid=id;
        b.setAttribute('aria-label','收藏本课');
        b.addEventListener('click',function(){
          if(favs[id]){delete favs[id]}else{favs[id]=labelOf(sec)}
          if(!favStorageReady)pendingFavs[id]=favs[id]||null;
          write(favs);renderBtns();renderList();
          if(window.__buzz)window.__buzz(favs[id]?'medium':'light');
        });
        /* 收藏按钮放进头部操作列（收藏在上，分享在下） */
        var act=head.querySelector('.head-actions');
        if(!act){act=document.createElement('div');act.className='head-actions';head.appendChild(act)}
        act.insertBefore(b,act.firstChild);
      }
      var wanted='fav-btn'+(on?' on':'');
      if(b.className!==wanted){b.className=wanted}
      var htmlFv='<span class="fv">'+(on?'★':'☆')+'</span>'+(on?'已收藏':'收藏');
      if(b.innerHTML!==htmlFv){b.innerHTML=htmlFv}
    })
  }
  function sortedFavIds(){
    return Object.keys(favs).sort(function(a,b){return parseInt(a.slice(1),10)-parseInt(b.slice(1),10)});
  }
  function appendFavLinks(host,ids){
    ids.forEach(function(id){
      var a=document.createElement('a');
      a.href='#'+id;a.textContent=favs[id]||id;host.appendChild(a);
    })
  }
  function renderList(){
    var ids=sortedFavIds(),host=$('#favList');
    if(host){
      host.textContent='';
      var h=document.createElement('h5');h.textContent='我的收藏'+(ids.length?'（'+ids.length+'）':'');host.appendChild(h);
      if(!ids.length){
        var empty=document.createElement('a');empty.style.color='var(--faint)';
        empty.textContent='还没有收藏，学习时点「☆ 收藏」把课存进来';host.appendChild(empty);
      }else appendFavLinks(host,ids);
    }
    /* 首页收藏面板（章节测试前）同步；持久化标题只作为纯文本进入 DOM。 */
    var panel=$('#favPanelList'),title=$('#favPanelTitle');
    if(panel){
      panel.textContent='';
      if(title){
        title.textContent='⭐ 我的收藏'+(ids.length?'（'+ids.length+'）':'');
        if(window.__lessonName){
          var hint=document.createElement('span');
          hint.style.cssText='font-weight:700;font-size:.68rem;color:var(--faint)';
          hint.textContent=' 点击直达课程';title.appendChild(hint);
        }
      }
      if(!ids.length){
        var blank=document.createElement('span');blank.className='fav-empty';
        blank.textContent='还没有收藏。在学习中点课程标题旁的「☆ 收藏」，就能把课存到这里。';panel.appendChild(blank);
      }else appendFavLinks(panel,ids);
    }
  }
  document.addEventListener('click',function(e){
    var a=e.target.closest?e.target.closest('#favList a'):null;
    if(a){var sb=$('.sidebar');if(sb)sb.classList.remove('open')}
  });
  function init(){
    var sb=$('.sidebar nav');
    if(sb&&!$('#favList')){
      var d=document.createElement('div');d.className='fav-list';d.id='favList';
      /* 收藏列表放目录标题正下方（原在侧栏最底部） */
      sb.parentElement.insertBefore(d,sb);
    }
    renderBtns();renderList();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
  else init();
  window.addEventListener('load',function(){if(!$('#favList'))init()});
})();


/* ===== 互动模拟器 ×3（判定规则全部来自）===== */
(function(){
  'use strict';
  function $(s){return document.querySelector(s)}
  function $$(s){return Array.prototype.slice.call(document.querySelectorAll(s))}
  function buzz(k){if(window.__buzz)window.__buzz(k)}

  /* --- 模拟器 1：模型 vs 代码（ §1：确定的归代码，模糊的归模型）--- */
  var S1=[
    {t:'算一笔订单的总金额', ok:'code', why:'金额必须分毫不差，代码算 100 万次都一样'},
    {t:'理解用户想干什么', ok:'model', why:'人类意图是模糊的，正是模型擅长的'},
    {t:'从工单里提取关键信息', ok:'model', why:'文本千变万化，需要模型的理解力'},
    {t:'校验密码格式是否合规', ok:'code', why:'规则写死，代码检查是确定的'},
    {t:'把钱从 A 账户转到 B 账户', ok:'code', why:'动钱的副作用必须由代码精确执行，不能让模型自由发挥'},
    {t:'判断客服留言的语气是否焦急', ok:'model', why:'语气判断是语义理解，没有唯一正确答案'}
  ];
  function initS1(){
    var host=$('#sim1Items');if(!host)return;
    var pool=S1.map(function(x,i){return x});
    var order=pool.map(function(x,i){return i});
    order.sort(function(){return Math.random()-.5});
    host.innerHTML='';
    order.forEach(function(idx){
      var it=S1[idx];
      var b=document.createElement('button');
      b.type='button';b.className='sim-item';b.textContent=it.t;
      b.addEventListener('click',function(){
        if(b.disabled)return;
        var pick=(this===null)?'':'';
        b.disabled=true;
        var to=$('#sim1'+(it.ok==='code'?'Code':'Model'));
        if(to)to.appendChild(b);
        /* 判定：点它时就已经分筐——这里改为点任务后弹两个选择 */
      });
      var wrap=document.createElement('div');
      b.addEventListener('click',function handler(e){});
      host.appendChild(b);
    });
    /* 改为点任务后选筐 */
    $$('#sim1Items .sim-item').forEach(function(b,i){
      b.addEventListener('click',function(){
        if(b.disabled)return;
        var idx=Number(b.getAttribute('data-i'));
        var it=S1[idx];
        var pick=prompt2(it.ok);
        function prompt2(){return null}
        /* 简化：按钮自带两个小按钮 */
      });
    });
    /* 简化交互：每个任务点开后出现「代码」「模型」二选一 */
    host.innerHTML='';
    order.forEach(function(idx){
      var it=S1[idx];
      var row=document.createElement('div');
      row.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:8px';
      var b=document.createElement('button');
      b.type='button';b.className='sim-item';b.textContent=it.t;b.setAttribute('data-i',idx);
      var bc=document.createElement('button');
      bc.type='button';bc.className='sim-item';bc.textContent='→ 代码';
      var bm=document.createElement('button');
      bm.type='button';bm.className='sim-item';bm.textContent='→ 模型';
      bc.style.display='none';bm.style.display='none';
      b.addEventListener('click',function(){bc.style.display='';bm.style.display=''});
      function answer(which){
        if(bc.disabled)return;
        bc.disabled=true;bm.disabled=true;b.disabled=true;
        var ok=which===it.ok;
        var target=which==='code'?bc:bm;
        target.classList.add(ok?'right':'wrong');
        var note=$('#sim1Note');
        if(note)note.innerHTML=(ok?'✓ ':'✕ ')+it.t+'：'+it.why+(ok?'':'<br>原则：确定的事交给代码，模糊的事交给模型。');
        buzz(ok?'light':'medium');
      }
      bc.addEventListener('click',function(){answer('code')});
      bm.addEventListener('click',function(){answer('model')});
      row.appendChild(b);row.appendChild(bc);row.appendChild(bm);
      host.appendChild(row);
    })
  }

  /* --- 模拟器 2：扇出并行（ §5：独立步骤并行跑）--- */
  function initS2(){
    var seq=$('#sim2Seq'),par=$('#sim2Par');
    if(!seq)return;
    var bars=['#sim2A','#sim2B','#sim2C'].map(function(x){return $(x)});
    function reset(){bars.forEach(function(b){b.style.transition='none';b.style.width='0'});void document.body.offsetWidth;bars.forEach(function(b){b.style.transition='width .5s'})}
    function runSequential(){
      reset();
      bars.forEach(function(b,i){setTimeout(function(){b.style.width='100%'},i*1000)});
      var n=$('#sim2Note');
      if(n)n.innerHTML='⏱ 串行：3 秒。每个查询等上一个做完才开始——慢。';
    }
    function runParallel(){
      reset();
      bars.forEach(function(b){setTimeout(function(){b.style.width='100%'},50)});
      var n=$('#sim2Note');
      if(n)n.innerHTML='扇出并行：1 秒。三个独立查询同时跑——快 3 倍，结果不变。';
    }
    seq.addEventListener('click',function(){runSequential();buzz('light')});
    par.addEventListener('click',function(){runParallel();buzz('light')});
  }

  /* --- 模拟器 3：循环预算（ §6：预算/上限/可衡量目标）--- */
  function initS3(){
    var go=$('#sim3Go'),brake=$('#sim3Brake');
    if(!go)return;
    var n=0,cost=0,tm=null,braked=false;
    function paint(){
      var nn=$('#sim3N'),cc=$('#sim3Cost');
      if(nn)nn.textContent=n;
      if(cc){cc.textContent='¥'+cost.toFixed(2);cc.classList.toggle('ok',braked)}
    }
    function tick(){
      if(braked)return;
      n++;cost+=3.5;paint();
      tm=setTimeout(tick,700);
      var note=$('#sim3Note');
      if(note&&n>=8)note.innerHTML='🔥 还在烧钱！没装刹车的循环不会自己停。点「装上预算刹车」救它。';
    }
    go.addEventListener('click',function(){
      if(tm)clearTimeout(tm);
      n=0;cost=0;braked=false;paint();
      var b=$('#sim3Brake');if(b)b.disabled=false;
      tm=setTimeout(tick,700);
      var note=$('#sim3Note');
      if(note)note.innerHTML='循环跑起来了，每轮 ¥3.50……它不会自己停，因为没人给它设上限。';
      buzz('medium')
    });
    brake.addEventListener('click',function(){
      braked=true;if(tm)clearTimeout(tm);paint();
      var b=$('#sim3Brake');if(b)b.disabled=true;
      var note=$('#sim3Note');
      if(note)note.innerHTML='🛑 已停：成本上限 ¥20 触发，第 '+(Math.ceil(20/3.5))+' 轮刹车。每个循环都要有预算、最大迭代次数和可客观检查的成功条件。';
      buzz('light')
    });
    brake.disabled=true;
  }

  function init(){initS1();initS2();initS3()}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
  else init();
})();

/* ===== 术语链接交互：点击 → 泡泡显示术语卡解释 ===== */
(function(){
  'use strict';
  var TERMS={"智能体": {"en": "Agent", "df": "能自己规划步骤、调用工具、完成任务的 AI 程序，不只是回答问题。"}, "模型": {"en": "Model / LLM", "df": "智能体的「大脑」，负责理解和推理。文档里叫 Claude，实际换成你用的模型即可。"}, "工具": {"en": "Tool", "df": "模型能调用的外部功能，比如查订单、发邮件。相当于给 AI 装上手和脚。"}, "状态": {"en": "State", "df": "任务进行到哪、已经知道什么，相当于 AI 的工作笔记本。"}, "确定性": {"en": "Deterministic", "df": "同样的输入，永远得到同样的结果。比如 1+1 永远等于 2。代码是确定性的，模型不是。"}, "幻觉": {"en": "Hallucination", "df": "模型一本正经地编造不存在的信息。这是为什么重要的事不能只信模型。"}, "不可逆操作": {"en": "Irreversible action", "df": "做了就收不回的动作，比如转钱、删库。必须额外确认。"}, "架构": {"en": "Architecture", "df": "系统的整体搭法——有哪几个部件、各自干什么、怎么配合。"}, "工作流": {"en": "Workflow", "df": "把任务拆成固定步骤，一步步执行，像流水线。"}, "并行": {"en": "Parallel", "df": "几件互不依赖的事同时干，节省时间。"}, "上下文": {"en": "Context", "df": "模型做决定时能看到的信息范围。给太多没用的，反而会干扰它。"}, "护栏": {"en": "Guardrails", "df": "一圈硬性规则，不管模型想干嘛都必须遵守，比如金额上限、审批要求。"}, "审计日志": {"en": "Audit log", "df": "把\"谁在什么时候做了什么\"记下来，出事能查、能追责。"}, "路由": {"en": "Routing", "df": "判断这个任务该走哪条处理路线，像路口的分流牌。"}, "幂等": {"en": "Idempotency", "df": "同一个请求重复发几次，效果跟发一次一样。比如用\"幂等键\"防止重复扣款。"}, "副作用": {"en": "Side effect", "df": "操作改变了外部世界，比如发了邮件、改了数据。相比\"只读查询\"要更谨慎。"}, "输入格式": {"en": "Input schema", "df": "规定工具参数\"必须长什么样\"的说明书，不合格式就拒绝执行。"}, "最小权限": {"en": "Least privilege", "df": "只给完成工作所需的最小权限，不多给一分，出事影响最小。"}, "节点": {"en": "Node", "df": "图里的一个\"工位\"：可以是一个函数、一次模型调用、一个等待状态、或一次人工操作。"}, "边": {"en": "Edge", "df": "工位之间的\"传送带\"，规定了什么条件下走到下一步、传什么数据。"}, "扇出 / 扇入": {"en": "Fan-out / Fan-in", "df": "扇出=把一个任务拆成几路同时跑；扇入=几路结果汇合到一起。"}, "人在环": {"en": "Human in the loop", "df": "关键决策留给人来拍板，机器不能自动放行。"}, "持久化": {"en": "Persistence", "df": "把流程进度存下来，这样等人批完还能接着跑，不会丢。"}, "有界循环": {"en": "Bounded loop", "df": "带上限的循环，\"有界\"=有边界，不会无限跑。"}, "预算": {"en": "Budget", "df": "允许消耗的资源上限：次数、时间、钱。"}, "评估器": {"en": "Evaluator", "df": "负责\"打分判定达标没\"的独立角色。"}, "升级": {"en": "Escalation", "df": "机器搞不定就交给人处理。"}, "交接": {"en": "Handoff", "df": "一个智能体把任务交给另一个时，传递的信息包。"}, "协调者": {"en": "Coordinator", "df": "负责分活和汇总的\"主管\"智能体。"}, "结构化数据": {"en": "Structured data", "df": "格式整齐、字段明确的数据（如 JSON），比大段文字更不容易丢信息。"}, "渐进式披露": {"en": "Progressive disclosure", "df": "信息一层层按需展示，不一次全倒出来。"}, "技能": {"en": "Skill", "df": "打包好的一块专业知识+操作步骤，需要时才加载。"}, "仓库地图": {"en": "Repository map", "df": "代码的\"目录索引\"，让 AI 快速知道东西在哪。"}, "语义记忆": {"en": "Semantic memory", "df": "对稳定偏好和模式的抽象理解，如\"这位用户喜欢简洁的回答\"。"}, "向量库": {"en": "Vector store", "df": "按\"意思相近\"来搜索的存储，适合模糊的语义记忆。"}, "置信度": {"en": "Confidence", "df": "这条记忆有多可信（如 0.86）。弱信号不要轻易记。"}, "来源溯源": {"en": "Provenance", "df": "记下这条记忆从哪来、什么时候、谁给的，方便核对。"}, "轨迹": {"en": "Trajectory", "df": "智能体一路走来的步骤序列。"}, "大模型裁判": {"en": "LLM judge", "df": "用另一个模型来打分，只在\"需要理解意思\"时才用。"}, "评分标准": {"en": "Rubric", "df": "打分的评分细则，规定各项怎么算分。"}, "回归": {"en": "Regression", "df": "改了东西之后，原本好的功能变坏了。"}, "闸门": {"en": "Gate", "df": "发布路上的一道关卡，不过不许往下走。"}, "灰度发布": {"en": "Canary rollout", "df": "先只放给一小部分用户试，没问题再全面放开。"}, "回滚": {"en": "Rollback", "df": "出问题了能一键退回上一个好版本。"}, "可观测性": {"en": "Observability", "df": "通过记录的数据，能看清系统内部在干什么的能力。"}, "追踪": {"en": "Trace", "df": "一次运行的完整事件链，串起来能回放整个过程。"}, "提示词": {"en": "Prompt", "df": "给模型的指令文字，规定角色、规则、输出格式。"}, "生成 vs 审查": {"en": "Generation vs Critique", "df": "\"做\"和\"挑错\"交给不同角色，避免自己既当运动员又当裁判。"}, "全新上下文": {"en": "Fresh context", "df": "审查者不带着执行时的聊天记录，从零开始看，更客观。"}};
  var pop=null, cur=null;
  function ensurePop(){
    if(pop)return pop;
    pop=document.createElement('div');pop.className='term-pop';pop.id='termPop';
    document.body.appendChild(pop);return pop;
  }
  function closePop(){
    if(pop){pop.classList.remove('show');cur=null}
    document.removeEventListener('click',onDoc,false);
  }
  function onDoc(e){
    var tg=e.target;
    if(cur&&(cur.contains(tg)||(pop&&pop.contains(tg))))return;
    closePop();
  }
  document.addEventListener('click',function(e){
    var t=e.target.closest?e.target.closest('.term-link'):null;
    if(!t)return;
    /* 仅课程正文（课节内、非试题区）弹出解释；术语速查表与测试题不加此能力 */
    var sec=t.closest('section.lesson');
    if(!sec||!/^c\d+$/.test(sec.id||''))return;
    if(t.closest('.quiz'))return;
    e.preventDefault();
    var term=t.getAttribute('data-term');
    var d=TERMS[term];
    if(!d)return;
    if(cur===t){closePop();return}
    closePop();
    cur=t;
    var p=ensurePop();
    p.innerHTML='<div class="tp-nm">'+term+(d.en?'<span class="en">'+d.en+'</span>':'')+'</div>'+
      '<div class="tp-df"><b>'+d.df+'</b></div>'+
      '<a href="#gloss">查看完整术语速查表 →</a>';
    var r=t.getBoundingClientRect();
    p.classList.add('show');
    var pw=p.offsetWidth, ph=p.offsetHeight;
    var left=Math.max(10,Math.min(window.innerWidth-pw-10,r.left+r.width/2-pw/2));
    var top=r.top-ph-10;
    if(top<70)top=r.bottom+10;
    p.style.left=left+'px';
    p.style.top=top+'px';
    setTimeout(function(){document.addEventListener('click',onDoc)},0);
  });
  window.addEventListener('scroll',function(){if(cur)closePop()},{passive:true});
})();


var QUIZ_BANK={"board1":{"chapters":[0,1,2,3,4],"items":[{"q":"一个客服 Agent 要验证「取消订单」干得对不对，该看什么？","o":["GPQA 考试分数","模型参数量","针对自己业务设计的产品评估","官网宣传页"],"a":2,"e":"✓ 跑分接触不到你的系统，只有自己设计的产品评估能验证业务动作。","s":"课程自测"},{"q":"建议的「最低配评估」是什么？","o":["人工翻看 20-50 条输出","买一套评估平台","先训练一个 judge","写 100 条单元测试"],"a":0,"e":"✓ 从错误分析开始：每次大改动花 30 分钟看 20-50 条输出，别先搭基础设施。","s":"课程自测"},{"q":"错误分析的第一步「开放编码」该怎么做？","o":["让 LLM 自动打分","先写好评分细则","只用用户投诉数据","自己看 30 条随手记失败笔记"],"a":3,"e":"✓ 自己至少看 30 条、记自由笔记；先看数据再定标准，避免漏掉没想到的问题。","s":"课程自测"},{"q":"给一个失败模式养 LLM judge，需要多少人标例子？","o":["5-10 条","100-200 条","30 条","越多越好，一万条"],"a":1,"e":"✓ 每个失败模式标 100-200 条，再按比例切成训练/开发/测试三份。","s":"课程自测"},{"q":"为什么推荐二元评估而不是 1-5 分？","o":["二元更时髦","二元不用人标","1-5 分界线主观、中分躲懒、费样本","二元更便宜"],"a":2,"e":"✓ 相邻分数界线不一致、标注者躲进中分、统计差异需要更大样本——二元全避开。","s":"课程自测"},{"q":"「Evals」这个词最常指哪两类东西？","o":["模型跑分与产品评估","训练与微调","前端与后端","分类与回归"],"a":0,"e":"出处：When you hear \"evals,\" it usually refers to one of two things: model benchmarks or product evals。","s":"What are AI Evals"},{"q":"产品评估覆盖的范围是什么？","o":["只有模型本身","只有提示词","只有用户界面","模型、提示词、检索、工具、应用代码全部"],"a":3,"e":"出处：Product evals encompass all components of your product, including the model, prompts, retrieval, tools, and application code。","s":"What are AI Evals"},{"q":"Trace 指的是什么？","o":["模型权重文件","一次用户会话的完整动作记录","日志级别","GPU 利用率曲线"],"a":1,"e":"出处：A trace is the complete record of all actions, messages, tool calls, and data retrievals from a single initial user query through to the final response。","s":"What is a trace"},{"q":"团队把开发时间的多大比例花在错误分析与评估上？","o":["60-80%","5-10%","30%","100%"],"a":0,"e":"出处：we've spent 60-80% of our development time on error analysis and evaluation。","s":"Budget"},{"q":"「通过率 100%」按的看法意味着什么？","o":["系统完美","模型太强","样本太少","考卷太软，没在压力测试系统"],"a":3,"e":"出处：If you're passing 100% of your evals, you're likely not challenging your system enough。","s":"Budget"},{"q":"错误分析中「轴向编码」指的是什么？","o":["给模型编码","把失败笔记归类成失败清单","写测试脚本","加密日志"],"a":1,"e":"出处：Categorize the open-ended notes into a \"failure taxonomy.\" Axial coding is the most important step。","s":"Error analysis"},{"q":"「先自己标 30 条再让 agent 建议」的原因是？","o":["省 token","agent 标注要收费","防止 agent 的早期猜测带偏你的判断","30 是模型上限"],"a":2,"e":"出处：If the agent starts suggesting problems too early, its guesses can bias your judgment。","s":"Error discovery"},{"q":"「理论饱和」指的是什么状态？","o":["模型训满","数据装不下了","标注员太累","新数据不再带来新失败类型或改变现有分类"],"a":3,"e":"出处：Continue until new traces stop revealing failure modes or changing existing ones... theoretical saturation。","s":"Error discovery"},{"q":"「不是模型的错」的问题要不要记？","o":["不要，只记模型问题","要，只要让产品不好用就记","只记用户投诉","交给客服系统"],"a":1,"e":"出处：write down anything that makes the product less useful. This includes missing or broken features that have nothing to do with the model。","s":"Record problems"},{"q":"养 LLM judge 时数据切分的原则是？","o":["全部当训练集","只用测试集","训练/开发/测试分开，测试集留作终考","按日期切"],"a":2,"e":"出处：Split these examples into train, dev, and test sets... Reserve the remaining 40 to 45 percent for one final test。","s":"How many examples"},{"q":"没看数据就先写评分细则的风险是？","o":["遗漏清单外的问题，遇到「标准漂移」","细则太长","成本太高","标注变快"],"a":0,"e":"出处：Reviewers can become so focused on checking each item that they overlook problems outside the rubric。","s":"Reference answer"},{"q":"什么时候适合用合成数据？","o":["永远优先","没流量时起步错误分析，或测试真实数据里很少出现的已知失败","只有英文场景","生产监控"],"a":1,"e":"出处：Use synthetic data to start error analysis before you have enough production traffic...","s":"Synthetic data"},{"q":"合成数据的局限是什么？","o":["太贵","生成太慢","无法告诉你失败在生产里多常见，可能漏掉领域细节","模型不支持"],"a":2,"e":"出处：Synthetic data cannot tell you how common a failure is in production。","s":"Synthetic data"},{"q":"造合成数据的推荐做法是？","o":["先定义维度，手写 20 个组合，再两步生成","直接让 LLM「给我一些测试问题」","抄竞品的测试集","随机造词"],"a":0,"e":"出处：A common mistake is prompting an LLM to \"give me test queries\" without structure... Define important dimensions first。","s":"Synthetic data"},{"q":"判定「知道不知道自己不知道」（拒答能力）怎么考？","o":["看回答长度","只考知识题","看模型自评分数","可答/不可答两类问题均衡出卷，全对才 Pass"],"a":3,"e":"出处：construct an evaluation set with Answerable and Unanswerable Questions... \"Pass\" requires answering answerable ones while refusing unanswerable ones。","s":"Uncertainty"}]},"board2":{"chapters":[5,6,7,8,9],"items":[{"q":"怎么判断一个 LLM judge 能不能信？","o":["和人工标注对比，量 TPR 和 TNR","看模型参数量","看它输出的流畅度","多跑几次看稳定性"],"a":0,"e":"✓ 用人标数据验收：抓失败的能力（TPR）和放行正确的能力（TNR）都要达标。","s":"课程自测"},{"q":"对「幻觉分数」这类现成指标，的立场是？","o":["直接当质量成绩用","全部禁用","分越低越好","不当成绩用，可当找可疑数据的线索"],"a":3,"e":"✓ 通用指标会造成假信心；老手拿它当探索信号锁定可疑 trace，人工再看。","s":"课程自测"},{"q":"对「谁来标注」的默认建议是？","o":["全员投票","一个懂用户的行家当最终拍板人","外包给标注平台","让 AI 全标"],"a":1,"e":"✓ 仁慈独裁者：一个领域行家定标准，消除分歧也防止「人人有理」的瘫痪。","s":"课程自测"},{"q":"关于标注工具，的建议是？","o":["用 AI 编程助手自建贴合业务的工具","必须买企业级平台","在 Excel 里标","不标数据直接上线"],"a":0,"e":"✓ AI 编程时代自建只要几小时，贴合业务、迭代快 10 倍；平台的基本功反而同质化。","s":"课程自测"},{"q":"CI 里的评估考卷该怎么配？","o":["越大越好，几万条","只用生产随机数据","只测界面","小而精：核心功能+历史 bug 回归"],"a":3,"e":"✓ CI 考卷 100+ 条精心挑选：核心功能、回归题、已知边缘情况，跑得勤所以要用便宜的检查。","s":"课程自测"},{"q":"judge 和人工标注总是对不齐，第一步该干什么？","o":["换更强模型","加标注人数","检查分歧 case：常见原因是缺上下文或指令含糊","放弃 judge"],"a":2,"e":"出处：inspect where the judge disagrees with the human labels... Common issues include missing context or vague instructions。","s":"Judge disagreement"},{"q":"最常见的 judge 设计错误是？","o":["一个 judge 想同时抓太多种错误","prompt 太短","模型太新","没写英文"],"a":0,"e":"出处：The most common mistake is directing their LLM judge to catch too many different kinds of errors at once. Build a separate judge for each type of failure。","s":"Judge disagreement"},{"q":"主任务和评估能用同一个模型吗？","o":["绝对不行","只有付费版可以","只有小模型可以","通常可以：judge 任务不同，关键是和人工标注对齐"],"a":3,"e":"出处：using the same model is usually fine because the judge is doing a different task... what matters is how well your judge aligns with human judgments。","s":"Same model"},{"q":"给 judge 多少上下文合适？","o":["永远给整条 trace","只给该失败需要的那几段，不确定就做消融实验","越少越好，只给问题","给一半"],"a":1,"e":"出处：Give each judge only the parts of the trace it needs... try an ablation study。","s":"Judge context"},{"q":"评估器也可以用什么来当？","o":["任何分类器：逻辑回归、Jev 等，都要和人工标签验证","只能 LLM","只能规则","只能人"],"a":0,"e":"出处：An LLM judge that returns Pass or Fail is also a classifier... You validate Jev the same way。","s":"Jev"},{"q":"TPR（召回）低意味着什么？","o":["误报多","测试太慢","样本太少","很多真实失败没被抓住"],"a":3,"e":"出处：True positive rate... measures how many actual failures the evaluator catches. If people identify 10 failures and the evaluator catches eight, its TPR is 80%。","s":"Trust automated eval"},{"q":"TNR 低的后果是什么？","o":["漏检变多","大量误报浪费人审时间","模型变慢","考卷失效"],"a":1,"e":"出处：A high TNR helps avoid wasting people's time reviewing good outputs that were incorrectly flagged。","s":"Trust automated eval"},{"q":"测试集远差于开发集说明什么？","o":["测试集标错了","模型坏了","过拟合：评估器只学会了开发集","数据太多"],"a":2,"e":"出处：If test scores are much worse than dev scores, investigate whether you've overfit。","s":"Trust automated eval"},{"q":"为什么外包错误分析通常是大错？","o":["评估的核心是建立只有内部才有的产品直觉","外包太贵","外包质量一定差","时区问题"],"a":0,"e":"出处：The core of evaluation is building the product intuition that only comes from systematically analyzing your system's failures。","s":"Outsourcing"},{"q":"多标注者时怎么处理分歧？","o":["投票多数决","听职级高的","随机选一个","先独立标注→量 Kappa→对齐会补规则→重标"],"a":3,"e":"出处：label the same examples independently before they discuss them... Update the rubric with a definition, rule, or example that covers the disputed case。","s":"Annotation staffing"},{"q":"什么时候可以用外部标注？","o":["核心错误分析","标注越多越好","纯机械任务（查电话号码格式）或请真领域专家驻场","所有主观任务"],"a":2,"e":"出处：For highly objective, unambiguous tasks like identifying a phone number... external annotators can be used。","s":"Outsourcing"},{"q":"让 AI 输出更易评估的产品设计思路是？","o":["先展示可核对的中间产物（如带链接的抽取事实）","只给最终结果","输出更长","加个进度条"],"a":0,"e":"出处：show the extracted facts with links to the source material and let doctors correct a fact... before generating the report。","s":"Easier to evaluate"},{"q":"「Think-Aloud」协议是什么？","o":["让模型自述推理","开会大声讨论","录音存档","请专家边看边说出自己的思考过程"],"a":3,"e":"出处：Ask an expert to verbalize their thought process while reviewing a handful of traces. This method can uncover deep insights in a single one-hour session。","s":"Outsourcing"},{"q":"自建标注工具观察到的迭代提速大约是？","o":["2 倍","约 10 倍","100 倍","没有差别"],"a":1,"e":"出处：I often find that teams with custom annotation tools iterate ~10x faster。","s":"Custom tools"},{"q":"怎么管理 prompt 版本？","o":["存 Git，作为随代码一起评审和发布的软件资产","存在数据库","写在便签","用聊天记录"],"a":0,"e":"出处：My preferred approach is storing prompts in Git. This treats them as software artifacts...","s":"Prompt management"},{"q":"「不该手写 prompt 了，全交给自动优化工具」——的态度是？","o":["赞同，越早越好","只在大厂适用","只对代码生成有效","警惕：写 prompt 是外化需求的过程，优化工具无法发现新失败"],"a":3,"e":"出处：you should be skeptical of tools that promise to optimize prompts... it cannot discover new ones. Discovering new errors requires error analysis。","s":"Prompt optimization"}]},"board3":{"chapters":[10,11,12,13],"items":[{"q":"为什么不能拿慢速 LLM judge 当同步护栏？","o":["judge 太贵买不起","延迟拖垮体验，且误报拦住好输出","judge 不会说错","护栏只能用正则"],"a":1,"e":"✓ 请求路径对延迟极其敏感，慢 judge 体验崩坏；误报还会拦住正常用户。","s":"课程自测"},{"q":"评估 Agent 工作流，建议的正确顺序是？","o":["先拆每一步再看整体","只数工具调用次数","先端到端判总成绩，再对失败多的流程拆步骤","只看最终响应长度"],"a":2,"e":"✓ 先黑盒判「任务成没成」，错误分析锁定失败最多的流程，再分步诊断原因。","s":"课程自测"},{"q":"评估流程里，哪件事绝对不该交给 LLM？","o":["给失败笔记归堆","写失败分类初稿","批量标注数据分析","最初的开放编码（自己看原始数据）"],"a":3,"e":"✓ 开放编码必须自己来：不看原始数据就没有直觉，LLM 归堆会把关键差异抹平。","s":"课程自测"},{"q":"建议怎么说服团队投入评估？","o":["安利 evals 的行业趋势","自己先看数据，用失败案例和拦截战果讲故事","展示竞品都在做","把 KPI 和评估挂钩"],"a":1,"e":"✓ 别卖概念，卖发现：50-100 条数据里的失败模式+「拦下 47 个问题」的战果，结果自己会说话。","s":"课程自测"},{"q":"生产监控发现的新失败模式应该去哪？","o":["就此归档","加进 CI 考卷，防止复发","只报告给老板","删掉"],"a":1,"e":"出处：when production monitoring reveals new failure patterns... add representative examples to your CI dataset。","s":"CI vs monitoring"},{"q":"一条 eval 要不要常跑，看哪三笔账？","o":["服务器、带宽、电费","人数、工时、预算","成本、是否饱和、抓错的价值","模型、数据、算力"],"a":2,"e":"出处：The cost to run and maintain the eval... How saturated the eval is... The business value of catching this error。","s":"How often"},{"q":"「eval 全部通过」应该怎么办？","o":["庆祝","换模型","加倍样本","加难度或降频/退役——它已经没有信息量"],"a":3,"e":"出处：If the eval passes all examples, its giving you no new information... first try to make the eval more difficult。","s":"How often"},{"q":"护栏（guardrail）的特点是？","o":["事后异步跑","毫秒级、在请求路径上、拦清晰高影响的硬失败","只用 LLM","不限延迟"],"a":1,"e":"出处：Guardrails are inline safety checks that sit directly in the request/response path... typically a few milliseconds of latency budget。","s":"Guardrails"},{"q":"评估器的特点是什么？","o":["实时拦用户","只能人做","响应生成后异步跑，喂看板和改进循环，不拦人","只能测文本"],"a":2,"e":"出处：Evaluators typically run after a response is produced... Their verdicts feed dashboards, regression tests, and model-improvement loops。","s":"Guardrails"},{"q":"护栏误报（拦住正常输出）的后果是？","o":["就是生产事故，所以要保守、记录每次触发","无所谓","自动修复","只影响统计"],"a":0,"e":"出处：Because these checks are user-visible when they fire, false positives are treated as production bugs。","s":"Guardrails"},{"q":"「模型选择」该花多少力气？","o":["第一优先级","永远用最新款","先做错误分析，确认模型是瓶颈再换","每季度必换"],"a":2,"e":"出处：Start with error analysis to understand your failure modes before considering model switching。","s":"Model selection"},{"q":"「RAG 死了」的正确理解是？","o":["那篇文章只反对编码场景的朴素向量检索，检索本身依然是刚需","检索没用了","RAG 被禁用了","向量库被禁用"],"a":0,"e":"出处：The viral article claiming RAG is dead specifically argues against using naive vector database retrieval for autonomous coding agents, not RAG as a whole。","s":"Is RAG dead"},{"q":"RAG 系统的评估顺序是？","o":["先考生成","只考端到端","只考速度","先考检索（IR 指标），再考生成（验证过的 judge）"],"a":3,"e":"出处：debug retrieval first using IR metrics, then tackle generation quality using properly validated LLM judges。","s":"RAG evals"},{"q":"编码 Agent 的私有基准怎么搭？","o":["抄公开榜单","用自己组织真实内部任务+代码测试判完成","只测打字速度","用随机代码"],"a":1,"e":"出处：build a private benchmark of difficult tasks from your organization... Each task needs a working environment and code-based tests。","s":"Coding agent"},{"q":"Claude Code 团队给编码评估补了哪些单元测试盖不住的检查？","o":["文件编辑质量与是否过度工程","界面前端","网络延迟","显存占用"],"a":0,"e":"出处：Claude Code's team, for example, added evals for file edits and later for over-engineering。","s":"Coding agent"},{"q":"多轮对话失败，标注时先标哪个？","o":["全部","最后一个失败","最严重的","第一个失败（上游）"],"a":3,"e":"出处：Annotate only the first failure in the trace at first. Downstream failures often cascade from the first issue。","s":"Multi-turn"},{"q":"「N-1 测试」是什么？","o":["跑 N-1 遍","拿真实对话的前 N-1 轮，测模型接下一轮","删掉一轮数据","N 减一分之一样本"],"a":1,"e":"出处：use \"N-1 testing\" where you provide the first N-1 turns of a real conversation and test what happens next。","s":"Multi-turn"},{"q":"人工接管（handoff）场景怎么评？","o":["只评 AI 段","不评","trace 记到用户需求真正解决为止，把交接本身当潜在失败模式","只看工单量"],"a":2,"e":"出处：The trace continues until the user's need is resolved... Many failures occur at handoff boundaries。","s":"Human handoffs"},{"q":"复杂多步工作流要先修哪类失败？","o":["末端格式","都不修","只修贵的","流程类失败（更确定更好调）"],"a":3,"e":"出处：Process failures are often easier to debug since they're more deterministic, so tackle them first。","s":"Multi-step"},{"q":"结果指标和过程指标的关系是？","o":["只看结果","都要：结果验对不对，过程验效率，过程先调","只看过程","互斥"],"a":1,"e":"出处：Use both outcome and process metrics... Process failures are often easier to debug。","s":"Multi-step"},{"q":"Agent 分步诊断要检查哪些组件？","o":["只有工具选择","只有响应速度","工具选择/参数抽取/错误处理/上下文保持/效率/目标节点","只有 token 数"],"a":2,"e":"出处：score individual components such as: Tool choice... Parameter extraction... Error handling... Context retention... Efficiency... Goal checkpoints。","s":"Agentic workflows"},{"q":"对工具调用的测试包含哪四样？","o":["工具名、参数、返回结果、对状态的改变","只有工具名","只有返回值","只有参数"],"a":0,"e":"出处：Test the tool name, arguments, result, and resulting state as separate checks。","s":"Agentic workflows"},{"q":"评估中使用 LLM 的一句话总纲是？","o":["全自动最省钱","LLM 加速你已经学会的事，人负责看数据和拍板","LLM 代替人看数据","不用 LLM"],"a":1,"e":"出处：start by examining data manually... Use LLMs to scale what you've learned, not to avoid looking at data。","s":"LLM in evals"},{"q":"评估团队的最终目标是？","o":["搭建大平台","多招标注员","用考试结果持续改进产品，让失败被拦在用户之前","消灭所有 bug"],"a":2,"e":"出处：we caught 47 issues before users saw them... Let results instead of methods lead the conversation。","s":"Making the case"}]},"board4":{"chapters":[],"items":[{"q":"「Evals」这个词最常指哪两类东西？","o":["模型跑分与产品评估","训练与微调","前端与后端","分类与回归"],"a":0,"e":"出处：When you hear \"evals,\" it usually refers to one of two things: model benchmarks or product evals。","s":"What are AI Evals"},{"q":"产品评估覆盖的范围是什么？","o":["只有模型本身","只有提示词","只有用户界面","模型、提示词、检索、工具、应用代码全部"],"a":3,"e":"出处：Product evals encompass all components of your product, including the model, prompts, retrieval, tools, and application code。","s":"What are AI Evals"},{"q":"Trace 指的是什么？","o":["模型权重文件","一次用户会话的完整动作记录","日志级别","GPU 利用率曲线"],"a":1,"e":"出处：A trace is the complete record of all actions, messages, tool calls, and data retrievals from a single initial user query through to the final response。","s":"What is a trace"},{"q":"团队把开发时间的多大比例花在错误分析与评估上？","o":["60-80%","5-10%","30%","100%"],"a":0,"e":"出处：we've spent 60-80% of our development time on error analysis and evaluation。","s":"Budget"},{"q":"「通过率 100%」按的看法意味着什么？","o":["系统完美","模型太强","样本太少","考卷太软，没在压力测试系统"],"a":3,"e":"出处：If you're passing 100% of your evals, you're likely not challenging your system enough。","s":"Budget"},{"q":"judge 和人工标注总是对不齐，第一步该干什么？","o":["换更强模型","加标注人数","检查分歧 case：常见原因是缺上下文或指令含糊","放弃 judge"],"a":2,"e":"出处：inspect where the judge disagrees with the human labels... Common issues include missing context or vague instructions。","s":"Judge disagreement"},{"q":"最常见的 judge 设计错误是？","o":["一个 judge 想同时抓太多种错误","prompt 太短","模型太新","没写英文"],"a":0,"e":"出处：The most common mistake is directing their LLM judge to catch too many different kinds of errors at once. Build a separate judge for each type of failure。","s":"Judge disagreement"},{"q":"主任务和评估能用同一个模型吗？","o":["绝对不行","只有付费版可以","只有小模型可以","通常可以：judge 任务不同，关键是和人工标注对齐"],"a":3,"e":"出处：using the same model is usually fine because the judge is doing a different task... what matters is how well your judge aligns with human judgments。","s":"Same model"},{"q":"给 judge 多少上下文合适？","o":["永远给整条 trace","只给该失败需要的那几段，不确定就做消融实验","越少越好，只给问题","给一半"],"a":1,"e":"出处：Give each judge only the parts of the trace it needs... try an ablation study。","s":"Judge context"},{"q":"评估器也可以用什么来当？","o":["任何分类器：逻辑回归、Jev 等，都要和人工标签验证","只能 LLM","只能规则","只能人"],"a":0,"e":"出处：An LLM judge that returns Pass or Fail is also a classifier... You validate Jev the same way。","s":"Jev"},{"q":"TPR（召回）低意味着什么？","o":["误报多","测试太慢","样本太少","很多真实失败没被抓住"],"a":3,"e":"出处：True positive rate... measures how many actual failures the evaluator catches. If people identify 10 failures and the evaluator catches eight, its TPR is 80%。","s":"Trust automated eval"},{"q":"生产监控发现的新失败模式应该去哪？","o":["就此归档","加进 CI 考卷，防止复发","只报告给老板","删掉"],"a":1,"e":"出处：when production monitoring reveals new failure patterns... add representative examples to your CI dataset。","s":"CI vs monitoring"},{"q":"一条 eval 要不要常跑，看哪三笔账？","o":["服务器、带宽、电费","人数、工时、预算","成本、是否饱和、抓错的价值","模型、数据、算力"],"a":2,"e":"出处：The cost to run and maintain the eval... How saturated the eval is... The business value of catching this error。","s":"How often"},{"q":"「eval 全部通过」应该怎么办？","o":["庆祝","换模型","加倍样本","加难度或降频/退役——它已经没有信息量"],"a":3,"e":"出处：If the eval passes all examples, its giving you no new information... first try to make the eval more difficult。","s":"How often"},{"q":"护栏（guardrail）的特点是？","o":["事后异步跑","毫秒级、在请求路径上、拦清晰高影响的硬失败","只用 LLM","不限延迟"],"a":1,"e":"出处：Guardrails are inline safety checks that sit directly in the request/response path... typically a few milliseconds of latency budget。","s":"Guardrails"},{"q":"评估器的特点是什么？","o":["实时拦用户","只能人做","响应生成后异步跑，喂看板和改进循环，不拦人","只能测文本"],"a":2,"e":"出处：Evaluators typically run after a response is produced... Their verdicts feed dashboards, regression tests, and model-improvement loops。","s":"Guardrails"},{"q":"护栏误报（拦住正常输出）的后果是？","o":["就是生产事故，所以要保守、记录每次触发","无所谓","自动修复","只影响统计"],"a":0,"e":"出处：Because these checks are user-visible when they fire, false positives are treated as production bugs。","s":"Guardrails"}]}};

/* ===== 章节测 / 全书测引擎 ===== */
(function(){
  'use strict';
  function $(s){return document.querySelector(s)}
  function $$(s){return Array.prototype.slice.call(document.querySelectorAll(s))}
  function shuffle(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a}
  var EXAMS={
    b1:{name:'入门 · 先建立直觉',bank:'board1',n:5},
    b2:{name:'核心 · 两种控制系统',bank:'board2',n:5},
    b3:{name:'大脑 · 知识与记忆',bank:'board3',n:5},
    b4:{name:'可靠 · 怎么保证质量',bank:'board4',n:5},
    b5:{name:'落地 · 从想法到产品',bank:'board5',n:5},
    final:{name:'全书综合测试',bank:'all',n:20}
  };
  var cur=null,answers=[],idx=0;
  function pick(bankName,n){
    var pool=[];
    if(bankName==='all'){
      Object.keys(QUIZ_BANK).forEach(function(k){pool=pool.concat(QUIZ_BANK[k].items)});
    }else pool=QUIZ_BANK[bankName].items.slice();
    return shuffle(pool.slice()).slice(0,n)
  }
  function start(key){
    var cfg=EXAMS[key];if(!cfg)return;
    cur={key:key,cfg:cfg,qs:pick(cfg.bank,cfg.n)};
    answers=[];idx=0;
    $('#examTitle').textContent=cfg.name;
    $('#examroom').hidden=false;
    $('#examResult').innerHTML='';
    render();
    var room=$('#examroom');if(room&&room.scrollIntoView){try{room.scrollIntoView({behavior:'smooth',block:'start'})}catch(e){}}
  }
  function render(){
    var q=cur.qs[idx];
    $('#examProg').textContent='第 '+(idx+1)+' 题 / 共 '+cur.qs.length+' 题';
    var h='<div class="eq"><div class="eq-q">Q'+(idx+1)+'. '+q.q+'</div><div class="eq-opts">';
    for(var i=0;i<q.o.length;i++){
      var cls=answers[idx]===undefined?'':(i===q.a?' right':(i===answers[idx]?' wrong':''));
      h+='<button type="button" data-eo="'+i+'"'+(answers[idx]!==undefined?' disabled':'')+' class="'+cls+'">'+String.fromCharCode(65+i)+'. '+q.o[i]+'</button>'
    }
    h+='</div>';
    if(answers[idx]!==undefined){
      h+='<div class="eq-exp">'+(answers[idx]===q.a?'✓ 答对了。':'✕ 正确答案：'+String.fromCharCode(65+q.a)+'. '+q.o[q.a])+' '+q.e+'</div>';
      h+='<div class="exam-src">出处：'+q.s+'</div>';
      if(idx===cur.qs.length-1)h+='<button type="button" id="examSubmit2" style="margin-top:12px;width:100%;border:none;border-radius:10px;background:var(--brand);color:#fff;font-weight:800;padding:12px;cursor:pointer">交卷看分</button>';
      else h+='<button type="button" id="examNext2" style="margin-top:12px;width:100%;border:1.5px solid var(--brand);background:var(--brand-soft);color:var(--brand);font-weight:800;padding:11px;border-radius:10px;cursor:pointer">下一题</button>';
    }
    h+='</div>';
    $('#examQ').innerHTML=h;
    $('#examPrev').hidden=idx===0;
    $('#examNext').hidden=true;
    $('#examSubmit').hidden=true;
    /* 交卷后题目区整体锁定：隐藏导航与选项，避免 prev 复活题目与结果并存 */
    $$('#examQ [data-eo]').forEach(function(b){
      b.addEventListener('click',function(){
        if(answers[idx]!==undefined)return;
        var i=Number(b.getAttribute('data-eo'));
        answers[idx]=i;
        if(window.__buzz)window.__buzz(i===q.a?'light':'medium');
        render();
      })
    });
    var nx=$('#examNext2');
    if(nx)nx.addEventListener('click',function(){if(idx<cur.qs.length-1){idx++;render()}});
    var sb=$('#examSubmit2');
    if(sb)sb.addEventListener('click',finish);
  }
  function lockExam(){
    $('#examQ').innerHTML='';
    $('#examPrev').hidden=true;
    $('#examNext').hidden=true;
    $('#examSubmit').hidden=true;
  }
  function finish(){
    lockExam();
    var right=0;
    cur.qs.forEach(function(q,i){if(answers[i]===q.a)right++});
    var total=cur.qs.length;
    var pct=Math.round(right/total*100);
    var msg;
    if(pct===100)msg='满分！你已经摸到 Evals 内行的门了';
    else if(pct>=80)msg='优秀！这个板块你已经吃透了。';
    else if(pct>=60)msg='👍 及格！错题解析回看看。';
    else msg='🌱 别急，回对应课程再读一遍，测试随时再来。';
    $('#examResult').innerHTML='<div class="final-line">'+right+' / '+total+'（'+pct+' 分）</div><div style="text-align:center;font-size:.86rem">'+msg+'</div>';
    if(window.__buzz)window.__buzz(right/total>=0.8?'light':'medium');
    if(cur.key==='final'){
      if(window.__showCertActions)window.__showCertActions(right,total);
    }
    var note=$('#examResult');
    if(note)note.innerHTML+='<p style="text-align:center;font-size:.7rem;color:var(--faint);margin-top:10px">每题都标注了出处，可回对应课程复查。</p>'
  }
  document.addEventListener('click',function(e){
    var b=e.target.closest?e.target.closest('[data-examstart]'):null;
    if(b){start(b.getAttribute('data-examstart'));return}
    if(e.target.id==='examPrev'&&idx>0){idx--;render()}
    if(e.target.id==='examNext'&&idx<cur.qs.length-1){idx++;render()}
    if(e.target.id==='examSubmit')finish();
  })
})();
