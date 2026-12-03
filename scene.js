(()=>{"use strict";const d=[{m:0,src:"media/hero-poster.jpg"},{m:120,src:"art/s1-market.jpg"},{m:300,src:"art/s2-rope.jpg"},{m:480,src:"art/s3-furnace.jpg"},{m:700,src:"art/s4-sealed.jpg"},{m:900,src:"art/s5-floor.jpg"}],z=900,W=`#version 300 es
in vec2 aPos; out vec2 vUv;
void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`,j=`#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D tCur, tNext, tNoise;
uniform vec2  uRes, uCurSize, uNextSize;
uniform float uProg;    /* 0..1 ระหว่างสองชั้น */
uniform float uTime;
uniform float uLume;    /* แสงที่เหลือตามความลึก */
uniform vec2  uPar;     /* พารัลแลกซ์จากสโครล */

/* cover: ให้ภาพเต็มกรอบโดยไม่ยืดผิดสัดส่วน
   🔴 รอบแรกเขียนเป็น "หาร" -> จอแนวตั้ง (390x844) สุ่มพิกัด x ตั้งแต่ -1.42 ถึง 2.42
      = อยู่นอกเท็กซ์เจอร์ทั้งใบ -> CLAMP_TO_EDGE คืนขอบภาพซึ่งมืด -> จอมือถือดำสนิททั้งหน้า
      ส่วนจอกว้างบังเอิญออกนอกแค่ 5% เลยดูเหมือนใช้ได้ ซึ่งเป็นกับดักที่ทำให้ไม่เห็นบั๊ก
   ที่ถูกคือ "คูณ": ย่อช่วง uv ลงเพื่อครอปด้านที่ยาวเกิน */
vec2 cover(vec2 uv, vec2 img, vec2 res){
  float ra = res.x / res.y, ia = img.x / img.y;
  vec2 s = ra > ia ? vec2(1.0, ra / ia) : vec2(ia / ra, 1.0);
  return (uv - 0.5) / s + 0.5;
}
vec2 zoomAt(vec2 uv, float k, vec2 c){ return (uv - c) / k + c; }

void main(){
  vec2 uv = vUv;
  float p = clamp(uProg, 0.0, 1.0);

  /* จุดที่ภาพสลาย = "ใต้เท้า" ไม่ใช่กลางจอ  เพราะเรากำลังลงไปข้างล่าง */
  vec2 c = vec2(0.5, 0.34);

  /* ใบเก่าซูมเข้า ใบใหม่ซูมออกมารับ = ดันทะลุ ไม่ใช่ crossfade
     ค่านี้คือหัวใจของความรู้สึก "ต่อกัน" */
  vec2 uvCur  = zoomAt(uv, mix(1.0, 1.34, p), c) + uPar;
  vec2 uvNext = zoomAt(uv, mix(1.34, 1.0, p), c) + uPar * 0.55;

  vec3 cur  = texture(tCur,  cover(uvCur,  uCurSize,  uRes)).rgb;
  vec3 nxt  = texture(tNext, cover(uvNext, uNextSize, uRes)).rgb;

  /* หน้ากาก: ไล่จากล่างขึ้นบน (ชั้นใหม่โผล่ขึ้นมารับเรา)
     แล้วกวนขอบด้วย noise 2 ชั้นที่เลื่อนคนละความเร็ว -> ขอบเป็นรอยหมึกซึม ไม่ใช่เส้นตรง */
  vec2 a = vec2(uv.x * (uRes.x / uRes.y), uv.y);
  float n1 = texture(tNoise, a * 0.9  - vec2(0.0, uTime * 0.010)).r;
  float n2 = texture(tNoise, a * 2.7  + vec2(uTime * 0.006, 0.0)).r;
  float ink = n1 * 0.68 + n2 * 0.32;

  float band = 0.34;                       /* ความกว้างของขอบที่กำลังสลาย */
  /* 🔴 รอบแรกไล่ edge จาก -band ไป 1+band ซึ่งทำให้ที่ p=0 ค่า m=1 -> โชว์ "ภาพชั้นถัดไป" ตั้งแต่ยังไม่เลื่อน
     (อาการ: ที่ปากเหวขึ้นภาพตลาดชั้น 013 แทนภาพปากเหว)
     ต้องไล่กลับทาง: เริ่มสูงกว่าค่าสูงสุดของหน้ากาก แล้วลดลงจนต่ำกว่าค่าต่ำสุด */
  float edge = mix(1.0 + band, -band, p);
  float m = smoothstep(edge - band, edge + band, (1.0 - uv.y) + (ink - 0.5) * 0.42);

  vec3 col = mix(cur, nxt, m);

  /* เส้นหมึกตรงแนวที่กำลังสลาย
     รอบแรกใช้สีชอล์ก (0.62,0.70,0.28) แรง .16 -> ย้อมเขียวเป็นแถบกว้างทั้งมุมจอ
     รอยต่อควรอ่านเป็น "แสงที่ลอดจากชั้นถัดไป" ไม่ใช่แถบสี -> แคบลงมาก + อุ่น + เบา */
  float seam = exp(-pow((m - 0.5) * 11.0, 2.0)) * step(0.02, p) * step(p, 0.98);
  col += vec3(1.00, 0.86, 0.62) * seam * 0.055;

  /* แสงหรี่ลงตามความลึก — ทำที่นี่ที่เดียว ทั้งหน้าจึงมืดลงพร้อมกัน */
  col *= mix(0.34, 1.0, uLume);
  o = vec4(col, 1.0);
}`,O=`#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D tSrc; uniform float uThresh;
void main(){
  vec3 c = texture(tSrc, vUv).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  o = vec4(c * smoothstep(uThresh, uThresh + 0.28, l), 1.0);
}`,Y=`#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D tSrc; uniform vec2 uDir;   /* (1/w,0) หรือ (0,1/h) */
void main(){
  vec3 s = texture(tSrc, vUv).rgb * 0.2270270270;
  s += texture(tSrc, vUv + uDir * 1.3846153846).rgb * 0.3162162162;
  s += texture(tSrc, vUv - uDir * 1.3846153846).rgb * 0.3162162162;
  s += texture(tSrc, vUv + uDir * 3.2307692308).rgb * 0.0702702703;
  s += texture(tSrc, vUv - uDir * 3.2307692308).rgb * 0.0702702703;
  o = vec4(s, 1.0);
}`,V=`#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D tSrc, tB1, tB2, tB3;
uniform float uBloom, uTime, uGrain, uVig;
uniform float uBot;    /* ความเข้มแผ่นฉาบล่าง (จอแคบต้องเข้มกว่า) */
uniform vec3  uCopy;   /* x0, x1 (UV) ของคอลัมน์ข้อความจริง + ความแรง */

/* ACES แบบย่อ — ถ้าไม่ tone map ส่วนสว่างจะแบนเป็นแผ่นขาว */
vec3 aces(vec3 x){
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main(){
  vec3 c = texture(tSrc, vUv).rgb;
  vec3 b = texture(tB1, vUv).rgb * 0.55
         + texture(tB2, vUv).rgb * 0.32
         + texture(tB3, vUv).rgb * 0.20;
  c += b * uBloom;
  c = aces(c * 1.06);

  /* 🔴 รอบแรกเขียนแผ่นฉาบ 3 ตัว (ล่าง / บน / คอลัมน์ข้อความ) แล้ว "คูณกัน"
     ผลคือที่จอแคบ ทั้งสามซ้อนกันจนภาพดำสนิท ตัวหนังสือหายไปกับพื้น (วัดได้ n=0 glyph)
     แผ่นฉาบต้องเอา "ตัวที่เข้มที่สุด" ไม่ใช่ผลคูณ — ไม่งั้นยิ่งเพิ่มยิ่งดับภาพ */
  vec2 d = vUv - 0.5;
  float sBot  = smoothstep(0.40, 1.02, vUv.y) * uBot;
  float sTop  = smoothstep(0.24, 0.0,  vUv.y) * 0.42;
  float sCopy = (1.0 - smoothstep(uCopy.x - 0.06, uCopy.y + 0.10, vUv.x)) * uCopy.z;
  float shade = clamp(max(max(sBot, sTop), sCopy), 0.0, 1.0);
  c = mix(c, c * 0.16, shade);
  c *= mix(1.0, 1.0 - dot(d, d) * 1.15, uVig);

  /* เกรนเป็นการ "คูณ" ไม่ใช่บวก -> จุดดำสนิทไม่ถูกยกขึ้นเป็นสีเทา */
  float g = hash(vUv * 1024.0 + fract(uTime) * 91.7);
  c *= 1.0 + (g - 0.5) * uGrain;
  o = vec4(c, 1.0);
}`;function I(t,e,u){const m=t.createShader(e);if(t.shaderSource(m,u),t.compileShader(m),!t.getShaderParameter(m,t.COMPILE_STATUS))throw new Error(t.getShaderInfoLog(m)+`
`+u.split(`
`).slice(0,6).join(`
`));return m}function S(t,e){const u=t.createProgram();if(t.attachShader(u,I(t,t.VERTEX_SHADER,W)),t.attachShader(u,I(t,t.FRAGMENT_SHADER,e)),t.linkProgram(u),!t.getProgramParameter(u,t.LINK_STATUS))throw new Error(t.getProgramInfoLog(u));return u}function C(t,e,u){const m=t.createTexture();t.bindTexture(t.TEXTURE_2D,m),t.texImage2D(t.TEXTURE_2D,0,t.RGBA,e,u,0,t.RGBA,t.UNSIGNED_BYTE,null),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE);const A=t.createFramebuffer();return t.bindFramebuffer(t.FRAMEBUFFER,A),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,m,0),t.bindFramebuffer(t.FRAMEBUFFER,null),{t:m,f:A,w:e,h:u}}function H(t,e){const u=new Uint8Array(e*e),m=(T,v)=>{const x=Math.sin(T%e*127.1+v%e*311.7)*43758.5453;return x-Math.floor(x)},A=(T,v,x)=>{const E=Math.floor(T*x),a=Math.floor(v*x),s=T*x-E,f=v*x-a,p=s*s*(3-2*s),P=f*f*(3-2*f),c=m(E,a),_=m(E+1,a),U=m(E,a+1),X=m(E+1,a+1);return(c*(1-p)+_*p)*(1-P)+(U*(1-p)+X*p)*P};for(let T=0;T<e;T++)for(let v=0;v<e;v++){const x=v/e,E=T/e;let a=0,s=.5,f=4;for(let p=0;p<4;p++)a+=A(x,E,f)*s,s*=.5,f*=2;u[T*e+v]=Math.max(0,Math.min(255,a*255))}const F=t.createTexture();return t.bindTexture(t.TEXTURE_2D,F),t.texImage2D(t.TEXTURE_2D,0,t.R8,e,e,0,t.RED,t.UNSIGNED_BYTE,u),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.REPEAT),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.REPEAT),F}function k(){const t=document.getElementById("scene");if(!t)return null;const e=t.getContext("webgl2",{alpha:!1,antialias:!1,depth:!1,powerPreference:"high-performance"});if(!e)return null;const u={mix:S(e,j),bright:S(e,O),blur:S(e,Y),out:S(e,V)},m=e.createVertexArray();e.bindVertexArray(m);const A=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,A),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0);const F=H(e,256),T=d.map(()=>null),v=d.map(()=>[1920,1080]);let x=0;d.forEach((o,n)=>{const r=new Image;r.decoding="async",r.onload=()=>{const R=e.createTexture();e.bindTexture(e.TEXTURE_2D,R),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,r),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),T[n]=R,v[n]=[r.naturalWidth,r.naturalHeight],++x===1&&document.documentElement.classList.add("hasScene"),_=!0},r.src=o.src});let E=null,a=[],s=0,f=0,p=1;function P(){p=Math.min(window.devicePixelRatio||1,1.5);const o=Math.round(innerWidth*p),n=Math.round(innerHeight*p);if(!(o===s&&n===f)){s=o,f=n,t.width=s,t.height=f,E&&(e.deleteTexture(E.t),e.deleteFramebuffer(E.f)),a.forEach(r=>{e.deleteTexture(r.t),e.deleteFramebuffer(r.f)}),E=C(e,s,f),a=[];for(let r=0;r<6;r++){const R=1<<(r>>1);a.push(C(e,Math.max(2,s>>2+(r>>1)),Math.max(2,f>>2+(r>>1))))}_=!0}}const c={m:0,lume:1,parX:0,parY:0,copy0:0,copy1:.45,copyK:.55};let _=!0,U=0,X=performance.now();function w(o){let n=0;for(;n<d.length-2&&o>d[n+1].m;)n++;const r=d[n],R=d[n+1];return{i:n,j:n+1,p:Math.max(0,Math.min(1,(o-r.m)/(R.m-r.m)))}}const y={},i=(o,n)=>{const r=o+"|"+n;return r in y||(y[r]=e.getUniformLocation(u[o],n)),y[r]},l=()=>e.drawArrays(e.TRIANGLES,0,3);function D(o){e.bindFramebuffer(e.FRAMEBUFFER,o?o.f:null),e.viewport(0,0,o?o.w:s,o?o.h:f)}function h(o,n){e.activeTexture(e.TEXTURE0+o),e.bindTexture(e.TEXTURE_2D,n)}function K(o){const n=(o-X)/1e3,r=w(c.m),R=T[r.i],M=T[r.j];if(!(!R&&!M)){D(E),e.useProgram(u.mix),h(0,R||M),e.uniform1i(i("mix","tCur"),0),h(1,M||R),e.uniform1i(i("mix","tNext"),1),h(2,F),e.uniform1i(i("mix","tNoise"),2),e.uniform2f(i("mix","uRes"),s,f),e.uniform2f(i("mix","uCurSize"),v[r.i][0],v[r.i][1]),e.uniform2f(i("mix","uNextSize"),v[r.j][0],v[r.j][1]),e.uniform1f(i("mix","uProg"),r.p),e.uniform1f(i("mix","uTime"),n),e.uniform1f(i("mix","uLume"),c.lume),e.uniform2f(i("mix","uPar"),c.parX,c.parY),l(),e.useProgram(u.bright),D(a[0]),h(0,E.t),e.uniform1i(i("bright","tSrc"),0),e.uniform1f(i("bright","uThresh"),.62),l(),e.useProgram(u.blur);for(let b=0;b<3;b++){const g=b===0?a[0]:a[b*2-1],L=a[b*2],N=a[b*2+1];D(L),h(0,g.t),e.uniform1i(i("blur","tSrc"),0),e.uniform2f(i("blur","uDir"),1/L.w,0),l(),D(N),h(0,L.t),e.uniform2f(i("blur","uDir"),0,1/N.h),l()}e.useProgram(u.out),D(null),h(0,E.t),e.uniform1i(i("out","tSrc"),0),h(1,a[1].t),e.uniform1i(i("out","tB1"),1),h(2,a[3].t),e.uniform1i(i("out","tB2"),2),h(3,a[5].t),e.uniform1i(i("out","tB3"),3),e.uniform1f(i("out","uBloom"),.42),e.uniform1f(i("out","uTime"),n),e.uniform1f(i("out","uGrain"),.075),e.uniform1f(i("out","uVig"),.55),e.uniform3f(i("out","uCopy"),c.copy0,c.copy1,c.copyK),e.uniform1f(i("out","uBot"),s/Math.max(f,1)<1?.92:.72),l()}}function G(o){U=requestAnimationFrame(G),!document.hidden&&(K(o),_=!1)}return addEventListener("resize",P,{passive:!0}),P(),U=requestAnimationFrame(G),{set(o,n,r,R){c.m=Math.max(0,Math.min(z,o)),c.lume=n,c.parX=r||0,c.parY=R||0,_=!0},copyBand(o,n,r){c.copy0=o,c.copy1=n,c.copyK=r===void 0?.9:r,_=!0},state:()=>({...c,pair:w(c.m),loaded:x,W:s,H:f,dpr:p}),stop(){U&&cancelAnimationFrame(U),U=0}}}let B=null;try{B=k()}catch(t){console.error("[scene]",t),B=null}window.__scene=B})();
