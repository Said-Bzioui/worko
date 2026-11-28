import type { ComponentProps } from 'react';
import { cn } from 'cn';
import { Label } from '@/components/ui/label';

function FieldGroup({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="field-group" className={cn('flex flex-col gap-5', className)} {...props} />;
}

function Field({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="field" className={cn('flex flex-col gap-2', className)} {...props} />;
}

function FieldLabel({ className, ...props }: ComponentProps<'label'>) {
  return <Label data-slot="field-label" className={cn('text-sm font-medium text-foreground', className)} {...props} />;
}

function FieldDescription({ className, ...props }: ComponentProps<'p'>) {
  return <p data-slot="field-description" className={cn('text-xs leading-5 text-muted-foreground', className)} {...props} />;
}

function FieldError({ className, ...props }: ComponentProps<'p'>) {
  return <p data-slot="field-error" role="alert" className={cn('text-xs font-medium text-destructive', className)} {...props} />;
}

export { Field, FieldDescription, FieldError, FieldGroup, FieldLabel };
