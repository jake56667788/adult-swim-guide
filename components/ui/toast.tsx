"use client";

import { Toast } from "@base-ui/react/toast";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

const toast = Toast.createToastManager();

function ToastList() {
  const { toasts } = Toast.useToastManager();

  return toasts.map((item) => (
    <Toast.Root
      key={item.id}
      toast={item}
      data-slot="toast"
      className={cn(
        "group pointer-events-auto relative z-[100] w-full rounded-lg border border-border bg-popover px-4 py-3 text-popover-foreground shadow-lg outline-none",
        "transition-all duration-200 ease-out",
        "data-[starting-style]:translate-y-2 data-[starting-style]:opacity-0",
        "data-[ending-style]:translate-y-2 data-[ending-style]:opacity-0",
        "data-[limited]:opacity-0",
        "focus-visible:ring-[3px] focus-visible:ring-ring/50",
        item.type === "error" && "border-destructive/40",
      )}
    >
      <Toast.Content className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          {item.title && (
            <Toast.Title className="text-sm font-medium leading-snug text-foreground">
              {item.title}
            </Toast.Title>
          )}
          {item.description && (
            <Toast.Description className="break-words text-sm leading-snug text-muted-foreground">
              {item.description}
            </Toast.Description>
          )}
        </div>
        <Toast.Close
          aria-label="Close"
          className="pointer-events-auto inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-white/10 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <X className="size-4" aria-hidden="true" />
        </Toast.Close>
      </Toast.Content>
    </Toast.Root>
  ));
}

function Toaster() {
  return (
    <Toast.Provider toastManager={toast} timeout={4000}>
      <Toast.Portal>
        <Toast.Viewport className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col gap-2 outline-none sm:left-auto sm:right-4 sm:w-[360px]">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

export { Toaster, toast };
