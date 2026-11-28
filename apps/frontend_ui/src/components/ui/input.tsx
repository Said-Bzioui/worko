import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

function Input({ className, type, ...props }: InputPrimitive.Props) {
  return (
    <InputPrimitive
      data-slot="input"
      type={type}
      className={cn(
        "h-12 w-full min-w-0 rounded-xl border border-[#d8d7f4] bg-white px-4 text-sm text-[#14142B] shadow-xs outline-none transition-[color,box-shadow,border-color] placeholder:text-[#9291a8] focus-visible:border-[#4F46E5] focus-visible:ring-4 focus-visible:ring-[#4F46E5]/15 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-4 aria-invalid:ring-destructive/15",
        className,
      )}
      {...props}
    />
  )
}

export { Input }
