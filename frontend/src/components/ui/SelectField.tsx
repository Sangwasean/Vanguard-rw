'use client';

import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectFieldOption<Value extends string = string> {
  value: Value;
  label: string;
  disabled?: boolean;
}

export function SelectField<Value extends string = string>({
  id,
  label,
  ariaLabel,
  labelClassName,
  value,
  options,
  onValueChange,
  placeholder = 'Select an option',
  error,
  invalid,
  describedBy,
  name,
  disabled = false,
  required = false,
  triggerClassName = '',
}: {
  id: string;
  label?: string;
  ariaLabel?: string;
  labelClassName?: string;
  value: Value | '';
  options: readonly SelectFieldOption<Value>[];
  onValueChange: (value: Value) => void;
  placeholder?: string;
  error?: string;
  invalid?: boolean;
  describedBy?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  triggerClassName?: string;
}) {
  const errorId = `${id}-error`;

  return (
    <div>
      {label && <label id={`${id}-label`} htmlFor={id} className={`label ${labelClassName ?? ''}`}>{label}</label>}
      <SelectPrimitive.Root name={name} value={value || undefined} onValueChange={(nextValue) => onValueChange(nextValue as Value)} required={required} disabled={disabled}>
        <SelectPrimitive.Trigger
          id={id}
          aria-label={label ? undefined : ariaLabel}
          aria-labelledby={label ? `${id}-label` : undefined}
          aria-invalid={invalid || error ? true : undefined}
          aria-describedby={error ? errorId : describedBy}
          disabled={disabled}
          className={`field group flex items-center justify-between gap-3 text-left outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-lake focus-visible:ring-offset-2 data-[placeholder]:text-mute aria-[invalid=true]:border-danger disabled:cursor-not-allowed disabled:opacity-60 ${triggerClassName}`}
        >
          <SelectPrimitive.Value placeholder={placeholder} />
          <SelectPrimitive.Icon asChild>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-mute transition-transform group-data-[state=open]:rotate-180" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={6}
            className="z-50 max-h-[var(--radix-select-content-available-height)] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-lg border border-line bg-white p-1 text-ink shadow-lg transition-opacity duration-100 data-[state=closed]:opacity-0"
          >
            <SelectPrimitive.Viewport>
              {options.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className="relative flex min-h-10 cursor-pointer select-none items-center rounded-md py-2 pl-9 pr-3 text-sm outline-none transition-colors focus:bg-pitch-soft focus:text-pitch-dark data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
                >
                  <span className="absolute left-3 flex size-4 items-center justify-center">
                    <SelectPrimitive.ItemIndicator>
                      <Check aria-hidden="true" className="size-4 text-pitch" />
                    </SelectPrimitive.ItemIndicator>
                  </span>
                  <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
      {error && <p id={errorId} role="alert" className="mt-1 text-sm text-danger">{error}</p>}
    </div>
  );
}
