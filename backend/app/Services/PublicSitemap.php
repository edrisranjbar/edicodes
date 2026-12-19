<?php

namespace App\Services;

use App\Models\Post;
use XMLWriter;

final class PublicSitemap
{
    private const ORIGIN = 'https://edrisranjbar.ir';

    public function toXml(): string
    {
        $now = now();
        $xml = new XMLWriter();
        $xml->openMemory();
        $xml->startDocument('1.0', 'UTF-8');
        $xml->startElementNS(null, 'urlset', 'http://www.sitemaps.org/schemas/sitemap/0.9');

        // This is the site’s public sitemap, not an inventory of SPA routes.
        foreach (['/', '/blog', '/contact', '/donation', '/study', '/study/book'] as $path) {
            $this->writeUrl($xml, $path);
        }
        $studyChapters = max(0, min(14, (int) config('sitemap.study_chapters')));
        for ($chapter = 1; $chapter <= $studyChapters; $chapter++) {
            $this->writeUrl($xml, sprintf('/study/book/chapter-%02d', $chapter));
        }

        // Legacy `published` flags must never override an explicit draft or
        // future publication date. Use the same public cutoff as article pages.
        $posts = Post::query()->published()
            ->where(fn ($query) => $query->whereNull('status')->orWhere('status', '<>', 'draft'))
            ->where(fn ($query) => $query->whereNull('published_at')->orWhere('published_at', '<=', $now))
            ->where(fn ($query) => $query->whereNull('status')->orWhere('status', '<>', 'scheduled')->orWhereNotNull('published_at'))
            ->select(['id', 'slug', 'updated_at', 'published_at'])
            ->lazyById(500);

        foreach ($posts as $post) {
            $slug = $post->slug;
            if ($slug === '' || in_array($slug, ['.', '..'], true) || preg_match('~[/\\\\?#\x00-\x1F\x7F]~', $slug)) {
                continue;
            }
            $lastmod = $post->updated_at ?? $post->published_at;
            $this->writeUrl($xml, '/blog/' . rawurlencode($slug), $lastmod?->utc()->toAtomString());
        }

        $xml->endElement();
        $xml->endDocument();

        return $xml->outputMemory();
    }

    private function writeUrl(XMLWriter $xml, string $path, ?string $lastmod = null): void
    {
        $xml->startElement('url');
        $xml->writeElement('loc', self::ORIGIN . $path);
        if ($lastmod !== null) {
            $xml->writeElement('lastmod', $lastmod);
        }
        $xml->endElement();
    }
}
