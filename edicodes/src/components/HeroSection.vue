<template>
  <section class="hero" aria-labelledby="edi-hero-title">
    <div class="hero-grid">
      <div class="hero-copy">
        <p class="hero-eyebrow"><span aria-hidden="true"></span> ادیکدز / وب‌سایت شخصی ادریس رنجبر</p>
        <h1 id="edi-hero-title">ادریس رنجبر<span>توسعه‌دهنده بک‌اند</span></h1>
        <p class="hero-intro">برای وب نرم‌افزار می‌سازم و آنچه در کار با لاراول، پایتون و زیرساخت یاد می‌گیرم، اینجا به فارسی می‌نویسم. هم‌بنیان‌گذار آی‌تدبیر در قشم.</p>
        <div class="hero-actions">
          <RouterLink class="hero-cta primary" to="/blog">خواندن وبلاگ <span aria-hidden="true">←</span></RouterLink>
          <a class="hero-cta secondary" href="#projects">دیدن پروژه‌ها</a>
        </div>
      </div>
      <figure class="hero-portrait">
        <img src="@/assets/images/hero.jpg" alt="ادریس رنجبر" width="407" height="576" loading="eager" fetchpriority="high" decoding="async">
        <figcaption><span>ادریس رنجبر</span><span class="portrait-location">قشم، هرمزگان</span></figcaption>
      </figure>
    </div>
    <ul class="hero-links" aria-label="مسیرهای پیشنهادی">
      <li><RouterLink to="/blog"><span>۰۱</span><strong>یادداشت‌ها و آموزش‌ها</strong><small>از تجربه‌های واقعی توسعه وب</small></RouterLink></li>
      <li><RouterLink to="/study"><span>۰۲</span><strong>برنامه مطالعه</strong><small>منابع و مسیرهای یادگیری</small></RouterLink></li>
      <li><RouterLink to="/contact"><span>۰۳</span><strong>گفت‌وگو و همکاری</strong><small>از ایده تا پروژه</small></RouterLink></li>
    </ul>
  </section>
</template>

<style scoped>
.hero{max-width:76rem;margin:auto;padding:clamp(2rem,6vw,5rem) clamp(1.125rem,4vw,3rem) 2rem;color:#eff4ff}
.hero-grid{display:grid;grid-template-columns:minmax(0,1.52fr) minmax(0,.82fr);align-items:center;gap:clamp(2rem,7vw,7rem);padding:clamp(1.5rem,4vw,4.25rem);border:1px solid #293852;border-radius:1.75rem;background:radial-gradient(ellipse at 18% 0%,#1f3555 0,transparent 58%),#101a2b}
.hero-copy{min-width:0}.hero-eyebrow{display:flex;align-items:center;gap:.55rem;color:#c5d3ec;font-size:.81rem;margin-bottom:1.1rem;line-height:1.9}
.hero-eyebrow span{background:#ffcb78;border-radius:50%;width:.5rem;height:.5rem;flex:none}
h1{font-size:clamp(2.65rem,6vw,5.25rem);font-weight:850;line-height:1.24;letter-spacing:-.03em}
h1 span{display:block;color:#a8c9fc;font-size:.51em;line-height:1.55;font-weight:650;letter-spacing:normal}
.hero-intro{max-width:35rem;color:#c7d2e6;font-size:clamp(.97rem,1.45vw,1.15rem);line-height:2;margin:1.2rem 0 1.65rem}
.hero-actions{display:flex;flex-wrap:wrap;gap:.65rem}
.hero-cta{min-height:44px;display:inline-flex;align-items:center;justify-content:center;gap:.75rem;border-radius:.65rem;padding:.65rem 1rem;font-weight:700}
.hero-cta.primary{background:#ffcb78;color:#212020}.hero-cta.primary:hover{background:#ffda9d}.hero-cta.secondary{border:1px solid #536984;color:#edf4ff}.hero-cta.secondary:hover{background:#22344e}
.hero-portrait{max-width:19rem;width:100%;margin:auto;border:1px solid #4f6789;background:#152236;border-radius:1.15rem;overflow:hidden}
.hero-portrait img{width:100%;aspect-ratio:4/4.2;height:auto;object-fit:cover;object-position:center 34%}.hero-portrait figcaption{display:flex;flex-wrap:wrap;justify-content:space-between;padding:.75rem .85rem;font-size:.85rem;gap:.4rem}.portrait-location{color:#bac9e1}
.hero-links{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem;margin-top:1rem}
.hero-links a{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:.7rem;row-gap:.2rem;padding:.85rem .95rem;border:1px solid #293852;border-radius:.8rem;background:#111b2c;min-height:67px}.hero-links a:hover{border-color:#7c9dcf}.hero-links span{grid-row:span 2;color:#ffcb78;font-variant-numeric:tabular-nums}.hero-links strong{font-size:.92rem}.hero-links small{color:#baccdf}
a:focus-visible{outline:2px solid #ffcb78;outline-offset:3px}
@media(max-width:720px){.hero-grid{grid-template-columns:1fr;gap:1.4rem}.hero-portrait{max-width:14rem;margin-inline:0}.hero-links{grid-template-columns:1fr;gap:.5rem}}
</style>
