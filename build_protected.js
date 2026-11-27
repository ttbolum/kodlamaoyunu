const fs = require("fs");
const crypto = require("crypto");

const srcPath = "c:\\kodlama\\src_index.html";
const outPath = "c:\\Users\\PC\\Downloads\\index.html";
const backupPath = "c:\\kodlama\\index.orijinal.html";

// Orijinal Downloads\index.html yedeği yoksa al
if (!fs.existsSync(backupPath) && fs.existsSync(outPath)) {
  fs.copyFileSync(outPath, backupPath);
}

const raw = fs.readFileSync(srcPath, "utf8");

// <style>, <body> içeriği ve <script> çıkar
const styleMatch = raw.match(/<style>([\s\S]*?)<\/style>/i);
const bodyMatch = raw.match(/<body>([\s\S]*?)<script>/i);
const scriptMatch = raw.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);

if (!styleMatch || !bodyMatch || !scriptMatch) {
  throw new Error("HTML bölümleri ayrıştırılamadı.");
}

const payloadObj = {
  c: styleMatch[1].trim(),
  h: bodyMatch[1].trim(),
  j: scriptMatch[1].trim(),
};

const jsonBytes = Buffer.from(JSON.stringify(payloadObj), "utf8");

// Rastgele 32 byte anahtar + 16 byte tuz (salt) üret
const key = crypto.randomBytes(32);
const salt = crypto.randomBytes(16);

// RC4 + XOR katmanlı şifreleme (saf JS ile browser-agnostic, file:// uyumlu)
function rc4XorEncrypt(data, k, s) {
  const mixedKey = Buffer.alloc(k.length);
  for (let i = 0; i < k.length; i++) {
    mixedKey[i] = k[i] ^ s[i % s.length] ^ ((i * 31 + 7) & 0xff);
  }
  const S = new Uint8Array(256);
  for (let i = 0; i < 256; i++) S[i] = i;
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + S[i] + mixedKey[i % mixedKey.length]) & 0xff;
    const tmp = S[i]; S[i] = S[j]; S[j] = tmp;
  }
  const out = Buffer.alloc(data.length);
  let i = 0; j = 0;
  for (let n = 0; n < data.length; n++) {
    i = (i + 1) & 0xff;
    j = (j + S[i]) & 0xff;
    const tmp = S[i]; S[i] = S[j]; S[j] = tmp;
    const rnd = S[(S[i] + S[j]) & 0xff];
    out[n] = data[n] ^ rnd ^ s[n % s.length];
  }
  return out;
}

const encrypted = rc4XorEncrypt(jsonBytes, key, salt);
const b64Payload = encrypted.toString("base64");
const keyHex = Array.from(key).map(b => b ^ 0xa5); // Anahtarı da maskele
const saltHex = Array.from(salt).map(b => b ^ 0x5a);

// Obfuscated tarayıcı tarafı çözücü + koruma katmanı
const loaderScript = `(function(){
  var _0x1a=function(a,m){return a.map(function(x){return x^m;});};
  var _0x2b=${JSON.stringify(keyHex)};
  var _0x3c=${JSON.stringify(saltHex)};
  var _0x4d="${b64Payload}";
  var _0x5e=function(b){
    var bin=atob(b),len=bin.length,u=new Uint8Array(len);
    for(var i=0;i<len;i++)u[i]=bin.charCodeAt(i);
    return u;
  };
  var _0x6f=function(d,k,s){
    var mk=new Uint8Array(k.length);
    for(var i=0;i<k.length;i++)mk[i]=k[i]^s[i%s.length]^((i*31+7)&255);
    var S=new Uint8Array(256),j=0,t;
    for(var i=0;i<256;i++)S[i]=i;
    for(var i=0;i<256;i++){j=(j+S[i]+mk[i%mk.length])&255;t=S[i];S[i]=S[j];S[j]=t;}
    var o=new Uint8Array(d.length),i=0;j=0;
    for(var n=0;n<d.length;n++){
      i=(i+1)&255;j=(j+S[i])&255;t=S[i];S[i]=S[j];S[j]=t;
      o[n]=d[n]^S[(S[i]+S[j])&255]^s[n%s.length];
    }
    return new TextDecoder("utf-8").decode(o);
  };
  document.addEventListener("contextmenu",function(e){e.preventDefault();},false);
  document.addEventListener("dragstart",function(e){e.preventDefault();},false);
  document.addEventListener("keydown",function(e){
    var k=(e.key||"").toLowerCase();
    if(k==="f12"||(e.ctrlKey&&e.shiftKey&&(k==="i"||k==="j"||k==="c"))||(e.ctrlKey&&(k==="u"||k==="s"||k==="p"))){
      e.preventDefault();e.stopPropagation();return false;
    }
  },true);
  setInterval(function(){
    var t0=performance.now();
    (function(){}).constructor("debugger")();
    if(performance.now()-t0>120){
      document.body.innerHTML="<div style='display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;font-size:20px;color:#333'>İçerik korumalıdır. Geliştirici araçlarını kapatıp sayfayı yenileyin.</div>";
    }
  },2000);
  try{
    var _k=_0x1a(_0x2b,165),_s=_0x1a(_0x3c,90),_p=JSON.parse(_0x6f(_0x5e(_0x4d),_k,_s));
    _0x4d=null;_0x2b=null;_0x3c=null;
    var st=document.createElement("style");st.textContent=_p.c;document.head.appendChild(st);
    document.body.innerHTML=_p.h;
    var sc=document.createElement("script");sc.textContent=_p.j;document.body.appendChild(sc);
    _p=null;
  }catch(err){
    document.body.textContent="Yükleme hatası.";
  }
})();`;

const finalHtml = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Arı ile Bedenle Kodlama</title>
<style>@media print{body{display:none!important}}</style>
</head>
<body>
<noscript>Bu uygulamayı çalıştırmak için JavaScript gereklidir.</noscript>
<script>${loaderScript.replace(/\r?\n\s*/g, "")}</script>
</body>
</html>`;

fs.writeFileSync(outPath, finalHtml, "utf8");
fs.writeFileSync("c:\\kodlama\\index.html", finalHtml, "utf8");
console.log("Başarıyla oluşturuldu! Boyut:", finalHtml.length, "bayt");
