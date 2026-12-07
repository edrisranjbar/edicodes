<?php

namespace App\Http\Controllers\Api;

use App\Services\PublicSitemap;
use Illuminate\Http\Response;

final class PublicSitemapController
{
    public function __invoke(PublicSitemap $sitemap): Response
    {
        return response($sitemap->toXml(), 200, [
            'Content-Type' => 'application/xml; charset=UTF-8',
            'Cache-Control' => 'no-store',
        ]);
    }
}
