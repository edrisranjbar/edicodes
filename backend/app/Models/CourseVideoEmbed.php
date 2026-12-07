<?php

namespace App\Models;

final class CourseVideoEmbed
{
    public static function isAllowed(string $url): bool
    {
        return preg_match(
            '~\Ahttps://(?:www\.youtube-nocookie\.com/embed/[A-Za-z0-9_-]{11}(?:\?start=[1-9][0-9]{0,6})?|www\.aparat\.com/video/video/embed/videohash/[A-Za-z0-9]{3,32}/vt/frame)\z~',
            $url
        ) === 1;
    }
}
