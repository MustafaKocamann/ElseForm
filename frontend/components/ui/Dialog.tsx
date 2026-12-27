"use client";

import * as Radix from "@radix-ui/react-dialog";
import {
  useRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";

type DialogProps = Omit<Radix.DialogProps, "modal"> & {
  title: string;
  trigger?: ReactElement;
  onRestore?: () => void;
  /** Lets the caller focus the title again after the content changes. */
  titleRef?: RefObject<HTMLHeadingElement | null>;
  children: ReactNode;
};

export function Dialog({
  title,
  trigger,
  children,
  onRestore,
  titleRef,
  ...props
}: DialogProps) {
  const own = useRef<HTMLHeadingElement>(null);
  const heading = titleRef ?? own;
  return (
    <Radix.Root {...props}>
      {trigger && <Radix.Trigger asChild>{trigger}</Radix.Trigger>}
      <Radix.Portal>
        <Radix.Overlay className="dialog-overlay fixed inset-0 z-20 bg-scrim" />
        <Radix.Content
          className="dialog-panel"
          aria-modal="true"
          onCloseAutoFocus={(event) => {
            if (onRestore) {
              event.preventDefault();
              onRestore();
            }
          }}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            heading.current?.focus();
          }}
        >
          <div className="mb-8 flex items-start gap-4">
            <Radix.Title
              ref={heading}
              tabIndex={-1}
              className="min-w-0 flex-1 font-serif text-title"
            >
              {title}
            </Radix.Title>
            <Radix.Close
              className="dialog-close grid shrink-0 place-items-center rounded-control text-primary"
              aria-label="Kapat"
            >
              <svg
                viewBox="0 0 20 20"
                stroke="currentColor"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 4l12 12M4 16L16 4" />
              </svg>
            </Radix.Close>
          </div>
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
