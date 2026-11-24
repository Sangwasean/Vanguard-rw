<?php

return [
    'default' => (int) env('PAGINATION_PER_PAGE', 15),
    'max'     => (int) env('PAGINATION_MAX_PER_PAGE', 100),
];
