import { cva, type VariantProps } from "class-variance-authority";
import type React from "react";
import { cn } from "@/lib/utils";

const containerVarients = cva("", {
  variants: {
    variant: {
      boxed: "mx-auto w-11/12 max-w-screen-2xl",
      full: "w-full",
    },
  },
  defaultVariants: {
    variant: "boxed",
  },
});

type ContainerElement =
  | "div"
  | "section"
  | "header"
  | "footer"
  | "nav"
  | "main"
  | "article"
  | "aside";

type ContainerProps = React.HTMLAttributes<HTMLElement> &
  VariantProps<typeof containerVarients> & { as?: ContainerElement };

export function Container({
  as: Tag = "div",
  variant,
  className,
  ...props
}: ContainerProps) {
  return (
    <Tag
      data-slot="container"
      className={cn(containerVarients({ variant }), className)}
      {...props}
    />
  );
}
