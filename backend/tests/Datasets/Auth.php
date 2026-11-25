<?php

dataset('weak passwords', [
    'too short' => ['!xyz'],
    'no uppercase' => ['lowercase1!'],
    'no lowercase' => ['UPPERCASE1!'],
    'no number' => ['NoNumbers!!'],
    'no symbol' => ['NoSymbols123'],
]);

dataset('strong passwords', [
    'first' => ['Str0ng!P'],
    'second' => ['An0ther#Good'],
]);

dataset('invalid emails', [
    'no at sign' => ['not-an-email'],
    'no domain' => ['a@'],
    'no name' => ['@b.com'],
    'empty' => [''],
]);
