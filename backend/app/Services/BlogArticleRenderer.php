<?php

namespace App\Services;

use App\Models\Post;
use DOMDocument;
use DOMElement;
use DOMNode;
use Illuminate\Support\Facades\File;
use RuntimeException;

class BlogArticleRenderer
{
    private const HEAD_START = '<!-- Primary Meta Tags -->';
    private const HEAD_END = '<!-- Favicon -->';

    private const TAGS = [
        'a', 'abbr', 'article', 'aside', 'b', 'blockquote', 'br', 'caption', 'cite', 'code',
        'dd', 'del', 'details', 'div', 'dl', 'dt', 'em', 'figcaption', 'figure', 'footer',
        'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'i', 'img', 'kbd', 'li', 'mark',
        'ol', 'p', 'pre', 's', 'samp', 'section', 'small', 'span', 'strong', 'sub', 'summary',
        'sup', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'u', 'ul',
    ];
    private const DROP = [
        'applet', 'audio', 'base', 'embed', 'iframe', 'link', 'math', 'meta', 'noscript',
        'object', 'script', 'style', 'svg', 'template', 'textarea', 'title', 'video',
    ];

    public function render(string $requestedSlug, ?Post $post): string
    {
        $shell = File::get(config('blog_render.index_path'));
        $start = strpos($shell, self::HEAD_START);
        $end = strpos($shell, self::HEAD_END);
        $mount = '<div id="app"></div>';

        if ($start === false || $end === false || $end <= $start || substr_count($shell, $mount) !== 1) {
            throw new RuntimeException('Incompatible Vite index for blog rendering.');
        }

        $origin = rtrim(config('blog_render.origin'), '/');
        $url = $origin.'/blog/'.rawurlencode($post?->slug ?? $requestedSlug);
        $defaultDescription = 'توسعه‌دهنده بک‌اند و هم‌بنیان‌گذار آی‌تدبیر؛ متخصص لاراول، جنگو و توسعه API.';
        $title = $post
            ? ($this->plain($post->meta_title) ?: $this->plain($post->title)).' | ادیکدز'
            : 'مطلب پیدا نشد | ادیکدز';
        $description = $this->plain($post?->meta_description)
            ?: ($this->plain($post?->summary) ?: $defaultDescription);
        $image = $this->safeUrl($post?->image);
        if ($image && str_starts_with($image, '/')) {
            $image = $origin.$image;
        }
        if ($image && str_starts_with($image, 'http://api.edrisranjbar.ir/')) {
            $image = 'https://'.substr($image, 7);
        }

        $head = '<title>'.e($title).'</title>'
            .$this->meta('name', 'title', $title)
            .$this->meta('name', 'description', $description)
            .$this->meta('name', 'robots', $post ? 'index, follow' : 'noindex, follow')
            .$this->meta('name', 'author', 'ادریس رنجبر');
        if ($post) {
            $head .= '<link rel="canonical" href="'.e($url).'">'
                .$this->meta('property', 'og:type', 'article')
                .$this->meta('name', 'twitter:card', 'summary_large_image');
            foreach (['title' => $title, 'description' => $description, 'url' => $url, 'image' => $image ?: $origin.'/images/og-image.jpg'] as $name => $value) {
                $head .= $this->meta('property', 'og:'.$name, $value)
                    .$this->meta('name', 'twitter:'.$name, $value);
            }
        }

        $content = $post ? $this->sanitize($post->content) : '';
        $page = view('blog.article', compact('post', 'content', 'image'))->render();
        $seed = [
            'slug' => $requestedSlug,
            'post' => $post ? [
                'id' => $post->id,
                'title' => $post->title,
                'meta_title' => $post->meta_title,
                'meta_description' => $post->meta_description,
                'summary' => $post->summary,
                'image' => $image,
                'published_at' => $post->published_at?->toISOString(),
                'category' => $post->category?->only(['name', 'slug']),
                'content' => $content,
            ] : null,
        ];
        $json = json_encode($seed, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE);
        $body = '<div id="app">'.$page.'</div><script type="application/json" id="edicodes-blog-seed">'.$json.'</script>';

        return str_replace($mount, $body, substr($shell, 0, $start).$head.substr($shell, $end));
    }

    private function plain(?string $value): string
    {
        return trim(preg_replace('/\s+/u', ' ', strip_tags($value ?? '')) ?? '');
    }

    private function meta(string $attribute, string $key, string $value): string
    {
        return '<meta '.$attribute.'="'.e($key).'" content="'.e($value).'">';
    }

    private function safeUrl(?string $value): ?string
    {
        $value = trim($value ?? '');
        if ($value === '' || preg_match('/[\x00-\x20\x7f\\\\]/', $value)) {
            return null;
        }
        if (str_starts_with($value, '/') && !str_starts_with($value, '//')) {
            return $value;
        }
        if (str_starts_with($value, '#') || preg_match('~^https?://[^/]+~i', $value)) {
            return $value;
        }

        return null;
    }

    private function sanitize(string $html): string
    {
        $doc = new DOMDocument('1.0', 'UTF-8');
        // No network access or entity substitution. Rebuild only allowlisted HTML nodes.
        @$doc->loadHTML('<!doctype html><html><head><meta charset="UTF-8"></head><body>'.$html.'</body></html>', LIBXML_NONET);
        $body = $doc->getElementsByTagName('body')->item(0);

        return $body ? $this->children($body) : '';
    }

    private function children(DOMNode $parent): string
    {
        $html = '';
        foreach ($parent->childNodes as $node) {
            if ($node->nodeType === XML_TEXT_NODE) {
                $html .= e($node->nodeValue);
                continue;
            }
            if (!($node instanceof DOMElement) || in_array($node->tagName, self::DROP, true)) {
                continue;
            }
            $tag = $node->tagName === 'h1' ? 'h2' : $node->tagName;
            if (!in_array($tag, self::TAGS, true)) {
                $html .= $this->children($node);
                continue;
            }
            $attrs = '';
            if ($tag === 'a' || $tag === 'img') {
                $key = $tag === 'a' ? 'href' : 'src';
                $url = $this->safeUrl($node->getAttribute($key));
                if ($url !== null) {
                    $attrs .= ' '.$key.'="'.e($url).'"';
                } elseif ($tag === 'img') {
                    continue;
                }
                if ($tag === 'img') {
                    $attrs .= ' alt="'.e($node->getAttribute('alt')).'" loading="lazy" decoding="async"';
                }
            }
            foreach (['lang', 'dir', 'title'] as $key) {
                if ($node->hasAttribute($key)) {
                    $attrs .= ' '.$key.'="'.e($node->getAttribute($key)).'"';
                }
            }
            $html .= '<'.$tag.$attrs.'>';
            if (!in_array($tag, ['br', 'hr', 'img'], true)) {
                $html .= $this->children($node).'</'.$tag.'>';
            }
        }

        return $html;
    }
}
