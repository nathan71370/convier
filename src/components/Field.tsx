export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-danger mt-1.5 text-[13px] font-semibold" role="alert">
      {message}
    </p>
  );
}

export function Label({
  htmlFor,
  children,
  hint,
}: {
  htmlFor: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label htmlFor={htmlFor} className="eyebrow flex items-baseline gap-2">
      {children}
      {hint ? <span className="hint">{hint}</span> : null}
    </label>
  );
}
