
(function(){
  var bgm=document.getElementById("bgm"), trk=document.getElementById("trk");
  if(!bgm||!trk) return;
  var SRC=[bgm.getAttribute("src"),
    "https://upload.wikimedia.org/wikipedia/commons/transcoded/b/be/Clair_de_lune_%28Claude_Debussy%29_Suite_bergamasque.ogg/Clair_de_lune_%28Claude_Debussy%29_Suite_bergamasque.ogg.mp3",
    "https://upload.wikimedia.org/wikipedia/commons/transcoded/0/0b/Also_Sprach_Zarathustra_-_Einleitung.ogg/Also_Sprach_Zarathustra_-_Einleitung.ogg.mp3"];
  try{var k=localStorage.getItem("vguft-track"); if(k&&SRC[+k]){trk.value=k; if(k!=="0") bgm.src=SRC[+k];}}catch(e){}
  trk.addEventListener("change",function(){
    var playing=!bgm.paused, v=bgm.volume;
    bgm.src=SRC[+trk.value]; bgm.load(); bgm.volume=v;
    try{localStorage.setItem("vguft-track",trk.value);}catch(e){}
    if(playing){var p=bgm.play(); if(p&&p.catch) p.catch(function(){});}
  });
})();
