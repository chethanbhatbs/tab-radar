import * as React from "react"
import * as TooltipPrimitive from "@radix-ui/react-tooltip"

import { cn } from "@/lib/utils"

const TooltipProvider = TooltipPrimitive.Provider

const Tooltip = TooltipPrimitive.Root

const TooltipTrigger = TooltipPrimitive.Trigger

const TooltipContent = React.forwardRef(({ className, sideOffset = 7, ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      // Chrome-native tooltip look (12px, light card + 1px border + soft
      // shadow, dark card in dark mode, small arrow). `!text-[12px]` wins over
      // the older per-call text-[10px] overrides.
      className={cn(
        "tr-tip relative animate-in fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
        className,
        "!text-[11px] !font-normal"
      )}
      {...props} />
  </TooltipPrimitive.Portal>
))
TooltipContent.displayName = TooltipPrimitive.Content.displayName

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }
