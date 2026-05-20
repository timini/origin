import { forwardRef, type InputHTMLAttributes } from "react";

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  "aria-label": string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(
  function TextField({ className, type = "text", ...rest }, ref) {
    const cls = ["field", className].filter(Boolean).join(" ");
    return <input ref={ref} type={type} className={cls} {...rest} />;
  },
);
