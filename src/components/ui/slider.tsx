import * as React from 'react';
import { Slider as SliderPrimitive } from 'radix-ui';
import { cn } from '@/lib/utils';

function Slider({ className, ...props }: React.ComponentProps<typeof SliderPrimitive.Root>) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn('relative flex h-6 w-full touch-none items-center select-none', className)}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-secondary">
        <SliderPrimitive.Range className="absolute h-full bg-ink" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        aria-label={props['aria-label']}
        aria-valuetext={props['aria-valuetext']}
        className="block size-6 rounded-full border-2 border-ink bg-card shadow-sm transition-[box-shadow] focus-visible:ring-4 focus-visible:ring-ring/40 focus-visible:outline-none"
      />
    </SliderPrimitive.Root>
  );
}

export { Slider };
