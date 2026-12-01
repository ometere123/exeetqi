(function(){
  document.documentElement.classList.add("js");
  function copy(text, done){
    function fallback(){var t=document.createElement("textarea");t.value=text;t.setAttribute("readonly","");t.style.position="fixed";t.style.opacity="0";document.body.appendChild(t);t.select();var ok=false;try{ok=document.execCommand("copy")}catch(e){}document.body.removeChild(t);done(ok)}
    if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(text).then(function(){done(true)},fallback)}else{fallback()}
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("button[data-act]");if(!b)return;
    var h=b.closest(".hash");if(!h)return;
    if(b.dataset.act==="toggle"){var o=h.classList.toggle("open");b.setAttribute("aria-pressed",o?"true":"false");b.textContent=o?"Short":"Full";return}
    if(b.dataset.act==="copy"){copy(h.dataset.full,function(ok){var s=h.querySelector(".copied");s.textContent=ok?"Copied":"Copy failed - select the full value";clearTimeout(s._t);s._t=setTimeout(function(){s.textContent=""},2500)})}
  });
})();
