<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class PageView extends Model
{
    use HasFactory;

    protected $fillable = [
        'page_type',
        'page_id',
        'ip_address',
        'user_agent',
        'session_id',
        'country',
        'city',
        'browser',
        'os',
        'device',
        'referrer',
        'viewed_at'
    ];

    protected $casts = [
        'viewed_at' => 'datetime'
    ];

    public function viewable()
    {
        return $this->morphTo('viewable', 'page_type', 'page_id');
    }

    public static function createView($model, $request)
    {
        $pageView = new self();
        $pageView->page_type = get_class($model);
        $pageView->page_id = $model->id;
        $pageView->ip_address = $request->ip();
        $pageView->user_agent = $request->userAgent();
        $pageView->session_id = md5($request->ip() . $request->userAgent());
        $pageView->referrer = $request->header('referer');
        $pageView->viewed_at = now();
        
        // Browser, OS, and device detection could be added here
        // with additional packages if needed
        
        $pageView->save();
        
        return $pageView;
    }

    public static function createGenericPageView($path, $request)
    {
        $pageView = new self();
        $pageView->page_type = 'route';
        $pageView->page_id = null;
        $pageView->ip_address = $request->ip();
        $pageView->user_agent = $request->userAgent();
        $pageView->session_id = md5($request->ip() . $request->userAgent());
        $pageView->referrer = $request->header('referer');
        $pageView->viewed_at = now();
        
        // Store the path in the 'referrer' field as a workaround
        // since we don't have a dedicated path field
        $pageView->referrer = $path;
        
        $pageView->save();
        
        return $pageView;
    }

    public static function uniqueVisitorCountSql(): string
    {
        $connection = (new static())->getConnection();
        $grammar = $connection->getQueryGrammar();
        $ip = $grammar->wrap('page_views.ip_address');
        $agent = "COALESCE(" . $grammar->wrap('page_views.user_agent') . ", '')";

        // MySQL treats || as logical OR, so use CONCAT on MySQL/MariaDB.
        // Keep a separator and tolerate old records without a user agent.
        $identity = in_array($connection->getDriverName(), ['sqlite', 'pgsql'], true)
            ? "$ip || '|' || $agent"
            : "CONCAT($ip, '|', $agent)";

        return "COUNT(DISTINCT $identity)";
    }

    public function scopeUniqueVisitors($query)
    {
        return $query->selectRaw(static::uniqueVisitorCountSql().' as count');
    }

    public function scopeUniqueVisitorsCount($query)
    {
        return (int) $query->uniqueVisitors()->value('count');
    }

    public function scopeForDate($query, $date)
    {
        return $query->whereDate('viewed_at', $date);
    }

    public function scopeForPeriod($query, $startDate, $endDate)
    {
        return $query->whereBetween('viewed_at', [$startDate, $endDate]);
    }
}
