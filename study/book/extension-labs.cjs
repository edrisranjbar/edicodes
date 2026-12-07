function calculateExperiment(id,n) {
 switch(id) {
  case 8: return [['واریانس حفظ‌شده (%)',5*[12,6,2].slice(0,n).reduce((a,b)=>a+b,0)]];
  case 9: {
   const groups=[[],[]];
   let error=0;
   for(const x of [1,3,7,9]){
    const a=x*x,b=(x-n)**2;
    groups[a<=b?0:1].push(x);
    error+=Math.min(a,b);
   }
   return [['تعداد گروه اول',groups[0].length],['تعداد گروه دوم',groups[1].length],['مجموع فاصله‌های مربعی',error]];
  }
  case 10: return [['مقدار خام',2*n-7],['خروجی ReLU',Math.max(0,2*n-7)]];
  case 11: return [['اندازهٔ گرادیان نسبی',0.5**n]];
  case 12: {
   const w=1+16*n/100;
   return [['وزن تازه',w],['هزینه پیش از گام',16],['هزینه پس از گام',(2*w-6)**2]];
  }
  case 13: return [['دسته‌های کامل',Math.floor(23/n)],['نمونه‌های دستهٔ ناقص',23%n],['تعداد دسته با باقی‌مانده',Math.ceil(23/n)]];
  case 14: return [['طول هر بُعد خروجی',Math.floor(6/n)+1]];
  default: throw new RangeError('Unknown chapter experiment');
 }
}
function initializeExperiment(id) {
 const control=document.querySelector('#book-experiment');
 const result=document.querySelector('#lab-result');
 const format=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:6});
 const update=()=>{
  document.querySelector('#book-experiment-value').textContent=format.format(Number(control.value));
  result.textContent=calculateExperiment(id,Number(control.value)).map(([name,value])=>name+': '+format.format(value)).join('؛ ');
 };
 control.addEventListener('input',update);
 update();
}
function markup([label,min,max,value,description]) {
 return `<section class="card book-lab" id="book-lab"><div class="section-kicker">آزمایشگاه تعاملی</div><h2>پیش از محاسبه حدس بزن</h2><p>${description}</p><div class="book-control"><label for="book-experiment">${label}</label><input id="book-experiment" type="range" min="${min}" max="${max}" value="${value}"><output id="book-experiment-value" for="book-experiment"></output></div><div class="result" id="lab-result" role="status"></div></section>`;
}
module.exports={calculateExperiment,markup,runtime:[calculateExperiment,initializeExperiment].map(String).join('\n')};
