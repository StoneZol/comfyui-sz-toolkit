// Small deterministic illustrations keep the demo offline and out of the model catalog.
export function artwork(t) {
  const box=document.createElement("div");
  box.className="szp-art";
  if(!t) {box.textContent="Pending"; return box;}
  const [sky,haze,sun,far,mid,near]=({
    Sunrise:["#70588c","#ffc499","#fff2c4","#bb7990","#714967","#27243f"],
    "Blue hour":["#182451","#87c9dd","#e7faff","#6586b3","#385089","#131c42"],
    Sunset:["#7b335e","#ff9253","#ffda82","#cc5256","#832e56","#351938"],
    Mist:["#547784","#e4e6d3","#fff8d8","#8faea8","#477678","#163846"]
  })[t.Light];
  let seed=t.seed;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const x=75+rand()*180, y=57+rand()*30;
  const ridge=(base,amp,color)=> {
    let line="M0 180";
    for(let i=0;i<=320;i+=10) line+=" L"+i+" "+(base-amp*(Math.abs(i-160)/160+rand()*.32));
    return '<path fill="'+color+'" d="'+line+'V180Z"/>';
  };
  const coat={"Red coat":"#f04937","Amber coat":"#ffba44","Blue coat":"#499eff"}[t.Subject];
  const size={"Wide shot":.95,"Medium shot":1.55,"Long shot":.57}[t.Camera];
  const repeated=(n,fn)=>Array.from({length:n},fn).join("");
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
    <defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".62" stop-color="${haze}"/><stop offset="1" stop-color="${mid}"/></linearGradient></defs>
    <path fill="url(#s)" d="M0 0H320V180H0Z"/>
    <circle cx="${x}" cy="${y}" r="26" fill="${sun}"/>
    ${repeated(15,()=>`<ellipse cx="${rand()*320}" cy="${rand()*80}" rx="${10+rand()*60}" ry="1.3" fill="${haze}" opacity=".28"/>`)}
    ${ridge(111,54,far)}${ridge(118,39,mid)}
    <path d="M0 114H320V156H0Z" fill="${haze}" opacity=".7"/>
    ${repeated(55,()=>`<path d="M${rand()*320} ${115+rand()*37}h${rand()*39}" stroke="${mid}" opacity=".45"/>`)}
    ${repeated(14,()=>`<path d="M${x-18+rand()*24} ${115+rand()*30}h${rand()*23}" stroke="${sun}"/>`)}
    ${ridge(162,35,near)}
    ${repeated(40,(_,i)=>{const a=i%2?rand()*60:320-rand()*60;return `<path d="M${a} ${130-Math.pow(rand(),2)*66}L${a-7} 150h14Z" fill="${near}"/>`;})}
    <g transform="translate(${105+rand()*110} 155) scale(${size})">
    <path d="M-3 -18L-4 0M3 -18L${t.Action==="Walking"?9:4} 0" stroke="#18162c" stroke-width="4"/>
    <circle cy="-36" r="5" fill="#201a33"/>
    <path fill="${coat}" d="M-6 -30Q0 -35 6 -30L10 -9L-11 -10Z"/>
    <path fill="#fff" opacity=".25" d="M-6 -30L-11 -10L-7 -10L-3 -30Z"/>
    <path fill="#391d37" d="M-5 -33L6 -34L23 -30L7 -30L-4 -31Z"/></g>
    </svg>`;
  box.style.backgroundImage='url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
  return box;
}
