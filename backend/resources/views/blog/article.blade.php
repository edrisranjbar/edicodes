<main dir="rtl" lang="fa" class="min-h-screen bg-dark text-white font-vazir">
    <article class="max-w-4xl mx-auto px-4 py-12">
        <p><a href="/blog" class="text-primary">بازگشت به وبلاگ</a></p>
        @if ($post)
            <h1 class="text-4xl font-bold my-6">{{ $post->title }}</h1>
            @if ($image)
                <img src="{{ $image }}" alt="{{ $post->title }}" class="w-full h-auto rounded-lg mb-8">
            @endif
            <div id="edicodes-seeded-article-content" class="prose prose-invert prose-lg max-w-none blog-content">{!! $content !!}</div>
        @else
            <h1 class="text-4xl font-bold my-6">مطلب مورد نظر پیدا نشد.</h1>
        @endif
    </article>
</main>
