import type { InputHTMLAttributes } from "react";
export function AmountInput({
  integer = false,
  min = 0,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { integer?: boolean }) {
  function validate(el: HTMLInputElement) {
    el.setCustomValidity(
      el.value && Number(el.value.replace(",", ".")) < Number(min)
        ? "יש להזין כמות של לפחות " + min
        : "",
    );
  }
  return (
    <input
      {...props}
      ref={(el) => {
        if (el) validate(el);
      }}
      type="text"
      inputMode={integer ? "numeric" : "decimal"}
      autoComplete="off"
      dir="ltr"
      pattern={integer ? "[0-9]+" : "[0-9]+([.,][0-9]{1,3})?"}
      onInput={(e) => {
        const el = e.currentTarget;
        el.setCustomValidity(
          el.value && Number(el.value.replace(",", ".")) < Number(min)
            ? "יש להזין כמות של לפחות " + min
            : "",
        );
      }}
      title={
        integer
          ? "מספר שלם בלבד"
          : "מספר חיובי או אפס, עד שלוש ספרות אחרי הנקודה"
      }
    />
  );
}
