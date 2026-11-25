<?php

namespace App\Exceptions\utils;

use Throwable;

final class ErrorDebug
{
    public static function describe(Throwable $e): array
    {
        $root = $e;
        while ($root->getPrevious() !== null) {
            $root = $root->getPrevious();
        }

        $appFrames = self::appFrames($root);

        return [
            'exception' => $root::class,
            'message'   => $root->getMessage(),
            'thrown_at' => self::format($root->getFile(), $root->getLine()),
            'app_trace' => $appFrames,
        ];
    }

    /** Stack frames that belong to your code, nearest first. */
    private static function appFrames(Throwable $e): array
    {
        $frames = [];

        if (self::isAppFile($e->getFile())) {
            $frames[] = self::format($e->getFile(), $e->getLine());
        }

        foreach ($e->getTrace() as $frame) {
            if (isset($frame['file'], $frame['line']) && self::isAppFile($frame['file'])) {
                $where = self::format($frame['file'], $frame['line']);

                if (isset($frame['class'], $frame['function'])) {
                    $where .= ' in '.$frame['class'].'::'.$frame['function'].'()';
                }

                $frames[] = $where;
            }
        }

        return $frames;
    }

    private static function isAppFile(string $file): bool
    {
        foreach ([app_path(), base_path('routes')] as $dir) {
            if (str_starts_with($file, $dir)) {
                return true;
            }
        }

        return false;
    }

    private static function format(string $file, int $line): string
    {
        return str_replace(base_path().DIRECTORY_SEPARATOR, '', $file).':'.$line;
    }
}
