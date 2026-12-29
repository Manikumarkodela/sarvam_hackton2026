import * as Dialog from '@radix-ui/react-dialog'
import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { ArrowLeft, X } from 'lucide-react'

const buttonVariants = cva(
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-4 py-2 font-semibold transition-colors disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-white hover:bg-forest',
        outline: 'border border-line bg-paper hover:bg-leaf',
        ghost: 'hover:bg-leaf',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

export function Button({ className, variant, asChild, ...props }) {
  const Component = asChild ? Slot : 'button'
  return <Component className={twMerge(clsx(buttonVariants({ variant }), className))} {...props} />
}

export function Sheet({ title, close, children, assistant = false, options, className }) {
  return (
    <Dialog.Root open onOpenChange={open => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-forest/40" />
        <Dialog.Content aria-describedby={undefined} className={clsx("sheet fixed z-50 w-full max-w-md overflow-y-auto bg-paper p-4 sm:p-6 shadow-xl", assistant && "assistant-sheet", className)}>
          <div className="mb-5 flex items-center justify-between gap-2">
            {assistant && <Dialog.Close aria-label="Back / వెనుకకు" className="grid size-12 shrink-0 place-items-center rounded-full hover:bg-leaf">
              <ArrowLeft size={22} />
            </Dialog.Close>}
            <Dialog.Title className="text-xl font-bold">{title}</Dialog.Title>
            {assistant ? options :
            <Dialog.Close aria-label="Close / మూసివేయి" className="grid size-12 shrink-0 place-items-center rounded-full hover:bg-leaf">
              <X size={22} />
            </Dialog.Close>}
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
